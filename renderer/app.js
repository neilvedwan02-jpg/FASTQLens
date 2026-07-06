const api = window.electronAPI;

// ── State ──
const state = {
  files: [],           // { path, name, result, progress }
  activeIndex: -1,
  recent: [],
  theme: localStorage.getItem('theme') || 'light',
};

// ── Init ──
document.addEventListener('DOMContentLoaded', () => {
  applyTheme(state.theme);
  loadRecent();
  renderRecentList();
  bindHomeEvents();
  bindAnalysisEvents();
  api.onAnalysisProgress(({ filePath, progress }) => {
    const f = state.files.find(f => f.path === filePath);
    if (f) {
      f.progress = progress;
      updateProgress(f);
    }
  });
});

// ── Theme ──
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  state.theme = theme;
  localStorage.setItem('theme', theme);
}

// ── Recent Files ──
function loadRecent() {
  try {
    const raw = localStorage.getItem('fastqlens_recent');
    if (raw) state.recent = JSON.parse(raw);
  } catch { state.recent = []; }
}

function saveRecent() {
  localStorage.setItem('fastqlens_recent', JSON.stringify(state.recent));
}

function addToRecent(filePath, name, status) {
  state.recent = state.recent.filter(r => r.path !== filePath);
  state.recent.unshift({ path: filePath, name, status, time: Date.now() });
  if (state.recent.length > 20) state.recent = state.recent.slice(0, 20);
  saveRecent();
  renderRecentList();
}

function renderRecentList() {
  const el = document.getElementById('recent-list');
  if (!state.recent.length) {
    el.innerHTML = '<div class="empty-state">No recent analyses</div>';
    return;
  }
  el.innerHTML = state.recent.map(r => `
    <div class="recent-item" data-path="${escapeHtml(r.path)}">
      <svg class="recent-item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
      </svg>
      <div class="recent-item-info">
        <div class="recent-item-name">${escapeHtml(r.name)}</div>
        <div class="recent-item-meta">${timeAgo(r.time)}</div>
      </div>
      <div class="file-list-item-status ${r.status}"></div>
    </div>
  `).join('');

  el.querySelectorAll('.recent-item').forEach(item => {
    item.addEventListener('click', () => {
      const filePath = item.dataset.path;
      analyzeFile(filePath);
    });
  });
}

// ── Home Events ──
function bindHomeEvents() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const openBtn = document.getElementById('open-file-btn');
  const clearBtn = document.getElementById('clear-recent-btn');

  dropZone.addEventListener('click', () => fileInput.click());
  dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const files = Array.from(e.dataTransfer.files).filter(f =>
      /\.(fastq|fq)(\.gz)?$/i.test(f.name)
    );
    files.forEach(f => analyzeFile(f.path));
  });

  fileInput.addEventListener('change', () => {
    Array.from(fileInput.files).forEach(f => analyzeFile(f.path));
    fileInput.value = '';
  });

  openBtn.addEventListener('click', async () => {
    const paths = await api.openFileDialog();
    paths.forEach(p => analyzeFile(p));
  });

  clearBtn.addEventListener('click', () => {
    state.recent = [];
    saveRecent();
    renderRecentList();
  });
}

