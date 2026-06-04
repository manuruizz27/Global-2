let manualChartInstance = null;
let csvChartInstance = null;
let parsedCSVRawData = null;

document.addEventListener("DOMContentLoaded", () => {
    bindDualControlLinks();
    calculateManualTest();
});

function switchTab(targetTabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active-content'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    
    document.getElementById(targetTabId).classList.add('active-content');
    event.currentTarget.classList.add('active');
}

// --- MATRIX HARMONIZER: SYNC SLIDERS & BOXES (Requirement C8) ---
function bindDualControlLinks() {
    const linkages = [
        { slider: 'alpha-slider', num: 'alpha-num' },
        { slider: 'mu0-slider', num: 'mu0-num' },
        { slider: 'xbar-slider', num: 'xbar-num' },
        { slider: 'sigma-slider', num: 'sigma-num' },
        { slider: 'n-mean-slider', num: 'n-mean-num' },
        { slider: 'p0-slider', num: 'p0-num' },
        { slider: 'phat-slider', num: 'phat-num' },
        { slider: 'n-prop-slider', num: 'n-prop-num' }
    ];

    linkages.forEach(pair => {
        const sEl = document.getElementById(pair.slider);
        const nEl = document.getElementById(pair.num);

        sEl.addEventListener('input', (e) => {
            nEl.value = e.target.value;
            calculateManualTest();
        });
        nEl.addEventListener('input', (e) => {
            sEl.value = e.target.value;
            calculateManualTest();
        });
    });
}

function toggleManualInputModes() {
    const mode = document.getElementById('test-type').value;
    if (mode === 'mean') {
        document.getElementById('mean-inputs').classList.remove('hidden');
        document.getElementById('proportion-inputs').classList.add('hidden');
    } else {
        document.getElementById('mean-inputs').classList.add('hidden');
        document.getElementById('proportion-inputs').classList.remove('hidden');
    }
    calculateManualTest();
}

// --- STATISTICAL COMPUTATION ENGINE ---
function normalCDF(x) {
    const t = 1.0 / (1.0 + 0.2316419 * Math.abs(x));
    const d = 0.3989422804 * Math.exp(-x * x / 2.0);
    const p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return x >= 0 ? 1.0 - p : p;
}

function computeZPercentile(p) {
    // High precision approximation for inverse normal CDF
    const a = [-3.969683028e+01,  2.209460984e+02, -2.759285108e+02,  1.383577518e+02, -3.066479800e+01,  2.506628277e+00];
    const b = [-5.447609879e+01,  1.615858368e+02, -1.556989799e+02,  6.680131188e+01, -1.328068155e+01];
    if (p <= 0 || p >= 1) return 0;
    let q = p < 0.5 ? p : 1 - p;
    let r = Math.sqrt(-2 * Math.log(q));
    let z = (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5]) / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
    return p < 0.5 ? z : -z;
}

// --- EXECUTE MANUAL EVALUATION ENGINE (C8) ---
function calculateManualTest() {
    const type = document.getElementById('test-type').value;
    const tail = document.getElementById('tail-direction').value;
    const alpha = parseFloat(document.getElementById('alpha-num').value) || 0.05;

    let zScore = 0;
    let pValue = 0;
    let critText = "";
    let critLeft = null, critRight = null;

    if (type === 'mean') {
        const mu0 = parseFloat(document.getElementById('mu0-num').value) || 100;
        const xbar = parseFloat(document.getElementById('xbar-num').value) || 105;
        const sigma = parseFloat(document.getElementById('sigma-num').value) || 15;
        const n = parseInt(document.getElementById('n-mean-num').value) || 30;
        
        zScore = (xbar - mu0) / (sigma / Math.sqrt(n));
    } else {
        const p0 = parseFloat(document.getElementById('p0-num').value) || 0.5;
        const phat = parseFloat(document.getElementById('phat-num').value) || 0.55;
        const n = parseInt(document.getElementById('n-prop-num').value) || 100;
        
        zScore = (phat - p0) / Math.sqrt((p0 * (1 - p0)) / n);
    }

    // Determine tail metrics boundary structures
    if (tail === 'two-tailed') {
        pValue = 2 * (1 - normalCDF(Math.abs(zScore)));
        critRight = computeZPercentile(1 - (alpha / 2));
        critLeft = -critRight;
        critText = `±${critRight.toFixed(3)}`;
    } else if (tail === 'right-tailed') {
        pValue = 1 - normalCDF(zScore);
        critRight = computeZPercentile(1 - alpha);
        critText = `+${critRight.toFixed(3)}`;
    } else {
        pValue = normalCDF(zScore);
        critLeft = computeZPercentile(alpha);
        critText = `${critLeft.toFixed(3)}`;
    }

    const rejectH0 = pValue < alpha;
    updateManualDisplayDOM(zScore, pValue, critText, rejectH0, alpha, tail);
    renderNormalDistributionCurve('manualNormalChart', zScore, tail, alpha, critLeft, critRight, (inst) => manualChartInstance = inst, manualChartInstance);
}

