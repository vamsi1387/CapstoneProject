/* Tata Play Retention Copilot - project tour. Plain JavaScript, no libraries, no network. */
(() => {
'use strict';
const D = window.DATA;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const fmt = n => Math.round(n).toLocaleString('en-US');
const inr = n => 'INR ' + fmt(n);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, REDUCED ? 0 : ms));
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function cssVar(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
const redraws = [];

/* ---------- tooltip (labels go in through textContent, never innerHTML) ---------- */
const tipEl = $('#tip');
function showTip(x, y, head, rows) {
  tipEl.replaceChildren();
  if (head) tipEl.append(el('div', 'head', head));
  rows.forEach(r => {
    const row = el('div', 'row'); const l = el('span');
    if (r.color) { const k = el('i', 'key'); k.style.background = r.color; l.append(k, ' '); }
    l.append(document.createTextNode(r.label || ''));
    row.append(l, el('b', null, r.value)); tipEl.append(row);
  });
  tipEl.classList.add('on');
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let left = x + 16, top = y + 16;
  if (left + w > innerWidth - 8) left = x - w - 16;
  if (top + h > innerHeight - 8) top = y - h - 16;
  tipEl.style.left = left + 'px'; tipEl.style.top = top + 'px';
}
const hideTip = () => tipEl.classList.remove('on');

/* ---------- reveal, counters, visibility ---------- */
function countUp(n) {
  const to = +n.dataset.count, f = n.dataset.fmt, pre = n.dataset.prefix || '';
  const text = v => pre + (f === 'int' ? fmt(v) : f === 'pct2' ? v.toFixed(2) + '%' : Math.round(v) + '%');
  if (REDUCED) { n.textContent = text(to); return; }
  const t0 = performance.now(), dur = 1500;
  (function step(t) {
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    n.textContent = text(to * e);
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in'); $$('[data-count]', e.target).forEach(countUp);
  if (e.target.dataset.count) countUp(e.target);
  io.unobserve(e.target);
}), { threshold: 0.12 });
$$('.reveal').forEach(n => io.observe(n));
function whenVisible(node, fn, th = 0.25) {
  const o = new IntersectionObserver(es => { if (es[0].isIntersecting) { o.disconnect(); fn(); } }, { threshold: th });
  o.observe(node);
}

/* ---------- theme, progress, scrollspy ---------- */
$('#theme').addEventListener('click', () => {
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const cur = root.dataset.theme || (dark ? 'dark' : 'light');
  root.dataset.theme = cur === 'dark' ? 'light' : 'dark';
  redraws.forEach(f => f());
});
const links = $$('nav.top a'), secs = links.map(a => $(a.getAttribute('href')));
addEventListener('scroll', () => {
  const h = document.documentElement;
  $('#progress').style.width = (100 * h.scrollTop / (h.scrollHeight - h.clientHeight)) + '%';
  let on = -1; secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * 0.4) on = i; });
  links.forEach((a, i) => a.classList.toggle('on', i === on));
}, { passive: true });

/* ---------- shared chart helpers ---------- */
function svgNodes(markup) { const t = document.createElement('template'); t.innerHTML = '<svg>' + markup + '</svg>'; return [...t.content.firstChild.childNodes]; }
function addTableToggle(host, headers, rows) {
  const btn = el('button', 'viewtoggle', 'View as table'); btn.type = 'button';
  const table = el('table', 'data'); table.hidden = true;
  const thead = el('thead'), trh = el('tr'); headers.forEach(h => trh.append(el('th', null, h))); thead.append(trh);
  const tb = el('tbody'); rows.forEach(r => { const tr = el('tr'); r.forEach(c => tr.append(el('td', null, c))); tb.append(tr); });
  table.append(thead, tb);
  const content = [...host.childNodes];
  btn.addEventListener('click', () => {
    const t = table.hidden; table.hidden = !t; content.forEach(n => { if (n.style) n.style.display = t ? 'none' : ''; });
    btn.textContent = t ? 'View as chart' : 'View as table';
  });
  host.prepend(btn); host.append(table);
}
function legend(items) {
  const d = el('div', 'legend');
  items.forEach(i => { const s = el('span'); const k = el('i', i.box ? 'sw' : ''); k.style.background = i.color; s.append(k, document.createTextNode(i.name)); d.append(s); });
  return d;
}

/* horizontal bars: <=18px thick, 4px rounded data end, value at the tip */
function hbars(host, items, o = {}) {
  const max = o.max || Math.max(...items.map(i => i.value));
  const wrap = el('div');
  items.forEach(it => {
    const row = el('div', 'hbar'); row.tabIndex = 0;
    const tr = el('div', 'track'), bar = el('div', 'bar'), val = el('span', 'val', it.label);
    bar.style.background = it.color || 'var(--series-1)'; bar.dataset.w = (it.value / max * 72).toFixed(2);
    tr.append(bar, val); row.append(el('div', 'name', it.name), tr); wrap.append(row);
    const tip = e => showTip(e.clientX || row.getBoundingClientRect().left + 40, e.clientY || row.getBoundingClientRect().top, it.name, [{ label: it.tipLabel || 'Value', value: it.label }, ...(it.extra || [])]);
    row.addEventListener('pointermove', tip); row.addEventListener('focus', tip); row.addEventListener('pointerleave', hideTip); row.addEventListener('blur', hideTip);
  });
  host.append(wrap);
  if (o.legend) host.prepend(o.legend);
  if (o.table) addTableToggle(host, o.table.headers, o.table.rows);
  whenVisible(host, () => $$('.bar', host).forEach((b, i) => setTimeout(() => { b.style.width = b.dataset.w + '%'; }, REDUCED ? 0 : i * 90)));
}

