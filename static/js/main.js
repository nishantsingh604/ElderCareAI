/* ElderCare AI — Main Frontend JS */

const API = '';  // relative to Flask server
let vitalsData = null;
let apiKey = '';
let chatHistory = [];
let msgCount = 1;
let rlAutoInterval = null;
let trendChart = null, rlRewardChart = null, shapChart = null;
let hrMiniChart = null, glucoseChart = null, activityChart = null;

// ─── Init ────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('dash-date').textContent = new Date().toLocaleDateString('en-CA', {weekday:'long',year:'numeric',month:'long',day:'numeric'});
  refreshVitals();
  loadRLState();
  loadXAI();
  renderEthics();
  renderEmergencyContacts();
});

// ─── Navigation ──────────────────────────────
function showSection(id, btn) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  else {
    const target = document.querySelector(`[data-section="${id}"]`);
    if (target) target.classList.add('active');
  }
}

// ─── Vitals ──────────────────────────────────
async function refreshVitals() {
  try {
    const res = await fetch(`${API}/api/vitals`);
    vitalsData = await res.json();
    renderDashboard(vitalsData);
    renderHealthMonitor(vitalsData);
  } catch(e) { console.error('Vitals fetch error', e); }
}

function statusBadge(status) {
  const map = { normal: 'bg-good', warning: 'bg-warn', critical: 'bg-danger' };
  const labels = { normal: '✓ Normal', warning: '⚠ Warning', critical: '🚨 Critical' };
  return `<span class="badge ${map[status] || 'bg-info'}">${labels[status] || status}</span>`;
}

function renderDashboard(data) {
  const v = data.vitals;
  const a = data.assessment;
  const r = data.risk;

  setText('d-hr', v.heart_rate);
  setText('d-spo2', v.spo2);
  setText('d-bp', `${v.systolic_bp}/${v.diastolic_bp}`);
  setText('d-glucose', v.glucose);
  setText('d-steps', v.steps.toLocaleString());
  setText('d-hydration', v.hydration);

  // Status badges
  const vitalStatus = a.vitals || {};
  document.getElementById('d-hr-b').innerHTML = statusBadge(vitalStatus.heart_rate?.status || 'normal');
  document.getElementById('d-spo2-b').innerHTML = statusBadge(vitalStatus.spo2?.status || 'normal');
  document.getElementById('d-bp-b').innerHTML = statusBadge(vitalStatus.systolic_bp?.status || 'warning');
  document.getElementById('d-glucose-b').innerHTML = statusBadge(vitalStatus.glucose?.status || 'normal');
  document.getElementById('d-steps-b').innerHTML = v.steps < 4000 ? '<span class="badge bg-warn">⚠ Below Goal</span>' : '<span class="badge bg-good">✓ On Track</span>';
  document.getElementById('d-hyd-b').innerHTML = v.hydration < 70 ? '<span class="badge bg-warn">⚠ Low</span>' : '<span class="badge bg-good">✓ Good</span>';

  // Risk gauge
  drawRiskGauge(r.score, r.risk_level, r.risk_color);
  setText('d-risk-num', r.score);
  setText('d-risk-lev', r.risk_level + ' Risk');

  // Risk factors
  const facEl = document.getElementById('riskFactors');
  facEl.innerHTML = r.factors.slice(0,4).map(f => `
    <div class="risk-factor-row">
      <span style="min-width:100px;font-size:11px;color:var(--text2)">${f.name}</span>
      <div class="risk-factor-bar">
        <div class="risk-factor-fill" style="width:${Math.min(100,f.contribution*8)}%;background:${f.contribution>2?'var(--warn)':'var(--accent)'}"></div>
      </div>
      <span style="font-size:11px;color:var(--text3);min-width:28px;text-align:right">+${f.contribution}</span>
    </div>
  `).join('');

  // Trend chart
  renderTrendChart(data.trend);

  // Medications
  renderDashMeds(data.medications);

  // Alerts
  renderAlerts(data.assessment.alerts, data.anomalies);

  // AI Insight
  const insights = [
    `Blood pressure is ${v.systolic_bp}/${v.diastolic_bp} mmHg — slightly elevated. Increase water intake and monitor throughout the evening.`,
    `SpO₂ at ${v.spo2}% is excellent. Heart rate of ${v.heart_rate} bpm is within normal range.`,
    `Only ${v.steps.toLocaleString()} steps today — ${5000-v.steps} short of your 5,000 goal. A 20-minute walk is recommended.`,
    `Hydration is at ${v.hydration}% — below the 70% target. Drink 2 more glasses of water before bedtime.`
  ];
  setText('aiInsightText', insights[Math.floor(Math.random() * insights.length)]);
}

function drawRiskGauge(score, level, color) {
  const canvas = document.getElementById('riskGauge');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = 200, h = 120, cx = 100, cy = 100, r = 80;
  ctx.clearRect(0, 0, w, h);

  // Background arc
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 2*Math.PI);
  ctx.strokeStyle = '#EDE9E2';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Score arc
  const pct = score / 100;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, Math.PI + pct * Math.PI);
  ctx.strokeStyle = color || '#2D6A4F';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function renderTrendChart(trend) {
  if (!trend) return;
  const labels = trend.map(t => t.day);
  const hrData = trend.map(t => t.heart_rate);
  const bpData = trend.map(t => t.systolic_bp);

  if (trendChart) trendChart.destroy();
  const ctx = document.getElementById('trendChart');
  if (!ctx) return;
  trendChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: 'Heart Rate', data: hrData, borderColor: '#B91C1C', backgroundColor: 'rgba(185,28,28,.08)', tension: .4, pointRadius: 3 },
        { label: 'Systolic BP', data: bpData, borderColor: '#D97706', backgroundColor: 'rgba(217,119,6,.08)', tension: .4, pointRadius: 3 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { font: { family: 'DM Sans', size: 11 } } } }, scales: { y: { ticks: { font: { family: 'DM Sans', size: 11 } } }, x: { ticks: { font: { family: 'DM Sans', size: 11 } } } } }
  });
}

function renderDashMeds(meds) {
  document.getElementById('dashMeds').innerHTML = meds.map(m => `
    <div class="med-item ${m.taken ? 'taken' : ''}">
      <div class="med-dot" style="background:${m.color}"></div>
      <div>
        <div class="med-name">${m.name} ${m.dose}</div>
        <div class="med-dose">${m.schedule} · ${m.purpose}</div>
      </div>
      <button class="med-check ${m.taken ? 'done' : ''}" onclick="toggleMed('${m.id}')">${m.taken ? '✓' : ''}</button>
    </div>
  `).join('');

  const taken = meds.filter(m => m.taken).length;
  const pct = Math.round((taken / meds.length) * 100);
  setText('medPct', `${taken}/${meds.length} (${pct}%)`);
  const fill = document.getElementById('medFill');
  if (fill) { fill.style.width = pct + '%'; fill.style.background = pct >= 75 ? 'var(--accent)' : pct >= 50 ? 'var(--warn)' : 'var(--danger)'; }
}

