import { registerPlugin } from '@capacitor/core';
import type { OutputState } from '@/types';
import { getPlatformCapabilities } from './capabilities';

export interface ExternalScreenDescriptor {
  screenId: string;
  name: string;
  width: number;
  height: number;
  transport: 'hdmi' | 'airplay' | 'external';
}

export interface ExternalDisplayPluginContract {
  getConnectedScreens(): Promise<{ screens: ExternalScreenDescriptor[] }>;
  startExternalOutput(options: { outputRoute: string }): Promise<{ started: boolean }>;
  stopExternalOutput(): Promise<{ stopped: boolean }>;
  pushOutputState(options: { stateJson: string }): Promise<{ delivered: boolean }>;
}

/**
 * Typed Capacitor plugin bridge that maps to `native/ios/WorshipFlowExternalDisplay/ExternalDisplayPlugin.swift`.
 * In web browser runtimes, calls safely report native unavailability without faking HDMI/AirPlay output.
 */
const NativeExternalDisplay = registerPlugin<ExternalDisplayPluginContract>('ExternalDisplay');

export const externalDisplayBridge = {
  isAvailable(): boolean {
    return getPlatformCapabilities().supportsNativeHdmi;
  },

  async getConnectedScreens(): Promise<ExternalScreenDescriptor[]> {
    if (!this.isAvailable()) return [];
    const res = await NativeExternalDisplay.getConnectedScreens();
    return res.screens ?? [];
  },

  async start(outputRoute = '/output'): Promise<boolean> {
    if (!this.isAvailable()) return false;
    const res = await NativeExternalDisplay.startExternalOutput({ outputRoute });
    return Boolean(res.started);
  },

  async stop(): Promise<boolean> {
    if (!this.isAvailable()) return false;
    const res = await NativeExternalDisplay.stopExternalOutput();
    return Boolean(res.stopped);
  },

  async pushState(state: OutputState): Promise<boolean> {
    if (!this.isAvailable()) return false;
    const res = await NativeExternalDisplay.pushOutputState({
      stateJson: JSON.stringify(state),
    });
    return Boolean(res.delivered);
  },
};
