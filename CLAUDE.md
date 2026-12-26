# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Marketing site for Pixel Mountain Creative (pixelmountain.ca), a web/digital media agency. SvelteKit 2 + **Svelte 5 in runes mode** with TypeScript, deployed to Netlify (Vite 5, `@sveltejs/vite-plugin-svelte` 4, Node 22 pinned in `netlify.toml`).

Svelte 5 conventions: props via `let { … }: Props = $props()`, local reactive values via `$state` / `$derived` (prefer event handlers or `$derived` over `$effect`), `onclick`-style event attributes (no `on:` directives or modifiers), snippets and `{@render children?.()}` instead of `<slot>`, and no imports from `svelte/legacy`. `bind:this` targets that are only read in `onMount` stay plain `let`. The `cookieBanner` store in `src/lib/stores/uiStore.ts` is deliberately kept as a store.

## Commands

- `npm run dev`: Vite dev server
- `npm run build` / `npm run preview`: production build (output to `build/`, as Netlify publishes it)
- `npm run check`: `svelte-kit sync` + `svelte-check` type checking
- `npm run lint` / `npm run format`: Prettier check / write (tabs, double quotes, no trailing commas, width 100)
- `npm run images`: makes the WebP images with sharp (see Images). Run it after adding or changing an image, and commit the results

There is no test suite.

## Architecture

The site was redesigned in late 2026 (the `redesign` branch, since merged into `dev`); the spec is `redesign/SPEC.md` (prototypes in `redesign/reference/prototype/`), with these deliberate changes: system font stack instead of Instrument Sans / JetBrains Mono, the navbar keeps its backdrop blur and hamburger and stays fixed at the top (no hide-on-scroll), nav links are capitalised with no punctuation and no Home link, and pricing lives on `/websites#packages` and the Photography page.

