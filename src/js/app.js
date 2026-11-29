/* RAASTA Application Bootstrap & Event Wiring */
(function (root) {
  const DATA = root.RAASTA.DATA;
  const LOGIC = root.RAASTA.LOGIC;
  const UI = root.RAASTA.UI;
  const MAP = root.RAASTA.MAP;

  const state = root.RAASTA.createInitialState();

  function getSelectedRide() {
    if (!state.lastRideEval || !state.lastRideEval.ok) return null;
    return (
      state.lastRideEval.options.find((o) => o.id === state.selectedRideId) ||
      state.lastRideEval.recommended ||
      null
    );
  }

  function getFilteredIncidents() {
    if (state.roadFilter === "All") return state.incidents;
    return state.incidents.filter((i) => i.type === state.roadFilter);
  }

  function refreshAll() {
    state.lastRideEval = LOGIC.computeRideQuotes(
      state.pickup,
      state.destination,
      state.rideType,
      state.ridePriority,
      DATA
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
      state.pickup,
      state.destination,
      "Bike",
      state.ridePriority,
      DATA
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
        refreshAll();
        UI.showToast("Ride option updated in Smart Budget.");
      }
    });

    const filteredProducts = LOGIC.filterProducts(
      DATA.PRODUCTS,
      UI.el("productSearch").value,
      UI.el("category").value
    );
    UI.renderProducts(filteredProducts, (productId) => {
      state.cart[productId] = (state.cart[productId] || 0) + 1;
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
          const evalRes = LOGIC.computeRideQuotes(state.pickup, state.destination, state.rideType, "cheapest", DATA);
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
            pickup: state.pickup,
            destination: state.destination,
            budgetLimit: state.budgetLimit,
            basket,
            incidents: state.incidents,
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
        pickup: state.pickup,
        destination: state.destination,
        budgetLimit: state.budgetLimit,
        basket,
        incidents: state.incidents,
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

  function openDemoModal() {
    state.demoIndex = 0;
    UI.el("demoModal").classList.add("show");
    UI.renderDemoModal(state.demoIndex, DATA.DEMO_TOUR);
    navigateTo(DATA.DEMO_TOUR[0].page);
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

    // Ride form & sort pills
    UI.el("rideForm").addEventListener("submit", (e) => {
      e.preventDefault();
      state.pickup = UI.el("pickup").value;
      state.destination = UI.el("destination").value;
      state.rideType = UI.el("rideType").value;
      state.ridePriority = UI.el("ridePriority").value;
      refreshAll();
    });

    ["rideType", "ridePriority"].forEach((id) => {
      UI.el(id).addEventListener("change", () => {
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
      state.incidents.unshift(res.incident);
      state.selectedIncidentId = res.incident.id;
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
    UI.el("demoPrevBtn").addEventListener("click", () => {
      if (state.demoIndex > 0) {
        state.demoIndex--;
        UI.renderDemoModal(state.demoIndex, DATA.DEMO_TOUR);
        navigateTo(DATA.DEMO_TOUR[state.demoIndex].page);
      }
    });
    UI.el("demoNextBtn").addEventListener("click", () => {
      if (state.demoIndex < DATA.DEMO_TOUR.length - 1) {
        state.demoIndex++;
        UI.renderDemoModal(state.demoIndex, DATA.DEMO_TOUR);
        navigateTo(DATA.DEMO_TOUR[state.demoIndex].page);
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
  });
})(window);
