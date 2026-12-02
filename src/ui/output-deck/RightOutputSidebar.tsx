import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Eraser,
  ExternalLink,
  EyeOff,
  Grid,
  HdmiPort,
  ImageOff,
  RotateCcw,
  SlidersHorizontal,
  Trash,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { SlideStage } from '@/renderer';
import { getPlatformCapabilities } from '@/native/capabilities';
import { useEngineStore, useSyncStore, useWorkspaceStore } from '@/store';

export const RightOutputSidebar: React.FC = () => {
  const outputState = useEngineStore((s) => s.outputState);
  const previousSlide = useEngineStore((s) => s.previousSlide);
  const nextSlide = useEngineStore((s) => s.nextSlide);
  const clearText = useEngineStore((s) => s.clearText);
  const clearBackground = useEngineStore((s) => s.clearBackground);
  const clearAll = useEngineStore((s) => s.clearAll);
  const toggleBlackout = useEngineStore((s) => s.toggleBlackout);
  const toggleTestPattern = useEngineStore((s) => s.toggleTestPattern);
  const restoreOutput = useEngineStore((s) => s.restoreOutput);

  const adapters = useSyncStore((s) => s.adapters);
  const connectedDisplays = useSyncStore((s) => s.connectedDisplays);
  const presence = useSyncStore((s) => s.presence);
  const serverInfo = useSyncStore((s) => s.serverInfo);

  const resolveBackgroundUrl = useWorkspaceStore((s) => s.resolveBackgroundUrl);
  const markMediaAssetMissing = useWorkspaceStore((s) => s.markMediaAssetMissing);
  const openSettings = useWorkspaceStore((s) => s.openSettings);
  const showToast = useWorkspaceStore((s) => s.showToast);

  const caps = getPlatformCapabilities();
  const wireless = adapters.find((a) => a.kind === 'wireless-browser');
  const isConnected = wireless?.status === 'connected';
  const activeNativeDisplay = connectedDisplays.find((d) => d.isIndependent && d.isActiveOutput);

  const { textVisible, backgroundVisible, blackout, testPattern, outputEnabled } =
    outputState.layers;
  const isOutputDisabled = outputEnabled === false;

  const canGoPrev = outputState.liveSlideIndex > 0;
  const canGoNext =
    outputState.totalSlides > 0 &&
    (outputState.liveSlideIndex < outputState.totalSlides - 1 || !outputState.liveSlide);

  const handleCopyAudienceUrl = async () => {
    const url =
      serverInfo?.audienceUrl ??
      (typeof window !== 'undefined' ? `${window.location.origin}/output` : '/output');
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Copied audience URL: ${url}`);
    } catch {
      showToast(`Audience URL: ${url}`);
    }
  };

  return (
    <aside
      aria-label="Output control deck"
      className="flex h-full flex-col overflow-y-auto bg-[#1C2027]"
    >
      {/* Live Audience Output Monitor */}
      <div className="border-b border-[#303640] p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                blackout
                  ? 'bg-[#EF4444]'
                  : isOutputDisabled
                    ? 'bg-[#F59E0B]'
                    : testPattern
                      ? 'bg-[#3B82F6]'
                      : outputState.liveSlide
                        ? 'bg-[#22C55E]'
                        : 'bg-[#9CA3AF]'
              }`}
            />
            <span className="text-[11px] font-bold tracking-wider text-[#F5F5F5] uppercase">
              Live Output
            </span>
          </div>
          <div className="flex items-center gap-1">
            {blackout && (
              <span className="rounded-xs bg-[#EF4444] px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                Blackout
              </span>
            )}
            {!blackout && isOutputDisabled && (
              <span className="rounded-xs bg-[#F59E0B] px-1.5 py-0.5 text-[9px] font-bold text-black uppercase">
                Disabled
              </span>
            )}
            {!blackout && !isOutputDisabled && testPattern && (
              <span className="rounded-xs bg-[#3B82F6] px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                Test Card
              </span>
            )}
            {!blackout && !isOutputDisabled && !testPattern && !textVisible && (
              <span className="rounded-xs bg-[#F59E0B]/20 px-1.5 py-0.5 text-[9px] font-semibold text-[#F59E0B] uppercase">
                No Text
              </span>
            )}
            {!blackout && !isOutputDisabled && !testPattern && !backgroundVisible && (
              <span className="rounded-xs bg-[#F59E0B]/20 px-1.5 py-0.5 text-[9px] font-semibold text-[#F59E0B] uppercase">
                No BG
              </span>
            )}
          </div>
        </div>

        <div
          className={`overflow-hidden rounded-xs border-2 ${
            blackout
              ? 'border-[#EF4444]'
              : testPattern
                ? 'border-[#3B82F6]'
                : outputState.liveSlide
                  ? 'border-[#22C55E]'
                  : 'border-[#303640]'
          }`}
        >
          <SlideStage
            testId="live-output-monitor"
            slide={outputState.liveSlide}
            background={outputState.background}
            layers={outputState.layers}
            resolveAssetUrl={resolveBackgroundUrl}
            onMediaError={(ref) => markMediaAssetMissing(ref.assetId)}
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#9CA3AF]">
          <span className="truncate font-medium text-[#F5F5F5]">
            {outputState.liveSlide
              ? `${outputState.presentationTitle ?? ''} · ${outputState.liveSlide.label}`
              : 'Standby — Tap any slide to go live'}
          </span>
          <span className="shrink-0 font-mono tabular-nums">
            {outputState.liveSlideIndex >= 0
              ? `${outputState.liveSlideIndex + 1}/${outputState.totalSlides}`
              : `0/${outputState.totalSlides}`}
          </span>
        </div>
      </div>

      {/* Next Slide Preview */}
      <div className="border-b border-[#303640] p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
            <span className="text-[11px] font-bold tracking-wider text-[#9CA3AF] uppercase">
              Next Slide
            </span>
          </div>
          <span className="truncate text-[10px] text-[#9CA3AF]">
            {outputState.nextSlide ? outputState.nextSlide.label : 'End of Deck'}
          </span>
        </div>

        <div className="overflow-hidden rounded-xs border border-[#F59E0B]/60 bg-black">
          <SlideStage
            testId="next-slide-preview"
            slide={outputState.nextSlide}
            background={outputState.background}
            layers={{
              textVisible: true,
              backgroundVisible: true,
              blackout: false,
              testPattern: false,
              outputEnabled: true,
            }}
            resolveAssetUrl={resolveBackgroundUrl}
            animateMotion={false}
          />
        </div>
      </div>

      {/* Output Connection & Display Manager Strip */}
      <div className="border-b border-[#303640] bg-[#161A20] px-2.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            {activeNativeDisplay ? (
              <HdmiPort className="h-3.5 w-3.5 shrink-0 text-[#22C55E]" />
            ) : isConnected ? (
              <Wifi className="h-3.5 w-3.5 shrink-0 text-[#22C55E]" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
            )}
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-[#F5F5F5]">
                {activeNativeDisplay
                  ? activeNativeDisplay.name
                  : isConnected
                    ? 'Wireless Sync Active'
                    : 'Standalone Offline'}
              </div>
              <div className="text-[10px] text-[#9CA3AF] tabular-nums">
                {activeNativeDisplay
                  ? `${activeNativeDisplay.width}×${activeNativeDisplay.height} · Independent`
                  : `${presence.connectedAudiences} audience ${
                      presence.connectedAudiences === 1 ? 'display' : 'displays'
                    } · ${presence.connectedControllers} controller`}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => openSettings('outputs')}
              title="Open Output Settings"
              aria-label="Open Output Settings"
              className="flex h-8 w-8 items-center justify-center rounded-xs border border-[#303640] bg-[#101216] text-[#9CA3AF] hover:border-[#3B82F6] hover:text-[#F5F5F5]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
            {!caps.isNativeCapacitor && (
              <>
                <button
                  type="button"
                  onClick={() => void handleCopyAudienceUrl()}
                  title="Copy /output LAN URL"
                  aria-label="Copy audience output URL"
                  className="flex h-8 w-8 items-center justify-center rounded-xs border border-[#303640] bg-[#101216] text-[#9CA3AF] hover:border-[#3B82F6] hover:text-[#F5F5F5]"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <a
                  href="/output"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Launch /output audience window"
                  className="flex h-8 items-center gap-1 rounded-xs border border-[#303640] bg-[#101216] px-2 text-[10px] font-medium text-[#F5F5F5] hover:border-[#3B82F6] hover:text-[#3B82F6]"
                >
                  <ExternalLink className="h-3 w-3" />
                  /output
                </a>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Transport Controls (Apple HIG 44px+ touch targets for landscape iPad) */}
      <div className="border-b border-[#303640] p-2.5">
        <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
          Slide Transport
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => previousSlide()}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xs border border-[#303640] bg-[#101216] text-xs font-semibold text-[#F5F5F5] transition-colors hover:border-[#3B82F6] hover:bg-[#232832] active:scale-[0.99] disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous Slide
          </button>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => nextSlide()}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xs bg-[#3B82F6] text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] active:scale-[0.99] disabled:opacity-35"
          >
            Next Slide
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Broadcast Layer Clear, Test Pattern & Blackout Controls */}
      <div className="space-y-2 p-2.5">
        <div className="text-[10px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
          Output Layers &amp; Override
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => clearText()}
            className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xs border text-xs font-medium transition-colors ${
              !textVisible
                ? 'border-[#F59E0B] bg-[#F59E0B]/20 text-[#F59E0B]'
                : 'border-[#303640] bg-[#101216] text-[#F5F5F5] hover:border-[#F59E0B]/70'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear Text
          </button>
          <button
            type="button"
            onClick={() => clearBackground()}
            className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xs border text-xs font-medium transition-colors ${
              !backgroundVisible
                ? 'border-[#F59E0B] bg-[#F59E0B]/20 text-[#F59E0B]'
                : 'border-[#303640] bg-[#101216] text-[#F5F5F5] hover:border-[#F59E0B]/70'
            }`}
          >
            <ImageOff className="h-3.5 w-3.5" />
            Clear BG
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => clearAll()}
            className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xs border text-xs font-medium transition-colors ${
              !textVisible && !backgroundVisible
                ? 'border-[#F59E0B] bg-[#F59E0B]/20 text-[#F59E0B]'
                : 'border-[#303640] bg-[#101216] text-[#F5F5F5] hover:border-[#F59E0B]/70'
            }`}
          >
            <Trash className="h-3.5 w-3.5" />
            Clear All
          </button>
          <button
            type="button"
            aria-pressed={Boolean(testPattern)}
            onClick={() => toggleTestPattern()}
            className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xs border text-xs font-medium transition-colors ${
              testPattern
                ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                : 'border-[#303640] bg-[#101216] text-[#F5F5F5] hover:border-[#3B82F6]'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            Test Card
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            aria-pressed={blackout}
            onClick={() => toggleBlackout()}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xs border text-xs font-bold tracking-wide uppercase transition-colors ${
              blackout
                ? 'border-[#EF4444] bg-[#EF4444] text-white'
                : 'border-[#EF4444]/60 bg-[#EF4444]/15 text-[#EF4444] hover:bg-[#EF4444]/25'
            }`}
          >
            <EyeOff className="h-4 w-4" />
            Blackout
          </button>
          <button
            type="button"
            onClick={() => restoreOutput()}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xs border border-[#22C55E]/60 bg-[#22C55E]/15 text-xs font-bold tracking-wide text-[#22C55E] uppercase transition-colors hover:bg-[#22C55E]/25"
          >
            <RotateCcw className="h-4 w-4" />
            Restore
          </button>
        </div>
      </div>
    </aside>
  );
};