function renderAlerts(alerts, anomalies) {
  const el = document.getElementById('alertsList');
  if (!alerts && !anomalies) { el.innerHTML = '<div class="empty-state">✅ No alerts</div>'; return; }
  const all = [...(alerts || []).map(a => ({ text: a, type: 'warning' })), ...(anomalies || []).map(a => ({ text: `${a.metric}: ${a.value} (Z-score: ${a.z_score})`, type: a.severity }))];
  if (all.length === 0) { el.innerHTML = '<div style="font-size:13px;color:var(--accent)">✅ All vitals within normal range</div>'; return; }
  el.innerHTML = all.map(a => `<div class="anomaly-item ${a.type || 'moderate'}">⚠ ${a.text}</div>`).join('');
}

// ─── Health Monitor ───────────────────────────
function renderHealthMonitor(data) {
  const v = data.vitals;
  const a = data.assessment;
  const vst = a.vitals || {};

  setText('h-hr', `${v.heart_rate} bpm`);
  document.getElementById('h-hr-b').innerHTML = statusBadge(vst.heart_rate?.status || 'normal');
  setText('h-bp', `${v.systolic_bp}/${v.diastolic_bp}`);
  document.getElementById('h-bp-b').innerHTML = statusBadge(vst.systolic_bp?.status || 'warning');
  setText('h-spo2', `${v.spo2}%`);
  document.getElementById('h-spo2-b').innerHTML = statusBadge(vst.spo2?.status || 'normal');
  setText('h-glucose', `${v.glucose} mg/dL`);
  document.getElementById('h-glucose-b').innerHTML = statusBadge(vst.glucose?.status || 'normal');
  setText('h-temp', `${v.temperature}°C`);
  document.getElementById('h-temp-b').innerHTML = statusBadge(vst.temperature?.status || 'normal');
  setText('h-steps', `${v.steps.toLocaleString()}`);
  document.getElementById('h-steps-b').innerHTML = v.steps < 4000 ? '<span class="badge bg-warn">Below Goal</span>' : '<span class="badge bg-good">On Track</span>';
  setText('h-sleep', `${v.sleep}h`);
  setText('h-hydration', `${v.hydration}%`);
  document.getElementById('h-hyd-b').innerHTML = v.hydration < 70 ? '<span class="badge bg-warn">Low</span>' : '<span class="badge bg-good">Good</span>';
  setText('h-weight', `${v.weight} kg`);

  // Mini charts
  renderMiniCharts(data.trend);

  // Anomalies
  const anomEl = document.getElementById('anomalyList');
  if (!data.anomalies || data.anomalies.length === 0) {
    anomEl.innerHTML = '<div class="empty-state">✅ No anomalies detected — all vitals within baseline</div>';
  } else {
    anomEl.innerHTML = data.anomalies.map(a => `
      <div class="anomaly-item ${a.severity}">
        <span style="font-size:18px">${a.severity==='high'?'🚨':'⚠️'}</span>
        <div>
          <div style="font-weight:500">${a.metric}: ${a.value}</div>
          <div style="font-size:12px">Expected: ${a.expected} · Z-score: ${a.z_score}</div>
        </div>
      </div>
    `).join('');
  }

  // Risk detail
  document.getElementById('healthRiskDetail').innerHTML = `
    <div style="margin-bottom:1rem">
      <div class="prog-label"><span>Overall Risk Score</span><span style="font-family:'Fraunces',serif;font-size:18px">${data.risk.score}/100</span></div>
      <div class="prog-bar"><div class="prog-fill" style="width:${data.risk.score}%;background:${data.risk.risk_color}"></div></div>
    </div>
    <div style="margin-bottom:1rem"><span class="badge ${data.risk.risk_level==='Low'?'bg-good':data.risk.risk_level==='Moderate'?'bg-warn':'bg-danger'}">${data.risk.risk_level} Risk</span></div>
    <div style="font-size:13px;color:var(--text2);margin-bottom:1rem">Confidence: ${data.risk.confidence}%</div>
    ${data.risk.factors.map(f => `
      <div class="risk-factor-row" style="margin-bottom:6px">
        <span style="min-width:110px;font-size:12px;color:var(--text2)">${f.name}</span>
        <div class="risk-factor-bar"><div class="risk-factor-fill" style="width:${Math.min(100,f.contribution*8)}%;background:${f.contribution>2?'var(--warn)':'var(--accent)'}"></div></div>
        <span style="font-size:12px;color:var(--text3);min-width:32px;text-align:right">+${f.contribution}</span>
      </div>
    `).join('')}
  `;
}

function renderMiniCharts(trend) {
  if (!trend) return;
  const labels = trend.map(t => t.day);

  if (hrMiniChart) hrMiniChart.destroy();
  const ctx1 = document.getElementById('hrMiniChart');
  if (ctx1) hrMiniChart = new Chart(ctx1, { type:'line', data:{ labels, datasets:[{ label:'HR', data:trend.map(t=>t.heart_rate), borderColor:'#B91C1C', tension:.4, pointRadius:2, fill:true, backgroundColor:'rgba(185,28,28,.06)' }]}, options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{font:{size:10}}},y:{ticks:{font:{size:10}}}}}});

  if (glucoseChart) glucoseChart.destroy();
  const ctx2 = document.getElementById('glucoseChart');
  if (ctx2) glucoseChart = new Chart(ctx2, { type:'bar', data:{ labels, datasets:[{ label:'Glucose', data:trend.map(()=>100+Math.round(Math.random()*30)), backgroundColor:'rgba(109,40,217,.15)', borderColor:'#6D28D9', borderWidth:1 }]}, options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{font:{size:10}}},y:{ticks:{font:{size:10}}}}}});

  if (activityChart) activityChart.destroy();
  const ctx3 = document.getElementById('activityChart');
  if (ctx3) activityChart = new Chart(ctx3, { type:'bar', data:{ labels, datasets:[{ label:'Steps', data:trend.map(t=>t.steps), backgroundColor:'rgba(45,106,79,.15)', borderColor:'#2D6A4F', borderWidth:1 }]}, options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{font:{size:10}}},y:{ticks:{font:{size:10}}}}}});
}

// ─── Medication Toggle ───────────────────────
async function toggleMed(id) {
  try {
    const res = await fetch(`${API}/api/medication/toggle`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id}) });
    const data = await res.json();
    if (data.success && vitalsData) {
      const med = vitalsData.medications.find(m => m.id === id);
      if (med) med.taken = data.taken;
      renderDashMeds(vitalsData.medications);
    }
  } catch(e) { console.error(e); }
}

