import React, { useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { useSyncStore } from '@/store';
import { getStoredDeviceName } from '@/sync/socketClient';

export const PairingPromptModal: React.FC = () => {
  const pairingRequired = useSyncStore((s) => s.pairingRequired);
  const pairingMessage = useSyncStore((s) => s.pairingMessage);
  const pairingError = useSyncStore((s) => s.pairingError);
  const isSubmitting = useSyncStore((s) => s.isPairingSubmitting);
  const submitPairingPin = useSyncStore((s) => s.submitPairingPin);
  const dismissPairingModal = useSyncStore((s) => s.dismissPairingModal);

  const [pin, setPin] = useState('');
  const [deviceName, setDeviceName] = useState(() => getStoredDeviceName());

  if (!pairingRequired) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    await submitPairingPin(pin.trim(), deviceName.trim() || 'iPad Controller');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pair controller device"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-md rounded-xs border border-[#303640] bg-[#1C2027] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#303640] px-4 py-3">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#3B82F6]" />
            <h2 className="text-sm font-semibold text-[#F5F5F5]">
              Authorize Remote Controller
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dismissPairingModal()}
            aria-label="Dismiss pairing prompt"
            className="flex h-7 w-7 items-center justify-center rounded-xs text-[#9CA3AF] hover:bg-[#101216] hover:text-[#F5F5F5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-4">
          <p className="text-xs leading-relaxed text-[#9CA3AF]">
            {pairingMessage ??
              'Control access is restricted to authorized paired devices on your local network. Enter the 6-digit Pairing PIN shown on the host console or server terminal.'}
          </p>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#9CA3AF] uppercase">
              Device Name
            </label>
            <input
              type="text"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="e.g., Sanctuary iPad Pro"
              className="h-9 w-full rounded-xs border border-[#303640] bg-[#101216] px-3 text-xs text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#9CA3AF] uppercase">
              6-Digit Pairing PIN
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              autoFocus
              className="h-11 w-full rounded-xs border border-[#303640] bg-[#101216] px-3 text-center font-mono text-lg tracking-[0.35em] text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          {pairingError && (
            <div className="rounded-xs border border-[#EF4444]/60 bg-[#EF4444]/15 px-3 py-2 text-xs text-[#EF4444]">
              {pairingError}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => dismissPairingModal()}
              className="h-9 rounded-xs border border-[#303640] bg-[#101216] px-3 text-xs font-medium text-[#9CA3AF] hover:text-[#F5F5F5]"
            >
              Stay Offline Locally
            </button>
            <button
              type="submit"
              disabled={isSubmitting || pin.length < 6}
              className="flex h-9 items-center gap-1.5 rounded-xs bg-[#3B82F6] px-4 text-xs font-semibold text-white hover:bg-[#2563EB] disabled:opacity-40"
            >
              <ShieldCheck className="h-4 w-4" />
              {isSubmitting ? 'Authorizing…' : 'Authorize Device'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
