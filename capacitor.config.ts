import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.worshipflow.ipad',
  appName: 'WorshipFlow',
  webDir: 'dist',
  backgroundColor: '#101216',
  server: {
    // Production iPadOS builds run 100% offline from the local Capacitor bundle.
    // No remote server URL is required for native HDMI/AirPlay operation.
    iosScheme: 'worshipflow',
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#101216',
    preferredContentMode: 'desktop',
    limitsNavigationsToAppBoundDomains: true,
    allowsLinkPreview: false,
  },
};

export default config;