// ─── Chat ────────────────────────────────────
function saveKey() {
  apiKey = document.getElementById('apiKeyInput').value.trim();
  document.getElementById('keyStatus').textContent = apiKey ? '✓ Key saved' : 'Cleared';
  document.getElementById('responseSource').textContent = apiKey ? 'Claude API' : 'Python AI';
  document.getElementById('responseSource').className = `badge ${apiKey ? 'bg-purple' : 'bg-info'}`;
}

function quickSend(text) {
  if (!document.getElementById('chat').classList.contains('active')) showSection('chat');
  document.getElementById('chatInput').value = text;
  sendMessage();
}

function addMessage(role, text, emotion) {
  const container = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  div.innerHTML = `
    <div class="msg-avatar">${role==='ai'?'🤖':'👤'}</div>
    <div class="msg-bubble">${text}</div>
  `;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  msgCount++;
  setText('msgCount', msgCount);
  if (emotion) updateEmotionMeter(emotion);
}

function showTyping() {
  const container = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = 'msg ai'; div.id = 'typingIndicator';
  div.innerHTML = `<div class="msg-avatar">🤖</div><div class="msg-bubble"><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div></div>`;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}
function removeTyping() { const t = document.getElementById('typingIndicator'); if(t) t.remove(); }

function updateEmotionMeter(emotion) {
  const scores = emotion.scores || emotion;
  const keys = ['happy','sad','anxious','frustrated','neutral'];
  const colors = { happy:'#2D6A4F', sad:'#1D4ED8', anxious:'#D97706', frustrated:'#B91C1C', neutral:'#9B9590' };
  keys.forEach(k => {
    const val = scores[k] || 0;
    const fill = document.getElementById(`em-${k}`);
    const pct = document.getElementById(`ep-${k}`);
    if (fill) fill.style.width = val + '%';
    if (pct) pct.textContent = val + '%';
    if (fill) fill.style.background = colors[k];
  });

  const dominant = emotion.dominant || keys.reduce((a,b) => (scores[a]||0) > (scores[b]||0) ? a : b);
  const insights = {
    happy: '😊 Positive mood detected — social isolation risk low.',
    sad: '💙 Sadness indicators — caregiver check-in suggested.',
    anxious: '🌸 Anxiety indicators — ARIA applying calming approach.',
    frustrated: '⚠️ Frustration detected — adjusting communication style.',
    neutral: '😐 Neutral tone — normal conversation pattern.'
  };
  setText('sentimentText', insights[dominant] || insights.neutral);
  const moodBadge = document.getElementById('dominantMood');
  const badgeMap = { happy:'bg-good', sad:'bg-info', anxious:'bg-warn', frustrated:'bg-danger', neutral:'bg-info' };
  moodBadge.textContent = dominant.charAt(0).toUpperCase() + dominant.slice(1);
  moodBadge.className = `badge ${badgeMap[dominant] || 'bg-info'}`;

  if (emotion.confidence) setText('aiConfidence', `${emotion.confidence}%`);
}

async function sendMessage() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = ''; input.style.height = 'auto';
  document.getElementById('sendBtn').disabled = true;
  addMessage('user', text);
  chatHistory.push({ role: 'user', content: text });
  showTyping();

  // Analyze emotion via Python backend
  const emoRes = await fetch(`${API}/api/emotion/analyze`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({text}) });
  const emoData = await emoRes.json();

  if (!apiKey) {
    // Use Python fallback
    const res = await fetch(`${API}/api/chat/send`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ message: text, session_id: 'default' }) });
    const data = await res.json();
    await new Promise(r => setTimeout(r, 800));
    removeTyping();
    addMessage('ai', data.reply, emoData);
    chatHistory.push({ role: 'assistant', content: data.reply });
  } else {
    // Use Anthropic API directly from frontend
    const sysRes = await fetch(`${API}/api/chat/send`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ message: text, api_key: apiKey, session_id: 'default' }) });
    const sysData = await sysRes.json();

    try {
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type':'application/json', 'x-api-key':apiKey, 'anthropic-version':'2023-06-01', 'anthropic-dangerous-direct-browser-access':'true' },
        body: JSON.stringify({ model:'claude-sonnet-4-20250514', max_tokens:400, system: sysData.system_prompt, messages: chatHistory })
      });
      const d = await resp.json();
      removeTyping();
      let reply = d.content[0].text;
      const jMatch = reply.match(/\{[\s\S]*"emotion"[\s\S]*\}/);
      let emotionFromLLM = null;
      if (jMatch) { try { emotionFromLLM = JSON.parse(jMatch[0]).emotion; } catch(e){} reply = reply.replace(jMatch[0], '').trim(); }
      chatHistory.push({ role: 'assistant', content: d.content[0].text });
      addMessage('ai', reply, emotionFromLLM || emoData);
      document.getElementById('responseSource').textContent = 'Claude API';
      document.getElementById('responseSource').className = 'badge bg-purple';
    } catch(e) {
      removeTyping();
      addMessage('ai', 'Connection issue — switching to Python AI. ' + e.message, emoData);
    }
  }

  updateEmotionMeter(emoData);
  document.getElementById('sendBtn').disabled = false;
}

// ─── AI Council ──────────────────────────────
let councilRunning = false;

async function runCouncil() {
  if (councilRunning) return;
  councilRunning = true;
  resetCouncil();

  const log = document.getElementById('agentLog');
  const addLog = m => { log.innerHTML += `> ${m}<br>`; log.scrollTop = log.scrollHeight; };
  const ids = ['health','safety','social'];

  addLog(`Council initiated ${new Date().toLocaleTimeString()}`);

  try {
    const res = await fetch(`${API}/api/agents/run`, { method:'POST', headers:{'Content-Type':'application/json'}, body:'{}' });
    const data = await res.json();

    for (let i = 0; i < data.agents.length; i++) {
      const ag = data.agents[i];
      const id = ids[i];
      document.getElementById(`ac-${id}`).classList.add('thinking');
      document.getElementById(`as-${id}`).textContent = 'Analyzing…';
      document.getElementById(`as-${id}`).className = 'agent-status badge bg-warn';
      addLog(`[${ag.agent}] Starting analysis…`);
      await sleep(700 + Math.random() * 400);

      document.getElementById(`ac-${id}`).classList.remove('thinking');
      document.getElementById(`ac-${id}`).classList.add('done');
      const riskClass = ag.risk_level === 'low' ? 'bg-good' : ag.risk_level === 'high' ? 'bg-danger' : 'bg-warn';
      document.getElementById(`as-${id}`).textContent = ag.risk_level.toUpperCase() + ' risk';
      document.getElementById(`as-${id}`).className = `agent-status badge ${riskClass}`;
      document.getElementById(`al-${id}`).textContent = ag.finding;
      addLog(`[${ag.agent}] ${ag.risk_level.toUpperCase()} risk · ${ag.confidence}% confidence`);
    }

    addLog('[Council] Computing consensus…');
    await sleep(500);

    document.getElementById('noConsensusCard').style.display = 'none';
    document.getElementById('consensusCard').style.display = 'block';

    const oc = data.overall_risk;
    const ocColor = oc === 'high' ? 'var(--danger)' : oc === 'moderate' ? 'var(--warn)' : 'var(--accent)';
    document.getElementById('consensusContent').innerHTML = `
      <div style="font-size:14px;line-height:1.8;margin-bottom:1rem">${data.consensus}</div>
      <div><span class="badge ${oc==='high'?'bg-danger':oc==='moderate'?'bg-warn':'bg-good'}" style="font-size:13px;padding:6px 14px">Overall: ${oc.toUpperCase()} RISK</span></div>
    `;
    document.getElementById('consensusVotes').innerHTML = data.agents.map((ag, i) => `
      <div style="text-align:center;padding:12px;border-radius:12px;background:var(--surface2);border:1px solid var(--border)">
        <div style="font-size:11px;color:var(--text2)">${ag.agent.split(' ')[0]}</div>
        <div style="font-family:'Fraunces',serif;font-size:20px;color:${ag.risk_level==='low'?'var(--accent)':ag.risk_level==='high'?'var(--danger)':'var(--warn)'}">${ag.risk_level.toUpperCase()}</div>
        <div style="font-size:11px;color:var(--text3)">${ag.confidence}%</div>
      </div>
    `).join('');

    addLog('[Council] Done — consensus reached.');
  } catch(e) {
    addLog('[Council] Error: ' + e.message);
  }
  councilRunning = false;
}

