# Logiqon public site — design system

Applies to everything under `src/app/(site)/` (the public website + shop). The console
(dashboard, sign-in, password reset, 2FA) shares the brand colours and fonts but has its own
rules: see [Console](#console) at the end.

## Brand

- Name in copy: **Logiqon** (never "LogiQ-On" / "LogiQ-On Tech" in new copy).
- Logo: `src/components/site/Logo.tsx` (interim mark + "logiqon" wordmark). To swap in the
  client's logo, fill `LOGO_IMAGE` there. Never hard-code another logo image.
- Voice: confident, plain, Australian spelling (organise, colour, centre). Short sentences.
  No invented stats, people, clients or testimonials. Real facts live in `src/lib/data/site.ts`
  and `src/lib/data/partners.ts`.

## Shell

`src/app/(site)/layout.tsx` wraps every page in `.lq` (scoped styles in `site.css`) with the
fixed header (72px, transparent over dark heroes), scroll-progress bar and footer. The footer
already has the site-wide "Book a discovery session" call-to-action, so **pages must not add
their own closing CTA band** (avoid redundancy).

- Pages start with `<PageHero>` (dark). The header stays transparent on it. A page that
  starts on a light background must be added to `LIGHT_TOP` in `src/components/Header.tsx`.
- Do not add top padding for the header yourself; `PageHero` handles it.

## Colour (Tailwind)

LogiQ brand palette, taken from logiqon.com.au: electric violet `#8110FF`, purple `#943CED`,
blue `#5770FF`, cyan `#33E7F5`, sky `#8BD3FF`, on near-black. Do not use Tailwind's indigo/blue/cyan
directly; use the tokens below.

| Token | Use |
|---|---|
| `ink` (`#0B0A12`), `ink-800/700` | near-black dark sections, headings on light |
| `brand-*` (LogiQ violet, 600 = `#8110FF`, 500 = `#943CED`) | primary accents, links, focus |
| `signal-*` (LogiQ cyan, 400 = `#33E7F5`) and `sky` (`#8BD3FF`) | highlights on dark, scan/data accents |
| `ember-*` (= orange) | gStore / GreyOrange sections only |
| `slate-*` | neutrals: body `slate-600/700`, meta `slate-500`, borders `slate-200` |

Gradient text: `.lq-gradient-text`. Primary gradient button: `.lq-btn-primary`.
Light sections: `bg-white` or `bg-slate-50`. Dark sections: `lq-dark` (+ optional `lq-grid-bg`,
`lq-floor`, `lq-glow` decorations, always `aria-hidden`).

## Type

Headings: Plus Jakarta Sans (`font-heading`). Body: Inter. Sizes are fluid classes in `site.css`:

- `lq-h1` (hero only), `lq-h2` (section titles), `lq-h3` (card titles, or `text-xl font-bold`)
- `lq-lead` for intro paragraphs; body text `text-base`/`text-[15px]`, never below 13px.
- `lq-eyebrow` for the small label above a heading.

The client complained about tiny text and too much whitespace: keep body ≥15px, line-height
~1.6, and use `lq-section` (56–96px vertical) — no `min-h-screen` content sections.

## Layout

- Container: `lq-container` (max 1280px, responsive padding).
- Section spacing: `lq-section` (or `lq-section-sm`).
- Cards: rounded `rounded-3xl`/`rounded-[28px]`, `lq-card` on light; `lq-glass` on dark.
- Grids collapse to one column on mobile; nothing may scroll horizontally except deliberate
  carousels (`lq-noscroll` + scroll-snap).

## Components (`src/components/site/`)

| Component | Notes |
|---|---|
| `PageHero` | `eyebrow`, `title`, `highlight` (gradient words appended), `lede`, optional `image` (3D tilt frame), `crumbs`, children = buttons |
| `SectionHeading` (`ui.tsx`) | eyebrow + animated title + lede; `align="center"`; `action` slot |
| `motion.tsx` | `Reveal`, `Stagger`/`StaggerItem`, `SplitWords`, `TiltCard`, `Magnetic`, `Counter`, `Parallax` |
| `PartnerCarousel` | 3D coverflow partner slideshow (use on dark) |
| `HeroScene` | three.js hero (home only) |

Buttons: `<Link className="lq-btn lq-btn-primary">Label <ArrowRight className="lq-arrow" /></Link>`.
Variants: `lq-btn-primary`, `lq-btn-ghost` (on dark), `lq-btn-outline` / `lq-btn-dark` (on light), `lq-btn-sm`.
Text links: `lq-link`. Chips: `lq-chip`.

Icons: `lucide-react` only (no Material Symbols, no emoji). Decorative icons `aria-hidden`.

## Motion rules

- Use the primitives; they respect `prefers-reduced-motion` (MotionProvider sets `reducedMotion="user"`).
- Animate transform/opacity only. Entrances 0.5–0.8s ease-out; hovers 150–300ms.
- Every interactive card gets a hover state (lift, tilt or image zoom) and a visible focus ring.
- Server components can render the client primitives directly (they're `"use client"`).
- Above the fold use `<Reveal immediate>` / `<SplitWords immediate>`: they animate in CSS, so the hero
  is visible before hydration. Scroll-linked effects use `useViewportProgress` (not motion's
  `useScroll({ target })`, whose offsets go stale after GSAP pins).
- Sticky bars under the header: `sticky top-[var(--lq-header-h)] transition-[top] duration-300
  [.lq:has(>header.-translate-y-full)_&]:top-0` so they slide up when the header hides.

## Accessibility

- Contrast ≥ 4.5:1 for text. On dark use `text-white` / `text-slate-300`; never `slate-500` on dark.
- Touch targets ≥ 44px. Icon-only buttons need `aria-label`.
- Images: meaningful `alt`; decorative ones `alt=""`.
- One `h1` per page (PageHero provides it).

## Images

Local only (`/public`). **Primary photos: `/images/photos/*.jpg`** — 2000px, licence-free
(Unsplash / Pexels licences: commercial use, no attribution required). Source IDs, so a photo can be traced:

| File | Source |
|------|--------|
| industry-warehousing (home cinematic) | Unsplash photo-1586528116022-aeda1613c63d |
| home-operations (industries: warehousing) | Unsplash photo-1664382953403-fc1ac77073a0 |
| about-team (About hero) | Unsplash photo-1666101043509-e9b60b6698d3 |
| industry-logistics | Unsplash photo-1504376830547-506dedfe1fe9 |
| industry-manufacturing | Unsplash photo-1717386255773-1e3037c81788 |
| industry-education | Unsplash photo-1683319598210-d70486f2f996 |
| wireless-network | Unsplash photo-1638428355507-89456d0fafd5 |
| products-hub | Unsplash photo-1665238456957-48788e0a3e16 |
| rfid-retail | Unsplash photo-1546213290-e1b492ab3eee |
| mobile-computer | Pexels 4483942 |
| stocktake | Pexels 4484042 |
| label-printing | Pexels 7843978 |
| digital-signage | Pexels 33890292 |
| retail-interactive-display | Pexels 14851416 |
| industry-field | Pexels 8961008 |
| retail-shelf-labels | Pexels 37009052 |
| retail-associate-scan | Pexels 36730438 |

When adding photos: at least 1600px wide (2000+ for full-bleed), no prominent brand logos, no
cannabis/vape retail (several Unsplash "retail tablet" results are), English or no visible text.
The `/images/stitch/*.png` files are only 512px wide — do not use them for anything larger than a thumbnail.

Older sets: `/images/stitch/*.png` (generated, no logos — avoid files
08a32f92327c, 12bc230a3f75, 2db56c900067, 76c266ed4471, 8029b916b7cf, 874fc4413c0b,
e575e2d5ca65, f0bf0512abae, f79d714e3c25, 2ffab7970a28, 92d2a61c2543), `/images/pexels/*`, client photos in
`/scraped/images/**`, product shots in `/images/products/**`, partner logos in `/images/partners/*`.
Use `next/image` with `sizes`, or `<img>` for data-URL store images (existing ProductGrid logic).

## Console

Applies to `src/app/dashboard/**` and the auth pages (`src/app/auth/**`). The console is a
work tool: flat, data-dense, neutral surfaces, with the brand used for actions and focus only.

- **Shell:** `src/app/dashboard/layout.tsx`. Fixed ink sidebar (violet/cyan glow, gradient
  bar on the active item), sticky white header with breadcrumb, `Ctrl/Cmd + K` page switcher
  (`src/components/console/CommandPalette.tsx`), skip link, mobile drawer. Navigation groups
  live in `NAV_GROUPS`; b2b-orders, inventory, users, vendors and warehouse pages are left out
  on purpose (SRS Phase A).
- **Scope and tokens:** `src/app/dashboard/console.css`, scoped to `.lq-app`. Page background
  `--lqa-bg` (#f6f5fa), borders `--lqa-line` (#e6e4ee). `.text-xs` is 13px inside the console:
  nothing smaller than 11px, and that only for kbd hints and group labels.
- **Type:** Inter 14px body, Plus Jakarta Sans for h1–h4. Page title `text-2xl font-extrabold
  text-ink` with one plain sentence under it in `text-sm text-slate-600`.
- **Colour:** actions `brand-600` (hover `brand-700`); destructive `rose`. Status uses the
  traffic-light Badge variants, never colour alone: always a text label.
- **Order status:** labels and badge colours come from `src/lib/order-status.ts`. Don't
  re-declare status maps in pages.
- **Components:** `src/components/ui/` (Button, Badge, Input, Select, Modal, Toast). Buttons
  are at least 36px tall (40px default); inputs 40px (44px on auth pages). Toast floats
  bottom-right; success/info close themselves, errors stay until dismissed. Use Toast for
  action results, `confirm()` only before something that can't be undone.
- **Pages:** cards are `rounded-2xl border border-[var(--lqa-line)] bg-white`. Tables get
  `scope="col"` headers, `tabular-nums` for numbers, and sit in `.lqa-scroll overflow-x-auto`
  with a `min-w-*` so they scroll on phones instead of squashing. Loading = skeletons with
  `aria-busy`; empty states say what to do next.
- **Auth pages:** `src/components/auth/AuthShell.tsx` (ink brand panel on desktop, form on
  the right). Never show credentials on these pages.
- **Copy:** sentence case, plain verbs ("Send PO to supplier", "Add tracking and dispatch").
  Error messages say what happened and what to do next.
