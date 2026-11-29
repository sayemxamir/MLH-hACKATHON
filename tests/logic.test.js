/* Unit tests for RAASTA pure logic. Run: node --test tests/ */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

// data.js / logic.js attach to window.RAASTA; give Node a window.
globalThis.window = globalThis;
require(path.join(__dirname, "..", "src", "js", "data.js"));
require(path.join(__dirname, "..", "src", "js", "logic.js"));
const DATA = globalThis.RAASTA.DATA;
const LOGIC = globalThis.RAASTA.LOGIC;

test("ride quotes mark one cheapest and one fastest and compute the price gap", () => {
  const r = LOGIC.computeRideQuotes("UET Lahore", "Liberty Market, Lahore", "Bike", "balanced", DATA);
  assert.equal(r.ok, true);
  assert.equal(r.options.filter((o) => o.isCheapest).length, 1);
  assert.equal(r.options.filter((o) => o.isFastest).length, 1);
  const fares = r.options.map((o) => o.fare);
  assert.equal(r.cheapest.fare, Math.min(...fares));
  assert.equal(r.priceSpread, Math.max(...fares) - Math.min(...fares));
  r.options.forEach((o) => assert.equal(o.diffVsCheapest, o.fare - r.cheapest.fare));
  assert.ok(r.options.every((o) => o.durationMin > 0 && o.distanceKm > 0));
});

test("sorting by cheapest and fastest changes the order", () => {
  const cheap = LOGIC.computeRideQuotes("UET Lahore", "Liberty Market, Lahore", "Bike", "cheapest", DATA);
  const fast = LOGIC.computeRideQuotes("UET Lahore", "Liberty Market, Lahore", "Bike", "fastest", DATA);
  assert.equal(cheap.recommended.id, cheap.cheapest.id);
  assert.equal(fast.recommended.id, fast.fastest.id);
  for (let i = 1; i < cheap.options.length; i++) {
    assert.ok(cheap.options[i - 1].fare <= cheap.options[i].fare);
  }
});

test("fares depend on the route (not hard-coded)", () => {
  const near = LOGIC.computeRideQuotes("Gulberg III, Lahore", "Liberty Market, Lahore", "Bike", "cheapest", DATA);
  const far = LOGIC.computeRideQuotes("UET Lahore", "DHA Phase 5, Lahore", "Bike", "cheapest", DATA);
  assert.ok(far.cheapest.fare > near.cheapest.fare);
});

test("standard car excludes Bykea and same-location trips are rejected", () => {
  const std = LOGIC.computeRideQuotes("UET Lahore", "Liberty Market, Lahore", "Standard", "balanced", DATA);
  assert.equal(std.ok, true);
  assert.ok(std.unavailable.some((u) => u.id === "bykea"));
  const same = LOGIC.computeRideQuotes("UET Lahore", "uet lahore", "Bike", "balanced", DATA);
  assert.equal(same.ok, false);
});

test("route assessment flags incidents near a route and prefers a clear alternative", () => {
  const incidents = [{ id: "x", lat: 31.5, lng: 74.35, severity: "High", type: "Road blocked", loc: "Test Rd" }];
  const main = { coords: [{ lat: 31.49, lng: 74.35 }, { lat: 31.51, lng: 74.35 }], distanceKm: 2.2, durationMin: 6 };
  const alt = { coords: [{ lat: 31.49, lng: 74.37 }, { lat: 31.51, lng: 74.37 }], distanceKm: 2.6, durationMin: 8 };
  const a = LOGIC.assessRouteIncidents([main, alt], incidents);
  assert.equal(a.ok, true);
  assert.equal(a.primaryAffected, true);
  assert.equal(a.routes[0].hits.length, 1);
  assert.equal(a.routes[1].hits.length, 0); // ~1.9 km away
  assert.equal(a.recommendedIndex, 1);
  assert.match(a.explanation, /Alternative 1 avoids all reported incidents/);
});

test("route assessment keeps the main route when nothing is nearby, and rejects empty input", () => {
  const main = { coords: [{ lat: 31.49, lng: 74.35 }, { lat: 31.51, lng: 74.35 }], distanceKm: 2.2, durationMin: 6 };
  const a = LOGIC.assessRouteIncidents([main], [{ id: "y", lat: 31.6, lng: 74.5, severity: "Low" }]);
  assert.equal(a.recommendedIndex, 0);
  assert.equal(a.primaryAffected, false);
  assert.equal(LOGIC.assessRouteIncidents([], []).ok, false);
});

test("orchestrator uses locations named in the request", () => {
  const basket = LOGIC.calculateBasket({}, DATA.PRODUCTS, DATA.DELIVERY_FEE);
  const ctx = { pickup: "UET Lahore", destination: "Liberty Market, Lahore", budgetLimit: 1500, basket, incidents: [], data: DATA };
  const res = LOGIC.runOrchestrator("Compare the fastest ride from Johar Town to Gulberg", ctx);
  assert.equal(res.ok, true);
  assert.match(res.message, /Johar Town, Lahore → Gulberg III, Lahore/);
  assert.deepEqual(LOGIC.extractRouteFromQuery("no places here", DATA.LOCATIONS), { pickup: null, destination: null });
});

