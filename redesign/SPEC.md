# Pixel Mountain — Site Redesign Handoff

**For:** Claude Code (implementation agent)
**Project:** pixelmountain.ca redesign (existing SvelteKit codebase)
**Design source:** "Pixel Mountain Redesign" design canvas (v2). The prototype pages are in `reference/prototype/` in this bundle.
**Inspiration:** bybang.co: the endless scrolling home mosaic, editorial project layouts, quiet small chrome text.

---

## 0. Read this first: ground rules

1. **Work inside the existing project.** The current site is SvelteKit; the build output uses Svelte-scoped class hashes and `_app/immutable`. Reuse its structure, build, deploy and any existing contact-form handling. Don't scaffold a new app.
2. **Logo: use the existing files, exactly.** The logo is 12 CSS "pixels" plus the wordmark "PixelMountain." in Josefin Sans. **The exact logo spacing must follow the existing logo files in the current project** (the Logo component and its CSS: pixel offsets, pixel size and scale, Josefin letter-spacing, wordmark margin). The logos in the prototype are hand-made approximations and are *not* the source of truth. Only change the logo's size and colour (it must inherit `currentColor`) so it works in both themes and with the header's blend mode.
3. **Josefin Sans is used sparingly**: the logo plus at most one display moment per page (the case-study title marquee and the About hero line). Everything else uses Instrument Sans and JetBrains Mono.
4. **Icons come from Material Symbols Outlined.** The client believes the current site already uses Material. Check the project first. If it's there, reuse that setup; if not, load Material Symbols Outlined with only the icons needed (see §4.3).
5. **Content comes from a catalogue the client will provide.** Build the Websites, Photos and Home mosaic data-driven (§11). Treat the prototype's images and copy as placeholders unless this doc says they're real.
6. **Every animation respects `prefers-reduced-motion`** (§6.6), and **accessibility is not optional** (§12).
7. **There is no contact page.** Contact is a slide-out panel opened from anywhere (§7.4).

---

## 1. What's changing (summary)

| Area | Current site | Redesign |
|---|---|---|
| Routes | `/services`, `/our-work`, `/about-us`, `/contact`, `/blog/[slug]` | `/`, `/websites`, `/websites/[slug]`, `/photos`, `/about` + a **contact panel** (no route) |
| Home | Hero copy + sections | Full-screen **endless mosaic** of work drifting upward at different speeds; scroll/drag adds momentum |
| Work | Blog-style cards | **Editorial** index + case-study template with a fixed rhythm of image layouts |
| Photos | Mixed | Two offers only: **Events & weddings** and **Photography for websites** |
| Theme | Dark only | **Dark (default) + light**, icon toggle in the nav |
| Motion | Basic | Page **fade-out → cascade-in**, scroll reveals with parallax, contact panel slide |
| Footer | Ridgeline wireframe background | Same terrain motif, regenerated as a light SVG, **rises in on scroll** |

---

## 2. Information architecture & routes

```
/                     Home: endless mosaic (featured work from the catalogue)
/websites             Websites index (hover list + editorial spreads)
/websites/[slug]      Website case study (template)
/photos               Photos: 01 Events & weddings, 02 Photography for websites
/about                About
/privacy-policy       Keep the existing page (restyle with the new tokens)
```

**Nav (in this order, lowercase, each followed by a comma; the last item ends with a period):**
`home, websites, photos, about, contact.`, then the theme toggle icon.
- `contact.` is a **`<button>`**, not a link. It opens the contact panel.

**Redirects** (301). The project deploys to Netlify, so add these to the existing root `_redirects` file (or `netlify.toml`) rather than app code:

| From | To |
|---|---|
| `/services` | `/about#services` |
| `/our-work` | `/websites` |
| `/about-us` | `/about` |
| `/contact` | `/?contact=1` (the layout opens the panel when it sees `?contact`) |
| `/blog/bialkowski-gallery`, `/blog/hard-knock-cafe`, `/blog/rooted-in-motion`, `/blog/secret-spots` | `/websites/<slug>` |
| `/blog/joe-and-jana-wedding`, `/blog/treehugger-hare-scramble` | `/photos#events` |

Any `?contact` query param on any route opens the panel on load, so old links and email signatures keep working.

---

## 3. Design tokens

Put these in the global stylesheet (replacing or aliasing the current `--color-*` variables). The theme is set with `data-theme` on `<html>`.

```css
:root {
  /* brand */
  --accent: #0070d5;          /* existing --color-primary */
  --accent-deep: #005cb2;     /* existing --color-primary-dark; hover */

  /* type */
  --font-display: 'Josefin Sans', sans-serif;   /* weight 700 only */
  --font-sans: 'Instrument Sans', system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;

  /* motion */
  --ease-out: cubic-bezier(.16, 1, .3, 1);      /* reveals, hovers, rolls, panel, flip */
  --ease-io:  cubic-bezier(.65, 0, .35, 1);     /* page fade-out, intro curtain, theme cross-fade */

  /* layout */
  --gutter: 28px;            /* 16px under 720px */
  --container: 1280px;       /* + gutters */
  --container-narrow: 1136px;/* case study column */
}

:root, [data-theme='dark'] {
  --bg: #111111;  --bg-2: #151515;  --surface: #1c1c1c;  --line: #313131;
  --ink: #ffffff; --ink-2: #dddddd; --mute: #9a9a9a;     --link: #5aa9ff;
  color-scheme: dark;
}
[data-theme='light'] {
  --bg: #f2f1ed;  --bg-2: #eae9e4;  --surface: #e2e1db;  --line: #cdccc6;
  --ink: #111111; --ink-2: #313131; --mute: #5b5b5b;     --link: #005cb2;
  color-scheme: light;
}
html { background: var(--bg); color: var(--ink); transition: background-color .7s var(--ease-io), color .7s var(--ease-io); }
```

