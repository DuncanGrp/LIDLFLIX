import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface FlickRailProps {
  children: ReactNode;
  ariaLabel?: string;
  /** 'media' for card carousels with generous hover paddles; 'strip' for compact filter/genre bars */
  variant?: 'media' | 'strip';
  /** Extra classes applied to the inner horizontal flex track */
  trackClassName?: string;
  /** Extra classes applied to the outer relative wrapper */
  className?: string;
}

export function FlickRail({
  children,
  ariaLabel,
  variant = 'media',
  trackClassName = 'gap-4 sm:gap-5 pt-1.5 pb-3',
  className = '',
}: FlickRailProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragState = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const updateScrollEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(maxScroll - el.scrollLeft > 8);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    updateScrollEdges();

    const onScroll = () => updateScrollEdges();
    el.addEventListener('scroll', onScroll, { passive: true });

    const ro = new ResizeObserver(() => updateScrollEdges());
    ro.observe(el);
    if (el.firstElementChild) {
      ro.observe(el.firstElementChild);
    }

    return () => {
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, [updateScrollEdges, children]);

  const scrollByPage = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const ratio = variant === 'strip' ? 0.65 : 0.82;
    const distance = Math.max(variant === 'strip' ? 220 : 340, Math.round(el.clientWidth * ratio));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  // Mouse click-and-drag horizontal flicking (leaves native touch & trackpad momentum untouched)
  const handleMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, select, textarea')) return;

    const el = scrollerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 4) return;

    dragState.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!dragState.current.active) return;
      const dx = moveEvent.clientX - dragState.current.startX;
      if (!dragState.current.moved && Math.abs(dx) > 6) {
        dragState.current.moved = true;
        setIsDragging(true);
      }
      if (dragState.current.moved) {
        moveEvent.preventDefault();
        el.scrollLeft = dragState.current.startScrollLeft - dx * 1.15;
      }
    };

    const handleMouseUp = () => {
      const didDrag = dragState.current.moved;
      dragState.current.active = false;
      setIsDragging(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      if (didDrag) {
        // Keep `moved` flagged for the synthetic click right after mouseup, then clear
        window.setTimeout(() => {
          dragState.current.moved = false;
        }, 40);
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: false });
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (dragState.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragState.current.moved = false;
    }
  };

  const isStrip = variant === 'strip';

  return (
    <div className={`group/rail relative ${className}`}>
      {/* Left Edge Fade + Floating Flick Paddle */}
      {canScrollLeft && (
        <div
          className={`hidden sm:flex items-center justify-start absolute left-0 top-0 bottom-0 z-20 pointer-events-none transition-opacity duration-200 ${
            isStrip
              ? 'w-12 bg-gradient-to-r from-[#090B10] via-[#090B10]/85 to-transparent'
              : 'w-16 bg-gradient-to-r from-[#090B10] via-[#090B10]/70 to-transparent opacity-0 group-hover/rail:opacity-100 focus-within:opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => scrollByPage(-1)}
            aria-label={ariaLabel ? `Scroll ${ariaLabel} left` : 'Scroll left'}
            className={`pointer-events-auto flex items-center justify-center rounded-full bg-[#11141C]/92 border border-white/[0.14] text-[#F8FAFC] hover:border-[#FFD100] hover:text-[#FFD100] shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md active:scale-95 transition-all cursor-pointer ${
              isStrip ? 'w-7 h-7' : 'w-11 h-11 ml-1 -mt-6'
            }`}
          >
            <ChevronLeft className={isStrip ? 'w-3.5 h-3.5' : 'w-5 h-5'} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Scrollable Flick Track */}
      <div
        ref={scrollerRef}
        onMouseDown={handleMouseDown}
        onClickCapture={handleClickCapture}
        className={`flex overflow-x-auto no-scrollbar ${
          isDragging ? 'cursor-grabbing select-none' : 'scroll-smooth snap-x cursor-grab'
        } ${trackClassName}`}
      >
        {children}
      </div>

      {/* Right Edge Fade + Floating Flick Paddle */}
      {canScrollRight && (
        <div
          className={`hidden sm:flex items-center justify-end absolute right-0 top-0 bottom-0 z-20 pointer-events-none transition-opacity duration-200 ${
            isStrip
              ? 'w-12 bg-gradient-to-l from-[#090B10] via-[#090B10]/85 to-transparent'
              : 'w-16 bg-gradient-to-l from-[#090B10] via-[#090B10]/70 to-transparent opacity-0 group-hover/rail:opacity-100 focus-within:opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => scrollByPage(1)}
            aria-label={ariaLabel ? `Scroll ${ariaLabel} right` : 'Scroll right'}
            className={`pointer-events-auto flex items-center justify-center rounded-full bg-[#11141C]/92 border border-white/[0.14] text-[#F8FAFC] hover:border-[#FFD100] hover:text-[#FFD100] shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md active:scale-95 transition-all cursor-pointer ${
              isStrip ? 'w-7 h-7' : 'w-11 h-11 mr-1 -mt-6'
            }`}
          >
            <ChevronRight className={isStrip ? 'w-3.5 h-3.5' : 'w-5 h-5'} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