- **Routing** (`src/routes/`):
  - `/`: endless drifting mosaic of featured websites (each site's `clips`: silent video loops that play only while on screen, over their poster image) and photos, each in one lane only so nothing shows twice at once, with a pixel loading screen once per session (`/?intro` replays it) and a Pause motion button. The headline and its two actions sit bottom left over a fade in `--bg` (`.pitch::before`, plus a smaller corner one behind the clock in `.stage::after`; blurred solid shapes, so they ease between themes) that keeps photos from showing behind text and blocks the tiles under it from the pointer; the headline hides while a tile is hovered or focused.
  - `/websites`: index stage (only its title and intro on phones), project spreads (`spread: "large" | "wide"` in `websites.ts` varies their size; a wide one shows the testimonial whose `project` matches), "How we work" and `#packages`.
  - `/websites/[slug]`: case studies; `+page.ts` loads the project and the next one.
  - `/photography`: two offers (Weddings & events at `#weddings`, Website photography at `#websites`), each with a sticky side panel and a photo flow that opens `Lightbox`.
  - `/about`, `/privacy-policy`.
  - `+error.svelte`: a full-screen column of the status code with "Pixel" and "Mountain." either side of the middle one; no auto-redirect.
  - Old URLs (`/services`, `/our-work`, `/about-us`, `/gallery`, `/contact`, `/blog/*`) are 301s in the root `_redirects`.
  - `+layout.svelte` mounts Navbar, CallToAction and Footer (both skipped on `/` and on error pages), CookieBanner and ContactPanel. It fades the page out on navigation (`onNavigate`, `html.is-leaving`) and toggles a `smoothscroll` class around navigations.
- **Content** lives in typed TS in `src/lib/content/` (`types.ts` is the model): `websites.ts` (projects in display order, with their case-study `blocks`), `photos.ts` (photo items per offer, in display order; `featuredOnHome` puts one in the mosaic and `aboutStrip` gives its position in the About strip), `about.ts` (services, shared with "How we work" on `/websites`; values; testimonials), `packages.ts` (`websitePackages`, with `featured` marking the recommended one, and `photographyPackages`, one rate per photo offer), `contact.ts` (topic and package labels). `media.ts` builds images (`localImg()` for files in `static/assets`, `cloudinaryImg()` for Cloudinary), `clip()` (device videos in `static/assets/videos/<slug>/`) and `mockup()` (the 16:9 `<slug>-wide.jpg` that opens a case study).
- **Images**: originals are JPGs in `static/assets`; pages only serve the WebP versions in `static/assets/optimized`, which `scripts/images.mjs` makes (320 to 1920px, plus the original's width) for every `localImg()` found in the content modules. An image used only in a page isn't found, so it needs to be in a content module too. The script stops if a declared width or height doesn't match the file; pass `-- --force` after replacing an original. Every `<img>` needs `srcset` and a `sizes` that matches its rendered width. The first image on screen gets `priority` (`MediaFrame`, `MediaBlocks`) or `loading="eager"` with `fetchpriority="high"`; the rest are lazy.
- **Components** (`src/lib/components/`): `Navbar` (fixed bar, `ThemeToggle`, modal mobile drawer), `Logo` (pixel mark and wordmark, geometry in em), `Footer`, `CallToAction`, `CookieBanner`, `ContactPanel`, `MediaFrame` (one image or video; videos autoplay muted on screen with a pause button, plus "Play with sound" when `sound` is set), `MediaBlocks` (block layouts `full`, `row` (uncropped photos at equal height), `pair`, `offset-end/start`, `note`; adding a layout means updating it and the type), `Lightbox`, `Icon` (inline SVG icons drawn in `currentColor`).
- **Other `src/lib`**: `actions/reveal.ts` (one-shot scroll reveal) and `actions/stickyFit.ts` (keeps a tall sticky panel fully reachable on short screens), `stores/contact.ts` (contact panel state, `openContact`), `stores/uiStore.ts` (`cookieBanner`), `server/contactEmail.ts` (HTML and plain text of the contact email: table layout, inline styles, and a PNG logo loaded from the live site, `static/assets/images/email/logo.png`), `utils/escapeHtml.ts` (used in it).
- **Contact panel**: there is no contact page. `openContact(topic?, package?)` opens `ContactPanel.svelte` from anywhere; any `?contact` query param opens it on load. The topic is a single dropdown choice; a package passed by a pricing button is sent as a hidden field (cleared when opened any other way). Required fields are validated in the panel before sending, with the same rules and messages as the server. It posts to the named `contact` action in `src/routes/+page.server.ts` (`/?/contact`, `use:enhance`), which validates, checks the `contact_url_2` honeypot, emails hello@pixelmountain.ca via Resend and sends the Plausible "Form Submission" event. Never test a successful send locally; intercept the request instead.
- **Styling**: global stylesheet is `src/app.css`, which `src/hooks.server.ts` puts into the page in place of `<!-- app.css -->` in `src/app.html`; component styles are inlined too (`inlineStyleThreshold`), so no CSS blocks rendering. Tokens: `--bg`, `--bg-2`, `--surface`, `--line` (decorative dividers only), `--line-strong` (at least 3:1, for input borders, control outlines and inactive indicators), `--ink`, `--ink-2`, `--mute`, `--link`, `--accent`, `--ease-out`, `--ease-io`, `--gutter`; fonts `--system-font` and `--display-font` (Josefin Sans, only for the logo, case-study marquee, About hero and Photography page title). Utilities: `.wrap`, `.label` (small uppercase system-font labels, for controls, captions and form fields only: sections get real headings, with no eyebrows or decorative 01/02 numbering; there is no monospace font), `.btn`, `.btn--line` (outlined second action), `.lnk`, `.roll` (text roll, label in `data-t`), `.visually-hidden`, `.only-dark` / `.only-light`.
- **Themes**: dark (default) and light via `data-theme` on `<html>`, set before paint by the inline script in `src/app.html` from `localStorage` `pm-theme` or the system preference; toggled by `ThemeToggle.svelte`.
- **Motion**: hero blocks use `data-rise` with `style="--i: n"` for the entry cascade; below-the-fold blocks use `use:reveal` with `.rv` / `.rv-img` (a `<noscript>` style in `app.html` shows them without JS), and `.par` for scroll parallax. Everything must respect `prefers-reduced-motion`, and anything that moves on its own for more than 5 seconds needs a pause control (the home mosaic, the case-study title marquee, the About photo strip and videos all have one).
- **Cookie banner**: while it shows, it sets `--cookie-space` (its height) on `<html>`. The footer padding, `scroll-padding-bottom` and the bottom corners of the home and error pages add it so the banner never covers anything. Anything new fixed to the bottom of the screen should do the same.
- **Static files** (`static/`): `fonts/` (Josefin Sans), `assets/favicons/` (also referenced from `site.webmanifest` and `browserconfig.xml`), `assets/images/blogs/` (website covers and case-study images), `assets/videos/` (5-second loops rendered from the adjacent `pixel-mountain-videos` Remotion project with `--width`/`--height`/`--scale` to fit each slot; `-tile` files are the small mosaic versions), `assets/images/photos/` (sRGB with metadata stripped, named after their width and referenced as `local(name, …)` in `photos.ts`; only the largest of each is used, as the original for the WebP versions), `assets/images/gallery/` (the old numbered photos; only a few are still used), `assets/vectors/` (originals of the footer artwork, dark and light; the footer shows WebP versions as lazy images, stacked so they fade into each other when the theme changes).
- **Analytics**: Plausible, proxied through Netlify `_redirects` (`/js/script.tagged-events.js`, `/api/event`). `static/js/script.tagged-events.js` is an empty local stand-in that stops a 404 in dev. It's git-ignored, so it never reaches Netlify and the proxy serves the real script in production; don't commit it, because a deployed file at that path would override the proxy.
- **Firebase** (`src/lib/firebase/firebase.ts`) and `BlogEditor.svelte` exist but are not currently wired into any route.

## Environment

`.env` holds `VITE_`-prefixed vars (accessed through `import.meta.env`): Firebase config (`VITE_API_KEY`, `VITE_AUTH_DOMAIN`, `VITE_PROJECT_ID`, `VITE_STORAGE_BUCKET`, `VITE_MESSAGING_SENDER_ID`, `VITE_APP_ID`) and `VITE_RESEND_EMAIL_API_KEY`. `VITE_MAPS_API_KEY` is no longer used.

## Admin app (`admin/`, on the `admin` branch)

A separate SvelteKit 3 app for admin.pixelmountain.ca: Jacob's private tools and the short forms clients fill in. It has its own `package.json`, tooling and commands (`npm run dev | check | test | build` inside `admin/`), and imports no code from the public site: `Logo`, `ThemeToggle`, `Icon` and the design tokens are copies. In progress: sign-in works, the pages behind it are a placeholder, and nothing is deployed.

- SvelteKit 3: config is in `vite.config.ts` (no `svelte.config.js`), and `$lib` is `#lib` with file extensions.
- **Styling** (`src/lib/styles/app.css`): the public site's tokens, with shadcn-svelte's variables pointed at them. The public `--accent` is `--brand` here, because shadcn uses `--accent` for hover backgrounds.
- **Database** (`supabase/migrations/`): only the owner, signed in with two-factor, can reach any table; `anon` gets nothing. Add every new table to the row-level security loop. `tests/database.spec.ts` runs the migrations in PGlite and checks this.
- **Sign-in** (`src/lib/server/access.ts` for the rules, `auth.ts` for Supabase, enforced in `src/hooks.server.ts`): password, then an authenticator code, asked for again after 12 hours. Every route is private unless `redirectFor` lists it, so client form links will need adding there. The browser never talks to Supabase: use `locals.supabase` in server code. Environment variables are declared in `src/env.ts`. Browser tests run on port 5181 against `e2e/fake-supabase.ts`, never the real project. The dev server skips SvelteKit's cross-site form check, so test that on a build.
- **Client forms** (`src/lib/forms/`): at most 8 questions in the first form and 3 in any other, and messages under 50 words. Tests enforce this. `src/lib/components/form/` is our own one-question-per-screen form (not SurveyJS): `FormRunner` moves between questions, `QuestionStep` holds one answer, and `FormHost` in `types.ts` is where it saves. Try it at `/preview/form` in dev (404 in production; `?fail` drops the first save); `npm run test:e2e` covers it. Clients are busy, and long forms and emails go unanswered, so never show them a list of what's missing.
- **Reminders** (`src/lib/server/reminders.ts`): pure rules, in Vancouver time. BC has been on UTC-7 all year since March 2026.
- **Vault** (`src/lib/vault.ts`): client logins are encrypted in the client's browser and only Jacob's passphrase unlocks them. Never call it from server code, and never log, email or autosave what it handles.
- Secrets never start with `VITE_` or `PUBLIC_`.

## Conventions

- Commit messages use gitmoji shortcodes: `:lipstick:` styles, `:sparkles:` features, `:bug:` fixes, `:wheelchair:` accessibility, `:fire:` removals, `:memo:` docs, `:bento:` assets, `:construction:` WIP, `:pencil2:` typos, `:speech_balloon:` copy.
- Work normally happens on `dev`; `master` is the main branch. The redesign was merged into `master` on 2026-12-25 and is live.
- **Never merge or push anything to `master` until Jacob expressly says so.** Finished work, approved images or a passing build don't count as permission. Committing and pushing to `dev` is fine when he asks for it.
- `TO-DO.md` tracks prioritised outstanding work (pre-launch items such as og:images, recaptcha on the contact form, Cloudinary images).
