{
const D = JSON.parse(document.getElementById('data').textContent);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const col = t => t === 'rma' ? 'var(--rma)' : 'var(--fcb)';
const txt = t => t === 'rma' ? 'var(--bg)' : '#fff';
const edge = t => t === 'fcb' ? 'var(--fcb2)' : 'var(--bg)';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmtMin = m => m >= 90 ? `90+${Math.max(0, Math.ceil(m - 90))}'` : `${Math.max(0, Math.ceil(m))}'`;

// pitch markings, StatsBomb 120 x 80, attacking right
const half = x => `<rect x="${x}" y="18" width="18" height="44"/><rect x="${x ? 114 : 0}" y="30" width="6" height="20"/><circle cx="${x ? 108 : 12}" cy="40" r=".4" style="fill:var(--pl)"/>
 <path d="${x ? 'M102 32.6 A10 10 0 0 0 102 47.4' : 'M18 32.6 A10 10 0 0 1 18 47.4'}"/><rect x="${x ? 120 : -2}" y="36" width="2" height="8"/>`;
const lines = `<g class="pl"><rect x="0" y="0" width="120" height="80"/><line x1="60" y1="0" x2="60" y2="80"/><circle cx="60" cy="40" r="10"/><circle cx="60" cy="40" r=".4" style="fill:var(--pl)"/>${half(0)}${half(102)}</g>`;
const defs = `<defs>${['ink','gold'].map(c => `<marker id="ar-${c}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--${c})"/></marker>`).join('')}</defs>`;
const flip = (t, x, y) => t === 'fcb' ? [120 - x, 80 - y] : [x, y];

// ---------- tooltip: hover with a mouse, tap on touch ----------
const tip = $('tip');
const showTip = (el, x, y) => { tip.textContent = el.dataset.tip; tip.classList.add('on'); const w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 14)) + 'px'; tip.style.top = Math.max(8, y - 44) + 'px'; };
document.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const el = e.target.closest('[data-tip]'); if (el && el.dataset.tip) showTip(el, e.clientX, e.clientY); else tip.classList.remove('on'); });
document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; const el = e.target.closest('[data-tip]'); if (el && el.dataset.tip) showTip(el, e.clientX, e.clientY); else tip.classList.remove('on'); });
addEventListener('scroll', () => tip.classList.remove('on'), {passive: true});

// ---------- goal stepper with a moving ball ----------
const NOTES = [
  'Rakitić\'s corner found Piqué in the middle of the box, nine yards out, and he won the header against Pepe. Two touches, 2 seconds: the only goal of the night from a set piece.',
  'Casemiro won the ball 42 yards from his own goal line. Madrid kept it with five short passes before Modrić switched to Marcelo, who carried it 41 yards. Kroos crossed from the right of the box and Benzema finished. Nearly all the Expected Threat came in the last three actions.',
  'Two minutes after Ramos was sent off, Carvajal intercepted in his own half and drove 29 yards. Jesé fed Bale on the right, Bale crossed to the far post and Ronaldo controlled it and scored. 11 seconds from interception to goal, with ten men.'
];
const verb = s => s.type === 'Pass' ? `${s.set ? s.set.toLowerCase() + ' to' : (s.height === 'High Pass' ? 'crosses to' : 'passes to')} ${esc(s.rec || '')}`
  : s.type === 'Carry' ? `carries ${Math.round(Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]))} yd`
  : s.type === 'Shot' ? `scores (${s.xg} xG)` : s.type === 'Interception' ? 'intercepts' : s.type === 'Ball Recovery' ? 'wins the ball' : esc(s.type.toLowerCase());
