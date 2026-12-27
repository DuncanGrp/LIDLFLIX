import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface GlassSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  statusText?: string;
  statusTone?: 'gold' | 'green' | 'red' | 'muted';
}

interface GlassSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: GlassSelectOption[];
  placeholder?: string;
  emptyText?: string;
  ariaLabel?: string;
  mono?: boolean;
  disabled?: boolean;
}

export function GlassSelect({
  value,
  onChange,
  options,
  placeholder = 'Select an option...',
  emptyText = 'No options available',
  ariaLabel,
  mono = false,
  disabled = false,
}: GlassSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value) || null;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const toneClass = (tone?: GlassSelectOption['statusTone']) => {
    if (tone === 'gold') return 'text-[#FFFFFF]';
    if (tone === 'green') return 'text-emerald-300';
    if (tone === 'red') return 'text-[#FCA5A5]';
    return 'text-[#B3B3B3]';
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`w-full px-3.5 py-2.5 rounded-xl glass-control text-left flex items-center justify-between gap-2.5 cursor-pointer disabled:opacity-50 transition-colors ${
          open ? '!border-[#FFFFFF]/80' : ''
        }`}
      >
        <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
          <span
            className={`truncate text-xs sm:text-sm ${
              mono ? 'font-mono' : 'font-medium'
            } ${selectedOption ? 'text-[#FFFFFF]' : 'text-[#B3B3B3]'}`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.statusText && (
            <span
              className={`text-[11px] font-mono font-semibold shrink-0 ${toneClass(
                selectedOption.statusTone
              )}`}
            >
              {selectedOption.statusText}
            </span>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[#FFFFFF] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-2 rounded-2xl glass-elevated bg-[#181818]/95 border border-[#FFFFFF]/15 shadow-2xl overflow-hidden"
        >
          <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
            {options.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-[#B3B3B3]">{emptyText}</div>
            ) : (
              options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value || '__empty__'}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      isSelected
                        ? 'glass-cobalt text-[#141414]'
                        : 'text-[#D2D2D2] hover:bg-[#FFFFFF]/10 hover:text-[#FFFFFF]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-xs sm:text-sm ${
                          mono ? 'font-mono font-semibold' : 'font-semibold'
                        }`}
                      >
                        {opt.label}
                      </p>
                      {opt.sublabel && (
                        <p
                          className={`truncate text-[11px] ${
                            isSelected ? 'text-[#141414]/80' : 'text-[#B3B3B3]'
                          }`}
                        >
                          {opt.sublabel}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {opt.statusText && (
                        <span
                          className={`text-[11px] font-mono font-semibold ${toneClass(
                            opt.statusTone
                          )}`}
                        >
                          {opt.statusText}
                        </span>
                      )}
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[#141414] shrink-0" aria-hidden="true" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
