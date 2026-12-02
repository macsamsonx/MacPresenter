// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import { createSyncServer, type RunningSyncServer } from '../../server/index';
import type { OutputState } from '@/types/output';
import { createSlide } from '@/engine/slideUtils';

describe('Local LAN Wireless Sync Server & Pairing Authorization', () => {
  let server: RunningSyncServer;
  let baseUrl: string;
  const openSockets: Socket[] = [];

  const track = (sock: Socket): Socket => {
    openSockets.push(sock);
    return sock;
  };

  beforeAll(async () => {
    server = await createSyncServer({ port: 0, host: '127.0.0.1', persistPath: null });
    baseUrl = `http://127.0.0.1:${server.port}`;
  });

  afterAll(async () => {
    for (const sock of openSockets) {
      sock.disconnect();
    }
    await server.close();
  });

  it('rejects unauthorized controller connections lacking a paired token', async () => {
    const errorMessage = await new Promise<string>((resolve) => {
      const sock = track(
        ioClient(baseUrl, {
          transports: ['websocket'],
          reconnection: false,
          auth: { role: 'controller', token: 'invalid-token' },
        }),
      );
      sock.on('connect_error', (err) => resolve(err.message));
    });

    expect(errorMessage).toBe('AUTH_REQUIRED');
  });

  it('rejects invalid pairing PINs and authorizes valid 6-digit PINs', async () => {
    const badRes = await fetch(`${baseUrl}/api/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '000000', deviceName: 'Rogue Tablet' }),
    });
    expect(badRes.status).toBe(401);

    const validPin = server.pairing.getPairingPin();
    const goodRes = await fetch(`${baseUrl}/api/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: validPin, deviceName: 'Sanctuary iPad' }),
    });
    expect(goodRes.status).toBe(200);
    const data = (await goodRes.json()) as { deviceToken: string; deviceName: string };
    expect(data.deviceToken.length).toBeGreaterThan(32);
    expect(data.deviceName).toBe('Sanctuary iPad');
  });

  it('synchronizes live slide, blackout, clear text, initial state, and blocks audience control commands', async () => {
    const pin = server.pairing.getPairingPin();
    const pairRes = await fetch(`${baseUrl}/api/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin, deviceName: 'Controller A' }),
    });
    const { deviceToken } = (await pairRes.json()) as { deviceToken: string };

    const controller = track(
      ioClient(baseUrl, {
        transports: ['websocket'],
        reconnection: false,
        auth: { role: 'controller', token: deviceToken, deviceName: 'Controller A' },
      }),
    );
    const audience = track(
      ioClient(baseUrl, {
        transports: ['websocket'],
        reconnection: false,
        auth: { role: 'audience', deviceName: 'Main Projector' },
      }),
    );

    await Promise.all([
      new Promise<void>((resolve) => controller.once('connect', () => resolve())),
      new Promise<void>((resolve) => audience.once('connect', () => resolve())),
    ]);

    const livePayload: OutputState = {
      revision: 5,
      updatedAt: Date.now(),
      playlistId: 'pl-1',
      playlistItemId: 'item-1',
      presentationId: 'pres-1',
      presentationTitle: 'Praise and Worship',
      liveSlide: createSlide({ id: 'live-1', label: 'Chorus', body: 'Synchronized live chorus' }),
      liveSlideIndex: 2,
      totalSlides: 9,
      nextSlide: null,
      background: { assetId: 'media-solid-navy', name: 'Midnight Navy', kind: 'solid', color: '#0F172A' },
      layers: { textVisible: true, backgroundVisible: true, blackout: false },
    };

    const receivedPromise = new Promise<OutputState>((resolve) => {
      audience.on('output:state', (state: OutputState) => {
        if (state.revision === 5) resolve(state);
      });
    });

    const ack = await new Promise<{ ok: boolean }>((resolve) => {
      controller.emit('output:push', livePayload, (res: { ok: boolean }) => resolve(res));
    });
    expect(ack.ok).toBe(true);

    const syncedState = await receivedPromise;
    expect(syncedState.liveSlide?.body).toBe('Synchronized live chorus');
    expect(syncedState.background?.color).toBe('#0F172A');

    // A newly connecting audience display must receive immediate initial state synchronization
    const lateAudience = track(
      ioClient(baseUrl, {
        transports: ['websocket'],
        reconnection: false,
        auth: { role: 'audience', deviceName: 'Lobby Screen' },
      }),
    );
    const hydratedState = await new Promise<OutputState>((resolve) => {
      lateAudience.once('output:state', (state: OutputState) => resolve(state));
    });
    expect(hydratedState.liveSlide?.body).toBe('Synchronized live chorus');

    // Read-only audience display must be blocked from pushing control mutations
    const forbiddenAck = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      audience.emit(
        'output:push',
        { ...livePayload, revision: 99, layers: { ...livePayload.layers, blackout: true } },
        (res: { ok: boolean; error?: string }) => resolve(res),
      );
    });
    expect(forbiddenAck.ok).toBe(false);
    expect(forbiddenAck.error).toBe('FORBIDDEN_ROLE');
  });

  it('relays uploaded local media assets over LAN for authorized controllers', async () => {
    const pin = server.pairing.getPairingPin();
    const pairRes = await fetch(`${baseUrl}/api/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin, deviceName: 'Media Uploader' }),
    });
    const { deviceToken } = (await pairRes.json()) as { deviceToken: string };

    const sampleBytes = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'utf8');
    const uploadRes = await fetch(`${baseUrl}/api/media/test-bg-1`, {
      method: 'POST',
      headers: {
        'Content-Type': 'image/svg+xml',
        'x-worshipflow-token': deviceToken,
      },
      body: sampleBytes,
    });
    expect(uploadRes.status).toBe(200);
    const uploaded = (await uploadRes.json()) as { lanUrl: string };
    expect(uploaded.lanUrl).toBe('/api/media/test-bg-1');

    const getRes = await fetch(`${baseUrl}${uploaded.lanUrl}`);
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('content-type')).toContain('image/svg+xml');
    expect(await getRes.text()).toContain('<svg');
  });
});