// ── Analyze ──
async function analyzeFile(filePath) {
  const name = filePath.split(/[\\/]/).pop();
  const existing = state.files.find(f => f.path === filePath);
  if (existing) {
    const idx = state.files.indexOf(existing);
    switchToAnalysis(idx);
    return;
  }

  const entry = { path: filePath, name, result: null, progress: 0 };
  state.files.push(entry);
  const idx = state.files.length - 1;

  showView('analysis');
  renderFileList();
  switchToAnalysis(idx);

  const progressHtml = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:16px">
      <div class="spinner" style="width:24px;height:24px"></div>
      <div style="font-size:13px;color:var(--color-text-secondary)">Analyzing ${escapeHtml(name)}...</div>
      <div class="progress-bar" style="width:240px"><div class="progress-bar-fill" id="progress-fill" style="width:0%"></div></div>
    </div>`;
  document.getElementById('center-panel').innerHTML = progressHtml;

  const res = await api.analyzeFastq(filePath);
  if (res.success) {
    entry.result = res.data;
    entry.progress = 100;
    addToRecent(filePath, name, res.data.overallStatus);
    renderFileList();
    renderAnalysis(res.data);
  } else {
    entry.result = { error: res.error };
    renderError(res.error);
  }
}

function updateProgress(file) {
  const fill = document.getElementById('progress-fill');
  if (fill) fill.style.width = file.progress + '%';
}

// ── Views ──
function showView(name) {
  document.getElementById('home-view').classList.toggle('hidden', name !== 'home');
  document.getElementById('analysis-view').classList.toggle('hidden', name !== 'analysis');
  document.getElementById('compare-view').classList.toggle('hidden', name !== 'compare');
}

// ── Sidebar File List ──
function renderFileList() {
  const el = document.getElementById('file-list');
  el.innerHTML = state.files.map((f, i) => {
    const status = f.result?.overallStatus || '';
    return `
      <div class="file-list-item ${i === state.activeIndex ? 'active' : ''}" data-index="${i}">
        <div class="file-list-item-status ${status}"></div>
        <span class="file-list-item-name">${escapeHtml(f.name)}</span>
      </div>`;
  }).join('');

  el.querySelectorAll('.file-list-item').forEach(item => {
    item.addEventListener('click', () => switchToAnalysis(parseInt(item.dataset.index)));
  });
}

function switchToAnalysis(index) {
  state.activeIndex = index;
  renderFileList();
  const f = state.files[index];
  if (f?.result && !f.result.error) {
    renderAnalysis(f.result);
  } else if (f?.result?.error) {
    renderError(f.result.error);
  }
}

// ── Render Analysis ──
function renderAnalysis(data) {
  renderCenterPanel(data);
  renderRightPanel(data);
  renderBottomStrip(data);
}

function renderCenterPanel(data) {
  const el = document.getElementById('center-panel');
  const avgQ = data.avgQuality.toFixed(2);
  const lenMin = data.readLengths.length ? Math.min(...data.readLengths) : 0;
  const lenMax = data.readLengths.length ? Math.max(...data.readLengths) : 0;

  el.innerHTML = `
    <div style="margin-bottom:20px">
      <h2 style="font-size:18px;font-weight:600;margin-bottom:4px">${escapeHtml(data.sampleName)}</h2>
      <div style="font-size:12px;color:var(--color-text-muted)">${data.readCount.toLocaleString()} reads -- ${lenMin}-${lenMax} bp</div>
    </div>

    <div class="metrics-grid">
      <div class="metric-card">
        <div class="metric-card-header">
          <span class="metric-card-label">Avg Quality</span>
          <span class="metric-card-status ${data.avgQuality >= 30 ? 'pass' : data.avgQuality >= 20 ? 'warn' : 'fail'}">${data.avgQuality >= 30 ? 'PASS' : data.avgQuality >= 20 ? 'WARN' : 'FAIL'}</span>
        </div>
        <div class="metric-card-value">${avgQ}</div>
        <div class="metric-card-note">Phred score (Q30 = 99.9% accuracy)</div>
      </div>
      <div class="metric-card">
        <div class="metric-card-header">
          <span class="metric-card-label">Read Count</span>
          <span class="metric-card-status pass">INFO</span>
        </div>
        <div class="metric-card-value">${formatNumber(data.readCount)}</div>
        <div class="metric-card-note">Total sequenced reads</div>
      </div>
      <div class="metric-card">
        <div class="metric-card-header">
          <span class="metric-card-label">Adapter Content</span>
          <span class="metric-card-status ${data.adapterScore < 3 ? 'pass' : data.adapterScore < 10 ? 'warn' : 'fail'}">${data.adapterScore < 3 ? 'PASS' : data.adapterScore < 10 ? 'WARN' : 'FAIL'}</span>
        </div>
        <div class="metric-card-value">${data.adapterScore.toFixed(1)}%</div>
        <div class="metric-card-note">Illumina adapter contamination</div>
      </div>
      <div class="metric-card">
        <div class="metric-card-header">
          <span class="metric-card-label">Duplication</span>
          <span class="metric-card-status ${data.duplicationRate < 30 ? 'pass' : 'warn'}">${data.duplicationRate < 30 ? 'PASS' : 'WARN'}</span>
        </div>
        <div class="metric-card-value">${data.duplicationRate.toFixed(1)}%</div>
        <div class="metric-card-note">Sequence duplication rate</div>
      </div>
    </div>

    <div class="charts-section">
      <div class="chart-card">
        <div class="chart-card-header">
          <span class="chart-card-title">Per-Base Quality</span>
        </div>
        <div class="chart-container"><canvas id="chart-quality"></canvas></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
        <div class="chart-card">
          <div class="chart-card-header">
            <span class="chart-card-title">GC Content Distribution</span>
          </div>
          <div class="chart-container"><canvas id="chart-gc"></canvas></div>
        </div>
        <div class="chart-card">
          <div class="chart-card-header">
            <span class="chart-card-title">Read Length Distribution</span>
          </div>
          <div class="chart-container"><canvas id="chart-length"></canvas></div>
        </div>
      </div>
      <div class="chart-card">
        <div class="chart-card-header">
          <span class="chart-card-title">Base Composition</span>
        </div>
        <div class="chart-container"><canvas id="chart-composition"></canvas></div>
      </div>
      <div class="chart-card">
        <div class="chart-card-header">
          <span class="chart-card-title">Quality Score Distribution</span>
        </div>
        <div class="chart-container"><canvas id="chart-qual-dist"></canvas></div>
      </div>
    </div>

    <div class="ai-panel" id="ai-panel">
      <div class="ai-panel-header">
        <h4>AI Analysis</h4>
        <span class="ai-badge">NIM</span>
      </div>
      <div id="ai-content">
        <button class="btn btn-sm btn-primary" id="ai-interpret-btn">Interpret QC Results</button>
        <button class="btn btn-sm btn-secondary" id="ai-recommend-btn" style="margin-left:8px">Recommend Next Steps</button>
      </div>
    </div>
  `;

  renderCharts(data);
  bindAiButtons(data);
}

function renderRightPanel(data) {
  const el = document.getElementById('right-panel-content');
  const statusClass = data.overallStatus;
  const statusText = data.overallStatus === 'pass' ? 'PASSED' : data.overallStatus === 'warn' ? 'WARNINGS' : 'FAILED';

  el.innerHTML = `
    <div class="verdict-card ${statusClass}">
      <div class="verdict-label">Overall Status</div>
      <div class="verdict-text">${statusText}</div>
    </div>
    ${data.warnings.map(w => `
      <div class="warning-item">
        <div class="warning-dot ${w.status}"></div>
        <div class="warning-content">
          <div class="warning-title">${escapeHtml(w.message)}</div>
          <div class="warning-desc">${escapeHtml(w.explanation)}</div>
          <div class="warning-action" data-warning="${escapeHtml(w.message)}" data-context="${escapeHtml(w.explanation)}">${escapeHtml(w.action)}</div>
        </div>
      </div>
    `).join('')}
  `;

  el.querySelectorAll('.warning-action').forEach(btn => {
    btn.addEventListener('click', () => {
      const warning = btn.dataset.warning;
      const context = btn.dataset.context;
      showAiExplanation(warning, context);
    });
  });
}

function renderBottomStrip(data) {
  const el = document.getElementById('bottom-strip');
  el.innerHTML = `
    <div class="bottom-strip-item">
      <strong>Reads:</strong> ${data.readCount.toLocaleString()}
    </div>
    <div class="bottom-strip-item">
      <strong>Avg Q:</strong> ${data.avgQuality.toFixed(2)}
    </div>
    <div class="bottom-strip-item">
      <strong>GC:</strong> ${(data.gcContent.reduce((a,b)=>a+b,0)/Math.max(data.gcContent.length,1)).toFixed(1)}%
    </div>
    <div class="bottom-strip-item">
      <strong>File:</strong> ${escapeHtml(data.sampleName)}
    </div>
    <div style="flex:1"></div>
    <div class="bottom-strip-item" style="color:var(--color-text-muted)">
      Analysis complete
    </div>
  `;
}

function renderError(error) {
  document.getElementById('center-panel').innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:12px">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--color-fail)" stroke-width="1.5">
        <circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/>
      </svg>
      <div style="font-size:14px;font-weight:600;color:var(--color-fail)">Analysis Failed</div>
      <div style="font-size:12px;color:var(--color-text-secondary);text-align:center;max-width:400px">${escapeHtml(error)}</div>
      <button class="btn btn-secondary btn-sm" onclick="showView('home')">Back to Home</button>
    </div>`;
  document.getElementById('right-panel-content').innerHTML = '';
  document.getElementById('bottom-strip').innerHTML = '';
}