/* line chart: 2px lines, >=8px markers with a surface ring, hairline grid, crosshair + one tooltip for every series */
function lineChart(host, o) {
  const W = 700, H = o.h || 300, m = { l: 62, r: o.rm || 118, t: 26, b: 38 }, n = o.xs.length;
  const X = i => m.l + (W - m.l - m.r) * i / (n - 1);
  const Y = v => H - m.b - (H - m.t - m.b) * (v - o.yMin) / (o.yMax - o.yMin);
  let g = '';
  o.yTicks.forEach(t => { g += `<line class="grid-line" x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}"/><text class="axis-text" x="${m.l - 8}" y="${Y(t) + 4}" text-anchor="end">${o.yFmt(t)}</text>`; });
  o.xTicks.forEach(i => { g += `<text class="axis-text" x="${X(i)}" y="${H - m.b + 20}" text-anchor="middle">${o.xFmt(o.xs[i])}</text>`; });
  g += `<text class="axis-text" x="${m.l}" y="${m.t - 12}">${esc(o.yLabel)}</text><text class="axis-text" x="${W - m.r}" y="${H - 2}" text-anchor="end">${esc(o.xLabel)}</text>`;
  let paths = '', ends = '', marks = '', dots = '';
  o.series.forEach((s, k) => {
    const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
    paths += `<path class="line-path" d="${d}" stroke="${s.color}" pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:${REDUCED ? 0 : 1};transition:stroke-dashoffset 1.6s ease ${k * .25}s"/>`;
    ends += `<text class="label-text" x="${X(n - 1) + 10}" y="${Y(s.values[n - 1]) + 4}">${esc(s.name)}</text>`;
    dots += `<circle data-k="${k}" r="5" style="fill:${s.color};stroke:var(--surface-1);stroke-width:2"/>`;
  });
  (o.marks || []).forEach(mk => {
    const s = o.series[mk.series], cx = X(mk.idx), cy = Y(s.values[mk.idx]);
    marks += `<circle cx="${cx}" cy="${cy}" r="8" fill="none" stroke="${s.color}" stroke-width="2"/><text class="strong-text" x="${cx}" y="${cy + (mk.dy || -16)}" text-anchor="${mk.anchor || 'middle'}">${esc(mk.text)}</text>`;
  });
  const box = el('div', 'chart');
  box.append(...(o.legend ? [legend(o.series.map(s => ({ name: s.name, color: s.color })))] : []));
  const svg = svgNodes(`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria)}">${g}${paths}${ends}${marks}<g class="cross" style="display:none"><line class="grid-line" y1="${m.t}" y2="${H - m.b}" style="stroke:var(--ink-3)"/>${dots}</g><rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent"/></svg>`)[0];
  box.append(svg); host.append(box);
  const cross = $('.cross', svg), vline = $('line', cross), dotEls = $$('circle', cross);
  let sel = null;
  function setIdx(i, ev) {
    sel = i; cross.style.display = '';
    vline.setAttribute('x1', X(i)); vline.setAttribute('x2', X(i));
    dotEls.forEach(d => { d.setAttribute('cx', X(i)); d.setAttribute('cy', Y(o.series[+d.dataset.k].values[i])); });
    if (o.onIdx) o.onIdx(i);
    if (ev) showTip(ev.clientX, ev.clientY, o.xTipFmt(o.xs[i]), o.series.map(s => ({ color: s.color, label: s.name, value: o.vFmt(s.values[i]) })));
  }
  const overlay = $('rect', svg);
  overlay.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width;
    setIdx(Math.max(0, Math.min(n - 1, Math.round((px - m.l) / (W - m.l - m.r) * (n - 1)))), e);
  });
  overlay.addEventListener('pointerleave', () => { hideTip(); if (!o.persistent) cross.style.display = 'none'; else if (sel != null) setIdx(sel); });
  whenVisible(host, () => $$('.line-path', svg).forEach(p => { p.style.strokeDashoffset = 0; }));
  addTableToggle(host, [o.xLabel, ...o.series.map(s => s.name)], o.xs.map((x, i) => [o.xTipFmt(x), ...o.series.map(s => o.vFmt(s.values[i]))]));
  return { setIdx };
}

/* ---------- hero: drifting network ---------- */
(function heroNet() {
  const c = $('#net'), ctx = c.getContext('2d'); let w, h, pts = [], run = true, mouse = null;
  function resize() { const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); w = r.width; h = r.height; c.width = w * d; c.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  resize(); addEventListener('resize', resize);
  const N = innerWidth < 700 ? 38 : 84;
  for (let i = 0; i < N; i++) pts.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .4, vy: (Math.random() - .5) * .4, r: 1.6 + Math.random() * 2.2, k: Math.random() < .5 ? 1 : 2 });
  $('#hero').addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; });
  $('#hero').addEventListener('pointerleave', () => { mouse = null; });
  new IntersectionObserver(es => { run = es[0].isIntersecting; if (run) frame(); }).observe($('#hero'));
  function frame() {
    if (!run) return;
    ctx.clearRect(0, 0, w, h);
    const c1 = cssVar('--series-1'), c2 = cssVar('--series-2');
    pts.forEach(p => {
      if (!REDUCED) { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1; }
      if (mouse) { const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy); if (d < 140 && d > 1) { p.x += dx / d * 1.4; p.y += dy / d * 1.4; } }
    });
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = pts[i], b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 130) { ctx.globalAlpha = (1 - d / 130) * .35; ctx.strokeStyle = a.k === b.k ? (a.k === 1 ? c1 : c2) : c1; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    pts.forEach(p => { ctx.globalAlpha = .75; ctx.fillStyle = p.k === 1 ? c1 : c2; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); });
    ctx.globalAlpha = 1;
    if (!REDUCED) requestAnimationFrame(frame);
  }
  frame(); redraws.push(() => { if (REDUCED) frame(); });
})();

