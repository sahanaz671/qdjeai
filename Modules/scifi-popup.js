(function () {
  if (document.getElementById("omegaScifiModal")) return;

  const cache = new Map();

  const AIRCRAFT_CAPACITY = {
    A20N: "150–186 seats (Narrowbody twinjet)",
    A21N: "180–220 seats (Extended narrowbody)",
    A319: "124–156 seats (Short/medium narrowbody)",
    A320: "150–180 seats (Standard narrowbody)",
    A321: "185–220 seats (High-density narrowbody)",
    A339: "260–300+ seats (Widebody long-haul)",
    A359: "300–350 seats (Long-range widebody)",
    B738: "162–189 seats (Classic narrowbody)",
    B38M: "162–210 seats (MAX narrowbody)",
    B77W: "350–396 seats (Heavy twin widebody)",
    B789: "250–290+ seats (Dreamliner widebody)",
    E35L: "12–16 passengers (Executive business jet)",
    GLEX: "13–19 passengers (Ultra-long-range business jet)",
    AT72: "64–78 seats (Regional turboprop)",
    DH8D: "68–90 seats (Regional turboprop)"
  };

  const CALLSIGN_OPERATORS = {
    AXB: "Air India Express (AXB)",
    IGO: "IndiGo (IGO)",
    AIC: "Air India (AIC)",
    SEJ: "SpiceJet (SEJ)",
    AKJ: "Akasa Air (AKJ)"
  };

  const ORBITAL_PROFILES = [
    {
      match: /MIDORI\s*II|ADEOS-?II/i,
      origin: "Japan (JAXA / NASDA) • Launched Dec 14, 2002",
      fact: "Earth observation satellite launched on an H-IIA rocket.\nStudied ocean winds, sea surface color, and ozone."
    },
    {
      match: /\bSL-3\s*R\/B\b/i,
      origin: "Soviet Union / Russia • Vostok-2M / Tsiklon-3 Stage",
      fact: "Spent upper stage / rocket body tracked in low Earth orbit.\nFollows a high-inclination pass arc across mid-latitudes."
    },
    {
      match: /ISS|ZARYA|STATION/i,
      origin: "Multi-National • Launched Nov 20, 1998",
      fact: "Orbits Earth roughly every 90 minutes in low Earth orbit.\nSupports continuous crewed research and station operations."
    },
    {
      match: /STARLINK/i,
      origin: "United States (SpaceX) • Launched 2019–Present",
      fact: "Flies in low Earth orbit to reduce communication delay.\nUses inter-satellite laser links across the constellation."
    },
    {
      match: /ATLAS CENTAUR|CENTAUR/i,
      origin: "United States (ULA / Convair) • Upper Stage / R/B",
      fact: "High-energy upper stage left in orbit after payload release.\nTracked along its orbital path without active propulsion."
    }
  ];

  function extractHex(item) {
    const h = String(item.id || "").trim().toLowerCase();
    return /^[0-9a-f]{6}$/.test(h) ? h : "";
  }

  function extractCallsign(item) {
    const raw = String(item.shortLabel || item.name || "").trim().toUpperCase();
    const token = raw.split(/\s+/)[0];
    return /^[A-Z]{2,3}\d+[A-Z0-9]*$/.test(token) ? token : "";
  }

  function extractTypeCode(item) {
    const raw = `${item.name || ""} ${item.shortLabel || ""}`;
    const m = raw.match(/\[([A-Z0-9]{3,4})\]/i);
    return m ? m[1].toUpperCase() : "";
  }

  function getCapacity(item) {
    if (item.kind !== "jet" && item.kind !== "aircraft") return "N/A (Orbital / Uncrewed)";
    const code = extractTypeCode(item);
    if (code && AIRCRAFT_CAPACITY[code]) return AIRCRAFT_CAPACITY[code];
    if (/GLEX|E35L|GL5T|GL7T|F900|CL35|C56X/i.test(code)) return "8–19 seats (Business jet)";
    if (/A38|B74|B77|B78|A35|A33/i.test(code)) return "~250–500+ seats (Widebody)";
    if (/A32|A20|A21|A31|B73|B38|E19|CRJ/i.test(code)) return "~100–220 seats (Narrowbody)";
    return "Est. Varies by cabin layout";
  }

  function getOrbitalInfo(item) {
    const text = `${item.name || ""} ${item.shortLabel || ""} ${item.typeLabel || ""}`;
    const hit = ORBITAL_PROFILES.find(p => p.match.test(text));
    if (hit) return hit;
    if (/R\/B|ROCKET/i.test(text)) {
      return {
        origin: "Rocket Body (R/B) • Spent Launch Stage",
        fact: "Upper rocket stage remaining in orbit after payload release.\nTracks along orbital path without active propulsion."
      };
    }
    return {
      origin: "Orbital Object • Catalog match pending",
      fact: "Maintains orbit through high horizontal speed around Earth.\nVisible or detectable during scheduled pass windows."
    };
  }

  function getBriefing(item, isSat) {
    if (isSat) return getOrbitalInfo(item).fact;
    const code = extractTypeCode(item);
    if (/GLEX|E35L|GL5T|GL7T|F900|CL35|C56X/i.test(code)) {
      return "Executive jets often fly direct point-to-point sectors.\nHigher cruise ceilings help avoid lower traffic congestion.";
    }
    return "Commercial sectors follow structured air corridors.\nTransponder replies refresh speed, track, and altitude live.";
  }

  async function safeFetchJson(url) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
      clearTimeout(timer);
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  async function fetchLiveIntel(item) {
    const hex = extractHex(item);
    const callsign = extractCallsign(item);
    const key = `${hex}|${callsign}`;
    if (!key.replace(/\|/g, "")) return null;
    if (cache.has(key)) return cache.get(key);

    const result = { route: "", operator: "", image: "" };

    if (callsign) {
      const rJson = await safeFetchJson(`https://hexdb.io/api/v2/routes/icao/${encodeURIComponent(callsign)}`);
      if (rJson && typeof rJson.route === "string" && rJson.route.trim()) {
        result.route = `ROUTE: ${rJson.route.trim()}`;
      }
    }

    if (hex) {
      const q = callsign ? `?callsign=${encodeURIComponent(callsign)}` : "";
      const aJson = await safeFetchJson(`https://api.adsbdb.com/v0/aircraft/${encodeURIComponent(hex)}${q}`);
      const ac = aJson && aJson.response && aJson.response.aircraft;
      const fr = aJson && aJson.response && aJson.response.flightroute;
      if (ac && ac.registered_owner) result.operator = String(ac.registered_owner).trim();
      if (ac && ac.url_photo) result.image = String(ac.url_photo).trim();
      if (!result.route && fr && fr.origin && fr.destination) {
        const o = fr.origin.iata_code || fr.origin.icao_code || "";
        const d = fr.destination.iata_code || fr.destination.icao_code || "";
        if (o && d) result.route = `ROUTE: ${o} -> ${d}`;
      }
    }

    cache.set(key, result);
    return result;
  }

  const style = document.createElement("style");
  style.textContent = `
    .omega-popup-btn {
      background: rgba(0, 240, 255, 0.12);
      color: #00f0ff;
      border: 1px solid #00f0ff;
      border-radius: 5px;
      padding: 4px 8px;
      font-family: "Courier New", Courier, monospace;
      font-size: 0.66rem;
      font-weight: bold;
      cursor: pointer;
    }
    #omegaScifiModal {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 9999;
      background: rgba(0, 8, 6, 0.88);
      backdrop-filter: blur(6px);
      padding: 16px;
      overflow-y: auto;
      font-family: "Courier New", Courier, monospace;
      color: #00ff41;
    }
    #omegaScifiModal.open { display: flex; align-items: center; justify-content: center; }
    .omega-edex-frame {
      width: 100%;
      max-width: 520px;
      background: rgba(2, 18, 10, 0.96);
      border: 1px solid #00f0ff;
      box-shadow: 0 0 28px rgba(0, 240, 255, 0.25), inset 0 0 18px rgba(0, 255, 65, 0.12);
      border-radius: 10px;
      padding: 14px;
    }
    .omega-edex-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px dashed rgba(0, 240, 255, 0.45);
      padding-bottom: 8px;
      margin-bottom: 10px;
      font-size: 0.76rem;
      font-weight: bold;
      color: #00f0ff;
    }
    .omega-edex-close {
      background: rgba(255, 59, 48, 0.2);
      color: #ff8a80;
      border: 1px solid #ff3b30;
      border-radius: 4px;
      padding: 3px 8px;
      font-family: inherit;
      font-size: 0.7rem;
      font-weight: bold;
      cursor: pointer;
    }
    .omega-scan-bar {
      display: none;
      align-items: center;
      gap: 8px;
      margin-bottom: 10px;
      padding: 6px 8px;
      border-radius: 6px;
      border: 1px solid rgba(0, 240, 255, 0.4);
      background: rgba(0, 240, 255, 0.08);
      font-size: 0.68rem;
      color: #7df9ff;
    }
    .omega-scan-bar.active { display: flex; }
    .omega-spinner {
      width: 12px;
      height: 12px;
      border: 2px solid rgba(0, 240, 255, 0.25);
      border-top-color: #00f0ff;
      border-radius: 50%;
      animation: omegaSpin 0.8s linear infinite;
      flex-shrink: 0;
    }
    @keyframes omegaSpin { to { transform: rotate(360deg); } }
    .omega-edex-hero {
      display: flex;
      gap: 10px;
      align-items: center;
      margin-bottom: 10px;
    }
    .omega-edex-img {
      width: 92px;
      height: 64px;
      object-fit: cover;
      border-radius: 6px;
      border: 1px solid #00ff41;
      background: #000;
      flex-shrink: 0;
    }
    .omega-edex-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      font-size: 0.72rem;
      margin-bottom: 10px;
    }
    .omega-edex-cell {
      background: rgba(0, 255, 65, 0.05);
      border: 1px solid rgba(0, 255, 65, 0.22);
      border-radius: 6px;
      padding: 7px;
    }
    .omega-edex-lbl { font-size: 0.58rem; color: #00f0ff; opacity: 0.85; }
    .omega-edex-val { font-weight: bold; margin-top: 2px; color: #d8ffe2; }
    .omega-geek-log {
      background: #000502;
      border: 1px solid rgba(0, 255, 65, 0.35);
      border-radius: 6px;
      padding: 8px;
      font-size: 0.66rem;
      color: #7dff9e;
      max-height: 130px;
      overflow-y: auto;
      white-space: pre-line;
    }
  `;
  document.head.appendChild(style);

  const modal = document.createElement("div");
  modal.id = "omegaScifiModal";
  modal.innerHTML = `
    <div class="omega-edex-frame" onclick="event.stopPropagation()">
      <div class="omega-edex-top">
        <span id="omegaEdexHeader">EDEX-UI // TARGET DOSSIER</span>
        <button class="omega-edex-close" id="omegaEdexClose">✕ CLOSE</button>
      </div>
      <div class="omega-scan-bar" id="omegaScanBar">
        <span class="omega-spinner"></span>
        <span id="omegaScanText">FETCHING TELEMETRY & ROUTE DATA...</span>
      </div>
      <div class="omega-edex-hero">
        <img id="omegaEdexImg" class="omega-edex-img" alt="Target visual">
        <div>
          <div id="omegaEdexTitle" style="font-size:0.98rem;font-weight:bold;color:#fff;">--</div>
          <div id="omegaEdexSub" style="font-size:0.7rem;color:#ffb000;margin-top:2px;">--</div>
        </div>
      </div>
      <div class="omega-edex-grid" id="omegaEdexGrid"></div>
      <div class="omega-geek-log" id="omegaEdexLog"></div>
    </div>
  `;
  document.body.appendChild(modal);

  function closeModal() {
    modal.classList.remove("open");
  }
  modal.addEventListener("click", closeModal);
  document.getElementById("omegaEdexClose").addEventListener("click", closeModal);

  function renderModalContent(item, live) {
    const isSat = item.kind === "sat" || item.kind === "satellite" || /SAT|ORBIT/i.test(String(item.typeLabel || ""));
    const card = document.querySelector(`#results .card[data-id="${CSS.escape(String(item.id))}"]`);
    const intelText = card && card.querySelector(".omega-intel-box") ? card.querySelector(".omega-intel-box").innerText : "";
    const cardImg = card ? card.querySelector(".omega-intel-box img") : null;

    const imgEl = document.getElementById("omegaEdexImg");
    imgEl.onerror = function () { imgEl.style.display = "none"; };

    const hex = extractHex(item);
    const imgSrc = (live && live.image) || (cardImg && cardImg.getAttribute("src")) || (hex ? `https://hexdb.io/api/v2/aircraft/${hex}/image/thumbnail` : "");
    if (imgSrc) {
      imgEl.src = imgSrc;
      imgEl.style.display = "block";
    } else {
      imgEl.style.display = "none";
    }

    const prefixMatch = String(item.shortLabel || item.name || "").toUpperCase().match(/^([A-Z]{3})\d/);
    const prefixOp = prefixMatch && CALLSIGN_OPERATORS[prefixMatch[1]];
    const cardOpMatch = intelText.match(/AIRLINE\s*\/\s*OWNER:\s*([^\n]+)/i);
    const cardOp = cardOpMatch ? cardOpMatch[1].trim() : "";

    const operatorLabel = isSat
      ? getOrbitalInfo(item).origin
      : ((live && live.operator) || (cardOp && !/unlisted/i.test(cardOp) ? cardOp : "") || prefixOp || "Unlisted Operator");

    const routeLabel = isSat
      ? getOrbitalInfo(item).origin
      : ((live && live.route) || item.route || "ROUTE: UNLISTED / EN ROUTE");

    const timingLabel = item.timeStatus || "TIMING / ETA: LIVE TRACKING";
    const capacityLabel = getCapacity(item);

    document.getElementById("omegaEdexHeader").textContent = `EDEX-UI // ${item.typeLabel || "TARGET"}`;
    document.getElementById("omegaEdexTitle").textContent = item.name || item.shortLabel;
    document.getElementById("omegaEdexSub").textContent = `${operatorLabel} • ${timingLabel}`;

    document.getElementById("omegaEdexGrid").innerHTML = `
      <div class="omega-edex-cell"><div class="omega-edex-lbl">ROUTE / ORIGIN</div><div class="omega-edex-val">${routeLabel}</div></div>
      <div class="omega-edex-cell"><div class="omega-edex-lbl">TIMING / ETA</div><div class="omega-edex-val">${timingLabel}</div></div>
      <div class="omega-edex-cell"><div class="omega-edex-lbl">PASSENGER CAPACITY</div><div class="omega-edex-val">${capacityLabel}</div></div>
      <div class="omega-edex-cell"><div class="omega-edex-lbl">OPERATOR / INTEL</div><div class="omega-edex-val">${operatorLabel}</div></div>
    `;

    document.getElementById("omegaEdexLog").textContent =
      `> TARGET: ${item.shortLabel || item.id} (${item.speedAlt || "N/A"})\n` +
      `${getBriefing(item, isSat)}`;
  }

  window.openOmegaTargetPopup = async function (targetId) {
    try {
      const items = Array.isArray(window.allDetectedItems) ? window.allDetectedItems : [];
      const item = items.find(x => String(x.id) === String(targetId));
      if (!item) return;

      const scanBar = document.getElementById("omegaScanBar");
      renderModalContent(item, null);
      if (scanBar) scanBar.classList.add("active");
      modal.classList.add("open");

      const minWait = new Promise(resolve => setTimeout(resolve, 1200));
      const [live] = await Promise.all([fetchLiveIntel(item), minWait]);

      if (modal.classList.contains("open")) {
        renderModalContent(item, live);
        if (scanBar) scanBar.classList.remove("active");
      }
    } catch (_) {
      const scanBar = document.getElementById("omegaScanBar");
      if (scanBar) scanBar.classList.remove("active");
    }
  };

  function prefetchScanTargets() {
    const items = Array.isArray(window.allDetectedItems) ? window.allDetectedItems : [];
    items.slice(0, 5).forEach(item => {
      if (item && (item.kind === "jet" || item.kind === "aircraft")) {
        fetchLiveIntel(item);
      }
    });
  }

  function addPopupButtons() {
    document.querySelectorAll("#results .card[data-id]").forEach(card => {
      const topBar = card.querySelector(".card-top");
      if (!topBar || topBar.querySelector(".omega-popup-btn")) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "omega-popup-btn";
      btn.textContent = "⚡ INTEL POP-UP";
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        window.openOmegaTargetPopup(card.dataset.id);
      });
      topBar.appendChild(btn);
    });
  }

  const prevRender = window.renderAllUI;
  if (typeof prevRender === "function") {
    window.renderAllUI = function (...args) {
      prevRender.apply(this, args);
      try {
        addPopupButtons();
        prefetchScanTargets();
      } catch (err) {
        if (typeof window.logModuleError === "function") {
          window.logModuleError("Modules/scifi-popup.js", err.message || "Popup module error");
        }
      }
    };
    addPopupButtons();
  }
})();