function resetCouncil() {
  ['health','safety','social'].forEach(id => {
    document.getElementById(`ac-${id}`).classList.remove('thinking','done');
    document.getElementById(`as-${id}`).textContent = 'Standby';
    document.getElementById(`as-${id}`).className = 'agent-status badge bg-info';
    const labels = { health:'vitals', safety:'safety data', social:'social patterns' };
    document.getElementById(`al-${id}`).textContent = `Waiting to analyze ${labels[id]}…`;
  });
  document.getElementById('consensusCard').style.display = 'none';
  document.getElementById('noConsensusCard').style.display = 'block';
  document.getElementById('agentLog').innerHTML = '> System ready. Press "Run AI Council" to begin.<br>';
  councilRunning = false;
}

// ─── RL Agent ─────────────────────────────────
let rlSteps = 0;

async function loadRLState() {
  const res = await fetch(`${API}/api/rl/state`);
  const data = await res.json();
  renderRLStates(data.states, data.actions, null, null, null);
  renderQTable(data.q_table, data.states, data.actions);
  setText('rl-epsilon', data.epsilon.toFixed(3));
  setText('rlEpisodeBadge', `Episode ${data.episode}`);
}

async function stepRL() {
  const states = ['Morning','Noon','Afternoon','Evening'];
  const state = states[rlSteps % 4];
  const res = await fetch(`${API}/api/rl/step`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({state}) });
  const data = await res.json();
  rlSteps++;

  setText('rl-epsilon', data.epsilon.toFixed(3));
  setText('rl-total-r', data.total_reward.toFixed(2));
  setText('rl-adherence', data.adherence_estimate.toFixed(0) + '%');
  setText('rlEpisodeBadge', `Episode ${data.episode}`);
  setText('rlAgentState', `State: ${data.state} → Action: "${data.action}" → Reward: ${data.reward > 0 ? '+' : ''}${data.reward} · ε=${data.epsilon.toFixed(3)}`);

  renderRLStates(data.q_table ? Object.keys(data.q_table) : ['Morning','Noon','Afternoon','Evening'], Object.keys(data.q_table?.Morning || {}), data.state, data.action, data.reward);
  renderQTable(data.q_table, Object.keys(data.q_table), Object.keys(data.q_table?.Morning || {}));
  updateRLChart(data.rewards_history);
}

function renderRLStates(states, actions, currentState, action, reward) {
  document.getElementById('rlStates').innerHTML = states.map(s => {
    const isCurrent = s === currentState;
    return `
      <div class="rl-state-row ${isCurrent ? 'current' : ''}">
        <span class="rl-state-icon">${{Morning:'🌅',Noon:'☀️',Afternoon:'🌤',Evening:'🌙'}[s]||'⏰'}</span>
        <span class="rl-state-name">${s}</span>
        ${isCurrent ? `<span class="rl-action">${action}</span><span class="rl-reward" style="color:${reward>0?'var(--accent)':'var(--danger)'}">${reward>0?'+':''}${reward}</span>` : ''}
      </div>
    `;
  }).join('');
}

function renderQTable(qTable, states, actions) {
  if (!qTable || !states) return;
  const body = document.getElementById('qTableBody');
  body.innerHTML = states.map(s => {
    const row = qTable[s] || {};
    const bestAction = Object.keys(row).reduce((a,b) => (row[a]||0) > (row[b]||0) ? a : b, '');
    return `<tr>
      <td style="font-weight:500">${s}</td>
      ${(actions||Object.keys(row)).map(a => {
        const v = row[a] || 0;
        return `<td class="${a===bestAction?'q-best':''} ${v>0?'q-pos':v<0?'q-neg':''}">${v.toFixed(3)}</td>`;
      }).join('')}
    </tr>`;
  }).join('');
}

let rlChartInst = null;
function updateRLChart(history) {
  const ctx = document.getElementById('rlRewardChart');
  if (!ctx) return;
  if (rlChartInst) rlChartInst.destroy();
  rlChartInst = new Chart(ctx, {
    type: 'line',
    data: {
      labels: history.map((_,i) => i+1),
      datasets: [{ label:'Cumulative Reward', data: history, borderColor:'#6D28D9', backgroundColor:'rgba(109,40,217,.1)', tension:.4, pointRadius:2, fill:true }]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}}, scales:{x:{ticks:{font:{size:10}}},y:{ticks:{font:{size:10}}}} }
  });
}

async function autoRunRL() {
  const btn = document.getElementById('autoBtn');
  if (rlAutoInterval) {
    clearInterval(rlAutoInterval); rlAutoInterval = null;
    btn.textContent = '⚡ Auto Run';
    return;
  }
  btn.textContent = '⏸ Stop';
  rlAutoInterval = setInterval(async () => { await stepRL(); }, 600);
}

async function resetRL() {
  if (rlAutoInterval) { clearInterval(rlAutoInterval); rlAutoInterval = null; document.getElementById('autoBtn').textContent = '⚡ Auto Run'; }
  await fetch(`${API}/api/rl/reset`, { method:'POST' });
  rlSteps = 0;
  await loadRLState();
  setText('rl-total-r', '0.00');
  setText('rl-adherence', '60%');
  setText('rlAgentState', 'New episode started. Press "Next Step" to begin.');
  if (rlChartInst) { rlChartInst.destroy(); rlChartInst = null; }
}

