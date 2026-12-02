import type { MediaAsset, MediaBackgroundRef } from '@/types';

export interface BuiltinBackdropDefinition {
  key: string;
  name: string;
  kind: 'image' | 'motion';
  category: 'image' | 'video';
  svgDataUri?: string;
  motionVariant?: 'sanctuary-drift' | 'horizon-pulse' | 'deep-indigo-waves';
  previewBg: string;
}

function encodeSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

/**
 * 100% original, offline-bundled SVG worship backdrops designed for crisp 16:9
 * legibility behind lyrics, scripture, and sermon slides.
 */
export const BUILTIN_BACKDROPS: Record<string, BuiltinBackdropDefinition> = {
  'sanctuary-dusk': {
    key: 'sanctuary-dusk',
    name: 'Sanctuary Dusk',
    kind: 'image',
    category: 'image',
    previewBg: '#162033',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0B1120"/>
            <stop offset="55%" stop-color="#172542"/>
            <stop offset="100%" stop-color="#0C1322"/>
          </linearGradient>
          <radialGradient id="glow" cx="50%" cy="32%" r="55%">
            <stop offset="0%" stop-color="#3B82F6" stop-opacity="0.28"/>
            <stop offset="60%" stop-color="#1E3A8A" stop-opacity="0.08"/>
            <stop offset="100%" stop-color="#0B1120" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1920" height="1080" fill="url(#bg)"/>
        <rect width="1920" height="1080" fill="url(#glow)"/>
        <path d="M0 780 Q480 710 960 760 T1920 740 L1920 1080 L0 1080 Z" fill="#0D1628" opacity="0.85"/>
        <path d="M0 860 Q520 810 1080 865 T1920 845 L1920 1080 L0 1080 Z" fill="#080E1B" opacity="0.92"/>
        <line x1="0" y1="540" x2="1920" y2="540" stroke="#93C5FD" stroke-opacity="0.05" stroke-width="2"/>
      </svg>
    `),
  },
  'quiet-horizon': {
    key: 'quiet-horizon',
    name: 'Quiet Horizon',
    kind: 'image',
    category: 'image',
    previewBg: '#1D222D',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0F141E"/>
            <stop offset="52%" stop-color="#232B3A"/>
            <stop offset="68%" stop-color="#4A3A2E"/>
            <stop offset="100%" stop-color="#12141A"/>
          </linearGradient>
          <radialGradient id="sun" cx="50%" cy="62%" r="42%">
            <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.34"/>
            <stop offset="55%" stop-color="#D97706" stop-opacity="0.1"/>
            <stop offset="100%" stop-color="#12141A" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1920" height="1080" fill="url(#sky)"/>
        <rect width="1920" height="1080" fill="url(#sun)"/>
        <path d="M0 680 L420 620 L860 665 L1380 605 L1920 655 L1920 1080 L0 1080 Z" fill="#131720" opacity="0.88"/>
        <path d="M0 760 L540 725 L1120 770 L1600 720 L1920 755 L1920 1080 L0 1080 Z" fill="#0B0E14" opacity="0.95"/>
      </svg>
    `),
  },
  'cathedral-rays': {
    key: 'cathedral-rays',
    name: 'Cathedral Light',
    kind: 'image',
    category: 'image',
    previewBg: '#141A24',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="base" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0D1117"/>
            <stop offset="100%" stop-color="#1B2330"/>
          </linearGradient>
          <linearGradient id="beam" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stop-color="#E2E8F0" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#E2E8F0" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <rect width="1920" height="1080" fill="url(#base)"/>
        <polygon points="740,0 920,0 640,1080 280,1080" fill="url(#beam)"/>
        <polygon points="940,0 1120,0 1180,1080 800,1080" fill="url(#beam)" opacity="0.75"/>
        <polygon points="1160,0 1290,0 1660,1080 1320,1080" fill="url(#beam)" opacity="0.5"/>
        <rect width="1920" height="1080" fill="#0B0F17" opacity="0.32"/>
      </svg>
    `),
  },
  'still-waters': {
    key: 'still-waters',
    name: 'Still Waters',
    kind: 'image',
    category: 'image',
    previewBg: '#0E242B',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#09151B"/>
            <stop offset="48%" stop-color="#102C36"/>
            <stop offset="100%" stop-color="#071217"/>
          </linearGradient>
          <radialGradient id="mist" cx="50%" cy="46%" r="52%">
            <stop offset="0%" stop-color="#2DD4BF" stop-opacity="0.2"/>
            <stop offset="100%" stop-color="#071217" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1920" height="1080" fill="url(#water)"/>
        <rect width="1920" height="1080" fill="url(#mist)"/>
        <g stroke="#5EEAD4" stroke-opacity="0.09" stroke-width="2" fill="none">
          <path d="M0 610 Q480 590 960 610 T1920 610"/>
          <path d="M0 675 Q480 655 960 675 T1920 675"/>
          <path d="M0 745 Q480 725 960 745 T1920 745"/>
          <path d="M0 825 Q480 805 960 825 T1920 825"/>
        </g>
      </svg>
    `),
  },
  'warm-stone': {
    key: 'warm-stone',
    name: 'Warm Sanctuary Stone',
    kind: 'image',
    category: 'image',
    previewBg: '#241F1B',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="stone" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1A1614"/>
            <stop offset="50%" stop-color="#29221E"/>
            <stop offset="100%" stop-color="#14110F"/>
          </linearGradient>
          <radialGradient id="amber" cx="28%" cy="24%" r="60%">
            <stop offset="0%" stop-color="#D97706" stop-opacity="0.18"/>
            <stop offset="100%" stop-color="#14110F" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1920" height="1080" fill="url(#stone)"/>
        <rect width="1920" height="1080" fill="url(#amber)"/>
        <rect x="72" y="72" width="1776" height="936" fill="none" stroke="#FDE68A" stroke-opacity="0.08" stroke-width="2"/>
      </svg>
    `),
  },
  'royal-slate': {
    key: 'royal-slate',
    name: 'Royal Slate Grid',
    kind: 'image',
    category: 'image',
    previewBg: '#191D2E',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="indigo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0F1322"/>
            <stop offset="55%" stop-color="#1B223C"/>
            <stop offset="100%" stop-color="#0D101B"/>
          </linearGradient>
          <pattern id="grid" width="96" height="96" patternUnits="userSpaceOnUse">
            <path d="M96 0 L0 0 0 96" fill="none" stroke="#93C5FD" stroke-opacity="0.05" stroke-width="1"/>
          </pattern>
        </defs>
        <rect width="1920" height="1080" fill="url(#indigo)"/>
        <rect width="1920" height="1080" fill="url(#grid)"/>
      </svg>
    `),
  },
  'motion-sanctuary-drift': {
    key: 'motion-sanctuary-drift',
    name: 'Ambient Light Drift (Motion)',
    kind: 'motion',
    category: 'video',
    motionVariant: 'sanctuary-drift',
    previewBg: '#111B2E',
  },
  'motion-horizon-pulse': {
    key: 'motion-horizon-pulse',
    name: 'Amber Sanctuary Glow (Motion)',
    kind: 'motion',
    category: 'video',
    motionVariant: 'horizon-pulse',
    previewBg: '#231A14',
  },
  'motion-indigo-waves': {
    key: 'motion-indigo-waves',
    name: 'Deep Indigo Currents (Motion)',
    kind: 'motion',
    category: 'video',
    motionVariant: 'deep-indigo-waves',
    previewBg: '#141730',
  },
};

