/* Leaflet + OpenStreetMap Road Intelligence module */
(function (root) {
  let mapInstance = null;
  let markerLayer = null;

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function markerColor(severity) {
    if (severity === "High") return "#b91c1c";
    if (severity === "Moderate") return "#b45309";
    return "#1d4ed8";
  }

  function initOrUpdateMap(incidents, onSelectIncident) {
    const container = document.getElementById("map");
    if (!container) return;

    if (!root.L) {
      container.innerHTML =
        '<div class="map-fallback"><strong>Map Library Unavailable</strong><span>Leaflet could not load (offline environment). Incident list and submission still work normally.</span></div>';
      return;
    }

    if (!mapInstance) {
      container.innerHTML = "";
      mapInstance = root.L.map("map").setView([31.535, 74.345], 12);
      root.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19
      }).addTo(mapInstance);
      markerLayer = root.L.layerGroup().addTo(mapInstance);
    }

    markerLayer.clearLayers();
    incidents.forEach((inc) => {
      const color = markerColor(inc.severity);
      const marker = root.L.circleMarker([inc.lat, inc.lng], {
        radius: 9,
        color,
        weight: 2,
        fillColor: color,
        fillOpacity: 0.78
      }).addTo(markerLayer);

      // Escape: loc/type come from user-submitted reports.
      marker.bindPopup(
        `<strong>${esc(inc.type)}</strong><br>${esc(inc.loc)}<br><small>${esc(inc.status)} · ${esc(inc.severity)}</small>`
      );
      marker.on("click", () => {
        if (typeof onSelectIncident === "function") onSelectIncident(inc.id);
      });
    });

    setTimeout(() => {
      if (mapInstance) mapInstance.invalidateSize();
    }, 80);
  }

  const OSRM_URL = "https://router.project-osrm.org/route/v1/driving/";
  let tripLayer = null;

  /**
   * Fetch real road routes (with alternatives) from the public OSRM demo server.
   * Durations are free-flow estimates: OSRM has no live traffic data.
   */
  async function fetchRoutes(from, to) {
    const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
    const url = `${OSRM_URL}${coords}?alternatives=true&overview=full&geometries=geojson`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!resp.ok) throw new Error(`Routing service returned HTTP ${resp.status}`);
    const json = await resp.json();
    if (json.code !== "Ok" || !Array.isArray(json.routes) || !json.routes.length) {
      throw new Error("Routing service found no route between these points.");
    }
    return json.routes.slice(0, 3).map((r) => ({
      coords: r.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      distanceKm: Number((r.distance / 1000).toFixed(1)),
      durationMin: Math.max(1, Math.round(r.duration / 60))
    }));
  }

  function showTrip(from, to, routes, recommendedIndex) {
    if (!mapInstance || !root.L) return;
    if (!tripLayer) tripLayer = root.L.layerGroup().addTo(mapInstance);
    tripLayer.clearLayers();

    (routes || []).forEach((route, i) => {
      const isBest = i === recommendedIndex;
      const line = root.L.polyline(
        route.coords.map((c) => [c.lat, c.lng]),
        isBest
          ? { color: "#65a30d", weight: 6, opacity: 0.9 }
          : { color: "#64748b", weight: 4, opacity: 0.6, dashArray: "8 8" }
      ).addTo(tripLayer);
      line.bindTooltip(
        `${i === 0 ? "Main route" : "Alternative " + i}${isBest ? " (recommended)" : ""} · ${route.distanceKm} km · ~${route.durationMin} min`
      );
      if (isBest) line.bringToFront();
    });

    const pin = (pt, label, color) =>
      root.L.circleMarker([pt.lat, pt.lng], {
        radius: 8, color: "#0f172a", weight: 2, fillColor: color, fillOpacity: 1
      })
        .bindTooltip(label, { permanent: true, direction: "top", offset: [0, -8] })
        .addTo(tripLayer);
    pin(from, "Pickup", "#a3e635");
    pin(to, "Destination", "#ffffff");

    mapInstance.invalidateSize();
    const all = [[from.lat, from.lng], [to.lat, to.lng]];
    (routes || []).forEach((r) => r.coords.forEach((c) => all.push([c.lat, c.lng])));
    mapInstance.fitBounds(all, { padding: [30, 30] });
  }

  function clearTrip() {
    if (tripLayer) tripLayer.clearLayers();
  }

  function isReady() {
    return Boolean(mapInstance);
  }

  function focusIncident(inc) {
    if (!mapInstance || !inc) return;
    mapInstance.setView([inc.lat, inc.lng], 14, { animate: true });
  }

  function resetView() {
    if (!mapInstance) return;
    mapInstance.setView([31.535, 74.345], 12, { animate: true });
  }

  root.RAASTA = root.RAASTA || {};
  root.RAASTA.MAP = { initOrUpdateMap, focusIncident, resetView, fetchRoutes, showTrip, clearTrip, isReady };
})(window);