/* ---------- architecture ---------- */
(function architecture() {
  const nodes = [
    { id: 'raw', x: 10, tag: 'SUPPLIED', t: 'Raw data', t2: 'generate_data.py', t3: 'mock_llm.py (offline)',
      text: 'generate_data.py writes 2,415 subscriber rows, 13,055 recharge rows, 150 tickets and 5 policy documents. mock_llm.py is a deterministic stand-in for a hosted chat API: no key, no network, no cost. Both files are committed unmodified.',
      files: ['generate_data.py', 'mock_llm.py'], out: 'Checked byte for byte against the originals' },
    { id: 'A', x: 255, tag: 'PART A', t: 'Foundation', t2: 'audit · clean', t3: 'SQLite · SQL',
      text: 'Audits the exports, cleans subscribers and recharges in pandas without filling a single missing value, writes three tables to SQLite and answers four questions with JOINs, an anti-join and window functions.',
      files: ['audit_raw.py', 'clean_data.py', 'store_and_query.py', 'sql/queries.sql'], out: '2,415 → 2,400 subscribers · 13,055 → 12,985 recharges' },
    { id: 'B', x: 500, tag: 'PART B', t: 'Churn model', t2: 'no leakage', t3: 'cost-based threshold',
      text: 'Splits 60/20/20, builds one leakage-free pipeline, shows how two columns would fake a 0.96 F1, tunes with 5-fold cross-validation and picks the alert threshold by what a missed churner and a needless offer cost.',
      files: ['features.py', 'dataset.py', 'leakage.py', 'preprocess.py', 'baselines.py', 'tune.py', 'threshold.py', 'persist.py'], out: 'Test cost INR 54,600 against 123,600 for doing nothing' },
    { id: 'C', x: 745, tag: 'PART C', t: 'Segments', t2: 'K-means · Ridge', t3: 'revenue at risk',
      text: 'Clusters all 2,400 subscribers into four named segments, shows why correlated features make single coefficients unreliable, models next-cycle spend and ranks the 15 subscribers with the most revenue at risk.',
      files: ['cluster.py', 'segments.py', 'spend_model.py', 'revenue_at_risk.py'], out: '12 of the top 15 at-risk subscribers really churned' },
    { id: 'D', x: 990, tag: 'PART D', t: 'Support copilot', t2: 'classify · extract', t3: 'retrieve · brief',
      text: 'A client that retries only rate limits, a few-shot ticket classifier, validated extraction with retry and manual review, a policy assistant that refuses to answer without evidence, and a retention-brief writer that combines everything above.',
      files: ['llm_client.py', 'classify_tickets.py', 'extract_tickets.py', 'rag.py', 'eval_rag.py', 'copilot.py'], out: '15 of 15 briefs valid and following the policy rule' },
  ];
  const NW = 150, NH = 110, NY = 180, midY = NY + NH / 2;
  const edges = [
    { d: `M${10 + NW} ${midY} L255 ${midY}`, label: 'raw CSVs', lx: 207, ly: midY - 10 },
    { d: `M${255 + NW} ${midY} L500 ${midY}`, label: 'clean tables', lx: 452, ly: midY - 10 },
    { d: `M${500 + NW} ${midY} L745 ${midY}`, label: 'test_scores.csv', lx: 697, ly: midY - 10 },
    { d: `M${745 + NW} ${midY} L990 ${midY}`, label: 'segments.csv', lx: 942, ly: midY + 22 },
    { d: `M330 ${NY + NH} C330 445 1065 445 1065 ${NY + NH}`, label: 'data/tataplay.db (read with SQL)', lx: 700, ly: 408, soft: true },
    { d: `M575 ${NY} C575 22 1040 22 1040 ${NY}`, label: 'outputs/churn_model.joblib', lx: 808, ly: 54, soft: true },
    { d: `M1075 66 C1075 120 1110 120 1110 ${NY}`, label: '', soft: true },
  ];
  let g = '';
  edges.forEach((e, i) => { g += `<path class="edge${e.soft ? ' soft' : ''}" id="e${i}" d="${e.d}"/>`; if (e.label) g += `<text class="elabel" x="${e.lx}" y="${e.ly}" text-anchor="middle">${e.label}</text>`; });
  g += `<g><rect x="1000" y="20" width="150" height="46" rx="12" style="fill:var(--card);stroke:var(--hair);stroke-width:1.5"/><text class="t2" x="1075" y="40" text-anchor="middle" style="font-weight:700;fill:var(--ink)">policy documents</text><text class="t2" x="1075" y="56" text-anchor="middle">data/policies · 5 files</text></g>`;
  nodes.forEach(n => {
    g += `<g class="node" tabindex="0" role="button" data-id="${n.id}" aria-label="${n.t}"><rect x="${n.x}" y="${NY}" width="${NW}" height="${NH}" rx="16"/>` +
      `<text class="tag" x="${n.x + 16}" y="${NY + 26}">${n.tag}</text><text class="t1" x="${n.x + 16}" y="${NY + 52}">${n.t}</text>` +
      `<text class="t2" x="${n.x + 16}" y="${NY + 76}">${n.t2}</text><text class="t2" x="${n.x + 16}" y="${NY + 94}">${n.t3}</text></g>`;
  });
  const svg = $('#arch-svg'); svg.innerHTML = g + '<g id="packets"></g>';
  const detail = $('#arch-detail');
  function show(id) {
    const n = nodes.find(x => x.id === id);
    $$('.node', svg).forEach(g => g.classList.toggle('active', g.dataset.id === id));
    detail.replaceChildren();
    const left = el('div'), right = el('div');
    left.append(el('h3', null, n.t === 'Raw data' ? 'Supplied files' : n.tag.replace('PART', 'Part') + ' · ' + n.t), el('p', null, n.text));
    const ul = el('ul'); n.files.forEach(f => ul.append(el('li', 'mono', f)));
    right.append(el('div', 'k', 'Key result'), el('div', 'big', n.out), el('div', 'k', 'Files'), ul);
    detail.append(left, right);
  }
  $$('.node', svg).forEach(g => { g.addEventListener('click', () => show(g.dataset.id)); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(g.dataset.id); } }); });
  show('B');
  if (REDUCED) return;
  const pk = $('#packets', svg), paths = edges.map((_, i) => $('#e' + i, svg)), balls = [];
  paths.forEach((p, i) => { const c = svgNodes('<circle class="packet" r="4.5"/>')[0]; pk.append(c); balls.push({ c, p, len: p.getTotalLength(), ph: i * .17 }); });
  (function tick(t) {
    balls.forEach(b => { const f = ((t / 3800) + b.ph) % 1, pt = b.p.getPointAtLength(f * b.len); b.c.setAttribute('cx', pt.x); b.c.setAttribute('cy', pt.y); });
    requestAnimationFrame(tick);
  })(0);
})();

/* ---------- part A ---------- */
(function partA() {
  const raw = ['chennai', 'Madras', 'Chennai', 'mumbai', 'Bombay', 'Mumbai', 'bengaluru', 'Bangalore', 'BENGALURU ', 'Bengaluru', 'delhi', 'New Delhi', 'Delhi', 'hyderabad', 'Hyd', 'Hyderabad', 'pune', 'PUNE', 'Pune', 'kolkata', 'Calcutta', 'Kolkata'];
  const clean = [['Mumbai', 524], ['Delhi', 436], ['Chennai', 391], ['Bengaluru', 386], ['Hyderabad', 262], ['Pune', 245], ['Kolkata', 156]];
  const box = $('#city-chips'), btn = $('#city-btn'); let cleaned = false, busy = false;
  const rawChips = raw.map(r => el('span', 'chip', r));
  function reset() { box.replaceChildren(...rawChips.map(c => { c.classList.remove('gone'); return c; })); btn.textContent = 'Clean it'; cleaned = false; }
  async function doClean() {
    if (busy) return; busy = true;
    for (const [i, c] of rawChips.entries()) { setTimeout(() => c.classList.add('gone'), REDUCED ? 0 : i * 45); }
    await sleep(raw.length * 45 + 650);
    box.replaceChildren(...clean.map(([n, k]) => { const c = el('span', 'chip clean gone', `${n}  ·  ${fmt(k)}`); return c; }));
    await sleep(40); $$('.chip', box).forEach((c, i) => setTimeout(() => c.classList.remove('gone'), REDUCED ? 0 : i * 90));
    btn.textContent = 'Reset'; cleaned = true; busy = false;
  }
  reset();
  btn.addEventListener('click', () => (cleaned ? reset() : doClean()));
  whenVisible(box, () => setTimeout(doClean, 1400), .6);

  const plans = [['Premium', 1471199, 860.35, 339], ['Standard', 1323622, 492.60, 559], ['Standard HD', 1283471, 645.61, 407], ['Premium Plus', 1262398, 1075.30, 228], ['Basic', 782554, 326.61, 493], ['Basic Lite', 334329, 224.83, 298]];
  hbars($('#plan-bars'), plans.map(p => ({ name: p[0], value: p[1], label: inr(p[1]), tipLabel: 'Revenue', extra: [{ label: 'Average recharge', value: 'INR ' + p[2].toFixed(2) }, { label: 'Subscribers', value: String(p[3]) }] })),
    { table: { headers: ['Plan', 'Revenue (INR)', 'Average recharge', 'Subscribers'], rows: plans.map(p => [p[0], fmt(p[1]), p[2].toFixed(2), String(p[3])]) } });
})();

