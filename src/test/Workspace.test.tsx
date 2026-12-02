import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { WorkspaceShell } from '@/ui/layout/WorkspaceShell';
import { db } from '@/db/database';
import { useSyncStore, useWorkspaceStore } from '@/store';

describe('WorkspaceShell Integration', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    // Stub sync initialization so UI tests run cleanly offline without network sockets
    useSyncStore.setState({
      initialized: true,
      initSync: vi.fn().mockResolvedValue(undefined),
    });
    useWorkspaceStore.setState({
      isHydrated: false,
      mode: 'live',
      leftTab: 'playlists',
    });
  });

  it('loads the Sunday service playlist, triggers slides live, toggles blackout, and edits slide text', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <WorkspaceShell />
      </MemoryRouter>,
    );

    // Wait for Dexie hydration
    await waitFor(() => {
      expect(screen.getByText('Sunday Morning Service')).toBeInTheDocument();
    });

    // Verify all 7 Sunday service items appear in the left sidebar playlist
    const playlist = screen.getByRole('list', { name: /service playlist items/i });
    expect(within(playlist).getByText('Welcome')).toBeInTheDocument();
    expect(within(playlist).getByText('Opening prayer')).toBeInTheDocument();
    expect(within(playlist).getByText('Praise and worship')).toBeInTheDocument();
    expect(within(playlist).getByText('Scripture reading')).toBeInTheDocument();
    expect(within(playlist).getByText('Sermon')).toBeInTheDocument();
    expect(within(playlist).getByText('Announcements')).toBeInTheDocument();
    expect(within(playlist).getByText('Closing prayer')).toBeInTheDocument();

    // Click Verse 1 slide to send it live
    const verse1Btn = screen.getByRole('button', { name: /Slide 2: Verse 1/i });
    await user.click(verse1Btn);

    const liveMonitor = screen.getByTestId('live-output-monitor');
    expect(within(liveMonitor).getByText(/As morning breaks across the hills/i)).toBeInTheDocument();

    // Blackout and restore controls
    const blackoutBtn = screen.getByRole('button', { name: /^Blackout$/i });
    await user.click(blackoutBtn);
    expect(blackoutBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('live-output-monitor-blackout')).toHaveClass('opacity-100');

    const restoreBtn = screen.getByRole('button', { name: /^Restore$/i });
    await user.click(restoreBtn);
    expect(blackoutBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('live-output-monitor-blackout')).toHaveClass('opacity-0');

    // Switch to Edit Mode and edit slide text
    await user.click(screen.getByRole('tab', { name: /Edit Mode/i }));
    const bodyEditor = screen.getByLabelText(/Slide body text/i);
    await user.clear(bodyEditor);
    await user.type(bodyEditor, 'Edited Sanctuary Lyrics Line');

    await waitFor(() => {
      expect(within(liveMonitor).getByText('Edited Sanctuary Lyrics Line')).toBeInTheDocument();
    });
  });
});