// ── Analysis Events ──
function bindAnalysisEvents() {
  document.getElementById('back-to-home-btn').addEventListener('click', () => showView('home'));
  document.getElementById('add-more-btn').addEventListener('click', async () => {
    const paths = await api.openFileDialog();
    paths.forEach(p => analyzeFile(p));
  });
  document.getElementById('export-csv-btn').addEventListener('click', exportCsv);
  document.getElementById('export-pdf-btn').addEventListener('click', exportPdf);
}

// ── Charts ──
function renderCharts(data) {
  const chartDefaults = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 10 } } },
      y: { grid: { color: '#E2E5EA' }, ticks: { font: { size: 10 } } },
    },
  };

  // Per-base quality
  const qCtx = document.getElementById('chart-quality');
  if (qCtx) {
    const labels = data.qualityByPosition.map((_, i) => i + 1);
    const q30Line = new Array(labels.length).fill(30);
    const q20Line = new Array(labels.length).fill(20);
    new Chart(qCtx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Quality',
            data: data.qualityByPosition,
            borderColor: '#3B6EB5',
            backgroundColor: 'rgba(59,110,181,0.08)',
            fill: true,
            tension: 0.3,
            pointRadius: 0,
            borderWidth: 2,
          },
          {
            label: 'Q30',
            data: q30Line,
            borderColor: 'rgba(45,138,86,0.4)',
            borderDash: [4, 4],
            pointRadius: 0,
            borderWidth: 1,
          },
          {
            label: 'Q20',
            data: q20Line,
            borderColor: 'rgba(192,123,42,0.4)',
            borderDash: [4, 4],
            pointRadius: 0,
            borderWidth: 1,
          },
        ],
      },
      options: {
        ...chartDefaults,
        plugins: {
          legend: { display: true, position: 'top', labels: { boxWidth: 12, font: { size: 10 } } },
          tooltip: { mode: 'index', intersect: false },
        },
        scales: {
          ...chartDefaults.scales,
          x: { ...chartDefaults.scales.x, title: { display: true, text: 'Position (bp)', font: { size: 10 } } },
          y: { ...chartDefaults.scales.y, title: { display: true, text: 'Phred Score', font: { size: 10 } }, min: 0, max: 42 },
        },
      },
    });
  }

  // GC Content
  const gcCtx = document.getElementById('chart-gc');
  if (gcCtx) {
    const gcLabels = data.gcContent.map((_, i) => `${i * 2}-${i * 2 + 2}`);
    new Chart(gcCtx, {
      type: 'bar',
      data: {
        labels: gcLabels,
        datasets: [{
          data: data.gcContent,
          backgroundColor: 'rgba(59,110,181,0.6)',
          borderColor: '#3B6EB5',
          borderWidth: 1,
          barPercentage: 1.0,
          categoryPercentage: 1.0,
        }],
      },
      options: {
        ...chartDefaults,
        scales: {
          ...chartDefaults.scales,
          x: { ...chartDefaults.scales.x, title: { display: true, text: 'GC %', font: { size: 10 } } },
          y: { ...chartDefaults.scales.y, title: { display: true, text: '% Reads', font: { size: 10 } } },
        },
      },
    });
  }

  // Read Length
  const lenCtx = document.getElementById('chart-length');
  if (lenCtx && data.lengthDistribution.length) {
    const top = data.lengthDistribution.slice(0, 50);
    new Chart(lenCtx, {
      type: 'bar',
      data: {
        labels: top.map(d => d.length),
        datasets: [{
          data: top.map(d => d.count),
          backgroundColor: 'rgba(107,163,214,0.6)',
          borderColor: '#6BA3D6',
          borderWidth: 1,
          barPercentage: 1.0,
          categoryPercentage: 1.0,
        }],
      },
      options: {
        ...chartDefaults,
        scales: {
          ...chartDefaults.scales,
          x: { ...chartDefaults.scales.x, title: { display: true, text: 'Length (bp)', font: { size: 10 } } },
          y: { ...chartDefaults.scales.y, title: { display: true, text: 'Count', font: { size: 10 } } },
        },
      },
    });
  }

  // Base Composition
  const compCtx = document.getElementById('chart-composition');
  if (compCtx && data.baseComposition.length) {
    const step = Math.max(1, Math.floor(data.baseComposition.length / 50));
    const sampled = data.baseComposition.filter((_, i) => i % step === 0);
    new Chart(compCtx, {
      type: 'line',
      data: {
        labels: sampled.map(d => d.position + 1),
        datasets: [
          { label: 'A', data: sampled.map(d => d.A), borderColor: '#B53B3B', pointRadius: 0, borderWidth: 1.5 },
          { label: 'T', data: sampled.map(d => d.T), borderColor: '#3B6EB5', pointRadius: 0, borderWidth: 1.5 },
          { label: 'G', data: sampled.map(d => d.G), borderColor: '#2D8A56', pointRadius: 0, borderWidth: 1.5 },
          { label: 'C', data: sampled.map(d => d.C), borderColor: '#C07B2A', pointRadius: 0, borderWidth: 1.5 },
          { label: 'N', data: sampled.map(d => d.N), borderColor: '#9CA3AF', pointRadius: 0, borderWidth: 1, borderDash: [3, 3] },
        ],
      },
      options: {
        ...chartDefaults,
        plugins: {
          legend: { display: true, position: 'top', labels: { boxWidth: 12, font: { size: 10 } } },
          tooltip: { mode: 'index', intersect: false },
        },
        scales: {
          ...chartDefaults.scales,
          x: { ...chartDefaults.scales.x, title: { display: true, text: 'Position (bp)', font: { size: 10 } } },
          y: { ...chartDefaults.scales.y, title: { display: true, text: '%', font: { size: 10 } }, min: 0, max: 100 },
        },
      },
    });
  }

  // Quality Distribution
  const qdCtx = document.getElementById('chart-qual-dist');
  if (qdCtx) {
    const labels = data.qualityDistribution.map((_, i) => i);
    new Chart(qdCtx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data: data.qualityDistribution,
          backgroundColor: labels.map(q => q >= 30 ? 'rgba(45,138,86,0.6)' : q >= 20 ? 'rgba(192,123,42,0.6)' : 'rgba(181,59,59,0.6)'),
          borderWidth: 0,
          barPercentage: 1.0,
          categoryPercentage: 1.0,
        }],
      },
      options: {
        ...chartDefaults,
        scales: {
          ...chartDefaults.scales,
          x: { ...chartDefaults.scales.x, title: { display: true, text: 'Quality Score', font: { size: 10 } } },
          y: { ...chartDefaults.scales.y, title: { display: true, text: 'Read Count', font: { size: 10 } } },
        },
      },
    });
  }
}

