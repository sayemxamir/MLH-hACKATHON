# Feature Spec: 01 - SaaS UI Shell, Navigation & Home Dashboard

## 1. Goal
Deliver a startup-grade dark-navy, white, and subtle lime-green SaaS layout with responsive 6-section navigation and a live-synced Home Dashboard.

## 2. User Flow / UI Contract
- **Navigation sections (6):**
  1. `Home Dashboard` (`#home`)
  2. `Ride Comparison` (`#ride`)
  3. `Smart Shopping` (`#shop`)
  4. `Road Intelligence` (`#roads`)
  5. `AI Agent` (`#agent`)
  6. `Smart Budget` (`#budget`)
- **Responsive Navigation:**
  - Desktop: Fixed dark navy left sidebar (`256px`).
  - Tablet/Mobile (`<= 960px`): Sticky mobile header with hamburger button opening a slide-over drawer + quick bottom bar, zero horizontal overflow.
- **Home Dashboard:**
  - Quick command bar (`#commandHome`) with sample prompt chips and validation.
  - Module cards linking to all 5 operational modules.
  - Live "At a Glance" KPIs reflecting actual selected ride fare, current basket total, active incident count, and remaining budget.

## 3. Edge Cases & Error Handling
1. Empty home command input -> Show inline validation message instead of silently submitting or throwing errors.
2. Unknown page ID -> Safely fall back to `home`.

## 4. Acceptance Criteria
- [ ] All 6 navigation items switch sections smoothly and update page title/subtitle & active states.
- [ ] Zero `alert()`/`confirm()` calls or random emoji clutter.
- [ ] Home KPIs dynamically match current state.
- [ ] Automated tests in `tests/test_feature_01_shell.py` pass.
