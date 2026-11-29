# Repository Structure Steering — RAASTA

```text
MLH-hACKATHON/
├── GEMINI.md                  # Always-on project rules & guardrails
├── .gitignore
├── .geminiignore
├── README.md                  # Updated RAASTA documentation & run instructions
├── index.html                 # Application entry shell
├── src/
│   ├── css/
│   │   └── styles.css         # SaaS design system (dark navy, white, subtle lime-green)
│   └── js/
│       ├── data.js            # Sample providers, catalog, routes, Lahore landmarks, demo tour
│       ├── logic.js           # Pure testable functions (rides, cart, budget, AI agent, incidents)
│       ├── state.js           # Reactive central app state & helpers
│       ├── map.js             # Leaflet OpenStreetMap integration & marker selection
│       ├── ui.js              # DOM rendering, toast notifications, modals, guided demo
│       └── app.js             # Bootstrap, navigation, event wiring
├── docs/
│   └── specs/                 # One spec per feature
└── tests/                     # Automated Python unittest suite + hook tests
```
