# CLAUDE.md

Project-level guidance for Claude Code.

## API Route conventions

- **Pin Node.js runtime** on any route that uses Node-only APIs (`crypto`, `Buffer`, etc.):
  ```ts
  export const runtime = "nodejs";
  ```
- **Validate env vars at the top** of route handlers and return a clear 500 before making any external calls — `!` non-null assertions are type-only and still produce `undefined` at runtime.
- **Guard `request.json()`** in a try/catch — malformed bodies throw.
- **Trim and type-check** user-supplied strings before use (`typeof x === "string" ? x.trim() : ""`).
- **Add `cache: "no-store"`** to all mutating `fetch` calls to external APIs (Next.js extends `fetch` with caching).
- **Guard external response parsing** — external APIs can return non-JSON bodies on errors; wrap `.json()` in try/catch and fall back to a safe message.
- **Always check the response of every `fetch` call**, including fire-and-forget side effects like tagging — surface failures to the client rather than silently swallowing them.

## Client form conventions

- Wrap `fetch` calls in try/catch to handle network errors and aborted requests.
- Guard `res.json()` separately — non-200 responses may return non-JSON.
- Wire up accessibility on inline validation errors:
  - `aria-describedby="<field>-error"` on the input
  - `id="<field>-error"` + `role="alert"` on the error `<p>`

## Self-review before every PR

The `ship-pr` skill runs this list against the diff before opening a PR. Gates first: `pnpm lint`, `pnpm exec tsc --noEmit` (there is no `typecheck` script), and `pnpm build` for anything that touches rendering.

- **`urlFor` throws on an image with no `asset`.** Image blocks can be saved before their upload finishes. Check `photo.asset` before calling `urlFor` (see `Zoomable` in `src/app/_components/RichTextBlocks.tsx`). A throw in a server component takes down the whole page.
- **`SanityImage` is server-only.** It imports `src/sanity/lib/client.ts`, which imports `server-only` and `next/headers`. Never render it inside a `"use client"` component. Keep the server component rendering the image and pass a client wrapper `children` instead (see `Lightbox`).
- **Image dimensions come from the asset id**, not the displayed image. `dimensions()` reads `image-<hash>-2400x1920-jpg`, which is the original upload. An image cropped in the Studio renders at a different shape than those numbers. Nothing published uses crops yet; account for `crop` before relying on it.
- **Half-made CMS content must render, not crash.** Drafts (which preview mode renders) can hold empty galleries, image blocks with no upload, and missing alt text. Published posts can have captionless photos and links with no `href`, which the schema allows.
- **Test UI claims in the state they describe**, on real post data (`pnpm dev`, then `/blog/<slug>`; local dev reads the production dataset). Measure before an image loads with an asset you haven't loaded yet, reopen dialogs, and test keyboard and phone widths.
- **Temporary test routes** (e.g. `src/app/zz-test/page.tsx`) must be deleted along with `.next/types/app/zz-test/`, or `tsc` fails on the stale generated types. Never commit them.
- **Content edits are not code.** Text and photos change in Sanity Studio (`/studio`), not in the repo. Don't hardcode post content.
