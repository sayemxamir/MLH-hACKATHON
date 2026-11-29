# Design Rules — RAASTA SaaS UI

- **Color System (Dark Navy · White · Subtle Lime-Green):**
  - Navigation & Brand Chrome: Deep Dark Navy (`#0B1220`, `#111B2E`, border `#1E293B`)
  - Workspace Canvas & Elevated Cards: Clean White & Cool Slate (`#F8FAFC` page background, `#FFFFFF` cards, `#E2E8F0` borders, `#0F172A` primary text, `#475569` secondary text)
  - Subtle Lime-Green Accent: `#84CC16` / `#A3E635` for primary indicators, active states, savings pills, and high-signal CTAs (used with `#0B1220` dark ink for crisp WCAG AA+ contrast)
  - Semantic Status Colors: Success (`#15803D` / `#DCFCE7`), Warning (`#B45309` / `#FEF3C7`), Danger (`#B91C1C` / `#FEE2E2`), Info (`#1D4ED8` / `#DBEAFE`)
- **Typography:** `Plus Jakarta Sans` (body) + `Space Grotesk` (headings & tabular KPI figures). Consistent scale, clean hierarchy, tabular numerals (`font-variant-numeric: tabular-nums`) on all PKR amounts and ETAs.
- **Iconography:** Unified inline SVG icons (Lucide-style 1.75px stroke). No random emojis.
- **Feedback & States:** Replace all `alert()` popups with clean inline validation messages, accessible modals, and subtle toast notifications. Every action shows clear loading, empty, success, or error states.
- **Navigation & Responsiveness:**
  - Desktop (>1024px): Fixed dark navy sidebar (`256px`) + sticky top header bar.
  - Tablet (768px–1024px): Compact collapsible or icon+drawer sidebar.
  - Mobile (<768px): Top app bar with slide-out navigation drawer + quick bottom bar for key sections, zero horizontal overflow.
