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

There is no test suite.

## Architecture

The site was redesigned on the `redesign` branch; the spec is `redesign/HANDOFF.md` (prototypes in `redesign/reference/prototype/`), with these deliberate changes: system font stack instead of Instrument Sans / JetBrains Mono, the navbar keeps its backdrop blur and hamburger and stays fixed at the top (no hide-on-scroll), nav links are capitalised with no punctuation and no Home link, and pricing lives on `/websites#packages` and the Photography page.

- **Routing** (`src/routes/`): `/` (endless mosaic, no footer), `/websites`, `/websites/[slug]`, `/photography`, `/about`, `/privacy-policy`. Old URLs (`/services`, `/our-work`, `/about-us`, `/gallery`, `/contact`, `/blog/*`) are 301s in the root `_redirects`. `+layout.svelte` mounts Navbar, Footer (not on `/`), CookieBanner and ContactPanel, fades the page out on navigation (`onNavigate`, `html.is-leaving`), and toggles a `smoothscroll` class around navigations.
- **Content** lives in typed TS in `src/lib/content/` (`types.ts` is the model): `websites.ts` (projects and their case-study `blocks`), `photos.ts` (photo items per offer; currently placeholders picked from `static/assets/images/gallery`), `about.ts` (services, values, testimonials), `packages.ts` (pricing), `contact.ts` (topic and package labels). `media.ts` builds Cloudinary image/video URLs. `MediaBlocks.svelte` renders block layouts (`full`, `pair`, `offset-end/start`, `note`); adding a layout means updating it and the type.
- **Contact panel**: there is no contact page. `openContact(topic?, package?)` from `src/lib/stores/contact.ts` opens `ContactPanel.svelte` from anywhere; any `?contact` query param opens it on load. It posts to the named `contact` action in `src/routes/+page.server.ts` (`/?/contact`, `use:enhance`), which validates, checks the `contact_url_2` honeypot, emails hello@pixelmountain.ca via Resend and sends the Plausible "Form Submission" event.
- **Styling**: global stylesheet is `static/app.css` (linked from `src/app.html`, not imported). Tokens: `--bg`, `--bg-2`, `--surface`, `--line` (decorative dividers only), `--line-strong` (at least 3:1, for input borders, control outlines and inactive indicators), `--ink`, `--ink-2`, `--mute`, `--link`, `--accent`, `--ease-out`, `--ease-io`, `--gutter`; fonts `--system-font` and `--display-font` (Josefin Sans, only for the logo, case-study marquee, About hero and Photography page title). Utilities: `.wrap`, `.label` (small uppercase system-font labels; there is no monospace font), `.btn`, `.lnk`, `.roll` (text roll, label in `data-t`), `.visually-hidden`, `.only-dark` / `.only-light`.
- **Themes**: dark (default) and light via `data-theme` on `<html>`, set before paint by the inline script in `src/app.html` from `localStorage` `pm-theme` or the system preference; toggled by `ThemeToggle.svelte`.
- **Motion**: hero blocks use `data-rise` with `style="--i: n"` for the entry cascade; below-the-fold blocks use `use:reveal` (`src/lib/actions/reveal.ts`) with `.rv` / `.rv-img`, and `.par` for scroll parallax. Everything must respect `prefers-reduced-motion`.
- **Analytics**: Plausible, proxied through Netlify `_redirects` (`/js/script.tagged-events.js`, `/api/event`).
- **Firebase** (`src/lib/firebase/firebase.ts`) and `BlogEditor.svelte` exist but are not currently wired into any route.

## Environment

`.env` holds `VITE_`-prefixed vars (accessed through `import.meta.env`): Firebase config (`VITE_API_KEY`, `VITE_AUTH_DOMAIN`, `VITE_PROJECT_ID`, `VITE_STORAGE_BUCKET`, `VITE_MESSAGING_SENDER_ID`, `VITE_APP_ID`) and `VITE_RESEND_EMAIL_API_KEY`. `VITE_MAPS_API_KEY` is no longer used.

## Conventions

- Commit messages use gitmoji shortcodes: `:lipstick:` styles, `:sparkles:` features, `:bug:` fixes, `:bento:` assets, `:construction:` WIP, `:pencil2:` typos, `:speech_balloon:` copy.
- Work happens on `dev`; `master` is the main branch.
- **Do not merge or push `redesign` to `master` until the Ophir Saunas images are replaced.** The `ophir-saunas-*.jpg` files in `static/assets/images/blogs/` are temporary raw screenshots of ophirsaunas.ca, not finished mockups like the other projects. Refuse or warn if asked to merge before they're swapped.
- `TO-DO.md` tracks prioritised outstanding work (pre-launch items such as og:images, recaptcha on the contact form, Cloudinary images).