/* ---------- part B ---------- */
(function partB() {
  hbars($('#leak-bars'), [
    { name: 'With the two leaky columns', value: 0.961, label: '0.961', color: 'var(--series-2)', tipLabel: 'Churn F1', extra: [{ label: 'Accuracy', value: '0.983' }] },
    { name: 'Without (honest model)', value: 0.509, label: '0.509', color: 'var(--series-1)', tipLabel: 'Churn F1', extra: [{ label: 'Accuracy', value: '0.823' }] },
  ], { max: 1, table: { headers: ['Features', 'Churn F1', 'Accuracy'], rows: [['With leaky columns', '0.961', '0.983'], ['Without', '0.509', '0.823']] } });

  const depth = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], tr = [.815, .832, .839, .844, .863, .883, .908, .924, .944, .957], va = [.434, .413, .408, .422, .529, .545, .502, .489, .461, .440];
  lineChart($('#depth-chart'), { xs: depth, xTicks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], xFmt: x => x, xTipFmt: x => 'max_depth ' + x, xLabel: 'tree depth', yLabel: 'score (0 to 1)',
    yMin: .3, yMax: 1, yTicks: [.4, .6, .8, 1], yFmt: v => v.toFixed(1), vFmt: v => v.toFixed(3), legend: true, rm: 112, h: 280, aria: 'Training accuracy keeps rising with tree depth while validation F1 peaks at depth 6 and falls',
    series: [{ name: 'Train accuracy', color: 'var(--series-1)', values: tr }, { name: 'Validation F1', color: 'var(--series-2)', values: va }],
    marks: [{ series: 1, idx: 5, text: 'best: depth 6', dy: -16 }] });

  const th = Array.from({ length: 17 }, (_, i) => +(0.1 + i * 0.05).toFixed(2));
  const rf = [75000, 63900, 55800, 56400, 51900, 57300, 57900, 66000, 75600, 88500, 102000, 105900, 109200, 117600, 122400, 122400, 123600];
  const lr = [65400, 61200, 56400, 60600, 61500, 62400, 63900, 66600, 72300, 75300, 79500, 80400, 85800, 88500, 91800, 98400, 109200];
  const slider = $('#th'), out = $('#th-val'), readout = $('#th-readout');
  function setReadout(i) {
    out.textContent = th[i].toFixed(2); slider.value = i; readout.replaceChildren();
    [['Random forest', rf[i], Math.min(...rf)], ['Logistic regression', lr[i], Math.min(...lr)]].forEach(([n, v, best]) => {
      const d = el('div'); d.append(document.createTextNode(n), el('b', null, inr(v) + (v === best ? '  ★ cheapest' : ''))); readout.append(d);
    });
  }
  const chart = lineChart($('#cost-chart'), { xs: th, xTicks: [0, 2, 4, 6, 8, 10, 12, 14, 16], xFmt: x => x.toFixed(2), xTipFmt: x => 'threshold ' + x.toFixed(2), xLabel: 'alert threshold', yLabel: 'validation cost (INR)',
    yMin: 40000, yMax: 130000, yTicks: [50000, 70000, 90000, 110000, 130000], yFmt: v => fmt(v / 1000) + 'k', vFmt: inr, legend: true, h: 330, rm: 128, persistent: true,
    aria: 'Validation cost of the random forest and logistic regression for thresholds from 0.10 to 0.90',
    series: [{ name: 'Random forest', color: 'var(--series-1)', values: rf }, { name: 'Logistic regression', color: 'var(--series-2)', values: lr }],
    marks: [{ series: 0, idx: 4, text: 'best 0.30 · 51.9k', dy: 28, anchor: 'start' }, { series: 1, idx: 2, text: 'best 0.20 · 56.4k', dy: 28 }],
    onIdx: setReadout });
  slider.addEventListener('input', () => chart.setIdx(+slider.value));
  whenVisible($('#cost-chart'), () => setTimeout(() => chart.setIdx(4), 1800));
  setReadout(4);

  const cm = $('#confusion'), cells = [['Actually stays', 311, 'correctly left alone', 66, 'needless offers'], ['Actually churns', 29, 'missed churners', 74, 'caught churners']];
  cm.append(el('div'), el('div', 'h', 'Predicted: stays'), el('div', 'h', 'Predicted: churns'));
  cells.forEach(r => {
    cm.append(el('div', 'r', r[0]));
    [[r[1], r[2]], [r[3], r[4]]].forEach(([v, l]) => { const c = el('div', 'c'); c.style.setProperty('--a', (6 + v / 311 * 46).toFixed(0) + '%'); c.append(el('b', null, '0'), el('span', null, l)); c.dataset.v = v; cm.append(c); });
  });
  whenVisible(cm, () => $$('.c', cm).forEach(c => { const to = +c.dataset.v, b = $('b', c), t0 = performance.now(); (function s(t) { const p = REDUCED ? 1 : Math.min(1, (t - t0) / 1200); b.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(s); })(t0); }));

  hbars($('#policy-bars'), [
    { name: 'Do nothing', value: 123600, label: inr(123600), color: 'var(--context)', extra: [{ label: 'Meaning', value: 'every churner missed' }] },
    { name: 'Offer everybody', value: 113100, label: inr(113100), color: 'var(--context)', extra: [{ label: 'Meaning', value: '377 needless offers' }] },
    { name: 'Random forest', value: 54600, label: inr(54600) + ' · selected', color: 'var(--series-1)', extra: [{ label: 'vs doing nothing', value: '-56%' }] },
    { name: 'Logistic regression', value: 51000, label: inr(51000), color: 'var(--series-2)', extra: [{ label: 'note', value: 'chosen on validation, not test' }] },
  ], { max: 123600, table: { headers: ['Policy', 'Test cost (INR)'], rows: [['Do nothing', '123,600'], ['Offer everybody', '113,100'], ['Random forest (selected)', '54,600'], ['Logistic regression', '51,000']] } });
})();

