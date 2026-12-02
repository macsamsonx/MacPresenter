import React, { useEffect, useRef, useState } from 'react';
import type { MediaBackgroundRef, OutputLayers, Slide } from '@/types';
import { BackgroundLayer } from './BackgroundLayer';
import { TextLayer } from './TextLayer';
import { TestPatternOverlay } from './TestPatternOverlay';

export const VIRTUAL_STAGE_WIDTH = 1920;
export const VIRTUAL_STAGE_HEIGHT = 1080;

export interface SlideStageProps {
  slide: Slide | null;
  background: MediaBackgroundRef | null;
  layers?: OutputLayers;
  resolveAssetUrl?: (ref: MediaBackgroundRef) => string | undefined;
  onMediaError?: (ref: MediaBackgroundRef) => void;
  animateMotion?: boolean;
  className?: string;
  testId?: string;
}

const DEFAULT_LAYERS: OutputLayers = {
  textVisible: true,
  backgroundVisible: true,
  blackout: false,
  testPattern: false,
  outputEnabled: true,
};

/**
 * Unified 16:9 presentation canvas shared identically across slide thumbnails,
 * the live audience monitor, next-slide preview, browser /output, and native iPadOS HDMI WKWebView.
 */
export const SlideStage: React.FC<SlideStageProps> = ({
  slide,
  background,
  layers = DEFAULT_LAYERS,
  resolveAssetUrl,
  onMediaError,
  animateMotion = true,
  className = '',
  testId,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState<number>(0.25);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(width / VIRTUAL_STAGE_WIDTH);
      }
    };

    updateScale();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateScale);
      observer.observe(el);
      return () => observer.disconnect();
    }
    return undefined;
  }, []);

  const effectiveBackground = slide?.backgroundOverride ?? background;
  const resolvedUrl =
    effectiveBackground && resolveAssetUrl ? resolveAssetUrl(effectiveBackground) : undefined;

  const isDisabled = layers.outputEnabled === false;
  const isShuttered = layers.blackout || isDisabled;
  const showTestPattern = Boolean(layers.testPattern) && !isShuttered;

  return (
    <div
      ref={containerRef}
      data-testid={testId}
      className={`relative aspect-video w-full overflow-hidden bg-black select-none ${className}`}
    >
      <div
        className="origin-top-left"
        style={{
          width: `${VIRTUAL_STAGE_WIDTH}px`,
          height: `${VIRTUAL_STAGE_HEIGHT}px`,
          transform: `scale(${scale})`,
        }}
      >
        <div className="relative h-full w-full overflow-hidden bg-black">
          <BackgroundLayer
            background={effectiveBackground}
            visible={layers.backgroundVisible && !isShuttered && !showTestPattern}
            resolvedUrl={resolvedUrl}
            animateMotion={animateMotion && !isShuttered && !showTestPattern}
            onMediaError={onMediaError}
          />
          <TextLayer
            slide={slide}
            visible={layers.textVisible && !isShuttered && !showTestPattern}
          />
          <TestPatternOverlay visible={showTestPattern} />

          {/* Hardware-style blackout / output-disabled shutter overlay */}
          <div
            data-testid={testId ? `${testId}-blackout` : undefined}
            aria-hidden={!isShuttered}
            className={`pointer-events-none absolute inset-0 z-30 bg-black transition-opacity duration-200 ${
              isShuttered ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
