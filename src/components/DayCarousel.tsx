import { useRef } from "react";
import type { ReactNode } from "react";

// Horizontal, swipeable, scroll-snap track. One match per slide (peeks the next
// on mobile); prev/next arrows for desktop. No vertical scrolling through matches.
export function DayCarousel({ children }: { children: ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null);

  function scrollBySlide(dir: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    const slide = el.querySelector<HTMLElement>("[data-slide]");
    const w = slide ? slide.offsetWidth + 12 : el.clientWidth * 0.9;
    el.scrollBy({ left: dir * w, behavior: "smooth" });
  }

  return (
    <div className="relative">
      <div
        ref={ref}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {children.map((child, i) => (
          <div key={i} data-slide className="w-[88%] shrink-0 snap-center sm:w-[440px]">
            {child}
          </div>
        ))}
      </div>

      {children.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous match"
            onClick={() => scrollBySlide(-1)}
            className="absolute -left-1 top-1/2 hidden -translate-y-1/2 rounded-full bg-ink-700/90 p-2 text-slate-200 shadow-glow hover:text-accent sm:block"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next match"
            onClick={() => scrollBySlide(1)}
            className="absolute -right-1 top-1/2 hidden -translate-y-1/2 rounded-full bg-ink-700/90 p-2 text-slate-200 shadow-glow hover:text-accent sm:block"
          >
            ›
          </button>
        </>
      )}
      <p className="mt-1 text-center text-[11px] text-slate-500 sm:hidden">← swipe through matches →</p>
    </div>
  );
}