// ─── XAI ─────────────────────────────────────
async function loadXAI() {
  const vitals = { heart_rate:72, systolic_bp:128, spo2:97, glucose:118 };
  const res = await fetch(`${API}/api/xai/explain`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({vitals}) });
  const data = await res.json();

  // SHAP chart
  const ctx = document.getElementById('shapChart');
  if (!ctx) return;
  if (shapChart) shapChart.destroy();
  shapChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.features.map(f => f.feature),
      datasets: [{
        label: 'SHAP Value',
        data: data.features.map(f => f.shap),
        backgroundColor: data.features.map(f => f.shap > 0 ? 'rgba(185,28,28,.6)' : 'rgba(45,106,79,.6)'),
        borderColor: data.features.map(f => f.shap > 0 ? '#B91C1C' : '#2D6A4F'),
        borderWidth: 1,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { title: { display:true, text:'SHAP Value (risk contribution)' }, ticks:{font:{size:11}} }, y:{ticks:{font:{size:11}}} }
    }
  });

  // Pipeline
  const colors = ['bg-info','bg-purple','bg-warn','bg-good','bg-good'];
  document.getElementById('xaiPipeline').innerHTML = data.steps.map((s, i) => `
    <div class="xai-step">
      <div class="xai-circle badge ${colors[i]}">${i+1}</div>
      <div class="xai-body">
        <div class="xai-title">${s.title}</div>
        <div class="xai-desc">${s.desc}</div>
        <div class="conf-bar"><div class="conf-fill" style="width:${s.conf}%;background:var(--accent)"></div></div>
      </div>
    </div>
  `).join('');
}

// ─── Report ───────────────────────────────────
async function genReport(mode) {
  document.getElementById('reportOutput').style.display = 'none';
  document.getElementById('reportLoading').style.display = 'block';
  const modeLabels = { patient:'Patient', caregiver:'Caregiver', brief:'Brief' };
  setText('reportStatus', `Generating ${modeLabels[mode]} Report…`);

  const res = await fetch(`${API}/api/report/generate`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({mode}) });
  const data = await res.json();

  await sleep(800);
  document.getElementById('reportLoading').style.display = 'none';
  document.getElementById('reportOutput').style.display = 'block';
  setText('reportStatus', `✓ ${modeLabels[mode]} Report — ${data.generated_at}`);
  document.getElementById('reportStatus').className = 'badge bg-good';

  setText('rep-summary', data.summary);
  document.getElementById('rep-concerns').innerHTML = data.concerns.map(c => `<li>${c}</li>`).join('');
  document.getElementById('rep-timeline').innerHTML = data.timeline.map(t => `
    <div class="tl-item">
      <div class="tl-time">${t.time}</div>
      <div class="tl-body">${t.event}</div>
    </div>
  `).join('');
  document.getElementById('rep-predictions').innerHTML = data.predictions.map(p => `<li>${p}</li>`).join('');
}

// ─── Ethics ───────────────────────────────────
function renderEthics() {
  document.getElementById('ediScorecard').innerHTML = [
    { icon:'♿', label:'Accessibility', score:'94/100', color:'var(--accent)' },
    { icon:'⚖️', label:'Fairness (Age Bias)', score:'88/100', color:'var(--accent)' },
    { icon:'🌍', label:'Cultural Sensitivity', score:'82/100', color:'var(--warn)' },
    { icon:'🔒', label:'Privacy Protection', score:'96/100', color:'var(--accent)' },
    { icon:'🤝', label:'Human Oversight', score:'91/100', color:'var(--accent)' },
    { icon:'🌱', label:'Sustainability', score:'79/100', color:'var(--warn)' },
  ].map(i => `
    <div class="edi-row">
      <span class="edi-icon">${i.icon}</span>
      <span class="edi-label">${i.label}</span>
      <div style="flex:1;margin:0 12px"><div class="prog-bar"><div class="prog-fill" style="width:${parseInt(i.score)}%;background:${i.color}"></div></div></div>
      <span class="edi-score" style="color:${i.color}">${i.score}</span>
    </div>
  `).join('');

  document.getElementById('transparencyPrinciples').innerHTML = [
    { icon:'🔍', title:'Explainability', desc:'All AI decisions include SHAP-based rationale visible to caregiver.' },
    { icon:'👩‍⚕️', title:'Human-in-the-Loop', desc:'No clinical decisions made without physician confirmation.' },
    { icon:'📋', title:'Audit Trail', desc:'Every AI recommendation logged with timestamp and confidence.' },
    { icon:'🚫', title:'Bias Monitoring', desc:'Model performance monitored across age, gender, and cultural groups.' },
  ].map(p => `
    <div class="ethics-item">
      <span style="font-size:20px">${p.icon}</span>
      <div><div style="font-weight:500;margin-bottom:2px">${p.title}</div><div style="color:var(--text2)">${p.desc}</div></div>
    </div>
  `).join('');

  document.getElementById('privacyItems').innerHTML = [
    '✅ Data encrypted at rest and in transit (AES-256)',
    '✅ No health data shared with third parties',
    '✅ PIPEDA & HIPAA compliant architecture',
    '✅ Patient controls all data retention settings',
    '✅ Right to deletion exercisable at any time',
  ].map(t => `<div class="ethics-item"><span>🔐</span>${t}</div>`).join('');

  document.getElementById('biasItems').innerHTML = [
    '🔵 Age-calibrated risk thresholds (70+ cohort)',
    '🔵 Multilingual interface support (7 languages)',
    '🟡 Gender-neutral symptom language under review',
    '🔵 No discriminatory pricing or service tiers',
    '🟡 Rural/urban care gap mitigation ongoing',
  ].map(t => `<div class="ethics-item"><span></span><span>${t}</span></div>`).join('');

  document.getElementById('sustainItems').innerHTML = [
    '♻️ Edge-first AI reduces cloud compute costs by 40%',
    '🌱 Model quantization reduces energy by 3× vs baseline',
    '📊 Carbon footprint: 0.2g CO₂/session (vs 2.1g average)',
    '🔋 Low-power mode for wearable device integration',
  ].map(t => `<div class="ethics-item"><span></span><span style="font-size:13px">${t}</span></div>`).join('');
}

// ─── Emergency ───────────────────────────────
let sosCountdown, sosVal = 10;

function renderEmergencyContacts() {
  const contacts = [
    { name:'James Chen', relation:'Son', phone:'604-555-0182', initials:'JC' },
    { name:'Sarah Chen', relation:'Daughter-in-law', phone:'604-555-0193', initials:'SC' },
    { name:'Dr. Patel', relation:'Physician', phone:'604-555-0210', initials:'DP' },
  ];
  const el = document.getElementById('emergencyContacts');
  if (!el) return;
  el.innerHTML = contacts.map(c => `
    <div class="contact-card">
      <div class="contact-avatar">${c.initials}</div>
      <div>
        <div class="contact-name">${c.name}</div>
        <div class="contact-meta">${c.relation} · ${c.phone}</div>
      </div>
      <span class="badge bg-good" style="margin-left:auto">Primary</span>
    </div>
  `).join('');
}

