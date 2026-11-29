/* Central reactive state container for RAASTA */
window.RAASTA = window.RAASTA || {};

window.RAASTA.createInitialState = function () {
  const data = window.RAASTA.DATA;
  return {
    activePage: "home",
    pickup: "UET Lahore",
    destination: "Liberty Market, Lahore",
    rideType: "Bike",
    ridePriority: "balanced",
    lastRideEval: null,
    selectedRideId: "indrive",
    cart: {},
    incidents: data.INITIAL_INCIDENTS.map((item) => ({ ...item })),
    selectedIncidentId: data.INITIAL_INCIDENTS[0].id,
    roadFilter: "All",
    budgetLimit: 1500,
    demoIndex: 0,
    messages: [
      {
        who: "bot",
        text: "Welcome to the RAASTA Coordinator. Ask for a ride, groceries, road check, or full day budget (e.g., \"Find a ride from UET to Liberty and groceries under Rs. 1,200\")."
      }
    ],
    lastAgentResult: null,
    // Road route check: { status: "idle" | "loading" | "ok" | "error", from, to, routes, assessment, error }
    routeCheck: { status: "idle" },
    // Points chosen on the map / GPS / address search: { label, lat, lng } or null (use typed text)
    pickupPoint: null,
    destPoint: null,
    // Cached OSRM road distance for the current trip: { key, distanceKm, durationMin }
    roadRoute: null,
    user: null,
    // Recent activity feed shown on the Home dashboard (newest first)
    activity: []
  };
};