let gi = 2, si = D.goals[2].steps.length - 1, timer = null, ballAnim = 0;
const maxXt = Math.max(...D.goals.flatMap(g => g.steps.map(s => s.xt)));
const spot = (g, s) => s.to ? flip(g.team, ...s.to) : flip(g.team, ...s.from);
function drawGoal(prevSi) {
  const g = D.goals[gi], team = g.team, st = g.steps;
  const P = s => flip(team, ...s.from), Q = s => s.to ? flip(team, ...s.to) : null;
  let svg = defs + lines;
  st.forEach((s, i) => {
    if (i > si || !s.to) return;
    const [x1, y1] = P(s), [x2, y2] = Q(s), cur = i === si, c = s.type === 'Shot' ? 'gold' : 'ink';
    const dash = s.type === 'Carry' ? 'stroke-dasharray="1.4 1"' : (cur ? 'pathLength="1" class="draw"' : '');
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--${c})" stroke-width="${cur ? .7 : .45}" ${dash} opacity="${cur ? 1 : .55}" marker-end="url(#ar-${c})"/>`;
  });
  st.forEach((s, i) => {
    if (i > si || s.type === 'Carry') return;
    const [x, y] = P(s);
    svg += `<g opacity="${i === si ? 1 : .8}" data-tip="${esc(s.t)} ${esc(s.player)} ${verb(s).replace(/<[^>]+>/g, '')}"><circle class="${i === si ? 'pop' : ''}" cx="${x}" cy="${y}" r="2.6" fill="${col(team)}" stroke="${edge(team)}" stroke-width=".4"/><text x="${x}" y="${y + 1.05}" text-anchor="middle" font-size="2.9" font-weight="700" fill="${txt(team)}">${s.num ?? ''}</text>
      ${i === si ? `<text x="${x}" y="${y - 3.8}" text-anchor="middle" font-size="3" font-weight="600" fill="var(--ink)">${esc(s.player)}</text>` : ''}</g>`;
  });
  svg += `<circle id="ball" r="1.15" fill="#fff" stroke="#000" stroke-width=".3"/>`;
  $('gpitch').innerHTML = svg;
  // the ball travels from where the previous action ended to where this one ends
  const end = spot(g, st[si]), start = prevSi != null && prevSi >= 0 && prevSi < st.length ? spot(g, st[prevSi]) : end;
  cancelAnimationFrame(ballAnim);
  const b = $('ball'), t0 = performance.now(), dur = calm ? 0 : 650;
  const move = now => { const k = dur ? Math.min(1, (now - t0) / dur) : 1, e = 1 - (1 - k) ** 3;
    b.setAttribute('cx', start[0] + (end[0] - start[0]) * e); b.setAttribute('cy', start[1] + (end[1] - start[1]) * e); if (k < 1) ballAnim = requestAnimationFrame(move); };
  move(t0);
  $('gtitle').textContent = `${g.minute}' ${g.scorer} ${g.team === 'rma' ? 'for Madrid' : 'for Barcelona'}, ${g.secs} seconds`;
  $('gnote').textContent = NOTES[gi];
  $('gsteps').innerHTML = st.map((s, i) => `<li data-i="${i}" class="${i < si ? 'on' : i === si ? 'now' : ''}"><span class="t">${esc(s.t)}</span><span>${esc(s.player)} ${verb(s)}${s.xt > 0.005 && i <= si ? `<div class="bar" style="width:${Math.max(4, 100 * s.xt / maxXt)}%"></div>` : ''}</span><span class="v">${s.xt > 0.005 && i <= si ? '+' + s.xt.toFixed(2) : ''}</span></li>`).join('');
  $('gcount').textContent = `Action ${si + 1} of ${st.length}`;
  $('gtabs').querySelectorAll('button').forEach((b2, i) => b2.setAttribute('aria-pressed', i === gi));
}
const stopMove = () => { clearInterval(timer); timer = null; $('play').textContent = 'Play move'; };
const openGoal = i => { stopMove(); gi = i; si = 0; drawGoal(); };
$('gtabs').innerHTML = D.goals.map(g => `<button>${g.minute}' ${esc(g.scorer)}</button>`).join('');
const step = d => { const n = D.goals[gi].steps.length, was = si; si = Math.max(0, Math.min(n - 1, si + d)); if (si !== was) drawGoal(was); };
$('prev').addEventListener('click', () => { stopMove(); step(-1); });
$('next').addEventListener('click', () => { stopMove(); step(1); });
$('play').addEventListener('click', () => {
  if (timer) return stopMove();
  if (si >= D.goals[gi].steps.length - 1) { si = 0; drawGoal(); } else step(1);
  $('play').textContent = 'Pause';
  timer = setInterval(() => { if (si >= D.goals[gi].steps.length - 1) return stopMove(); step(1); }, 1100);
});
$('gsteps').addEventListener('click', e => { const li = e.target.closest('li'); if (li) { stopMove(); const was = si; si = +li.dataset.i; drawGoal(was); } });
document.addEventListener('keydown', e => { if (e.target.closest('input,textarea')) return; if (e.key === 'ArrowRight') { stopMove(); step(1); } if (e.key === 'ArrowLeft') { stopMove(); step(-1); } });
drawGoal();

