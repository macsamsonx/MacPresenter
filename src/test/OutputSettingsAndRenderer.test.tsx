import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SlideStage } from '@/renderer/SlideStage';
import { createSlide } from '@/engine/slideUtils';
import { OutputSettingsPanel } from '@/ui/modals/OutputSettingsPanel';
import { useEngineStore, useSyncStore } from '@/store';
import { presentationEngine } from '@/engine/PresentationEngine';

describe('SlideStage Reliability & OutputSettingsPanel', () => {
  beforeEach(() => {
    presentationEngine.restoreOutput();
    useSyncStore.setState({
      connectedDisplays: [
        {
          screenId: 'sim-hdmi-1',
          name: 'HDMI Projector (Sanctuary)',
          width: 1920,
          height: 1080,
          refreshRate: 60,
          transport: 'hdmi',
          isIndependent: true,
          isMirrored: false,
          isActiveOutput: false,
          status: 'disconnected',
        },
        {
          screenId: 'sim-mirror-1',
          name: 'AirPlay Mirroring (Unsupported)',
          width: 1920,
          height: 1080,
          transport: 'airplay-mirroring',
          isIndependent: false,
          isMirrored: true,
          isActiveOutput: false,
          status: 'disconnected',
        },
      ],
      adapters: [
        {
          id: 'adapter-native-hdmi',
          kind: 'native-hdmi',
          name: 'Native iPadOS HDMI Output',
          description: 'Independent HDMI',
          status: 'unavailable',
          available: false,
          reservedPhase: 'Native iPadOS App',
        },
        {
          id: 'adapter-wireless-browser',
          kind: 'wireless-browser',
          name: 'Wireless Browser Receiver (/output)',
          description: 'LAN Socket.IO',
          status: 'connected',
          available: true,
          connectedClients: 1,
        },
      ],
      presence: { connectedAudiences: 1, connectedControllers: 1, pairedDevices: [] },
      lastBridgeError: null,
    });
  });

  it('renders 16:9 Test Pattern and falls back gracefully when an imported image fails to load', () => {
    const slide = createSlide({ id: 's-1', label: 'Verse 1', body: 'Sample Lyric Line' });
    const onMediaError = vi.fn();

    const { rerender } = render(
      <SlideStage
        testId="stage-test"
        slide={slide}
        background={{
          assetId: 'missing-asset',
          name: 'Broken Photo',
          kind: 'image',
          lanUrl: '/api/media/does-not-exist',
        }}
        layers={{
          textVisible: true,
          backgroundVisible: true,
          blackout: false,
          testPattern: false,
          outputEnabled: true,
        }}
        onMediaError={onMediaError}
      />,
    );

    const img = screen.getByAltText('Broken Photo');
    fireEvent.error(img);

    expect(onMediaError).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('media-missing-fallback')).toBeInTheDocument();

    // Activate broadcast 16:9 Test Pattern
    rerender(
      <SlideStage
        testId="stage-test"
        slide={slide}
        background={null}
        layers={{
          textVisible: true,
          backgroundVisible: true,
          blackout: false,
          testPattern: true,
          outputEnabled: true,
        }}
      />,
    );

    expect(screen.getByTestId('output-test-pattern')).toBeInTheDocument();
    expect(screen.getByText(/1920 × 1080 · 16:9/)).toBeInTheDocument();

    // Disabling output shutters the canvas cleanly
    rerender(
      <SlideStage
        testId="stage-test"
        slide={slide}
        background={null}
        layers={{
          textVisible: true,
          backgroundVisible: true,
          blackout: false,
          testPattern: true,
          outputEnabled: false,
        }}
      />,
    );
    expect(screen.getByTestId('stage-test-blackout')).toHaveClass('opacity-100');
  });

  it('renders OutputSettingsPanel with display classification and master output controls', async () => {
    const user = userEvent.setup();
    render(<OutputSettingsPanel />);

    expect(screen.getByText('HDMI Projector (Sanctuary)')).toBeInTheDocument();
    expect(screen.getByText('Mirroring (Unsupported)')).toBeInTheDocument();
    expect(screen.getByText(/Browser Audience Receiver \(1 connected\)/)).toBeInTheDocument();

    // Toggle Test Pattern via Output Settings
    const testBtn = screen.getByRole('button', { name: /Test Pattern/i });
    await user.click(testBtn);
    expect(useEngineStore.getState().outputState.layers.testPattern).toBe(true);

    // Disable Audience Output
    const enableBtn = screen.getByRole('button', { name: /Output Enabled/i });
    await user.click(enableBtn);
    expect(useEngineStore.getState().outputState.layers.outputEnabled).toBe(false);

    // Restore lifts output disable & test pattern cleanly
    await user.click(screen.getByRole('button', { name: /^Restore$/i }));
    expect(useEngineStore.getState().outputState.layers.outputEnabled).toBe(true);
    expect(useEngineStore.getState().outputState.layers.testPattern).toBe(false);
  });
});
