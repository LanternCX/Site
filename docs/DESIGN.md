# Blog Design Guidelines

This document defines the visual and interaction baseline for the blog.

## Design Direction

**A clean, content-first technical blog.** The site should feel like a calm, readable personal notebook built around writing and code: direct, understated, and comfortable for long reading sessions.

- Put articles and reading flow first; avoid decorative chrome, marketing-style heroes, and unnecessary wrappers.
- Establish hierarchy through typography, spacing, and subtle hairlines rather than heavy cards, glass blur, or oversized display type.
- Keep light and dark themes equivalent in hierarchy and contrast.

## Color (Zed One Light / One Dark)

Use semantic variables throughout the interface. Components must not contain theme-specific color literals.

| Role | One Light | One Dark | Purpose |
| --- | --- | --- | --- |
| `surface` | `#FAFAFA` | `#282C33` | Primary page and reading canvas |
| `canvas` | `#F0F0F1` | `#21252B` | Secondary subtle surfaces and table headers |
| `heading` | `#1C1D20` | `#DCE0E5` | Headings and emphasized labels |
| `text` | `#242529` | `#C8CCD4` | Body copy |
| `muted` | `#696C77` | `#8F96A4` | Dates, summaries, and supporting metadata |
| `line` | `#E1E1E3` | `#3B404B` | Hairlines and necessary boundaries |
| `accent` | `#4078C0` | `#74ADE8` | Links, active states, and focus rings |
| `accent-soft` | `#EEF2F8` | `#2F3541` | Subtle active highlights |
| `code-surface` | `#F0F0F1` | `#21252B` | Inline code and code block background |

Code blocks use Shiki dual themes (`one-light` / `one-dark-pro`) synchronized with `data-theme`, and callouts map to Zed One Light / One Dark syntax tones.

Constraints:

- Body text, muted metadata, and accent links must meet WCAG AA contrast on `surface`.
- Never communicate state through color alone. Add text, an icon, or a structural cue.

## Typography

- UI, headings, and prose: bundled `Atkinson Hyperlegible` with system sans-serif and Chinese sans-serif fallbacks (`PingFang SC`, `Hiragino Sans GB`, `Noto Sans SC`, `Microsoft YaHei`, `sans-serif`).
- Code, dates, categories, and the `LANTERNCX` author mark: monospace (`ui-monospace`, `SF Mono`, `Menlo`, `Consolas`, `monospace`).
- Body size: `16px`, line height `1.85` in `.prose`, reading measure capped at `720px`.
- Article titles: restrained `clamp(1.75rem, 3.2vw, 2.35rem)` so the content stays front and center.

## Layout and Structure

- Main container width: `min(100%, 960px)` with responsive horizontal gutters (`clamp(1.25rem, 4vw, 3rem)`).
- **Header**: sticky solid `var(--surface)` bar (`60px` desktop, `56px` mobile) aligned to the main container, with monospace `LANTERNCX` mark, centered navigation links, and search + theme toggle on the right.
- **Home Intro**: compact horizontal header block (avatar, typewriter tagline, and inline GitHub / Bilibili / X links) directly above the chronological article list so posts appear in the first viewport.
- **Article List**: border-bottom rows with monospace date, title + 2-line excerpt, and monospace category; hover changes text color without heavy background blocks.
- **Article Page**: title first, followed by description and inline metadata (`category`, publication/update dates); desktop table of contents is a borderless typographic sidebar with a subtle left rule.
- **Archive**: chronological by month with monospace month headings and a borderless desktop category filter sidebar (collapsing to a bottom trigger + modal on narrow screens).
- **Footer**: single quiet line with copyright, CC BY-NC 4.0 license, RSS, and email (`caoxin@xysu.tech`).

## Interaction, Themes, and Accessibility

- Follow `prefers-color-scheme` on first visit and persist explicit `auto` / `light` / `dark` choice before paint.
- Keep transitions short (`120–160ms`) and respect `prefers-reduced-motion`.
- Maintain semantic landmarks, visible keyboard focus, and adequate touch targets on interactive controls.
