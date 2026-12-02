// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const IOS_APP_DIR = path.join(ROOT, 'ios', 'App', 'App');

describe('Native iPadOS Xcode Project, Swift Plugins & CI Integrity', () => {
  it('registers all six WorshipFlow Swift source files and PrivacyInfo.xcprivacy in project.pbxproj', () => {
    const pbxproj = fs.readFileSync(
      path.join(ROOT, 'ios', 'App', 'App.xcodeproj', 'project.pbxproj'),
      'utf8',
    );

    const swiftFiles = [
      'WorshipFlowBundleSchemeHandler.swift',
      'ExternalDisplayManager.swift',
      'ExternalDisplaySceneDelegate.swift',
      'ExternalDisplayPlugin.swift',
      'ScreenWakePlugin.swift',
      'WorshipFlowBridgeViewController.swift',
    ];

    for (const file of swiftFiles) {
      expect(fs.existsSync(path.join(IOS_APP_DIR, 'WorshipFlow', file))).toBe(true);
      expect(pbxproj).toContain(`${file} in Sources`);
    }

    expect(fs.existsSync(path.join(IOS_APP_DIR, 'PrivacyInfo.xcprivacy'))).toBe(true);
    expect(pbxproj).toContain('PrivacyInfo.xcprivacy in Resources');
    expect(pbxproj).toContain('IPHONEOS_DEPLOYMENT_TARGET = 16.0;');
    expect(pbxproj).toContain('TARGETED_DEVICE_FAMILY = 2;');
    expect(pbxproj).toContain('PRODUCT_BUNDLE_IDENTIFIER = app.worshipflow.ipad;');
    expect(pbxproj).toContain('PRODUCT_NAME = "$(TARGET_NAME)";');
  });

  it('wires Capacitor 9 CAPInstancePlugin registration and strict /output navigation guard in Swift', () => {
    const extPlugin = fs.readFileSync(
      path.join(IOS_APP_DIR, 'WorshipFlow', 'ExternalDisplayPlugin.swift'),
      'utf8',
    );
    const wakePlugin = fs.readFileSync(
      path.join(IOS_APP_DIR, 'WorshipFlow', 'ScreenWakePlugin.swift'),
      'utf8',
    );
    const bridgeVc = fs.readFileSync(
      path.join(IOS_APP_DIR, 'WorshipFlow', 'WorshipFlowBridgeViewController.swift'),
      'utf8',
    );
    const extManager = fs.readFileSync(
      path.join(IOS_APP_DIR, 'WorshipFlow', 'ExternalDisplayManager.swift'),
      'utf8',
    );

    expect(extPlugin).toContain('CAPInstancePlugin, CAPBridgedPlugin');
    expect(wakePlugin).toContain('CAPInstancePlugin, CAPBridgedPlugin');
    expect(bridgeVc).toContain('bridge?.registerPluginInstance(ExternalDisplayPlugin())');
    expect(bridgeVc).toContain('bridge?.registerPluginInstance(ScreenWakePlugin())');
    expect(extManager).toContain('callAsyncJavaScript');
    expect(extManager).toContain('url.path.hasPrefix("/output")');
    expect(extManager).toContain('windowExternalDisplayNonInteractive');
  });

  it('configures Info.plist, PrivacyInfo.xcprivacy, shared App.xcscheme, and xcode-27 CI workflow', () => {
    const infoPlist = fs.readFileSync(path.join(IOS_APP_DIR, 'Info.plist'), 'utf8');
    expect(infoPlist).toContain('<string>WorshipFlow</string>');
    expect(infoPlist).toContain('UIWindowSceneSessionRoleExternalDisplayNonInteractive');
    expect(infoPlist).toContain('ExternalDisplaySceneDelegate');
    expect(infoPlist).toContain('UIInterfaceOrientationLandscapeLeft');
    expect(infoPlist).toContain('NSLocalNetworkUsageDescription');
    expect(infoPlist).toContain('ITSAppUsesNonExemptEncryption');

    const privacy = fs.readFileSync(path.join(IOS_APP_DIR, 'PrivacyInfo.xcprivacy'), 'utf8');
    expect(privacy).toContain('NSPrivacyAccessedAPICategoryUserDefaults');
    expect(privacy).toContain('CA92.1');
    expect(privacy).toContain('NSPrivacyAccessedAPICategoryFileTimestamp');
    expect(privacy).toContain('C617.1');

    const scheme = fs.readFileSync(
      path.join(ROOT, 'ios', 'App', 'App.xcodeproj', 'xcshareddata', 'xcschemes', 'App.xcscheme'),
      'utf8',
    );
    expect(scheme).toContain('504EC3031FED79650016851F');
    expect(scheme).toContain('BuildableName = "App.app"');

    const workflow = fs.readFileSync(
      path.join(ROOT, '.github', 'workflows', 'ios-build.yml'),
      'utf8',
    );
    expect(workflow).toContain('runs-on: xcode-27');
    expect(workflow).toContain('node-version: 24');
    expect(workflow).toContain('contents: read');
    expect(workflow).toContain('-resolvePackageDependencies');
    expect(workflow).toContain('CODE_SIGNING_ALLOWED=NO');
    expect(workflow).toContain('actions/upload-artifact@v4');
  });
});
