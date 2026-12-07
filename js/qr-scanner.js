import { PESTICIDES } from "./config.js";

function resolvePesticideIndex(raw) {
  const value = String(raw || "").trim();
  const upper = value.toUpperCase();
  const match = upper.match(/PEST[:=\\-\\s]*([0-4])\\b/);
  if (match) return Number(match[1]);
  if (/^[0-4]$/.test(upper)) return Number(upper);
  return PESTICIDES.findIndex(name => upper.includes(name.toUpperCase()));
}

export function initQrScanner() {
  const status = document.getElementById("qrStatus");
  const cameraInput = document.getElementById("camInput");
  const fileInput = document.getElementById("fileInput");

  async function scan(file) {
    if (!file) return;
    status.className = "qr-status";
    status.textContent = "Reading QR image...";
    try {
      if (!window.jsQR) throw new Error("QR decoder failed to load. Check your internet connection.");
      const bitmap = await createImageBitmap(file);
      const canvas = document.getElementById("qrCanvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close?.();
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      const code = window.jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: "attemptBoth" });
      if (!code) throw new Error("QR not detected. Try a clear, flat, well-lit image.");
      const index = resolvePesticideIndex(code.data);
      if (index < 0) throw new Error(`QR content not recognized: ${code.data}`);
      document.getElementById("pest").value = String(index);
      status.className = "qr-status ok";
      status.textContent = `Scanned: ${PESTICIDES[index]}`;
    } catch (error) {
      status.className = "qr-status err";
      status.textContent = error.message || "Unable to read this QR image.";
    }
  }
  cameraInput.addEventListener("change", () => { scan(cameraInput.files?.[0]); cameraInput.value = ""; });
  fileInput.addEventListener("change", () => { scan(fileInput.files?.[0]); fileInput.value = ""; });
}