// ---------- the match clock drives everything below ----------
let T = 95, clockTimer = null, mode = 'all', raceGeo = null, raf = 0;
const S = D.stats;
const shotsTo = (t, tm) => D.shots.filter(s => s.min <= t && (!tm || s.team === tm));
const goalsTo = (t, tm) => shotsTo(t, tm).filter(s => s.out === 'Goal').length;
function renderState() {
  $('cmin').textContent = fmtMin(T);
  const red = D.events.find(e => e.kind === 'red');
  const tens = red && T >= red.min ? ` Madrid down to ten (${esc(red.player)}, ${red.min}').` : '';
  $('cstate').innerHTML = `<b>Barcelona ${goalsTo(T, 'fcb')}–${goalsTo(T, 'rma')} Real Madrid</b>.${tens}`;
}
function figs() {
  const pc = tm => D.passes.filter(p => p[0] <= T && p[1] === tm).length;
  const xg = tm => shotsTo(T, tm).reduce((a, s) => a + s.xg, 0).toFixed(2);
  const on = tm => shotsTo(T, tm).filter(s => s.out === 'Goal' || s.out === 'Saved').length;
  const f = (a, b, l) => `<div class="fig"><b>${a} <span>v</span> ${b}</b><div>${l}</div></div>`;
  $('figs').innerHTML = f(pc('fcb'), pc('rma'), 'Completed open-play passes') + f(xg('fcb'), xg('rma'), 'Expected goals') + f(on('fcb'), on('rma'), 'Shots on target') + f(S.fcb.ppda, S.rma.ppda, 'Passes allowed per defensive action, full match');
}

