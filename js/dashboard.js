import { MAX_LOGS } from "./config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getDatabase, ref, onValue, set } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-database.js";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDy3LDw6Aoi_YTQfumJhCfDXj95HzmjrkY",
  authDomain: "appliq-daeb1.firebaseapp.com",
  projectId: "appliq-daeb1",
  storageBucket: "appliq-daeb1.firebasestorage.app",
  messagingSenderId: "935050677202",
  appId: "1:935050677202:web:02165aaee8c2e6e5a1960b",
  measurementId: "G-92LVPK7D7H"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

let records = [];
let total = 0;
let incompatible = 0;
let alertTimer = null;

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

  // --- NEW: PUSH CALCULATED DATA TO FIREBASE FOR HARDWARE ---
  if (result.compatible) {
    const targetRef = ref(db, 'target_mix');
    set(targetRef, {
      concentrate: parseFloat(result.concentrateMin.toFixed(1)),
      water: parseFloat(result.waterLitres.toFixed(1)),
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

  // 1. Listen to live hardware telemetry
  const telemetryRef = ref(db, 'telemetry');
  onValue(telemetryRef, (snapshot) => {
    const data = snapshot.val();
    
    if (!data) {
      statusBadge.textContent = "Waiting for data...";
      statusBadge.className = "badge b-no";
      return;
    }

    statusBadge.textContent = "Live Connected";
    statusBadge.className = "badge b-ok";

    const hwTemp = document.getElementById("hwTemp");
    const hwHum = document.getElementById("hwHum");
    const hwFlow = document.getElementById("hwFlow");
    const hwVol = document.getElementById("hwVol");
    const hwTilt = document.getElementById("hwTilt");
    const hwRelay = document.getElementById("hwRelay");

    if (hwTemp && data.temp !== undefined) hwTemp.textContent = `${data.temp.toFixed(1)} °C`;
    if (hwHum && data.hum !== undefined) hwHum.textContent = `${data.hum.toFixed(1)} %`;
    if (hwFlow && data.flow !== undefined) hwFlow.textContent = `${data.flow.toFixed(3)} L/min`;
    if (hwVol && data.vol !== undefined) hwVol.textContent = `${data.vol.toFixed(3)} L`;

    if (hwTilt && data.tilt) {
      hwTilt.textContent = data.tilt;
      hwTilt.className = data.tilt === "NORMAL" ? "status-ok" : "status-error";
    }

    if (hwRelay && data.relay) {
      hwRelay.textContent = data.relay;
      hwRelay.className = data.relay === "ON" ? "status-ok" : "status-neutral";
    }
  }, (error) => {
    console.error("Firebase read error:", error);
    statusBadge.textContent = "Connection Error";
    statusBadge.className = "badge b-no";
  });

  // 2. Listen to what the hardware acknowledged receiving
  const targetRef = ref(db, 'target_mix');
  onValue(targetRef, (snapshot) => {
    const data = snapshot.val();
    if (data) {
      const hwTargetConc = document.getElementById("hwTargetConc");
      const hwTargetWater = document.getElementById("hwTargetWater");
      const hwTargetTanks = document.getElementById("hwTargetTanks");

      if (hwTargetConc) hwTargetConc.textContent = `${data.concentrate} ml`;
      if (hwTargetWater) hwTargetWater.textContent = `${data.water} L`;
      if (hwTargetTanks) hwTargetTanks.textContent = `${data.tanks} tanks`;
    }
  });
}