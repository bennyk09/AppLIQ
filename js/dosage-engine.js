// Prototype-only engine. Data is not validated pesticide-label guidance.
export function calculatePair(cropIndex, pesticideIndex, acres, rules) {
  if (!Number.isFinite(acres) || acres <= 0) throw new Error("Trace at least three field corners first.");
  const rule = rules[`${cropIndex}-${pesticideIndex}`];
  if (!rule) {
    return { compatible: false, score: 0, concentrateMin: 0, concentrateMax: 0, waterLitres: 0, tanks: 0 };
  }
  const concentrateMin = Number(rule.concentrateMlPerAcreMin) * acres;
  const concentrateMax = Number(rule.concentrateMlPerAcreMax) * acres;
  const waterLitres = Number(rule.waterLitresPerAcre) * acres;
  return {
    compatible: true,
    score: Number(rule.prototypeScore) || 0,
    concentrateMin, concentrateMax, waterLitres,
    tanks: Math.ceil(waterLitres / 15)
  };
}