// xG race: full lines faint, the part up to the clock solid, a cursor you can drag
function race() {
  const svg = $('race'), W = svg.clientWidth || 800, H = Math.max(240, Math.min(360, W * .42)), m = {l: 36, r: 112, t: 14, b: 30};
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
  const X = t => m.l + (W - m.l - m.r) * t / 95, Y = v => H - m.b - (H - m.t - m.b) * v / 1.5;
  raceGeo = {m, W};
  let o = '';
  [0, .5, 1, 1.5].forEach(v => o += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="13" fill="var(--mute)">${v}</text>`);
  [0, 15, 30, 45, 60, 75, 90].forEach(t => o += `<text x="${X(t)}" y="${H - 8}" text-anchor="middle" font-size="13" fill="var(--mute)">${t}'</text>`);
  D.events.filter(e => e.kind === 'red').forEach(e => o += `<line x1="${X(e.min)}" x2="${X(e.min)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--red)" stroke-dasharray="4 4"/><text x="${X(e.min) - 6}" y="${m.t + 12}" text-anchor="end" font-size="13" fill="var(--red)">${esc(e.player)} sent off</text>`);
  for (const t of ['fcb', 'rma']) {
    const sh = D.shots.filter(s => s.team === t).sort((a, b) => a.min - b.min);
    let c = 0, full = `M${X(0)} ${Y(0)}`, now = full, cNow = 0;
    const dots = [];
    sh.forEach(s => { full += `H${X(s.min)}`; c += s.xg; full += `V${Y(c)}`;
      if (s.min <= T) { now += `H${X(s.min)}V${Y(c)}`; cNow = c; dots.push([X(s.min), Y(c), s]); } });
    full += `H${X(95)}`; now += `H${X(T)}`;
    o += `<path d="${full}" fill="none" stroke="${col(t)}" stroke-width="1.5" opacity=".22"/><path d="${now}" fill="none" stroke="${col(t)}" stroke-width="2.6"/>`;
    dots.forEach(([x, y, s]) => { const g = s.out === 'Goal', gix = g ? D.goals.findIndex(q => q.scorer === s.player && Math.abs(q.minute - s.min) < 2) : -1;
      o += `<circle cx="${x}" cy="${y}" r="${g ? 6 : 3.2}" fill="${g ? 'var(--gold)' : col(t)}" stroke="var(--bg)" stroke-width="2" data-tip="${Math.floor(s.min) + 1}' ${esc(s.player)}, ${s.xg.toFixed(2)} xG, ${esc(s.out)}${g ? '. Tap to replay the goal' : ''}" ${g ? `data-goal="${gix}"` : ''}/>`;
      if (g) o += `<text x="${x + 8}" y="${y - 8}" font-size="13" fill="var(--ink)">${esc(s.player)}</text>`; });
    o += `<text x="${W - m.r + 8}" y="${Y(cNow) + 5}" font-size="14" font-weight="600" fill="${col(t)}">${t === 'rma' ? 'Madrid' : 'Barça'} ${cNow.toFixed(2)}</text>`;
  }
  o += `<line x1="${X(T)}" x2="${X(T)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--gold)" stroke-width="1.5"/><circle cx="${X(T)}" cy="${H - m.b}" r="6" fill="var(--gold)"/>`;
  svg.innerHTML = o;
}

function shotmap() {
  let o = lines;
  D.shots.filter(s => s.min <= T).forEach(s => {
    const [x, y] = flip(s.team, s.x, s.y), r = 1 + Math.sqrt(s.xg) * 6, on = s.out === 'Goal' || s.out === 'Saved', fresh = T - s.min < 3;
    const tipTxt = `${Math.floor(s.min) + 1}' ${s.player}: ${s.xg.toFixed(2)} xG, ${s.out}, ${s.body}${s.kind !== 'Open Play' ? ', ' + s.kind : ''}`;
    if (fresh && !calm) o += `<circle class="pulse" cx="${x}" cy="${y}" r="${r}" fill="none" stroke="var(--gold)" stroke-width=".5"/>`;
    o += `<circle class="${fresh ? 'pop' : ''}" cx="${x}" cy="${y}" r="${r}" fill="${on ? col(s.team) : 'rgba(0,0,0,0)'}" fill-opacity="${on ? .85 : 1}" stroke="${col(s.team)}" stroke-width=".5" data-tip="${esc(tipTxt)}"/>`;
    if (s.out === 'Goal') o += `<circle cx="${x}" cy="${y}" r="${r + 1.3}" fill="none" stroke="var(--gold)" stroke-width=".6"/><text x="${s.team === 'rma' ? x - r - 2.4 : x + r + 2.4}" y="${y + 1}" text-anchor="${s.team === 'rma' ? 'end' : 'start'}" font-size="2.8" font-weight="600" fill="var(--ink)">${esc(s.player)}</text>`;
  });
  o += `<text x="30" y="77" text-anchor="middle" font-size="3.2" fill="var(--fcb)" font-weight="700">Barcelona attack this way</text><text x="90" y="77" text-anchor="middle" font-size="3.2" fill="var(--rma)" font-weight="700">Madrid attack this way</text>`;
  $('shotmap').innerHTML = o;
  const part = t => { const s = shotsTo(T, t); if (!s.length) return 'no shots yet';
    return `${s.length} shot${s.length > 1 ? 's' : ''}, ${(s.reduce((a, x) => a + x.xg, 0) / s.length).toFixed(3)} xG per shot, ${Math.round(s.reduce((a, x) => a + Math.hypot(120 - x.x, 40 - x.y), 0) / s.length)} yd from goal on average`; };
  $('shotcap').textContent = `By ${fmtMin(T)}: Barcelona ${part('fcb')}; Madrid ${part('rma')}.`;
}

// passing networks recomputed from the passes in the window; nodes glide to their new average spots
const netEls = {};
function net(id, t) {
  const lo = mode === '15' ? Math.max(0, T - 15) : 0;
  const ps = D.passes.filter(p => p[1] === t && p[0] <= T && p[0] >= lo);
  const acc = {}, links = {};
  const add = (n, x, y, passer) => { const a = acc[n] ??= {x: 0, y: 0, k: 0, passes: 0}; a.x += x; a.y += y; a.k++; if (passer) a.passes++; };
  ps.forEach(p => { add(p[2], p[4], p[5], true); add(p[3], p[6], p[7], false); const k = [p[2], p[3]].sort().join('|'); links[k] = (links[k] || 0) + 1; });
  const nodes = Object.entries(acc).filter(([, a]) => a.k >= 2).map(([n, a]) => ({name: n, x: a.x / a.k, y: a.y / a.k, passes: a.passes}));
  const by = Object.fromEntries(nodes.map(n => [n.name, n])), minL = mode === '15' ? 2 : 3;
  const L = Object.entries(links).map(([k, n]) => ({a: k.split('|')[0], b: k.split('|')[1], n})).filter(l => l.n >= minL && by[l.a] && by[l.b]);
  const maxL = Math.max(1, ...L.map(l => l.n)), maxP = Math.max(1, ...nodes.map(n => n.passes));
  const svg = $(id);
  if (!netEls[id]) { svg.innerHTML = lines + '<g class="lk"></g><g class="nd"></g>'; netEls[id] = {}; }
  svg.querySelector('.lk').innerHTML = L.sort((a, b) => a.n - b.n).map(l => { const a = by[l.a], b = by[l.b];
    return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col(t)}" stroke-width="${.3 + 2.2 * l.n / maxL}" stroke-opacity="${.25 + .6 * l.n / maxL}" stroke-linecap="round" data-tip="${esc(l.a)} and ${esc(l.b)}: ${l.n} passes"/>`; }).join('');
  const nd = svg.querySelector('.nd'), live = new Set();
  nodes.forEach(n => { live.add(n.name); const r = 1.6 + 2 * Math.sqrt(n.passes / maxP);
    let g = netEls[id][n.name];
    if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'node'); g.style.transform = `translate(${n.x}px,${n.y}px)`; nd.appendChild(g); netEls[id][n.name] = g; }
    g.style.transform = `translate(${n.x}px,${n.y}px)`; g.style.opacity = 1;
    g.dataset.tip = `${n.name}: ${n.passes} completed passes${mode === '15' ? ' in this window' : ''}`;
    g.innerHTML = `<circle r="${r}" fill="${col(t)}" stroke="${edge(t)}" stroke-width=".45"/><text y="1" text-anchor="middle" font-size="2.8" font-weight="700" fill="${txt(t)}">${D.nums[n.name] ?? ''}</text><text x="${r + .8}" y="${-r + .4}" font-size="2.5" fill="var(--ink)" stroke="#123426" stroke-width=".8" paint-order="stroke">${esc(n.name)}</text>`; });
  Object.entries(netEls[id]).forEach(([n, g]) => { if (!live.has(n)) { g.style.opacity = 0; g.dataset.tip = ''; } });
  const top = [...L].sort((a, b) => b.n - a.n).slice(0, 3).map(l => `${l.a}–${l.b} ${l.n}`).join(', ');
  $(id + 'c').textContent = ps.length ? `${ps.length} completed passes ${mode === '15' ? `from ${fmtMin(lo)} to ${fmtMin(T)}` : `by ${fmtMin(T)}`}. Busiest pairs: ${top || 'none yet'}.` : 'No passes in this window yet.';
}
const setMode = m => { mode = m; $('mAll').setAttribute('aria-pressed', m === 'all'); $('m15').setAttribute('aria-pressed', m === '15'); net('netf', 'fcb'); net('netr', 'rma'); };

