import React, { useEffect, useState } from 'react';
import { Coffee, Heart, QrCode, X } from 'lucide-react';

interface DonateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DonateModal({ isOpen, onClose }: DonateModalProps) {
  const [imgSrc, setImgSrc] = useState('/assets/aistudio/qr-code_8b7779ee.png');

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="donate-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-[#0F1420] border border-white/15 rounded-2xl p-6 sm:p-7 shadow-2xl text-center space-y-5 overflow-hidden"
      >
        {/* Decorative corner glow */}
        <div
          className="absolute -top-12 -right-12 w-32 h-32 bg-[#FFF000]/15 rounded-full blur-2xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-12 -left-12 w-32 h-32 bg-[#0050AA]/20 rounded-full blur-2xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close donation modal"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Icon + Title */}
        <div className="flex flex-col items-center gap-2 pt-1">
          <div className="w-12 h-12 rounded-2xl bg-[#0050AA]/30 border border-[#FFF000]/50 flex items-center justify-center text-[#FFF000] shadow-[0_0_20px_rgba(255,240,0,0.2)]">
            <Coffee className="w-6 h-6" />
          </div>
          <div>
            <h2 id="donate-modal-title" className="font-display text-xl sm:text-2xl font-bold text-white">
              Support LIDLFLIX
            </h2>
            <p className="text-xs font-mono text-[#CBD5E1] mt-0.5">
              Buy Me a Coffee
            </p>
          </div>
        </div>

        {/* Primary Message requested by user */}
        <div className="bg-[#07090F]/80 border border-white/10 rounded-xl p-3.5 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          <p className="font-medium text-white">
            You don&apos;t need to donate, we are a free service, but donations help keep us running.
          </p>
        </div>

        {/* QR Code Container */}
        <div className="space-y-2.5">
          <div className="p-3 bg-white rounded-2xl max-w-[240px] mx-auto shadow-lg border-2 border-[#FFF000]/30 transition-transform hover:scale-[1.02]">
            <img
              src={imgSrc}
              alt="Buy Me a Coffee QR Code"
              className="w-full h-auto aspect-square object-contain rounded-lg"
              onError={() => {
                if (imgSrc.startsWith('/')) {
                  setImgSrc('./assets/aistudio/qr-code_8b7779ee.png');
                }
              }}
            />
          </div>
          <p className="text-xs text-[#94A3B8] flex items-center justify-center gap-1.5 font-medium">
            <QrCode className="w-3.5 h-3.5 text-[#FFF000]" />
            <span>Scan with your phone camera to donate</span>
          </p>
        </div>

        {/* Actions / Close */}
        <div className="pt-2 flex flex-col gap-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] font-bold text-sm cursor-pointer transition-transform active:scale-[0.98]"
          >
            Close
          </button>
          <p className="text-[11px] text-[#64748B] flex items-center justify-center gap-1">
            <span>Thank you for watching &amp; supporting us</span>
            <Heart className="w-3 h-3 text-[#E60A14] fill-current" />
          </p>
        </div>
      </div>
    </div>
  );
}
