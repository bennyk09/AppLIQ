import { MAX_LOGS } from "./config.js";

let records = [];
let total = 0;
let incompatible = 0;
let alertTimer = null;

function setAlert(active) {
  const pill = document.getElementById("ledPill");
  const text = document.getElementById("ledTxt");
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
  document.getElementById("kTotal").textContent = String(total);
  document.getElementById("kAlert").textContent = String(incompatible);
  const body = document.getElementById("logBody");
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
  document.getElementById("clear-logs").addEventListener("click", () => {
    records = []; total = 0; incompatible = 0; setAlert(false); renderLogs();
  });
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
}
