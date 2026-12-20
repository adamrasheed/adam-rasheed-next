"use client";

import { ReactNode, useRef, useState } from "react";

export type Slide = { src: string; alt: string; caption?: string };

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

  const thumb = slides[start];
  const current = index === null ? null : slides[index];
  const navClass = "fixed top-1/2 -translate-y-1/2 p-3 text-4xl leading-none text-white";

  return (
    <>
      <button
        type="button"
        onClick={open}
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
              src={current.src}
              alt={current.alt}
              className={current.caption ? "max-h-[85vh] max-w-[95vw] object-contain" : "max-h-[90vh] max-w-[95vw] object-contain"}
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