function updateManualDisplayDOM(z, p, critStr, reject, alpha, tail) {
    document.getElementById('out-z').innerText = z.toFixed(3);
    document.getElementById('out-p').innerText = p.toFixed(4);
    document.getElementById('out-crit').innerText = critStr;

    const box = document.getElementById('out-decision-box');
    const title = document.getElementById('out-decision');
    const conclusion = document.getElementById('out-conclusion');

    if (reject) {
        box.className = "decision-box reject";
        title.innerText = "Decision: Reject H₀";
        conclusion.innerText = `Since p-value (${p.toFixed(4)}) < α (${alpha}), we have statistically significant evidence to reject the null hypothesis in favor of the alternative (${tail}).`;
    } else {
        box.className = "decision-box fail-reject";
        title.innerText = "Decision: Fail to Reject H₀";
        conclusion.innerText = `Since p-value (${p.toFixed(4)}) ≥ α (${alpha}), we fail to reject the null hypothesis. There is insufficient evidence to support the alternative effect.`;
    }
}

// --- CSV PROCESSING ENGINE (C9) ---
function processCSVUpload() {
    const fileInput = document.getElementById('csv-file');
    const errBox = document.getElementById('csv-error-msg');
    const mappingControls = document.getElementById('csv-mapping-controls');
    
    errBox.classList.add('hidden');
    if (!fileInput.files.length) return;

    const file = fileInput.files[0];
    const reader = new FileReader();

    reader.onload = function(e) {
        const text = e.target.result;
        parseCSVTextMatrix(text);
    };
    reader.readAsText(file);
}

