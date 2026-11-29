/* RAASTA Sample Dataset — clearly labeled demo data, zero live API secrets */
window.RAASTA = window.RAASTA || {};

window.RAASTA.DATA = {
  DELIVERY_FEE: 80,

  /* Real Pakistani online stores. Each link opens that store's own live search page.
   * Verified in a headless browser (Nov 2026): all return search results for "milk".
   * Carrefour (site error) and Imtiaz (404 search page) were left out. */
  STORES: [
    { id: "daraz", name: "Daraz", search: "https://www.daraz.pk/catalog/?q={q}" },
    { id: "naheed", name: "Naheed", search: "https://www.naheed.pk/catalogsearch/result/?q={q}" },
    { id: "alfatah", name: "Al-Fatah", search: "https://alfatah.pk/search?q={q}" },
    { id: "metro", name: "Metro", search: "https://www.metro-online.pk/search/{q}" },
    { id: "grocerapp", name: "GrocerApp", search: "https://grocerapp.pk/search?q={q}" }
  ],

  /* Vehicle categories shown in the UI → provider spec key */
  VEHICLES: {
    Bike: { key: "bike", label: "Bike", speedKmh: 24 },
    Car: { key: "car", label: "Economy car", speedKmh: 20 },
    Standard: { key: "standard", label: "Standard car", speedKmh: 20 }
  },

  PAGE_TITLES: {
    home: "Home Dashboard",
    ride: "Ride Comparison",
    shop: "Smart Shopping",
    roads: "Road Intelligence",
    agent: "AI Agent",
    budget: "Smart Budget"
  },

  LOCATIONS: {
    "uet lahore": { label: "UET Lahore", lat: 31.5799, lng: 74.3567, zone: "north" },
    "liberty market, lahore": { label: "Liberty Market, Lahore", lat: 31.5112, lng: 74.3422, zone: "central" },
    "gulberg iii, lahore": { label: "Gulberg III, Lahore", lat: 31.5126, lng: 74.3518, zone: "central" },
    "johar town, lahore": { label: "Johar Town, Lahore", lat: 31.4697, lng: 74.2728, zone: "south" },
    "mall road, lahore": { label: "Mall Road, Lahore", lat: 31.5590, lng: 74.3310, zone: "central" },
    "dha phase 5, lahore": { label: "DHA Phase 5, Lahore", lat: 31.4628, lng: 74.4090, zone: "east" },
    "kalma chowk, lahore": { label: "Kalma Chowk, Lahore", lat: 31.5034, lng: 74.3318, zone: "central" },
    "canal road, lahore": { label: "Canal Road, Lahore", lat: 31.5450, lng: 74.3480, zone: "central" }
  },

  PROVIDERS: [
    {
      id: "indrive",
      name: "inDrive",
      logo: "iD",
      url: "https://indrive.com/",
      negotiable: true,
      /* Estimated rates (not official): fare = base + perKm × road km, never below min */
      bike: { base: 60, perKm: 22, min: 120, eta: 7, note: "You offer a price; drivers accept or counter" },
      car: { base: 150, perKm: 50, min: 300, eta: 9, note: "Economy AC car · negotiable" },
      standard: { base: 200, perKm: 65, min: 400, eta: 11, note: "Comfort sedan · negotiable" }
    },
    {
      id: "yango",
      name: "Yango",
      logo: "YG",
      url: "https://yango.com/",
      bike: { base: 70, perKm: 25, min: 130, eta: 4, note: "Fixed upfront price shown in app" },
      car: { base: 170, perKm: 55, min: 320, eta: 5, note: "Economy AC car · upfront price" },
      standard: { base: 220, perKm: 70, min: 450, eta: 7, note: "Comfort class · upfront price" }
    },
    {
      id: "bykea",
      name: "Bykea",
      logo: "BK",
      url: "https://bykea.com/",
      bike: { base: 50, perKm: 24, min: 110, eta: 6, note: "Fixed-tier bike fare" },
      car: null,
      standard: null
    }
  ],

  PRODUCTS: [
    { id: 1, name: "Milk 1L", cat: "Dairy", price: 290, store: "Demo Mart", alt: 305, altStore: "Metro Sample" },
    { id: 2, name: "Eggs (12 pack)", cat: "Dairy", price: 340, store: "Fresh Basket", alt: 360, altStore: "Demo Mart" },
    { id: 3, name: "Whole Wheat Bread", cat: "Bakery", price: 165, store: "Demo Mart", alt: 180, altStore: "Bakehouse" },
    { id: 4, name: "Bananas (1 kg)", cat: "Produce", price: 190, store: "Fresh Basket", alt: 210, altStore: "Green Mart" },
    { id: 5, name: "Basmati Rice (1 kg)", cat: "Essentials", price: 320, store: "Value Store", alt: 345, altStore: "Demo Mart" },
    { id: 6, name: "Cooking Oil 1L", cat: "Essentials", price: 540, store: "Value Store", alt: 565, altStore: "Metro Sample" },
    { id: 7, name: "Yogurt 500g", cat: "Dairy", price: 150, store: "Fresh Basket", alt: 165, altStore: "Demo Mart" },
    { id: 8, name: "Tomatoes (1 kg)", cat: "Produce", price: 130, store: "Demo Mart", alt: 145, altStore: "Green Mart" },
    { id: 9, name: "Chicken Burger Meal", cat: "Food", price: 480, store: "Demo Kitchen", alt: 520, altStore: "Express Grill" }
  ],

  INITIAL_INCIDENTS: [
    {
      id: "inc-1",
      loc: "Canal Road, Lahore",
      type: "Heavy traffic",
      severity: "Moderate",
      sourceType: "simulated",
      status: "Simulated demo incident",
      note: "Slow eastbound flow near Mall Road underpass.",
      time: "8 min ago",
      lat: 31.5450,
      lng: 74.3480
    },
    {
      id: "inc-2",
      loc: "Mall Road, Lahore",
      type: "Construction",
      severity: "High",
      sourceType: "simulated",
      status: "Simulated demo incident",
      note: "Lane narrowing around Charing Cross corridor.",
      time: "22 min ago",
      lat: 31.5590,
      lng: 74.3310
    },
    {
      id: "inc-3",
      loc: "Kalma Chowk, Lahore",
      type: "Accident reported",
      severity: "Moderate",
      sourceType: "simulated",
      status: "Simulated demo incident",
      note: "Two-vehicle collision, one lane closed near the flyover.",
      time: "35 min ago",
      lat: 31.5034,
      lng: 74.3318
    }
  ],

  /* Scenario applied when the Guided Demo starts, so every run looks the same */
  DEMO_SCENARIO: {
    pickup: "UET Lahore",
    destination: "Liberty Market, Lahore",
    rideType: "Bike",
    budgetLimit: 1200,
    cart: { 1: 1, 2: 1, 3: 1 },
    agentPrompt: "I am at UET Lahore going to Liberty Market. Find the cheapest ride, check road alerts, and keep groceries under Rs. 1,200."
  },

  DEMO_TOUR: [
    {
      stepLabel: "STEP 1 OF 6 · OVERVIEW",
      title: "Welcome to RAASTA",
      text: "RAASTA unifies urban rides, grocery shopping, road disruption awareness, and daily budget tracking in one workspace—so Pakistani commuters can make faster, lower-cost everyday decisions.",
      note: "All provider quotes, catalog prices, and road reports in this walkthrough use clearly labeled simulated demo data.",
      page: "home"
    },
    {
      stepLabel: "STEP 2 OF 6 · MOBILITY",
      title: "Compare Ride Options",
      text: "For UET Lahore → Liberty Market (Bike), RAASTA compares inDrive, Yango and Bykea, sorts by cheapest fare, and marks the Cheapest and Fastest options with the price gap between them.",
      note: "Provider links open official public sites for live confirmation; RAASTA does not place real ride bookings.",
      page: "ride",
      action: "ride"
    },
    {
      stepLabel: "STEP 3 OF 6 · ROADS",
      title: "Check Road Intelligence",
      text: "RAASTA asks the public OSRM router for real road routes between pickup and destination, then checks every reported incident against each route and recommends the one with the lowest risk.",
      note: "Route distance and time come from OSRM free-flow routing (no live traffic). Incidents are simulated or unverified community reports.",
      page: "roads",
      action: "roads"
    },
    {
      stepLabel: "STEP 4 OF 6 · SHOPPING",
      title: "Build a Budget-Aware Basket",
      text: "The demo basket holds milk, eggs and bread. Quantities, delivery, store-comparison savings and budget fit update instantly as you change items.",
      note: "Demo checkout displays a summary without processing real payments.",
      page: "shop",
      action: "shop"
    },
    {
      stepLabel: "STEP 5 OF 6 · AI ORCHESTRATOR",
      title: "Coordinate with RAASTA AI Agent",
      text: "One request goes to the Master Orchestrator. It detects intent, activates only the needed agents (Mobility, Road, Shopping, Budget), runs their tools and returns one combined plan.",
      note: "Rule-based orchestration over sample data. If a Gemini key is set on the local server, Gemini writes the reply text.",
      page: "agent",
      action: "agent"
    },
    {
      stepLabel: "STEP 6 OF 6 · SMART BUDGET",
      title: "Combined Budget Recommendation",
      text: "Ride, basket and delivery are combined against a Rs. 1,200 cap. If the plan goes over, RAASTA offers concrete swaps you can apply in one click.",
      note: "Finish the tour to explore freely, or restart it at any time.",
      page: "budget"
    }
  ]
};
