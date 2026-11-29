/* RAASTA Sample Dataset — clearly labeled demo data, zero live API secrets */
window.RAASTA = window.RAASTA || {};

window.RAASTA.DATA = {
  DELIVERY_FEE: 80,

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
      bike: { baseFare: 220, eta: 7, note: "Negotiable peer-offer estimate" },
      car: { baseFare: 480, eta: 9, note: "Standard AC sedan estimate" }
    },
    {
      id: "yango",
      name: "Yango",
      logo: "YG",
      url: "https://yango.com/",
      bike: { baseFare: 270, eta: 4, note: "Fastest dispatch in demo area" },
      car: { baseFare: 560, eta: 5, note: "Priority AC car dispatch" }
    },
    {
      id: "bykea",
      name: "Bykea",
      logo: "BK",
      url: "https://bykea.com/",
      bike: { baseFare: 240, eta: 6, note: "Fixed-tier bike estimate" },
      car: null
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
    }
  ],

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
      text: "Compare sample inDrive, Yango, and Bykea fares side by side. Filter by Cheapest, Fastest, or Best balance, switch between Bike and Car, and select a ride to sync directly with your budget.",
      note: "Provider links open official public sites for live confirmation; RAASTA does not place real ride bookings.",
      page: "ride"
    },
    {
      stepLabel: "STEP 3 OF 6 · SHOPPING",
      title: "Build a Budget-Aware Basket",
      text: "Search items across Dairy, Bakery, Produce, Essentials, and Food. Adjust quantities, track store comparison savings, and watch delivery and budget fit update in real time.",
      note: "Demo checkout displays a summary without processing real payments.",
      page: "shop"
    },
    {
      stepLabel: "STEP 4 OF 6 · ROADS",
      title: "Check Road Intelligence",
      text: "Inspect sample corridor markers on OpenStreetMap, filter by incident category, click any pin for details, or submit an unverified community report.",
      note: "Simulated demo incidents and unverified user reports are clearly distinguished from verified live road feeds.",
      page: "roads"
    },
    {
      stepLabel: "STEP 5 OF 6 · AI ORCHESTRATOR",
      title: "Coordinate with RAASTA AI Agent",
      text: "Send one everyday request. The RAASTA Coordinator identifies which modules are needed—Mobility, Shopping, Road, and Budget—and explains its recommendation and estimated savings.",
      note: "Powered by transparent rule-based orchestration over sample data—ready to plug into a live backend LLM later.",
      page: "agent"
    },
    {
      stepLabel: "STEP 6 OF 6 · SMART BUDGET",
      title: "Combined Budget Recommendation",
      text: "Review your selected ride, shopping basket, and delivery estimate against your daily spending cap. If you go over budget, RAASTA suggests concrete lower-cost swaps you can apply in one click.",
      note: "Finish the tour to explore freely, or test a custom prompt in the AI Agent.",
      page: "budget"
    }
  ]
};
