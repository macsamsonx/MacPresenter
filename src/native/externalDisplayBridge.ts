import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { ConnectedDisplayDescriptor, OutputState } from '@/types';
import { getPlatformCapabilities } from './capabilities';

export interface ExternalDisplayPluginContract {
  getConnectedScreens(): Promise<{ screens: ConnectedDisplayDescriptor[] }>;
  refreshDisplays(): Promise<{ screens: ConnectedDisplayDescriptor[] }>;
  startExternalOutput(options: {
    outputRoute: string;
    screenId?: string;
  }): Promise<{ started: boolean; screen?: ConnectedDisplayDescriptor; error?: string }>;
  stopExternalOutput(): Promise<{ stopped: boolean }>;
  pushOutputState(options: { stateJson: string }): Promise<{ delivered: boolean; error?: string }>;
  addListener(
    eventName: 'displayChanged',
    listenerFunc: (payload: { screens: ConnectedDisplayDescriptor[]; reason?: string }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'bridgeError',
    listenerFunc: (payload: { code: string; message: string }) => void,
  ): Promise<PluginListenerHandle>;
}

/**
 * Typed Capacitor plugin bridge mapping to `ios/App/App/WorshipFlow/ExternalDisplayPlugin.swift`.
 * In web browser runtimes, calls safely report native unavailability without faking HDMI/AirPlay output.
 * All native calls isolate bridge exceptions so presentation control never crashes.
 */
const NativeExternalDisplay = registerPlugin<ExternalDisplayPluginContract>('ExternalDisplay');

export interface ExternalDisplayOperationResult {
  ok: boolean;
  error?: string;
  screen?: ConnectedDisplayDescriptor;
}

export const externalDisplayBridge = {
  isAvailable(): boolean {
    return getPlatformCapabilities().supportsNativeHdmi;
  },

  async getConnectedScreens(): Promise<{
    screens: ConnectedDisplayDescriptor[];
    error?: string;
  }> {
    if (!this.isAvailable()) return { screens: [] };
    try {
      const res = await NativeExternalDisplay.getConnectedScreens();
      return { screens: Array.isArray(res?.screens) ? res.screens : [] };
    } catch (err) {
      return {
        screens: [],
        error: err instanceof Error ? err.message : 'Native display query failed.',
      };
    }
  },

  async refreshDisplays(): Promise<{
    screens: ConnectedDisplayDescriptor[];
    error?: string;
  }> {
    if (!this.isAvailable()) return { screens: [] };
    try {
      const res = await NativeExternalDisplay.refreshDisplays();
      return { screens: Array.isArray(res?.screens) ? res.screens : [] };
    } catch (err) {
      return {
        screens: [],
        error: err instanceof Error ? err.message : 'Failed to refresh external displays.',
      };
    }
  },

  async start(
    outputRoute = '/output',
    screenId?: string,
  ): Promise<ExternalDisplayOperationResult> {
    if (!this.isAvailable()) {
      return { ok: false, error: 'Native external display requires the installed iPadOS app.' };
    }
    try {
      const res = await NativeExternalDisplay.startExternalOutput({ outputRoute, screenId });
      return {
        ok: Boolean(res?.started),
        screen: res?.screen,
        error: res?.error,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to start external display output.',
      };
    }
  },

  async stop(): Promise<ExternalDisplayOperationResult> {
    if (!this.isAvailable()) return { ok: false };
    try {
      const res = await NativeExternalDisplay.stopExternalOutput();
      return { ok: Boolean(res?.stopped) };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to stop external display output.',
      };
    }
  },

  async pushState(state: OutputState): Promise<ExternalDisplayOperationResult> {
    if (!this.isAvailable()) return { ok: false };
    try {
      const res = await NativeExternalDisplay.pushOutputState({
        stateJson: JSON.stringify(state),
      });
      return { ok: Boolean(res?.delivered), error: res?.error };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Native display state push failed.',
      };
    }
  },

  async subscribeDisplayChanges(
    listener: (payload: { screens: ConnectedDisplayDescriptor[]; reason?: string }) => void,
  ): Promise<() => void> {
    if (!this.isAvailable()) return () => {};
    try {
      const handle = await NativeExternalDisplay.addListener('displayChanged', listener);
      return () => {
        void handle.remove();
      };
    } catch {
      return () => {};
    }
  },

  async subscribeErrors(
    listener: (payload: { code: string; message: string }) => void,
  ): Promise<() => void> {
    if (!this.isAvailable()) return () => {};
    try {
      const handle = await NativeExternalDisplay.addListener('bridgeError', listener);
      return () => {
        void handle.remove();
      };
    } catch {
      return () => {};
    }
  },
};
