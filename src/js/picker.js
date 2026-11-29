/* inDrive-style trip picker: tap/drag pins, GPS location, and address search.
 * Geocoding: OpenStreetMap Nominatim (public). Its usage policy allows max 1 request/second,
 * so every call goes through a small throttle and search only runs on explicit submit. */
(function (root) {
  const NOMINATIM = "https://nominatim.openstreetmap.org";
  const LAHORE_VIEWBOX = "74.10,31.70,74.60,31.30"; // bias results to Lahore, still allow all of Pakistan

  let map = null;
  let pins = { pickup: null, destination: null };
  let mode = "pickup";
  let onPickHandler = null;

  // ---- 1 request/second throttle for Nominatim ----
  let lastCall = 0;
  async function throttledFetch(url) {
    const wait = Math.max(0, lastCall + 1100 - Date.now());
    lastCall = Date.now() + wait;
    if (wait) await new Promise((r) => setTimeout(r, wait));
    const resp = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    if (!resp.ok) throw new Error(`Address service returned HTTP ${resp.status}`);
    return resp.json();
  }

  function shortLabel(displayName) {
    return String(displayName || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3)
      .join(", ");
  }

  async function search(text) {
    const q = String(text || "").trim();
    if (q.length < 3) throw new Error("Type at least 3 characters to search.");
    const url = `${NOMINATIM}/search?format=jsonv2&limit=5&countrycodes=pk&viewbox=${LAHORE_VIEWBOX}&q=${encodeURIComponent(q)}`;
    const results = await throttledFetch(url);
    return (results || []).map((r) => ({
      label: shortLabel(r.display_name),
      full: r.display_name,
      lat: Number(r.lat),
      lng: Number(r.lon)
    }));
  }

  async function reverse(lat, lng) {
    try {
      const url = `${NOMINATIM}/reverse?format=jsonv2&zoom=17&lat=${lat}&lon=${lng}`;
      const r = await throttledFetch(url);
      if (r && r.display_name) return shortLabel(r.display_name);
    } catch (_e) {
      /* fall back to coordinates below */
    }
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  }

  function locate() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("This browser does not support location."));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
        (err) => {
          const msg =
            err.code === 1
              ? "Location permission denied. Allow location in your browser settings, or tap the map."
              : err.code === 3
                ? "Location request timed out. Try again or tap the map."
                : "Could not get your location. Tap the map instead.";
          reject(new Error(msg));
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
      );
    });
  }

  function pinIcon(kind) {
    return root.L.divIcon({
      className: "",
      html: `<div class="trip-pin trip-pin-${kind}"><span>${kind === "pickup" ? "A" : "B"}</span></div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 30]
    });
  }

  function init(onPick) {
    onPickHandler = onPick;
    const container = document.getElementById("pickerMap");
    if (!container) return false;
    if (!root.L) {
      container.innerHTML =
        '<div class="map-fallback"><strong>Map unavailable</strong><span>Leaflet could not load. Type locations in the form below instead.</span></div>';
      return false;
    }
    if (map) {
      setTimeout(() => map.invalidateSize(), 60);
      return true;
    }
    container.innerHTML = "";
    map = root.L.map("pickerMap").setView([31.52, 74.35], 12);
    root.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 19
    }).addTo(map);
    map.on("click", (e) => {
      if (onPickHandler) onPickHandler(mode, { lat: e.latlng.lat, lng: e.latlng.lng });
    });
    setTimeout(() => map.invalidateSize(), 60);
    return true;
  }

  function setPin(kind, point) {
    if (!map || !root.L) return;
    if (!point) {
      if (pins[kind]) {
        pins[kind].remove();
        pins[kind] = null;
      }
      return;
    }
    if (!pins[kind]) {
      pins[kind] = root.L.marker([point.lat, point.lng], { icon: pinIcon(kind), draggable: true }).addTo(map);
      pins[kind].on("dragend", () => {
        const ll = pins[kind].getLatLng();
        if (onPickHandler) onPickHandler(kind, { lat: ll.lat, lng: ll.lng });
      });
    } else {
      pins[kind].setLatLng([point.lat, point.lng]);
    }
    pins[kind].bindTooltip(point.label || (kind === "pickup" ? "Pickup" : "Destination"));
  }

  function setPoints(pickup, destination) {
    setPin("pickup", pickup);
    setPin("destination", destination);
    if (!map) return;
    const pts = [pickup, destination].filter(Boolean).map((p) => [p.lat, p.lng]);
    if (pts.length === 2) map.fitBounds(pts, { padding: [40, 40], maxZoom: 15 });
    else if (pts.length === 1) map.setView(pts[0], 15);
  }

  function setMode(next) {
    mode = next === "destination" ? "destination" : "pickup";
  }

  function getMode() {
    return mode;
  }

  root.RAASTA = root.RAASTA || {};
  root.RAASTA.PICKER = { init, search, reverse, locate, setPoints, setMode, getMode };
})(window);
