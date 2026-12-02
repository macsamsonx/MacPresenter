import React from 'react';

interface TestPatternOverlayProps {
  visible: boolean;
}

const CALIBRATION_BARS = [
  '#E5E7EB',
  '#FACC15',
  '#22D3EE',
  '#22C55E',
  '#E879F9',
  '#EF4444',
  '#3B82F6',
];

/**
 * Broadcast 16:9 alignment and calibration test pattern rendered at 1920x1080 virtual coordinates.
 * Helps church AV operators verify HDMI/AirPlay overscan, cropping, color, and aspect ratio before service.
 */
export const TestPatternOverlay: React.FC<TestPatternOverlayProps> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div
      data-testid="output-test-pattern"
      className="absolute inset-0 z-20 flex flex-col justify-between bg-[#101216] text-[#F5F5F5] select-none"
    >
      {/* Top Color Calibration Bars */}
      <div className="grid h-[76px] w-full grid-cols-7">
        {CALIBRATION_BARS.map((color) => (
          <div key={color} style={{ backgroundColor: color }} />
        ))}
      </div>

      {/* Action-Safe (90%) & Title-Safe (80%) Guides + Aspect Circle */}
      <div className="pointer-events-none absolute inset-[54px_96px] border-2 border-dashed border-[#3B82F6]/70">
        <span className="absolute top-2 left-3 bg-[#101216] px-2 text-[22px] font-semibold tracking-wider text-[#3B82F6]">
          ACTION SAFE 90%
        </span>
      </div>
      <div className="pointer-events-none absolute inset-[108px_192px] border-2 border-dashed border-[#22C55E]/70">
        <span className="absolute top-2 right-3 bg-[#101216] px-2 text-[22px] font-semibold tracking-wider text-[#22C55E]">
          TITLE SAFE 80%
        </span>
      </div>

      {/* Center Crosshair + Circle */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="absolute inset-x-0 h-[2px] bg-[#303640]" />
        <div className="absolute inset-y-0 w-[2px] bg-[#303640]" />
        <div className="flex h-[540px] w-[540px] flex-col items-center justify-center rounded-full border-4 border-[#3B82F6]/80 bg-[#101216]/90 px-8 text-center">
          <div className="text-[28px] font-bold tracking-[0.22em] text-[#22C55E] uppercase">
            TEST PATTERN ACTIVE
          </div>
          <div className="mt-3 text-[54px] font-bold tracking-tight text-[#F5F5F5]">
            WorshipFlow
          </div>
          <div className="mt-2 font-mono text-[32px] font-semibold text-[#3B82F6]">
            1920 × 1080 · 16:9
          </div>
          <div className="mt-4 text-[22px] text-[#9CA3AF]">
            Verify full green &amp; blue borders are visible without overscan
          </div>
        </div>
      </div>

      {/* Bottom Grayscale Ramp */}
      <div className="grid h-[64px] w-full grid-cols-8">
        {['#000000', '#1C2027', '#303640', '#4B5563', '#6B7280', '#9CA3AF', '#D1D5DB', '#FFFFFF'].map(
          (shade) => (
            <div key={shade} style={{ backgroundColor: shade }} />
          ),
        )}
      </div>
    </div>
  );
};