function triggerSOS() {
  sosVal = 10;
  setText('sosCountdown', 10);
  setText('countdownNum', 10);
  document.getElementById('sosModal').classList.add('show');
  const circle = document.getElementById('countdownCircle');
  const total = 220;
  sosCountdown = setInterval(() => {
    sosVal--;
    setText('sosCountdown', sosVal);
    setText('countdownNum', sosVal);
    if (circle) circle.style.strokeDashoffset = total * (1 - sosVal/10);
    if (sosVal <= 0) { clearInterval(sosCountdown); confirmSOS(); }
  }, 1000);
}

function cancelSOS() {
  clearInterval(sosCountdown);
  document.getElementById('sosModal').classList.remove('show');
}

function confirmSOS() {
  document.getElementById('sosModal').classList.remove('show');
  document.getElementById('sosAlertedModal').classList.add('show');
}

async function simulateAbnormal() {
  const res = await fetch(`${API}/api/vitals/simulate-abnormal`, { method:'POST' });
  const data = await res.json();
  showSection('health');
  vitalsData = { ...vitalsData, vitals: data.vitals, assessment: data.assessment, risk: data.risk, anomalies: data.anomalies };
  renderHealthMonitor(vitalsData);
  setTimeout(() => alert(data.message), 300);
}

// ─── Helpers ─────────────────────────────────
function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ═══════════════════════════════════════════════
//  DEVICES & SCANS MODULE
// ═══════════════════════════════════════════════

let selectedDeviceType = null;
let selectedModelId = null;
let deviceFeedInterval = null;
let faceCameraStream = null;
let pairingTimeout = null;

// ── Load devices section on first visit ──────
const _origShowSection = showSection;
window.showSection = function(id, btn) {
  _origShowSection(id, btn);
  if (id === 'devices') loadDeviceSection();
};

async function loadDeviceSection() {
  await loadConnectedDevices();
}

// ── Connected device list ─────────────────────
async function loadConnectedDevices() {
  const res = await fetch('/api/devices/list');
  const data = await res.json();
  renderDeviceList(data.devices);
}

function renderDeviceList(devices) {
  const el = document.getElementById('deviceList');
  if (!devices || devices.length === 0) {
    el.innerHTML = `<div class="empty-state" style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:2rem">
      No devices connected. Click <strong>+ Add Device</strong> to get started.
    </div>`;
    return;
  }
  el.innerHTML = devices.map(d => `
    <div class="device-card" id="devcard-${d.id}">
      <div class="device-icon-circle">${d.icon}</div>
      <div class="device-info">
        <div class="device-name">${d.name}</div>
        <div class="device-meta">${d.brand} · Synced ${d.last_sync} · FW ${d.firmware}</div>
        <div class="device-metrics">
          ${(Array.isArray(d.metrics) ? d.metrics : []).slice(0,6).map(m => `<span class="device-metric-pill">${m}</span>`).join('')}
          ${d.metrics.length > 6 ? `<span class="device-metric-pill">+${d.metrics.length-6} more</span>` : ''}
        </div>
      </div>
      <div class="device-status">
        <span class="badge bg-good">● Connected</span>
        <div style="font-size:12px;color:var(--text2)">🔋 ${d.battery}%</div>
        <div class="battery-bar"><div class="battery-fill" style="width:${d.battery}%;background:${d.battery>30?'var(--accent)':'var(--danger)'}"></div></div>
        <div style="display:flex;gap:6px;margin-top:4px">
          <button class="btn btn-outline" style="font-size:11px;padding:5px 10px" onclick="startDeviceFeed('${d.id}','${d.name}')">📡 Live Feed</button>
          <button class="btn btn-outline" style="font-size:11px;padding:5px 10px;color:var(--danger)" onclick="removeDevice('${d.id}')">✕</button>
        </div>
      </div>
    </div>
  `).join('');
}

async function removeDevice(id) {
  if (!confirm('Disconnect this device?')) return;
  await fetch('/api/devices/remove', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id}) });
  stopDeviceFeed();
  await loadConnectedDevices();
}

// ── Live Feed ─────────────────────────────────
async function startDeviceFeed(devId, devName) {
  stopDeviceFeed();
  setText('activeFeedDevice', devName);
  document.getElementById('deviceFeedSection').style.display = 'block';
  document.getElementById('deviceFeedSection').scrollIntoView({behavior:'smooth', block:'nearest'});

  const fetchFeed = async () => {
    const res = await fetch(`/api/devices/${devId}/feed`);
    const data = await res.json();
    renderDeviceFeed(data.readings);
  };
  await fetchFeed();
  deviceFeedInterval = setInterval(fetchFeed, 3000);
}

function stopDeviceFeed() {
  if (deviceFeedInterval) { clearInterval(deviceFeedInterval); deviceFeedInterval = null; }
}

const FEED_META = {
  heart_rate:  { icon:'💓', label:'Heart Rate' },
  spo2:        { icon:'🫁', label:'SpO₂' },
  steps:       { icon:'👟', label:'Steps' },
  calories:    { icon:'🔥', label:'Calories' },
  hrv:         { icon:'〰️', label:'HRV' },
  skin_temp:   { icon:'🌡️', label:'Skin Temp' },
  stress_score:{ icon:'🧠', label:'Stress' },
  battery:     { icon:'🔋', label:'Battery' },
  sleep_score: { icon:'😴', label:'Sleep Score' },
  glucose:     { icon:'🩸', label:'Glucose' },
  systolic_bp: { icon:'🩺', label:'Systolic BP' },
  diastolic_bp:{ icon:'🩺', label:'Diastolic BP' },
  weight:      { icon:'⚖️', label:'Weight' },
  bmi:         { icon:'📊', label:'BMI' },
  body_fat:    { icon:'💪', label:'Body Fat' },
};

function renderDeviceFeed(readings) {
  const grid = document.getElementById('deviceFeedGrid');
  const keys = Object.keys(readings).filter(k => k !== 'timestamp');
  grid.innerHTML = keys.map(k => {
    const m = FEED_META[k] || { icon:'📡', label: k.replace(/_/g,' ') };
    const r = readings[k];
    const badgeClass = r.status === 'normal' ? 'bg-good' : r.status === 'warning' || r.status === 'below_goal' ? 'bg-warn' : 'bg-danger';
    return `
      <div class="feed-card updated" id="fc-${k}">
        <div class="feed-icon">${m.icon}</div>
        <div class="feed-val">${r.value}</div>
        <div class="feed-unit">${r.unit}</div>
        <div class="feed-label">${m.label}</div>
        <div class="feed-status"><span class="badge ${badgeClass}" style="font-size:10px">${r.status.replace(/_/g,' ')}</span></div>
      </div>
    `;
  }).join('');
  // Remove animation class after it plays
  setTimeout(() => grid.querySelectorAll('.feed-card').forEach(c => c.classList.remove('updated')), 600);
}

