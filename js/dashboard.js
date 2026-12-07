import { MAX_LOGS } from "./config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getDatabase, ref, onValue, set } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDy3LDw6Aoi_YTQfumJhCfDXj95HzmjrkY",
  authDomain: "appliq-daeb1.firebaseapp.com",
  projectId: "appliq-daeb1",
  storageBucket: "appliq-daeb1.firebasestorage.app",
  messagingSenderId: "935050677202",
  appId: "1:935050677202:web:02165aaee8c2e6e5a1960b",
  measurementId: "G-92LVPK7D7H"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

let records = [];
let total = 0;
let incompatible = 0;
let alertTimer = null;

let latestVolUsed = 0;
let latestTotalTarget = 0;

function setAlert(active) {
  const pill = document.getElementById("ledPill");
  const text = document.getElementById("ledTxt");
  if (!pill || !text) return;
  if (alertTimer) window.clearTimeout(alertTimer);
  if (active) {
    pill.className = "pill alert";
    text.textContent = "Alert: INCOMPATIBLE";
    alertTimer = window.setTimeout(() => {
      pill.className = "pill"; text.textContent = "Alert Standby";
    }, 10000);
  } else {
    pill.className = "pill"; text.textContent = "Alert Standby";
  }
}

function formatRange(min, max) {
  return Math.abs(max - min) < 0.01 ? `${min.toFixed(1)} ml` : `${min.toFixed(1)} – ${max.toFixed(1)} ml`;
}

function renderLogs() {
  const kTotal = document.getElementById("kTotal");
  const kAlert = document.getElementById("kAlert");
  if (kTotal) kTotal.textContent = String(total);
  if (kAlert) kAlert.textContent = String(incompatible);

  const body = document.getElementById("logBody");
  if (!body) return;

  body.replaceChildren();
  if (!records.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 8; cell.className = "muted-cell"; cell.textContent = "No evaluations recorded yet.";
    row.append(cell); body.append(row); return;
  }
  records.forEach(record => {
    const row = document.createElement("tr");
    [record.time, record.crop, record.pesticide, record.acres.toFixed(2),
      `${record.score.toFixed(1)}%`, record.concentrate, record.water].forEach(value => {
      const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
    });
    const cell = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = `badge ${record.compatible ? "b-ok" : "b-no"}`;
    badge.textContent = record.compatible ? "COMPATIBLE" : "INCOMPATIBLE";
    cell.append(badge); row.append(cell); body.append(row);
  });
}

export function initDashboard() {
  const clearBtn = document.getElementById("clear-logs");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      records = []; total = 0; incompatible = 0; setAlert(false); renderLogs();
    });
  }

  // Initialize Reset Button
  const resetBtn = document.getElementById("resetFlowBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", async () => {
      const confirmReset = confirm("Are you sure you want to reset the flow volume to 0.000 L?");
      if (!confirmReset) return;

      resetBtn.disabled = true;
      resetBtn.textContent = "Sending Reset...";
      
      try {
        // Send reset command with current timestamp to Firebase
        await set(ref(db, 'commands/reset_flow'), Date.now());
        
        // Optimistic UI update
        latestVolUsed = 0;
        updateProgressUI();
        document.getElementById("hwVol").textContent = "0.000 L";
        
        resetBtn.textContent = "✅ Reset Successful";
        setTimeout(() => {
          resetBtn.textContent = "🔄 Reset Flow Volume";
          resetBtn.disabled = false;
        }, 2000);
      } catch (err) {
        console.error("Reset failed:", err);
        alert("Failed to send reset command. Check internet connection.");
        resetBtn.textContent = "🔄 Reset Flow Volume";
        resetBtn.disabled = false;
      }
    });
  }

  initFirebaseTelemetry();
}

