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
    // A point picked on the map / via GPS: { label, lat, lng }
    if (query && typeof query === "object") {
      const lat = Number(query.lat);
      const lng = Number(query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      return {
        label: String(query.label || `${lat.toFixed(4)}, ${lng.toFixed(4)}`),
        lat,
        lng,
        zone: "pinned"
      };
    }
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

  /**
   * opts.roadKm / opts.roadMin: real road distance & free-flow time (from OSRM) for this exact trip.
   * Without them, distance is straight-line × 1.3 (a common urban detour factor) and marked approximate.
   */
  function computeRideQuotes(pickup, destination, rideType, priority, data, opts) {
    const fromLoc = resolveLocation(pickup, data.LOCATIONS);
    const toLoc = resolveLocation(destination, data.LOCATIONS);
    if (!fromLoc || !toLoc) {
      return { ok: false, error: "Please enter both a pickup location and a destination." };
    }
    if (fromLoc.label.toLowerCase() === toLoc.label.toLowerCase() || haversineKm(fromLoc, toLoc) < 0.1) {
      return { ok: false, error: "Pickup and destination cannot be the same location." };
    }

    const road = opts && Number.isFinite(opts.roadKm) && opts.roadKm > 0 ? opts : null;
    const distKm = road ? Math.max(1, road.roadKm) : Math.max(1.5, Math.min(60, haversineKm(fromLoc, toLoc) * 1.3));
    const vehicles = data.VEHICLES || {
      Bike: { key: "bike", label: "Bike", speedKmh: 24 },
      Car: { key: "car", label: "Economy car", speedKmh: 20 }
    };
    const vehicle = vehicles[rideType] || vehicles.Bike;
    const vehicleKey = vehicle.key;
    const durationMin = road && Number.isFinite(road.roadMin)
      ? Math.max(2, Math.round(road.roadMin))
      : Math.max(4, Math.round((distKm / vehicle.speedKmh) * 60));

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
          vehicleLabel: vehicle.label,
          available: false,
          reason: `${p.name} has no ${vehicle.label} option in this demo`
        });
        return;
      }
      const fare = Math.round(Math.max(spec.min, spec.base + spec.perKm * distKm) / 10) * 10;
      const eta = Math.max(2, Math.round(spec.eta + (distKm > 12 ? 2 : 0)));
      // Negotiable providers (inDrive): suggest an opening offer ~15% below the estimate.
      const offer = p.negotiable
        ? { low: Math.round((fare * 0.85) / 10) * 10, high: fare }
        : null;
      available.push({
        id: p.id,
        name: p.name,
        logo: p.logo,
        url: p.url,
        offer,
        bookingUrl: bookingLink(p, fromLoc, toLoc),
        vehicleType: rideType,
        vehicleLabel: vehicle.label,
        fare,
        eta,
        durationMin,
        distanceKm: Number(distKm.toFixed(1)),
        note: spec.note,
        available: true
      });
    });

    if (!available.length) {
      return { ok: false, error: `No provider offers ${vehicle.label} in this demo. Try another vehicle type.` };
    }

    const maxFare = Math.max(...available.map((x) => x.fare));
    const minFare = Math.min(...available.map((x) => x.fare));
    const maxEta = Math.max(...available.map((x) => x.eta));
    const minEta = Math.min(...available.map((x) => x.eta));

    available.forEach((item) => {
      const fareNorm = maxFare === minFare ? 0 : (item.fare - minFare) / (maxFare - minFare);
      const etaNorm = maxEta === minEta ? 0 : (item.eta - minEta) / (maxEta - minEta);
      item.balanceScore = Number((fareNorm * 0.6 + etaNorm * 0.4).toFixed(3));
      item.savingsVsHighest = maxFare - item.fare;
      item.diffVsCheapest = item.fare - minFare;
    });

    // Single winner per badge: ties broken by the other metric.
    const cheapest = [...available].sort((a, b) => a.fare - b.fare || a.eta - b.eta)[0];
    const fastest = [...available].sort((a, b) => a.eta - b.eta || a.fare - b.fare)[0];
    available.forEach((item) => {
      item.isCheapest = item === cheapest;
      item.isFastest = item === fastest;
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
        durationMin,
        rideType,
        vehicleLabel: vehicle.label,
        priority: sortMode,
        distanceSource: road ? "road" : "approx",
        from: fromLoc,
        to: toLoc,
        approximate: !road && (fromLoc.zone === "custom" || toLoc.zone === "custom")
      },
      options: sorted,
      unavailable,
      recommended: sorted[0] || null,
      cheapest,
      fastest,
      priceSpread: maxFare - minFare
    };
  }

  /**
   * Link that opens the provider. Yango uses the documented Yandex route deep link
   * (https://yandex.com/support/taxi-distr/en/api/deeplinks) with pickup/destination coordinates;
   * inDrive and Bykea have no public deep-link format, so we open their official site/app page.
   */
  function bookingLink(provider, from, to) {
    if (provider.id === "yango" && from && to) {
      const q = [
        `start-lat=${from.lat}`,
        `start-lon=${from.lng}`,
        `end-lat=${to.lat}`,
        `end-lon=${to.lng}`,
        "ref=raasta",
        "appmetrica_tracking_id=25395763362139037"
      ].join("&");
      return { url: `https://3.redirect.appmetrica.yandex.com/route?${q}`, prefilled: true };
    }
    return { url: provider.url, prefilled: false };
  }

  function cleanProductQuery(productName) {
    return String(productName || "").replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
  }

  function darazSearchUrl(productName) {
    return `https://www.daraz.pk/catalog/?q=${encodeURIComponent(cleanProductQuery(productName))}`;
  }

  /** Live search links for one product across all configured stores. */
  function storeSearchLinks(productName, stores) {
    const q = encodeURIComponent(cleanProductQuery(productName));
    return (stores || []).map((s) => ({ id: s.id, name: s.name, url: s.search.replace("{q}", q) }));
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
      if (selectedRide && selectedRide.vehicleType !== "Bike") {
        const matchingBike =
          (bikeOptionsAll || []).find((o) => o.id === selectedRide.id) ||
          (bikeOptionsAll || [])[0];
        const bikeFare = matchingBike ? matchingBike.fare : Math.round(selectedRide.fare * 0.45);
        const exactSaving = Math.max(0, selectedRide.fare - bikeFare);
        suggestions.push({
          id: "switch-bike",
          title: matchingBike
            ? `Switch ride from ${selectedRide.vehicleLabel || "Car"} to ${matchingBike.name} Bike`
            : `Switch ride from ${selectedRide.vehicleLabel || "Car"} to Bike`,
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

  /**
   * Find known locations mentioned in free text, in the order they appear.
   * "from X to Y" / "X to Y" → pickup X, destination Y. One match → treated as destination.
   */
  function extractRouteFromQuery(text, locationsMap) {
    const q = String(text || "").toLowerCase();
    const found = [];
    Object.values(locationsMap || {}).forEach((loc) => {
      const alias = loc.label.toLowerCase().split(/[ ,]/)[0]; // "uet", "liberty", "gulberg", "johar", ...
      const m = new RegExp(`\\b${alias}\\b`).exec(q);
      if (m) found.push({ label: loc.label, index: m.index });
    });
    found.sort((a, b) => a.index - b.index);
    if (found.length >= 2) return { pickup: found[0].label, destination: found[1].label };
    if (found.length === 1) {
      const before = q.slice(0, found[0].index);
      return /\bfrom\s*$|\bat\s*$/.test(before)
        ? { pickup: found[0].label, destination: null }
        : { pickup: null, destination: found[0].label };
    }
    return { pickup: null, destination: null };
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
    const vehicle = /\b(standard|comfort|sedan)\b/i.test(clean) ? "Standard" : /\bcar\b/i.test(clean) ? "Car" : "Bike";

    // Locations named in the request override the current trip.
    const parsed = extractRouteFromQuery(clean, ctx.data.LOCATIONS);
    const tripPickup = parsed.pickup || ctx.pickup;
    const tripDestination = parsed.destination || ctx.destination;
    const sameTripAsMap =
      resolveLocation(tripPickup, ctx.data.LOCATIONS).label === resolveLocation(ctx.pickup, ctx.data.LOCATIONS).label &&
      resolveLocation(tripDestination, ctx.data.LOCATIONS).label === resolveLocation(ctx.destination, ctx.data.LOCATIONS).label;

    const rideEval = computeRideQuotes(tripPickup, tripDestination, vehicle, priority, ctx.data, sameTripAsMap ? ctx.roadOpts : undefined);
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
    if (activeAgents.mobility && !rideEval.ok) {
      lines.push(`• Mobility Agent: ${rideEval.error}`);
    }
    if (activeAgents.mobility && chosenRide) {
      lines.push(`• Mobility Agent: ${rideEval.route.pickup} → ${rideEval.route.destination} (~${rideEval.route.distanceKm} km). Recommended ${chosenRide.name} (${chosenRide.vehicleLabel || chosenRide.vehicleType}) at Rs. ${chosenRide.fare}, pickup in ${chosenRide.eta} min (${priority} priority; saves Rs. ${rideSavings} vs highest sample quote).`);
    }
    if (activeAgents.shopping) {
      lines.push(`• Shopping Agent: ${shopNote}${deliveryCost ? ` + Rs. ${deliveryCost} sample delivery` : ""}.`);
    }
    if (activeAgents.roads) {
      if (ctx.routeAssessment && ctx.routeAssessment.ok && sameTripAsMap) {
        lines.push(`• Road Agent: ${ctx.routeAssessment.explanation} (checked against OSRM road routes).`);
      } else {
        lines.push(`• Road Agent: ${ctx.incidents.length} unverified/simulated report(s) active (e.g., ${ctx.incidents[0]?.loc || "none"}). Open Road Intelligence and run "Check route" to test them against real road routes.`);
      }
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

  /* ---------- Road Agent: route vs incident assessment ---------- */

  const SEVERITY_WEIGHT = { High: 3, Moderate: 2, Low: 1 };

  // Distance (km) from point p to segment a-b, using a local flat projection (fine at city scale).
  function pointToSegmentKm(p, a, b) {
    const kmPerDegLat = 110.574;
    const kmPerDegLng = 111.32 * Math.cos((p.lat * Math.PI) / 180);
    const ax = (a.lng - p.lng) * kmPerDegLng;
    const ay = (a.lat - p.lat) * kmPerDegLat;
    const bx = (b.lng - p.lng) * kmPerDegLng;
    const by = (b.lat - p.lat) * kmPerDegLat;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    return Math.sqrt(cx * cx + cy * cy);
  }

  function distanceToRouteKm(point, coords) {
    if (!coords || coords.length === 0) return Infinity;
    if (coords.length === 1) return pointToSegmentKm(point, coords[0], coords[0]);
    let best = Infinity;
    for (let i = 0; i < coords.length - 1; i++) {
      const d = pointToSegmentKm(point, coords[i], coords[i + 1]);
      if (d < best) best = d;
    }
    return best;
  }

  /**
   * routes: [{ coords: [{lat,lng}], distanceKm, durationMin }]
   * Returns per-route incident hits and the lowest-risk route (ties → shortest time).
   */
  function assessRouteIncidents(routes, incidents, thresholdKm) {
    const limit = typeof thresholdKm === "number" ? thresholdKm : 0.35;
    if (!Array.isArray(routes) || routes.length === 0) {
      return { ok: false, error: "No routes to assess." };
    }

    const assessed = routes.map((route, index) => {
      const hits = (incidents || []).filter((inc) => distanceToRouteKm(inc, route.coords) <= limit);
      const riskScore = hits.reduce((sum, inc) => sum + (SEVERITY_WEIGHT[inc.severity] || 1), 0);
      return {
        index,
        distanceKm: route.distanceKm,
        durationMin: route.durationMin,
        hits,
        riskScore
      };
    });

    const ranked = [...assessed].sort(
      (a, b) => a.riskScore - b.riskScore || a.durationMin - b.durationMin
    );
    const best = ranked[0];
    const primary = assessed[0];

    let explanation;
    if (primary.hits.length === 0) {
      explanation = "No reported incidents within 350 m of the main route.";
    } else if (best.index === 0) {
      explanation = `The main route passes ${primary.hits.length} reported incident(s), but no alternative avoids them with lower risk.`;
    } else {
      const extra = Math.round(best.durationMin - primary.durationMin);
      const names = primary.hits.map((h) => `${h.type} at ${h.loc}`).join(", ");
      explanation =
        `Main route passes ${names}. Alternative ${best.index} ` +
        (best.hits.length === 0 ? "avoids all reported incidents" : `has a lower risk score (${best.riskScore} vs ${primary.riskScore})`) +
        (extra > 0 ? ` for about ${extra} extra minute(s).` : extra < 0 ? ` and is about ${Math.abs(extra)} minute(s) faster.` : " at about the same time.");
    }

    return {
      ok: true,
      routes: assessed,
      recommendedIndex: best.index,
      primaryAffected: primary.hits.length > 0,
      explanation
    };
  }

  /* ---------- Home dashboard recommendation ---------- */

  function buildDashboardInsight(rideEval, basket, budgetEval, routeAssessment) {
    if (!rideEval || !rideEval.ok) {
      return {
        title: "Add a valid route",
        text: "Enter a pickup and destination to get a recommendation.",
        savings: basket ? basket.potentialSavings : 0
      };
    }
    const cheap = rideEval.cheapest;
    const rideSaving = rideEval.priceSpread;
    const shopSaving = basket ? basket.potentialSavings : 0;
    const parts = [
      `${cheap.name} ${cheap.vehicleLabel || cheap.vehicleType} is the cheapest at Rs. ${cheap.fare}` +
        (rideSaving > 0 ? `, Rs. ${rideSaving} less than the most expensive quote.` : ".")
    ];
    if (rideEval.fastest && rideEval.fastest.id !== cheap.id) {
      parts.push(`${rideEval.fastest.name} arrives fastest (${rideEval.fastest.eta} min).`);
    }
    if (routeAssessment && routeAssessment.ok) {
      parts.push(routeAssessment.explanation);
    }
    if (budgetEval && budgetEval.ok) {
      parts.push(
        budgetEval.withinBudget
          ? `Your plan fits the budget with Rs. ${budgetEval.remaining} left.`
          : `Your plan is Rs. ${Math.abs(budgetEval.remaining)} over budget. Open Smart Budget for swaps.`
      );
    }
    return {
      title: `Take ${cheap.name} · ${cheap.vehicleLabel || cheap.vehicleType}`,
      text: parts.join(" "),
      savings: rideSaving + shopSaving
    };
  }

  root.RAASTA = root.RAASTA || {};
  root.RAASTA.LOGIC = {
    assessRouteIncidents,
    distanceToRouteKm,
    buildDashboardInsight,
    extractRouteFromQuery,
    bookingLink,
    darazSearchUrl,
    storeSearchLinks,
    resolveLocation,
    computeRideQuotes,
    filterProducts,
    calculateBasket,
    validateIncidentInput,
    calculateCombinedBudget,
    runOrchestrator
  };
})(typeof window !== "undefined" ? window : globalThis);
