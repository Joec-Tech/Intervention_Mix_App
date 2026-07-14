const POPULATION = 3665130;
const MOSQUITO_POPULATION = 15 * POPULATION;

const PARAMS = {
  muM: 30 / 42,
  muH: 1 / (70 * 12),
  lambdaH: 2.17 * POPULATION / (100 * 12),
  gammaH: 30 / 10,
  thetaSmc: 1.0,
  xiSmc: 30 / 28,
  alphaH: 5.8727747724199215,
  deltaH: 0.266552216,
  betaH: 7.62025925,
  betaM: 11.10040838,
  sigmaH: 0.36740775,
  sigmaM: 6.51275813,
  amp: 0.13912279,
  omega: 0.61276577,
  phi: 4.94906684
};

PARAMS.lambdaM = PARAMS.muM * MOSQUITO_POPULATION;

const INITIAL_STATE = [
  300295.3455870501,
  3298617.0,
  25660.35639452424,
  38675.0,
  1882.2980184251483,
  54123108.16426387,
  70748.16741284482,
  783093.6683232895,
  38675.0
];

const PREDEFINED_SCENARIOS = [
  { name: "Baseline", LLIN: 0.63, IRS: 0.0, L: 0.0, EMS: 0.0 },
  { name: "LLIN 63%, IRS 10%, L 10%", LLIN: 0.63, IRS: 0.1, L: 0.1, EMS: 0.0 },
  { name: "LLIN 63%, IRS 20%, L 20%", LLIN: 0.63, IRS: 0.2, L: 0.2, EMS: 0.0 },
  { name: "LLIN 63%, IRS 30%, L 15%", LLIN: 0.63, IRS: 0.3, L: 0.15, EMS: 0.0 },
  { name: "LLIN 70%, IRS 10%, L 10%", LLIN: 0.7, IRS: 0.1, L: 0.1, EMS: 0.0 },
  { name: "LLIN 80%, IRS 20%, L 20%", LLIN: 0.8, IRS: 0.2, L: 0.2, EMS: 0.0 }
];

const PRESETS = {
  baseline: { LLIN: 63, IRS: 0, L: 0, EMS: 0 },
  moderate: { LLIN: 63, IRS: 10, L: 10, EMS: 0 },
  high: { LLIN: 80, IRS: 20, L: 20, EMS: 0 },
  max: { LLIN: 100, IRS: 100, L: 100, EMS: 0 }
};

const els = {
  llinSlider: document.getElementById("llinSlider"),
  irsSlider: document.getElementById("irsSlider"),
  larvicideSlider: document.getElementById("larvicideSlider"),
  emsSlider: document.getElementById("emsSlider"),

  llinValue: document.getElementById("llinValue"),
  irsValue: document.getElementById("irsValue"),
  larvicideValue: document.getElementById("larvicideValue"),
  emsValue: document.getElementById("emsValue"),

  warning: document.getElementById("coverageWarning"),

  costLLIN: document.getElementById("costLLIN"),
  costIRS: document.getElementById("costIRS"),
  costL: document.getElementById("costL"),
  costEMS: document.getElementById("costEMS"),

  casesKpi: document.getElementById("casesKpi"),
  casesChange: document.getElementById("casesChange"),
  avertedKpi: document.getElementById("avertedKpi"),
  reductionKpi: document.getElementById("reductionKpi"),
  costKpi: document.getElementById("costKpi"),
  cpaKpi: document.getElementById("cpaKpi"),

  policyInsight: document.getElementById("policyInsight"),
  scenarioLabel: document.getElementById("scenarioLabel"),

  incidenceChart: document.getElementById("incidenceChart"),
  casesChart: document.getElementById("casesChart"),
  coverageChart: document.getElementById("coverageChart"),
  costEffectChart: document.getElementById("costEffectChart"),

  addCompareBtn: document.getElementById("addCompareBtn"),
  clearCompareBtn: document.getElementById("clearCompareBtn"),
  downloadScenarioBtn: document.getElementById("downloadScenarioBtn"),
  printBtn: document.getElementById("printBtn")
};

let baselineResult = null;
let predefinedResults = [];
let addedComparisons = [];
let currentResult = null;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function formatNumber(value, digits = 0) {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits
  }).format(value);
}

