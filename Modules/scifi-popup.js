(function () {
  if (document.getElementById("omegaScifiModal")) return;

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
      max-width: 500px;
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
      max-height: 92px;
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

    document.getElementById("omegaEdexHeader").textContent = `EDEX-UI // ${item.typeLabel || "TARGET"}`;
    document.getElementById("omegaEdexTitle").textContent = item.name || item.shortLabel;
    document.getElementById("omegaEdexSub").textContent = item.route || "LIVE TELEMETRY";

    document.getElementById("omegaEdexGrid").innerHTML = `
      <div class="omega-edex-cell"><div class="omega-edex-lbl">SKY POSITION</div><div class="omega-edex-val">${item.look || "--"}</div></div>
      <div class="omega-edex-cell"><div class="omega-edex-lbl">DISTANCE</div><div class="omega-edex-val">${item.distText || item.distOnly || "--"}</div></div>
      <div class="omega-edex-cell"><div class="omega-edex-lbl">HEADING / ARC</div><div class="omega-edex-val">${item.headingText || "--"}</div></div>
      <div class="omega-edex-cell"><div class="omega-edex-lbl">SPEED & ALTITUDE</div><div class="omega-edex-val">${item.speedAlt || "--"}</div></div>
    `;

    document.getElementById("omegaEdexLog").textContent =
      `> MOUNTING TARGET TELEMETRY [${item.shortLabel}]...\n` +
      `> STATUS: ${item.timeStatus || "ACTIVE"}\n` +
      (intelText ? `> INTEL:\n${intelText}` : `> NO EXTRA CATALOG INTEL`);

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
