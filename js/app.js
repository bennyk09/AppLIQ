import { CROPS, PESTICIDES } from "./config.js";
import { initMap } from "./map.js";
import { initQrScanner } from "./qr-scanner.js";
import { calculatePair } from "./dosage-engine.js";
import { initDashboard, showPrediction } from "./dashboard.js";

async function startApp() {
  initDashboard();
  let acres = 0;
  let rules;

  try {
    const response = await fetch("./data/compatibility.json");
    if (!response.ok) throw new Error("Could not load compatibility.json");
    rules = await response.json();
  } catch (error) {
    console.error(error);
    window.alert("Could not load project data. Run with a local web server or GitHub Pages; do not open index.html directly.");
    return;
  }

  try {
    initMap({ onAreaChange: value => { acres = value; } });
  } catch (error) {
    console.error(error);
    window.alert(error.message);
    return;
  }

  initQrScanner();

  document.getElementById("aiForm").addEventListener("submit", event => {
    event.preventDefault();
    const cropValue = document.getElementById("crop").value;
    const pestValue = document.getElementById("pest").value;
    if (cropValue === "" || pestValue === "") {
      window.alert("Please select both a crop and a pesticide."); return;
    }
    if (!Number.isFinite(acres) || acres <= 0) {
      window.alert("Mark at least three corners on the map to measure your field."); return;
    }

    const cropIndex = Number(cropValue);
    const pesticideIndex = Number(pestValue);
    const start = performance.now();
    try {
      const result = calculatePair(cropIndex, pesticideIndex, acres, rules);
      showPrediction({
        crop: CROPS[cropIndex], pesticide: PESTICIDES[pesticideIndex], acres, result,
        elapsedMs: Math.max(0.1, performance.now() - start)
      });
    } catch (error) {
      window.alert(error.message);
    }
  });
}

startApp();