function formatCurrency(value) {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

function pct(value) {
  return `${Math.round(value * 100)}%`;
}

function getCoverageFromUI() {
  return {
    LLIN: Number(els.llinSlider.value) / 100,
    IRS: Number(els.irsSlider.value) / 100,
    L: Number(els.larvicideSlider.value) / 100,
    EMS: Number(els.emsSlider.value) / 100
  };
}

function getCostsFromUI() {
  return {
    LLIN: Number(els.costLLIN.value || 0),
    IRS: Number(els.costIRS.value || 0),
    L: Number(els.costL.value || 0),
    EMS: Number(els.costEMS.value || 0)
  };
}

function updateSliderLabels() {
  els.llinValue.textContent = `${els.llinSlider.value}%`;
  els.irsValue.textContent = `${els.irsSlider.value}%`;
  els.larvicideValue.textContent = `${els.larvicideSlider.value}%`;
  els.emsValue.textContent = `${els.emsSlider.value}%`;

  const combinedSourceReduction =
    Number(els.larvicideSlider.value) + Number(els.emsSlider.value);

  els.warning.hidden = combinedSourceReduction <= 100;
}

function derivatives(state, t, coverage) {
  const [Sh, Psmc, Eh, Ih, Rh, Sm, Em, Im] = state;

  const Nh = Math.max(Sh + Psmc + Eh + Ih + Rh, 1);
  const Nm = Math.max(Sm + Em + Im, 1);

  const sourceReduction = clamp(coverage.L + coverage.EMS, 0, 1);

  const seasonFactor =
    1 + PARAMS.amp * Math.cos(PARAMS.omega * t + PARAMS.phi);

  const betaHt = PARAMS.betaH * seasonFactor;
  const betaMt = PARAMS.betaM * seasonFactor;

  const humanInfection =
    (1 - coverage.LLIN) * betaHt * Sh * Im / Nm;

  const mosquitoInfection =
    (1 - coverage.LLIN) * betaMt * Sm * Ih / Nh;

  const vectorRemoval =
    PARAMS.muM + coverage.LLIN + coverage.IRS + coverage.EMS;

  return [
    PARAMS.lambdaH
      - humanInfection
      + PARAMS.alphaH * Rh
      + PARAMS.xiSmc * Psmc
      - (PARAMS.muH + PARAMS.thetaSmc) * Sh,

    PARAMS.thetaSmc * Sh
      - (PARAMS.xiSmc + PARAMS.muH) * Psmc,

    humanInfection
      - (PARAMS.sigmaH + PARAMS.muH) * Eh,

    PARAMS.sigmaH * Eh
      - (PARAMS.gammaH + PARAMS.muH + PARAMS.deltaH) * Ih,

    PARAMS.gammaH * Ih
      - (PARAMS.alphaH + PARAMS.muH) * Rh,

    (1 - sourceReduction) * PARAMS.lambdaM
      - mosquitoInfection
      - vectorRemoval * Sm,

    mosquitoInfection
      - (PARAMS.sigmaM + vectorRemoval) * Em,

    PARAMS.sigmaM * Em
      - vectorRemoval * Im,

    PARAMS.sigmaH * Eh
  ];
}

function addVectors(a, b, scale = 1) {
  return a.map((value, index) => value + scale * b[index]);
}

function rk4Step(state, t, dt, coverage) {
  const k1 = derivatives(state, t, coverage);
  const k2 = derivatives(addVectors(state, k1, dt / 2), t + dt / 2, coverage);
  const k3 = derivatives(addVectors(state, k2, dt / 2), t + dt / 2, coverage);
  const k4 = derivatives(addVectors(state, k3, dt), t + dt, coverage);

  return state.map((value, index) => {
    const nextValue =
      value + (dt / 6) *
      (k1[index] + 2 * k2[index] + 2 * k3[index] + k4[index]);

    return Math.max(nextValue, 0);
  });
}

function simulateScenario(coverage, label = "Current scenario") {
  const dt = 0.1;
  const maxMonth = 96;

  let t = 0;
  let state = [...INITIAL_STATE];

  const monthlyStates = [
    {
      month: 0,
      state: [...state]
    }
  ];

  for (let step = 1; step <= maxMonth / dt; step += 1) {
    state = rk4Step(state, t, dt, coverage);
    t += dt;

    const roundedMonth = Math.round(t);

    if (
      Math.abs(t - roundedMonth) < dt / 2 &&
      roundedMonth > monthlyStates[monthlyStates.length - 1].month
    ) {
      monthlyStates.push({
        month: roundedMonth,
        state: [...state]
      });
    }
  }

  const monthlyIncidence = [];

  for (let i = 1; i < monthlyStates.length; i += 1) {
    monthlyIncidence.push(
      Math.max(monthlyStates[i].state[8] - monthlyStates[i - 1].state[8], 0)
    );
  }

  const predictionWindow = monthlyIncidence.slice(72, 96);

  const cumulativeCases = predictionWindow.reduce(
    (sum, value) => sum + value,
    0
  );

  return {
    label,
    coverage: { ...coverage },
    monthlyIncidence,
    projectedMonthly: predictionWindow,
    cumulativeCases
  };
}

function enrichResult(result, costs) {
  const baselineCases = baselineResult
    ? baselineResult.cumulativeCases
    : result.cumulativeCases;

  const casesAverted = Math.max(
    baselineCases - result.cumulativeCases,
    0
  );

  const reductionPct = baselineCases > 0
    ? casesAverted / baselineCases
    : 0;

  const totalCost = POPULATION * (
    result.coverage.LLIN * costs.LLIN +
    result.coverage.IRS * costs.IRS +
    result.coverage.L * costs.L +
    result.coverage.EMS * costs.EMS
  );

  const costPerCaseAverted = casesAverted > 0
    ? totalCost / casesAverted
    : Number.NaN;

  return {
    ...result,
    casesAverted,
    reductionPct,
    totalCost,
    costPerCaseAverted
  };
}

function scenarioName(coverage) {
  return `LLIN ${pct(coverage.LLIN)}, IRS ${pct(coverage.IRS)}, L ${pct(coverage.L)}, EMS ${pct(coverage.EMS)}`;
}

function resizeCanvas(canvas) {
  const ratio = window.devicePixelRatio || 1;
  const parentWidth = canvas.parentElement.clientWidth - 2;
  const cssHeight = Number(canvas.getAttribute("height")) || 280;

  canvas.width = parentWidth * ratio;
  canvas.height = cssHeight * ratio;

  canvas.style.width = `${parentWidth}px`;
  canvas.style.height = `${cssHeight}px`;

  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  return {
    ctx,
    width: parentWidth,
    height: cssHeight
  };
}

function drawAxis(ctx, area, yMax, yLabelFormatter = formatNumber) {
  ctx.strokeStyle = "#d9e2ef";
  ctx.lineWidth = 1;
  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  const ticks = 5;

  for (let i = 0; i <= ticks; i += 1) {
    const y = area.bottom - (area.height * i) / ticks;
    const value = (yMax * i) / ticks;

    ctx.beginPath();
    ctx.moveTo(area.left, y);
    ctx.lineTo(area.right, y);
    ctx.stroke();

    ctx.fillText(yLabelFormatter(value), area.left - 8, y);
  }

  ctx.strokeStyle = "#94a3b8";
  ctx.beginPath();
  ctx.moveTo(area.left, area.top);
  ctx.lineTo(area.left, area.bottom);
  ctx.lineTo(area.right, area.bottom);
  ctx.stroke();
}

function drawLegend(ctx, items, x, y) {
  ctx.font = "12px Inter, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  let cursorX = x;

  items.forEach((item) => {
    ctx.fillStyle = item.color;
    ctx.fillRect(cursorX, y - 5, 18, 10);

    ctx.fillStyle = "#334155";
    ctx.fillText(item.label, cursorX + 24, y);

    cursorX += ctx.measureText(item.label).width + 64;
  });
}

function drawLineChart(canvas, series) {
  const { ctx, width, height } = resizeCanvas(canvas);

  ctx.clearRect(0, 0, width, height);

  const area = {
    left: 72,
    right: width - 24,
    top: 24,
    bottom: height - 48
  };

  area.width = area.right - area.left;
  area.height = area.bottom - area.top;

  const yMax = Math.max(...series.flatMap((s) => s.values), 1) * 1.12;

  drawAxis(ctx, area, yMax, (v) => `${formatNumber(v / 1000, 0)}k`);

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";

  for (let i = 0; i <= 4; i += 1) {
    const month = 73 + Math.round((23 * i) / 4);
    const x = area.left + (area.width * i) / 4;
    ctx.fillText(`M${month}`, x, area.bottom + 24);
  }

  series.forEach((s) => {
    ctx.beginPath();

    s.values.forEach((value, index) => {
      const x =
        area.left + (area.width * index) / Math.max(s.values.length - 1, 1);

      const y =
        area.bottom - (value / yMax) * area.height;

      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.strokeStyle = s.color;
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  drawLegend(
    ctx,
    series.map((s) => ({
      label: s.label,
      color: s.color
    })),
    area.left,
    16
  );
}

function drawBarChart(canvas, data, valueKey, options = {}) {
  const { ctx, width, height } = resizeCanvas(canvas);

  ctx.clearRect(0, 0, width, height);

  const area = {
    left: 78,
    right: width - 20,
    top: 24,
    bottom: height - 88
  };

  area.width = area.right - area.left;
  area.height = area.bottom - area.top;

  const yMax =
    Math.max(...data.map((d) => d[valueKey] || 0), 1) * 1.18;

  drawAxis(
    ctx,
    area,
    yMax,
    options.yFormatter || ((v) => `${formatNumber(v / 1000000, 1)}m`)
  );

  const gap = 12;
  const barWidth =
    Math.max(12, (area.width - gap * (data.length + 1)) / data.length);

  data.forEach((d, index) => {
    const value = d[valueKey] || 0;
    const x = area.left + gap + index * (barWidth + gap);
    const barHeight = (value / yMax) * area.height;
    const y = area.bottom - barHeight;

    ctx.fillStyle = options.colorFor
      ? options.colorFor(d, index)
      : "#0f766e";

    ctx.fillRect(x, y, barWidth, barHeight);

    ctx.fillStyle = "#64748b";
    ctx.save();
    ctx.translate(x + barWidth / 2, area.bottom + 8);
    ctx.rotate(-Math.PI / 4);
    ctx.textAlign = "right";
    ctx.font = "11px Inter, system-ui, sans-serif";
    ctx.fillText(d.shortLabel || d.label, 0, 0);
    ctx.restore();
  });
}

function drawCoverageChart(canvas, coverage) {
  const data = [
    {
      label: "LLIN",
      value: coverage.LLIN * 100
    },
    {
      label: "IRS",
      value: coverage.IRS * 100
    },
    {
      label: "Larviciding",
      value: coverage.L * 100
    },
    {
      label: "EMS",
      value: coverage.EMS * 100
    }
  ];

  drawBarChart(canvas, data, "value", {
    yFormatter: (v) => `${formatNumber(v, 0)}%`,
    colorFor: (_, i) => ["#0f766e", "#2563eb", "#f59e0b", "#7c3aed"][i]
  });
}
function ensureCostEffectTooltip() {
  let tooltip = document.getElementById("costEffectTooltip");

  if (!tooltip) {
    tooltip = document.createElement("div");
    tooltip.id = "costEffectTooltip";

    tooltip.style.position = "fixed";
    tooltip.style.zIndex = "9999";
    tooltip.style.background = "#0f172a";
    tooltip.style.color = "#ffffff";
    tooltip.style.padding = "10px 12px";
    tooltip.style.borderRadius = "10px";
    tooltip.style.font = "12px Inter, system-ui, sans-serif";
    tooltip.style.boxShadow = "0 10px 25px rgba(15, 23, 42, 0.25)";
    tooltip.style.pointerEvents = "none";
    tooltip.style.display = "none";
    tooltip.style.maxWidth = "280px";
    tooltip.style.lineHeight = "1.45";

    document.body.appendChild(tooltip);
  }

  return tooltip;
}

function handleCostEffectHover(event) {
  const canvas = event.currentTarget;
  const rect = canvas.getBoundingClientRect();

  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  const hitAreas = canvas._costEffectHitAreas || [];

  const hit = hitAreas.find((area) =>
    x >= area.x &&
    x <= area.x + area.w &&
    y >= area.y &&
    y <= area.y + area.h
  );

  const tooltip = ensureCostEffectTooltip();

  if (!hit) {
    tooltip.style.display = "none";
    canvas.style.cursor = "default";
    return;
  }

  canvas.style.cursor = hit.canLoadScenario ? "pointer" : "default";

  const d = hit.data;

  const cpaText = Number.isFinite(d.costPerCaseAverted)
    ? formatCurrency(d.costPerCaseAverted)
    : "Not applicable";

  tooltip.innerHTML = `
    <strong>${hit.label}</strong><br>
    Scenario: ${scenarioName(d.coverage)}<br>
    Total cost: ${formatCurrency(d.totalCost)}<br>
    Cases averted: ${formatNumber(Math.round(d.casesAverted))}<br>
    Cost per case averted: ${cpaText}<br>
    ${hit.canLoadScenario ? "<em>Click to load this saved scenario</em>" : "<em>Current scenario</em>"}
  `;

  tooltip.style.left = `${event.clientX + 14}px`;
  tooltip.style.top = `${event.clientY + 14}px`;
  tooltip.style.display = "block";
}

function hideCostEffectTooltip(event) {
  const tooltip = ensureCostEffectTooltip();
  tooltip.style.display = "none";
  event.currentTarget.style.cursor = "default";
}

function handleCostEffectClick(event) {
  const canvas = event.currentTarget;
  const rect = canvas.getBoundingClientRect();

  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  const hitAreas = canvas._costEffectHitAreas || [];

  const hit = hitAreas.find((area) =>
    x >= area.x &&
    x <= area.x + area.w &&
    y >= area.y &&
    y <= area.y + area.h
  );

  if (!hit || !hit.canLoadScenario) return;

  const coverage = hit.data.coverage;

  setCoverageUI({
    LLIN: Math.round(coverage.LLIN * 100),
    IRS: Math.round(coverage.IRS * 100),
    L: Math.round(coverage.L * 100),
    EMS: Math.round(coverage.EMS * 100)
  });
}

function drawCostEffectChart(canvas, data) {
  if (!canvas || !data || data.length === 0) return;

  const { ctx, width, height } = resizeCanvas(canvas);

  ctx.clearRect(0, 0, width, height);

  const area = {
    left: 82,
    right: width - 24,
    top: 44,
    bottom: height - 82
  };

  area.width = area.right - area.left;
  area.height = area.bottom - area.top;

  const values = data.map((d) =>
    Number.isFinite(d.costPerCaseAverted) ? d.costPerCaseAverted : 0
  );

  const yMax = Math.max(...values, 1) * 1.2;

  drawAxis(ctx, area, yMax, (v) => `${formatNumber(v, 0)}`);

  drawLegend(
    ctx,
    [
      { label: "Saved scenario", color: "#0f766e" },
      { label: "Current scenario", color: "#dc2626" }
    ],
    area.left,
    22
  );

  ctx.save();
  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.translate(18, area.top + area.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("USD per case averted", 0, 0);
  ctx.restore();

  const maxBarWidth = 42;
  const minBarWidth = 16;
  const gap = 14;

  const availableBarSpace = area.width - gap * (data.length - 1);

  const barWidth = Math.min(
    maxBarWidth,
    Math.max(minBarWidth, availableBarSpace / data.length)
  );

  const totalBarsWidth =
    data.length * barWidth + (data.length - 1) * gap;

  const startX =
    area.left + (area.width - totalBarsWidth) / 2;

  const hitAreas = [];

  data.forEach((d, index) => {
    const isCurrent = index === data.length - 1;
    const canLoadScenario = !isCurrent;

    const value = Number.isFinite(d.costPerCaseAverted)
      ? d.costPerCaseAverted
      : 0;

    const x = startX + index * (barWidth + gap);

    const barHeight = value > 0
      ? Math.max(4, (value / yMax) * area.height)
      : 4;

    const y = area.bottom - barHeight;

    ctx.fillStyle = isCurrent ? "#dc2626" : "#0f766e";
    ctx.fillRect(x, y, barWidth, barHeight);

    ctx.fillStyle = "#0f172a";
    ctx.font = "11px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    const valueLabel = Number.isFinite(d.costPerCaseAverted)
      ? formatCurrency(d.costPerCaseAverted)
      : "NA";

    ctx.fillText(valueLabel, x + barWidth / 2, y - 7);

    ctx.fillStyle = "#64748b";
    ctx.save();
    ctx.translate(x + barWidth / 2, area.bottom + 12);
    ctx.rotate(-Math.PI / 4);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = "11px Inter, system-ui, sans-serif";
    ctx.fillText(d.shortLabel || d.label, 0, 0);
    ctx.restore();

    hitAreas.push({
      x,
      y: area.top,
      w: barWidth,
      h: area.height,
      label: d.shortLabel || d.label,
      data: d,
      canLoadScenario
    });
  });

  canvas._costEffectHitAreas = hitAreas;

  if (!canvas.dataset.costEffectEventsAttached) {
    canvas.addEventListener("mousemove", handleCostEffectHover);
    canvas.addEventListener("mouseleave", hideCostEffectTooltip);
    canvas.addEventListener("click", handleCostEffectClick);
    canvas.dataset.costEffectEventsAttached = "true";
  }
}

function handleCostEffectHover(event) {
  const canvas = event.currentTarget;
  const rect = canvas.getBoundingClientRect();

  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  const hitAreas = canvas._costEffectHitAreas || [];

  const hit = hitAreas.find((area) =>
    x >= area.x &&
    x <= area.x + area.w &&
    y >= area.y &&
    y <= area.y + area.h
  );

  const tooltip = ensureCostEffectTooltip();

  if (!hit) {
    tooltip.style.display = "none";
    canvas.style.cursor = "default";
    return;
  }

  const d = hit.data;

  const cpaText = Number.isFinite(d.costPerCaseAverted)
    ? formatCurrency(d.costPerCaseAverted)
    : "Not applicable";

  canvas.style.cursor = hit.canLoadScenario ? "pointer" : "default";

  tooltip.innerHTML = `
    <strong>${hit.label}</strong><br>
    Scenario: ${scenarioName(d.coverage)}<br>
    Total cost: ${formatCurrency(d.totalCost)}<br>
    Cases averted: ${formatNumber(Math.round(d.casesAverted))}<br>
    Cost per case averted: ${cpaText}<br>
    ${hit.canLoadScenario ? "<em>Click to load this saved scenario</em>" : "<em>Current scenario</em>"}
  `;

  tooltip.style.left = `${event.clientX + 14}px`;
  tooltip.style.top = `${event.clientY + 14}px`;
  tooltip.style.display = "block";
}

function hideCostEffectTooltip(event) {
  const tooltip = ensureCostEffectTooltip();
  tooltip.style.display = "none";
  event.currentTarget.style.cursor = "default";
}

function handleCostEffectClick(event) {
  const canvas = event.currentTarget;
  const rect = canvas.getBoundingClientRect();

  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  const hitAreas = canvas._costEffectHitAreas || [];

  const hit = hitAreas.find((area) =>
    x >= area.x &&
    x <= area.x + area.w &&
    y >= area.y &&
    y <= area.y + area.h
  );

  if (!hit || !hit.canLoadScenario) return;

  const coverage = hit.data.coverage;

  setCoverageUI({
    LLIN: Math.round(coverage.LLIN * 100),
    IRS: Math.round(coverage.IRS * 100),
    L: Math.round(coverage.L * 100),
    EMS: Math.round(coverage.EMS * 100)
  });
}

function drawCostEffectChart(canvas, data) {
  if (!canvas || !data || data.length === 0) return;


  const { ctx, width, height } = resizeCanvas(canvas);

  ctx.clearRect(0, 0, width, height);

  const labelWidth = width < 650 ? 95 : 135;

  const area = {
    left: labelWidth,
    right: width - 28,
    top: 32,
    bottom: height - 32
  };

  area.width = area.right - area.left;
  area.height = area.bottom - area.top;

  const values = data.map((d) =>
    Number.isFinite(d.costPerCaseAverted) ? d.costPerCaseAverted : 0
  );

  const xMax = Math.max(...values, 1) * 1.15;

  const rowGap = 10;
  const barHeight = Math.max(
    10,
    Math.min(22, (area.height - rowGap * (data.length - 1)) / data.length)
  );

  const totalChartHeight =
    data.length * barHeight + (data.length - 1) * rowGap;

  const startY =
    area.top + (area.height - totalChartHeight) / 2;

  const hitAreas = [];

  ctx.fillStyle = "#64748b";
  ctx.font = "11px Inter, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  data.forEach((d, index) => {
    const isCurrent = index === data.length - 1;
    const canLoadScenario = !isCurrent;

    const value = Number.isFinite(d.costPerCaseAverted)
      ? d.costPerCaseAverted
      : 0;

    const y = startY + index * (barHeight + rowGap);

    const barWidth = value > 0
      ? Math.max(5, (value / xMax) * area.width)
      : 5;

    const label = d.shortLabel || d.label || `Scenario ${index + 1}`;

    ctx.fillStyle = "#334155";
    ctx.textAlign = "right";
    ctx.fillText(label, area.left - 12, y + barHeight / 2);

    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(area.left, y, area.width, barHeight);

    ctx.fillStyle = isCurrent ? "#dc2626" : "#0f766e";
    ctx.fillRect(area.left, y, barWidth, barHeight);

    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "left";
    ctx.font = "11px Inter, system-ui, sans-serif";

    const valueLabel = Number.isFinite(d.costPerCaseAverted)
      ? formatCurrency(d.costPerCaseAverted)
      : "NA";

    ctx.fillText(
      valueLabel,
      Math.min(area.left + barWidth + 8, area.right - 60),
      y + barHeight / 2
    );

    hitAreas.push({
      x: 0,
      y: y - 4,
      w: width,
      h: barHeight + 8,
      label,
      data: d,
      canLoadScenario
    });
  });

  ctx.fillStyle = "#64748b";
  ctx.font = "11px Inter, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("Lower USD per case averted is better", area.left, 8);

  ctx.fillStyle = "#0f766e";
  ctx.fillRect(width - 190, 10, 12, 8);
  ctx.fillStyle = "#64748b";
  ctx.fillText("Saved", width - 172, 7);

  ctx.fillStyle = "#dc2626";
  ctx.fillRect(width - 110, 10, 12, 8);
  ctx.fillStyle = "#64748b";
  ctx.fillText("Current", width - 92, 7);

  canvas._costEffectHitAreas = hitAreas;

  if (!canvas.dataset.costEffectEventsAttached) {
    canvas.addEventListener("mousemove", handleCostEffectHover);
    canvas.addEventListener("mouseleave", hideCostEffectTooltip);
    canvas.addEventListener("click", handleCostEffectClick);
    canvas.dataset.costEffectEventsAttached = "true";
  }
}

function handleCostEffectHover(event) {
  const canvas = event.currentTarget;
  const rect = canvas.getBoundingClientRect();

  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  const hitAreas = canvas._costEffectHitAreas || [];

  const hit = hitAreas.find((area) =>
    x >= area.x &&
    x <= area.x + area.w &&
    y >= area.y &&
    y <= area.y + area.h
  );

  const tooltip = ensureCostEffectTooltip();

  if (!hit) {
    tooltip.style.display = "none";
    canvas.style.cursor = "default";
    return;
  }

  canvas.style.cursor = hit.canLoadScenario ? "pointer" : "default";

  const d = hit.data;

  const cpaText = Number.isFinite(d.costPerCaseAverted)
    ? formatCurrency(d.costPerCaseAverted)
    : "Not applicable";

  tooltip.innerHTML = `
    <strong>${hit.label}</strong><br>
    Scenario: ${scenarioName(d.coverage)}<br>
    Total cost: ${formatCurrency(d.totalCost)}<br>
    Cases averted: ${formatNumber(Math.round(d.casesAverted))}<br>
    Cost per case averted: ${cpaText}<br>
    ${hit.canLoadScenario ? "<em>Click to load this saved scenario</em>" : "<em>Current scenario</em>"}
  `;

  tooltip.style.left = `${event.clientX + 14}px`;
  tooltip.style.top = `${event.clientY + 14}px`;
  tooltip.style.display = "block";
}

function hideCostEffectTooltip(event) {
  const tooltip = ensureCostEffectTooltip();
  tooltip.style.display = "none";
  event.currentTarget.style.cursor = "default";
}

function handleCostEffectClick(event) {
  const canvas = event.currentTarget;
  const rect = canvas.getBoundingClientRect();

  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  const hitAreas = canvas._costEffectHitAreas || [];

  const hit = hitAreas.find((area) =>
    x >= area.x &&
    x <= area.x + area.w &&
    y >= area.y &&
    y <= area.y + area.h
  );

  if (!hit || !hit.canLoadScenario) return;

  const coverage = hit.data.coverage;

  setCoverageUI({
    LLIN: Math.round(coverage.LLIN * 100),
    IRS: Math.round(coverage.IRS * 100),
    L: Math.round(coverage.L * 100),
    EMS: Math.round(coverage.EMS * 100)
  });
}

function drawCostEffectChart(canvas, data) {
  if (!canvas || !data || data.length === 0) return;

  const { ctx, width, height } = resizeCanvas(canvas);

  ctx.clearRect(0, 0, width, height);

  const area = {
    left: 92,
    right: width - 24,
    top: 44,
    bottom: height - 92
  };

  area.width = area.right - area.left;
  area.height = area.bottom - area.top;

  const values = data.map((d) =>
    Number.isFinite(d.costPerCaseAverted) ? d.costPerCaseAverted : 0
  );

  const yMax = Math.max(...values, 1) * 1.2;

  drawAxis(ctx, area, yMax, (v) => `${formatNumber(v, 0)}`);

  drawLegend(
    ctx,
    [
      { label: "Saved scenario", color: "#0f766e" },
      { label: "Current scenario", color: "#dc2626" }
    ],
    area.left,
    22
  );

  ctx.save();
  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.translate(20, area.top + area.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("USD per case averted", 0, 0);
  ctx.restore();

  const barWidth = Math.min(
  42,
  Math.max(18, area.width / (data.length * 3.5))
);

const gap = Math.min(
  22,
  Math.max(10, barWidth * 0.7)
);

const totalBarsWidth =
  data.length * barWidth + (data.length - 1) * gap;

const startX =
  area.left + (area.width - totalBarsWidth) / 2;

const hitAreas = [];

data.forEach((d, index) => {
  const isCurrent = index === data.length - 1;
  const canLoadScenario = !isCurrent;

  const value = Number.isFinite(d.costPerCaseAverted)
    ? d.costPerCaseAverted
    : 0;

  const x = startX + index * (barWidth + gap);

    const barHeight = value > 0
      ? Math.max(5, (value / yMax) * area.height)
      : 5;

    const y = area.bottom - barHeight;

    ctx.fillStyle = isCurrent ? "#dc2626" : "#0f766e";
    ctx.fillRect(x, y, barWidth, barHeight);

    ctx.fillStyle = "#0f172a";
    ctx.font = "11px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    const valueLabel = Number.isFinite(d.costPerCaseAverted)
      ? formatCurrency(d.costPerCaseAverted)
      : "NA";

    ctx.fillText(valueLabel, x + barWidth / 2, y - 8);

    ctx.fillStyle = "#64748b";
    ctx.save();
    ctx.translate(x + barWidth / 2, area.bottom + 12);
    ctx.rotate(-Math.PI / 4);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = "11px Inter, system-ui, sans-serif";
    ctx.fillText(d.shortLabel || d.label, 0, 0);
    ctx.restore();

    hitAreas.push({
      x,
      y: area.top,
      w: barWidth,
      h: area.height,
      label: d.shortLabel || d.label,
      data: d,
      canLoadScenario
    });
  });

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("Saved scenarios and current scenario", area.left + area.width / 2, height - 28);

  canvas._costEffectHitAreas = hitAreas;

  if (!canvas.dataset.costEffectEventsAttached) {
    canvas.addEventListener("mousemove", handleCostEffectHover);
    canvas.addEventListener("mouseleave", hideCostEffectTooltip);
    canvas.addEventListener("click", handleCostEffectClick);
    canvas.dataset.costEffectEventsAttached = "true";
  }
}
function ensureMonthlyBarTooltip() {
  let tooltip = document.getElementById("monthlyBarTooltip");

  if (!tooltip) {
    tooltip = document.createElement("div");
    tooltip.id = "monthlyBarTooltip";

    tooltip.style.position = "fixed";
    tooltip.style.zIndex = "9999";
    tooltip.style.background = "#0f172a";
    tooltip.style.color = "#ffffff";
    tooltip.style.padding = "10px 12px";
    tooltip.style.borderRadius = "10px";
    tooltip.style.font = "12px Inter, system-ui, sans-serif";
    tooltip.style.boxShadow = "0 10px 25px rgba(15, 23, 42, 0.25)";
    tooltip.style.pointerEvents = "none";
    tooltip.style.display = "none";
    tooltip.style.maxWidth = "260px";
    tooltip.style.lineHeight = "1.45";

    document.body.appendChild(tooltip);
  }

  return tooltip;
}

function handleMonthlyBarHover(event) {
  const canvas = event.currentTarget;
  const rect = canvas.getBoundingClientRect();

  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  const hitAreas = canvas._monthlyBarHitAreas || [];

  const hit = hitAreas.find((area) =>
    x >= area.x &&
    x <= area.x + area.w &&
    y >= area.y &&
    y <= area.y + area.h
  );

  const tooltip = ensureMonthlyBarTooltip();

  if (!hit) {
    tooltip.style.display = "none";
    canvas.style.cursor = "default";
    return;
  }

  canvas.style.cursor = "pointer";

  tooltip.innerHTML = `
    <strong>${hit.monthLabel}</strong><br>
    Baseline: ${formatNumber(Math.round(hit.baseline))} cases<br>
    Selected scenario: ${formatNumber(Math.round(hit.selected))} cases<br>
    Cases averted: ${formatNumber(Math.round(hit.averted))}<br>
    Monthly reduction: ${formatNumber(hit.reductionPct, 1)}%
  `;

  tooltip.style.left = `${event.clientX + 14}px`;
  tooltip.style.top = `${event.clientY + 14}px`;
  tooltip.style.display = "block";
}

function hideMonthlyBarTooltip(event) {
  const tooltip = ensureMonthlyBarTooltip();
  tooltip.style.display = "none";
  event.currentTarget.style.cursor = "default";
}

function drawMonthlyIncidenceBarChart(canvas, baselineResult, selectedResult) {
  if (!canvas || !baselineResult || !selectedResult) return;

  const { ctx, width, height } = resizeCanvas(canvas);

  ctx.clearRect(0, 0, width, height);

  const baselineValues = baselineResult.projectedMonthly || [];
  const selectedValues = selectedResult.projectedMonthly || [];

  const numberOfMonths = Math.min(
    baselineValues.length,
    selectedValues.length
  );

  const area = {
    left: 76,
    right: width - 24,
    top: 44,
    bottom: height - 64
  };

  area.width = area.right - area.left;
  area.height = area.bottom - area.top;

  const yMax = Math.max(
    1,
    ...baselineValues.slice(0, numberOfMonths),
    ...selectedValues.slice(0, numberOfMonths)
  ) * 1.15;

  drawAxis(ctx, area, yMax, (v) => `${formatNumber(v / 1000, 0)}k`);

  drawLegend(
    ctx,
    [
      { label: "Baseline", color: "#94a3b8" },
      { label: "Selected scenario", color: "#0f766e" }
    ],
    area.left,
    22
  );

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  const groupWidth = area.width / numberOfMonths;
  const barGap = Math.max(2, groupWidth * 0.08);
  const barWidth = Math.max(3, (groupWidth - barGap - 4) / 2);

  const hitAreas = [];

  for (let index = 0; index < numberOfMonths; index += 1) {
    const monthNumber = 73 + index;
    const monthLabel = `M${monthNumber}`;

    const baseline = baselineValues[index] || 0;
    const selected = selectedValues[index] || 0;
    const averted = Math.max(baseline - selected, 0);
    const reductionPct = baseline > 0 ? (averted / baseline) * 100 : 0;

    const groupX = area.left + index * groupWidth;
    const baselineX = groupX + 2;
    const selectedX = baselineX + barWidth + barGap;

    const baselineHeight = (baseline / yMax) * area.height;
    const selectedHeight = (selected / yMax) * area.height;

    const baselineY = area.bottom - baselineHeight;
    const selectedY = area.bottom - selectedHeight;

    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(baselineX, baselineY, barWidth, baselineHeight);

    ctx.fillStyle = "#0f766e";
    ctx.fillRect(selectedX, selectedY, barWidth, selectedHeight);

    if (index % 3 === 0 || index === numberOfMonths - 1) {
      ctx.fillStyle = "#64748b";
      ctx.fillText(monthLabel, groupX + groupWidth / 2, area.bottom + 18);
    }

    hitAreas.push({
      x: groupX,
      y: area.top,
      w: groupWidth,
      h: area.height,
      monthLabel,
      baseline,
      selected,
      averted,
      reductionPct
    });
  }

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("Projection months", area.left + area.width / 2, height - 28);

  canvas._monthlyBarHitAreas = hitAreas;

  if (!canvas.dataset.monthlyBarEventsAttached) {
    canvas.addEventListener("mousemove", handleMonthlyBarHover);
    canvas.addEventListener("mouseleave", hideMonthlyBarTooltip);
    canvas.dataset.monthlyBarEventsAttached = "true";
  }
}

function updateKpis(result) {
  els.casesKpi.textContent =
    formatNumber(Math.round(result.cumulativeCases));

  const delta =
    result.cumulativeCases - baselineResult.cumulativeCases;

  els.casesChange.textContent = delta <= 0
    ? `${formatNumber(Math.abs(Math.round(delta)))} fewer cases than baseline`
    : `${formatNumber(Math.round(delta))} more cases than baseline`;

  els.avertedKpi.textContent =
    formatNumber(Math.round(result.casesAverted));

  els.reductionKpi.textContent =
    `${formatNumber(result.reductionPct * 100, 1)}% reduction vs baseline`;

  els.costKpi.textContent =
    formatCurrency(result.totalCost);

  els.cpaKpi.textContent =
    Number.isFinite(result.costPerCaseAverted)
      ? formatCurrency(result.costPerCaseAverted)
      : "—";

  els.scenarioLabel.textContent =
    scenarioName(result.coverage);
}

function updatePolicyInsight(result) {
  const reduction = result.reductionPct * 100;

  let strength = "limited";

  if (reduction >= 80) {
    strength = "very strong";
  } else if (reduction >= 50) {
    strength = "substantial";
  } else if (reduction >= 20) {
    strength = "moderate";
  }

  const cpaText = Number.isFinite(result.costPerCaseAverted)
    ? `${formatCurrency(result.costPerCaseAverted)} per case averted`
    : "not applicable because no cases are averted";

  els.policyInsight.textContent =
    `This scenario gives a ${strength} projected impact: ` +
    `${formatNumber(Math.round(result.casesAverted))} cases averted over two years, ` +
    `equal to a ${formatNumber(reduction, 1)}% reduction compared with the baseline model. ` +
    `The estimated total implementation cost is ${formatCurrency(result.totalCost)}, with ${cpaText}. ` +
    `For a policy brief, prioritise scenarios with high cases averted and low cost per case averted, ` +
    `then test feasibility, financing, and delivery capacity before final selection.`;
}

function currentScenarioResult() {
  const coverage = getCoverageFromUI();
  const raw = simulateScenario(coverage, "Current scenario");

  return enrichResult(raw, getCostsFromUI());
}

function renderAll() {
  updateSliderLabels();

  currentResult = currentScenarioResult();

  updateKpis(currentResult);
  updatePolicyInsight(currentResult);

  drawMonthlyIncidenceBarChart(
    els.incidenceChart,
    baselineResult,
    currentResult
  );

  const scenarioBars = [...predefinedResults, currentResult].map((d, index) => ({
    ...d,
    shortLabel: index === predefinedResults.length ? "Current" : `S${index + 1}`
  }));

  drawBarChart(els.casesChart, scenarioBars, "casesAverted", {
    colorFor: (_, index) =>
      index === scenarioBars.length - 1 ? "#dc2626" : "#0f766e"
  });

  drawCoverageChart(els.coverageChart, currentResult.coverage);

  const costData = [...addedComparisons, currentResult].map((d, index) => ({
    ...d,
    shortLabel: index === addedComparisons.length
      ? "Current"
      : `Saved ${index + 1}`
  }));

  drawCostEffectChart(els.costEffectChart, costData);
}

function setCoverageUI(coveragePercent) {
  els.llinSlider.value = coveragePercent.LLIN;
  els.irsSlider.value = coveragePercent.IRS;
  els.larvicideSlider.value = coveragePercent.L;
  els.emsSlider.value = coveragePercent.EMS;

  renderAll();
}

function addCurrentToComparison() {
  if (!currentResult) return;

  const clone = JSON.parse(JSON.stringify(currentResult));
  clone.label = scenarioName(currentResult.coverage);

  addedComparisons.push(clone);

  renderAll();
}

function downloadScenarioCsv() {
  if (!currentResult) return;

  const rows = [
    ["Metric", "Value"],
    ["Scenario", scenarioName(currentResult.coverage)],
    ["LLIN coverage", pct(currentResult.coverage.LLIN)],
    ["IRS coverage", pct(currentResult.coverage.IRS)],
    ["Larviciding coverage", pct(currentResult.coverage.L)],
    ["Environmental management coverage", pct(currentResult.coverage.EMS)],
    ["Two-year projected cases", Math.round(currentResult.cumulativeCases)],
    ["Cases averted", Math.round(currentResult.casesAverted)],
    ["Reduction vs baseline", `${(currentResult.reductionPct * 100).toFixed(2)}%`],
    ["Total cost USD", Math.round(currentResult.totalCost)],
    [
      "Cost per case averted USD",
      Number.isFinite(currentResult.costPerCaseAverted)
        ? currentResult.costPerCaseAverted.toFixed(2)
        : "NA"
    ]
  ];

  const csv = rows
    .map((row) =>
      row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")
    )
    .join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "current_policy_scenario.csv";
  a.click();

  URL.revokeObjectURL(url);
}

function init() {
  baselineResult = simulateScenario(
    {
      LLIN: 0.63,
      IRS: 0,
      L: 0,
      EMS: 0
    },
    "Baseline"
  );

  predefinedResults = PREDEFINED_SCENARIOS.map((scenario) =>
    enrichResult(
      simulateScenario(scenario, scenario.name),
      getCostsFromUI()
    )
  );

  [
    els.llinSlider,
    els.irsSlider,
    els.larvicideSlider,
    els.emsSlider,
    els.costLLIN,
    els.costIRS,
    els.costL,
    els.costEMS
  ].forEach((input) => input.addEventListener("input", renderAll));

  document.querySelectorAll(".preset").forEach((button) => {
    button.addEventListener("click", () => {
      setCoverageUI(PRESETS[button.dataset.preset]);
    });
  });

  els.addCompareBtn.addEventListener("click", addCurrentToComparison);

  els.clearCompareBtn.addEventListener("click", () => {
    addedComparisons = [];
    renderAll();
  });

  els.downloadScenarioBtn.addEventListener("click", downloadScenarioCsv);

  els.printBtn.addEventListener("click", () => window.print());

  window.addEventListener("resize", renderAll);

  renderAll();
}
document.addEventListener("DOMContentLoaded", function () {
  const stateSelect = document.getElementById("state");

  function updatePageTitle() {
    const selectedState = stateSelect.value;

    document.title =
      `${selectedState} Malaria Intervention Policy Dashboard`;
  }

  // Set the title when the page loads
  updatePageTitle();

  // Change the browser-tab title when another state is selected
  stateSelect.addEventListener("change", updatePageTitle);
});
init();