{
const CLIPS = JSON.parse(document.getElementById('data').textContent);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let C, T = 0, playing = false, speed = 1, last = 0, sel = null, ov = {space: false, heat: false, trail: true, ids: false};
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const lum = c => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
const NAMES = () => C.kits.map((k, i) => `Team ${'AB'[i]}, ${lum(k) > .6 ? 'light' : 'dark'} kit`);
const fmt = t => `${t.toFixed(1)} s`;
const dur = () => (C.n - 1) / C.fps;

// ---------- fixed clock height ----------
const clk = document.querySelector('.clock'), fitClock = () => document.documentElement.style.setProperty('--ch', clk.offsetHeight + 'px');
new ResizeObserver(fitClock).observe(clk); fitClock();

// ---------- clip choice ----------
$('clips').innerHTML = CLIPS.map((c, i) => `<button data-i="${i}" aria-pressed="${i === 0}">${esc(c.label)}</button>`).join('');
$('clips').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { $('clips').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); load(+b.dataset.i); }));

// ---------- canvas pitch ----------
const cv = $('pitch'), ctx = cv.getContext('2d');
let W = 0, H = 0, S = 1, OX = 0, OY = 0, dpr = 1;
const PX = x => OX + x * S, PY = y => OY + y * S;
function size() {
  dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = Math.round(W * 72 / 109);
  cv.style.height = H + 'px'; cv.width = W * dpr; cv.height = H * dpr; S = W / 109; OX = 2 * S; OY = 2 * S; draw();
}
function lines() {
  ctx.strokeStyle = 'rgba(242,240,232,.32)'; ctx.lineWidth = Math.max(1, S * .12);
  ctx.strokeRect(PX(0), PY(0), 105 * S, 68 * S);
  ctx.beginPath(); ctx.moveTo(PX(52.5), PY(0)); ctx.lineTo(PX(52.5), PY(68)); ctx.stroke();
  ctx.beginPath(); ctx.arc(PX(52.5), PY(34), 9.15 * S, 0, 7); ctx.stroke();
  for (const [x0, d] of [[0, 1], [105, -1]]) {
    ctx.strokeRect(PX(x0 === 0 ? 0 : 105 - 16.5), PY(13.84), 16.5 * S, 40.32 * S);
    ctx.strokeRect(PX(x0 === 0 ? 0 : 105 - 5.5), PY(24.84), 5.5 * S, 18.32 * S);
    ctx.beginPath(); ctx.arc(PX(x0 + d * 11), PY(34), 9.15 * S, d > 0 ? -.93 : Math.PI - .93, d > 0 ? .93 : Math.PI + .93); ctx.stroke();
  }
}
// interpolated state at time t: players by id, ball
function stateAt(t) {
  const f = Math.max(0, Math.min(C.n - 1, t * C.fps)), i = Math.floor(f), k = f - i, j = Math.min(C.n - 1, i + 1);
  const A = C.frames[i], B = new Map(C.frames[j].map(r => [r[3], r]));
  const ppl = A.map(r => { const q = B.get(r[3]); return q ? [r[0] + (q[0] - r[0]) * k, r[1] + (q[1] - r[1]) * k, r[2], r[3], r[4], r[5] + (q[5] - r[5]) * k] : r; });
  const b0 = C.ball[i], b1 = C.ball[j];
  const ball = b0 && b1 ? [b0[0] + (b1[0] - b0[0]) * k, b0[1] + (b1[1] - b0[1]) * k, b0[2]] : b0;
  return {i, ppl, ball, owner: C.owner[i], poss: C.poss[i]};
}
const off = document.createElement('canvas'); off.width = 105; off.height = 68; const octx = off.getContext('2d');
const sp = document.createElement('canvas'); sp.width = 210; sp.height = 136; const sctx = sp.getContext('2d');
function spaceLayer(ppl) {
  const pts = ppl.filter(p => p[4] === 0 && p[2] >= 0), img = sctx.createImageData(210, 136), cnt = [0, 0];
  if (pts.length < 4) return null;
  for (let y = 0; y < 136; y++) for (let x = 0; x < 210; x++) {
    let best = 1e9, tm = 0; const mx = x / 2 + .25, my = y / 2 + .25;
    for (const p of pts) { const d = (p[0] - mx) ** 2 + (p[1] - my) ** 2; if (d < best) { best = d; tm = p[2]; } }
    const c = C.kits[tm], o = (y * 210 + x) * 4; cnt[tm]++;
    img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 78;
  }
  sctx.putImageData(img, 0, 0); return cnt;
}
let heatCache = {key: '', grid: null};
function heatGrid(upto) {
  const key = `${C.clip}|${sel ?? 'all'}|${upto}`; if (heatCache.key === key) return heatCache.grid;
  const g = new Float32Array(105 * 68);
  for (let i = 0; i <= upto; i += 1) for (const r of C.frames[i]) {
    if (sel != null ? r[3] !== sel : r[4] !== 0) continue;
    const cx = Math.round(r[0]), cy = Math.round(r[1]);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= 105 || y >= 68) continue; g[y * 105 + x] += Math.exp(-(dx * dx + dy * dy) / 4); }
  }
  heatCache = {key, grid: g}; return g;
}
function draw() {
  if (!C || !W) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#123426'; ctx.fillRect(0, 0, W, H);
  for (let s = 0; s < 105; s += 10.5) { ctx.fillStyle = (s / 10.5) % 2 ? 'rgba(255,255,255,.018)' : 'rgba(0,0,0,.03)'; ctx.fillRect(PX(s), PY(0), 10.5 * S, 68 * S); }
  const st = stateAt(T), shot = C.shots.find(s => T >= s[0] && T < s[1]);
  let cnt = null;
  if (ov.space) { cnt = spaceLayer(st.ppl); if (cnt) { ctx.save(); ctx.beginPath(); ctx.rect(PX(0), PY(0), 105 * S, 68 * S); ctx.clip(); ctx.filter = `blur(${Math.max(1, S * .5)}px)`; ctx.imageSmoothingEnabled = true; ctx.drawImage(sp, PX(0), PY(0), 105 * S, 68 * S); ctx.restore(); } }
  if (ov.heat) {
    const g = heatGrid(st.i), mx = Math.max(...g) || 1, img = octx.createImageData(105, 68);
    for (let p = 0; p < g.length; p++) { const v = g[p] / mx; img.data[p * 4] = 240; img.data[p * 4 + 1] = 194 - 120 * v; img.data[p * 4 + 2] = 75 - 40 * v; img.data[p * 4 + 3] = Math.min(220, 255 * v ** .7); }
    octx.putImageData(img, 0, 0); ctx.save(); ctx.filter = `blur(${Math.max(1, S * .6)}px)`; ctx.imageSmoothingEnabled = true; ctx.drawImage(off, PX(0), PY(0), 105 * S, 68 * S); ctx.restore();
  }
  lines();
  if (ov.trail) {
    const span = Math.round(2 * C.fps), byId = new Map();
    for (let i = Math.max(0, st.i - span); i <= st.i; i++) for (const r of C.frames[i]) { if (!byId.has(r[3])) byId.set(r[3], []); byId.get(r[3]).push(r); }
    for (const [id, pts] of byId) { if (pts.length < 2) continue; const r0 = pts[0];
      ctx.strokeStyle = r0[4] === 2 ? 'rgba(20,20,20,.35)' : rgb(C.kits[Math.max(0, r0[2])]); ctx.globalAlpha = sel == null || sel === id ? .45 : .12; ctx.lineWidth = Math.max(1.2, S * .3); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(PX(p[0]), PY(p[1])) : ctx.moveTo(PX(p[0]), PY(p[1]))); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  // passes within the last second
  for (const p of C.passes) { if (p.t > T || T - p.t > 1.2) continue; const a = st.ppl.find(r => r[3] === p.from), b = st.ppl.find(r => r[3] === p.to); if (!a || !b) continue;
    ctx.globalAlpha = 1 - (T - p.t) / 1.2; ctx.strokeStyle = p.complete ? '#f0c24b' : '#ef3340'; ctx.lineWidth = Math.max(1.5, S * .35); ctx.setLineDash([S * .9, S * .6]);
    ctx.beginPath(); ctx.moveTo(PX(a[0]), PY(a[1])); ctx.lineTo(PX(b[0]), PY(b[1])); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
  const R = Math.max(5, S * 1.05);
  for (const r of st.ppl) {
    const ref = r[4] === 2, c = ref ? [25, 25, 25] : C.kits[Math.max(0, r[2])], isSel = sel === r[3], own = st.owner === r[3];
    ctx.globalAlpha = sel == null || isSel ? 1 : .55;
    if (own) { ctx.strokeStyle = '#f0c24b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(PX(r[0]), PY(r[1]), R + 4, 0, 7); ctx.stroke(); }
    ctx.fillStyle = rgb(c); ctx.strokeStyle = lum(c) > .6 ? '#0d2219' : '#f2f0e8'; ctx.lineWidth = r[4] === 1 ? 2.5 : 1.4;
    ctx.beginPath(); ctx.arc(PX(r[0]), PY(r[1]), isSel ? R * 1.3 : R, 0, 7); ctx.fill(); ctx.stroke();
    if (r[4] === 1) { ctx.fillStyle = lum(c) > .6 ? '#0d2219' : '#f2f0e8'; ctx.font = `700 ${Math.max(9, R)}px Barlow`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('GK', PX(r[0]), PY(r[1]) + .5); }
    if (ov.ids || isSel) { ctx.font = `600 ${Math.max(10, S * 1.4)}px Barlow`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineWidth = 3; ctx.strokeStyle = '#123426'; ctx.fillStyle = '#f2f0e8';
      const lab = isSel ? `#${r[3] % 1000} ${r[5].toFixed(0)} km/h` : `${r[3] % 1000}`; ctx.strokeText(lab, PX(r[0]), PY(r[1]) - R - 3); ctx.fillText(lab, PX(r[0]), PY(r[1]) - R - 3); }
    ctx.globalAlpha = 1;
  }
  if (st.ball) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.2; ctx.globalAlpha = st.ball[2] ? 1 : .55;
    ctx.beginPath(); ctx.arc(PX(st.ball[0]), PY(st.ball[1]), Math.max(3.5, S * .55), 0, 7); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1; }
  if (shot && shot[2] !== 'wide') {
    ctx.fillStyle = 'rgba(13,34,25,.72)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f2f0e8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `700 ${Math.max(18, S * 3.2)}px "Barlow Condensed"`;
    ctx.fillText('Close-up: tracking paused', W / 2, H / 2 - S * 2); ctx.font = `500 ${Math.max(13, S * 1.7)}px Barlow`; ctx.fillStyle = '#a7b8ad';
    ctx.fillText('The pipeline only tracks wide shots. Ids are stitched back together after the cut.', W / 2, H / 2 + S * 2.4);
  }
  if (cnt) { const tot = cnt[0] + cnt[1]; ctx.font = `600 ${Math.max(12, S * 1.5)}px Barlow`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#f2f0e8';
    ctx.fillText(`Space controlled: ${NAMES()[0].split(',')[0]} ${Math.round(100 * cnt[0] / tot)}%, ${NAMES()[1].split(',')[0]} ${Math.round(100 * cnt[1] / tot)}% of the pitch nearest a visible player`, PX(0) + 6, PY(0) + 6); }
  side(st);
}

// ---------- side panel ----------
function side(st) {
  const upto = C.poss.slice(0, st.i + 1).filter(v => v >= 0), a = upto.filter(v => v === 0).length, b = upto.length - a;
  const pa = upto.length ? Math.round(100 * a / upto.length) : 50, nm = NAMES();
  $('share').innerHTML = `<i style="width:${pa}%;background:${rgb(C.kits[0])}"></i><i style="width:${100 - pa}%;background:${rgb(C.kits[1])}"></i>`;
  $('shareTxt').innerHTML = upto.length ? `<span class="sw" style="background:${rgb(C.kits[0])}"></span>${esc(nm[0])} ${pa}%<br><span class="sw" style="background:${rgb(C.kits[1])}"></span>${esc(nm[1])} ${100 - pa}%` : 'Nobody has had the ball at his feet yet.';
  const ps = C.passes.filter(p => p.t <= T), ok = ps.filter(p => p.complete).length, seen = C.ball.slice(0, st.i + 1).filter(b => b && b[2]).length;
  $('kpi').innerHTML = [[st.ppl.filter(r => r[4] !== 2).length, 'players tracked now'], [`${ok}/${ps.length}`, 'passes reaching a teammate'],
    [`${Math.round(100 * seen / (st.i + 1))}%`, 'of frames with the ball seen'], [`${st.owner >= 0 ? '#' + (st.owner % 1000) : 'none'}`, 'player on the ball']]
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  $('state').innerHTML = `<b>${esc(C.label)}</b> ${st.poss >= 0 ? `ball with ${esc(nm[st.poss].split(',')[0])}` : ''}`;
  $('tnow').textContent = fmt(T);
  $('tlHead').style.left = `calc(106px + (100% - 106px) * ${T / dur()})`;
  const pc = $('pcard');
  if (sel == null) { pc.innerHTML = `<h3>Follow a player</h3><p class="mute" style="font-size:15px;margin:0">Click or tap any dot on the pitch to see his speed, the ground he has covered and, with the heat map on, where he has been.</p>`; return; }
  const P = C.players[sel], now = st.ppl.find(r => r[3] === sel);
  let dist = 0, prev = null; for (let i = 0; i <= st.i; i++) { const r = C.frames[i].find(q => q[3] === sel); if (r && prev) dist += Math.hypot(r[0] - prev[0], r[1] - prev[1]); prev = r || null; }
  const kmh = now ? now[5] : 0;
  pc.innerHTML = `<h3><span class="sw" style="background:${P.role === 2 ? '#191919' : rgb(C.kits[Math.max(0, P.team)])}"></span>Track #${sel % 1000}, ${P.role === 2 ? 'referee' : P.role === 1 ? 'goalkeeper, ' + esc(nm[P.team].split(',')[0]) : esc(nm[P.team].split(',')[0])}</h3>
    <div class="big">${now ? kmh.toFixed(1) : 'off screen'}<span style="font-size:18px;color:var(--mute)">${now ? ' km/h' : ''}</span></div><div class="gauge"><i style="width:${Math.min(100, kmh / 32 * 100)}%"></i></div>
    <div class="kpi"><div><b>${Math.round(dist)} m</b><span>covered so far</span></div><div><b>${P.top.toFixed(1)}</b><span>top speed in the clip, km/h</span></div></div>
    <button id="unsel" style="margin-top:12px">Stop following</button>`;
  $('unsel').addEventListener('click', () => { sel = null; draw(); });
}

// ---------- timeline ----------
function timeline() {
  const d = dur(), pct = t => `${100 * t / d}%`;
  $('tlShot').innerHTML = C.shots.map(([a, b, s]) => `<i style="left:${pct(a)};width:${pct(b - a)};background:${s === 'wide' ? 'rgba(120,200,140,.55)' : '#a7b8ad'}" data-tip="${fmt(a)} to ${fmt(b)}: ${s === 'wide' ? 'wide shot, tracked' : 'close-up, not tracked'}"></i>`).join('');
  let h = '', s0 = 0;
  for (let i = 1; i <= C.n; i++) if (i === C.n || C.poss[i] !== C.poss[s0]) { if (C.poss[s0] >= 0) h += `<i style="left:${pct(s0 / C.fps)};width:${pct((i - s0) / C.fps)};background:${rgb(C.kits[C.poss[s0]])}" data-tip="${esc(NAMES()[C.poss[s0]])} in possession, ${fmt(s0 / C.fps)} to ${fmt(i / C.fps)}"></i>`; s0 = i; }
  $('tlPoss').innerHTML = h;
  $('tlPass').innerHTML = C.passes.map(p => `<i style="left:${pct(p.t)};background:${p.complete ? 'var(--gold)' : 'var(--red)'}" data-tip="${fmt(p.t)}: #${p.from % 1000} to #${p.to % 1000}, ${p.complete ? 'reached a teammate' : 'intercepted'}"></i>`).join('');
}
const tl = $('tl'); let tdrag = false;
const tlAt = e => { const s = $('tlShot').getBoundingClientRect(); setT((e.clientX - s.left) / s.width * dur()); };
tl.addEventListener('pointerdown', e => { tdrag = true; pause(); tlAt(e); });
addEventListener('pointermove', e => { if (tdrag) tlAt(e); });
addEventListener('pointerup', () => tdrag = false);

// ---------- pipeline steps ----------
function steps() {
  const s = C.stats, bars = rows => `<div class="bars">${rows.map(([l, v, mx, c, txt]) => `<div class="r"><span>${l}</span><span class="t"><i style="width:${100 * v / mx}%;background:${c}"></i></span><span class="v">${txt ?? v}</span></div>`).join('')}</div>`;
  const ballFull = s.ball_full ?? 0, ballTiled = s.ball_tiled ?? 0, wide = s.wide;
  const K = C.kits.map(rgb);
  $('steps').innerHTML = [
    ['Find the people', `${s.per_frame}`, 'per frame', 'YOLO detects players, goalkeepers and referees in every frame at 1280 pixels. Referees are kept but left out of team stats.', ''],
    ['Keep each id', `${s.ids_raw} → ${s.ids_final}`, 'ids', `ByteTrack follows each person frame to frame. Ids break in crowds and after every cut, so a lost id is joined to a new one that appears within three seconds, close enough to have run there. ${s.stitched} join${s.stitched === 1 ? '' : 's'} in this clip; short false tracks are dropped.`, ''],
    ['Find a tiny ball', `${Math.round(100 * (ballFull + ballTiled) / wide)}%`, 'of tracked frames', 'In a wide shot the ball is a few pixels across. When the full-frame model misses it, a ball-only model reruns on overlapping 640-pixel tiles, and impossible jumps are thrown out.',
      bars([['Full frame', ballFull, wide, 'var(--ink)', ballFull], ['Tiles', ballTiled, wide, 'var(--gold)', `+${ballTiled}`], ['Not found', wide - ballFull - ballTiled, wide, 'rgba(242,240,232,.25)', wide - ballFull - ballTiled]])],
    ['Tell the teams apart', '2', 'kits', 'Each player crop is turned into an image embedding, and the embeddings cluster into two groups by kit. Goalkeepers join the team whose players stand nearest them. The swatches are the shirt colours read back from the footage.',
      `<div style="display:flex;gap:10px;margin-top:10px">${K.map((k, i) => `<span style="display:inline-flex;align-items:center;gap:8px;font-size:14px"><span class="sw" style="width:28px;height:28px;background:${k}"></span>${esc(NAMES()[i])}</span>`).join('')}</div>`],
    ['Survive camera cuts', `${s.cuts}`, `cut${s.cuts === 1 ? '' : 's'}`, `Every frame is checked for a sharp colour change (a cut) and for being a wide shot: mostly grass, enough pitch markings, small players. Close-ups and replays are skipped and tracking restarts afterwards. ${s.frames - wide} of ${s.frames} frames were skipped here${s.closeup_test ? ', all from the staged close-up' : ''}.`, ''],
    ['Pixels to metres', '105 × 68', 'm', 'A keypoint model finds up to 32 pitch markings, and a homography maps each player\'s feet from the TV picture onto a standard pitch. Positions are then smoothed to calm the jitter.', ''],
  ].map(([h, n, u, p, extra], i) => `<div class="step"><div class="n">${n} <small>${u}</small></div><h3>${i + 1}. ${h}</h3><p>${p}</p>${extra}</div>`).join('');
}

// ---------- interaction ----------
cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - OX) / S, y = (e.clientY - r.top - OY) / S;
  const st = stateAt(T); let best = null, bd = 9; for (const p of st.ppl) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = p[3]; } }
  sel = best === sel ? null : best; draw(); });
