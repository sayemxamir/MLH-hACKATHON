# RAASTA — AI-Powered Everyday Services Prototype

**Tagline:** One app. Smarter choices. Lower costs.

RAASTA is a Pakistan-focused everyday intelligence prototype unifying **Ride Comparison**, **Smart Shopping**, **Road Intelligence**, a coordinated **AI Agent**, and a dynamic **Smart Budget** planner in a responsive SaaS interface.

---

## Included Modules

1. **Home Dashboard:** Time-of-day greeting, "Plan a Trip" card (current location, destination, vehicle), AI recommendation card with estimated savings, live KPI snapshot, recent activity feed, and module cards.
2. **Ride Comparison:** Sample inDrive, Yango, and Bykea quotes for Bike, Economy car and Standard car. Each option shows fare, pickup ETA, ride duration, distance and price difference vs the cheapest, with **Cheapest** and **Fastest** badges, a price-gap summary, and **Best Balance / Cheapest / Fastest** sorting.
3. **Smart Shopping:** Searchable catalog across Dairy, Bakery, Produce, Essentials, and Food; add/increment/decrement/remove basket controls; delivery estimate; store savings; and live budget-fit indicator.
4. **Road Intelligence:** Leaflet + OpenStreetMap map with severity/category filters and validated community reporting. **Smart Route Check** fetches real road routes (with alternatives) from the public OSRM router, draws pickup/destination markers and routes, tests each route against reported incidents (within 350 m), and recommends the lowest-risk route with an explanation.
5. **AI Agent:** Master Orchestrator that detects intent and locations in the request, activates only the needed agents (Mobility, Road, Shopping, Budget), calls their functions, and returns one combined plan. Uses Gemini text via `server.py` when a key is configured.
6. **Smart Budget:** Dynamic combined spending cap tracker with one-click lower-cost swap suggestions when over budget.
7. **Guided Demo Mode:** 6-step docked walkthrough (`Next`, `Previous`, `Skip`, `Finish Demo`, `Restart Demo`) that loads a fixed scenario (UET Lahore → Liberty Market, Rs. 1,200 budget) and runs each step's feature live.

---

## Login, location & live AI setup

- **Login panel:** "Continue with Google" (Google Identity Services) or "Continue as guest".
  To enable Google: create an OAuth Client ID (Web application) at
  https://console.cloud.google.com/apis/credentials, add `http://localhost:5500` and your Vercel URL
  under *Authorized JavaScript origins*, then paste the Client ID into `src/js/config.js`.
  The Client ID is public; never put API keys or client secrets in front-end files.
  The ID token is decoded in the browser only to show name/photo and is not verified (no backend session).
- **Trip picker (inDrive-style):** tap the map or drag pins A/B, search an address (OpenStreetMap Nominatim,
  throttled to 1 request/second), or press "Use my location" (browser GPS, needs permission and HTTPS or localhost).
  Fares then use the real road distance from OSRM.
- **Open in provider app:** Yango opens with pickup/destination coordinates using the documented
  [Yandex route deep link](https://yandex.com/support/taxi-distr/en/api/deeplinks) (not yet verified with the
  Pakistan Yango app). inDrive and Bykea publish no deep-link format, so their button opens the official site/app
  and "Copy trip for app" copies the addresses.
- **Gemini on Vercel:** `api/agent.py` is a serverless function. Add `GEMINI_API_KEY` in
  Vercel → Settings → Environment Variables. Without it the rule-based orchestrator answers.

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
# Run JS logic unit tests (Node 18+, no packages needed)
node --test tests/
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

- Provider fares (inDrive, Yango, Bykea) are **estimates** from road distance × approximate per-km rates; ETAs, store prices and delivery fees are **simulated demo data**. inDrive, Bykea and Yango offer no public fare API, and reading a user's accounts in those apps is not possible from a web app and would break their terms, so RAASTA never does it. Daraz links open a live search page; RAASTA does not read Daraz prices.
- Road reports combine **simulated demo incidents** and **unverified session reports**—do not rely on them for real-world navigation.
- The AI Coordinator uses deterministic rule-based orchestration over sample data; no real booking or payment checkout is connected. Gemini is only used when `server.py` runs locally with a key; the static Vercel deployment always uses the rule-based engine.
- Route distance/time come from the public OSRM demo router (free-flow, no live traffic). It is rate-limited and may be unavailable; the app then shows an error and keeps the incident features working.
