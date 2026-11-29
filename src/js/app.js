/* RAASTA Application Bootstrap & Event Wiring */
(function (root) {
  const DATA = root.RAASTA.DATA;
  const LOGIC = root.RAASTA.LOGIC;
  const UI = root.RAASTA.UI;
  const MAP = root.RAASTA.MAP;
  const PICKER = root.RAASTA.PICKER;
  const AUTH = root.RAASTA.AUTH;

  const state = root.RAASTA.createInitialState();

  /* ---------- Trip points: map/GPS pins win over typed text ---------- */

  function tripFrom() {
    return state.pickupPoint || state.pickup;
  }
  function tripTo() {
    return state.destPoint || state.destination;
  }
  // Known (non-guessed) location for a trip input, or null
  function pinFor(input) {
    const loc = LOGIC.resolveLocation(input, DATA.LOCATIONS);
    return loc && loc.zone !== "custom" ? loc : null;
  }
  function tripKey() {
    const a = pinFor(tripFrom());
    const b = pinFor(tripTo());
    if (!a || !b) return "";
    return `${a.lat.toFixed(5)},${a.lng.toFixed(5)}|${b.lat.toFixed(5)},${b.lng.toFixed(5)}`;
  }
  function roadOpts() {
    const k = tripKey();
    return state.roadRoute && k && state.roadRoute.key === k
      ? { roadKm: state.roadRoute.distanceKm, roadMin: state.roadRoute.durationMin }
      : undefined;
  }

  // Typed text replaces a pinned point unless it is the same label.
  function setTripText(pickupText, destText) {
    const p = String(pickupText || "").trim();
    const d = String(destText || "").trim();
    if (!state.pickupPoint || state.pickupPoint.label !== p) state.pickupPoint = null;
    if (!state.destPoint || state.destPoint.label !== d) state.destPoint = null;
    state.pickup = p;
    state.destination = d;
  }

  let roadReqId = 0;
  async function updateRoadDistance() {
    const key = tripKey();
    if (!key || (state.roadRoute && state.roadRoute.key === key)) return;
    const a = pinFor(tripFrom());
    const b = pinFor(tripTo());
    if (a.label === b.label) return;
    const id = ++roadReqId;
    try {
      const routes = await MAP.fetchRoutes(a, b);
      if (id !== roadReqId) return;
      state.roadRoute = { key, distanceKm: routes[0].distanceKm, durationMin: routes[0].durationMin };
      refreshAll();
    } catch (_e) {
      /* OSRM unavailable: fares stay on the approximate distance (labelled in the UI) */
    }
  }

  /* ---------- Map picker ---------- */

  let pickerKey = "";
  function syncPicker() {
    if (state.activePage !== "ride") return;
    if (!PICKER.init(onMapPick)) return;
    const a = pinFor(tripFrom());
    const b = pinFor(tripTo());
    const key = `${tripKey()}|${a ? a.label : ""}|${b ? b.label : ""}`;
    if (key !== pickerKey) {
      pickerKey = key;
      PICKER.setPoints(a, b);
    }
    UI.renderPicker(PICKER.getMode(), a, b, state.pickerBusy);
  }

  function applyPoint(kind, point) {
    if (kind === "pickup") {
      state.pickupPoint = point;
      state.pickup = point.label;
      PICKER.setMode("destination");
    } else {
      state.destPoint = point;
      state.destination = point.label;
    }
    syncTripInputs();
    refreshAll();
    updateRoadDistance();
  }

  async function setPoint(kind, latlng, knownLabel) {
    const point = { lat: latlng.lat, lng: latlng.lng, label: knownLabel || "Finding address…" };
    applyPoint(kind, point);
    if (!knownLabel) {
      const name = await PICKER.reverse(latlng.lat, latlng.lng);
      const current = kind === "pickup" ? state.pickupPoint : state.destPoint;
      if (current === point) {
        applyPoint(kind, { ...point, label: name });
        logActivity(`${kind === "pickup" ? "Pickup" : "Destination"} set on map: ${name}`);
      }
    } else {
      logActivity(`${kind === "pickup" ? "Pickup" : "Destination"} set: ${knownLabel}`);
    }
  }

  function onMapPick(kind, latlng) {
    UI.setInlineError("pickerError", "");
    setPoint(kind, latlng);
  }

  async function useGps(errorTargetId) {
    UI.setInlineError(errorTargetId, "");
    state.pickerBusy = "Getting your location…";
    refreshAll();
    try {
      const pos = await PICKER.locate();
      state.pickerBusy = "";
      PICKER.setMode("pickup");
      await setPoint("pickup", pos);
      UI.showToast(`Pickup set to your location (±${Math.round(pos.accuracy)} m).`);
    } catch (err) {
      state.pickerBusy = "";
      UI.setInlineError(errorTargetId, err.message);
      refreshAll();
    }
  }

  /* ---------- Login ---------- */

  let googleInitStarted = false;
  function showLogin() {
    UI.el("loginScreen").classList.remove("hidden");
    if (googleInitStarted) return;
    googleInitStarted = true;
    AUTH.initGoogle(enterApp, (msg) => {
      const s = UI.el("loginStatus");
      s.textContent = msg;
      s.classList.remove("hidden");
    });
  }

  function enterApp(user) {
    state.user = user;
    UI.el("loginScreen").classList.add("hidden");
    UI.renderUser(user);
    logActivity(user.provider === "google" ? `Signed in as ${user.name}` : "Continued as guest");
    refreshAll();
  }

  function getSelectedRide() {
    if (!state.lastRideEval || !state.lastRideEval.ok) return null;
    return (
      state.lastRideEval.options.find((o) => o.id === state.selectedRideId) ||
      state.lastRideEval.recommended ||
      null
    );
  }

  function logActivity(text) {
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    state.activity.unshift({ time, text });
    if (state.activity.length > 20) state.activity.length = 20;
  }

  // Push shared trip state into every trip input (called only after explicit changes,
  // so text a user is still typing is never overwritten by a background refresh).
  function syncTripInputs() {
    ["pickup", "homePickup", "routePickup"].forEach((id) => (UI.el(id).value = state.pickup));
    ["destination", "homeDestination", "routeDestination"].forEach((id) => (UI.el(id).value = state.destination));
    ["rideType", "homeRideType"].forEach((id) => (UI.el(id).value = state.rideType));
    UI.el("ridePriority").value = state.ridePriority;
    UI.el("budgetLimit").value = state.budgetLimit;
  }

  let routeDrawKey = "";
  let routeRequestId = 0;

  async function runRouteCheck(pickupText, destText) {
    const pickupClean = String(pickupText || "").trim();
    const destClean = String(destText || "").trim();
    if (!pickupClean || !destClean) {
      state.routeCheck = { status: "error", error: "Enter both a pickup and a destination." };
      refreshAll();
      return;
    }
    setTripText(pickupClean, destClean);
    const from = LOGIC.resolveLocation(tripFrom(), DATA.LOCATIONS);
    const to = LOGIC.resolveLocation(tripTo(), DATA.LOCATIONS);
    if (from.zone === "custom" || to.zone === "custom") {
      state.routeCheck = {
        status: "error",
        error: "Routing needs an exact place. Pick one from the suggestion list, or set the points on the map in Ride Comparison."
      };
      refreshAll();
      return;
    }
    if (from.label === to.label) {
      state.routeCheck = { status: "error", error: "Pickup and destination cannot be the same location." };
      refreshAll();
      return;
    }

    state.pickup = from.label;
    state.destination = to.label;
    syncTripInputs();

    const requestId = ++routeRequestId;
    state.routeCheck = { status: "loading" };
    refreshAll();

    try {
      const routes = await MAP.fetchRoutes(from, to);
      if (requestId !== routeRequestId) return; // a newer check started
      state.routeCheck = { status: "ok", from, to, routes, version: requestId };
      state.roadRoute = { key: tripKey(), distanceKm: routes[0].distanceKm, durationMin: routes[0].durationMin };
      const assessment = LOGIC.assessRouteIncidents(routes, state.incidents);
      logActivity(`Route checked: ${from.label} → ${to.label} (${assessment.primaryAffected ? "incident on main route" : "main route clear"})`);
    } catch (err) {
      if (requestId !== routeRequestId) return;
      state.routeCheck = {
        status: "error",
        error: `Could not reach the OSRM routing service (${err.message || "network error"}). Incident markers and reports still work.`
      };
    }
    refreshAll();
  }

  function currentRouteAssessment() {
    if (state.routeCheck.status !== "ok") return null;
    return LOGIC.assessRouteIncidents(state.routeCheck.routes, state.incidents);
  }

  function getFilteredIncidents() {
    if (state.roadFilter === "All") return state.incidents;
    return state.incidents.filter((i) => i.type === state.roadFilter);
  }

  function refreshAll() {
    state.lastRideEval = LOGIC.computeRideQuotes(
      tripFrom(),
      tripTo(),
      state.rideType,
      state.ridePriority,
      DATA,
      roadOpts()
    );
    if (state.lastRideEval.ok) {
      const exists = state.lastRideEval.options.some((o) => o.id === state.selectedRideId);
      if (!exists && state.lastRideEval.recommended) {
        state.selectedRideId = state.lastRideEval.recommended.id;
      }
    }

    const selectedRide = getSelectedRide();
    const basket = LOGIC.calculateBasket(state.cart, DATA.PRODUCTS, DATA.DELIVERY_FEE);
    const bikeEval = LOGIC.computeRideQuotes(
      tripFrom(),
      tripTo(),
      "Bike",
      state.ridePriority,
      DATA,
      roadOpts()
    );
    const budgetEval = LOGIC.calculateCombinedBudget(
      state.budgetLimit,
      selectedRide,
      basket,
      state.lastRideEval.ok ? state.lastRideEval.options : [],
      bikeEval.ok ? bikeEval.options : []
    );

    UI.renderNavigation(state.activePage);
    UI.renderHomeKPIs(state, selectedRide, basket, budgetEval);
    UI.renderRides(state, state.lastRideEval, {
      onSelectRide(rideId) {
        state.selectedRideId = rideId;
        const opt = state.lastRideEval.options.find((o) => o.id === rideId);
        if (opt) logActivity(`Selected ${opt.name} ${opt.vehicleLabel} at Rs. ${opt.fare}`);
        refreshAll();
        UI.showToast("Ride option updated in Smart Budget.");
      },
      onOpenProvider(providerId) {
        const p = DATA.PROVIDERS.find((x) => x.id === providerId);
        if (p) logActivity(`Opened ${p.name} to check the live price`);
      },
      onCopyTrip(rideEval) {
        const text =
          `Pickup: ${rideEval.route.pickup}\n` +
          `Destination: ${rideEval.route.destination}\n` +
          `RAASTA estimate: Rs. ${rideEval.cheapest.fare} (${rideEval.cheapest.name})`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(
            () => UI.showToast("Trip copied. Paste it in the ride app."),
            () => UI.showToast("Could not copy. Select the addresses manually.")
          );
        } else {
          UI.showToast("Copy is not supported in this browser.");
        }
      }
    });
    syncPicker();

    const filteredProducts = LOGIC.filterProducts(
      DATA.PRODUCTS,
      UI.el("productSearch").value,
      UI.el("category").value
    );
    UI.renderProducts(filteredProducts, (productId) => {
      state.cart[productId] = (state.cart[productId] || 0) + 1;
      const product = DATA.PRODUCTS.find((p) => p.id === productId);
      if (product) logActivity(`Added ${product.name} (Rs. ${product.price}) to basket`);
      refreshAll();
      UI.showToast("Added item to basket.");
    });

    UI.renderCart(basket, budgetEval, {
      onChangeQty(productId, delta) {
        const next = (state.cart[productId] || 0) + delta;
        if (next <= 0) delete state.cart[productId];
        else state.cart[productId] = next;
        refreshAll();
      },
      onRemoveItem(productId) {
        delete state.cart[productId];
        refreshAll();
      }
    });

    const filteredIncidents = getFilteredIncidents();
    UI.renderIncidents(state, filteredIncidents, (incId) => {
      state.selectedIncidentId = incId;
      refreshAll();
      const target = state.incidents.find((i) => i.id === incId);
      if (target) MAP.focusIncident(target);
    });

    if (state.activePage === "roads") {
      MAP.initOrUpdateMap(filteredIncidents, (incId) => {
        state.selectedIncidentId = incId;
        refreshAll();
      });
    }

    // Re-assess on every refresh so new incident reports immediately affect the route advice.
    if (state.routeCheck.status === "ok") {
      state.routeCheck.assessment = LOGIC.assessRouteIncidents(state.routeCheck.routes, state.incidents);
      const key = `${state.routeCheck.version}-${state.routeCheck.assessment.recommendedIndex}`;
      if (state.activePage === "roads" && MAP.isReady() && key !== routeDrawKey) {
        MAP.showTrip(state.routeCheck.from, state.routeCheck.to, state.routeCheck.routes, state.routeCheck.assessment.recommendedIndex);
        routeDrawKey = key;
      }
    }
    UI.renderRouteCheck(state.routeCheck);

    const insight = LOGIC.buildDashboardInsight(
      state.lastRideEval,
      basket,
      budgetEval,
      // Only mention road advice if it was computed for the trip currently shown.
      state.routeCheck.status === "ok" &&
        state.lastRideEval.ok &&
        state.routeCheck.from.label === state.lastRideEval.route.pickup &&
        state.routeCheck.to.label === state.lastRideEval.route.destination
        ? state.routeCheck.assessment
        : null
    );
    UI.renderHomeExtras(state, insight);

    UI.renderAgent(state);
    UI.renderBudget(budgetEval, selectedRide, basket, {
      onApplySuggestion(sug) {
        if (sug.actionType === "switch_bike") {
          state.rideType = "Bike";
          UI.el("rideType").value = "Bike";
          UI.showToast("Switched ride type to Bike.");
        } else if (sug.actionType === "pick_cheapest_ride") {
          state.ridePriority = "cheapest";
          UI.el("ridePriority").value = "cheapest";
          const evalRes = LOGIC.computeRideQuotes(tripFrom(), tripTo(), state.rideType, "cheapest", DATA, roadOpts());
          if (evalRes.ok && evalRes.recommended) state.selectedRideId = evalRes.recommended.id;
          UI.showToast("Selected cheapest ride option.");
        } else if (sug.actionType === "trim_product" && sug.productId) {
          const next = (state.cart[sug.productId] || 0) - 1;
          if (next <= 0) delete state.cart[sug.productId];
          else state.cart[sug.productId] = next;
          UI.showToast("Removed 1 item to lower total cost.");
        }
        refreshAll();
      }
    });
  }

  function navigateTo(pageId) {
    state.activePage = DATA.PAGE_TITLES[pageId] ? pageId : "home";
    closeMobileSidebar();
    refreshAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openMobileSidebar() {
    UI.el("sidebar").classList.add("open");
    UI.el("sidebarBackdrop").classList.add("show");
  }

  function closeMobileSidebar() {
    UI.el("sidebar").classList.remove("open");
    UI.el("sidebarBackdrop").classList.remove("show");
  }

  /**
   * Submit a prompt to the RAASTA AI Agent.
   * Tries the real Gemini API (via /api/agent proxy) first;
   * falls back to the local rule-based orchestrator if the
   * backend is unavailable or returns an error.
   */
  async function submitAgentPrompt(rawText) {
    const query = String(rawText || "").trim();
    if (!query) {
      UI.setInlineError("agentError", "Please type a request for the RAASTA Coordinator.");
      return;
    }
    UI.setInlineError("agentError", "");
    state.messages.push({ who: "user", text: query });
    logActivity(`Asked AI Agent: "${query.length > 60 ? query.slice(0, 57) + "…" : query}"`);

    const badge = UI.el("agentStatusBadge");
    badge.textContent = "Thinking…";
    badge.classList.add("thinking");
    UI.renderAgent(state);

    const basket = LOGIC.calculateBasket(state.cart, DATA.PRODUCTS, DATA.DELIVERY_FEE);

    // ── Try real Gemini API first ────────────────────────────────────────
    let usedRealAI = false;
    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
        signal: AbortSignal.timeout(12000),  // 12 s timeout
      });

      if (response.ok) {
        const data = await response.json();
        const aiText = data.text || "";
        const source = data.source || "unknown";

        if (aiText && source !== "mock" && source !== "mock-fallback") {
          // Real Gemini response — also run local orchestrator for structured data
          const localResult = LOGIC.runOrchestrator(query, {
            pickup: tripFrom(),
            destination: tripTo(),
            roadOpts: roadOpts(),
            budgetLimit: state.budgetLimit,
            basket,
            incidents: state.incidents,
            routeAssessment: currentRouteAssessment(),
            data: DATA,
          });

          state.lastAgentResult = localResult.ok ? localResult : { ok: true, agents: [], message: aiText };
          state.messages.push({
            who: "bot",
            text: aiText,
            badge: "✨ Gemini AI",
          });
          usedRealAI = true;
        }
      }
    } catch (_err) {
      // Network error or timeout — fall through to mock
    }

    // ── Fallback: local rule-based orchestrator ──────────────────────────
    if (!usedRealAI) {
      const result = LOGIC.runOrchestrator(query, {
        pickup: tripFrom(),
        destination: tripTo(),
        roadOpts: roadOpts(),
        budgetLimit: state.budgetLimit,
        basket,
        incidents: state.incidents,
        routeAssessment: currentRouteAssessment(),
        data: DATA,
      });
      if (result.ok) {
        state.lastAgentResult = result;
        state.messages.push({
          who: "bot",
          text: result.message,
          badge: "🔧 Mock Mode",
        });
      }
    }

    badge.textContent = "Ready";
    badge.classList.remove("thinking");
    UI.renderAgent(state);
  }

  // Reset to a fixed scenario so the judges' walkthrough is the same every time.
  function applyDemoScenario() {
    const s = DATA.DEMO_SCENARIO;
    state.pickup = s.pickup;
    state.destination = s.destination;
    state.rideType = s.rideType;
    state.ridePriority = "balanced";
    state.budgetLimit = s.budgetLimit;
    state.cart = {};
    state.roadFilter = "All";
    state.incidents = DATA.INITIAL_INCIDENTS.map((item) => ({ ...item }));
    state.selectedIncidentId = DATA.INITIAL_INCIDENTS[0].id;
    state.lastAgentResult = null;
    state.messages = root.RAASTA.createInitialState().messages;
    state.demoAgentRan = false;
    state.pickupPoint = null;
    state.destPoint = null;
    PICKER.setMode("pickup");
    state.routeCheck = { status: "idle" };
    routeRequestId++; // cancel any in-flight route request
    routeDrawKey = "";
    MAP.clearTrip();
    UI.el("productSearch").value = "";
    UI.el("category").value = "All";
    syncTripInputs();
    logActivity("Guided demo started (UET Lahore → Liberty Market, Rs. 1,200 budget)");
  }

  function runDemoStepAction(step) {
    const s = DATA.DEMO_SCENARIO;
    if (step.action === "ride") {
      state.ridePriority = "cheapest";
      const evalRes = LOGIC.computeRideQuotes(tripFrom(), tripTo(), state.rideType, "cheapest", DATA, roadOpts());
      if (evalRes.ok) state.selectedRideId = evalRes.cheapest.id;
      syncTripInputs();
      refreshAll();
    } else if (step.action === "roads") {
      runRouteCheck(state.pickup, state.destination);
    } else if (step.action === "shop") {
      if (!Object.keys(state.cart).length) state.cart = { ...s.cart };
      refreshAll();
    } else if (step.action === "agent") {
      if (!state.demoAgentRan) {
        state.demoAgentRan = true;
        submitAgentPrompt(s.agentPrompt);
      }
    }
  }

  function goToDemoStep(index) {
    state.demoIndex = index;
    const step = DATA.DEMO_TOUR[index];
    UI.renderDemoModal(index, DATA.DEMO_TOUR);
    navigateTo(step.page);
    runDemoStepAction(step);
  }

  function openDemoModal() {
    applyDemoScenario();
    UI.el("demoModal").classList.add("show");
    goToDemoStep(0);
  }

  function closeDemoModal() {
    UI.el("demoModal").classList.remove("show");
  }

  function wireEvents() {
    document.querySelectorAll("[data-page], [data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.dataset.page || btn.dataset.nav));
    });

    UI.el("openSidebarBtn").addEventListener("click", openMobileSidebar);
    UI.el("closeSidebarBtn").addEventListener("click", closeMobileSidebar);
    UI.el("sidebarBackdrop").addEventListener("click", closeMobileSidebar);

    // Home command form & chips
    UI.el("homeCommandForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = UI.el("commandHome").value.trim();
      if (!val) {
        UI.setInlineError("homeCommandError", "Enter a request or pick one of the sample prompts below.");
        return;
      }
      UI.setInlineError("homeCommandError", "");
      navigateTo("agent");
      submitAgentPrompt(val);
    });

    document.querySelectorAll("[data-prompt]").forEach((chip) => {
      chip.addEventListener("click", () => {
        UI.el("commandHome").value = chip.dataset.prompt;
        UI.setInlineError("homeCommandError", "");
        navigateTo("agent");
        submitAgentPrompt(chip.dataset.prompt);
      });
    });

    // Home "Plan a Trip" card
    function readHomeTrip() {
      const p = UI.el("homePickup").value.trim();
      const d = UI.el("homeDestination").value.trim();
      if (!p || !d) {
        UI.setInlineError("homeTripError", "Enter both your current location and a destination.");
        return false;
      }
      UI.setInlineError("homeTripError", "");
      setTripText(p, d);
      state.rideType = UI.el("homeRideType").value;
      return true;
    }

    UI.el("homeGpsBtn").addEventListener("click", () => useGps("homeTripError"));
    UI.el("useGpsBtn").addEventListener("click", () => useGps("pickerError"));

    document.querySelectorAll("[data-pick-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        PICKER.setMode(btn.dataset.pickMode);
        syncPicker();
      });
    });

    UI.el("placeSearchForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      UI.setInlineError("pickerError", "");
      const kind = PICKER.getMode();
      try {
        UI.renderPlaceResults(null);
        const results = await PICKER.search(UI.el("placeSearch").value);
        UI.renderPlaceResults(results, (place) => {
          UI.renderPlaceResults(null);
          UI.el("placeSearch").value = "";
          setPoint(kind, place, place.label);
        });
      } catch (err) {
        UI.setInlineError("pickerError", err.message || "Address search failed.");
      }
    });

    // Guest / Google login
    UI.el("guestLoginBtn").addEventListener("click", () => enterApp(AUTH.continueAsGuest()));
    UI.el("signOutBtn").addEventListener("click", () => {
      AUTH.signOut();
      state.user = null;
      UI.renderUser(null);
      showLogin();
    });

    UI.el("homeTripForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!readHomeTrip()) return;
      syncTripInputs();
      navigateTo("ride");
      updateRoadDistance();
      if (state.lastRideEval.ok) {
        const r = state.lastRideEval;
        logActivity(`Compared rides ${r.route.pickup} → ${r.route.destination}: cheapest ${r.cheapest.name} Rs. ${r.cheapest.fare}`);
      }
    });

    UI.el("homeRouteBtn").addEventListener("click", () => {
      if (!readHomeTrip()) return;
      syncTripInputs();
      navigateTo("roads");
      runRouteCheck(state.pickup, state.destination);
    });

    UI.el("routeForm").addEventListener("submit", (e) => {
      e.preventDefault();
      runRouteCheck(UI.el("routePickup").value, UI.el("routeDestination").value);
    });

    // Ride form & sort pills
    UI.el("rideForm").addEventListener("submit", (e) => {
      e.preventDefault();
      setTripText(UI.el("pickup").value, UI.el("destination").value);
      state.rideType = UI.el("rideType").value;
      state.ridePriority = UI.el("ridePriority").value;
      refreshAll();
      updateRoadDistance();
      if (state.lastRideEval.ok) {
        const r = state.lastRideEval;
        logActivity(`Compared rides ${r.route.pickup} → ${r.route.destination}: cheapest ${r.cheapest.name} Rs. ${r.cheapest.fare}`);
        syncTripInputs();
        refreshAll();
      }
    });

    ["rideType", "ridePriority"].forEach((id) => {
      UI.el(id).addEventListener("change", () => {
        setTripText(UI.el("pickup").value, UI.el("destination").value);
        state.rideType = UI.el("rideType").value;
        state.ridePriority = UI.el("ridePriority").value;
        refreshAll();
      });
    });

    document.querySelectorAll("[data-ride-sort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ridePriority = btn.dataset.rideSort;
        UI.el("ridePriority").value = state.ridePriority;
        refreshAll();
      });
    });

    // Shopping controls
    UI.el("productSearch").addEventListener("input", refreshAll);
    UI.el("category").addEventListener("change", refreshAll);
    UI.el("clearCartBtn").addEventListener("click", () => {
      state.cart = {};
      refreshAll();
      UI.showToast("Basket cleared.");
    });

    UI.el("checkoutDemoBtn").addEventListener("click", () => {
      const basket = LOGIC.calculateBasket(state.cart, DATA.PRODUCTS, DATA.DELIVERY_FEE);
      if (!basket.itemCount) {
        UI.showToast("Add at least one item to review the demo order.");
        return;
      }
      const listHtml = basket.items
        .map((i) => `<li>${i.qty}× ${i.product.name} — Rs. ${i.lineTotal}</li>`)
        .join("");
      UI.openInfoModal(
        "DEMO ORDER SUMMARY",
        "Simulated Basket Review",
        `<ul style="padding-left: 18px; margin: 8px 0;">${listHtml}</ul>
         <p><strong>Subtotal:</strong> Rs. ${basket.subtotal}<br>
         <strong>Estimated Delivery:</strong> Rs. ${basket.delivery}<br>
         <strong>Total:</strong> Rs. ${basket.total} (Saves Rs. ${basket.potentialSavings} vs alternate sample stores)</p>
         <div class="notice-banner">Demo notice: No live store inventory or real payment checkout is connected.</div>`,
        [{ label: "Close", className: "btn btn-navy", onClick: UI.closeInfoModal }]
      );
    });

    // Road intelligence
    UI.el("incidentForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const res = LOGIC.validateIncidentInput(
        UI.el("incidentLocation").value,
        UI.el("incidentType").value,
        UI.el("incidentSeverity").value,
        UI.el("incidentNote").value,
        DATA.LOCATIONS
      );
      if (!res.ok) {
        UI.setInlineError("incidentError", res.error);
        return;
      }
      UI.setInlineError("incidentError", "");
      res.incident.time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      state.incidents.unshift(res.incident);
      state.selectedIncidentId = res.incident.id;
      logActivity(`Reported ${res.incident.type} at ${res.incident.loc}`);
      UI.el("incidentNote").value = "";
      refreshAll();
      MAP.focusIncident(res.incident);
      UI.showToast("Unverified community report added.");
    });

    document.querySelectorAll("[data-road-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.roadFilter = btn.dataset.roadFilter;
        refreshAll();
      });
    });

    UI.el("recenterMapBtn").addEventListener("click", () => MAP.resetView());

    // Agent form & presets
    UI.el("agentForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = UI.el("agentInput").value;
      UI.el("agentInput").value = "";
      submitAgentPrompt(val);
    });

    document.querySelectorAll("[data-agent-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => submitAgentPrompt(btn.dataset.agentPrompt));
    });

    // Budget input
    UI.el("budgetLimit").addEventListener("input", () => {
      state.budgetLimit = UI.el("budgetLimit").value;
      refreshAll();
    });

    // Demo tour controls (Next, Previous, Skip, Finish)
    UI.el("startDemoBtn").addEventListener("click", openDemoModal);
    UI.el("demoSkipBtn").addEventListener("click", closeDemoModal);
    UI.el("demoRestartBtn").addEventListener("click", openDemoModal);
    UI.el("demoPrevBtn").addEventListener("click", () => {
      if (state.demoIndex > 0) goToDemoStep(state.demoIndex - 1);
    });
    UI.el("demoNextBtn").addEventListener("click", () => {
      if (state.demoIndex < DATA.DEMO_TOUR.length - 1) {
        goToDemoStep(state.demoIndex + 1);
      } else {
        closeDemoModal();
        navigateTo("budget");
        UI.showToast("Guided demo complete.");
      }
    });

    UI.el("demoModal").addEventListener("click", (e) => {
      if (e.target.id === "demoModal") closeDemoModal();
    });
    UI.el("infoModal").addEventListener("click", (e) => {
      if (e.target.id === "infoModal") UI.closeInfoModal();
    });
    UI.el("closeInfoModalBtn").addEventListener("click", UI.closeInfoModal);
  }

  document.addEventListener("DOMContentLoaded", () => {
    wireEvents();
    refreshAll();
    updateRoadDistance();
    const saved = AUTH.getUser();
    if (saved) enterApp(saved);
    else showLogin();
  });
})(window);