const tog = (id, k) => $(id).addEventListener('click', () => { ov[k] = !ov[k]; $(id).setAttribute('aria-pressed', ov[k]); draw(); });
tog('oSpace', 'space'); tog('oHeat', 'heat'); tog('oTrail', 'trail'); tog('oIds', 'ids');
function setT(t) { T = Math.max(0, Math.min(dur(), t)); $('t').value = T; if (!playing) syncVid(); draw(); }
const pause = () => { playing = false; $('play').textContent = 'Play'; if (C && C.video) document.getElementById('vid').pause(); };
$('play').addEventListener('click', () => { if (playing) return pause(); if (T >= dur() - .05) T = 0; playing = true; last = performance.now(); $('play').textContent = 'Pause';
  if (hasVid()) { vid.playbackRate = speed; vid.currentTime = T; vid.play().catch(() => {}); } requestAnimationFrame(loop); });
const vid = $('vid');
const hasVid = () => C && C.video && vid.dataset.src === C.video;
function syncVid() { if (!hasVid()) return; if (Math.abs(vid.currentTime - T) > .12) vid.currentTime = T; }
function loop(now) { if (!playing) return; if (hasVid() && !vid.paused) { T = vid.currentTime; } else { T += (now - last) / 1000 * speed; } last = now; if (T >= dur()) { T = dur(); pause(); } $('t').value = T; draw(); requestAnimationFrame(loop); }
$('t').addEventListener('input', e => { pause(); setT(+e.target.value); });
$('back').addEventListener('click', () => { pause(); setT(T - 1); });
$('fwd').addEventListener('click', () => { pause(); setT(T + 1); });
document.querySelectorAll('.spd button').forEach(b => b.addEventListener('click', () => { speed = +b.dataset.s; vid.playbackRate = speed; document.querySelectorAll('.spd button').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
cv.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); $('play').click(); } if (e.key === 'ArrowRight') setT(T + (e.shiftKey ? 1 : 1 / C.fps)); if (e.key === 'ArrowLeft') setT(T - (e.shiftKey ? 1 : 1 / C.fps)); });
const tip = $('tip');
document.addEventListener('pointermove', e => { const el = e.target.closest('[data-tip]'); if (el) { tip.textContent = el.dataset.tip; tip.classList.add('on'); tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14) + 'px'; tip.style.top = (e.clientY - 44) + 'px'; } else tip.classList.remove('on'); });

function load(i) { C = CLIPS[i]; sel = null;
  $('vidbox').style.display = C.video ? 'block' : 'none'; if (C.video && vid.dataset.src !== C.video) { vid.dataset.src = C.video; vid.src = C.video; } heatCache.key = ''; $('t').max = dur(); timeline(); steps(); setT(Math.min(T, dur())); }
new ResizeObserver(size).observe(cv);
load(0); size();
}
