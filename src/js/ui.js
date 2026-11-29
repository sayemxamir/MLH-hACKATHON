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
      el("rideInsight").innerHTML = "";
      return;
    }
    setInlineError("rideError", "");
    el("rideRouteSummary").textContent = `Route: ${rideEval.route.pickup} → ${rideEval.route.destination} (~${rideEval.route.distanceKm} km) · ${rideEval.route.vehicleLabel || rideEval.route.rideType}`;
    const priorityNames = { balanced: "Best balance", cheapest: "Cheapest fare", fastest: "Fastest pickup" };
    el("rideSavingsBadge").textContent = `Sorted by ${priorityNames[rideEval.route.priority] || "Best balance"}`;

    document.querySelectorAll("[data-ride-sort]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.rideSort === state.ridePriority);
    });

    const cheap = rideEval.cheapest;
    const fast = rideEval.fastest;
    el("rideInsight").innerHTML = `
      <div class="ride-insight-item">
        <span class="tiny muted">Cheapest</span>
        <strong>${escapeHtml(cheap.name)} · Rs. ${cheap.fare}</strong>
      </div>
      <div class="ride-insight-item">
        <span class="tiny muted">Fastest pickup</span>
        <strong>${escapeHtml(fast.name)} · ${fast.eta} min</strong>
      </div>
      <div class="ride-insight-item">
        <span class="tiny muted">Price gap (high − low)</span>
        <strong class="text-success">Rs. ${rideEval.priceSpread}</strong>
      </div>
      <div class="ride-insight-item">
        <span class="tiny muted">${rideEval.route.distanceSource === "road" ? "Road distance (OSRM)" : "Approx. distance"}</span>
        <strong>~${rideEval.route.distanceKm} km · ~${rideEval.route.durationMin} min</strong>
      </div>
      <div class="ride-insight-actions">
        <button type="button" class="btn btn-secondary btn-xs" id="copyTripBtn">Copy trip for app</button>
        <span class="tiny muted">Paste pickup &amp; destination into inDrive or Bykea, then compare their real price with this estimate.</span>
      </div>
      <p class="tiny muted ride-insight-why">
        <strong>Why ${escapeHtml(rideEval.recommended.name)}:</strong>
        ${escapeHtml(explainRecommendation(rideEval))}
        ${rideEval.route.approximate ? " One location is not in the sample dataset, so distance is approximate." : ""}
      </p>`;

    const cardsHtml = rideEval.options
      .map((opt) => {
        const isSelected = opt.id === state.selectedRideId;
        const recBadge = opt.recommended ? '<span class="badge badge-lime">RECOMMENDED</span>' : "";
        const cheapBadge = opt.isCheapest ? '<span class="badge badge-info">CHEAPEST</span>' : "";
        const fastBadge = opt.isFastest ? '<span class="badge badge-warn">FASTEST</span>' : "";
        const selBadge = isSelected ? '<span class="badge badge-navy">ACTIVE IN BUDGET</span>' : "";
        const diffText = opt.diffVsCheapest > 0 ? `+Rs. ${opt.diffVsCheapest} vs cheapest` : "Lowest fare";
        return `
          <article class="provider-card ${opt.recommended ? "recommended" : ""} ${isSelected ? "selected" : ""}">
            <div class="provider-logo" aria-hidden="true">${escapeHtml(opt.logo)}</div>
            <div class="provider-info">
              <div class="provider-title-row">
                <strong>${escapeHtml(opt.name)}</strong>
                <span class="badge badge-neutral">${escapeHtml(opt.vehicleLabel || opt.vehicleType)}</span>
                ${recBadge}
                ${cheapBadge}
                ${fastBadge}
                ${selBadge}
              </div>
              <div class="provider-meta">${escapeHtml(opt.note)}</div>
              <div class="provider-stats tiny muted">
                <span>Ride ~${opt.durationMin} min</span>
                <span>~${opt.distanceKm} km</span>
                <span class="${opt.diffVsCheapest > 0 ? "" : "text-success"}">${diffText}</span>
              </div>
              ${opt.offer ? `<div class="offer-guide tiny">Suggested offer: <strong>Rs. ${opt.offer.low}–${opt.offer.high}</strong>. Start low; accept a driver's counter only if it is at or below Rs. ${opt.offer.high}.</div>` : ""}
            </div>
            <div class="provider-pricing">
              <div class="provider-fare">~Rs. ${opt.fare}</div>
              <div class="provider-eta">${opt.eta} min pickup</div>
            </div>
            <div class="provider-actions">
              <button type="button" class="btn ${isSelected ? "btn-navy" : "btn-secondary"} btn-sm" data-select-ride="${escapeHtml(opt.id)}">
                ${isSelected ? "Selected" : "Use in Budget"}
              </button>
              <a class="btn btn-lime btn-sm" href="${escapeHtml(opt.bookingUrl.url)}" target="_blank" rel="noopener noreferrer" data-open-provider="${escapeHtml(opt.id)}" title="${opt.bookingUrl.prefilled ? "Opens with your pickup and destination" : "Opens the provider; enter the trip there"}">Open ${escapeHtml(opt.name)}</a>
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
                <span class="badge badge-warn">NOT AVAILABLE</span>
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
    container.querySelectorAll("[data-open-provider]").forEach((a) => {
      a.addEventListener("click", () => handlers.onOpenProvider && handlers.onOpenProvider(a.dataset.openProvider));
    });
    const copyBtn = el("copyTripBtn");
    if (copyBtn && handlers.onCopyTrip) copyBtn.addEventListener("click", () => handlers.onCopyTrip(rideEval));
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
            <div class="store-links">
              <span class="tiny muted">Live price:</span>
              ${root.RAASTA.LOGIC.storeSearchLinks(p.name, root.RAASTA.DATA.STORES)
                .map((s) => `<a class="store-link" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" data-store="${escapeHtml(s.id)}">${escapeHtml(s.name)}</a>`)
                .join("")}
            </div>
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

  function explainRecommendation(rideEval) {
    const rec = rideEval.recommended;
    const p = rideEval.route.priority;
    if (p === "cheapest") {
      return rec.diffVsCheapest === 0
        ? `lowest fare for this route${rideEval.priceSpread > 0 ? `, Rs. ${rideEval.priceSpread} below the highest quote` : ""}.`
        : "lowest available fare.";
    }
    if (p === "fastest") {
      return `quickest pickup (${rec.eta} min)${rec.diffVsCheapest > 0 ? ` for Rs. ${rec.diffVsCheapest} more than the cheapest` : ""}.`;
    }
    return `best balance of fare (60% weight) and pickup time (40% weight): Rs. ${rec.fare}, ${rec.eta} min pickup.`;
  }

  function renderHomeExtras(state, insight) {
    const hour = new Date().getHours();
    const part = hour < 12 ? "GOOD MORNING" : hour < 17 ? "GOOD AFTERNOON" : "GOOD EVENING";
    const who = state.user && state.user.provider === "google" ? `, ${state.user.firstName.toUpperCase()}` : "";
    el("homeGreeting").textContent = `${part}${who} · LAHORE`;

    el("homeInsightTitle").textContent = insight.title;
    el("homeInsightText").textContent = insight.text;
    el("homeInsightSavings").textContent = `Rs. ${insight.savings}`;

    const list = el("homeActivity");
    if (!state.activity.length) {
      list.innerHTML = '<li class="tiny muted">No activity yet. Compare a ride, add groceries or ask the AI Agent.</li>';
    } else {
      list.innerHTML = state.activity
        .slice(0, 6)
        .map((a) => `<li><span class="activity-time">${escapeHtml(a.time)}</span><span>${escapeHtml(a.text)}</span></li>`)
        .join("");
    }
  }

  function renderRouteCheck(routeCheck) {
    const box = el("routeCheckResult");
    const btn = el("checkRouteBtn");
    btn.disabled = routeCheck.status === "loading";
    btn.textContent = routeCheck.status === "loading" ? "Checking routes…" : "Check Route Against Incidents";

    if (routeCheck.status === "idle") {
      box.innerHTML = '<p class="tiny muted">Gets real road routes from OSRM and tests each one against the reported incidents.</p>';
      return;
    }
    if (routeCheck.status === "loading") {
      box.innerHTML = '<p class="tiny muted">Requesting routes from OSRM…</p>';
      return;
    }
    if (routeCheck.status === "error") {
      box.innerHTML = `<div class="inline-error">${escapeHtml(routeCheck.error)}</div>`;
      return;
    }

    const a = routeCheck.assessment;
    const rows = a.routes
      .map((r) => {
        const isBest = r.index === a.recommendedIndex;
        const name = r.index === 0 ? "Main route" : `Alternative ${r.index}`;
        const hitText = r.hits.length
          ? r.hits.map((h) => `${h.type} (${h.severity})`).join(", ")
          : "No reported incidents nearby";
        return `
          <div class="route-option ${isBest ? "best" : ""}">
            <div class="row-between">
              <strong>${name}</strong>
              ${isBest ? '<span class="badge badge-lime">RECOMMENDED</span>' : r.hits.length ? '<span class="badge badge-warn">AFFECTED</span>' : ""}
            </div>
            <div class="tiny muted">${r.distanceKm} km · ~${r.durationMin} min (free-flow) · ${escapeHtml(hitText)}</div>
          </div>`;
      })
      .join("");

    const single = a.routes.length === 1
      ? '<p class="tiny muted">OSRM returned only one route for this trip, so no alternative is available.</p>'
      : "";

    box.innerHTML = `
      <p class="tiny" style="margin: 10px 0 8px;"><strong>${escapeHtml(routeCheck.from.label)} → ${escapeHtml(routeCheck.to.label)}</strong></p>
      <div class="stack" style="gap: 8px;">${rows}</div>
      ${single}
      <div class="advice-box ${a.primaryAffected && a.recommendedIndex === 0 ? "over" : ""}" style="margin-top: 10px;">${escapeHtml(a.explanation)}</div>
      <p class="tiny muted" style="margin-top: 8px;">Routes and times: OSRM public router (OpenStreetMap data, no live traffic). Incidents: simulated or unverified reports.</p>`;
  }

  function renderUser(user) {
    const chip = el("userChip");
    if (!user) {
      chip.hidden = true;
      return;
    }
    chip.hidden = false;
    el("userName").textContent = user.name;
    const img = el("userAvatar");
    if (user.picture) {
      img.src = user.picture;
      img.hidden = false;
      el("userInitial").hidden = true;
    } else {
      img.hidden = true;
      el("userInitial").hidden = false;
      el("userInitial").textContent = (user.name || "G").charAt(0).toUpperCase();
    }
  }

  function renderPicker(mode, pickupPoint, destPoint, busyText) {
    document.querySelectorAll("[data-pick-mode]").forEach((b) => {
      b.classList.toggle("active", b.dataset.pickMode === mode);
    });
    const status = el("pickerStatus");
    if (busyText) {
      status.textContent = busyText;
      return;
    }
    const a = pickupPoint ? pickupPoint.label : "not set";
    const b = destPoint ? destPoint.label : "not set";
    status.textContent = `A (pickup): ${a} · B (destination): ${b}. Now setting ${mode === "pickup" ? "A · pickup" : "B · destination"}.`;
  }

  function renderPlaceResults(results, onChoose) {
    const wrap = el("placeResults");
    if (!results) {
      wrap.innerHTML = "";
      return;
    }
    if (!results.length) {
      wrap.innerHTML = '<div class="tiny muted">No places found. Try a nearby landmark or tap the map.</div>';
      return;
    }
    wrap.innerHTML = results
      .map(
        (r, i) => `<button type="button" class="place-result" role="option" data-place-idx="${i}">
          <strong>${escapeHtml(r.label)}</strong><span class="tiny muted">${escapeHtml(r.full)}</span></button>`
      )
      .join("");
    wrap.querySelectorAll("[data-place-idx]").forEach((btn) => {
      btn.addEventListener("click", () => onChoose(results[Number(btn.dataset.placeIdx)]));
    });
  }

  function renderDemoModal(demoIndex, tour) {
    const step = tour[demoIndex];
    el("demoStepEyebrow").textContent = step.stepLabel;
    el("demoTitle").textContent = step.title;
    el("demoText").textContent = step.text;
    el("demoNote").textContent = step.note;
    el("demoProgress").innerHTML = tour.map((_, i) => `<span class="${i <= demoIndex ? "on" : ""}"></span>`).join("");
    el("demoPrevBtn").disabled = demoIndex === 0;
    el("demoRestartBtn").disabled = demoIndex === 0;
    el("demoNextBtn").textContent = demoIndex === tour.length - 1 ? "Finish Demo" : "Next";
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
    renderDemoModal,
    renderHomeExtras,
    renderRouteCheck,
    renderUser,
    renderPicker,
    renderPlaceResults
  };
})(window);
