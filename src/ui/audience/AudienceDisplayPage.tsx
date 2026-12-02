import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  MediaAsset,
  MediaBackgroundRef,
  OutputState,
  ServerToClientEvents,
} from '@/types';
import { createInitialOutputState } from '@/engine/PresentationEngine';
import { SlideStage } from '@/renderer';
import { db } from '@/db/database';
import { WORSHIPFLOW_BROADCAST_CHANNEL } from '@/output/LocalBroadcastAdapter';
import {
  getStoredAudiencePin,
  getSyncServerOrigin,
  setStoredAudiencePin,
} from '@/sync/socketClient';
import { getOrCreateAssetObjectUrl } from '@/modules/media/mediaImporter';
import { getPlatformCapabilities, mediaStorageAdapter } from '@/native';

declare global {
  interface Window {
    __WORSHIPFLOW_NATIVE_STATE__?: (state: OutputState) => void;
  }
}

type AudienceConnectionState = 'connected' | 'connecting' | 'disconnected' | 'pin-required';

/**
 * Pure audience presentation route mounted at `/output`.
 * Contains strictly 16:9 presentation content with zero controller chrome.
 *
 * Operates in three clean modes:
 * 1. Native iPadOS External Display (HDMI / AirPlay Extended WKWebView): receives state directly
 *    from `ExternalDisplayManager.swift` via `window.__WORSHIPFLOW_NATIVE_STATE__` with zero network.
 * 2. Local LAN Wireless Browser Receiver: receives real-time Socket.IO sync from host sync server.
 * 3. Same-Device Offline Fallback: instant `BroadcastChannel` sync on the same browser.
 */
