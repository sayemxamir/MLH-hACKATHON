# RAASTA

**One app. Smarter choices. Lower costs.**

RAASTA helps people in Lahore make everyday money decisions in one place:

- Which ride app is cheapest for my trip right now?
- Is there a blocked road or accident on my way?
- Where can I buy my groceries for less?
- Will all of this fit in my budget today?

Behind the scenes, a team of small AI "agents" works together to answer these questions, and Google Gemini explains the plan in plain language.

Live demo: https://raasta-web-smoky.vercel.app

---

## Table of contents

1. [What RAASTA does (feature tour)](#1-what-raasta-does-feature-tour)
2. [How the AI agents work](#2-how-the-ai-agents-work)
3. [What is real and what is an estimate](#3-what-is-real-and-what-is-an-estimate)
4. [Run it on your computer (step by step)](#4-run-it-on-your-computer-step-by-step)
5. [Turn on Gemini AI](#5-turn-on-gemini-ai)
6. [Turn on Google login](#6-turn-on-google-login)
7. [Deploy to Vercel](#7-deploy-to-vercel)
8. [Run the tests](#8-run-the-tests)
9. [Project folders explained](#9-project-folders-explained)
10. [2-minute demo script for judges](#10-2-minute-demo-script-for-judges)
11. [Known limits](#11-known-limits)
12. [Words used in this README](#12-words-used-in-this-readme)

---

## 1. What RAASTA does (feature tour)

### Login screen
- **Continue with Google** shows your name and photo in the app (needs a one-time setup, see [section 6](#6-turn-on-google-login)).
- **Continue as guest** lets anyone try the app with no account. Good for demos.

### Home dashboard
- A greeting that changes with the time of day (and uses your first name after Google login).
- **Plan a Trip** card: type where you are and where you want to go, or press **Use GPS**.
- **AI recommendation** card: tells you the best ride and how much you save.
- **Live snapshot**: your ride cost, basket total, road alerts and money left, all in one row.
- **Recent activity**: a list of what you did in this session.

### Ride Comparison (the main feature)
Pick your trip the same way you would in inDrive:

1. **Tap the map** to drop pin **A** (pickup). The app then switches to pin **B** (destination). Tap again.
2. Or **drag a pin** to move it, **search an address** ("Emporium Mall"), or press **Use my location** (GPS).

RAASTA then:

- Gets the **real road distance and time** for your trip (from OSRM, a free routing service built on OpenStreetMap).
- Works out an **estimated fare** for **inDrive, Yango and Bykea** for Bike, Economy car or Standard car.
- Marks the **CHEAPEST** and the **FASTEST** option, and shows how much more each other option costs.
- For **inDrive** (where you offer your own price), it suggests an **offer range**, for example "offer Rs. 260–300". Start low, and only accept a driver's counter-offer at or below the top number.
- **Open inDrive / Yango / Bykea** buttons open the real app or website, so you can see the live price before you accept. Yango opens with your pickup and destination already filled in.
- **Copy trip for app** copies your pickup and destination so you can paste them into inDrive or Bykea.

### Road Intelligence
- A live map with reported problems: heavy traffic, road blocked, construction, accidents, waterlogging and others.
- **Smart Route Check** asks OSRM for the real routes between two places (including alternatives), then checks every reported problem within 350 m of each route. It recommends the safest route and explains why.
- Anyone can **report a problem**. New reports change the route advice straight away.
- Every report is labelled as **Simulated demo**, **Community report (unverified)** or **Verified**, so nobody mistakes a test report for real traffic news.

### Smart Shopping
- Search and filter groceries (Dairy, Bakery, Produce, Essentials, Food).
- Add items, change quantity with **+ / −**, or remove them.
- See subtotal, delivery fee, total and how much you save compared with another store.
- A bar shows whether your basket plus your ride still fits your budget.
- Every product has **Live price** links to 5 real Pakistani stores: **Daraz, Naheed, Al-Fatah, Metro and GrocerApp**. Each link opens that store's search page for the product.

### AI Agent (Master Orchestrator)
Type one normal sentence, for example:

> "Find me the cheapest ride from Johar Town to Gulberg, check road blockages, and keep groceries under Rs. 1,000."

The agent understands the places, the budget and what you care about (cheapest or fastest), runs the right helper agents, and answers with one combined plan: ride, groceries, delivery, total and savings. See [section 2](#2-how-the-ai-agents-work).

### Smart Budget
- Enter your daily budget.
- See ride + groceries + delivery added up, what is left, and how far over you are.
- If you are over budget, RAASTA suggests fixes you can apply with one click: switch car to bike, pick the cheapest ride, or remove the most expensive item.

### Guided Demo (for judges)
Press **Guided Demo** at the top. A 6-step tour loads a fixed example (UET Lahore → Liberty Market, Rs. 1,200 budget) and runs each feature live: ride comparison, road route check, shopping basket, AI agent and budget. Buttons: **Next**, **Previous**, **Skip**, **Finish Demo**, **Restart Demo**.

---

## 2. How the AI agents work

```
                You type one request
                         │
                         ▼
              ┌──────────────────────┐
              │  Master Orchestrator │  finds places, budget, "cheapest/fastest",
              │   (in your browser)  │  and decides which agents are needed
              └──────────┬───────────┘
        ┌────────────┬───┴────────┬─────────────┐
        ▼            ▼            ▼             ▼
  Mobility Agent  Road Agent  Shopping Agent  Budget Agent
  compares fares  checks      builds a basket adds everything up,
  and pickup time incidents   under budget    suggests savings
        └────────────┴─────┬──────┴─────────────┘
                           ▼
                One plan with real numbers
                           │
                           ▼
              ┌──────────────────────┐
              │   Google Gemini      │  explains the plan in friendly words,
              │  (on the server)     │  told to use ONLY the plan's numbers
              └──────────────────────┘
```

- The **agents** do the maths, so the numbers are always the app's own numbers.
- **Gemini** only explains the plan. It is told not to invent fares or traffic.
- If Gemini is not set up or is slow, you still get the plan: the reply badge says **RAASTA agents** instead of **✨ Gemini AI**.
- The Gemini key stays on the server. The browser never sees it.

---

## 3. What is real and what is an estimate

| Part | Real or estimate? |
|---|---|
| Your GPS location | Real (your browser asks permission first) |
| Map, address search | Real (OpenStreetMap and Nominatim) |
| Road distance, travel time, routes | Real roads from OSRM. Time assumes normal traffic, not live traffic |
| Ride fares (inDrive, Yango, Bykea) | **Estimate**: real road distance × approximate per-km rates |
| Store links | Real: they open each store's live search page |
| Grocery prices inside RAASTA | **Sample prices** for the demo |
| Road incidents | Simulated examples + reports from users (unverified) |
| AI text | Real Gemini, when the key is set |

**Why not real fares?** inDrive, Bykea and Yango do not offer a public way for other apps to read their prices, and a website cannot read data from other apps on your phone. Logging into someone's ride account to copy prices would break those companies' rules and could get the account banned. RAASTA never does this. Instead it gives a good estimate and a one-tap button to check the real price in the official app.

RAASTA **never books a ride, places an order or takes a payment**.

---

## 4. Run it on your computer (step by step)

You need **Python 3** (free from https://www.python.org). Nothing else has to be installed.

1. Download the project:
   ```powershell
   git clone https://github.com/sayemxamir/MLH-hACKATHON.git
   cd MLH-hACKATHON
   ```
2. Start the server:
   ```powershell
   py server.py
   ```
   (On Mac/Linux use `python3 server.py`.)
3. Open **http://localhost:5500** in Chrome or Edge.
4. Click **Continue as guest**. That's it.

Port 5500 already busy? Pick another one:
```powershell
$env:PORT="5512"; py server.py
```

---

## 5. Turn on Gemini AI

1. Get a free key at https://aistudio.google.com/apikey. New keys start with `AQ.`, which is normal.
2. In the project folder, copy `.env.example` to a new file named `.env`.
3. Put your key in it:
   ```
   GEMINI_API_KEY=your_key_here
   ```
4. Restart `py server.py`. The window should say `.env loaded`.
5. Ask the AI Agent something. The reply badge should say **✨ Gemini AI**.

`.env` is listed in `.gitignore`, so it is never uploaded to GitHub. Never paste your key into code files.

Optional: choose models with `GEMINI_MODEL=gemini-3.1-flash-lite,gemini-flash-lite-latest` (tried in that order). Google retired `gemini-2.0-flash`, so do not use it.

---

## 6. Turn on Google login

Google needs to know which website is allowed to use "Continue with Google". This takes about 5 minutes:

1. Open https://console.cloud.google.com/apis/credentials and sign in.
2. If asked, create a project (any name, e.g. "RAASTA").
3. Click **Configure consent screen** → choose **External** → fill in app name and your email → save.
4. Go back to **Credentials** → **Create credentials** → **OAuth client ID**.
5. Application type: **Web application**.
6. Under **Authorized JavaScript origins**, add:
   - `http://localhost:5500`
   - `https://raasta-web-smoky.vercel.app` (your Vercel address)
7. Click **Create** and copy the **Client ID** (it ends with `.apps.googleusercontent.com`).
8. Open `src/js/config.js` and paste it:
   ```js
   GOOGLE_CLIENT_ID: "1234567890-abc.apps.googleusercontent.com"
   ```
9. Save, commit and push. The real Google button appears on the login screen.

The Client ID is public by design, so it is safe in code. Never put a **client secret** or **API key** in `config.js`.

Note: without a backend login system, RAASTA only uses the Google login to show your name and photo. It is not used to protect private data.

---

## 7. Deploy to Vercel

1. Push the code to GitHub.
2. In https://vercel.com → **Add New Project** → import `sayemxamir/MLH-hACKATHON`. No build settings are needed.
3. **Settings → Environment Variables** → add `GEMINI_API_KEY` with your key → **Redeploy**.
4. Every new push to `main` updates the site automatically.

The file `api/agent.py` becomes the `/api/agent` endpoint on Vercel automatically.

---

## 8. Run the tests

```powershell
# Python tests: page structure, files, no secrets, Gemini endpoint (15 tests)
py -m unittest discover -s tests -v

# JavaScript logic tests: fares, cheapest/fastest, routes, budget, store links (needs Node.js 18+)
node --test tests/
```

---

## 9. Project folders explained

```
MLH-hACKATHON/
├── index.html          The page itself (all screens live here)
├── server.py           Local web server + Gemini helper (run: py server.py)
├── api/agent.py        Gemini endpoint used by Vercel and by server.py
├── .env.example        Template for your secret key (copy to .env)
├── src/
│   ├── css/styles.css  Colours, layout, mobile design
│   └── js/
│       ├── config.js   Public settings (Google Client ID)
│       ├── auth.js     Login screen (Google + guest)
│       ├── data.js     Providers, rates, stores, products, demo script
│       ├── logic.js    The agents' maths: fares, routes, budget, orchestrator
│       ├── picker.js   Map pins, GPS and address search
│       ├── map.js      Road map, routes and incident markers
│       ├── state.js    What the app remembers while you use it
│       ├── ui.js       Draws cards, lists and messages on screen
│       └── app.js      Connects buttons to the logic
└── tests/              Automated tests (Python + JavaScript)
```

---

## 10. 2-minute demo script for judges

1. **Login** → "Continue as guest" (or Google).
2. **Guided Demo** → press Next through the steps:
   - Ride: "inDrive is cheapest, Yango is fastest, here is the price gap and a suggested inDrive offer."
   - Roads: "We pulled real road routes and checked them against reported incidents."
   - Shopping: "Basket total, delivery and savings update live. Each item links to 5 real stores."
   - AI Agent: "One sentence → four agents → one plan, explained by Gemini."
   - Budget: "Everything combined against Rs. 1,200, with one-click savings."
3. **Live wow moment**: open Ride Comparison, press **Use my location**, tap a destination on the map, and show the fares update with real road distance.
4. **Honesty slide**: "Fares are estimates because ride apps have no public price API. We never fake bookings. One tap opens the real app to confirm."

---

## 11. Known limits

- Ride fares are estimates, not live prices.
- OSRM is a free public service. It has no live traffic and can sometimes be slow or busy. If it fails, RAASTA shows a clear message and keeps the other features working.
- Address search (Nominatim) allows about one search per second.
- The Yango route link follows Yandex's documented format; check that it opens the Yango app on your phone before the demo.
- Google login only works after the Client ID setup in [section 6](#6-turn-on-google-login).
- GPS works on `https://` sites and on `localhost` only (browser rule).

---

## 12. Words used in this README

| Word | Meaning |
|---|---|
| **Agent** | A small program with one job (e.g. compare fares) |
| **Orchestrator** | The "manager" that decides which agents to run |
| **API key** | A secret password that lets the app use a service like Gemini |
| **OSRM** | Free route planner built on OpenStreetMap road data |
| **Nominatim** | Free address search for OpenStreetMap |
| **Deep link** | A link that opens a specific screen inside a phone app |
| **Vercel** | A website host that updates your site when you push to GitHub |
| **`.env` file** | A private file for secrets that is never uploaded |
