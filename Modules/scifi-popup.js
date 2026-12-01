(function () {
  if (document.getElementById("omegaScifiModal")) return;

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
    AT72: "64–78 seats (Regional turboprop)",
    DH8D: "68–90 seats (Regional turboprop)"
  };

  const SATELLITE_PROFILES = [
    {
      match: /ISS|ZARYA|STATION/i,
      country: "Multi-National (US, Russia, Japan, Europe, Canada)",
      launch: "Nov 20, 1998 (Zarya module)",
      fact: "Orbits Earth roughly every 90 minutes at ~27,600 km/h while hosting rotating crews in low Earth orbit."
    },
    {
      match: /STARLINK/i,
      country: "United States (SpaceX)",
      launch: "2019–Present (Constellation batches)",
      fact: "Uses laser inter-satellite links and low-altitude orbits to cut latency for broadband coverage."
    },
    {
      match: /NOAA|METOP|GOES/i,
      country: "United States / Europe",
      launch: "Varies by satellite series",
      fact: "Monitors atmospheric temperature, moisture, and severe weather patterns to support forecasting."
    }
  ];

  function extractTypeCode(item) {
    const raw = `${item.name || ""} ${item.shortLabel || ""}`;
    const match = raw.match(/\[([A-Z0-9]{3,4})\]/i);
    return match ? match[1].toUpperCase() : "";
  }

  function getCapacityEstimate(item) {
    if (item.kind !== "jet" && item.kind !== "aircraft") {
      return "N/A (Uncrewed / Orbital object)";
    }
    const code = extractTypeCode(item);
    if (code && AIRCRAFT_CAPACITY[code]) return AIRCRAFT_CAPACITY[code];
    if (/A38|B74|B77|B78|A35|A33/i.test(code)) return "~250–500+ seats (Estimated widebody class)";
    if (/A32|A20|A21|A31|B73|B38|E19|CRJ/i.test(code)) return "~100–220 seats (Estimated narrowbody class)";
    return "Est. Varies by configuration (Type unlisted)";
  }

  function getSatelliteOrigin(item) {
    const label = `${item.name || ""} ${item.shortLabel || ""} ${item.typeLabel || ""}`;
    const found = SATELLITE_PROFILES.find(p => p.match.test(label));
    if (found) {
      return {
        origin: `${found.country} • Launch: ${found.launch}`,
        fact: found.fact
      };
    }
    return {
      origin: "Origin / Launch Date: Catalog match pending (Tracked via orbital pass)",
      fact: "Satellites trade fuel for orbital speed—staying aloft by falling around Earth's curve at high velocity."
    };
  }

  function getInterestingLines(item, isSatellite) {
    if (isSatellite) {
      return getSatelliteOrigin(item).fact;
    }
    const code = extractTypeCode(item);
    const speedAlt = item.speedAlt || "live telemetry";
    return `Transponder target ${item.shortLabel || item.id} (${code || "AIRCRAFT"}) reporting ${speedAlt}. High-altitude commercial/sector flights balance fuel burn, jet streams, and air-corridor spacing.`;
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
      position: relative;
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
      <div class="omega-edex-hero">
        <img id="omegaEdexImg" class="omega-edex-img" alt="Target visual" onerror="this.style.display='none'">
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

  window.openOmegaTargetPopup = function (targetId) {
    const items = Array.isArray(window.allDetectedItems) ? window.allDetectedItems : [];
    const item = items.find(x => String(x.id) === String(targetId));
    if (!item) return;

    const isSatellite = item.kind === "sat" || item.kind === "satellite" || /SAT/i.test(String(item.typeLabel || ""));
    const card = document.querySelector(`#results .card[data-id="${CSS.escape(String(item.id))}"]`);
    const intelText = card && card.querySelector(".omega-intel-box")
      ? card.querySelector(".omega-intel-box").innerText.trim()
      : "";
    const cardImg = card ? card.querySelector(".omega-intel-box img") : null;

    const imgEl = document.getElementById("omegaEdexImg");
    const hexClean = String(item.id || "").trim().toLowerCase();
    const fallbackAcImg = /^[0-9a-f]{6}$/.test(hexClean)
      ? `https://hexdb.io/api/v2/aircraft/${hexClean}/image/thumbnail`
      : "";
    const chosenImg = (cardImg && cardImg.getAttribute("src")) || fallbackAcImg;

    if (chosenImg) {
      imgEl.src = chosenImg;
      imgEl.style.display = "block";
    } else {
      imgEl.style.display = "none";
    }

    const routeOrOrigin = isSatellite
      ? getSatelliteOrigin(item).origin
      : (item.route || "ROUTE: UNLISTED / EN ROUTE");
    const timingEta = item.timeStatus || "TIMING / ETA: LIVE TRACKING";
    const capacity = getCapacityEstimate(item);
    const interestingNote = getInterestingLines(item, isSatellite);

    document.getElementById("omegaEdexHeader").textContent = `EDEX-UI // ${item.typeLabel || "TARGET"}`;
    document.getElementById("omegaEdexTitle").textContent = item.name || item.shortLabel;
    document.getElementById("omegaEdexSub").textContent = `${routeOrOrigin} • ${timingEta}`;

    document.getElementById("omegaEdexGrid").innerHTML = `
      <div class="omega-edex-cell"><div class="omega-edex-lbl">ROUTE / ORIGIN</div><div class="omega-edex-val">${routeOrOrigin}</div></div>
      <div class="omega-edex-cell"><div class="omega-edex-lbl">TIMING / ETA</div><div class="omega-edex-val">${timingEta}</div></div>
      <div class="omega-edex-cell"><div class="omega-edex-lbl">PASSENGER CAPACITY</div><div class="omega-edex-val">${capacity}</div></div>
      <div class="omega-edex-cell"><div class="omega-edex-lbl">SPEED & ALTITUDE</div><div class="omega-edex-val">${item.speedAlt || "--"}</div></div>
    `;

    document.getElementById("omegaEdexLog").textContent =
      `> MOUNTING TARGET TELEMETRY [${item.shortLabel || item.id}]...\n` +
      `> SKY / DIST: ${item.look || "--"} | ${item.distText || item.distOnly || "--"}\n` +
      `> BRIEFING: ${interestingNote}\n` +
      (intelText ? `> CARD INTEL:\n${intelText}` : `> NO EXTRA CARD INTEL`);

    modal.classList.add("open");
  };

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
      } catch (err) {
        if (typeof window.logModuleError === "function") {
          window.logModuleError("Modules/scifi-popup.js", err.message || "Popup button error");
        }
      }
    };
    addPopupButtons();
  }
})();