// ── AI Features ──
function bindAiButtons(data) {
  document.getElementById('ai-interpret-btn')?.addEventListener('click', async () => {
    const content = document.getElementById('ai-content');
    content.innerHTML = aiLoadingHtml();
    try {
      const text = await api.interpretQc(data);
      content.innerHTML = `<div class="ai-response">${escapeHtml(text)}</div>
        <div style="margin-top:8px"><button class="btn btn-sm btn-secondary" id="ai-interpret-btn">Re-run</button>
        <button class="btn btn-sm btn-secondary" id="ai-recommend-btn" style="margin-left:8px">Recommend Next Steps</button></div>`;
      bindAiButtons(data);
    } catch (e) {
      content.innerHTML = `<div class="ai-response" style="color:var(--color-fail)">Error: ${escapeHtml(e.message)}</div>
        <div style="margin-top:8px"><button class="btn btn-sm btn-primary" id="ai-interpret-btn">Retry</button></div>`;
      bindAiButtons(data);
    }
  });

  document.getElementById('ai-recommend-btn')?.addEventListener('click', async () => {
    const content = document.getElementById('ai-content');
    content.innerHTML = aiLoadingHtml();
    try {
      const text = await api.recommendNextSteps(data);
      content.innerHTML = `<div class="ai-response">${escapeHtml(text)}</div>
        <div style="margin-top:8px"><button class="btn btn-sm btn-secondary" id="ai-interpret-btn">Interpret QC Results</button>
        <button class="btn btn-sm btn-secondary" id="ai-recommend-btn" style="margin-left:8px">Re-run</button></div>`;
      bindAiButtons(data);
    } catch (e) {
      content.innerHTML = `<div class="ai-response" style="color:var(--color-fail)">Error: ${escapeHtml(e.message)}</div>
        <div style="margin-top:8px"><button class="btn btn-sm btn-primary" id="ai-recommend-btn">Retry</button></div>`;
      bindAiButtons(data);
    }
  });
}

