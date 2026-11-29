/* Pure, side-effect-free RAASTA domain logic */
(function (root) {
  function haversineKm(a, b) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function resolveLocation(query, locationsMap) {
    const clean = String(query || "").trim();
    if (!clean) return null;
    const lower = clean.toLowerCase();
    if (locationsMap[lower]) return locationsMap[lower];
    for (const key of Object.keys(locationsMap)) {
      if (lower.includes(key.split(",")[0]) || key.includes(lower)) {
        return locationsMap[key];
      }
    }
    return { label: clean, lat: 31.535, lng: 74.345, zone: "custom" };
  }

  function computeRideQuotes(pickup, destination, rideType, priority, data) {
    const cleanPickup = String(pickup || "").trim();
    const cleanDest = String(destination || "").trim();
    if (!cleanPickup || !cleanDest) {
      return { ok: false, error: "Please enter both a pickup location and a destination." };
    }
    if (cleanPickup.toLowerCase() === cleanDest.toLowerCase()) {
      return { ok: false, error: "Pickup and destination cannot be the same location." };
    }

    const fromLoc = resolveLocation(cleanPickup, data.LOCATIONS);
    const toLoc = resolveLocation(cleanDest, data.LOCATIONS);
    const distKm = Math.max(2.5, Math.min(28, haversineKm(fromLoc, toLoc)));
    const scale = Math.max(0.85, Math.min(1.9, distKm / 7.8));
    const vehicleKey = rideType === "Car" ? "car" : "bike";

    const available = [];
    const unavailable = [];

    data.PROVIDERS.forEach((p) => {
      const spec = p[vehicleKey];
      if (!spec) {
        unavailable.push({
          id: p.id,
          name: p.name,
          logo: p.logo,
          url: p.url,
          vehicleType: rideType,
          available: false,
          reason: `${rideType} quote not offered in this demo (Bike available)`
        });
        return;
      }
      const fare = Math.round((spec.baseFare * scale) / 10) * 10;
      const eta = Math.max(2, Math.round(spec.eta + (distKm > 12 ? 2 : 0)));
      available.push({
        id: p.id,
        name: p.name,
        logo: p.logo,
        url: p.url,
        vehicleType: rideType,
        fare,
        eta,
        note: spec.note,
        available: true
      });
    });

    const maxFare = Math.max(...available.map((x) => x.fare));
    const minFare = Math.min(...available.map((x) => x.fare));
    const maxEta = Math.max(...available.map((x) => x.eta));
    const minEta = Math.min(...available.map((x) => x.eta));

    available.forEach((item) => {
      const fareNorm = maxFare === minFare ? 0 : (item.fare - minFare) / (maxFare - minFare);
      const etaNorm = maxEta === minEta ? 0 : (item.eta - minEta) / (maxEta - minEta);
      item.balanceScore = Number((fareNorm * 0.6 + etaNorm * 0.4).toFixed(3));
      item.savingsVsHighest = maxFare - item.fare;
    });

    const sortMode = priority || "balanced";
    const sorted = [...available].sort((a, b) => {
      if (sortMode === "cheapest") return a.fare - b.fare || a.eta - b.eta;
      if (sortMode === "fastest") return a.eta - b.eta || a.fare - b.fare;
      return a.balanceScore - b.balanceScore || a.fare - b.fare;
    });

    if (sorted.length > 0) {
      sorted[0].recommended = true;
    }

    return {
      ok: true,
      route: {
        pickup: fromLoc.label,
        destination: toLoc.label,
        distanceKm: Number(distKm.toFixed(1)),
        rideType,
        priority: sortMode
      },
      options: sorted,
      unavailable,
      recommended: sorted[0] || null
    };
  }

  function filterProducts(products, query, category) {
    const q = String(query || "").trim().toLowerCase();
    const cat = category || "All";
    return products.filter((p) => {
      const catMatch = cat === "All" || p.cat === cat;
      const textMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.cat.toLowerCase().includes(q) ||
        p.store.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }

  function calculateBasket(cart, products, deliveryFee) {
    const items = [];
    let subtotal = 0;
    let altSubtotal = 0;
    let itemCount = 0;

    Object.entries(cart || {}).forEach(([rawId, qty]) => {
      const count = Math.max(0, Number(qty) || 0);
      if (count === 0) return;
      const product = products.find((p) => p.id === Number(rawId));
      if (!product) return;
      const lineTotal = product.price * count;
      const altLineTotal = product.alt * count;
      subtotal += lineTotal;
      altSubtotal += altLineTotal;
      itemCount += count;
      items.push({
        product,
        qty: count,
        lineTotal,
        savings: Math.max(0, altLineTotal - lineTotal)
      });
    });

    const delivery = itemCount > 0 ? deliveryFee : 0;
    const total = subtotal + delivery;
    const potentialSavings = Math.max(0, altSubtotal - subtotal);

    return {
      items,
      itemCount,
      subtotal,
      delivery,
      total,
      potentialSavings
    };
  }

  function validateIncidentInput(location, type, severity, note, locationsMap) {
    const cleanLoc = String(location || "").trim();
    if (!cleanLoc || cleanLoc.length < 3) {
      return { ok: false, error: "Enter a road or landmark (at least 3 characters)." };
    }
    const resolved = resolveLocation(cleanLoc, locationsMap || {});
    const isExactMatch = Boolean((locationsMap || {})[cleanLoc.toLowerCase()]);
    const jitterLat = isExactMatch ? 0 : ((cleanLoc.length % 7) - 3) * 0.003;
    const jitterLng = isExactMatch ? 0 : ((cleanLoc.charCodeAt(0) % 7) - 3) * 0.003;

    return {
      ok: true,
      incident: {
        id: "inc-" + Date.now(),
        loc: cleanLoc,
        type: type || "Heavy traffic",
        severity: severity || "Moderate",
        sourceType: "user_report",
        status: "Unverified user report (demo)",
        note: String(note || "").trim() || "Submitted during current session.",
        time: "Just now",
        lat: Number((resolved.lat + jitterLat).toFixed(4)),
        lng: Number((resolved.lng + jitterLng).toFixed(4))
      }
    };
  }

  function calculateCombinedBudget(limitInput, selectedRide, basket, rideOptionsAll, bikeOptionsAll) {
    const parsedLimit = Number(limitInput);
    if (Number.isNaN(parsedLimit) || parsedLimit < 0) {
      return { ok: false, error: "Budget must be 0 or greater." };
    }
    const limit = Math.round(parsedLimit);
    const rideFare = selectedRide ? selectedRide.fare : 0;
    const combinedTotal = rideFare + basket.total;
    const remaining = limit - combinedTotal;
    const withinBudget = combinedTotal <= limit;
    const pct = limit > 0 ? Math.min(100, Math.round((combinedTotal / limit) * 100)) : combinedTotal > 0 ? 100 : 0;

    const suggestions = [];
    if (!withinBudget) {
      const deficit = combinedTotal - limit;
      if (selectedRide && selectedRide.vehicleType === "Car") {
        const matchingBike =
          (bikeOptionsAll || []).find((o) => o.id === selectedRide.id) ||
          (bikeOptionsAll || [])[0];
        const bikeFare = matchingBike ? matchingBike.fare : Math.round(selectedRide.fare * 0.45);
        const exactSaving = Math.max(0, selectedRide.fare - bikeFare);
        suggestions.push({
          id: "switch-bike",
          title: matchingBike
            ? `Switch ride from Car to ${matchingBike.name} Bike`
            : "Switch ride from Car to Bike",
          saving: exactSaving,
          detail: `Lowers ride fare from Rs. ${selectedRide.fare} to Rs. ${bikeFare} (saves Rs. ${exactSaving}).`,
          actionType: "switch_bike"
        });
      } else if (rideOptionsAll && rideOptionsAll.length > 1) {
        const cheapestRide = [...rideOptionsAll].sort((a, b) => a.fare - b.fare)[0];
        if (selectedRide && cheapestRide.fare < selectedRide.fare) {
          suggestions.push({
            id: "cheapest-ride",
            title: `Switch to ${cheapestRide.name} (${cheapestRide.vehicleType})`,
            saving: selectedRide.fare - cheapestRide.fare,
            detail: `Lowers ride fare from Rs. ${selectedRide.fare} to Rs. ${cheapestRide.fare}.`,
            actionType: "pick_cheapest_ride"
          });
        }
      }

      if (basket.items.length > 0) {
        const priciest = [...basket.items].sort((a, b) => b.product.price - a.product.price)[0];
        suggestions.push({
          id: "trim-item",
          title: `Remove 1× ${priciest.product.name}`,
          saving: priciest.product.price,
          detail: `Reduces basket by Rs. ${priciest.product.price} (${deficit <= priciest.product.price ? "brings plan within budget" : "closes part of the gap"}).`,
          actionType: "trim_product",
          productId: priciest.product.id
        });
      }
    }

    return {
      ok: true,
      limit,
      rideFare,
      shopSubtotal: basket.subtotal,
      delivery: basket.delivery,
      combinedTotal,
      remaining,
      withinBudget,
      pct,
      suggestions
    };
  }

  function runOrchestrator(query, ctx) {
    const clean = String(query || "").trim();
    if (!clean) {
      return { ok: false, error: "Please describe what you need (e.g., ride, groceries, or budget)." };
    }

    const q = clean.toLowerCase();
    const wantsMobility = /\b(ride|bike|car|indrive|yango|bykea|pickup|drop|uet|liberty|gulberg|johar|travel|commute)\b/.test(q);
    const wantsShopping = /\b(shop|grocer|basket|essentials?|items?|cart|food|milk|eggs|bread|banana|rice|oil|yogurt|tomato|burger|dairy|bakery|breakfast|lunch|dinner|snacks|buy)\b/.test(q);
    const wantsRoads = /\b(road|traffic|block|alert|route|canal|mall|incident|waterlog|congestion)\b/.test(q);
    const wantsBudget = /\b(budget|under|rs\.?|rupees|pkr|cheap|save|cost|afford|limit)\b/.test(q);

    const anySpecific = wantsMobility || wantsShopping || wantsRoads;
    const activeAgents = {
      mobility: wantsMobility || !anySpecific,
      shopping: wantsShopping || !anySpecific,
      roads: wantsRoads || (!anySpecific || wantsMobility),
      budget: wantsBudget || wantsMobility || wantsShopping || !anySpecific
    };

    const budgetMatch = clean.match(/(?:rs\.?|rupees|pkr|under|budget)\s*([\d,]+)/i);
    const targetBudget = budgetMatch ? Math.max(100, Number(budgetMatch[1].replace(/,/g, ""))) : ctx.budgetLimit || 1500;
    const priority = /\bfast(est)?|quick|urgent\b/i.test(clean) ? "fastest" : /\bcheap(est)?|lowest|save\b/i.test(clean) ? "cheapest" : "balanced";
    const vehicle = /\bcar\b/i.test(clean) ? "Car" : "Bike";

    const rideEval = computeRideQuotes(ctx.pickup, ctx.destination, vehicle, priority, ctx.data);
    const chosenRide = rideEval.ok ? rideEval.recommended : null;

    let shopSubtotal = ctx.basket.subtotal;
    let shopNote = "";
    let shopSavings = ctx.basket.potentialSavings;
    let suggestedProducts = [];

    if (activeAgents.shopping) {
      if (ctx.basket.itemCount > 0) {
        shopNote = `${ctx.basket.itemCount} basket item(s) totaling Rs. ${ctx.basket.subtotal}`;
      } else {
        const remainingForShop = Math.max(0, targetBudget - (activeAgents.mobility && chosenRide ? chosenRide.fare : 0) - ctx.data.DELIVERY_FEE);
        let running = 0;
        let altRunning = 0;
        const candidates = ctx.data.PRODUCTS.filter((p) => {
          if (/\bdairy|breakfast\b/i.test(clean)) return p.cat === "Dairy" || p.cat === "Bakery";
          return p.cat !== "Food";
        }).sort((a, b) => a.price - b.price);

        candidates.forEach((p) => {
          if (running + p.price <= remainingForShop && suggestedProducts.length < 4) {
            suggestedProducts.push(p);
            running += p.price;
            altRunning += p.alt;
          }
        });
        shopSubtotal = running;
        shopSavings = Math.max(0, altRunning - running);
        shopNote = suggestedProducts.length
          ? `Suggested ${suggestedProducts.length} essentials (${suggestedProducts.map((p) => p.name).join(", ")}) for Rs. ${running}`
          : "Budget too tight for groceries after ride & delivery";
      }
    }

    const rideCost = activeAgents.mobility && chosenRide ? chosenRide.fare : 0;
    const deliveryCost = activeAgents.shopping && shopSubtotal > 0 ? ctx.data.DELIVERY_FEE : 0;
    const totalCost = rideCost + shopSubtotal + deliveryCost;
    const rideSavings = activeAgents.mobility && chosenRide ? chosenRide.savingsVsHighest : 0;
    const totalSavings = rideSavings + shopSavings;
    const withinBudget = totalCost <= targetBudget;

    const lines = [
      `Coordinated Plan (Simulated Demo · Target Budget: Rs. ${targetBudget})`,
      ""
    ];
    if (activeAgents.mobility && chosenRide) {
      lines.push(`• Mobility Agent: Recommended ${chosenRide.name} (${chosenRide.vehicleType}) at Rs. ${chosenRide.fare}, ETA ${chosenRide.eta} min (${priority} priority; saves Rs. ${rideSavings} vs highest sample quote).`);
    }
    if (activeAgents.shopping) {
      lines.push(`• Shopping Agent: ${shopNote}${deliveryCost ? ` + Rs. ${deliveryCost} sample delivery` : ""}.`);
    }
    if (activeAgents.roads) {
      lines.push(`• Road Agent: ${ctx.incidents.length} unverified/simulated report(s) active (e.g., ${ctx.incidents[0]?.loc || "none"}). Review map before departing.`);
    }
    if (activeAgents.budget) {
      lines.push(`• Budget Agent: Estimated combined cost is Rs. ${totalCost}. ${withinBudget ? `Fits within budget with Rs. ${targetBudget - totalCost} remaining.` : `Exceeds budget by Rs. ${totalCost - targetBudget}; consider Bike or trimming 1 item.`}`);
    }
    lines.push("", "Note: Sample estimates only — no real ride booking or purchase was executed.");

    return {
      ok: true,
      activeAgents,
      targetBudget,
      chosenRide,
      suggestedProducts,
      costs: {
        ride: rideCost,
        shopping: shopSubtotal,
        delivery: deliveryCost,
        total: totalCost,
        estimatedSavings: totalSavings,
        remaining: targetBudget - totalCost,
        withinBudget
      },
      whyRecommended: chosenRide
        ? `${chosenRide.name} gave the best ${priority} score for ${rideEval.route.pickup} → ${rideEval.route.destination}, while store comparison saved Rs. ${shopSavings}.`
        : `Selected items maximize value within your Rs. ${targetBudget} target.`,
      message: lines.join("\n")
    };
  }

  root.RAASTA = root.RAASTA || {};
  root.RAASTA.LOGIC = {
    resolveLocation,
    computeRideQuotes,
    filterProducts,
    calculateBasket,
    validateIncidentInput,
    calculateCombinedBudget,
    runOrchestrator
  };
})(typeof window !== "undefined" ? window : globalThis);
