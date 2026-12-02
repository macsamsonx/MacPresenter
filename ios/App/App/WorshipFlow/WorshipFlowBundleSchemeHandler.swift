import Foundation
import UniformTypeIdentifiers
import WebKit

/// Offline WKURLSchemeHandler serving both the Capacitor-bundled web application
/// (`Bundle.main/public`) and durable app-local worship media (`Documents/worshipflow-media`)
/// inside the independent external-display WKWebView with zero network or localhost server dependency.
public final class WorshipFlowBundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let publicDirectoryURL: URL?
    private let localMediaDirectoryURL: URL?

    public override init() {
        self.publicDirectoryURL = Bundle.main.url(forResource: "public", withExtension: nil)
        self.localMediaDirectoryURL = FileManager.default
            .urls(for: .documentDirectory, in: .userDomainMask)
            .first?
            .appendingPathComponent("worshipflow-media", isDirectory: true)
        super.init()
    }

    public func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let requestURL = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }

        let rawPath = requestURL.path
        let rangeHeader = urlSchemeTask.request.value(forHTTPHeaderField: "Range")

        // 1. Durable app-local media assets stored via @capacitor/filesystem (Directory.Data)
        if rawPath.hasPrefix("/__wf_media__/") {
            let encodedName = String(rawPath.dropFirst("/__wf_media__/".count))
            let decodedName = encodedName.removingPercentEncoding ?? encodedName
            let safeName = URL(fileURLWithPath: decodedName).lastPathComponent

            guard
                !safeName.isEmpty,
                safeName != ".",
                safeName != "..",
                let mediaDir = localMediaDirectoryURL
            else {
                sendNotFound(urlSchemeTask, url: requestURL)
                return
            }

            let fileURL = mediaDir.appendingPathComponent(safeName)
            serveFile(fileURL, requestURL: requestURL, rangeHeader: rangeHeader, task: urlSchemeTask)
            return
        }

        // 2. Capacitor-bundled static frontend assets and SPA route fallback (/output -> index.html)
        guard let publicDir = publicDirectoryURL else {
            sendNotFound(urlSchemeTask, url: requestURL)
            return
        }

        let trimmedPath = rawPath.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let candidateURL: URL
        if trimmedPath.isEmpty {
            candidateURL = publicDir.appendingPathComponent("index.html")
        } else {
            let direct = publicDir.appendingPathComponent(trimmedPath).standardizedFileURL
            if direct.path.hasPrefix(publicDir.standardizedFileURL.path),
               FileManager.default.fileExists(atPath: direct.path),
               !isDirectory(direct)
            {
                candidateURL = direct
            } else {
                // SPA client-side route (such as /output) resolves to bundled index.html
                candidateURL = publicDir.appendingPathComponent("index.html")
            }
        }

        serveFile(candidateURL, requestURL: requestURL, rangeHeader: rangeHeader, task: urlSchemeTask)
    }

    public func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        // Synchronous local bundle reads finish immediately; nothing asynchronous to cancel.
    }

    private func isDirectory(_ url: URL) -> Bool {
        var isDir: ObjCBool = false
        let exists = FileManager.default.fileExists(atPath: url.path, isDirectory: &isDir)
        return exists && isDir.boolValue
    }

    private func mimeType(for url: URL) -> String {
        let ext = url.pathExtension.lowercased()
        switch ext {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "mp4", "m4v": return "video/mp4"
        case "mov": return "video/quicktime"
        case "webm": return "video/webm"
        default:
            if let utType = UTType(filenameExtension: ext), let mime = utType.preferredMIMEType {
                return mime
            }
            return "application/octet-stream"
        }
    }

    private func serveFile(
        _ fileURL: URL,
        requestURL: URL,
        rangeHeader: String?,
        task: WKURLSchemeTask
    ) {
        guard FileManager.default.fileExists(atPath: fileURL.path) else {
            sendNotFound(task, url: requestURL)
            return
        }

        do {
            let attributes = try FileManager.default.attributesOfItem(atPath: fileURL.path)
            let totalSize = (attributes[.size] as? NSNumber)?.intValue ?? 0
            let contentType = mimeType(for: fileURL)

            // Support HTTP Range requests so HTML5 looping <video> backgrounds seek cleanly in WKWebView
            if let rangeHeader, let byteRange = parseRangeHeader(rangeHeader, totalSize: totalSize) {
                let handle = try FileHandle(forReadingFrom: fileURL)
                defer { try? handle.close() }
                try handle.seek(toOffset: UInt64(byteRange.lowerBound))
                let length = byteRange.upperBound - byteRange.lowerBound + 1
                let chunk = try handle.read(upToCount: length) ?? Data()

                let headers: [String: String] = [
                    "Content-Type": contentType,
                    "Content-Length": "\(chunk.count)",
                    "Accept-Ranges": "bytes",
                    "Content-Range": "bytes \(byteRange.lowerBound)-\(byteRange.upperBound)/\(totalSize)",
                    "Cache-Control": "no-cache"
                ]

                if let response = HTTPURLResponse(
                    url: requestURL,
                    statusCode: 206,
                    httpVersion: "HTTP/1.1",
                    headerFields: headers
                ) {
                    task.didReceive(response)
                    task.didReceive(chunk)
                    task.didFinish()
                    return
                }
            }

            let data = try Data(contentsOf: fileURL, options: .mappedIfSafe)
            let headers: [String: String] = [
                "Content-Type": contentType,
                "Content-Length": "\(data.count)",
                "Accept-Ranges": "bytes",
                "Cache-Control": "no-cache"
            ]
            if let response = HTTPURLResponse(
                url: requestURL,
                statusCode: 200,
                httpVersion: "HTTP/1.1",
                headerFields: headers
            ) {
                task.didReceive(response)
                task.didReceive(data)
                task.didFinish()
            } else {
                task.didFailWithError(URLError(.cannotParseResponse))
            }
        } catch {
            task.didFailWithError(error)
        }
    }

    private static let maxRangeChunkBytes = 2 * 1024 * 1024 // 2 MB cap per Range response

    private func parseRangeHeader(_ header: String, totalSize: Int) -> ClosedRange<Int>? {
        guard totalSize > 0, header.hasPrefix("bytes=") else { return nil }
        let spec = String(header.dropFirst("bytes=".count)).split(separator: ",").first ?? ""
        let parts = spec.split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 2 else { return nil }

        let start = Int(parts[0]) ?? 0
        let requestedEnd = parts[1].isEmpty
            ? min(start + Self.maxRangeChunkBytes - 1, totalSize - 1)
            : min(Int(parts[1]) ?? (totalSize - 1), totalSize - 1)
        let clampedEnd = min(requestedEnd, start + Self.maxRangeChunkBytes - 1)
        guard start >= 0, start <= clampedEnd, clampedEnd < totalSize else { return nil }
        return start...clampedEnd
    }

    private func sendNotFound(_ task: WKURLSchemeTask, url: URL) {
        if let response = HTTPURLResponse(
            url: url,
            statusCode: 404,
            httpVersion: "HTTP/1.1",
            headerFields: ["Content-Type": "text/plain; charset=utf-8"]
        ) {
            task.didReceive(response)
            task.didReceive(Data("Not found".utf8))
            task.didFinish()
        } else {
            task.didFailWithError(URLError(.fileDoesNotExist))
        }
    }
}