function wins(id, t) {
  const W = D.wins.filter(w => w.team === t && w.min < T);
  let o = lines;
  W.forEach(w => { const fresh = T - w.min < 4;
    o += `<circle class="${fresh ? 'pop' : ''}" cx="${w.x}" cy="${w.y}" r="${w.shot ? 2 : 1.4}" fill="${w.shot ? 'var(--gold)' : col(t)}" fill-opacity="${w.shot ? 1 : fresh ? .95 : .5}" stroke="var(--bg)" stroke-width=".3" data-tip="${w.min + 1}': won the ball ${Math.round(w.x)} yd from own goal line${w.shot ? ', possession ended in a shot' : ''}"/>`; });
  if (W.length) { const med = W.map(w => w.x).sort((a, b) => a - b)[Math.floor(W.length / 2)];
    o += `<line x1="${med}" x2="${med}" y1="0" y2="80" stroke="var(--gold)" stroke-dasharray="1.5 1.2" stroke-width=".4"/><text x="${med + 1.2}" y="4" font-size="3" fill="var(--gold)">median ${Math.round(med)} yd from own goal line</text>`; }
  $(id).innerHTML = o;
  $(id + 'c').textContent = `${W.length} regains by ${fmtMin(T)}, ${W.filter(w => w.shot).length} of them led to a shot in the same possession.`;
}

