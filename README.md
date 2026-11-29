# RAASTA — AI-Powered Everyday Services Prototype

**Tagline:** One app. Smarter choices. Lower costs.

RAASTA is a Pakistan-focused everyday intelligence prototype unifying **Ride Comparison**, **Smart Shopping**, **Road Intelligence**, a coordinated **AI Agent**, and a dynamic **Smart Budget** planner in a responsive SaaS interface.

---

## Included Modules

1. **Home Dashboard:** Live KPI snapshot (ride fare, basket total, road alerts, remaining budget), quick AI prompt bar, and module cards.
2. **Ride Comparison:** Sample inDrive, Yango, and Bykea comparisons across Bike & Car, route-adjusted estimates, **Best Balance / Cheapest / Fastest** sorting, and budget selection.
3. **Smart Shopping:** Searchable catalog across Dairy, Bakery, Produce, Essentials, and Food; add/increment/decrement/remove basket controls; delivery estimate; store savings; and live budget-fit indicator.
4. **Road Intelligence:** Interactive Leaflet + OpenStreetMap view with severity/category filters, marker inspection, and validated community incident reporting (clearly distinguishing simulated vs unverified reports).
5. **AI Agent:** Rule-based Coordinator that detects relevant domains (Mobility, Shopping, Road, Budget), activates sub-agents, explains recommendations, and calculates estimated savings.
6. **Smart Budget:** Dynamic combined spending cap tracker with one-click lower-cost swap suggestions when over budget.
7. **Guided Demo Mode:** 6-step walkthrough (`Next`, `Previous`, `Skip tour`, `Finish`) tailored for hackathon judges.

---

## Run Locally

### Option 1: Local HTTP Server (Recommended)
From the project root (`MLH-hACKATHON`):

```powershell
py -m http.server 5500
```

Then open http://localhost:5500 in your browser.

### Option 2: Direct File Open
Open `index.html` directly in Chrome, Edge, or Firefox. *(Internet is used only for Google Fonts and OpenStreetMap tiles; all modules gracefully work offline.)*

---

## Run Automated Tests

```powershell
# Run RAASTA static/HTTP audit tests + hook unit tests
py -m unittest discover -s tests -v
py .agents/hooks/test_hooks.py -v
```

---

## Project Structure

```text
MLH-hACKATHON/
├── GEMINI.md                  # Always-on project rules & guardrails
├── index.html                 # Application entry shell
├── README.md
├── src/
│   ├── css/styles.css         # Dark navy, white & lime-green SaaS design system
│   └── js/
│       ├── data.js            # Illustrative Lahore dataset & 6-step demo tour
│       ├── logic.js           # Pure calculation, sorting, budget & agent logic
│       ├── state.js           # Central app state
│       ├── map.js             # Leaflet OpenStreetMap controller
│       ├── ui.js              # DOM rendering, modals, toasts
│       └── app.js             # Bootstrap & event wiring
├── docs/specs/                # Feature specifications (01–06)
├── tests/                     # Automated unittest suite
└── .agents/                   # Hackathon skill, steering docs & 5 lifecycle hooks
```

---

## Prototype Limitations & Transparency

- Provider fares (inDrive, Yango, Bykea), ETAs, store prices, and delivery fees are **simulated demo data**.
- Road reports combine **simulated demo incidents** and **unverified session reports**—do not rely on them for real-world navigation.
- The AI Coordinator uses deterministic rule-based orchestration over sample data; no live LLM, real booking, or real payment checkout is connected.