export function showPrediction({ crop, pesticide, acres, result, elapsedMs }) {
  document.getElementById("emptyMsg").hidden = true;
  document.getElementById("outPanel").hidden = false;
  document.getElementById("verdictBox").className = `verdict ${result.compatible ? "ok" : "no"}`;
  document.getElementById("verdictTxt").textContent = result.compatible
    ? "Compatible prototype pair" : "Incompatible pair — do not apply";
  document.getElementById("verdictPct").textContent = `${result.score.toFixed(1)}%`;
  document.getElementById("mPct").textContent = `${result.score.toFixed(1)}%`;
  const fill = document.getElementById("mFill");
  fill.className = `fill ${result.compatible ? "" : "no"}`;
  fill.style.width = `${Math.max(0, Math.min(100, result.score))}%`;

  document.getElementById("oConc").textContent = result.compatible
    ? formatRange(result.concentrateMin, result.concentrateMax) : "Not calculated";
  document.getElementById("oWater").textContent = result.compatible
    ? `${result.waterLitres.toFixed(1)} L` : "Not calculated";
  document.getElementById("oTanks").textContent = result.compatible
    ? `${result.tanks} tanks` : "Not calculated";
  document.getElementById("oLat").textContent = `Calculation time: ${elapsedMs.toFixed(2)} ms`;

  if (!result.compatible) { incompatible += 1; setAlert(true); }
  total += 1;
  records.unshift({
    time: new Date().toLocaleTimeString(), crop, pesticide, acres,
    score: result.score, concentrate: result.compatible ? formatRange(result.concentrateMin, result.concentrateMax) : "—",
    water: result.compatible ? `${result.waterLitres.toFixed(1)} L` : "—",
    compatible: result.compatible
  });
  if (records.length > MAX_LOGS) records.pop();
  renderLogs();

  // --- PUSH CALCULATED DATA TO FIREBASE ---
  if (result.compatible) {
    const totalLiters = result.waterLitres + (result.concentrateMin / 1000);
    
    const targetRef = ref(db, 'target_mix');
    set(targetRef, {
      concentrate: parseFloat(result.concentrateMin.toFixed(1)),
      water: parseFloat(result.waterLitres.toFixed(1)),
      total: parseFloat(totalLiters.toFixed(3)),
      tanks: result.tanks,
      timestamp: Date.now()
    }).then(() => {
      console.log("Target mix sent to hardware.");
    }).catch(err => {
      console.error("Error sending target mix:", err);
    });
  }
}

// =====================================================
// FIREBASE LIVE TELEMETRY LISTENER
// =====================================================
function initFirebaseTelemetry() {
  const statusBadge = document.getElementById("firebaseStatus");
  if (!statusBadge) return;

  onValue(ref(db, 'telemetry'), (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      statusBadge.textContent = "Waiting for data...";
      statusBadge.className = "badge b-no";
      return;
    }

    statusBadge.textContent = "Live Connected";
    statusBadge.className = "badge b-ok";

    if (data.temp !== undefined) document.getElementById("hwTemp").textContent = `${data.temp.toFixed(1)} °C`;
    if (data.hum !== undefined) document.getElementById("hwHum").textContent = `${data.hum.toFixed(1)} %`;
    if (data.flow !== undefined) document.getElementById("hwFlow").textContent = `${data.flow.toFixed(3)} L/min`;
    if (data.vol !== undefined) {
      document.getElementById("hwVol").textContent = `${data.vol.toFixed(3)} L`;
      latestVolUsed = data.vol;
      updateProgressUI();
    }

    const hwTilt = document.getElementById("hwTilt");
    if (hwTilt && data.tilt) {
      hwTilt.textContent = data.tilt;
      hwTilt.className = data.tilt === "NORMAL" ? "status-ok" : "status-error";
    }

    const hwRelay = document.getElementById("hwRelay");
    if (hwRelay && data.relay) {
      hwRelay.textContent = data.relay;
      hwRelay.className = data.relay === "ON" ? "status-ok" : "status-neutral";
    }
  });

  onValue(ref(db, 'target_mix'), (snapshot) => {
    const data = snapshot.val();
    if (data) {
      if (data.concentrate !== undefined) document.getElementById("hwTargetConc").textContent = `${data.concentrate} ml`;
      if (data.water !== undefined) document.getElementById("hwTargetWater").textContent = `${data.water} L`;
      if (data.total !== undefined) {
        document.getElementById("hwTargetTotal").textContent = `${data.total} L`;
        latestTotalTarget = data.total;
        updateProgressUI();
      }
    }
  });
}

function updateProgressUI() {
  const txt = document.getElementById("hwProgressTxt");
  const bar = document.getElementById("hwProgressBar");
  if (!txt || !bar) return;

  txt.textContent = `${latestVolUsed.toFixed(3)} / ${latestTargetTotal().toFixed(1)} L`;
  
  if (latestTotalTarget > 0) {
    let pct = (latestVolUsed / latestTotalTarget) * 100;
    pct = Math.min(100, Math.max(0, pct));
    bar.style.width = `${pct}%`;
  } else {
    bar.style.width = "0%";
  }
}

function latestTargetTotal() {
  return latestTotalTarget;
}