/* ---------- part C ---------- */
(function partC() {
  const SEG = [
    { id: 3, color: '--series-2' }, { id: 2, color: '--series-1' }, { id: 1, color: '--series-3' }, { id: 0, color: '--series-7' },
  ];
  const pts = D.points, maxX = 60, maxY = 1400, host = $('#panels'), panels = [];
  const NEW = { tenure: 4, recharge: 520 };
  SEG.forEach(s => {
    const p = D.profile[s.id], card = el('div', 'panel');
    const head = el('div', 'ph'); const b = el('b'); const dot = el('i'); dot.style.background = `var(${s.color})`; b.append(dot, document.createTextNode(p.name));
    head.append(b, el('span', 'sub', `${fmt(p.size)} subscribers`)); const cv = el('canvas'); cv.setAttribute('aria-label', `${p.name} segment scatter: tenure against monthly recharge`);
    card.append(head, cv, el('div', 'stat', `mean ${p.tenure.toFixed(1)} months · ${p.hours.toFixed(1)} h/wk · INR ${Math.round(p.recharge)} · churn ${Math.round(p.churn * 100)}%`));
    host.append(card);
    const st = { s, cv, ctx: cv.getContext('2d'), t0: null, hover: -1, vis: false, rnd: pts.map(() => [Math.random(), Math.random(), Math.random() * .4]) };
    panels.push(st);
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; let best = -1, bd = 14;
      pts.forEach((q, i) => { if (q[3] !== s.id) return; const d = Math.hypot(mx - px(st, q[0]), my - py(st, q[1])); if (d < bd) { bd = d; best = i; } });
      st.hover = best;
      if (best >= 0) { const q = pts[best]; showTip(e.clientX, e.clientY, p.name, [{ label: 'Tenure', value: q[0] + ' months' }, { label: 'Monthly recharge', value: 'INR ' + fmt(q[1]) }, { label: 'Weekly hours', value: String(q[2]) }, { label: 'Churned', value: q[4] ? 'yes' : 'no' }]); } else hideTip();
    });
    cv.addEventListener('pointerleave', () => { st.hover = -1; hideTip(); });
    new IntersectionObserver(es => { st.vis = es[0].isIntersecting; if (st.vis && st.t0 == null) st.t0 = performance.now(); }, { threshold: .3 }).observe(cv);
  });
  const M = { l: 30, r: 8, t: 8, b: 20 };
  const px = (st, v) => M.l + (st.w - M.l - M.r) * v / maxX, py = (st, v) => st.h - M.b - (st.h - M.t - M.b) * v / maxY;
  function size(st) { const r = st.cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); st.w = r.width; st.h = r.height; st.cv.width = r.width * d; st.cv.height = r.height * d; st.ctx.setTransform(d, 0, 0, d, 0, 0); }
  function draw(st, now) {
    const { ctx } = st; if (!st.w) size(st);
    const hair = cssVar('--hair'), ink3 = cssVar('--ink-3'), ctxc = cssVar('--context'), col = cssVar(st.s.color);
    ctx.clearRect(0, 0, st.w, st.h); ctx.font = '10px -apple-system, sans-serif'; ctx.fillStyle = ink3; ctx.strokeStyle = hair; ctx.lineWidth = 1;
    [0, 400, 800, 1200].forEach(v => { const y = Math.round(py(st, v)) + .5; ctx.beginPath(); ctx.moveTo(M.l, y); ctx.lineTo(st.w - M.r, y); ctx.stroke(); ctx.textAlign = 'right'; ctx.fillText(v ? v : '0', M.l - 4, y + 3); });
    [0, 20, 40, 60].forEach(v => { ctx.textAlign = 'center'; ctx.fillText(v, px(st, v), st.h - 6); });
    const elapsed = st.t0 == null ? 0 : now - st.t0;
    const draws = [[false, ctxc, 1.5, .55], [true, col, 2.3, .85]];
    draws.forEach(([hi, color, r, a]) => {
      ctx.fillStyle = color; ctx.globalAlpha = a; ctx.beginPath();
      pts.forEach((q, i) => {
        if ((q[3] === st.s.id) !== hi) return;
        const e = REDUCED ? 1 : Math.min(1, Math.max(0, (elapsed / 1700 - st.rnd[i][2]) / .6)), k = 1 - Math.pow(1 - e, 3);
        const x = px(st, q[0]) * k + st.rnd[i][0] * st.w * (1 - k), y = py(st, q[1]) * k + st.rnd[i][1] * st.h * (1 - k);
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7);
      });
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (st.hover >= 0) { const q = pts[st.hover]; ctx.strokeStyle = cssVar('--ink'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px(st, q[0]), py(st, q[1]), 6, 0, 7); ctx.stroke(); }
    if (st.s.id === 3 && elapsed > 2000) {   // the hand-assigned new subscriber
      const x = px(st, NEW.tenure), y = py(st, NEW.recharge), pulse = REDUCED ? 0 : (now % 1600) / 1600;
      ctx.strokeStyle = cssVar('--ink'); ctx.globalAlpha = 1 - pulse; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6 + pulse * 16, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = cssVar('--ink'); ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
      ctx.fillStyle = cssVar('--ink'); ctx.textAlign = 'left'; ctx.font = '600 11px -apple-system, sans-serif'; ctx.fillText('new subscriber', x + 12, y - 8);
    }
  }
  (function loop(now) { panels.forEach(st => { if (st.vis) draw(st, now); }); requestAnimationFrame(loop); })(0);
  addEventListener('resize', () => panels.forEach(st => { st.w = 0; }));
  redraws.push(() => panels.forEach(st => draw(st, performance.now())));

  // correlation heat map
  const names = ['hours', 'HD hours', 'sports hours', 'channels'], m = [[1, .979, .947, .938], [.979, 1, .927, .921], [.947, .927, 1, .891], [.938, .921, .891, 1]];
  const stops = [[205, 226, 251], [134, 182, 239], [57, 135, 229], [28, 92, 171], [13, 54, 107]];
  const ramp = v => { const t = Math.max(0, Math.min(1, (v - .87) / .13)) * 4, i = Math.min(3, Math.floor(t)), f = t - i; return stops[i].map((c, k) => Math.round(c + (stops[i + 1][k] - c) * f)); };
  const heat = $('#heat'); heat.append(el('div'));
  names.forEach(n => heat.append(el('div', 'hh', n)));
  m.forEach((row, i) => {
    heat.append(el('div', 'hl', names[i]));
    row.forEach((v, j) => {
      const c = ramp(v), cell = el('div', 'hc', v.toFixed(3)); cell.style.background = `rgb(${c})`; cell.style.color = (c[0] * .3 + c[1] * .6 + c[2] * .1) < 150 ? '#fff' : '#0b0b0b';
      cell.style.transitionDelay = (i * 4 + j) * 45 + 'ms'; if (i !== j && v > .9) cell.style.boxShadow = 'inset 0 0 0 2.5px var(--series-2)';
      cell.addEventListener('pointermove', e => showTip(e.clientX, e.clientY, names[i] + ' vs ' + names[j], [{ label: 'correlation', value: v.toFixed(3) }, { label: 'above 0.9', value: i !== j && v > .9 ? 'yes' : 'no' }])); cell.addEventListener('pointerleave', hideTip);
      heat.append(cell);
    });
  });
  heat.after(el('p', 'note', 'Orange outline: |r| above 0.9. Five of the six distinct pairs qualify, so a regression cannot tell these features apart.'));
  whenVisible(heat, () => heat.classList.add('in'), .3);

  // stability strips
  const lin = [-5.73, -1.71, -4.84, -7.74, -4.73], rid = [13.26, 15.55, 13.58, 13.02, 13.79], W = 640, x0 = 120, x1 = 610, lo = -10, hi = 18;
  const X = v => x0 + (x1 - x0) * (v - lo) / (hi - lo), sd = a => { const mu = a.reduce((p, c) => p + c, 0) / a.length; return Math.sqrt(a.reduce((p, c) => p + (c - mu) ** 2, 0) / a.length); };
  const rows = [['Linear regression', lin, '--series-2', 60], ['Ridge (alpha 30)', rid, '--series-1', 140]];
  let s = `<line class="grid-line" x1="${x0}" x2="${x1}" y1="190" y2="190"/>`;
  [-10, -5, 0, 5, 10, 15].forEach(v => { s += `<line class="grid-line" x1="${X(v)}" x2="${X(v)}" y1="20" y2="190"/><text class="axis-text" x="${X(v)}" y="208" text-anchor="middle">${v}</text>`; });
  rows.forEach(([n, a, c, y]) => {
    const mu = a.reduce((p, q) => p + q, 0) / a.length, d = sd(a);
    s += `<text class="label-text" x="0" y="${y + 4}">${n}</text><rect x="${X(mu - d)}" y="${y - 2}" width="${X(mu + d) - X(mu - d)}" height="4" rx="2" style="fill:var(${c});opacity:.25"/>`;
    a.forEach((v, k) => { s += `<circle class="sdot" data-n="${n}" data-k="${k + 1}" data-v="${v}" cx="${X(v)}" cy="${y}" r="5" style="fill:var(${c});stroke:var(--surface-1);stroke-width:2"/>`; });
    s += `<text class="strong-text" x="${x1 - 4}" y="${y - 16}" text-anchor="end">std ${d.toFixed(2)}</text>`;
  });
  const sb = $('#stability'); sb.append(...svgNodes(`<svg viewBox="0 0 ${W} 220" role="img" aria-label="Linear regression coefficient swings across subsamples more than Ridge">${s}</svg>`));
  $$('.sdot', sb).forEach(c => { c.addEventListener('pointermove', e => showTip(e.clientX, e.clientY, c.dataset.n, [{ label: 'subsample ' + c.dataset.k, value: (+c.dataset.v).toFixed(2) }])); c.addEventListener('pointerleave', hideTip); });
  addTableToggle(sb, ['Subsample', 'Linear regression', 'Ridge (alpha 30)'], lin.map((v, i) => [String(i + 1), v.toFixed(2), rid[i].toFixed(2)]));

  // revenue at risk
  const pr = D.priority;
  hbars($('#risk-bars'), pr.map(p => ({ name: p.id, value: p.rev, label: inr(p.rev) + (p.churned ? '' : ' · stayed'), color: p.churned ? 'var(--series-2)' : 'var(--series-1)', tipLabel: 'Revenue at risk',
    extra: [{ label: 'Churn probability', value: p.p.toFixed(3) }, { label: 'Predicted recharge', value: inr(p.pred) }, { label: 'Segment', value: p.segment }, { label: 'Actually churned', value: p.churned ? 'yes' : 'no' }] })),
    { legend: legend([{ name: 'actually churned (12)', color: 'var(--series-2)', box: 1 }, { name: 'stayed (3)', color: 'var(--series-1)', box: 1 }]),
      table: { headers: ['Subscriber', 'Probability', 'Predicted recharge', 'Revenue at risk', 'Segment', 'Churned'], rows: pr.map(p => [p.id, p.p.toFixed(3), p.pred.toFixed(1), p.rev.toFixed(1), p.segment, p.churned ? 'yes' : 'no']) } });
})();