export const AudienceDisplayPage: React.FC = () => {
  const isNativeExternalHost =
    getPlatformCapabilities().isNativeCapacitor ||
    (typeof window !== 'undefined' && window.location.protocol === 'worshipflow:');

  const [outputState, setOutputState] = useState<OutputState>(() => createInitialOutputState());
  const [connectionState, setConnectionState] = useState<AudienceConnectionState>(() =>
    isNativeExternalHost ? 'connected' : 'connecting',
  );
  const [audiencePin, setAudiencePin] = useState<string>(() => getStoredAudiencePin());
  const [pinDraft, setPinDraft] = useState<string>(() => getStoredAudiencePin());
  const [pinError, setPinError] = useState<string | null>(null);
  const [localAssets, setLocalAssets] = useState<Record<string, MediaAsset>>({});

  const lastRevisionRef = useRef<number>(-1);

  const applyIncomingState = useCallback((incoming: OutputState) => {
    if (!incoming) return;
    if (incoming.revision >= lastRevisionRef.current || incoming.revision === 0) {
      lastRevisionRef.current = incoming.revision;
      setOutputState(incoming);
    }
  }, []);

  // Load local IndexedDB media assets (read-only) so same-device browser offline Blobs resolve cleanly
  useEffect(() => {
    if (isNativeExternalHost) return undefined;
    let active = true;
    const loadAssets = async () => {
      try {
        const list = await db.mediaAssets.toArray();
        if (!active) return;
        const map: Record<string, MediaAsset> = {};
        for (const asset of list) {
          map[asset.id] = asset;
        }
        setLocalAssets(map);
      } catch {
        // Ignore if IndexedDB is restricted in audience context
      }
    };
    void loadAssets();
    return () => {
      active = false;
    };
  }, [isNativeExternalHost, outputState.background?.assetId]);

  const resolveAssetUrl = useCallback(
    (ref: MediaBackgroundRef): string | undefined => {
      // 1. Native iPadOS HDMI/AirPlay WKWebView serves app-local media from WorshipFlowBundleSchemeHandler
      if (isNativeExternalHost && ref.nativeExternalPath) {
        return ref.nativeExternalPath;
      }

      const nativeExternal = mediaStorageAdapter.resolveExternalDisplayUrl(ref);
      if (nativeExternal && isNativeExternalHost) {
        return nativeExternal;
      }

      // 2. Same-device browser IndexedDB Blob
      const local = localAssets[ref.assetId];
      if (local && !local.isBuiltin && local.blob) {
        return getOrCreateAssetObjectUrl(local);
      }

      // 3. Local LAN media relay URL
      if (ref.lanUrl) {
        if (ref.lanUrl.startsWith('http')) return ref.lanUrl;
        const origin = getSyncServerOrigin();
        return origin ? `${origin}${ref.lanUrl}` : ref.lanUrl;
      }

      return undefined;
    },
    [isNativeExternalHost, localAssets],
  );

  // 1. Native Swift / Capacitor external-display injection hook (zero-network HDMI & AirPlay)
  useEffect(() => {
    window.__WORSHIPFLOW_NATIVE_STATE__ = (nativeState: OutputState) => {
      applyIncomingState(nativeState);
      setConnectionState('connected');
    };
    return () => {
      delete window.__WORSHIPFLOW_NATIVE_STATE__;
    };
  }, [applyIncomingState]);

  // 2. Same-device offline BroadcastChannel fallback (browser mode)
  useEffect(() => {
    if (isNativeExternalHost || typeof BroadcastChannel === 'undefined') return undefined;
    const channel = new BroadcastChannel(WORSHIPFLOW_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent<{ type?: string; payload?: OutputState }>) => {
      if (event.data?.type === 'state' && event.data.payload) {
        applyIncomingState(event.data.payload);
      }
    };
    channel.postMessage({ type: 'request-state' });
    return () => {
      channel.close();
    };
  }, [isNativeExternalHost, applyIncomingState]);

  // 3. Local LAN Socket.IO synchronization (only when running in browser wireless receiver mode)
  useEffect(() => {
    if (isNativeExternalHost) return undefined;
    const origin = getSyncServerOrigin();
    if (!origin) return undefined;

    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(origin, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      auth: {
        role: 'audience',
        audiencePin: audiencePin || undefined,
        deviceName: 'Audience Display',
      },
    });

    socket.on('connect', () => {
      setConnectionState('connected');
      setPinError(null);
      socket.emit('output:request-state');
    });

    socket.on('disconnect', () => {
      setConnectionState('disconnected');
    });

    socket.on('connect_error', (err) => {
      if (err.message === 'AUDIENCE_PIN_REQUIRED') {
        setConnectionState('pin-required');
        setPinError('Enter the Audience Display PIN configured on the controller.');
        socket.disconnect();
        return;
      }
      setConnectionState('disconnected');
    });

    socket.on('output:state', (remoteState) => {
      applyIncomingState(remoteState);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [isNativeExternalHost, audiencePin, applyIncomingState]);

  const handleToggleFullscreen = () => {
    if (isNativeExternalHost || typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  if (connectionState === 'pin-required') {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-black p-6 text-[#F5F5F5]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setStoredAudiencePin(pinDraft.trim());
            setAudiencePin(pinDraft.trim());
            setConnectionState('connecting');
          }}
          className="w-full max-w-xs space-y-3 rounded-xs border border-[#303640] bg-[#1C2027] p-5"
        >
          <div className="text-sm font-semibold">Audience Display PIN</div>
          <p className="text-xs text-[#9CA3AF]">
            This sanctuary display requires the read-only PIN from Settings → Wireless Sync.
          </p>
          <input
            type="text"
            inputMode="numeric"
            value={pinDraft}
            onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="4-digit PIN"
            autoFocus
            className="h-10 w-full rounded-xs border border-[#303640] bg-[#101216] px-3 text-center font-mono text-base tracking-[0.25em] text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
          />
          {pinError && <div className="text-xs text-[#EF4444]">{pinError}</div>}
          <button
            type="submit"
            className="h-9 w-full rounded-xs bg-[#3B82F6] text-xs font-semibold text-white hover:bg-[#2563EB]"
          >
            Connect Display
          </button>
        </form>
      </div>
    );
  }

  return (
    <div
      data-testid="audience-output-root"
      onDoubleClick={handleToggleFullscreen}
      className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-black"
    >
      {/* Strictly 16:9 letterboxed/pillarboxed presentation frame */}
      <div className="flex h-full w-full items-center justify-center">
        <div
          className="aspect-video max-h-full max-w-full"
          style={{ width: 'min(100vw, calc(100vh * 16 / 9))' }}
        >
          <SlideStage
            testId="audience-slide-stage"
            slide={outputState.liveSlide}
            background={outputState.background}
            layers={outputState.layers}
            resolveAssetUrl={resolveAssetUrl}
          />
        </div>
      </div>

      {/* Discreet corner status badge shown ONLY while disconnected in browser wireless mode */}
      {!isNativeExternalHost && connectionState !== 'connected' && (
        <div
          role="status"
          className="pointer-events-none fixed right-3 bottom-3 rounded-xs border border-[#303640] bg-[#101216]/85 px-2.5 py-1 text-[10px] font-medium text-[#9CA3AF]"
        >
          {connectionState === 'connecting'
            ? 'Connecting to WorshipFlow controller…'
            : 'Reconnecting to controller…'}
        </div>
      )}
    </div>
  );
};