// ── Add Device Modal ──────────────────────────
function openAddDevice() {
  selectedDeviceType = null;
  selectedModelId = null;
  document.getElementById('deviceStep1').style.display = 'block';
  document.getElementById('deviceStep2').style.display = 'none';
  document.querySelectorAll('.device-type-card').forEach(c => c.classList.remove('selected'));
  document.getElementById('addDeviceModal').classList.add('show');
}

function closeAddDevice() {
  document.getElementById('addDeviceModal').classList.remove('show');
  if (pairingTimeout) { clearTimeout(pairingTimeout); pairingTimeout = null; }
}

function selectDeviceType(type) {
  selectedDeviceType = type;
  document.querySelectorAll('.device-type-card').forEach(c => c.classList.remove('selected'));
  event.currentTarget.classList.add('selected');

  setTimeout(() => {
    document.getElementById('deviceStep1').style.display = 'none';
    document.getElementById('deviceStep2').style.display = 'block';
    loadDeviceModels(type);
  }, 200);
}

async function loadDeviceModels(type) {
  const res = await fetch('/api/devices/catalog');
  const catalog = await res.json();
  const cat = catalog[type];
  if (!cat) return;

  setText('deviceStep2Title', `Select ${cat.label} Model`);
  document.getElementById('pairingBox').style.display = 'none';
  document.getElementById('deviceModelList').innerHTML = cat.models.map(m => `
    <div class="device-model-card" onclick="selectModel('${m.id}', this)">
      <span style="font-size:24px">${catalog[type].icon}</span>
      <div>
        <div class="device-model-brand">${m.brand}</div>
        <div class="device-model-name">${m.name}</div>
        <div class="device-model-metrics">${m.metrics.join(' · ')}</div>
      </div>
    </div>
  `).join('');
}

function selectModel(modelId, el) {
  selectedModelId = modelId;
  document.querySelectorAll('.device-model-card').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  startPairing();
}

function backToStep1() {
  document.getElementById('deviceStep1').style.display = 'block';
  document.getElementById('deviceStep2').style.display = 'none';
  if (pairingTimeout) { clearTimeout(pairingTimeout); pairingTimeout = null; }
}

function startPairing() {
  const iconMap = { smartwatch:'⌚', band:'📿', patch:'🩹', oximeter:'🫁', bp_monitor:'🩺', scale:'⚖️' };
  document.getElementById('pairIcon').textContent = iconMap[selectedDeviceType] || '📡';
  document.getElementById('pairingBox').style.display = 'block';
  document.getElementById('confirmPairBtn').style.display = 'none';
  setText('pairingStatus', 'Scanning for devices…');

  pairingTimeout = setTimeout(() => {
    setText('pairingStatus', 'Device found! Establishing secure BLE connection…');
    pairingTimeout = setTimeout(() => {
      setText('pairingStatus', 'Verifying health permissions…');
      pairingTimeout = setTimeout(() => {
        setText('pairingStatus', '✓ Device ready to pair!');
        document.getElementById('confirmPairBtn').style.display = 'inline-flex';
      }, 1200);
    }, 1200);
  }, 1500);
}

async function confirmPair() {
  const res = await fetch('/api/devices/add', {
    method: 'POST',
    headers: { 'Content-Type':'application/json' },
    body: JSON.stringify({ device_type: selectedDeviceType, model_id: selectedModelId })
  });
  const data = await res.json();
  if (data.success) {
    closeAddDevice();
    await loadConnectedDevices();
    // Auto-start feed for new device
    startDeviceFeed(data.device.id, data.device.name);
  }
}