async function showAiExplanation(warning, context) {
  const panel = document.getElementById('right-panel-content');
  const existing = document.getElementById('ai-explanation-inline');
  if (existing) existing.remove();

  const div = document.createElement('div');
  div.id = 'ai-explanation-inline';
  div.style.marginTop = '12px';
  div.innerHTML = aiLoadingHtml();
  panel.appendChild(div);

  try {
    const text = await api.explainWarning(warning, context);
    div.innerHTML = `<div class="ai-response" style="margin-top:0">${escapeHtml(text)}</div>`;
  } catch (e) {
    div.innerHTML = `<div class="ai-response" style="color:var(--color-fail)">Could not load explanation: ${escapeHtml(e.message)}</div>`;
  }
}

function aiLoadingHtml() {
  return `<div class="ai-loading">
    <div class="ai-loading-dots"><span></span><span></span><span></span></div>
    Analyzing with AI...
  </div>`;
}

// ── Export ──
function exportCsv() {
  const f = state.files[state.activeIndex];
  if (!f?.result) return;
  const d = f.result;
  const rows = [
    ['Metric', 'Value'],
    ['Sample Name', d.sampleName],
    ['Read Count', d.readCount],
    ['Average Quality', d.avgQuality.toFixed(2)],
    ['Adapter Score %', d.adapterScore.toFixed(2)],
    ['Duplication Rate %', d.duplicationRate.toFixed(1)],
    ['Overall Status', d.overallStatus],
    ...d.warnings.map(w => [`Warning: ${w.message}`, w.status]),
  ];
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  downloadFile(csv, `${d.sampleName}_qc.csv`, 'text/csv');
}

function exportPdf() {
  window.print();
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Utils ──
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatNumber(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return n.toString();
}

function timeAgo(ts) {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}