/* ---------- part D ---------- */
(function partD() {
  const tabs = ['Reliable client', 'Ticket classifier', 'Validated extraction', 'Policy assistant (RAG)', 'Retention briefs'];
  const tabBar = $('#d-tabs'), panes = $('#d-panes'), paneEls = tabs.map(() => el('div', 'pane'));
  tabs.forEach((t, i) => { const b = el('button', 'tab', t); b.setAttribute('role', 'tab'); b.addEventListener('click', () => select(i)); tabBar.append(b); panes.append(paneEls[i]); });
  function select(i) { $$('.tab', tabBar).forEach((b, k) => b.classList.toggle('on', k === i)); paneEls.forEach((p, k) => p.classList.toggle('on', k === i)); }

  /* 1: client */
  (function client() {
    const p = paneEls[0], card = el('div', 'card');
    card.innerHTML = '<h3>A client that only retries what is worth retrying</h3><div class="sub">Every 9th call to the mock is rate limited (429). The client waits 0.05 × 2ⁿ seconds and retries, at most 3 times. It never retries 400, 401 or 404.</div>';
    const row = el('div', 'slider-row'); const b1 = el('button', 'btn solid', 'Send 1 call'), b2 = el('button', 'btn', 'Send 30 calls'), b3 = el('button', 'btn', 'Reset');
    row.append(b1, b2, b3); const stats = el('div', 'readout'); const log = el('div', 'log mono'); card.append(row, stats, log);
    const badges = el('p', 'note'); badges.innerHTML = '<span class="badge ok">200</span> text returned &nbsp; <span class="badge warn">429</span> retried &nbsp; <span class="badge bad">401</span> no Authorization header &nbsp; <span class="badge bad">404</span> wrong URL &nbsp; <span class="badge warn">length</span> reply cut off at max_tokens &nbsp; The model has no memory: the earlier turn must be sent in <code>messages</code>.';
    card.append(badges); p.append(card);
    let posts = 0, recovered = 0, calls = 0, busy = false;
    function stat() { stats.replaceChildren(); [['Logical calls', calls], ['Calls to post', posts], ['Rate limits recovered', recovered]].forEach(([n, v]) => { const d = el('div'); d.append(document.createTextNode(n), el('b', null, String(v))); stats.append(d); }); }
    function line(html) { const d = el('div'); d.innerHTML = html; log.append(d); log.scrollTop = log.scrollHeight; }
    async function one() {
      calls++; posts++;
      if (posts % 9 === 0) { line(`<span class="dim">post #${posts}</span> <span class="s429">429 rate limited</span> <span class="dim">· wait 0.05 s, retry</span>`); stat(); await sleep(260); recovered++; posts++; }
      line(`<span class="dim">post #${posts}</span> <span class="s200">200 ok</span>`); stat();
    }
    async function many(n) { if (busy) return; busy = true; for (let i = 0; i < n; i++) { await one(); await sleep(n > 1 ? 70 : 0); } busy = false; }
    b1.addEventListener('click', () => many(1)); b2.addEventListener('click', () => many(30));
    b3.addEventListener('click', () => { posts = recovered = calls = 0; log.replaceChildren(); stat(); });
    stat();
  })();

  /* 2: classifier */
  (function classifier() {
    const p = paneEls[1], g = el('div', 'grid g2'), a = el('div', 'card'), b = el('div', 'card');
    a.append(el('h3', null, 'Same model, three prompts'), el('div', 'sub', '146 readable tickets, accuracy against the true category'));
    const host = el('div', 'chart'); a.append(host);
    hbars(host, [
      { name: 'Weak prompt', value: 0, label: '0.00%  (0 valid labels)', color: 'var(--context)' },
      { name: 'Strong zero-shot', value: 84.25, label: '84.25%  (123 / 146)', color: 'var(--series-1)' },
      { name: 'Few-shot (13 examples)', value: 97.26, label: '97.26%  (142 / 146)', color: 'var(--series-1)' }], { max: 100, table: { headers: ['Prompt', 'Accuracy', 'Valid labels'], rows: [['Weak', '0.00%', '0 of 146'], ['Strong zero-shot', '84.25%', '146 of 146'], ['Few-shot', '97.26%', '146 of 146']] } });
    b.append(el('h3', null, 'The four tickets it still gets wrong'), el('div', 'sub', 'Each one mentions two intents'));
    [['T0041', 'plan_change → billing', '"My last recharge went through fine, now I want to move to the Premium plan."'], ['T0094', 'cancellation → signal', '"I want to cancel my subscription because the picture keeps freezing."'], ['T0110', 'signal → cancellation', '"I do not want to cancel, but there is no signal since last night."'], ['T0136', 'signal → cancellation', 'The same sentence again, with a subscriber ID and "Please help."']].forEach(([id, r, t]) => {
      const d = el('div', 'answer'); d.style.minHeight = '0'; d.style.marginTop = '8px'; d.append(el('div', 'who', id + ' · true → predicted: ' + r), el('div', null, t)); b.append(d);
    });
    b.append(el('p', 'note', 'Fix: add labelled examples of this mixed pattern, where the label is the action the customer asks for, not the reason or the thing they deny.'));
    g.append(a, b); p.append(g);
  })();

  /* 3: extraction */
  (function extraction() {
    const p = paneEls[2], card = el('div', 'card');
    card.append(el('h3', null, 'Ticket in, validated record out, never a crash'), el('div', 'sub', 'Pydantic checks the type, the 1 to 5 urgency range and the allowed categories. A bad reply is sent back with a VALIDATION ERROR message, up to 2 times.'));
    const flow = el('div', 'flow'); ['ticket text', 'model reply', 'parse + validate'].forEach((t, i) => { if (i) flow.append(el('span', 'arr', '→')); flow.append(el('span', 'step', t)); });
    flow.append(el('span', 'arr', '→'), el('span', 'step', 'valid record'), el('span', 'arr', '↺'), el('span', 'step', 'retry with VALIDATION ERROR (max 2)'), el('span', 'arr', '→'), el('span', 'step', 'manual_review'));
    const st = el('div', 'stack'); const parts = [['valid on first attempt', 118, '#0ca30c'], ['valid after one retry', 28, '#fab219'], ['manual_review', 4, '#d03b3b']];
    parts.forEach(([n, v, c]) => { const d = el('div'); d.style.background = c; d.dataset.w = v / 150 * 100; d.tabIndex = 0; const tip = e => showTip(e.clientX || 200, e.clientY || 200, n, [{ label: 'tickets', value: String(v) }]); d.addEventListener('pointermove', tip); d.addEventListener('focus', tip); d.addEventListener('pointerleave', hideTip); d.addEventListener('blur', hideTip); st.append(d); });
    const lg = legend(parts.map(([n, v, c]) => ({ name: `${n}: ${v}`, color: c, box: 1 })));
    whenVisible(st, () => $$('div', st).forEach(d => { d.style.width = d.dataset.w + '%'; }), .3);
    const fail = el('div', 'readout'); [['First-attempt failures', '32'], ['not valid JSON', '16'], ['urgency out of range', '6'], ['category outside list', '10'], ['rate limits recovered', '23']].forEach(([n, v]) => { const d = el('div'); d.append(document.createTextNode(n), el('b', null, v)); fail.append(d); });
    card.append(flow, lg, st, fail, el('p', 'note', 'In production a manual_review ticket goes to a human queue with the raw text and the model\'s last reply attached, so no customer is dropped and the failure rate can be monitored.'));
    p.append(card);
  })();

  /* 4: RAG */
  (function rag() {
    const p = paneEls[3], g = el('div', 'grid g2'), a = el('div', 'card'), b = el('div', 'card'), rows = D.rag, TH = 0.32;
    a.append(el('h3', null, 'Where is the line between "I know" and "I don\'t"?'), el('div', 'sub', 'Top-1 similarity of each of the 16 questions. The threshold sits in a window only 0.030 wide.'));
    const W = 560, x0 = 30, x1 = 540, X = v => x0 + (x1 - x0) * (v + .1) / .8;
    let s = ''; [0, .2, .4, .6].forEach(v => { s += `<line class="grid-line" x1="${X(v)}" x2="${X(v)}" y1="30" y2="150"/><text class="axis-text" x="${X(v)}" y="172" text-anchor="middle">${v.toFixed(1)}</text>`; });
    s += `<rect x="${X(.304)}" y="30" width="${X(.334) - X(.304)}" height="120" style="fill:var(--series-2);opacity:.18"/><line x1="${X(TH)}" x2="${X(TH)}" y1="24" y2="150" style="stroke:var(--ink);stroke-width:2"/><text class="strong-text" x="${X(TH)}" y="16" text-anchor="middle">threshold 0.32</text>`;
    const ans = rows.filter(r => r.file), un = rows.filter(r => !r.file);
    [[ans, 'answerable (12)', 'var(--series-1)', 70], [un, 'unanswerable (4)', 'var(--series-2)', 120]].forEach(([arr, n, c, y]) => {
      s += `<text class="label-text" x="${x0}" y="${y - 22}">${n}</text>`;
      arr.forEach(r => { s += `<circle class="qd" data-q="${esc(r.q)}" data-s="${r.sim}" cx="${X(r.sim)}" cy="${y + (r.sim * 1000 % 7) - 3}" r="6" style="fill:${c};stroke:var(--surface-1);stroke-width:2"/>`; });
    });
    const chart = el('div', 'chart'); chart.append(...svgNodes(`<svg viewBox="0 0 ${W} 186" role="img" aria-label="Similarity of answerable and unanswerable questions with the threshold between them">${s}</svg>`));
    a.append(chart); a.append(el('p', 'note', 'With this build nothing flips: all 12 answerable questions score above 0.32 and all 4 unanswerable ones below it. A different embedding build could move a borderline question across.'));
    $$('.qd', chart).forEach(c => { c.addEventListener('pointermove', e => showTip(e.clientX, e.clientY, c.dataset.q, [{ label: 'similarity', value: c.dataset.s }])); c.addEventListener('pointerleave', hideTip); c.addEventListener('click', () => { sel.value = rows.findIndex(r => r.q === c.dataset.q); ask(+sel.value); }); });
    addTableToggle(chart, ['Question', 'Top-1 similarity', 'Answerable'], rows.map(r => [r.q, String(r.sim), r.file ? 'yes' : 'no']));

    b.append(el('h3', null, 'Ask the assistant'), el('div', 'sub', 'Pick one of the evaluation questions. Answers are the real outputs of the offline run.'));
    const sel = el('select'); rows.forEach((r, i) => sel.append(new Option(r.q, i))); b.append(sel);
    const gauge = el('div', 'gauge'), fill = el('div', 'fill'), th = el('div', 'th'), thl = el('div', 'thl', '0.32'); th.style.left = (TH / .8 * 100) + '%'; thl.style.left = th.style.left; gauge.append(fill, th, thl);
    const verdict = el('div', 'sub'), a1 = el('div', 'answer'), a2 = el('div', 'answer'); a2.style.minHeight = '0';
    b.append(gauge, verdict, a1, a2);
    let timer = 0;
    function ask(i) {
      const r = rows[i], ok = r.sim >= TH; clearTimeout(timer);
      fill.style.background = ok ? 'var(--series-1)' : 'var(--series-2)'; fill.style.width = Math.max(0, r.sim) / .8 * 100 + '%';
      verdict.textContent = `top match ${r.top1} · similarity ${r.sim.toFixed(3)} · ` + (ok ? 'above the threshold, the model is called' : 'below the threshold, the model is NOT called');
      a1.replaceChildren(el('div', 'who', 'Grounded assistant')); const t = el('span'); a1.append(t); const full = r.answer; let k = 0;
      (function type() { t.textContent = full.slice(0, k); if (k < full.length) { k += REDUCED ? full.length : 2; timer = setTimeout(type, 14); } })();
      a2.replaceChildren(el('div', 'who', 'Ungrounded prompt (same question)'), el('div', null, r.ungrounded));
    }
    sel.addEventListener('change', () => ask(+sel.value)); sel.value = 3; ask(3);
    g.append(a, b); p.append(g);
    const cmp = el('div', 'card'); cmp.style.marginTop = '20px';
    cmp.append(el('h3', null, 'Chunk size matters'), el('div', 'sub', 'Smaller chunks cut the sentence that holds the fact'));
    const t = el('table', 'data'); t.innerHTML = '<thead><tr><th>chunk size / overlap</th><th>chunks</th><th>fact in top-3 chunks</th><th>grounded answers with the fact</th></tr></thead><tbody><tr><td>400 / 60</td><td>13</td><td>12 of 12</td><td>12 of 12</td></tr><tr><td>200 / 30</td><td>25</td><td>11 of 12</td><td>8 of 12</td></tr></tbody>';
    cmp.append(t); p.append(cmp);
  })();

  /* 5: briefs */
  (function briefs() {
    const p = paneEls[4], g = el('div', 'grid g2'), a = el('div', 'card'), b = el('div', 'card'), br = D.briefs;
    a.append(el('h3', null, 'The policy decides, the model words it'), el('div', 'sub', 'The retention-offers policy as a rule. Click a rule to see its subscribers.'));
    const tree = el('div', 'tree'), pre = el('pre', 'json mono');
    const rules = [['Medium or Low risk → no offer', r => r.band !== 'High'], ['High, 3+ failed recharges → auto-renew setup call + 7 day grace', r => r.band === 'High' && r.failed >= 3], ['High, tenure 12+ months → loyalty discount 15 percent', r => r.band === 'High' && r.failed < 3 && r.tenure >= 12], ['High, otherwise → free add-on pack for 2 months', r => r.band === 'High' && r.failed < 3 && r.tenure < 12]];
    const subs = el('div', 'sublist');
    function show(i) {
      const r = br[i]; $$('.sub', subs).forEach((s, k) => s.classList.toggle('on', k === i));
      pre.textContent = JSON.stringify({ facts: { subscriber_id: r.id, risk_band: r.band, churn_probability: r.p, tenure_months: r.tenure, failed_recharges_6m: r.failed, segment: r.segment }, brief: { recommended_action: r.action, policy_source: r.source } }, null, 2);
    }
    rules.forEach(([n, f]) => {
      const cnt = br.filter(f).length, d = el('div', 'node-q'); d.append(el('span', null, n), el('span', 'n', '0')); d.style.cursor = 'pointer'; d.dataset.to = cnt; tree.append(d);
      d.addEventListener('click', () => { const i = br.findIndex(f); show(i); });
    });
    whenVisible(tree, () => $$('.n', tree).forEach(n => { const to = +n.parentNode.dataset.to, t0 = performance.now(); (function s(t) { const q = REDUCED ? 1 : Math.min(1, (t - t0) / 900); n.textContent = Math.round(to * q); if (q < 1) requestAnimationFrame(s); })(t0); }));
    br.forEach((r, i) => { const s = el('button', 'sub', r.id); s.addEventListener('click', () => show(i)); subs.append(s); });
    a.append(tree, el('div', 'sub', '15 subscribers'), subs, el('p', 'note', 'TP01015 has probability 0.398, just under the 0.40 High cut-off, so it is Medium and gets no offer. On another library build it could flip.'));
    b.append(el('h3', null, 'A validated brief'), el('div', 'sub', 'Facts from SQL and the saved model, policy chunks from retrieval, JSON checked by Pydantic and three consistency checks'), pre);
    g.append(a, b); p.append(g); show(0);
  })();
  select(0);
})();

