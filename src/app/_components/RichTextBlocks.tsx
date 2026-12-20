import clsx from "clsx";
import SanityImage from "./SanityImage";
import Lightbox, { type Slide } from "./Lightbox";
import { urlFor } from "@/sanity/lib/image";
import { SanityMainImage } from "../_types";

type Photo = SanityMainImage & { _key?: string; caption?: string };

// Sanity encodes the original size in the asset id: image-<hash>-1200x800-jpg.
function dimensions(photo: Photo) {
  const match = photo.asset?._ref?.match(/-(\d+)x(\d+)-/);
  return match ? { width: Number(match[1]), height: Number(match[2]) } : undefined;
}

function aspectRatio(photo: Photo) {
  const size = dimensions(photo);
  return size ? size.width / size.height : 1;
}

// Phones pick ~1080, laptops 1600, large or high-DPI screens 2400.
const LIGHTBOX_WIDTHS = [1080, 1600, 2400];

const toSlide = (photo: Photo): Slide => {
  const base = urlFor(photo).fit("max").auto("format");
  return {
    src: base.width(1600).url(),
    srcSet: LIGHTBOX_WIDTHS.map((w) => `${base.width(w).url()} ${w}w`).join(", "),
    // The viewer caps photos at 95vw wide and 90vh tall, so wide shots are height-bound.
    sizes: `min(95vw, ${Math.round(90 * aspectRatio(photo))}vh)`,
    // A few hundred bytes: shown blurred while the full image loads.
    placeholder: base.width(64).quality(30).blur(20).url(),
    ...dimensions(photo),
    alt: photo.alt ?? "",
    caption: photo.caption,
  };
};

const Zoomable = ({
  photo,
  slides,
  start,
  children,
}: {
  photo: Photo;
  slides?: Slide[];
  start?: number;
  children: React.ReactNode;
}) =>
  // urlFor throws on an image block whose upload never finished.
  photo.asset ? (
    <Lightbox slides={slides ?? [toSlide(photo)]} start={start}>
      {children}
    </Lightbox>
  ) : (
    <>{children}</>
  );

export const Figure = ({
  value,
  className,
}: {
  value: Photo;
  className?: string;
}) => (
  <figure>
    <Zoomable photo={value}>
      <SanityImage img={value} className={className} />
    </Zoomable>
    {value.caption && <figcaption>{value.caption}</figcaption>}
  </figure>
);

/**
 * Justified rows: every photo in a row gets a flex share equal to its aspect
 * ratio, so the row ends up one height and mixed orientations sit flush.
 * Opening any photo lets the viewer step through the whole gallery.
 */
export const Gallery = ({
  value,
}: {
  value: { images?: Photo[]; perRow?: number; caption?: string };
}) => {
  const images = value.images ?? [];
  const perRow = Math.max(1, value.perRow ?? 2);
  const rows: Photo[][] = [];
  for (let i = 0; i < images.length; i += perRow) {
    rows.push(images.slice(i, i + perRow));
  }
  // Unfinished uploads have no slide, so map each photo to its slide position.
  const zoomable = images.filter((photo) => photo.asset);
  const slides = zoomable.map(toSlide);

  return (
    <figure className="not-prose my-8 space-y-2">
      {rows.map((row, i) => (
        <div key={i} className="flex flex-col gap-2 sm:flex-row">
          {row.map((photo, j) => (
            <figure
              key={photo._key ?? j}
              style={{ flex: `${aspectRatio(photo)} 1 0%` }}
              className="min-w-0"
            >
              <Zoomable photo={photo} slides={slides} start={zoomable.indexOf(photo)}>
                <SanityImage
                  img={photo}
                  sizes={`(min-width: 640px) ${Math.round(100 / row.length)}vw, 100vw`}
                />
              </Zoomable>
              {photo.caption && <figcaption>{photo.caption}</figcaption>}
            </figure>
          ))}
        </div>
      ))}
      {value.caption && <figcaption>{value.caption}</figcaption>}
    </figure>
  );
};

export const CodeBlock = ({
  value,
}: {
  value: { code?: string; language?: string; filename?: string };
}) => (
  <figure>
    {value.filename && (
      <div className="text-xs font-mono text-slate-500 mb-1">{value.filename}</div>
    )}
    <pre className="mt-0">
      <code className={value.language ? `language-${value.language}` : undefined}>
        {value.code}
      </code>
    </pre>
  </figure>
);

export const Table = ({
  value,
}: {
  value: {
    rows?: { _key: string; cells?: string[] }[];
    hasHeader?: boolean;
    caption?: string;
  };
}) => {
  const rows = value.rows ?? [];
  const [head, ...body] = value.hasHeader ? rows : [undefined, ...rows];

  return (
    <div className="overflow-x-auto">
      <table>
        {value.caption && <caption>{value.caption}</caption>}
        {head && (
          <thead>
            <tr>
              {head.cells?.map((cell, i) => (
                <th key={i} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {body.map((row) => (
            <tr key={row?._key}>
              {row?.cells?.map((cell, i) => <td key={i}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

function embedSrc(raw: string) {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, "");

  if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${url.pathname.slice(1)}`;
  if (host.endsWith("youtube.com")) {
    const id =
      url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|embed)\/([^/]+)/)?.[1];
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com") {
    const id = url.pathname.match(/^\/(\d+)/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}

export const Embed = ({ value }: { value: { url?: string; caption?: string } }) => {
  const src = value.url ? embedSrc(value.url) : null;

  // An unsupported host still gets a working link instead of a blank box.
  if (!src) {
    return value.url ? (
      <p>
        <a href={value.url} target="_blank" rel="noopener noreferrer">
          {value.caption || value.url}
        </a>
      </p>
    ) : null;
  }

  return (
    <figure>
      <div className={clsx("relative", "aspect-video", "w-full")}>
        <iframe
          src={src}
          title={value.caption || "Embedded video"}
          className="absolute inset-0 h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      </div>
      {value.caption && <figcaption>{value.caption}</figcaption>}
    </figure>
  );
};
