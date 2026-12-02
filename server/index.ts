import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  DeviceRole,
  ServerInfoResponse,
  ServerToClientEvents,
  SyncPresencePayload,
} from '../src/types/sync';
import type { OutputState } from '../src/types/output';
import { isLoopbackAddress, isPrivateLanOrigin, PairingManager } from './pairing';
import { SyncStateStore } from './state';
import { LanMediaStore } from './mediaStore';

interface SocketData {
  role: DeviceRole;
  deviceId?: string;
  deviceName?: string;
}

export interface SyncServerOptions {
  port?: number;
  clientPort?: number;
  host?: string;
  persistPath?: string | null;
}

export interface RunningSyncServer {
  httpServer: http.Server;
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
  pairing: PairingManager;
  stateStore: SyncStateStore;
  mediaStore: LanMediaStore;
  port: number;
  lanIp: string;
  close: () => Promise<void>;
}

export function detectLocalLanIp(): string {
  const interfaces = os.networkInterfaces();
  const preferredOrder = ['wi-fi', 'wifi', 'wlan', 'en0', 'ethernet', 'eth0'];
  const candidates: Array<{ name: string; address: string; score: number }> = [];

  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    for (const info of list) {
      if (info.family !== 'IPv4' || info.internal) continue;
      if (info.address.startsWith('169.254.')) continue; // link-local
      const lower = name.toLowerCase();
      let score = 10;
      const idx = preferredOrder.findIndex((hint) => lower.includes(hint));
      if (idx !== -1) score = 100 - idx * 5;
      if (lower.includes('vethernet') || lower.includes('virtual') || lower.includes('wsl')) {
        score -= 40;
      }
      candidates.push({ name, address: info.address, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address ?? '127.0.0.1';
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

async function readJsonBody<T>(req: IncomingMessage, maxBytes = 64 * 1024): Promise<T> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.byteLength;
    if (total > maxBytes) {
      throw new Error('Request payload too large');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return (raw ? JSON.parse(raw) : {}) as T;
}

async function readBinaryBody(req: IncomingMessage, maxBytes = 52 * 1024 * 1024): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.byteLength;
    if (total > maxBytes) {
      throw new Error('Media upload exceeds maximum allowed size');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

function applyLanCors(req: IncomingMessage, res: ServerResponse): boolean {
  const origin = req.headers.origin;
  if (!isPrivateLanOrigin(origin)) {
    sendJson(res, 403, { error: 'Forbidden: WorshipFlow sync server only accepts local network origins.' });
    return false;
  }
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-worshipflow-token');
  return true;
}

export async function createSyncServer(options: SyncServerOptions = {}): Promise<RunningSyncServer> {
  const requestedPort = options.port ?? Number(process.env.WORSHIPFLOW_SYNC_PORT ?? 3001);
  const clientPort = options.clientPort ?? Number(process.env.WORSHIPFLOW_CLIENT_PORT ?? 5173);
  const host = options.host ?? '0.0.0.0';
  const persistPath =
    options.persistPath === undefined
      ? path.resolve(process.cwd(), '.worshipflow-devices.json')
      : options.persistPath;

  const lanIp = detectLocalLanIp();
  const pairing = new PairingManager(persistPath);
  const stateStore = new SyncStateStore();
  const mediaStore = new LanMediaStore();

  const connectedControllers = new Map<string, Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>>();
  const connectedAudiences = new Set<string>();

  const getPresencePayload = (): SyncPresencePayload => {
    const connectedDeviceIds = new Set<string>();
    for (const sock of connectedControllers.values()) {
      if (sock.data.deviceId) connectedDeviceIds.add(sock.data.deviceId);
    }
    return {
      connectedAudiences: connectedAudiences.size,
      connectedControllers: connectedControllers.size,
      pairedDevices: pairing.listDevices(connectedDeviceIds),
    };
  };

  let broadcastPresence = () => {};

  const getRequestToken = (req: IncomingMessage): string | undefined => {
    const header = req.headers['x-worshipflow-token'];
    if (Array.isArray(header)) return header[0];
    return header;
  };

  const isLocalRequest = (req: IncomingMessage): boolean => {
    const remote = req.socket.remoteAddress;
    // When proxied by Vite on the same host, check x-forwarded-for carefully
    const xff = req.headers['x-forwarded-for'];
    const forwardedIp = Array.isArray(xff) ? xff[0] : xff?.split(',')[0]?.trim();
    if (forwardedIp) {
      return isLoopbackAddress(forwardedIp);
    }
    return isLoopbackAddress(remote);
  };

  const httpServer = http.createServer(async (req, res) => {
    if (!applyLanCors(req, res)) return;

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);
    const pathname = url.pathname;

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, { ok: true, service: 'worshipflow-sync', version: '0.1.0' });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/server-info') {
        const token = getRequestToken(req);
        const authorizedController = pairing.verifyControllerToken(token);
        const local = isLocalRequest(req);
        const canViewPins = local || Boolean(authorizedController);

        const actualPort = (httpServer.address() as { port?: number } | null)?.port ?? requestedPort;
        const info: ServerInfoResponse = {
          serverVersion: '0.1.0',
          lanIp,
          clientPort,
          syncPort: actualPort,
          controllerUrl: `http://${lanIp}:${clientPort}`,
          audienceUrl: `http://${lanIp}:${clientPort}/output`,
          pairingRequired: true,
          pairingPin: canViewPins ? pairing.getPairingPin() : undefined,
          audiencePinEnabled: pairing.isAudiencePinEnabled(),
          audiencePin: canViewPins ? pairing.getAudiencePin() : undefined,
          connectedAudiences: connectedAudiences.size,
          connectedControllers: connectedControllers.size,
        };
        sendJson(res, 200, info);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/pair/local-host') {
        if (!isLocalRequest(req)) {
          sendJson(res, 403, {
            error: 'Local host auto-pairing is restricted to loopback connections. Pair with the 6-digit PIN instead.',
          });
          return;
        }
        const body = await readJsonBody<{ deviceName?: string }>(req);
        const result = pairing.bootstrapLocalHost(body.deviceName || 'Windows Host Console');
        broadcastPresence();
        sendJson(res, 200, result);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/pair') {
        const body = await readJsonBody<{ pin?: string; deviceName?: string; role?: DeviceRole }>(req);
        if (!body.pin) {
          sendJson(res, 400, { error: 'Pairing PIN is required.' });
          return;
        }
        const result = pairing.pairWithPin(body.pin, body.deviceName || 'iPad Controller', 'controller');
        if (!result) {
          sendJson(res, 401, { error: 'Invalid 6-digit pairing PIN.' });
          return;
        }
        broadcastPresence();
        sendJson(res, 200, result);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/pairing/regenerate-pin') {
        const controller = pairing.verifyControllerToken(getRequestToken(req));
        if (!controller && !isLocalRequest(req)) {
          sendJson(res, 401, { error: 'Authorized controller token required.' });
          return;
        }
        const pairingPin = pairing.regeneratePairingPin();
        sendJson(res, 200, { pairingPin });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/pairing/revoke') {
        const controller = pairing.verifyControllerToken(getRequestToken(req));
        if (!controller && !isLocalRequest(req)) {
          sendJson(res, 401, { error: 'Authorized controller token required.' });
          return;
        }
        const body = await readJsonBody<{ deviceId?: string }>(req);
        if (!body.deviceId) {
          sendJson(res, 400, { error: 'deviceId is required.' });
          return;
        }
        const revoked = pairing.revokeDevice(body.deviceId);
        // Disconnect any live socket belonging to that device immediately
        for (const sock of connectedControllers.values()) {
          if (sock.data.deviceId === body.deviceId) {
            sock.emit('auth:error', {
              code: 'INVALID_TOKEN',
              message: 'This controller device was revoked by the host.',
            });
            sock.disconnect(true);
          }
        }
        broadcastPresence();
        sendJson(res, 200, { ok: revoked });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/pairing/audience-pin') {
        const controller = pairing.verifyControllerToken(getRequestToken(req));
        if (!controller && !isLocalRequest(req)) {
          sendJson(res, 401, { error: 'Authorized controller token required.' });
          return;
        }
        const body = await readJsonBody<{ enabled?: boolean }>(req);
        pairing.setAudiencePinEnabled(Boolean(body.enabled));
        sendJson(res, 200, {
          audiencePinEnabled: pairing.isAudiencePinEnabled(),
          audiencePin: pairing.getAudiencePin(),
        });
        return;
      }

      // Authenticated local LAN media upload for imported image/video backgrounds
      if (req.method === 'POST' && pathname.startsWith('/api/media/')) {
        const controller = pairing.verifyControllerToken(getRequestToken(req));
        if (!controller && !isLocalRequest(req)) {
          sendJson(res, 401, { error: 'Authorized controller required to upload media.' });
          return;
        }
        const mediaId = decodeURIComponent(pathname.slice('/api/media/'.length));
        const mimeType = String(req.headers['content-type'] ?? 'application/octet-stream');
        const buffer = await readBinaryBody(req);
        const stored = mediaStore.put(mediaId, mimeType, buffer);
        if (!stored.ok) {
          sendJson(res, 400, { error: stored.error });
          return;
        }
        sendJson(res, 200, { ok: true, id: mediaId, lanUrl: `/api/media/${encodeURIComponent(mediaId)}` });
        return;
      }

      // Local LAN media playback endpoint (supports HTTP Range for smooth HTML5 video looping)
      if (req.method === 'GET' && pathname.startsWith('/api/media/')) {
        const mediaId = decodeURIComponent(pathname.slice('/api/media/'.length));
        const item = mediaStore.get(mediaId);
        if (!item) {
          sendJson(res, 404, { error: 'Media asset not found in LAN cache.' });
          return;
        }
        const totalSize = item.buffer.byteLength;
        const rangeHeader = req.headers.range;
        if (rangeHeader) {
          const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
          if (match) {
            const start = Number(match[1]);
            const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
            if (start < totalSize && start <= end) {
              const chunk = item.buffer.subarray(start, end + 1);
              res.writeHead(206, {
                'Content-Range': `bytes ${start}-${end}/${totalSize}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': chunk.byteLength,
                'Content-Type': item.mimeType,
                'Cache-Control': 'private, max-age=3600',
              });
              res.end(chunk);
              return;
            }
          }
        }
        res.writeHead(200, {
          'Content-Type': item.mimeType,
          'Content-Length': totalSize,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'private, max-age=3600',
        });
        res.end(item.buffer);
        return;
      }

      sendJson(res, 404, { error: 'Route not found.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Internal server error';
      sendJson(res, 400, { error: message });
    }
  });

  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(
    httpServer,
    {
      cors: {
        origin: (origin, callback) => {
          if (isPrivateLanOrigin(origin)) {
            callback(null, true);
          } else {
            callback(new Error('Origin rejected: local network access only.'));
          }
        },
        methods: ['GET', 'POST'],
      },
      maxHttpBufferSize: 2 * 1024 * 1024,
    },
  );

  broadcastPresence = () => {
    io.emit('sync:presence', getPresencePayload());
  };

  // Enforce device role & controller token authorization before accepting socket sessions
  io.use((socket, next) => {
    const auth = socket.handshake.auth as {
      role?: DeviceRole;
      token?: string;
      audiencePin?: string;
      deviceName?: string;
    };

    const role: DeviceRole = auth?.role === 'controller' ? 'controller' : 'audience';

    if (role === 'controller') {
      const record = pairing.verifyControllerToken(auth?.token);
      if (!record) {
        const err = new Error('AUTH_REQUIRED');
        next(err);
        return;
      }
      socket.data.role = 'controller';
      socket.data.deviceId = record.id;
      socket.data.deviceName = record.name;
      next();
      return;
    }

    // Read-only audience display
    if (!pairing.verifyAudiencePin(auth?.audiencePin)) {
      const err = new Error('AUDIENCE_PIN_REQUIRED');
      next(err);
      return;
    }
    socket.data.role = 'audience';
    socket.data.deviceName = auth?.deviceName || 'Audience Display';
    next();
  });

  io.on('connection', (socket) => {
    if (socket.data.role === 'controller') {
      connectedControllers.set(socket.id, socket);
    } else {
      connectedAudiences.add(socket.id);
    }

    // Immediate initial state synchronization on every connect/reconnect
    socket.emit('output:state', stateStore.getState());
    broadcastPresence();

    socket.on('output:request-state', () => {
      socket.emit('output:state', stateStore.getState());
    });

    socket.on('presence:request', () => {
      socket.emit('sync:presence', getPresencePayload());
    });

    socket.on('output:push', (incomingState: OutputState, ack) => {
      if (socket.data.role !== 'controller') {
        socket.emit('auth:error', {
          code: 'FORBIDDEN_ROLE',
          message: 'Audience display sockets are read-only and cannot modify live output.',
        });
        ack?.({ ok: false, error: 'FORBIDDEN_ROLE' });
        return;
      }

      const token = (socket.handshake.auth as { token?: string })?.token;
      if (!pairing.verifyControllerToken(token)) {
        socket.emit('auth:error', {
          code: 'INVALID_TOKEN',
          message: 'Controller session is no longer authorized.',
        });
        ack?.({ ok: false, error: 'INVALID_TOKEN' });
        socket.disconnect(true);
        return;
      }

      const saved = stateStore.updateState(incomingState);
      socket.broadcast.emit('output:state', saved);
      ack?.({ ok: true });
    });

    socket.on('disconnect', () => {
      connectedControllers.delete(socket.id);
      connectedAudiences.delete(socket.id);
      broadcastPresence();
    });
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(requestedPort, host, () => {
      httpServer.off('error', reject);
      resolve();
    });
  });

  const address = httpServer.address();
  const actualPort = typeof address === 'object' && address ? address.port : requestedPort;

  const close = async () => {
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
    if (httpServer.listening) {
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });
    }
  };

  return {
    httpServer,
    io,
    pairing,
    stateStore,
    mediaStore,
    port: actualPort,
    lanIp,
    close,
  };
}

// Run standalone when launched directly via `tsx server/index.ts`
const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  createSyncServer()
    .then((server) => {
      const clientPort = Number(process.env.WORSHIPFLOW_CLIENT_PORT ?? 5173);
      console.log('');
      console.log('┌──────────────────────────────────────────────────────────────┐');
      console.log('│  WorshipFlow Local Wireless Sync Server (LAN Only)          │');
      console.log('├──────────────────────────────────────────────────────────────┤');
      console.log(`│  Sync Engine Port : http://127.0.0.1:${server.port}                  │`);
      console.log(`│  LAN Controller   : http://${server.lanIp}:${clientPort}           │`);
      console.log(`│  Audience Output  : http://${server.lanIp}:${clientPort}/output    │`);
      console.log(`│  6-Digit Pair PIN : ${server.pairing.getPairingPin()}                                   │`);
      console.log('└──────────────────────────────────────────────────────────────┘');
      console.log('');
    })
    .catch((err) => {
      console.error('Failed to start WorshipFlow sync server:', err);
      process.exit(1);
    });
}