/* ---------- reproduce terminal ---------- */
(function repro() {
  const cmds = ['python3.12 -m venv .venv', 'source .venv/bin/activate', 'pip install -r requirements.txt', 'python generate_data.py', 'python -m part_a.audit_raw', 'python -m part_a.clean_data', 'python -m part_a.store_and_query',
    'python -m part_b.dataset', 'python -m part_b.leakage', 'python -m part_b.preprocess', 'python -m part_b.baselines', 'python -m part_b.tune', 'python -m part_b.threshold', 'python -m part_b.persist',
    'python -m part_c.cluster', 'python -m part_c.segments', 'python -m part_c.spend_model', 'python -m part_c.revenue_at_risk', 'python -m part_d.demo_client', 'python -m part_d.classify_tickets',
    'python -m part_d.extract_tickets', 'python -m part_d.eval_rag', 'python copilot.py', 'python check_references.py'];
  const term = $('#term'); let started = false;
  const finish = () => { term.replaceChildren(); cmds.forEach(c => { const d = el('div'); d.innerHTML = `<span class="p">$</span> ${esc(c)} <span class="ok">✓</span>`; term.append(d); }); const e = el('div'); e.innerHTML = '<span class="ok">228 of 228 checks passed</span> <span class="dim">· every output file identical across runs</span>'; term.append(e); };
  if (REDUCED) { finish(); return; }
  whenVisible(term, async () => {
    if (started) return; started = true; term.replaceChildren();
    for (const [i, c] of cmds.entries()) {
      const d = el('div'); d.innerHTML = '<span class="p">$</span> <span class="t"></span><span class="cursor"></span>'; term.append(d);
      const t = $('.t', d), cur = $('.cursor', d);
      for (let k = 1; k <= c.length; k++) { t.textContent = c.slice(0, k); await sleep(i < 3 ? 22 : 9); }
      cur.remove(); await sleep(i > 3 ? 110 : 250); const ok = el('span', 'ok', ' ✓'); d.append(ok); term.scrollTop = term.scrollHeight;
    }
    const e = el('div'); e.innerHTML = '<span class="ok">228 of 228 checks passed</span> <span class="dim">· every output file identical across runs</span>'; term.append(e);
  }, .3);
})();

