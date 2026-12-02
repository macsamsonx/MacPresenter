import type { CapacitorConfig } from '@capacitor/cli';

/**
 * WorshipFlow Capacitor Configuration (iPadOS 16.0+)
 *
 * Production builds bundle all frontend assets locally inside ios/App/App/public
 * and serve them from the internal `worshipflow://localhost` scheme with zero
 * dependency on Safari, localhost:5173, Wi-Fi, or a Windows host computer.
 */
const config: CapacitorConfig = {
  appId: 'app.worshipflow.ipad',
  appName: 'WorshipFlow',
  webDir: 'dist',
  backgroundColor: '#101216',
  server: {
    iosScheme: 'worshipflow',
    hostname: 'localhost',
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#101216',
    preferredContentMode: 'desktop',
    limitsNavigationsToAppBoundDomains: true,
    allowsLinkPreview: false,
    scrollEnabled: false,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#101216',
      overlaysWebView: false,
    },
  },
};

export default config;