test("budget suggests switching a Standard car to Bike when over budget", () => {
  const rides = LOGIC.computeRideQuotes("UET Lahore", "DHA Phase 5, Lahore", "Standard", "cheapest", DATA);
  const bikes = LOGIC.computeRideQuotes("UET Lahore", "DHA Phase 5, Lahore", "Bike", "cheapest", DATA);
  const basket = LOGIC.calculateBasket({ 6: 2 }, DATA.PRODUCTS, DATA.DELIVERY_FEE);
  const b = LOGIC.calculateCombinedBudget(500, rides.cheapest, basket, rides.options, bikes.options);
  assert.equal(b.withinBudget, false);
  assert.ok(b.suggestions.some((s) => s.actionType === "switch_bike" && s.saving > 0));
});

test("map-pinned points work and road distance from OSRM drives the fare", () => {
  const a = { label: "Emporium Mall", lat: 31.4672, lng: 74.2659 };
  const b = { label: "Packages Mall", lat: 31.4713, lng: 74.3553 };
  const approx = LOGIC.computeRideQuotes(a, b, "Bike", "cheapest", DATA);
  const road = LOGIC.computeRideQuotes(a, b, "Bike", "cheapest", DATA, { roadKm: 14.2, roadMin: 31 });
  assert.equal(approx.ok, true);
  assert.equal(approx.route.distanceSource, "approx");
  assert.equal(road.route.distanceSource, "road");
  assert.equal(road.route.distanceKm, 14.2);
  assert.equal(road.route.durationMin, 31);
  // inDrive bike: max(120, 60 + 22 × 14.2) = 372.4 → rounded to 370
  assert.equal(road.options.find((o) => o.id === "indrive").fare, 370);
});

test("pinned points that are the same place are rejected; invalid coordinates are rejected", () => {
  const p = { label: "Here", lat: 31.5, lng: 74.3 };
  assert.equal(LOGIC.computeRideQuotes(p, { label: "There", lat: 31.5001, lng: 74.3001 }, "Bike", "balanced", DATA).ok, false);
  assert.equal(LOGIC.computeRideQuotes({ lat: "x", lng: 1 }, p, "Bike", "balanced", DATA).ok, false);
});

test("inDrive gets an offer range; Yango gets a prefilled route link; others open the provider site", () => {
  const r = LOGIC.computeRideQuotes("UET Lahore", "Liberty Market, Lahore", "Bike", "balanced", DATA);
  const indrive = r.options.find((o) => o.id === "indrive");
  const yango = r.options.find((o) => o.id === "yango");
  const bykea = r.options.find((o) => o.id === "bykea");
  assert.ok(indrive.offer.low < indrive.offer.high && indrive.offer.high === indrive.fare);
  assert.equal(yango.offer, null);
  assert.equal(yango.bookingUrl.prefilled, true);
  assert.match(yango.bookingUrl.url, /start-lat=31\.5799&start-lon=74\.3567&end-lat=31\.5112&end-lon=74\.3422/);
  assert.deepEqual(bykea.bookingUrl, { url: "https://bykea.com/", prefilled: false });
});

test("Daraz search link strips pack sizes and encodes the query", () => {
  assert.equal(LOGIC.darazSearchUrl("Eggs (12 pack)"), "https://www.daraz.pk/catalog/?q=Eggs");
  assert.equal(LOGIC.darazSearchUrl("Milk & Bread"), "https://www.daraz.pk/catalog/?q=Milk%20%26%20Bread");
});

test("every product gets a live search link for all 5 stores", () => {
  const links = LOGIC.storeSearchLinks("Basmati Rice (1 kg)", DATA.STORES);
  assert.deepEqual(links.map((l) => l.name), ["Daraz", "Naheed", "Al-Fatah", "Metro", "GrocerApp"]);
  assert.equal(links.find((l) => l.id === "metro").url, "https://www.metro-online.pk/search/Basmati%20Rice");
  assert.equal(links.find((l) => l.id === "alfatah").url, "https://alfatah.pk/search?q=Basmati%20Rice");
  assert.ok(links.every((l) => l.url.startsWith("https://") && !l.url.includes("{q}")));
  assert.deepEqual(LOGIC.storeSearchLinks("Milk", []), []);
});

test("Google credential payload decodes (including non-ASCII names)", () => {
  require(path.join(__dirname, "..", "src", "js", "auth.js"));
  const AUTH = globalThis.RAASTA.AUTH;
  const payload = { name: "Sayem Ámir", given_name: "Sayem", email: "s@example.com" };
  const b64url = Buffer.from(JSON.stringify(payload)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  assert.deepEqual(AUTH.decodeJwtPayload(`h.${b64url}.sig`), payload);
  assert.throws(() => AUTH.decodeJwtPayload("not-a-jwt"));
});

test("dashboard insight savings = ride price gap + basket savings", () => {
  const r = LOGIC.computeRideQuotes("UET Lahore", "Liberty Market, Lahore", "Bike", "balanced", DATA);
  const basket = LOGIC.calculateBasket({ 1: 1, 2: 1 }, DATA.PRODUCTS, DATA.DELIVERY_FEE);
  const insight = LOGIC.buildDashboardInsight(r, basket, null, null);
  assert.equal(insight.savings, r.priceSpread + basket.potentialSavings);
  assert.match(insight.title, new RegExp(r.cheapest.name));
});