**Colour rules**
- `--accent` fills buttons, selected chips and small markers. **Never use `--accent` as small text on dark** (#0070d5 on #111 is only 3.9:1). Blue text uses `--link`.
- The muted text colours pass contrast: `--mute` is 6.6:1 on dark and 6.1:1 on light.
- The header and the home page's corner text use `mix-blend-mode: difference` with `color: #fff`, so they stay readable over photos in both themes (§7.1).

### 3.1 Theme switching
- Inline this in `src/app.html` `<head>` to avoid a flash of the wrong theme:
  ```html
  <script>
    (function () {
      var t; try { t = localStorage.getItem('pm-theme'); } catch (e) {}
      if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      document.documentElement.dataset.theme = t;
    })();
  </script>
  ```
- The toggle sets `data-theme`, saves to `localStorage` (wrap it in try/catch), and updates `<meta name="theme-color">` (`#111111` dark, `#f2f1ed` light).
- Theme-specific images (the terrain SVGs) render both versions and hide one: `[data-theme='light'] .only-dark { display:none }` and the reverse.

---

## 4. Typography

### 4.1 Families (Google Fonts, or self-host for performance)
- **Josefin Sans 700**: logo and display moments only.
- **Instrument Sans 400 / 500 / 600**: UI, headings and body.
- **JetBrains Mono 400 / 500**: labels and meta.

### 4.2 Scale

| Role | Font | Size | Tracking | Line height |
|---|---|---|---|---|
| Display (Josefin) | Josefin 700 | `clamp(60px, 9vw, 148px)` (About), `clamp(88px, 13vw, 210px)` (case marquee) | −0.065 to −0.075em | .9–.95 |
| Page title | Instrument 500 | `clamp(44px, 6vw, 88px)` | −0.05em | .95 |
| Section display | Instrument 500 | `clamp(36px, 5vw, 72px)` | −0.04em | 1 |
| H2 | Instrument 500 | `clamp(32px, 3.6vw, 52px)` | −0.04em | 1.02 |
| H3 | Instrument 500 | 24–34px | −0.02 to −0.03em | 1.1–1.2 |
| Lede | Instrument 400 | `clamp(20px, 1.8vw, 26px)` | −0.015em | 1.35 |
| Body | Instrument 400 | 16–18px | 0 | 1.5 |
| Nav | Instrument 500 | 15px (14px on mobile) | −0.01em | — |
| Label (`.mono`) | JetBrains 500 | 11px, UPPERCASE | +0.08em | 1.45 |

### 4.3 Icons (Material Symbols Outlined)
Used for `light_mode`, `dark_mode` and `close`. Settings: 20px, `wght 300`, `FILL 0`, `GRAD 0`, `opsz 20`. If loading from Google, request only these icons:
```
https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,300,0,0&icon_names=close,dark_mode,light_mode&display=block
```
Arrows (→ ←, ↓) are small inline stroke SVGs (14×14, `stroke-width: 1.4–1.5`, `currentColor`); see the prototype.

---

## 5. Assets

| File | Use |
|---|---|
| `assets/ridge-dark.svg` | Footer terrain (dark), contact-panel business card front |
| `assets/ridge-light.svg` | Footer terrain (light) |
| `assets/ridge-blue.svg` | Spare: social and print (not used on the site right now) |
| `scripts/generate_ridge.py` | Regenerates the terrain (peaks, rows, colours are parameters). ~85 KB per SVG versus the original 1.7 MB `mountain-wireframe.svg`. |

Each SVG is 1600×720 with `preserveAspectRatio="xMidYMax slice"` and is used as `<img>` with `object-fit: cover; object-position: 50% 100%`. Mark it decorative (`alt=""`, `aria-hidden` on the wrapper).

**Photography**: use the existing images or the catalogue. The prototype used these, all from the current site:

| Key | Original | Notes |
|---|---|---|
| rossland | `/assets/images/rossland.jpg` | Photos: websites |
| snowboard | `/assets/images/DSC09910.jpg` | "Jacob snowboarding"; About portrait + Photos: websites |
| oldglory | `/assets/images/DSC02102.jpg` | Photos: websites |
| drone | Cloudinary `snowydronetrees_qnpimc.jpg` | Photos: websites |
| c1 / c2 / c3 | Cloudinary `DSC08900_djk0pr`, `DSC03363_nnsxju`, `DSC03570_yvfj9x` | Testimonial images (About) |
| bialk, hardknock, rooted, secret | `/assets/images/blogs/*-hero.jpg` | Website covers |
| mockup | `/assets/images/blogs/bialkowski-gallery-mockup.png` | Case study hero media |
| treehugger, wedding | `/assets/images/blogs/*-hero.jpg` | Photos: events & weddings |
| s1–s10 | `/assets/images/scroller/scroller-*.jpg` | **Iceland placeholders.** The client confirmed they're not part of the offer. They appear in the prototype's home mosaic and About strip only as fillers; replace them with catalogue images. |

Serve images through Cloudinary (already in use) or `@sveltejs/enhanced-img` with `srcset`/`sizes`, explicit `width`/`height` (no layout shift), `loading="lazy"` below the fold, and `decoding="async"`.

---

## 6. Motion system

### 6.1 Tokens

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(.16,1,.3,1)` | Almost everything that moves |
| `--ease-io` | `cubic-bezier(.65,0,.35,1)` | Fades between states (page out, theme, intro curtain) |
| Micro | 300–350ms | Opacity and colour on hover |
| Roll | 550ms | Nav/link text roll |
| Reveal | 900–1100ms | Entry cascade, scroll reveals |
| Panel | in 800ms / out 450ms | Contact panel |

### 6.2 Page transitions: fade out, cascade in
**No pixel wipe** (it was rejected). The sequence:
1. **Leave (0–320ms):** `main` and `footer` fade to `opacity: 0` (`--ease-io`). The header stays put.
2. **Swap (320ms):** the route changes and scroll resets to the top (SvelteKit's default).
3. **Enter (+150ms):** the new page's hero blocks marked `data-rise` fade up 28px, **90ms apart**, 1s each, using `--ease-out`.

Implementation in `src/routes/+layout.svelte`:
```svelte
<script>
  import { onNavigate } from '$app/navigation';
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  onNavigate(async (nav) => {
    if (!nav.to || nav.from?.url.pathname === nav.to.url.pathname) return; // same page / hash change
    if (reduce()) return;
    document.documentElement.classList.add('is-leaving');
    await new Promise((r) => setTimeout(r, 320));
    return () => document.documentElement.classList.remove('is-leaving'); // runs after the DOM updates
  });
</script>
```
```css
main, footer.site-footer { transition: opacity 320ms var(--ease-io); }
html.is-leaving main, html.is-leaving footer.site-footer { opacity: 0; }

[data-rise] { animation: rise 1s var(--ease-out) both; animation-delay: calc(150ms + var(--i, 0) * 90ms); }
@keyframes rise { from { opacity: 0; transform: translateY(28px); } }
```
Set `style="--i: n"` on each hero block in reading order (0, 1, 2…). Only hero and above-the-fold content uses `data-rise`; everything below uses the scroll reveals.

### 6.3 Scroll reveals
Use a **one-shot IntersectionObserver** action (it works in every browser), plus **CSS scroll-driven parallax** as an enhancement.

```ts
// src/lib/actions/reveal.ts
export function reveal(node: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { node.classList.add('is-in'); return; }
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { node.classList.add('is-in'); io.disconnect(); }
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  io.observe(node);
  return { destroy: () => io.disconnect() };
}
```
```css
/* text & blocks */
.rv      { opacity: 0; transform: translateY(70px); transition: opacity 1s var(--ease-out), transform 1.1s var(--ease-out); }
.rv.is-in{ opacity: 1; transform: none; }
/* image frames: clip open from the bottom */
.rv-img      { clip-path: inset(24% 5% 0 5%); transition: clip-path 1.2s var(--ease-out); }
.rv-img.is-in{ clip-path: inset(0); }
/* inner image parallax (progressive enhancement) */
@supports (animation-timeline: view()) {
  .par { animation: par linear both; animation-timeline: view(); animation-range: cover 0% cover 100%; }
  @keyframes par { from { transform: scale(1.14) translateY(-5%); } to { transform: scale(1.14) translateY(5%); } }
}
```
Note: the prototype uses scrubbed `view()` timelines for reveals. Production should use the one-shot IO above for consistency across browsers. Keep the parallax scrubbed.

### 6.4 Footer terrain rise
As the footer enters, the terrain rises from `translateY(38%)` and `opacity: .15` to rest. Use scroll-driven animation when supported (`animation-range: entry 0% cover 60%`); otherwise a one-shot IO reveal with the same values.

### 6.5 Micro-interactions
- **Text roll (nav, links):** the label is duplicated with `::after { content: attr(data-t) }` inside a 1.3em-tall `overflow:hidden` box; on hover it moves `translateY(-1.3em)` over 550ms. Screen readers must read the label once (the pseudo-element isn't announced; keep the real text node).
- **Active nav item:** a 7×7 `currentColor` square (2px radius) before the label. Inactive items are at `opacity: .55`, rising to 1 on hover.
- **Theme toggle:** a 36×36 round button; the icon rotates −35° on hover (700ms).
- **Buttons:** `--accent` background, 4px radius, min-height 48px; the arrow slides 4px right on hover; background changes to `--accent-deep`.
- **Underline link (`.lnk`):** a 1px `--line` underline that turns to `--ink` on hover.
- **Image hover:** the inner image scales to 1.04 over 1–1.2s.

### 6.6 Reduced motion
With `prefers-reduced-motion: reduce`:
- No home intro, no page fade, no `data-rise` cascade (render final state).
- Reveals render visible immediately; no parallax.
- The home mosaic doesn't drift. It can still be scrolled with wheel, drag or keys, without momentum.
- The contact panel appears and disappears without sliding (fade ≤150ms is OK).
- Marquees (case title, About strip) stop.

---

## 7. Global components

### 7.1 `Header`
- `position: fixed; inset: 0 0 auto 0; z-index: 50; padding: 22px var(--gutter)` (16px on mobile). Flex, `space-between`, wraps.
- `color: #fff; mix-blend-mode: difference; pointer-events: none` on the bar, with `pointer-events: auto` on its children. This keeps the logo and nav readable over any photo, in either theme.
- Left: **Logo** (existing component; §0.2), ~34px mark + 24px wordmark (20px on mobile), linking to `/`.
- Right: nav items (§2) using the roll effect, then the **ThemeToggle** (Material icon showing the mode you'd switch *to*: `light_mode` in dark, `dark_mode` in light; `aria-label` "Switch to light mode" / "Switch to dark mode").
- Current page: `aria-current="page"` plus the square marker. `/websites/[slug]` marks "websites" active.

### 7.2 `Footer` (all pages except Home)
- `min-height: 720px`, top border `--line`, `overflow: hidden`.
- Terrain image fills the bottom 62% (both theme versions), with the rise animation (§6.4).
- Content (container width): label "Start a project", a large heading "We'd love to hear from you!" (`clamp(36px,5vw,72px)`, max 12ch), and a **Get in touch** button that opens the contact panel.
- Three columns separated by a top rule:
  - **Sitemap:** links, with Contact as a button.
  - **Say hello:** `hello@pixelmountain.ca`, `@pixelmountaincreative`.
  - **Studio:** "Based in the West Kootenays of Beautiful British Columbia".
- Base row (mono): © year Pixel Mountain Creative · Privacy policy · Cookie settings (reuse the existing cookie-banner trigger) · Back to top ↑.
- One column under 860px.

### 7.3 `Button`, `UnderlineLink`, `MonoLabel`, `MediaFrame`, `Placeholder`
- `MediaFrame`: `position: relative; overflow: hidden; border-radius: 2px; background: var(--surface)` with the image absolutely filling it (`object-fit: cover`) and an aspect ratio from a prop (`3/2`, `16/9`, `4/3`, `3/4`, `4/5`).
- `Placeholder` (dev and CMS only): dashed `--line` border with a centred mono label. Never ship placeholders to production. Hide the block when there's no media.

### 7.4 `ContactPanel` (replaces the contact page)
**Triggers:** the nav `contact.` button, every "Get in touch" / "Check a date" / "Plan a shoot" button, the footer's Contact link, and the `?contact` query param. Expose a store:
```ts
// src/lib/stores/contact.ts
export const contact = writable<{ open: boolean; topic?: 'web' | 'mgmt' | 'media' | 'other' }>({ open: false });
export const openContact = (topic?) => contact.set({ open: true, topic });
```
- Topic preselects a chip: Photos page CTAs use `media`, Websites CTAs use `web`, the default is `web`.

**Layout:** a fixed overlay at `z-index: 300`.
- Scrim: `rgba(0,0,0,.55)`; clicking it closes the panel.
- Panel: `width: min(560px, 100%)`, full height, right-aligned, `background: var(--bg)`, left border `--line`, `overflow-y: auto`, padding `24px 36px 36px`, soft shadow on the left edge.

**Motion:**
- Open: the panel slides in from `translateX(100%)` over 800ms (`--ease-out`) while the scrim fades in over 500ms. Contents cascade with `rise` at **70ms** apart, starting 200ms in.
- Close: the panel slides out and the scrim fades over 450ms (`--ease-io`), then unmounts.

**Contents, in order:**
1. Mono label "Contact — start a project" and a close button (Material `close`, 44×44 round, rotates 90° on hover).
2. H2 "We'd love to hear from you!" (`clamp(32px,3.4vw,46px)`).
3. Email link (22px, with a blue underline that grows from 20% to 100% width on hover) and the Instagram handle.
4. **Form:**
   - Name (`autocomplete=name`) and Email (`type=email`, `autocomplete=email`).
   - **"What can we help with?"**: multi-select chips (`aria-pressed`): A new website · Ongoing management · Photography & video · Not sure yet. Selected chips use the `--ink` background with an `--accent` dot.
   - Message textarea.
   - **Send message** button.
   - Inputs have only a bottom border, which turns `--accent` on focus. Labels are mono and are real `<label>` elements.
5. **Sent state** replaces the form: "Thanks — message received." plus a reply-time line `[EXPECTED REPLY TIME]` (client to supply) and "Send another".
6. **Business card** (320px wide, 3.5:2 ratio, pinned to the bottom with `margin-top: auto`): it flips (`rotateY(180deg) rotateZ(-1deg)`, 1.1s) on hover, or on click/tap via `aria-pressed`.
   - Front: ridge-dark terrain + logo.
   - Back: off-white with "Pixel Mountain Creative", the email, the Instagram handle, pixelmountain.ca and "West Kootenays · British Columbia".

**Behaviour and accessibility:**
- `role="dialog" aria-modal="true" aria-labelledby`.
- Move focus to the close button on open, trap focus inside, and return focus to the trigger on close.
- Esc closes the panel.
- Lock background scroll and set `inert` on `main`, `header` and `footer` while open.

**Form submission:**
- Reuse whatever the current `/contact` form posts to (check the existing route or server action). Use a SvelteKit form action with progressive enhancement (`use:enhance`).
- Validate on the server, add a honeypot field, and show inline errors.
- The payload includes `topics[]` and `page` (the pathname it was opened from).

### 7.5 `Lightbox` (Photos)
- A full-screen `rgba(10,10,10,.94)` dialog. The top row shows "NN / NN — Series" and a close button; the image sits in the middle (`object-fit: contain`); the bottom row shows the caption and prev/next buttons (44×44).
- Keyboard: ← → and Esc while open (attach the listener to the dialog only while it's mounted).
- Focus trap; return focus to the thumbnail that opened it.
- Fade in over 500ms; the image scales from .97 to 1 over 700ms.

---

## 8. Pages

### 8.1 Home `/`: endless mosaic
The whole page is one 100svh stage (`min-height: 620px; overflow: hidden`). There is no footer on Home and the page doesn't scroll; wheel, drag and touch input drives the mosaic. **There's nothing in the centre except the hover caption.** No big logo, subtitle, background ridgeline or filter (all removed at the client's request).

**Intro loader (once per session):**
- Shows on the first visit to Home in a session (`sessionStorage 'pm-intro'`). Skip it with reduced motion.
- A full-screen `--bg` layer:
  - The 12 logo pixels pop in one after another (80ms apart, 550ms each; scale .2 and −40px to rest). The last pixel is `--accent`.
  - A 200×2px progress bar fills over 1.75s.
  - Bottom right: mono "LOADING" plus a 00→100 counter. CSS `@property --n` with `counter()` works in Chromium/Safari; use a JS rAF counter as the fallback.
- At 2.05s the layer lifts away (`clip-path: inset(0 0 100% 0)` over 1.05s, `--ease-io`).
- Then the lanes fade up from 22vh, 110ms apart.
- **Render the mosaic underneath from the start** so LCP isn't blocked. Total time to interactive is about 3s or less.

**Lanes:** six absolutely positioned columns with these left offsets, widths and speed factors:

| Lane | left | width | speed |
|---|---|---|---|
| 0 | 2% | 12% | .55 |
| 1 | 18% | 16% | .85 |
| 2 | 40.5% | 10.5% | .38 |
| 3 | 56% | 15% | 1.00 |
| 4 | 75% | 11.5% | .62 |
| 5 | 89.5% | 9% | .78 |

Under 720px, show three lanes (0: −6% / 34%, 1: 33% / 30%, 3: 68% / 38%) and hide the rest.

**Tiles:**
- Featured items from the catalogue (`featuredOnHome`), distributed round-robin across the lanes.
- Each lane renders **its tiles twice** so it can loop seamlessly.
- Vertical gaps vary (14–38vh); small horizontal nudges (−24 to +28px) break up the grid.
- Each tile is an `<a>` to the project or photo series, with an image that has a real `alt`, `width` and `height`.

**Movement loop** (one `requestAnimationFrame`, transforms only, no layout per frame):
```ts
let y = 0, v = 0;                         // scroll position (px) and velocity
const DRIFT = 0.45;                       // px per frame idle drift; 0 if reduced motion
function tick() {
  y += DRIFT + v;  v *= 0.92;             // momentum decay
  lanes.forEach((el, i) => {
    const half = halves[i];               // cached el.scrollHeight / 2; re-measure on resize/image load
    let o = (y * SPEED[i]) % half; if (o < 0) o += half;
    el.style.transform = `translate3d(0, ${-o}px, 0)`;
  });
  raf = requestAnimationFrame(tick);
}
// input
onwheel:      v = clamp(v + e.deltaY * 0.06, -45, 45)       (passive: false is not needed; the stage doesn't scroll)
pointer drag: v = clamp(v + (lastY - e.clientY) * 0.22, -45, 45)   (touch-action: none on stage; cursor grab/grabbing)
keyboard:     stage is focusable (tabindex=0, aria-label); ↑/↓/PageUp/PageDown nudge v
```
- Pause the loop when the tab is hidden (`visibilitychange`) and when the route unmounts.
- Make sure drags don't trigger tile clicks: cancel the click if the pointer moved more than 6px.

**Hover:**
- Every other tile dims to `opacity: .22` (`.stage:has(.tile:hover) .tile:not(:hover)`).
- The hovered image scales to 1.04, and a mono caption appears under the tile ("NN · Category").
- The centre of the stage shows a large caption in an `aria-live="polite"` region: mono "NN — Category", the title (`clamp(34px,5vw,68px)`, 500, −0.035em) and mono meta. It enters with a blur-up over 550ms. The centre layer uses `mix-blend-mode: difference` with `color: #fff`.

**Corner chrome** (mono, difference blend, fades in at 2.4s):
- Bottom left: "Creative digital agency / nestled in the mountains of / Beautiful British Columbia" (hidden on mobile).
- Bottom right: a small hopping square with "Scroll, drag or swipe", then "Rossland HH:MM PT" (live, `America/Vancouver`, blinking colon) and "49.08°N 117.80°W · 1,023 m".

Add a visually hidden `<h1>`: "Pixel Mountain — websites & photography from British Columbia".

### 8.2 Websites index `/websites`
*Layout reference. The client will supply the real catalogue.*

1. **Index stage** (min 100vh, centred cluster, max width 1076px; two columns, 380px preview + 640px list; stacks under 860px):
   - The **preview frame** (3:4) holds every cover stacked. The active cover clips in from the bottom (`clip-path: inset(100% 0 0 0)` → `inset(0)`, 1s) while scaling from 1.12 to 1.
   - Under the preview: mono "NN / total" and the project kind.
   - Above the list: mono "Websites — selected work" and the year range.
   - **Rows** (links): number (mono), title (`clamp(24px,2.6vw,36px)`, 500), and mono tags · year. Inactive rows sit at `opacity: .38`. Hover or focus makes a row active, which brings it to full opacity and grows an 11px `--accent` square in front of the title.
   - An intro line under the list.
   - A "Scroll for the work ↓" link at the bottom centre.
2. **Editorial spreads**, one per project, on a 12-column grid. Image cols 1–7 (4:3, `rv-img` + `par`) and text cols 9–12, alternating sides.
   - Text column: mono "NN — Sector", H2 title, summary, a definition list (Services / Year / Live), and a "Read the case study →" link.
3. **Pull quote** after the 2nd spread: a centred testimonial (max 28ch, `clamp(26px,3vw,42px)`) with a mono attribution.
4. **How we work**: services 01 and 02 (copy from the current site).
5. Footer.

### 8.3 Website case study `/websites/[slug]`
A centred column of `--container-narrow` (1136px). Sections:
1. **Bar** (mono): "← All websites", "Case study NN / NN", "Visit site ↗", "Close". Close and All websites both go to `/websites`.
2. **Title marquee**: a Josefin 700 title at `clamp(88px,13vw,210px)`, repeated four times with 16px+ `--accent` squares between, looping `translateX(-50%)` over 34s. As the page scrolls (0–900px) it shifts −12% and fades to .25 (scroll-driven, optional). Keep a real `<h1>` (visually hidden) because the marquee is `aria-hidden`.
3. **Intro grid** (300px + 1fr): a definition list (Year, Client, Type, Location, Services, Live) and a lede paragraph.
4. **Media rhythm**: a list of blocks from the catalogue (§11). Layouts:
   - `full`: 16:9, full column width.
   - `pair`: two columns, 32px gap, `align-items: start`. Typically tall (4:5) plus short (3:2) with a caption.
   - `offset-end` / `offset-start`: a single tall frame at 62% width, aligned right or left.
   - `video`: a full frame with a 76px `--accent` round play button; inline `<video>` with poster, muted autoplay only when in view, controls on click.
   - `note`: a 300px + 1fr row with a mono heading ("The brief", "What we did", "Outcome") and 19px body. "What we did" renders as a numbered 2-column list.
   - Each media block uses `rv-img` + `par`; text uses `rv`.
5. **Next project**: a big link with mono "Next project — NN", the title (`clamp(40px,6vw,92px)`), and a 340px 4:3 image clipped to `inset(12%)`. On hover the image opens to `inset(0)` and the title nudges 14px right.
6. Footer.

### 8.4 Photos `/photos`
Two offers only: **01 Events & weddings** and **02 Photography for websites**. The Kootenays landscape and action work belongs to 02; Iceland is removed.

1. **Top**: H1 "Photos" (page title size), and on the right the mono lines "Two kinds of work / Events & weddings · Photography for websites".
2. **Offer accordion**: two panels, 68vh tall (min 460px), 10px gap.
   - The active panel grows to `flex-grow: 2.2` over 1.1s. Its image scales from 1.08 to 1. Inactive panels are greyscale .85 and brightness .7.
   - Each label (white, on a bottom gradient) shows mono "01", the title (`clamp(26px,3.2vw,48px)`), a description (shown only on the active panel) and "View →".
   - Hover or focus sets the active panel; clicking jumps to the section (`#events`, `#websites`).
   - On mobile the panels stack (220px, active 380px).
3. **Section: Events & weddings** (`#events`). A 12-column grid: a **sticky side column** (cols 1–4, sticky at `top: 112px`) and a flow column (cols 6–12).
   - Side column:
     - "01 / 02" in `--link`, the H2, and copy.
     - A **"What's included" list** (3 rows, mono numbers; *content TBD by the client*).
     - A definition list: Recent (TreeHugger Hare Scramble · 2023, Joe & Jana · 2024) and Where.
     - A **Check a date** button that opens the contact panel with topic `media`.
   - Flow column: catalogue images in the same rhythm as the case study (full, pair with a 140px offset on the second item, offset-end tall, full), each with a mono caption ("Title · Year" and a running index). Clicking an image opens the Lightbox.
4. **Section: Photography for websites** (`#websites`): the same structure.
   - Side column: copy plus a list of what's offered (Location & landscape · People, action & lifestyle · Products, artwork & spaces · Video & drone) and a **Plan a shoot** button (topic `media`).
   - Flow column: images, plus an **"In use" block**: a bordered 2-column card pairing a client site with its case study (e.g. Bialkowski Gallery — "We photographed and filmed Morgan's work…", "See the case study →").
5. Footer.

### 8.5 About `/about`
1. **Hero** (12 columns):
   - Mono "About — Pixel Mountain Creative".
   - **Josefin display** (the page's one display moment): "Explorers, / Creators, / Innovators." with the period in `--accent`. Each line sits in an `overflow:hidden` mask and slides up from 105% (1.3s, `--ease-out`), starting at 200ms and 120ms apart. Lines 2 and 3 are indented .9em and .35em.
   - Intro paragraph in cols 10–12.
2. **Photo strip**: an endless horizontal marquee of mixed-size frames (heights 280–340px, bottom-aligned), `translateX(-50%)` over 70s, paused on hover, with the second set `aria-hidden`. Frames lift 10px on hover. *Use catalogue images, not the Iceland placeholders.*
3. **Who we are**: mono heading, a large statement (`clamp(26px,2.6vw,38px)`, 500), and a portrait (3:4, captioned "Jacob Druery" — *confirm name and role*).
4. **What we do** (`#services`): three rows (number · H3 · copy · 140px thumbnail). On hover the row indents 12px, the number turns `--link`, and the thumbnail clips open from the top. Use the copy from the current site.
5. **Why us**: four columns, each with a 2px `--ink` top rule, a mono number in `--link`, an H3 and a short line (Uncompromising quality · Comprehensive management · In-house expertise · Client-centric approach). Two columns on mobile.
6. **Testimonials carousel**: a 4:5 image (cols 1–5) and a quote (cols 7–12).
   - Prev/next buttons (44×44) and three 8px dots (active dot is `--accent`).
   - On change the quote fades up and the image wipes in from the right.
   - Respect reduced motion; no autoplay.
   - The three real quotes are Michelle (rootedinmotion.ca), Chloe and Sean. Copy them from the current site.
7. Footer.

---

## 9. Responsive

**Breakpoints:** 720px (header and home lanes), 860px (grids collapse to one column).
- Below 860px: every 12-column grid stacks, sticky columns become static, pairs become single column, and the 62% offsets go full width.
- The header wraps; nav text is 14px; the gutter is 16px.
- The contact panel is full width on phones.
- Use `svh` for full-height stages.
- No horizontal scroll at 320px.
- Touch targets are ≥44px.

---

## 10. Copy that is real (keep) vs placeholder (replace)

**Real, from the current site:**
- Service descriptions.
- "Explorers, Creators, Innovators" and the about intro.
- Who-we-are facts (founded by a programmer, photographer and designer; network of local creatives).
- The four values.
- The three testimonials.
- Project summaries: Bialkowski, Hard Knock, Rooted In Motion, Secret Spots.
- The Bialkowski case content (client, services, outcome).
- TreeHugger and Joe & Jana descriptions.
- Footer and location lines, email, Instagram.

**Placeholders (client to supply via the catalogue):**
- `[What's included]` rows on Photos → Events & weddings.
- `[EXPECTED REPLY TIME]` in the contact sent state.
- Dashed media slots: case-study screens, studio photography, mockup video (`BialkowskiGalleryMockup.mp4` exists on Cloudinary), and extra event and wedding frames.
- Image captions: confirm all of them.
- About portrait: confirm Jacob Druery's role.
- **All Iceland images (s1–s10, c3):** replace everywhere.
- Case studies for Hard Knock, Rooted In Motion and Secret Spots (they only have summaries right now; the template is ready).

---

## 11. Content model (suggested)

Keep content in `src/lib/content/` as typed TS or markdown with frontmatter, or the client's CMS of choice. The client will provide the catalogue in this shape (adjust as needed):

```ts
type Img = { src: string; alt: string; width: number; height: number; caption?: string };
type Video = { src: string; poster: Img; caption?: string };

type MediaBlock =
  | { layout: 'full'; item: Img | Video }
  | { layout: 'pair'; items: [Img | Video, Img | Video]; offsetSecond?: number }   // px, e.g. 120–160
  | { layout: 'offset-end' | 'offset-start'; item: Img | Video }
  | { layout: 'note'; heading: string; body?: string; list?: string[] };

type WebsiteProject = {
  slug: string; title: string; client: string; year: string;
  sector: string;              // "eCommerce", "Hospitality", …
  type: string;                // "Portfolio & eCommerce"
  location: string; services: string[]; liveUrl?: string;
  summary: string;             // index spread
  intro: string;               // case lede
  cover: Img;                  // index preview + spread
  blocks: MediaBlock[];        // case study rhythm
  testimonial?: { quote: string; name: string; org?: string };
  featuredOnHome?: boolean; order: number;
};

type PhotoOffer = 'events-weddings' | 'websites';
type PhotoItem = Img & { offer: PhotoOffer; title: string; year?: string; featuredOnHome?: boolean; order: number };
type InUse = { project: string /* WebsiteProject.slug */; blurb: string; image: Img };
```
The home mosaic pulls everything with `featuredOnHome`, interleaving websites and photos. The tile caption uses `title`, the category ("Websites" / "Photos") and meta (`services`/`year`, or offer/`year`).

---

## 12. Accessibility checklist
- Semantic landmarks: one `<h1>` per page (visually hidden where the visual title is decorative), and logical heading order.
- All controls are real `<button>` / `<a href>` / `<input>` + `<label>`. No click handlers on divs.
- Visible `:focus-visible` rings: 2px `--link` outline with a 3px offset (add these; the prototype omits them).
- Dialogs (contact panel, lightbox): focus trap, Esc, focus returns to the trigger, `inert` on the background.
- Text contrast ≥ 4.5:1 (the tokens comply). Don't put text on photos without the gradient or blend treatment.
- Marquees, the mosaic and the carousel are pausable or controllable and respect reduced motion. The mosaic is keyboard-operable.
- `alt` text comes from the catalogue; decorative terrain uses `alt=""`.
- Theme toggle labels describe the action ("Switch to light mode").

## 13. Performance budget
- LCP < 2.5s on 4G mid-range; CLS < 0.05; INP < 200ms.
- The mosaic animates transforms only, with `will-change: transform` on lanes, cached measurements, and no React/Svelte state updates per frame (write styles directly).
- Fonts: `font-display: swap` (the icon font uses `block`). Preload Instrument Sans 400/500. Subset the Josefin wordmark if self-hosting.
- Lazy-load everything below the fold and off-screen mosaic tiles beyond the first two per lane. Use responsive `srcset`.
- Terrain SVGs are ~85 KB each. Inline or cache them, and render only the current theme's version where possible.

## 14. Browser support
- The latest two versions of Chrome, Edge, Safari (macOS + iOS) and Firefox.
- Scroll-driven animations and `@property` are enhancements, with the fallbacks given above.
- `:has()` is used for mosaic dimming. It's supported in all targets; a JS fallback isn't required.

---

## 15. Suggested implementation order
1. **Foundation:** tokens, fonts, theme script and toggle, header (with the existing Logo), footer with terrain, redirects.
2. **Motion system:** page fade/cascade (`onNavigate`), `reveal` action, `data-rise`, reduced-motion handling.
3. **Contact panel:** store, triggers, dialog accessibility, form action wired to the existing backend, `?contact` support.
4. **Home:** mosaic (lanes, loop, input, hover caption), then the intro loader.
5. **Websites:** index and case template, driven by the catalogue.
6. **Photos:** offers accordion, two sections, lightbox.
7. **About.**
8. **QA:** accessibility, responsive at 320/390/768/1024/1440/1920, both themes, reduced motion, Lighthouse, old-URL redirects.

## 16. Acceptance criteria
- [ ] The logo matches the existing project's logo files exactly (spacing, pixel offsets, letter-spacing) and works in both themes.
- [ ] Nav reads `home, websites, photos, about, contact.`. `contact.` opens the panel on every page, with no contact route (`/contact` redirects and opens it).
- [ ] The theme toggle is a single Material Symbols icon; the choice persists; no flash of the wrong theme on load; the system preference is respected on first visit.
- [ ] Page changes fade out (≈320ms) and the new page cascades in (90ms stagger). No pixel wipe.
- [ ] Home shows only the endless mosaic plus the hover caption and corner text: no centre logo, subtitle, background ridgeline or filter. It drifts, responds to wheel, drag, touch and keys with momentum, and loops seamlessly in both directions.
- [ ] The intro loader plays once per session and never blocks content.
- [ ] Websites index hover preview, editorial spreads and case-study rhythm render from catalogue data.
- [ ] Photos shows only Events & weddings and Photography for websites; the lightbox works with keyboard and touch.
- [ ] Footer terrain rises on scroll in both themes.
- [ ] Reduced motion disables the intro, cascade, parallax, drift and marquees.
- [ ] Passes the accessibility checklist (§12) and the performance budget (§13).
- [ ] No placeholder text or dashed frames in production.

---

## Appendix A: prototype reference
`reference/prototype/*.dc.html` are the design-canvas sources (HTML plus a small logic class each). Read them for exact CSS values, class structure and interaction logic. They are **not** production code:
- `/_blob/<id>` image URLs only resolve inside the design canvas. Map them to real images with the table in §5.
- The prototype implements scroll reveals with `animation-timeline: view()`. Production uses §6.3.
- The prototype can't show the page fade-out (its links switch screens instantly). §6.2 is the spec.
- The contact panel markup and CSS are duplicated in each page file; in production it's one `ContactPanel.svelte` mounted in `+layout.svelte`.

| Prototype file | Route |
|---|---|
| `Main.dc.html` | `/` |
| `Websites.dc.html` | `/websites` |
| `Website-Case.dc.html` | `/websites/[slug]` (Bialkowski Gallery as the example) |
| `Photos.dc.html` | `/photos` |
| `About.dc.html` | `/about` |
| `Foundations.dc.html` | Tokens, type, motion, logo note |

## Appendix B: current logo CSS (for orientation only; use the project source)
Captured from the live site's `Logo` component stylesheet. **The project files win if they differ.**
```css
.logo { position: relative; display: flex; align-items: center; color: #fff; }  /* → make color: currentColor */
.pixel-container { position: relative; scale: .75; }
.logo-pixel { width: 13px; height: 13px; background-color: #fff; border-radius: 2px; position: absolute; left: 1.25rem; scale: .75; } /* → background: currentColor */
.logo-pixel:nth-child(1)  { translate: -1rem 0; }
.logo-pixel:nth-child(2)  { translate: -8px -11px; }
.logo-pixel:nth-child(3)  { translate: 0 -22px; }
.logo-pixel:nth-child(4)  { translate: 7px -33px; }
.logo-pixel:nth-child(5)  { translate: 14px -22px; }
.logo-pixel:nth-child(6)  { translate: 21px -11px; }
.logo-pixel:nth-child(7)  { translate: 14px 22px; }
.logo-pixel:nth-child(8)  { translate: 21px 11px; }
.logo-pixel:nth-child(9)  { translate: 28px 0; }
.logo-pixel:nth-child(10) { translate: 35px -11px; }
.logo-pixel:nth-child(11) { translate: 43px 0; }
.logo-pixel:nth-child(12) { translate: 50px 11px; }
h2 { font-family: Josefin Sans; font-weight: 700; letter-spacing: -5px; font-size: 3rem; margin-left: 3.7rem; }
span { margin-left: 2px; }   /* the trailing "." */
```
Needed changes only:
- Colours inherit `currentColor`.
- The wordmark element should not be an `<h2>`; use a `<span>`, since the logo appears on every page.
- Add a size prop or scale for the header (~24px wordmark), the business card and the intro loader (the loader animates the 12 pixels individually, so keep them as separate elements).