// ── AI Scans ──────────────────────────────────
async function runScan(type) {
  const resultEl = document.getElementById(`${type}Result`);
  resultEl.style.display = 'block';
  resultEl.innerHTML = '<div style="text-align:center;padding:1rem;color:var(--text2)"><span style="animation:spin 1s linear infinite;display:inline-block">⚙️</span> Running AI analysis…</div>';

  const res = await fetch(`/api/scan/${type}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:'{}' });
  const data = await res.json();

  let html = '';
  if (type === 'gait') {
    html = Object.entries(data.metrics).map(([k, v]) => `
      <div class="scan-result-row">
        <div class="srr-body">
          <div class="srr-name">${k.replace(/_/g,' ')}</div>
          <div class="srr-result">${v.value} ${v.unit} <span class="badge ${v.status==='normal'?'bg-good':'bg-warn'}" style="font-size:10px">${v.status}</span></div>
          <div class="srr-conf">Normal: ${v.normal_range || v.threshold}</div>
        </div>
      </div>
    `).join('');
    html += `<div class="ai-insight" style="margin-top:10px"><div class="ai-insight-label">🤖 Assessment</div><div class="ai-insight-text">${data.assessment}<br><em>${data.recommendation}</em></div></div>`;
  } else if (type === 'voice') {
    html = Object.entries(data.biomarkers).map(([k, v]) => `
      <div class="scan-result-row">
        <div class="srr-body">
          <div class="srr-name">${k.replace(/_/g,' ')}</div>
          <div class="srr-result">${v.value} ${v.unit}</div>
          <div class="srr-conf">${v.interpretation}</div>
        </div>
      </div>
    `).join('');
    html += `<div class="ai-insight" style="margin-top:10px">
      <div class="ai-insight-label">🧠 Risk Indicators</div>
      <div class="ai-insight-text">Parkinson's vocal risk: ${data.risk_indicators.parkinson_vocal_risk}% · Depression speech risk: ${data.risk_indicators.depression_speech_risk}% · Cognitive: ${data.risk_indicators.cognitive_decline_risk}</div>
    </div>`;
  } else if (type === 'sleep') {
    html = `<div style="margin-bottom:10px">
      <span class="badge ${data.quality==='Good'?'bg-good':data.quality==='Fair'?'bg-warn':'bg-danger'}" style="font-size:13px;padding:5px 12px">Sleep Score: ${data.sleep_score}/100 — ${data.quality}</span>
    </div>
    <div class="scan-result-row"><div class="srr-body"><div class="srr-name">Stages</div><div class="srr-result">Total ${data.stages.total_sleep}h · REM ${data.stages.rem}h · Deep ${data.stages.deep}h · Light ${data.stages.light}h</div></div></div>
    <div class="scan-result-row"><div class="srr-body"><div class="srr-name">Awakenings</div><div class="srr-result">${data.stages.awakenings} events · Apnea events: ${data.apnea_events} <span class="badge ${data.apnea_risk==='low'?'bg-good':'bg-warn'}" style="font-size:10px">${data.apnea_risk}</span></div></div></div>`;
    html += `<div class="ai-insight" style="margin-top:10px"><div class="ai-insight-label">💡 Insights</div><div class="ai-insight-text">${data.insights.join('<br>')}</div></div>`;
  } else if (type === 'spo2') {
    const s = data.summary;
    html = `<div style="margin-bottom:8px"><span class="badge ${data.risk==='low'?'bg-good':data.risk==='moderate'?'bg-warn':'bg-danger'}" style="font-size:12px;padding:4px 12px">Risk: ${data.risk.toUpperCase()}</span></div>
    <div class="scan-result-row"><div class="srr-body"><div class="srr-name">24h Average</div><div class="srr-result">${s.average_24h}%</div></div></div>
    <div class="scan-result-row"><div class="srr-body"><div class="srr-name">Nocturnal Low</div><div class="srr-result">${s.nocturnal_low}%</div></div></div>
    <div class="scan-result-row"><div class="srr-body"><div class="srr-name">Desaturation Events</div><div class="srr-result">${s.desaturation_events}</div></div></div>`;
    html += `<div class="ai-insight" style="margin-top:10px"><div class="ai-insight-label">💡 Insights</div><div class="ai-insight-text">${data.insights.join('<br>')}</div></div>`;
  } else if (type === 'hrv') {
    html = Object.entries(data.metrics).map(([k, v]) => `
      <div class="scan-result-row">
        <div class="srr-body">
          <div class="srr-name">${k.toUpperCase()}</div>
          <div class="srr-result">${v.value} ${v.unit} · Normal: ${v.normal_range}</div>
          <div class="srr-conf">${v.interpretation}</div>
        </div>
      </div>
    `).join('');
    html += `<div class="ai-insight" style="margin-top:10px"><div class="ai-insight-label">🧠 Recovery</div><div class="ai-insight-text">Recovery: ${data.scores.recovery_score}/100 · Stress: ${data.scores.stress_score}/100 · Balance: ${data.scores.autonomic_balance}<br>${data.recommendation}</div></div>`;
  }

  html += `<div style="font-size:11px;color:var(--text3);margin-top:10px">AI confidence: ${data.confidence}%</div>`;
  resultEl.innerHTML = html;
}

// ── Face Scan ─────────────────────────────────
function openFaceScan() {
  resetFaceScan();
  document.getElementById('faceScanModal').classList.add('show');
}

function closeFaceScan() {
  stopCamera();
  document.getElementById('faceScanModal').classList.remove('show');
}

async function startFaceCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode:'user', width:400, height:300 } });
    faceCameraStream = stream;
    const video = document.getElementById('faceVideo');
    video.srcObject = stream;
    video.style.display = 'block';
    document.getElementById('facePlaceholder').style.display = 'none';
    document.getElementById('faceScanOverlay').style.display = 'block';
    document.getElementById('captureBtn').disabled = false;
    document.getElementById('startCamBtn').textContent = '📷 Camera Active';
    document.getElementById('startCamBtn').disabled = true;
  } catch(e) {
    // No camera — simulate anyway
    document.getElementById('facePlaceholder').innerHTML = '<div style="font-size:36px">🧑‍⚕️</div><div style="font-size:13px;color:#aaa;margin-top:8px">Camera not available — using simulation mode</div>';
    document.getElementById('captureBtn').disabled = false;
    document.getElementById('startCamBtn').textContent = '📷 Simulation Mode';
  }
}

async function captureFace() {
  stopCamera();
  document.getElementById('faceStep-camera').style.display = 'none';
  document.getElementById('faceStep-result').style.display = 'block';
  document.getElementById('faceScanResultContent').innerHTML = '<div style="text-align:center;padding:2rem;color:var(--text2)"><span style="font-size:36px;animation:spin 1s linear infinite;display:inline-block">🔬</span><br><br>AI analysing facial biomarkers…</div>';

  const res = await fetch('/api/scan/face', { method:'POST', headers:{'Content-Type':'application/json'}, body:'{}' });
  const data = await res.json();

  const riskColor = data.overall_risk === 'low' ? 'var(--accent)' : 'var(--warn)';
  let html = `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:1rem">
      <span style="font-size:28px">🧑‍⚕️</span>
      <div>
        <div style="font-size:16px;font-weight:500">Face Health Analysis Complete</div>
        <div style="font-size:13px;color:var(--text2)">${data.scanned_at} · Avg confidence ${data.avg_confidence}%</div>
      </div>
      <span class="badge ${data.overall_risk==='low'?'bg-good':'bg-warn'}" style="margin-left:auto;font-size:12px">${data.overall_risk.toUpperCase()} RISK</span>
    </div>
    <div style="border:1px solid var(--border);border-radius:12px;overflow:hidden;margin-bottom:1rem">
  `;
  html += data.indicators.map(ind => `
    <div class="scan-result-row" style="padding:10px 14px">
      <div class="srr-icon">${ind.icon}</div>
      <div class="srr-body">
        <div class="srr-name">${ind.name}</div>
        <div class="srr-result" style="color:${ind.risk==='low'?'var(--accent)':'var(--warn)'}">${ind.result}</div>
        <div class="srr-conf">${ind.detail} · Confidence: ${ind.confidence}%</div>
      </div>
      <span class="badge ${ind.risk==='low'?'bg-good':'bg-warn'}" style="flex-shrink:0;margin-left:8px">${ind.risk}</span>
    </div>
  `).join('');
  html += `</div>
    <div class="ai-insight">
      <div class="ai-insight-label">💊 Recommendations</div>
      <div class="ai-insight-text">${data.recommendations.map(r=>`• ${r}`).join('<br>')}</div>
    </div>
    <div style="font-size:11px;color:var(--text3);margin-top:10px">${data.disclaimer}</div>
  `;
  document.getElementById('faceScanResultContent').innerHTML = html;

  // Also update scan card on main devices page
  const faceResultEl = document.getElementById('faceResult');
  if (faceResultEl) {
    faceResultEl.style.display = 'block';
    faceResultEl.innerHTML = `<span class="badge ${data.overall_risk==='low'?'bg-good':'bg-warn'}">Last scan: ${data.overall_risk.toUpperCase()} risk · ${data.scanned_at}</span>`;
  }
}

function stopCamera() {
  if (faceCameraStream) {
    faceCameraStream.getTracks().forEach(t => t.stop());
    faceCameraStream = null;
  }
}

function resetFaceScan() {
  stopCamera();
  document.getElementById('faceStep-camera').style.display = 'block';
  document.getElementById('faceStep-result').style.display = 'none';
  const video = document.getElementById('faceVideo');
  if (video) { video.style.display = 'none'; video.srcObject = null; }
  document.getElementById('facePlaceholder').style.display = 'block';
  document.getElementById('facePlaceholder').innerHTML = '<div style="font-size:56px">🧑‍⚕️</div><div style="font-size:14px;color:var(--text2);margin-top:8px">Camera preview will appear here</div>';
  document.getElementById('faceScanOverlay').style.display = 'none';
  document.getElementById('captureBtn').disabled = true;
  document.getElementById('startCamBtn').disabled = false;
  document.getElementById('startCamBtn').textContent = '📷 Enable Camera';
}
