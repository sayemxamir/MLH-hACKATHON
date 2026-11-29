/* DOM rendering, modals, toasts, and Guided Demo controller */
(function (root) {
  function el(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(message) {
    const region = el("toastRegion");
    if (!region) return;
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = message;
    region.appendChild(node);
    setTimeout(() => node.remove(), 3200);
  }

  function openInfoModal(eyebrow, title, bodyHtml, actions) {
    el("infoModalEyebrow").textContent = eyebrow;
    el("infoModalTitle").textContent = title;
    el("infoModalBody").innerHTML = bodyHtml;
    const actionWrap = el("infoModalActions");
    actionWrap.innerHTML = "";
    actions.forEach((act) => {
      if (act.href) {
        const a = document.createElement("a");
        a.className = act.className || "btn btn-lime";
        a.href = act.href;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = act.label;
        actionWrap.appendChild(a);
      } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = act.className || "btn btn-secondary";
        btn.textContent = act.label;
        btn.addEventListener("click", act.onClick);
        actionWrap.appendChild(btn);
      }
    });
    el("infoModal").classList.add("show");
  }

  function closeInfoModal() {
    el("infoModal").classList.remove("show");
  }

  function setInlineError(id, msg) {
    const node = el(id);
    if (!node) return;
    if (msg) {
      node.textContent = msg;
      node.classList.remove("hidden");
    } else {
      node.textContent = "";
      node.classList.add("hidden");
    }
  }

  function renderNavigation(activePage) {
    const title = root.RAASTA.DATA.PAGE_TITLES[activePage] || "Home Dashboard";
    el("pageTitle").textContent = title;

    document.querySelectorAll(".page").forEach((pageEl) => {
      pageEl.classList.toggle("active", pageEl.id === activePage);
    });
    document.querySelectorAll("[data-page]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.page === activePage);
    });
  }

  function renderHomeKPIs(state, selectedRide, basket, budgetEval) {
    el("homeKpiRide").textContent = selectedRide ? `Rs. ${selectedRide.fare}` : "—";
    el("homeKpiRideSub").textContent = selectedRide
      ? `${selectedRide.name} · ${selectedRide.vehicleType} (${selectedRide.eta} min ETA)`
      : "Select a valid route";

    el("homeKpiShop").textContent = `Rs. ${basket.subtotal}`;
    el("homeKpiShopSub").textContent =
      basket.itemCount > 0
        ? `${basket.itemCount} item(s) · Saves Rs. ${basket.potentialSavings}`
        : "0 items · Add products to compare";

    el("homeKpiRoads").textContent = `${state.incidents.length} report${state.incidents.length === 1 ? "" : "s"}`;

    if (budgetEval && budgetEval.ok) {
      const rem = budgetEval.remaining;
      el("homeKpiBudget").textContent = rem >= 0 ? `Rs. ${rem} left` : `Rs. ${Math.abs(rem)} over`;
      el("homeKpiBudgetSub").textContent = `Out of Rs. ${budgetEval.limit} daily budget`;
      const badge = el("homeKpiBudgetBadge");
      badge.textContent = budgetEval.withinBudget ? "WITHIN BUDGET" : "OVER BUDGET";
      badge.className = "badge " + (budgetEval.withinBudget ? "badge-lime" : "badge-danger");
    }
  }

  function renderRides(state, rideEval, handlers) {
    const container = el("rideResults");
    if (!rideEval || !rideEval.ok) {
      setInlineError("rideError", rideEval ? rideEval.error : "Unable to calculate rides.");
      container.innerHTML = "";
      return;
    }
    setInlineError("rideError", "");
    el("rideRouteSummary").textContent = `Route: ${rideEval.route.pickup} → ${rideEval.route.destination} (~${rideEval.route.distanceKm} km) · ${rideEval.route.rideType}`;
    const priorityNames = { balanced: "Best balance", cheapest: "Cheapest fare", fastest: "Fastest pickup" };
    el("rideSavingsBadge").textContent = `Sorted by ${priorityNames[rideEval.route.priority] || "Best balance"}`;

    document.querySelectorAll("[data-ride-sort]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.rideSort === state.ridePriority);
    });

    const cardsHtml = rideEval.options
      .map((opt) => {
        const isSelected = opt.id === state.selectedRideId;
        const recBadge = opt.recommended ? '<span class="badge badge-lime">RECOMMENDED</span>' : "";
        const selBadge = isSelected ? '<span class="badge badge-navy">ACTIVE IN BUDGET</span>' : "";
        const saveText = opt.savingsVsHighest > 0 ? ` · Saves Rs. ${opt.savingsVsHighest}` : "";
        return `
          <article class="provider-card ${opt.recommended ? "recommended" : ""} ${isSelected ? "selected" : ""}">
            <div class="provider-logo" aria-hidden="true">${escapeHtml(opt.logo)}</div>
            <div class="provider-info">
              <div class="provider-title-row">
                <strong>${escapeHtml(opt.name)}</strong>
                <span class="badge badge-neutral">${escapeHtml(opt.vehicleType)}</span>
                ${recBadge}
                ${selBadge}
              </div>
              <div class="provider-meta">${escapeHtml(opt.note)}${escapeHtml(saveText)}</div>
            </div>
            <div class="provider-pricing">
              <div class="provider-fare">Rs. ${opt.fare}</div>
              <div class="provider-eta">${opt.eta} min ETA</div>
            </div>
            <div class="provider-actions">
              <button type="button" class="btn ${isSelected ? "btn-navy" : "btn-secondary"} btn-sm" data-select-ride="${escapeHtml(opt.id)}">
                ${isSelected ? "Selected" : "Use in Budget"}
              </button>
              <button type="button" class="btn btn-ghost btn-sm" data-inspect-ride="${escapeHtml(opt.id)}">Details</button>
            </div>
          </article>
        `;
      })
      .join("");

    const unavailHtml = rideEval.unavailable
      .map(
        (opt) => `
          <article class="provider-card" style="opacity: 0.72;">
            <div class="provider-logo" aria-hidden="true">${escapeHtml(opt.logo)}</div>
            <div class="provider-info">
              <div class="provider-title-row">
                <strong>${escapeHtml(opt.name)}</strong>
                <span class="badge badge-warn">NOT IN CAR DEMO</span>
              </div>
              <div class="provider-meta">${escapeHtml(opt.reason)}</div>
            </div>
            <a class="btn btn-ghost btn-sm" href="${escapeHtml(opt.url)}" target="_blank" rel="noopener noreferrer">Provider Site</a>
          </article>
        `
      )
      .join("");

    container.innerHTML = cardsHtml + unavailHtml;

    container.querySelectorAll("[data-select-ride]").forEach((btn) => {
      btn.addEventListener("click", () => handlers.onSelectRide(btn.dataset.selectRide));
    });
    container.querySelectorAll("[data-inspect-ride]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const opt = rideEval.options.find((x) => x.id === btn.dataset.inspectRide);
        if (!opt) return;
        openInfoModal(
          "SIMULATED RIDE QUOTE",
          `${opt.name} · ${opt.vehicleType}`,
          `<p><strong>Estimated Fare:</strong> Rs. ${opt.fare}<br>
           <strong>Pickup ETA:</strong> ${opt.eta} minutes<br>
           <strong>Route:</strong> ${escapeHtml(rideEval.route.pickup)} → ${escapeHtml(rideEval.route.destination)} (~${rideEval.route.distanceKm} km)</p>
           <div class="notice-banner">This is an illustrative demo quote. Open the official ${escapeHtml(opt.name)} site or app to confirm real-time fares and book.</div>`,
          [
            { label: "Close", className: "btn btn-secondary", onClick: closeInfoModal },
            { label: `Visit ${opt.name} Website`, className: "btn btn-lime", href: opt.url }
          ]
        );
      });
    });
  }

  function renderProducts(products, onAdd) {
    const grid = el("productGrid");
    if (!products.length) {
      grid.innerHTML = '<div class="card muted tiny">No products match your search or category filter.</div>';
      return;
    }
    grid.innerHTML = products
      .map(
        (p) => `
          <article class="product-card">
            <div class="row-between">
              <span class="badge badge-neutral">${escapeHtml(p.cat)}</span>
              <span class="tiny muted">${escapeHtml(p.store)}</span>
            </div>
            <h4>${escapeHtml(p.name)}</h4>
            <div class="product-price">Rs. ${p.price}</div>
            <div class="product-alt">${escapeHtml(p.altStore)}: Rs. ${p.alt} (save Rs. ${p.alt - p.price})</div>
            <button type="button" class="btn btn-secondary btn-sm btn-full" data-add-product="${p.id}">Add to Basket</button>
          </article>
        `
      )
      .join("");

    grid.querySelectorAll("[data-add-product]").forEach((btn) => {
      btn.addEventListener("click", () => onAdd(Number(btn.dataset.addProduct)));
    });
  }

  function renderCart(basket, budgetEval, handlers) {
    const wrap = el("cartItems");
    el("cartCountLabel").textContent = `${basket.itemCount} item${basket.itemCount === 1 ? "" : "s"} selected`;
    el("cartSubtotal").textContent = `Rs. ${basket.subtotal}`;
    el("cartDelivery").textContent = `Rs. ${basket.delivery}`;
    el("cartSavings").textContent = `Rs. ${basket.potentialSavings}`;
    el("cartTotal").textContent = `Rs. ${basket.total}`;

    if (!basket.items.length) {
      wrap.innerHTML = '<div class="tiny muted">Your basket is empty. Add products from the catalog.</div>';
    } else {
      wrap.innerHTML = basket.items
        .map(
          ({ product, qty, lineTotal }) => `
            <div class="cart-item">
              <div style="min-width: 0;">
                <strong style="font-size: 13px;">${escapeHtml(product.name)}</strong>
                <div class="tiny muted">Rs. ${product.price} × ${qty} = Rs. ${lineTotal}</div>
              </div>
              <div class="qty-controls">
                <button type="button" class="qty-btn" aria-label="Decrease ${escapeHtml(product.name)}" data-dec="${product.id}">-</button>
                <span style="min-width: 18px; text-align: center; font-size: 13px; font-weight: 600;">${qty}</span>
                <button type="button" class="qty-btn" aria-label="Increase ${escapeHtml(product.name)}" data-inc="${product.id}">+</button>
                <button type="button" class="btn btn-ghost btn-xs" aria-label="Remove ${escapeHtml(product.name)}" data-del="${product.id}">Remove</button>
              </div>
            </div>
          `
        )
        .join("");

      wrap.querySelectorAll("[data-dec]").forEach((b) => b.addEventListener("click", () => handlers.onChangeQty(Number(b.dataset.dec), -1)));
      wrap.querySelectorAll("[data-inc]").forEach((b) => b.addEventListener("click", () => handlers.onChangeQty(Number(b.dataset.inc), 1)));
      wrap.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => handlers.onRemoveItem(Number(b.dataset.del))));
    }

    if (budgetEval && budgetEval.ok) {
      const bar = el("shopBudgetBar");
      bar.style.width = `${budgetEval.pct}%`;
      bar.classList.toggle("over", !budgetEval.withinBudget);
      el("shopBudgetFitLabel").textContent = budgetEval.withinBudget
        ? `Rs. ${budgetEval.remaining} left`
        : `Rs. ${Math.abs(budgetEval.remaining)} over`;
      el("shopBudgetNote").textContent = `Combined total (ride Rs. ${budgetEval.rideFare} + basket + delivery) vs Rs. ${budgetEval.limit} budget.`;
    }
  }

  function renderIncidents(state, filteredIncidents, onSelect) {
    el("incidentCountBadge").textContent = `${filteredIncidents.length} shown`;

    document.querySelectorAll("[data-road-filter]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.roadFilter === state.roadFilter);
    });

    const list = el("incidentList");
    if (!filteredIncidents.length) {
      list.innerHTML = '<div class="tiny muted">No incidents in this category.</div>';
    } else {
      list.innerHTML = filteredIncidents
        .map((inc) => {
          const badgeClass = inc.sourceType === "simulated" ? "badge-info" : "badge-warn";
          const sevClass = inc.severity === "High" ? "badge-danger" : inc.severity === "Moderate" ? "badge-warn" : "badge-neutral";
          return `
            <button type="button" class="incident-card ${inc.id === state.selectedIncidentId ? "active" : ""}" data-inc-id="${escapeHtml(inc.id)}">
              <div class="row-between">
                <strong style="font-size: 13px;">${escapeHtml(inc.type)}</strong>
                <span class="badge ${sevClass}">${escapeHtml(inc.severity)}</span>
              </div>
              <div class="tiny muted" style="margin-top: 4px;">${escapeHtml(inc.loc)} · ${escapeHtml(inc.time)}</div>
              <div style="margin-top: 6px;"><span class="badge ${badgeClass}">${escapeHtml(inc.status)}</span></div>
            </button>
          `;
        })
        .join("");

      list.querySelectorAll("[data-inc-id]").forEach((btn) => {
        btn.addEventListener("click", () => onSelect(btn.dataset.incId));
      });
    }

    const selected = state.incidents.find((i) => i.id === state.selectedIncidentId) || filteredIncidents[0];
    const detail = el("selectedIncidentCard");
    if (selected) {
      const badgeClass = selected.sourceType === "simulated" ? "badge-info" : "badge-warn";
      detail.innerHTML = `
        <div class="row-between">
          <strong>${escapeHtml(selected.type)} — ${escapeHtml(selected.loc)}</strong>
          <span class="badge ${badgeClass}">${escapeHtml(selected.status)}</span>
        </div>
        <p class="tiny muted" style="margin-top: 6px;">${escapeHtml(selected.note)} (Coordinates: ${selected.lat}, ${selected.lng} · Reported ${escapeHtml(selected.time)})</p>
      `;
    } else {
      detail.innerHTML = '<div class="tiny muted">Select a marker or report to view details.</div>';
    }
  }

  function renderAgent(state) {
    const msgWrap = el("messages");
    msgWrap.innerHTML = state.messages.map((m) => {
      if (m.who === "user") {
        return `<div class="chat-msg user">${escapeHtml(m.text)}</div>`;
      }
      // Bot message — show source badge if present
      const badgeLabel = m.badge || "";
      const isGemini = badgeLabel.includes("Gemini");
      const badgeHtml = badgeLabel
        ? `<span class="chat-msg-source ${isGemini ? "gemini" : "mock"}">${escapeHtml(badgeLabel)}</span>`
        : "";
      return `<div class="chat-msg-wrapper">${badgeHtml}<div class="chat-msg">${escapeHtml(m.text)}</div></div>`;
    }).join("");
    msgWrap.scrollTop = msgWrap.scrollHeight;

    const result = state.lastAgentResult;
    const stepsWrap = el("agentSteps");
    const labels = {
      mobility: ["Mobility Agent", "Ride & ETA scan"],
      shopping: ["Shopping Agent", "Catalog & savings"],
      roads: ["Road Agent", "Corridor advisories"],
      budget: ["Budget Agent", "Combined total"]
    };

    stepsWrap.querySelectorAll("[data-agent-key]").forEach((node) => {
      const key = node.dataset.agentKey;
      const active = Boolean(result && result.activeAgents[key]);
      node.classList.toggle("active", active);
      node.querySelector("small").textContent = active ? `${labels[key][1]} complete` : result ? "Not needed for query" : "Waiting for request";
    });

    const structured = el("agentStructuredResult");
    if (!result) return;
    structured.innerHTML = `
      <div class="row-between">
        <h4>Structured Recommendation</h4>
        <span class="badge ${result.costs.withinBudget ? "badge-lime" : "badge-danger"}">${result.costs.withinBudget ? "Within Budget" : "Over Budget"}</span>
      </div>
      <div class="breakdown-list" style="margin-top: 12px;">
        <div class="summary-row"><span>Ride estimate</span><strong>Rs. ${result.costs.ride}</strong></div>
        <div class="summary-row"><span>Shopping estimate</span><strong>Rs. ${result.costs.shopping}</strong></div>
        <div class="summary-row"><span>Delivery estimate</span><strong>Rs. ${result.costs.delivery}</strong></div>
        <div class="summary-row savings-row"><span>Estimated savings</span><strong>Rs. ${result.costs.estimatedSavings}</strong></div>
        <div class="summary-row total-row"><span>Combined total</span><strong>Rs. ${result.costs.total}</strong></div>
      </div>
      <p class="tiny muted" style="margin-top: 8px;"><strong>Why recommended:</strong> ${escapeHtml(result.whyRecommended)}</p>
    `;
  }

  function renderBudget(budgetEval, selectedRide, basket, handlers) {
    if (!budgetEval || !budgetEval.ok) {
      setInlineError("budgetError", budgetEval ? budgetEval.error : "Invalid budget");
      return;
    }
    setInlineError("budgetError", "");

    el("budgetRideLabel").textContent = selectedRide ? `${selectedRide.name} · ${selectedRide.vehicleType}` : "None";
    el("budgetRide").textContent = `Rs. ${budgetEval.rideFare}`;
    el("budgetShopCount").textContent = `${basket.itemCount} item${basket.itemCount === 1 ? "" : "s"}`;
    el("budgetShop").textContent = `Rs. ${budgetEval.shopSubtotal}`;
    el("budgetDelivery").textContent = `Rs. ${budgetEval.delivery}`;
    el("budgetTotal").textContent = `Rs. ${budgetEval.combinedTotal}`;
    el("budgetRemaining").textContent =
      budgetEval.remaining >= 0 ? `Rs. ${budgetEval.remaining}` : `-Rs. ${Math.abs(budgetEval.remaining)}`;

    const fill = el("budgetFill");
    fill.style.width = `${budgetEval.pct}%`;
    fill.classList.toggle("over", !budgetEval.withinBudget);
    el("budgetPctLabel").textContent = `${budgetEval.pct}% used`;

    const status = el("budgetStatus");
    status.textContent = budgetEval.withinBudget ? "Within budget" : "Over budget";
    status.className = "badge " + (budgetEval.withinBudget ? "badge-lime" : "badge-danger");

    const advice = el("budgetAdvice");
    advice.className = "advice-box" + (budgetEval.withinBudget ? "" : " over");
    advice.textContent = budgetEval.withinBudget
      ? `Your combined sample plan is Rs. ${budgetEval.remaining} under your Rs. ${budgetEval.limit} cap.`
      : `Your combined plan exceeds your Rs. ${budgetEval.limit} budget by Rs. ${Math.abs(budgetEval.remaining)}. Apply one of the lower-cost swaps below:`;

    const sugWrap = el("budgetSuggestions");
    if (!budgetEval.suggestions.length) {
      sugWrap.innerHTML =
        basket.itemCount === 0
          ? '<div class="tiny muted">Add items in Smart Shopping to see combined basket optimizations.</div>'
          : '<div class="tiny muted">No lower-cost adjustments needed right now.</div>';
    } else {
      sugWrap.innerHTML = budgetEval.suggestions
        .map(
          (s) => `
            <div class="suggestion-item">
              <div>
                <strong style="font-size: 13px;">${escapeHtml(s.title)}</strong>
                <div class="tiny muted">${escapeHtml(s.detail)}</div>
              </div>
              <button type="button" class="btn btn-lime btn-xs" data-apply-sug="${escapeHtml(s.id)}">Apply (-Rs. ${s.saving})</button>
            </div>
          `
        )
        .join("");

      sugWrap.querySelectorAll("[data-apply-sug]").forEach((btn) => {
        const sug = budgetEval.suggestions.find((x) => x.id === btn.dataset.applySug);
        if (sug) btn.addEventListener("click", () => handlers.onApplySuggestion(sug));
      });
    }
  }

  function renderDemoModal(demoIndex, tour) {
    const step = tour[demoIndex];
    el("demoStepEyebrow").textContent = step.stepLabel;
    el("demoTitle").textContent = step.title;
    el("demoText").textContent = step.text;
    el("demoNote").textContent = step.note;
    el("demoProgress").innerHTML = tour.map((_, i) => `<span class="${i <= demoIndex ? "on" : ""}"></span>`).join("");
    el("demoPrevBtn").disabled = demoIndex === 0;
    el("demoNextBtn").textContent = demoIndex === tour.length - 1 ? "Finish" : "Next";
  }

  root.RAASTA = root.RAASTA || {};
  root.RAASTA.UI = {
    el,
    showToast,
    openInfoModal,
    closeInfoModal,
    setInlineError,
    renderNavigation,
    renderHomeKPIs,
    renderRides,
    renderProducts,
    renderCart,
    renderIncidents,
    renderAgent,
    renderBudget,
    renderDemoModal
  };
})(window);