/* ---------- limits ---------- */
(function limits() {
  [['Synthetic data', 'A script generated every pattern, so scores show the methods work on clean, well-behaved data, not how a real subscriber base would behave. Real churn is noisier and drifts.'],
   ['One time window', 'The model learns from six monthly cycles and predicts one month. Seasonality, price changes and campaigns are never seen, and there is no out-of-time test.'],
   ['A deterministic mock, not a real model', 'The mock obeys its prompt rules exactly. A real model is less obedient and less repeatable, so 97% accuracy and clean extraction counts would be lower and noisier.'],
   ['The priority list uses hindsight', 'The 15 at-risk subscribers come from test rows whose outcome is already known. "12 of 15 churned" illustrates the method; it is not a forward-looking result.'],
   ['A thin retrieval margin', 'The 0.32 threshold sits in a window only 0.030 wide, estimated from 16 questions. One subscriber sits right on the High cut-off.'],
   ['Small evaluation sets', 'With 480 subscribers (103 churners) per set, threshold choice and test precision carry sampling error, and the validation cost curve is nearly flat near its optimum.']].forEach(([t, x], i) => {
    const c = el('div', 'card reveal d' + (i % 3 + 1)); c.append(el('h3', null, t), el('p', null, x)); $('#limit-cards').append(c); io.observe(c);
  });
})();
})();