function parseCSVTextMatrix(text) {
    const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line.length > 0);
    if(lines.length < 2) {
        showCSVError("Malformed file frame structure: Requires a header definition row and observation records.");
        return;
    }

    // Handle standard comma or semicolon separation
    const delimiter = lines[0].includes(';') ? ';' : ',';
    const headers = lines[0].split(delimiter).map(h => h.replace(/^["']|["']$/g, '').trim());

    const rows = [];
    for(let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(delimiter).map(p => p.replace(/^["']|["']$/g, '').trim());
        if(parts.length === headers.length) {
            rows.push(parts);
        }
    }

    parsedCSVRawData = { headers, rows };
    
    // Populate column configuration selectors
    const groupSel = document.getElementById('csv-group-col');
    const dataSel = document.getElementById('csv-data-col');
    
    groupSel.innerHTML = '';
    dataSel.innerHTML = '';

    headers.forEach((h, idx) => {
        groupSel.options[groupSel.options.length] = new Option(h, idx);
        dataSel.options[dataSel.options.length] = new Option(h, idx);
    });

    // Smart-detect column defaults (C9 requirement 3)
    if(headers.length >= 2) {
        groupSel.value = 0;
        dataSel.value = 1;
    }

    document.getElementById('csv-mapping-controls').classList.remove('hidden');
    document.getElementById('csv-tail-direction').disabled = false;
    remapCSVColumns();
}

function remapCSVColumns() {
    if(!parsedCSVRawData) return;
    
    const groupIdx = parseInt(document.getElementById('csv-group-col').value);
    const groups = [...new Set(parsedCSVRawData.rows.map(r => r[groupIdx]))].filter(g => g !== "");

    const bSel = document.getElementById('csv-benchmark-group');
    const tSel = document.getElementById('csv-test-group');
    
    bSel.innerHTML = '';
    tSel.innerHTML = '';

    groups.forEach(g => {
        bSel.options[bSel.options.length] = new Option(g, g);
        tSel.options[tSel.options.length] = new Option(g, g);
    });

    if(groups.length >= 2) {
        tSel.value = groups[1];
    }

    runCSVHypothesisTest();
}

function runCSVHypothesisTest() {
    const errBox = document.getElementById('csv-error-msg');
    const displayBox = document.getElementById('csv-results-display');
    
    if(!parsedCSVRawData) return;

    const groupIdx = parseInt(document.getElementById('csv-group-col').value);
    const dataIdx = parseInt(document.getElementById('csv-data-col').value);
    const benchGroupLabel = document.getElementById('csv-benchmark-group').value;
    const testGroupLabel = document.getElementById('csv-test-group').value;
    const tail = document.getElementById('csv-tail-direction').value;

    if (benchGroupLabel === testGroupLabel) {
        showCSVError("Benchmark group and experimental comparison group must be distinct.");
        displayBox.classList.add('hidden');
        return;
    }

    errBox.classList.add('hidden');
    displayBox.classList.remove('hidden');

    // Filter subsets
    const benchData = parsedCSVRawData.rows.filter(r => r[groupIdx] === benchGroupLabel).map(r => parseFloat(r[dataIdx])).filter(v => !isNaN(v));
    const testData = parsedCSVRawData.rows.filter(r => r[groupIdx] === testGroupLabel).map(r => parseFloat(r[dataIdx])).filter(v => !isNaN(v));

    if(benchData.length < 2 || testData.length < 2) {
        showCSVError("Insufficient valid tracking items found in target columns (Minimum: 2 observations per cell cohort).");
        displayBox.classList.add('hidden');
        return;
    }

    // Compute metrics profiles (C9 requirement 4)
    const stats = {
        bench: calcSummaryStats(benchData),
        test: calcSummaryStats(testData)
    };

    // Render metrics tracking tables
    const tbody = document.getElementById('csv-table-body');
    tbody.innerHTML = `
        <tr><td>${benchGroupLabel} (Benchmark)</td><td>${stats.bench.n}</td><td>${stats.bench.mean.toFixed(4)}</td><td>${stats.bench.sd.toFixed(4)}</td></tr>
        <tr><td>${testGroupLabel} (Test)</td><td>${stats.test.n}</td><td>${stats.test.mean.toFixed(4)}</td><td>${stats.test.sd.toFixed(4)}</td></tr>
    `;

    // Two-Sample Standard Errors and Z-Test Engine Computation
    // Checks if working with a binary success profile (Proportion-based 0/1 file)
    const isProportion = benchData.every(v => v === 0 || v === 1) && testData.every(v => v === 0 || v === 1);
    let zScore = 0;

    if (isProportion) {
        const pPool = (stats.bench.sum + stats.test.sum) / (stats.bench.n + stats.test.n);
        const sePool = Math.sqrt(pPool * (1 - pPool) * (1 / stats.bench.n + 1 / stats.test.n));
        zScore = (stats.test.mean - stats.bench.mean) / sePool;
    } else {
        // Standard Means Form Calculation
        const seDiff = Math.sqrt((Math.pow(stats.bench.sd, 2) / stats.bench.n) + (Math.pow(stats.test.sd, 2) / stats.test.n));
        zScore = (stats.test.mean - stats.bench.mean) / seDiff;
    }

    let pValue = 0;
    const alpha = 0.05; // Standard evaluation default configuration marker

    if (tail === 'two-tailed') {
        pValue = 2 * (1 - normalCDF(Math.abs(zScore)));
    } else if (tail === 'right-tailed') {
        pValue = 1 - normalCDF(zScore);
    } else {
        pValue = normalCDF(zScore);
    }

    // Render results panels inside the DOM layout
    document.getElementById('csv-out-z').innerText = zScore.toFixed(3);
    document.getElementById('csv-out-p').innerText = pValue.toFixed(4);

    const cBox = document.getElementById('csv-out-decision-box');
    const cTitle = document.getElementById('csv-out-decision');
    const cConclusion = document.getElementById('csv-out-conclusion');

    const reject = pValue < alpha;
    if(reject) {
        cBox.className = "decision-box reject";
        cTitle.innerText = "Decision: Reject H₀";
        cConclusion.innerText = `Statistically clear variation verified. The data exhibits a reliable shift between tracking metrics cohorts (p = ${pValue.toFixed(4)}).`;
    } else {
        cBox.className = "decision-box fail-reject";
        cTitle.innerText = "Decision: Fail to Reject H₀";
        cConclusion.innerText = `No identifiable variations confirmed. Calculated deviations fallback within background margins (p = ${pValue.toFixed(4)}).`;
    }

    let critLeft = null, critRight = null;
    if (tail === 'two-tailed') { critRight = computeZPercentile(1 - (alpha/2)); critLeft = -critRight; }
    else if (tail === 'right-tailed') { critRight = computeZPercentile(1 - alpha); }
    else { critLeft = computeZPercentile(alpha); }

    renderNormalDistributionCurve('csvNormalChart', zScore, tail, alpha, critLeft, critRight, (inst) => csvChartInstance = inst, csvChartInstance);
}

function calcSummaryStats(arr) {
    const n = arr.length;
    const sum = arr.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    const variance = arr.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (n - 1);
    return { n, sum, mean, sd: Math.sqrt(variance) };
}

function showCSVError(msg) {
    const errBox = document.getElementById('csv-error-msg');
    errBox.innerText = msg;
    errBox.classList.remove('hidden');
}

// --- RENDERING CANVAS CHART TOOL (CHART.JS) ---
function renderNormalDistributionCurve(canvasId, observedZ, tail, alpha, critLeft, critRight, setGlobalRef, currentInstance) {
    if (currentInstance) currentInstance.destroy();

    const points = [];
    const shadingColors = [];
    const totalSteps = 160;
    
    // Evaluate across +/- 4 Standard Deviations range
    for (let i = 0; i <= totalSteps; i++) {
        const z = -4 + (i * 8 / totalSteps);
        const y = (1 / Math.sqrt(2 * Math.PI)) * Math.exp(-0.5 * z * z);
        points.push({ x: z, y: y });

        // Highlight/shade critical rejection zones
        let inRejectionZone = false;
        if (tail === 'two-tailed' && (z <= critLeft || z >= critRight)) inRejectionZone = true;
        else if (tail === 'right-tailed' && z >= critRight) inRejectionZone = true;
        else if (tail === 'left-tailed' && z <= critLeft) inRejectionZone = true;

        shadingColors.push(inRejectionZone ? 'rgba(231, 76, 60, 0.4)' : 'rgba(52, 152, 219, 0.1)');
    }

    const ctx = document.getElementById(canvasId).getContext('2d');
    const newInstance = new Chart(ctx, {
        type: 'line',
        data: {
            datasets: [
                {
                    label: 'Normal Standard Curve Standard Distribution',
                    data: points,
                    borderColor: '#2c3e50',
                    borderWidth: 2,
                    pointRadius: 0,
                    fill: true,
                    backgroundColor: shadingColors,
                    segment: {
                        backgroundColor: ctx => shadingColors[ctx.p0DataIndex]
                    }
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false }
            },
            scales: {
                x: {
                    type: 'linear',
                    position: 'bottom',
                    min: -4,
                    max: 4,
                    title: { display: true, text: 'Standard Deviations (z-Score Axis)' }
                },
                y: { display: false }
            }
        }
    });

    // Add a visual indicator marker line for the observed sample z-score
    newInstance.data.datasets.push({
        label: 'Observed Statistic Location',
        data: [{ x: observedZ, y: 0 }, { x: observedZ, y: 0.4 }],
        borderColor: '#9b59b6',
        borderWidth: 3,
        pointRadius: 0,
        borderDash: [5, 5],
        type: 'line'
    });
    newInstance.update();

    setGlobalRef(newInstance);
}