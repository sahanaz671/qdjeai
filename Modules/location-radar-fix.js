(function () {
  const SILIGURI_FALLBACK = { lat: 26.7271, lon: 88.3953, source: "SILIGURI-SECTOR-FALLBACK" };

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function bearingDeg(lat1, lon1, lat2, lon2) {
    const y = Math.sin(((lon2 - lon1) * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180);
    const x =
      Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
      Math.sin((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.cos(((lon2 - lon1) * Math.PI) / 180);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }

  async function resolveBestLocation() {
    if (window.omegaUserLoc && typeof window.omegaUserLoc.lat === "number") {
      return window.omegaUserLoc;
    }
    if (navigator.geolocation) {
      const gpsLoc = await new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              lat: pos.coords.latitude,
              lon: pos.coords.longitude,
              source: "GPS"
            }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
        );
      });
      if (gpsLoc) {
        window.omegaUserLoc = gpsLoc;
        return gpsLoc;
      }
    }
    window.omegaUserLoc = SILIGURI_FALLBACK;
    return SILIGURI_FALLBACK;
  }

  async function fetchNearbyAdsb(lat, lon, radiusKm = 160) {
    const urls = [
      `https://api.adsb.lol/v2/lat/${lat.toFixed(4)}/lon/${lon.toFixed(4)}/dist/${Math.round(radiusKm * 0.539957)}`,
      `https://opendata.opensky-network.org/api/states/all?lamin=${(lat - 1.5).toFixed(2)}&lomin=${(lon - 1.5).toFixed(2)}&lamax=${(lat + 1.5).toFixed(2)}&lomax=${(lon + 1.5).toFixed(2)}`
    ];

    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) continue;
        const data = await res.json();

        if (Array.isArray(data.ac)) {
          return data.ac
            .filter((p) => typeof p.lat === "number" && typeof p.lon === "number")
            .map((p) => {
              const distKm = haversineKm(lat, lon, p.lat, p.lon);
              const az = Math.round(bearingDeg(lat, lon, p.lat, p.lon));
              const altFt = typeof p.alt_baro === "number" ? Math.round(p.alt_baro) : 0;
              const spdKmh = typeof p.gs === "number" ? Math.round(p.gs * 1.852) : 0;
              const cs = (p.flight || p.hex || "AIRCRAFT").trim();
              const typeCode = p.t ? `[${p.t.trim()}]` : "";
              return {
                id: String(p.hex || cs).toLowerCase(),
                kind: "jet",
                typeLabel: "COMMERCIAL JET",
                shortLabel: cs,
                name: `${cs} ${typeCode}`.trim(),
                distKm,
                distText: `${distKm.toFixed(1)} KM`,
                distOnly: `${distKm.toFixed(1)} KM`,
                azimuth: az,
                look: `AZ ${az}°`,
                speedAlt: `${spdKmh} KM/H • ${altFt.toLocaleString()} FT`,
                route: "ROUTE: LIVE ADS-B FEED",
                timeStatus: distKm < 35 ? "NEARBY / OVERHEAD WINDOW" : "LIVE SECTOR TRACK"
              };
            });
        }

        if (Array.isArray(data.states)) {
          return data.states
            .filter((s) => typeof s[6] === "number" && typeof s[5] === "number")
            .map((s) => {
              const sLat = s[6];
              const sLon = s[5];
              const distKm = haversineKm(lat, lon, sLat, sLon);
              const az = Math.round(bearingDeg(lat, lon, sLat, sLon));
              const cs = String(s[1] || s[0] || "AIRCRAFT").trim();
              const altFt = typeof s[7] === "number" ? Math.round(s[7] * 3.28084) : 0;
              const spdKmh = typeof s[9] === "number" ? Math.round(s[9] * 3.6) : 0;
              return {
                id: String(s[0] || cs).trim().toLowerCase(),
                kind: "jet",
                typeLabel: "COMMERCIAL JET",
                shortLabel: cs,
                name: cs,
                distKm,
                distText: `${distKm.toFixed(1)} KM`,
                distOnly: `${distKm.toFixed(1)} KM`,
                azimuth: az,
                look: `AZ ${az}°`,
                speedAlt: `${spdKmh} KM/H • ${altFt.toLocaleString()} FT`,
                route: "ROUTE: LIVE OPENSKY FEED",
                timeStatus: distKm < 35 ? "NEARBY / OVERHEAD WINDOW" : "LIVE SECTOR TRACK"
              };
            });
        }
      } catch (_) {
        // Try next backup source
      }
    }
    return [];
  }

  async function mergeNearbyFlights() {
    const loc = await resolveBestLocation();
    const extraFlights = await fetchNearbyAdsb(loc.lat, loc.lon, 160);
    if (!extraFlights.length) return;

    const existing = Array.isArray(window.allDetectedItems) ? window.allDetectedItems : [];
    const seenIds = new Set(existing.map((item) => String(item.id).toLowerCase()));
    let added = false;

    for (const flight of extraFlights) {
      if (!seenIds.has(flight.id)) {
        seenIds.add(flight.id);
        existing.push(flight);
        added = true;
      }
    }

    if (added) {
      window.allDetectedItems = existing;
      if (typeof window.renderAllUI === "function") {
        window.renderAllUI();
      }
    }
  }

  window.addEventListener("load", () => {
    setTimeout(mergeNearbyFlights, 1500);
    setInterval(mergeNearbyFlights, 20000);
  });
})();
