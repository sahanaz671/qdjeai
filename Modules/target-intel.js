if (typeof window.logModuleError === "function") {
  window.logModuleError("DEBUG:target-intel.js", "Script started");
}

(function () {
  const AIRLINE_PREFIXES = {
    DRK: "Drukair (Royal Bhutan Airlines)",
    AIC: "Air India",
    AIE: "Air India Express",
    IGO: "IndiGo",
    SEJ: "SpiceJet",
    AKJ: "Akasa Air",
    BBC: "Biman Bangladesh Airlines",
    RBA: "Royal Brunei Airlines",
    SIA: "Singapore Airlines",
    THA: "Thai Airways",
    UAE: "Emirates",
    QTR: "Qatar Airways",
    BAW: "British Airways",
    FDX: "FedEx Express",
    UPS: "UPS Airlines"
  };

  const SAT_PROFILES = {
    ISS: {
      operator: "NASA / Roscosmos / International Partners",
      summary: "Low-Earth-orbit research station (~400 km altitude) visible as a bright moving star.",
      image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/04/International_Space_Station_after_undocking_of_STS-132.jpg/320px-International_Space_Station_after_undocking_of_STS-132.jpg"
    },
    STARLINK: {
      operator: "SpaceX",
      summary: "Low-Earth-orbit broadband communications constellation.",
      image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/Starlink_satellites_in_orbit.jpg/320px-Starlink_satellites_in_orbit.jpg"
    },
    NOAA: {
      operator: "NOAA",
      summary: "Weather and environmental monitoring polar-orbiting satellite.",
      image: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/NOAA-20_artist_concept.jpg/320px-NOAA-20_artist_concept.jpg"
    }
  };

  const intelCache = {};

  function guessAirlineFromCallsign(callsign) {
    const clean = (callsign || "").trim().toUpperCase();
    const prefix = clean.slice(0, 3);
    return AIRLINE_PREFIXES[prefix] || "Commercial / Unlisted Operator";
  }

  function matchSatelliteProfile(name) {
    const upper = (name || "").toUpperCase();
    if (upper.includes("ISS") || upper.includes("ZARYA")) return SAT_PROFILES.ISS;
    if (upper.includes("STARLINK")) return SAT_PROFILES.STARLINK;
    if (upper.includes("NOAA")) return SAT_PROFILES.NOAA;
    return {
      operator: "Orbital Catalog (NORAD TLE)",
      summary: "Tracked Earth-orbiting spacecraft with live azimuth/elevation arc.",
      image: ""
    };
  }

  async function enrichAircraft(item) {
    const key = `ac_${item.id}_${item.shortLabel}`;
    if (intelCache[key]) return intelCache[key];

    const fallback = {
      operator: guessAirlineFromCallsign(item.shortLabel),
      extraRoute: item.route || "Route data pending",
      aircraftDetail: item.name,
      image: ""
    };

    try {
      const hexClean = String(item.id || "").trim().toLowerCase();
      if (/^[0-9a-f]{6}$/.test(hexClean)) {
        const res = await fetch(`https://hexdb.io/api/v1/aircraft/${hexClean}`);
        if (res.ok) {
          const info = await res.json();
          const owner = (info.RegisteredOwners || "").trim();
          const typeName = (info.Type || info.ICAOTypeCode || "").trim();
          const reg = (info.Registration || "").trim();
          if (owner) fallback.operator = owner;
          const parts = [typeName, reg ? `(${reg})` : ""].filter(Boolean);
          if (parts.length) fallback.aircraftDetail = `${item.shortLabel} • ${parts.join(" ")}`;
        }
      }
    } catch (_) {}

    intelCache[key] = fallback;
    return fallback;
  }

  function injectIntelIntoCards() {
    if (!Array.isArray(window.allDetectedItems)) return;
    const cards = document.querySelectorAll("#results .card[data-id]");

    cards.forEach(async (card) => {
      if (card.querySelector(".omega-intel-box")) return;
      const id = card.dataset.id;
      const item = window.allDetectedItems.find(x => String(x.id) === String(id));
      if (!item) return;

      const box = document.createElement("div");
      box.className = "omega-intel-box";
      box.style.cssText = "margin-top:8px;padding-top:8px;border-top:1px dashed rgba(0,255,65,0.28);font-size:0.7rem;display:flex;gap:8px;align-items:flex-start;";

      if (item.kind === "sat") {
        const satInfo = matchSatelliteProfile(item.name);
        box.innerHTML = `
          ${satInfo.image ? `<img src="${satInfo.image}" alt="${item.name}" style="width:64px;height:44px;object-fit:cover;border-radius:4px;border:1px solid var(--green-dim);flex-shrink:0;" onerror="this.style.display='none'">` : ""}
          <div>
            <div><strong>OPERATOR:</strong> ${satInfo.operator}</div>
            <div style="opacity:0.85;margin-top:2px;">${satInfo.summary}</div>
          </div>
        `;
        card.appendChild(box);
      } else {
        const acInfo = await enrichAircraft(item);
        if (card.querySelector(".omega-intel-box")) return;
        box.innerHTML = `
          <div>
            <div><strong>AIRLINE / OWNER:</strong> ${acInfo.operator}</div>
            <div style="opacity:0.85;margin-top:2px;"><strong>CRAFT:</strong> ${acInfo.aircraftDetail}</div>
          </div>
        `;
        card.appendChild(box);
      }
    });
  }

  const origRenderAllUI = window.renderAllUI;
  if (typeof origRenderAllUI === "function") {
    window.renderAllUI = function (...args) {
      origRenderAllUI.apply(this, args);
      try {
        injectIntelIntoCards();
      } catch (err) {
        if (typeof window.logModuleError === "function") {
          window.logModuleError("Modules/target-intel.js", err.message || "Card enrichment error");
        }
      }
    };
    if (Array.isArray(window.allDetectedItems) && window.allDetectedItems.length) {
      injectIntelIntoCards();
    }
  }
})();
