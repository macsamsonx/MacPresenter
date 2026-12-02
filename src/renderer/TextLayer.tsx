import React from 'react';
import type { Slide } from '@/types';

interface TextLayerProps {
  slide: Slide | null;
  visible: boolean;
}

export const TextLayer: React.FC<TextLayerProps> = ({ slide, visible }) => {
  if (!slide || !visible) {
    return null;
  }

  const { style, title, body, footer } = slide;

  const justifyClass =
    style.verticalAlign === 'top'
      ? 'justify-start pt-[110px]'
      : style.verticalAlign === 'bottom'
        ? 'justify-end pb-[120px]'
        : 'justify-center';

  const alignClass =
    style.align === 'left'
      ? 'items-start text-left'
      : style.align === 'right'
        ? 'items-end text-right'
        : 'items-center text-center';

  const textShadow = style.shadow
    ? '0 4px 24px rgba(0, 0, 0, 0.85), 0 2px 6px rgba(0, 0, 0, 0.9)'
    : 'none';

  const scrimOpacity = style.scrimOpacity ?? 0.25;

  return (
    <div className="absolute inset-0 flex flex-col">
      {scrimOpacity > 0 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundColor: `rgba(8, 10, 14, ${scrimOpacity})` }}
        />
      )}

      <div
        className={`relative z-10 flex h-full w-full flex-col px-[140px] ${justifyClass} ${alignClass}`}
      >
        {title && title.trim().length > 0 && (
          <div
            className="mb-[28px] max-w-[1620px] tracking-wide"
            style={{
              fontSize: `${Math.round(style.fontSize * 0.62)}px`,
              fontWeight: 700,
              color: style.textColor,
              opacity: 0.9,
              textTransform: style.uppercase ? 'uppercase' : 'none',
              textShadow,
              lineHeight: 1.2,
            }}
          >
            {title}
          </div>
        )}

        {body.trim().length > 0 && (
          <div
            className="max-w-[1640px] whitespace-pre-line"
            style={{
              fontSize: `${style.fontSize}px`,
              fontWeight: style.fontWeight,
              color: style.textColor,
              textTransform: style.uppercase ? 'uppercase' : 'none',
              textShadow,
              lineHeight: 1.28,
              letterSpacing: style.uppercase ? '0.04em' : '-0.01em',
            }}
          >
            {body}
          </div>
        )}

        {footer && footer.trim().length > 0 && (
          <div
            className="mt-[38px] max-w-[1500px]"
            style={{
              fontSize: `${Math.max(28, Math.round(style.fontSize * 0.44))}px`,
              fontWeight: 500,
              color: style.textColor,
              opacity: 0.78,
              textShadow,
              letterSpacing: '0.03em',
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
