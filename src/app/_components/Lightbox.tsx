"use client";

import { ReactNode, useEffect, useRef, useState } from "react";

export type Slide = {
  src: string;
  srcSet: string;
  sizes: string;
  placeholder: string;
  width?: number;
  height?: number;
  alt: string;
  caption?: string;
};

// Same sizes and srcset as the viewer's <img>, so the browser caches the file it will show.
function warm(slide: Slide) {
  const img = new Image();
  img.sizes = slide.sizes;
  img.srcset = slide.srcSet;
  img.src = slide.src;
}

// The viewer caps photos at 95vw wide and 85vh tall (90vh without a caption).
function displayWidth({ width, height, caption }: Slide) {
  if (!width || !height) return undefined;
  return `min(95vw, ${(((caption ? 85 : 90) * width) / height).toFixed(2)}vh)`;
}

/**
 * `slides` is every photo the viewer can step through (one for a lone image,
 * the whole gallery otherwise); `start` is the one this thumbnail opens on.
 */
const Lightbox = ({
  slides,
  start = 0,
  children,
}: {
  slides: Slide[];
  start?: number;
  children: ReactNode;
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Null while closed, so closed lightboxes never request a full-size image.
  const [index, setIndex] = useState<number | null>(null);

  // showModal first: if it throws, the full-size image is never requested.
  const open = () => {
    dialogRef.current?.showModal();
    setIndex(start);
  };
  const step = (delta: number) =>
    setIndex((i) => ((i ?? start) + delta + slides.length) % slides.length);

  // Warm the cache for the neighbours so stepping shows them without waiting.
  useEffect(() => {
    if (index === null || slides.length < 2) return;
    for (const delta of [1, -1]) warm(slides[(index + delta + slides.length) % slides.length]);
  }, [index, slides]);

  const thumb = slides[start];
  const current = index === null ? null : slides[index];
  const navClass = "fixed top-1/2 -translate-y-1/2 p-3 text-4xl leading-none text-white";

  return (
    <>
      <button
        type="button"
        onClick={open}
        // Start fetching on hover, touch or focus: a head start before the click lands.
        onPointerEnter={() => warm(thumb)}
        onFocus={() => warm(thumb)}
        aria-label={thumb.alt ? `View larger: ${thumb.alt}` : "View larger image"}
        className="block w-full cursor-zoom-in"
      >
        {children}
      </button>
      <dialog
        ref={dialogRef}
        // Fixed name: focus moves before React updates `current`, so a per-photo name could be stale.
        aria-label={slides.length > 1 ? "Photo viewer" : thumb.alt || "Image"}
        // Reset so each open starts fresh and the live region always announces.
        onClose={() => setIndex(null)}
        // A click on the backdrop lands on the dialog itself, not its children.
        onClick={(e) => e.target === e.currentTarget && dialogRef.current?.close()}
        onKeyDown={(e) => {
          if (slides.length < 2) return;
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
        className="m-auto max-h-none max-w-none bg-transparent p-0 backdrop:bg-black/90"
      >
        <form method="dialog">
          <button
            type="submit"
            aria-label="Close"
            className="fixed right-4 top-4 text-3xl leading-none text-white"
          >
            &times;
          </button>
        </form>
        {slides.length > 1 && (
          <>
            <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className={`${navClass} left-2`}>
              &lsaquo;
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Next photo" className={`${navClass} right-2`}>
              &rsaquo;
            </button>
          </>
        )}
        {/* Always mounted: a live region only announces changes, not its first render. */}
        <p aria-live="polite" className="sr-only">
          {current && index !== null && slides.length > 1
            ? `Photo ${index + 1} of ${slides.length}${current.alt ? `: ${current.alt}` : ""}`
            : ""}
        </p>
        {current && (
          <figure className="flex flex-col items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              // Remount per photo so the old image never lingers under the new placeholder.
              key={current.src}
              src={current.src}
              srcSet={current.srcSet}
              sizes={current.sizes}
              width={current.width}
              height={current.height}
              alt={current.alt}
              style={{
                // An unloaded <img> has no size, so set the display width up front or the blur never shows.
                width: displayWidth(current),
                backgroundImage: `url(${current.placeholder})`,
                backgroundSize: "cover",
              }}
              // Drop the blur once loaded, or it shows through transparent PNGs.
              onLoad={(e) => (e.currentTarget.style.backgroundImage = "none")}
              className={`h-auto w-auto object-contain ${current.caption ? "max-h-[85vh]" : "max-h-[90vh]"} max-w-[95vw]`}
            />
            {current.caption && (
              <figcaption className="text-center text-sm text-white/80">{current.caption}</figcaption>
            )}
          </figure>
        )}
      </dialog>
    </>
  );
};

export default Lightbox;