const drawn = new Set();
function chances() {
  let o = defs + lines;
  const mx = Math.max(...D.chances.map(c => c.xg));
  D.chances.filter(c => c.min <= T).forEach(c => { const [x1, y1] = flip(c.team, ...c.from), [x2, y2] = flip(c.team, ...c.to);
    const k = c.goal ? 'var(--gold)' : col(c.team), key = c.min + c.player, isNew = !drawn.has(key); drawn.add(key);
    o += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${k}" stroke-width="${.35 + 1.6 * c.xg / mx}" stroke-opacity="${c.goal ? 1 : .75}" ${c.set ? 'stroke-dasharray="1.2 .9"' : `pathLength="1" class="${isNew ? 'draw' : ''}"`} data-tip="${Math.floor(c.min) + 1}' ${esc(c.player)} to ${esc(c.shooter)}: ${c.xg.toFixed(2)} xG${c.set ? ', set piece' : ''}${c.goal ? ', goal' : ''}"/><circle cx="${x1}" cy="${y1}" r="1" fill="${k}"/>`;
    if (c.goal) o += `<text x="${x1}" y="${y1 - 2}" text-anchor="middle" font-size="2.9" fill="var(--ink)">${esc(c.player)}</text>`; });
  $('chmap').innerHTML = o;
  D.chances.forEach(c => { if (c.min > T) drawn.delete(c.min + c.player); });
}
// running Expected Threat table: rows keep their order, bars grow with the clock
function xtRows(id, tm) {
  const fin = {}, now = {};
  D.xta.forEach(([m, t, p, v]) => { if (t !== tm) return; fin[p] = (fin[p] || 0) + v; if (m <= T) now[p] = (now[p] || 0) + v; });
  const order = Object.entries(fin).sort((a, b) => b[1] - a[1]).slice(0, 8), mx = order[0][1];
  const el = $(id);
  if (!el.children.length) el.innerHTML = order.map(([p]) => `<div class="r" data-tip=""><span>${esc(p)}</span><span class="track"><span class="fill" style="width:0;background:${tm === 'rma' ? 'var(--gold)' : 'var(--fcb)'}"></span></span><span class="n"></span></div>`).join('');
  order.forEach(([p], i) => { const v = now[p] || 0, row = el.children[i];
    row.querySelector('.fill').style.width = `${100 * v / mx}%`; row.querySelector('.n').textContent = v.toFixed(2);
    row.dataset.tip = `${p}: ${v.toFixed(2)} xT added by ${fmtMin(T)} (full match ${fin[p].toFixed(2)})`; });
}

function render() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
  renderState(); figs(); race(); shotmap(); net('netf', 'fcb'); net('netr', 'rma'); wins('winf', 'fcb'); wins('winr', 'rma'); chances(); xtRows('xtr', 'rma'); xtRows('xtf', 'fcb'); }); }
function setT(t) { T = Math.max(0, Math.min(95, t)); $('ct').value = T; render(); }
const stopClock = () => { clearInterval(clockTimer); clockTimer = null; $('cplay').textContent = 'Play'; };

$('gtabs').querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { openGoal(i); setT(D.goals[i].minute - 0.01); }));
$('mAll').addEventListener('click', () => setMode('all'));
$('m15').addEventListener('click', () => setMode('15'));
$('ct').addEventListener('input', e => { stopClock(); setT(+e.target.value); });
$('cplay').addEventListener('click', () => {
  if (clockTimer) return stopClock();
  if (T >= 95) setT(0);
  $('cplay').textContent = 'Pause';
  clockTimer = setInterval(() => { if (T >= 95) return stopClock(); setT(T + 0.5); }, 200);   // about 40 seconds for the whole match
});
{ const svg = $('race'); let drag = false;
  const at = e => { const r = svg.getBoundingClientRect(), {m, W} = raceGeo, x = (e.clientX - r.left) * W / r.width; setT((x - m.l) / (W - m.l - m.r) * 95); };
  svg.addEventListener('pointerdown', e => { const g = e.target.closest('[data-goal]'); if (g && +g.dataset.goal >= 0) { openGoal(+g.dataset.goal); $('goals').scrollIntoView({behavior: calm ? 'auto' : 'smooth'}); return; } drag = true; stopClock(); at(e); });
  svg.addEventListener('pointermove', e => { if (drag) at(e); });
  addEventListener('pointerup', () => { drag = false; }); }
const ro = new ResizeObserver(() => race()); ro.observe($('race'));
setT(95);
}
