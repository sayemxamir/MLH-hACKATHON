/* Leaflet + OpenStreetMap Road Intelligence module */
(function (root) {
  let mapInstance = null;
  let markerLayer = null;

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

      marker.bindPopup(
        `<strong>${inc.type}</strong><br>${inc.loc}<br><small>${inc.status} · ${inc.severity}</small>`
      );
      marker.on("click", () => {
        if (typeof onSelectIncident === "function") onSelectIncident(inc.id);
      });
    });

    setTimeout(() => {
      if (mapInstance) mapInstance.invalidateSize();
    }, 80);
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
  root.RAASTA.MAP = { initOrUpdateMap, focusIncident, resetView };
})(window);
