# Tech Stack Steering — RAASTA

- **Frontend Architecture:** Static HTML5, modern CSS3 design system (`src/css/styles.css`), and modular vanilla JavaScript (`src/js/*.js`) loaded via `defer` so it runs cleanly both over HTTP (`py -m http.server 5500`) and by opening `index.html` directly.
- **Map Engine:** Leaflet `1.9.4` + OpenStreetMap tiles (with graceful offline placeholder & retry/status indicator).
- **Typography & Icons:** `Plus Jakarta Sans` / `Inter` / `Space Grotesk` via Google Fonts (with clean system fallbacks) + crisp inline SVG icon set (no random emojis).
- **Local Dev Server:** `py -m http.server 5500`
- **Automated Test Runner:** `py -m unittest discover -s tests -v` (plus `.agents/hooks/test_hooks.py` for hook guardrails) and live browser E2E verification.
- **Environment / Secrets:** Zero API keys or backend secrets required; `.env.example` documents optional future integrations.