export const SOLID_COLOR_PRESETS: Array<{ id: string; name: string; color: string }> = [
  { id: 'media-solid-obsidian', name: 'Deep Obsidian', color: '#0A0C10' },
  { id: 'media-solid-black', name: 'Pure Black', color: '#000000' },
  { id: 'media-solid-navy', name: 'Midnight Navy', color: '#0F172A' },
  { id: 'media-solid-slate', name: 'Sanctuary Slate', color: '#1E293B' },
  { id: 'media-solid-charcoal', name: 'Warm Charcoal', color: '#1C1917' },
  { id: 'media-solid-emerald', name: 'Deep Emerald', color: '#062C22' },
  { id: 'media-solid-indigo', name: 'Royal Indigo', color: '#1E1B4B' },
  { id: 'media-solid-crimson', name: 'Crimson Dusk', color: '#3B0D18' },
];

export function createBuiltinMediaAssets(now = Date.now()): MediaAsset[] {
  const solids: MediaAsset[] = SOLID_COLOR_PRESETS.map((preset, idx) => ({
    id: preset.id,
    name: preset.name,
    kind: 'solid',
    category: 'solid',
    color: preset.color,
    isBuiltin: true,
    createdAt: now - 2000 + idx,
  }));

  const backdrops: MediaAsset[] = Object.values(BUILTIN_BACKDROPS).map((def, idx) => ({
    id: `media-builtin-${def.key}`,
    name: def.name,
    kind: def.kind,
    category: def.category,
    builtinKey: def.key,
    isBuiltin: true,
    createdAt: now - 1000 + idx,
  }));

  return [...backdrops, ...solids];
}

export function mediaAssetToBackgroundRef(asset: MediaAsset): MediaBackgroundRef {
  return {
    assetId: asset.id,
    name: asset.name,
    kind: asset.kind,
    color: asset.color,
    builtinKey: asset.builtinKey,
    lanUrl: asset.lanUrl,
    nativeFilePath: asset.nativeFilePath,
    nativeExternalPath: asset.nativeExternalPath,
    mimeType: asset.mimeType,
  };
}

export const DEFAULT_BACKGROUND_REF: MediaBackgroundRef = {
  assetId: 'media-builtin-sanctuary-dusk',
  name: 'Sanctuary Dusk',
  kind: 'image',
  builtinKey: 'sanctuary-dusk',
};
