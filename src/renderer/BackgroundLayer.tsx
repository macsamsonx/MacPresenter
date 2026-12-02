import React, { useState } from 'react';
import type { MediaBackgroundRef } from '@/types';
import { BUILTIN_BACKDROPS } from '@/modules/media/builtinAssets';

interface BackgroundLayerProps {
  background: MediaBackgroundRef | null;
  visible: boolean;
  resolvedUrl?: string;
  animateMotion?: boolean;
  onMediaError?: (background: MediaBackgroundRef) => void;
}

const MotionBackdrop: React.FC<{ variant: string; animate: boolean }> = ({ variant, animate }) => {
  const driftClass = animate ? 'wf-motion-drift' : '';
  const pulseClass = animate ? 'wf-motion-pulse' : '';

  if (variant === 'horizon-pulse') {
    return (
      <div className="relative h-full w-full overflow-hidden bg-[#140F0D]">
        <div
          className={`absolute inset-[-12%] ${driftClass}`}
          style={{
            background:
              'radial-gradient(ellipse 68% 55% at 50% 62%, rgba(217,119,6,0.34), rgba(120,53,15,0.14) 55%, rgba(20,15,13,0) 80%)',
          }}
        />
        <div
          className={`absolute inset-[-8%] ${pulseClass}`}
          style={{
            background:
              'radial-gradient(circle at 28% 30%, rgba(245,158,11,0.18), rgba(20,15,13,0) 60%)',
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-[36%] bg-[#0B0908]/75" />
      </div>
    );
  }

  if (variant === 'deep-indigo-waves') {
    return (
      <div className="relative h-full w-full overflow-hidden bg-[#0B0E1D]">
        <div
          className={`absolute inset-[-14%] ${driftClass}`}
          style={{
            background:
              'radial-gradient(ellipse 60% 52% at 32% 38%, rgba(79,70,229,0.34), rgba(30,27,75,0.16) 55%, rgba(11,14,29,0) 80%)',
          }}
        />
        <div
          className={`absolute inset-[-10%] ${pulseClass}`}
          style={{
            background:
              'radial-gradient(ellipse 58% 48% at 74% 66%, rgba(59,130,246,0.24), rgba(11,14,29,0) 72%)',
          }}
        />
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0A101D]">
      <div
        className={`absolute inset-[-14%] ${driftClass}`}
        style={{
          background:
            'radial-gradient(ellipse 64% 52% at 46% 36%, rgba(59,130,246,0.32), rgba(29,78,216,0.14) 52%, rgba(10,16,29,0) 78%)',
        }}
      />
      <div
        className={`absolute inset-[-10%] ${pulseClass}`}
        style={{
          background:
            'radial-gradient(ellipse 55% 45% at 68% 68%, rgba(20,184,166,0.18), rgba(10,16,29,0) 72%)',
        }}
      />
    </div>
  );
};

export const BackgroundLayer: React.FC<BackgroundLayerProps> = ({
  background,
  visible,
  resolvedUrl,
  animateMotion = true,
  onMediaError,
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!visible || !background) {
    return <div className="absolute inset-0 bg-black transition-opacity duration-200" />;
  }

  if (background.kind === 'solid') {
    return (
      <div
        className="absolute inset-0 transition-colors duration-200"
        style={{ backgroundColor: background.color ?? '#0A0C10' }}
      />
    );
  }

  if (background.kind === 'motion') {
    const builtin = background.builtinKey ? BUILTIN_BACKDROPS[background.builtinKey] : undefined;
    return (
      <div className="absolute inset-0">
        <MotionBackdrop
          variant={builtin?.motionVariant ?? 'sanctuary-drift'}
          animate={animateMotion}
        />
      </div>
    );
  }

  if (background.kind === 'image') {
    const builtin = background.builtinKey ? BUILTIN_BACKDROPS[background.builtinKey] : undefined;
    const src = resolvedUrl || background.nativeExternalPath || background.lanUrl || builtin?.svgDataUri;

    if (!src || failedSrc === src) {
      return (
        <div
          data-testid="media-missing-fallback"
          className="absolute inset-0 bg-[#0A0C10]"
        />
      );
    }

    return (
      <img
        src={src}
        alt={background.name}
        draggable={false}
        onError={() => {
          setFailedSrc(src);
          onMediaError?.(background);
        }}
        className="absolute inset-0 h-full w-full object-cover select-none"
      />
    );
  }

  if (background.kind === 'video') {
    const src = resolvedUrl || background.nativeExternalPath || background.lanUrl;
    if (!src || failedSrc === src) {
      return (
        <div
          data-testid="media-missing-fallback"
          className="absolute inset-0 bg-[#0A0C10]"
        />
      );
    }

    return (
      <video
        key={src}
        src={src}
        autoPlay={animateMotion}
        loop
        muted
        playsInline
        onError={() => {
          setFailedSrc(src);
          onMediaError?.(background);
        }}
        className="absolute inset-0 h-full w-full object-cover"
      />
    );
  }

  return <div className="absolute inset-0 bg-black" />;
};
