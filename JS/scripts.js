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

function drawCostEffectChart(canvas, data) {
  const { ctx, width, height } = resizeCanvas(canvas);

  ctx.clearRect(0, 0, width, height);

  const area = {
    left: 82,
    right: width - 34,
    top: 28,
    bottom: height - 58
  };

  area.width = area.right - area.left;
  area.height = area.bottom - area.top;

  const xMax = Math.max(...data.map((d) => d.totalCost), 1) * 1.18;
  const yMax = Math.max(...data.map((d) => d.casesAverted), 1) * 1.18;

  drawAxis(ctx, area, yMax, (v) => `${formatNumber(v / 1000000, 1)}m`);

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  for (let i = 0; i <= 4; i += 1) {
    const x = area.left + (area.width * i) / 4;
    const value = (xMax * i) / 4;
    ctx.fillText(`${formatNumber(value / 1000000, 1)}m USD`, x, area.bottom + 24);
  }

  data.forEach((d, index) => {
    const x = area.left + (d.totalCost / xMax) * area.width;
    const y = area.bottom - (d.casesAverted / yMax) * area.height;

    ctx.beginPath();
    ctx.arc(x, y, index === data.length - 1 ? 7 : 5, 0, Math.PI * 2);

    ctx.fillStyle = index === data.length - 1 ? "#dc2626" : "#0f766e";
    ctx.fill();

    ctx.fillStyle = "#334155";
    ctx.font = "11px Inter, system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(d.shortLabel || d.label, x + 9, y);
  });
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

  drawLineChart(els.incidenceChart, [
    {
      label: "Baseline",
      color: "#94a3b8",
      values: baselineResult.projectedMonthly
    },
    {
      label: "Selected scenario",
      color: "#0f766e",
      values: currentResult.projectedMonthly
    }
  ]);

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

init();