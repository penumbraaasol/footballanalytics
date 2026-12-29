{
const D = JSON.parse(document.getElementById('data').textContent);
const MO = JSON.parse(document.getElementById('models').textContent);
// keep the last two words of a text block together, so no line ends with a single word
window.noWidow = root => (root || document).querySelectorAll('p, h2, h3, .facts span, .lede, figcaption, .reclist div').forEach(el => {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let last = null, n; while (n = w.nextNode()) if (n.data.trim()) last = n;
  if (!last) return; const t = last.data.replace(/\s+$/, ''), i = t.lastIndexOf(' ');
  if (i > 0 && t.length - i < 16) last.data = t.slice(0, i) + '\u00a0' + t.slice(i + 1) + last.data.slice(t.length); });
const MD = JSON.parse(document.getElementById('media').textContent);
document.querySelectorAll('img[data-crest]').forEach(i => i.src = MD.crest[i.dataset.crest]);

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
{ // scorers under each crest, Google style: one line per scorer with all his minutes
  const BALL = '<svg viewBox="-10 -10 20 20" aria-hidden="true"><defs><clipPath id="bc"><circle r="9.2"/></clipPath></defs><circle r="9.2" fill="#fff"/><g clip-path="url(#bc)" fill="#1b1b1b"><path d="M0-3.6 3.4-1.1 2.1 2.9H-2.1L-3.4-1.1Z"/><path d="M0-9.8 2.6-8 1.7-5.6H-1.7L-2.6-8Z" transform="rotate(0)"/><path d="M0-9.8 2.6-8 1.7-5.6H-1.7L-2.6-8Z" transform="rotate(72)"/><path d="M0-9.8 2.6-8 1.7-5.6H-1.7L-2.6-8Z" transform="rotate(144)"/><path d="M0-9.8 2.6-8 1.7-5.6H-1.7L-2.6-8Z" transform="rotate(216)"/><path d="M0-9.8 2.6-8 1.7-5.6H-1.7L-2.6-8Z" transform="rotate(288)"/></g><g stroke="#1b1b1b" stroke-width=".7" fill="none"><path d="M0-3.6V-5.6M3.4-1.1 5.3-1.8M2.1 2.9 3.3 4.5M-2.1 2.9-3.3 4.5M-3.4-1.1-5.3-1.8"/></g><circle r="9.2" fill="none" stroke="#1b1b1b" stroke-width=".8"/></svg>';
  document.querySelectorAll('#board ul').forEach(ul => { const by = new Map();
    D.goals.filter(g => g.team === ul.dataset.team).forEach(g => by.set(g.scorer, [...(by.get(g.scorer) || []), g.minute + "'"]));
    ul.innerHTML = [...by].map(([n, m]) => `<li>${BALL}<span>${esc(n)} <em>${m.join(', ')}</em></span></li>`).join(''); });
}
const col = t => t === 'rma' ? 'var(--rma)' : 'var(--ars)';
const txt = t => t === 'rma' ? 'var(--bg)' : '#fff';
const edge = t => t === 'ars' ? '#fff' : 'var(--bg)';
const NAME = {ars: 'Arsenal', rma: 'Madrid'}, other = t => t === 'ars' ? 'rma' : 'ars';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const H1 = D.match.h1, END = D.match.end;
const fmtMin = t => { if (t <= 45) return `${Math.max(0, Math.ceil(t))}'`; if (t <= H1) return `45+${Math.ceil(t - 45)}'`;
  const m = t - H1 + 45; return m <= 90 ? `${Math.ceil(m)}'` : `90+${Math.ceil(m - 90)}'`; };
const toT = m => m <= 45 ? m : H1 + m - 45;
const M = x => x / 1.2 * 1.05;             // pitch units to metres along the length
const third = x => x < 40 ? 0 : x < 80 ? 1 : 2, lane = y => y < 80 / 3 ? 0 : y < 160 / 3 ? 1 : 2;
const LANE = ['left', 'centre', 'right'], THIRD = ['own third', 'middle third', 'final third'];
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

const half = x => `<rect x="${x}" y="18" width="18" height="44"/><rect x="${x ? 114 : 0}" y="30" width="6" height="20"/><circle cx="${x ? 108 : 12}" cy="40" r=".4" style="fill:var(--pl)"/>
 <path d="${x ? 'M102 32.6 A10 10 0 0 0 102 47.4' : 'M18 32.6 A10 10 0 0 1 18 47.4'}"/><rect x="${x ? 120 : -2}" y="36" width="2" height="8"/>`;
const lines = `<g class="pl"><rect x="0" y="0" width="120" height="80"/><line x1="60" y1="0" x2="60" y2="80"/><circle cx="60" cy="40" r="10"/><circle cx="60" cy="40" r=".4" style="fill:var(--pl)"/>${half(0)}${half(102)}</g>`;
const defs = `<defs>${['ink','gold','ars','rma'].map(c => `<marker id="ar-${c}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--${c})"/></marker>`).join('')}</defs>`;
const flip = (t, x, y) => t === 'ars' ? [120 - x, 80 - y] : [x, y];
const setPressed = (ids, on) => ids.forEach(id => $(id).setAttribute('aria-pressed', id === on));
// One arrow style for every pitch: optional gentle bend, ends trimmed clear of dots, the shaft stops
// inside the head so nothing pokes through, and the head is a single tapered shape.
function arrow(x1, y1, x2, y2, o = {}) {
  const {bend = 0, s0 = 0, s1 = 0, w = .5, color = 'var(--ink)', op = 1, dash = '', head = true, draw = false, tip = '', cls = ''} = o;
  let dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
  if (L < .5) return '';
  const k = Math.min(1, Math.max(0, (L - 1.5) / Math.max(.01, s0 + s1)));   // short arrows trim less
  const ux = dx / L, uy = dy / L, ax = x1 + ux * s0 * k, ay = y1 + uy * s0 * k, bx = x2 - ux * s1 * k, by = y2 - uy * s1 * k;
  const l2 = Math.hypot(bx - ax, by - ay), cx = (ax + bx) / 2 - uy * bend * l2, cy = (ay + by) / 2 + ux * bend * l2;
  let tx = bx - (bend ? cx : ax), ty = by - (bend ? cy : ay); const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
  const h = Math.min(l2 * .45, 1.5 + w * 1.5), hw = h * .52, ex = bx - tx * h * .7, ey = by - ty * h * .7;
  const d = bend ? `M${ax.toFixed(2)} ${ay.toFixed(2)} Q${cx.toFixed(2)} ${cy.toFixed(2)} ${(head ? ex : bx).toFixed(2)} ${(head ? ey : by).toFixed(2)}`
                 : `M${ax.toFixed(2)} ${ay.toFixed(2)} L${(head ? ex : bx).toFixed(2)} ${(head ? ey : by).toFixed(2)}`;
  const anim = draw && !calm && !dash;
  let g = `<g class="arw ${cls}" opacity="${op}"${tip ? ` data-tip="${tip}"` : ''}>`;
  if (tip) g += `<path d="${d}" fill="none" stroke="transparent" stroke-width="${Math.max(2.4, w * 3)}"/>`;
  g += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" ${dash ? `stroke-dasharray="${dash}"` : ''} ${anim ? 'pathLength="1" class="draw"' : ''}/>`;
  if (head) g += `<path class="${anim ? 'headin' : ''}" d="M${bx.toFixed(2)} ${by.toFixed(2)} L${(bx - tx * h - ty * hw).toFixed(2)} ${(by - ty * h + tx * hw).toFixed(2)} Q${(bx - tx * h * .72).toFixed(2)} ${(by - ty * h * .72).toFixed(2)} ${(bx - tx * h + ty * hw).toFixed(2)} ${(by - ty * h - tx * hw).toFixed(2)} Z" fill="${color}"/>`;
  return g + '</g>';
}

// ---------- tooltip ----------
const tip = $('tip');
const showTip = (el, x, y) => { tip.textContent = el.dataset.tip; tip.classList.add('on'); const w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 14)) + 'px'; tip.style.top = Math.max(8, y - 44) + 'px'; };
document.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const el = e.target.closest('[data-tip]'); if (el && el.dataset.tip) showTip(el, e.clientX, e.clientY); else tip.classList.remove('on'); });
document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; const el = e.target.closest('[data-tip]'); if (el && el.dataset.tip) showTip(el, e.clientX, e.clientY); else tip.classList.remove('on'); });
addEventListener('scroll', () => tip.classList.remove('on'), {passive: true});

// ---------- the wardrobe ----------
const KIT = {ars: {body: '#e20520', sleeve: '#ffffff', num: '#ffffff'}, rma: {body: '#195c5d', sleeve: '#195c5d', num: '#f2f0e8', trim: '#e9f1ee'}, gk: {body: '#2b3138', sleeve: '#2b3138', num: '#f2f0e8'}};
const SPOT = {G: [50, 106], RB: [86, 84], 'CD-R': [62, 90], 'CD-L': [38, 90], LB: [14, 84], RM: [64, 68], LM: [36, 68], 'AM-R': [84, 46], AM: [50, 48], 'AM-L': [16, 46], F: [50, 24]};
const shirtSvg = (k, n, s = 1) => `<g transform="scale(${s})"><path class="outline" d="M-5 -8 L-2 -9.2 Q0 -7.4 2 -9.2 L5 -8 L9.4 -4.6 L7.2 -.6 L5 -2 L5 8.6 L-5 8.6 L-5 -2 L-7.2 -.6 L-9.4 -4.6 Z" fill="${k.body}" stroke="rgba(0,0,0,.35)" stroke-width=".4"/>
  <path d="M-5 -8 L-9.4 -4.6 L-7.2 -.6 L-5 -2 Z M5 -8 L9.4 -4.6 L7.2 -.6 L5 -2 Z" fill="${k.sleeve}"/>${k.trim ? `<path d="M-2 -9.2 Q0 -7.4 2 -9.2" fill="none" stroke="${k.trim}" stroke-width=".7"/><path d="M-9.4 -4.6 L-7.2 -.6 M9.4 -4.6 L7.2 -.6" stroke="${k.trim}" stroke-width=".7"/>` : ''}
  <text y="3.6" text-anchor="middle" font-size="7.2" font-weight="700" font-family="Barlow Condensed,sans-serif" fill="${k.num}">${n}</text></g>`;
const kitOf = p => p.pos === 'G' ? KIT.gk : KIT[p.team];
const minsOf = p => { const on = p.starter ? 0 : p.onLab ? parseInt(p.onLab) : null; if (on == null) return 0; const off = p.offLab ? parseInt(p.offLab) : 90; return Math.max(1, off - on); };
let wTeam = 'ars', wMode = 'form', wSel = null;
const statMax = (() => { const keys = ['touches', 'comp', 'prog', 'xt', 'xg', 'regains', 'lost', 'def']; const o = {}; keys.forEach(k => o[k] = Math.max(...D.players.map(p => p[k] || 0)) || 1); return o; })();
function card(p) {
  const min = minsOf(p), life = p.starter ? (p.offLab ? `Started, replaced by ${esc(p.by)} at ${esc(p.offLab)}` : 'Started and played the whole match')
    : p.onLab ? `On for ${esc(p.for)} at ${esc(p.onLab)}${p.offLab ? `, off at ${esc(p.offLab)}` : ''}` : 'Unused substitute';
  const ph = MD.photo[p.full], ring = p.team === 'ars' ? 'var(--ars)' : '#3f9a9b';
  const face = `<div class="ph" style="border-color:${ring}">${ph ? `<img src="${ph}" alt="${esc(p.full)}">` : `<svg viewBox="-12 -12 24 24">${shirtSvg(kitOf(p), p.num, 1)}</svg>`}</div>`;
  if (!p.starter && !p.onLab) return `<div class="who">${face}<div><h3>${esc(p.full)}</h3><div class="pos">#${p.num}, ${p.team === 'rma' ? 'Real Madrid' : 'Arsenal'}</div></div></div><p class="mute" style="font-size:15px">${life}.</p>`;
  const row = (l, v, k, show) => `<div class="st"><span>${l}</span><span>${show ?? v}</span><i><em style="width:${100 * (v || 0) / statMax[k]}%;background:${p.team === 'ars' ? 'var(--ars)' : 'var(--gold)'}"></em></i></div>`;
  return `<div class="who">${face}<div><h3>${esc(p.full)}</h3><div class="pos">#${p.num}, ${esc(p.posName === 'Substitute' ? 'substitute' : p.posName.toLowerCase())}. ${life}${min && !/^Started and played/.test(life) ? ` (${min} minutes)` : min ? `, ${min} minutes` : ''}.</div></div></div>`
    + row('Touches', p.touches, 'touches') + row('Passes completed', p.comp, 'comp', `${p.comp} of ${p.passes}`) + row('Passes into a more advanced area', p.prog, 'prog')
    + row('Expected Threat added', p.xt, 'xt', p.xt.toFixed(2)) + row('Shots and xG', p.xg, 'xg', `${p.shots} shot${p.shots === 1 ? '' : 's'}, ${p.xg.toFixed(2)} xG`)
    + row('Ball won back', p.regains, 'regains') + row('Times he lost the ball', p.lost, 'lost') + row('Tackles, interceptions, fouls', p.def, 'def')
    + (p.goals || p.assists ? `<p style="margin:10px 0 0;color:var(--gold);font-weight:600">${p.goals ? `${p.goals} goal${p.goals > 1 ? 's' : ''}` : ''}${p.goals && p.assists ? ' and ' : ''}${p.assists ? `${p.assists} assist` : ''}</p>` : '');
}
const boardXY = p => wMode === 'avg' && p.ax != null ? [p.ay / 80 * 100, 118 - p.ax / 120 * 112] : SPOT[p.pos] || [50, 60];
function wardrobe(fresh) {
  const team = D.players.filter(p => p.team === wTeam), xi = team.filter(p => p.starter), bench = team.filter(p => !p.starter);
  if (!wSel || wSel.team !== wTeam) wSel = xi.find(p => p.goals) || xi[0];
  $('wsub').textContent = `${D.forms[wTeam]}, ${D.match.coaches[wTeam]}. ${wTeam === 'rma' ? 'Madrid wore their away kit.' : 'Arsenal in their home kit.'}`;
  const svg = $('wboard');
  if (fresh || !svg.dataset.team || svg.dataset.team !== wTeam) {
    svg.dataset.team = wTeam;
    svg.innerHTML = `<g class="pl"><rect x="2" y="2" width="96" height="116"/><line x1="2" y1="60" x2="98" y2="60"/><circle cx="50" cy="60" r="9"/><rect x="26" y="102" width="48" height="16"/><rect x="38" y="112" width="24" height="6"/><rect x="26" y="2" width="48" height="16"/><rect x="38" y="2" width="24" height="6"/></g>
      <text x="4" y="7" font-size="3" fill="var(--mute)">attacking upwards</text>`
      + xi.map((p, i) => { const [x, y] = boardXY(p); return `<g class="spot" data-name="${esc(p.name)}" style="transform:translate(${x}px,${y}px)"><g class="shirt in" data-name="${esc(p.name)}" tabindex="0" role="button" aria-label="${esc(p.full)}, number ${p.num}" style="animation-delay:${calm ? 0 : i * 45}ms"><ellipse class="halo" cx="0" cy="9.4" rx="7.5" ry="1.9" fill="var(--gold)" opacity="0"/><circle class="ping" r="8" fill="none" stroke="var(--gold)" stroke-width=".6"/><g class="lift">${shirtSvg(kitOf(p), p.num, .78)}</g><text y="10.6" text-anchor="middle" font-size="3.3" font-weight="600" fill="var(--ink)" stroke="#123426" stroke-width=".9" paint-order="stroke">${esc(p.name)}</text></g></g>`; }).join('');
    svg.querySelectorAll('.shirt').forEach(g => { const pick = () => { wSel = D.players.find(p => p.team === wTeam && p.name === g.dataset.name); wardrobe(); g.classList.remove('hit'); void g.getBBox(); g.classList.add('hit'); };
      g.addEventListener('click', pick); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }); });
    $('wbench').innerHTML = bench.sort((a, b) => (b.onLab ? 1 : 0) - (a.onLab ? 1 : 0) || (a.on ?? 99) - (b.on ?? 99)).map(p => `<button class="hg ${p.onLab ? 'used' : 'unused'}" role="listitem" data-name="${esc(p.name)}" aria-label="${esc(p.full)}, ${p.onLab ? 'came on at ' + p.onLab : 'unused substitute'}">
      <svg viewBox="-11 -13 22 24" style="width:40px;margin:0 auto"><path d="M0 -13 L0 -10 M-3 -9.6 Q0 -12.4 3 -9.6" stroke="#cfd8d2" stroke-width=".8" fill="none"/>${shirtSvg(kitOf(p), p.num, .82)}</svg>${esc(p.name)}${p.onLab ? `<br><span style="color:var(--gold)">${esc(p.onLab)}</span>` : ''}</button>`).join('');
    $('wbench').querySelectorAll('.hg').forEach(b => b.addEventListener('click', () => { wSel = D.players.find(p => p.team === wTeam && p.name === b.dataset.name); wardrobe(); }));
  }
  svg.querySelectorAll('.spot').forEach(g => { const p = xi.find(q => q.name === g.dataset.name), [x, y] = boardXY(p);
    g.style.transform = `translate(${x}px,${y}px)`; g.querySelector('.shirt').classList.toggle('sel', wSel && wSel.name === p.name); });
  $('wbench').querySelectorAll('.hg').forEach(b => b.classList.toggle('sel', wSel && wSel.name === b.dataset.name));
  $('wcard').innerHTML = card(wSel);
}
$('wArs').addEventListener('click', () => { wTeam = 'ars'; setPressed(['wArs', 'wRma'], 'wArs'); wardrobe(true); });
$('wRma').addEventListener('click', () => { wTeam = 'rma'; setPressed(['wArs', 'wRma'], 'wRma'); wardrobe(true); });
$('wForm').addEventListener('click', () => { wMode = 'form'; setPressed(['wForm', 'wAvg'], 'wForm'); wardrobe(); });
$('wAvg').addEventListener('click', () => { wMode = 'avg'; setPressed(['wForm', 'wAvg'], 'wAvg'); wardrobe(); });
wardrobe(true);

// ---------- goal stepper with a moving ball ----------
const WHY = [   // what happened, why, how it affected the game, takeaway for Madrid
  ['Rice lost control just inside Madrid\'s half and Camavinga was on it at once. Mbappé carried it 17 metres, Madrid kept the ball on the left for about 20 seconds, and Diomande pulled it back from the byline for Mbappé to score from the left of the box.',
   'Arsenal\'s shape was set for attacking when Rice lost it, but Madrid did not rush. They kept the ball until Diomande reached the byline, and defenders running back towards their own goal find a pull-back the hardest pass to deal with.',
   'Madrid led after 86 seconds, which let them sit deep and wait for counters for the rest of the half.',
   'Repeat: patience after the regain. Madrid kept the ball for 20 seconds until Diomande reached the byline, and a pull-back to a runner is the hardest ball for a retreating defence.'],
  ['Diomande cut out Gabriel\'s pass and Madrid kept the ball for 66 seconds, most of it in their own half. Valverde\'s long ball from right-back went over Arsenal\'s press, and Camavinga carried it 26 metres from midfield into the box before squaring for Diomande.',
   'Madrid\'s patient passing drew Arsenal\'s press forward as a group. When the long ball beat it, nobody was left in midfield to stop the runner from deep.',
   '2–0 after four minutes. Arsenal now had to chase, which pushed their full-backs higher and set up the losses that followed.',
   'Repeat: Valverde\'s long ball over a press that had committed forward, and Camavinga running from deep into the space it left, unchallenged for 26 metres.'],
  ['Güler\'s cross was cleared and Arsenal kept the ball for 45 seconds. It went to the right, across to the left and back to the right before Lewis-Skelly found Ødegaard arriving in the middle of the box.',
   'The switches dragged Madrid\'s block from side to side, and Ødegaard arrived late into the space that opened. Against a deep block the midfielder arriving behind the ball is the hardest player to pick up.',
   'Back in it at 1–2, and the clearest sign of the route that worked: switch, then a late runner. Arsenal used it rarely afterwards.',
   'Fix: the late run. Ødegaard arrived unmarked after two switches of play; the holding midfielder has to track the runner from deep rather than follow the ball.'],
  ['Hincapié, Arsenal\'s left-back, had gone to Madrid\'s byline and lost the ball trying to beat Valverde. Valverde won it 8 metres from his own goal line and hit it 60 metres into the space Hincapié had left. Mbappé carried it 30 metres, beat the one challenge at the edge of the box and scored, 13 seconds after the tackle.',
   'Arsenal had nobody covering the space behind their advanced left-back. With Madrid sitting deep, one long pass was enough to put Mbappé against a single defender.',
   '3–1 after 19 minutes. Arsenal needed three goals in 70 minutes, and Madrid could defend as deep as they liked.',
   'Repeat: the 60-metre ball into the space behind the advanced full-back the moment the ball is won. Arsenal had nobody covering it, and Mbappé needed 13 seconds.'],
  ['Rice\'s corner from the right went into the six-yard box and Gyökeres attacked it at the near side. Four seconds and one touch.',
   'A delivery into the six-yard box leaves the goalkeeper a split-second decision, and Gyökeres got across his marker first.',
   '2–3 with half-time in sight, and Arsenal on top.',
   'Fix: the near post at corners. Gyökeres beat his marker to a ball into the six-yard box; a zonal player on the near post and an earlier claim from the goalkeeper take it away. Madrid conceded nine corners.'],
  ['From Güler\'s corner Madrid had three shots in six seconds. Tchouaméni\'s header missed the target but stayed in play, Mbappé kept it alive, Huijsen\'s shot was blocked and his next touch set up Bellingham\'s volley.',
   'Arsenal had three chances to get the ball out of the box and took none of them.',
   'It restored Madrid\'s two-goal lead seconds before half-time and took the momentum out of Arsenal\'s comeback. It was the last goal of the match.',
   'Repeat: numbers in the box after the first contact. Madrid had three shots in six seconds because they kept attacking the loose ball while Arsenal failed to clear.'],
];
const PV = {Corner: 'takes the corner', 'Free Kick': 'takes the free kick', 'Throw In': 'takes the throw', 'Goal Kick': 'takes the goal kick'};
let lastStep = null;
const verb = s => s.type === 'Pass' ? (s.rec ? `${s.set ? (s.set === 'Corner' ? 'corner to' : s.set === 'Throw In' ? 'throws to' : s.set.toLowerCase() + ' to') : (s.height === 'High Pass' ? 'crosses to' : 'passes to')} ${esc(s.rec)}${s.assist ? ' (assist)' : ''}` : (s.set ? PV[s.set] : s.height === 'High Pass' ? 'crosses, and it breaks loose' : 'plays it on, and it breaks loose'))
  : s.type === 'Carry' ? `carries it ${s.m} m`
  : s.type === 'Shot' ? (s === lastStep ? `scores (${s.xg} xG)` : `shoots (${s.xg} xG), no goal`) : s.type === 'Interception' ? 'intercepts' : s.type === 'Tackle' ? 'wins a tackle' : s.type === 'Take On' ? 'takes on his man'
  : s.type === 'Ball touch' ? 'gets a touch' : s.type === 'Clear' ? 'clears' : esc(s.type.toLowerCase());
let gi = 3, si = D.goals[3].steps.length - 1, timer = null, ballAnim = 0;
const maxXt = Math.max(...D.goals.flatMap(g => g.steps.map(s => s.xt)));
const spot = (g, s) => s.to ? flip(g.team, ...s.to) : flip(g.team, ...s.from);
function drawGoal(prevSi) {
  const g = D.goals[gi], team = g.team, st = g.steps;
  lastStep = st[st.length - 1];
  const P = s => flip(team, ...s.from), Q = s => s.to ? flip(team, ...s.to) : null;
  // the scoring side always attacks right in the stepper
  const F = (x, y) => team === 'ars' ? [120 - x, 80 - y] : [x, y];
  const Pf = s => F(...P(s)), Qf = s => F(...Q(s));
  let svg = defs + lines;
  st.forEach((s, i) => {
    if (i > si || !s.to) return;
    const [x1, y1] = Pf(s), [x2, y2] = Qf(s), cur = i === si, shot = s.type === 'Shot', carry = s.type === 'Carry';
    svg += arrow(x1, y1, x2, y2, {s0: 3, s1: shot ? .4 : 3, w: cur ? .62 : .42, color: shot ? 'var(--gold)' : 'var(--ink)', op: cur ? 1 : .5, dash: carry ? '1.3 1' : '', bend: carry || shot ? 0 : .07, draw: cur});
  });
  st.forEach((s, i) => {
    if (i > si || s.type === 'Carry') return;
    const [x, y] = Pf(s);
    svg += `<g opacity="${i === si ? 1 : .8}" data-tip="${esc(s.t)} ${esc(s.player)} ${verb(s).replace(/<[^>]+>/g, '')}"><circle class="${i === si ? 'pop' : ''}" cx="${x}" cy="${y}" r="2.6" fill="${col(team)}" stroke="${edge(team)}" stroke-width=".4"/><text x="${x}" y="${y + 1.05}" text-anchor="middle" font-size="2.9" font-weight="700" fill="${txt(team)}">${s.num ?? ''}</text>
      ${i === si ? `<text x="${x}" y="${y - 3.8}" text-anchor="middle" font-size="3" font-weight="600" fill="var(--ink)" stroke="#123426" stroke-width=".8" paint-order="stroke">${esc(s.player)}</text>` : ''}</g>`;
  });
  svg += `<circle id="ball" r="1.15" fill="#fff" stroke="#000" stroke-width=".3"/>`;
  $('gpitch').innerHTML = svg;
  const sp = s => F(...spot(g, s));
  const end = sp(st[si]), start = prevSi != null && prevSi >= 0 && prevSi < st.length ? sp(st[prevSi]) : end;
  cancelAnimationFrame(ballAnim);
  const b = $('ball'), t0 = performance.now(), dur = calm ? 0 : 650;
  const move = now => { const k = dur ? Math.min(1, (now - t0) / dur) : 1, e = 1 - (1 - k) ** 3;
    b.setAttribute('cx', start[0] + (end[0] - start[0]) * e); b.setAttribute('cy', start[1] + (end[1] - start[1]) * e); if (k < 1) ballAnim = requestAnimationFrame(move); };
  move(t0);
  $('gtitle').textContent = `${g.minute}' ${g.scorer} for ${g.team === 'rma' ? 'Madrid' : 'Arsenal'}, ${g.secs} second${g.secs === 1 ? '' : 's'} from the start of the move`;
  $('gwhat').textContent = WHY[gi][0]; setTimeout(() => noWidow($('gfive')), 0); $('gwhy').textContent = WHY[gi][1]; $('geff').textContent = WHY[gi][2]; $('gstop').textContent = WHY[gi][3];
  { const g = D.goals[gi], st = g.steps, xtS = st.reduce((a, q) => a + (q.xt > 0 ? q.xt : 0), 0), np = st.filter(q => q.type === 'Pass' || q.type === 'Cross').length, nc = st.filter(q => q.type === 'Carry').length;
    const si = D.shots.findIndex(q => q.team === g.team && q.out === 'Goal' && Math.abs(q.min - g.tmin) < .02), mo = typeof MO !== 'undefined' ? MO.xg.shots.find(q => q.i === si) : null;
    $('gev').innerHTML = [[`${g.secs} s`, `from the start of the move to the goal`], [`${st.length}`, `actions: ${np} pass${np === 1 ? '' : 'es'} and ${nc} carr${nc === 1 ? 'y' : 'ies'}`],
      [xtS.toFixed(2), 'Expected Threat added along the way'], [`${g.xg.toFixed(2)}${mo ? ` v ${mo.ours.toFixed(2)}` : ''}`, `xG, Opta's model${mo ? ' against ours' : ''}, ${g.pattern === 'Regular Play' ? 'open play' : g.pattern.toLowerCase()}`]]
      .map(([f, c]) => `<div><b>${esc(f)}</b><span>${esc(c)}</span></div>`).join(''); }
  $('gsteps').innerHTML = st.map((s, i) => `<li data-i="${i}" class="${i < si ? 'on' : i === si ? 'now' : ''}"><span class="t">${esc(s.t)}</span><span>${esc(s.player)} ${verb(s)}${s.xt > 0.005 && i <= si ? `<div class="bar" style="width:${Math.max(4, 100 * s.xt / maxXt)}%"></div>` : ''}</span><span class="v">${s.xt > 0.005 && i <= si ? '+' + s.xt.toFixed(2) : ''}</span></li>`).join('');
  const now = $('gsteps').querySelector('.now'); if (now) { const w = now.closest('.steps-wrap'); w.scrollTop = Math.max(0, now.offsetTop - w.clientHeight + now.offsetHeight + 8); }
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
  timer = setInterval(() => { if (si >= D.goals[gi].steps.length - 1) return stopMove(); step(1); }, 900);
});
$('gsteps').addEventListener('click', e => { const li = e.target.closest('li'); if (li) { stopMove(); const was = si; si = +li.dataset.i; drawGoal(was); } });
drawGoal();

// ---------- clock state ----------
let T = END, clockTimer = null, mode = 'all', raceGeo = null, terrGeo = null, raf = 0;
const S = D.stats;
const OUTW = {Goal: 'goal', Saved: 'saved', 'Off T': 'off target', Blocked: 'blocked', Post: 'hit the post'};
const shotsTo = (t, tm) => D.shots.filter(s => s.min <= t && (!tm || s.team === tm));
const goalsTo = (t, tm) => shotsTo(t, tm).filter(s => s.out === 'Goal').length;
function renderState() {
  $('cmin').textContent = T >= H1 - .05 && T <= H1 + .05 ? 'HT' : fmtMin(T);
  const ht = T >= H1 - .05 && T < H1 + .3 ? ' Half-time.' : T > H1 ? ' Second half.' : '';
  $('cstate').innerHTML = `<b><img src="${MD.crest.ars}" alt="">Arsenal ${goalsTo(T, 'ars')}–${goalsTo(T, 'rma')} Real Madrid<img src="${MD.crest.rma}" alt=""></b>${ht}`;
}
function figs() {
  const pc = tm => D.passes.filter(p => p[0] <= T && p[1] === tm).length;
  const ft = tm => D.passes.filter(p => p[0] <= T && p[1] === tm && p[6] > 80).length;
  const xg = tm => shotsTo(T, tm).reduce((a, s) => a + s.xg, 0).toFixed(2);
  const sh = tm => shotsTo(T, tm).length;
  const a = ft('ars'), b = ft('rma'), share = tm => a + b ? Math.round(100 * (tm === 'ars' ? a : b) / (a + b)) + '%' : '0%';
  const f = (x, y, l) => `<div class="fig"><b>${x} <span>v</span> ${y}</b><div>${l}</div></div>`;
  $('figs').innerHTML = f(pc('ars'), pc('rma'), 'Completed open-play passes') + f(share('ars'), share('rma'), 'Share of completed passes into the final third') + f(sh('ars'), sh('rma'), 'Shots') + f(xg('ars'), xg('rma'), 'Expected goals')
    + f(S.ars.ppda, S.rma.ppda, 'Passes allowed per defensive action') + f(S.ars.long, S.rma.long, 'Passes of 30 metres or more') + f(`${S.ars.crosses_ok}/${S.ars.crosses}`, `${S.rma.crosses_ok}/${S.rma.crosses}`, 'Crosses that reached a teammate') + f(S.ars.box_entries, S.rma.box_entries, 'Completed passes into the box');
}

// ---------- momentum: xG race and territory ----------
const axisMins = (X, H, m) => [0, 15, 30, 45, 60, 75, 90].map(mm => `<text x="${X(mm <= 45 ? mm : toT(mm))}" y="${H - 8}" text-anchor="middle" font-size="13" fill="var(--mute)">${mm}'</text>`).join('');
function race() {
  const svg = $('race'), W = svg.clientWidth || 800, H = Math.max(240, Math.min(340, W * .4)), m = {l: 36, r: 112, t: 16, b: 30};
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
  const X = t => m.l + (W - m.l - m.r) * t / END, Y = v => H - m.b - (H - m.t - m.b) * v / 2.2;
  raceGeo = {m, W};
  let o = `<rect x="${X(45)}" y="${m.t}" width="${X(H1) - X(45)}" height="${H - m.t - m.b}" fill="rgba(242,240,232,.05)"/><text x="${(X(45) + X(H1)) / 2}" y="${m.t + 12}" text-anchor="middle" font-size="12" fill="var(--mute)">HT</text>`;
  [0, .5, 1, 1.5, 2].forEach(v => o += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="13" fill="var(--mute)">${v}</text>`);
  o += axisMins(X, H, m);
  for (const t of ['ars', 'rma']) {
    const sh = D.shots.filter(s => s.team === t).sort((a, b) => a.min - b.min);
    let c = 0, full = `M${X(0)} ${Y(0)}`, now = full, cNow = 0; const dots = [];
    sh.forEach(s => { full += `H${X(s.min)}`; c += s.xg; full += `V${Y(c)}`; if (s.min <= T) { now += `H${X(s.min)}V${Y(c)}`; cNow = c; dots.push([X(s.min), Y(c), s]); } });
    full += `H${X(END)}`; now += `H${X(T)}`;
    o += `<path d="${full}" fill="none" stroke="${col(t)}" stroke-width="1.5" opacity=".22"/><path d="${now}" fill="none" stroke="${col(t)}" stroke-width="2.6"/>`;
    dots.forEach(([x, y, s]) => { const g = s.out === 'Goal', gix = g ? D.goals.findIndex(q => q.scorer === s.player && Math.abs(q.tmin - s.min) < .05) : -1;
      o += `<circle cx="${x}" cy="${y}" r="${g ? 6 : 3.2}" fill="${g ? 'var(--gold)' : col(t)}" stroke="var(--bg)" stroke-width="2" data-tip="${esc(s.lab)} ${esc(s.player)}, ${s.xg.toFixed(2)} xG, ${esc(OUTW[s.out])}${g ? '. Tap to replay the goal' : ''}" ${g ? `data-goal="${gix}"` : ''}/>`;
      if (g) o += `<text x="${x + (t === 'rma' ? -8 : 8)}" y="${y + (t === 'rma' ? -9 : 18)}" text-anchor="${t === 'rma' ? 'end' : 'start'}" font-size="13" fill="var(--ink)" stroke="var(--bg)" stroke-width="3" paint-order="stroke">${esc(s.player)}</text>`; });
    o += `<text x="${W - m.r + 8}" y="${Y(cNow) + 5}" font-size="14" font-weight="600" fill="${col(t)}">${NAME[t]} ${cNow.toFixed(2)}</text>`;
  }
  o += `<line x1="${X(T)}" x2="${X(T)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--gold)" stroke-width="1.5"/><circle cx="${X(T)}" cy="${H - m.b}" r="6" fill="var(--gold)"/>`;
  svg.innerHTML = o;
}
function terr() {
  const svg = $('terr'), W = svg.clientWidth || 800, H = Math.max(200, Math.min(280, W * .3)), m = {l: 36, r: 112, t: 14, b: 30};
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
  const mx = Math.max(...D.momentum.flatMap(b => [b[1], b[2]])), mid = m.t + (H - m.t - m.b) / 2, h = (H - m.t - m.b) / 2 - 8;
  const X = t => m.l + (W - m.l - m.r) * t / END;
  terrGeo = {m, W};
  let o = `<rect x="${X(45)}" y="${m.t}" width="${X(H1) - X(45)}" height="${H - m.t - m.b}" fill="rgba(242,240,232,.05)"/><line x1="${m.l}" x2="${W - m.r}" y1="${mid}" y2="${mid}" stroke="var(--pl)"/>`;
  o += `<text x="${W - m.r + 8}" y="${mid - 12}" font-size="14" fill="var(--ars)" font-weight="600">Arsenal</text><text x="${W - m.r + 8}" y="${mid + 22}" font-size="14" fill="var(--rma)" font-weight="600">Madrid</text>`;
  D.momentum.forEach(([t0, a, b]) => { const span = Math.min(5, END - t0), k = Math.max(0, Math.min(1, (T - t0) / span)), x = X(t0) + 1.5, bw = Math.max(2, X(t0 + span) - X(t0) - 3);
    const tipTxt = `${fmtMin(t0 + .01)} to ${fmtMin(t0 + span)}: Arsenal ${a.toFixed(2)} xT, Madrid ${b.toFixed(2)} xT`;
    o += `<rect x="${x}" y="${mid - h * a / mx}" width="${bw}" height="${h * a / mx}" fill="var(--ars)" opacity=".16"/><rect x="${x}" y="${mid}" width="${bw}" height="${h * b / mx}" fill="var(--rma)" opacity=".12"/>`;
    o += `<rect x="${x}" y="${mid - h * a / mx * k}" width="${bw}" height="${h * a / mx * k}" fill="var(--ars)" data-tip="${tipTxt}"/><rect x="${x}" y="${mid}" width="${bw}" height="${h * b / mx * k}" fill="var(--rma)" data-tip="${tipTxt}"/>`; });
  D.shots.filter(s => s.out === 'Goal').forEach(s => { const up = s.team === 'ars';
    o += `<circle cx="${X(s.min)}" cy="${up ? m.t + 4 : H - m.b - 4}" r="5" fill="var(--gold)" opacity="${s.min <= T ? 1 : .25}" data-tip="${esc(s.lab)} goal, ${esc(s.player)}"/>`; });
  o += axisMins(X, H, m) + `<line x1="${X(T)}" x2="${X(T)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--gold)" stroke-width="1.5"/>`;
  svg.innerHTML = o;
  const upto = D.momentum.filter(b => b[0] + 5 <= T + .01), won = upto.filter(b => b[1] > b[2]).length;
  $('terrcap').textContent = upto.length ? `By ${fmtMin(T)}, Arsenal added more Expected Threat in ${won} of ${upto.length} five-minute spells. Gold dots are goals.` : 'The first spell is still in progress.';
}

// ---------- losing the ball ----------
let lTeam = 'ars', lOnlyShot = false, lSel = null;
const lossKey = l => l.t + l.player;
function losses() {
  const L = D.losses.filter(l => l.team === lTeam && l.t <= T), show = L.filter(l => !lOnlyShot || l.shot);
  if (lSel && (lSel.team !== lTeam || lSel.t > T)) lSel = null;
  if (!lSel) lSel = [...L].reverse().find(l => l.goal) || [...L].reverse().find(l => l.shot) || null;
  let o = defs + lines;
  if (lSel) {   // the other side's move after winning it, drawn in the losing side's frame
    const pts = lSel.path.map(([x, y]) => [120 - x, 80 - y]), oc = col(other(lTeam));
    const sh = lSel.shot && D.shots.filter(q => q.team === other(lTeam) && q.player === lSel.shooter && q.min >= lSel.t - .05).sort((a, b) => a.min - b.min)[0];
    const end = sh ? [120 - sh.x, 80 - sh.y] : pts[pts.length - 1] || [lSel.x, lSel.y];
    pts.slice(0, -1).forEach(([x, y]) => o += `<circle cx="${x}" cy="${y}" r=".7" fill="${oc}" opacity=".35"/>`);
    const mx = (lSel.x + end[0]) / 2, my = (lSel.y + end[1]) / 2 - Math.min(10, Math.hypot(end[0] - lSel.x, end[1] - lSel.y) / 5);
    const c = lSel.shot ? 'gold' : other(lTeam);
    o += arrow(lSel.x, lSel.y, end[0], end[1], {bend: .14 * Math.sign(lSel.y - 40 || 1), s0: 4.6, s1: lSel.shot ? 2.9 : 1, w: .7, color: `var(--${c})`, draw: true});
    if (lSel.shot) o += `<circle cx="${end[0]}" cy="${end[1]}" r="2.2" fill="${lSel.goal ? 'var(--gold)' : 'none'}" stroke="var(--gold)" stroke-width=".6"/>`;
    const right = end[0] > 60, lx = end[0] + (right ? -4 : 4), ly = Math.max(8, Math.min(74, end[1] + (end[1] < 40 ? 6 : -4)));
    o += `<text x="${lx}" y="${ly}" text-anchor="${right ? 'end' : 'start'}" font-size="2.9" font-weight="600" fill="var(--ink)" stroke="#123426" stroke-width=".9" paint-order="stroke">${lSel.goal ? `${esc(lSel.shooter)} scores` : lSel.shot ? `${esc(lSel.shooter)} shoots` : 'move ends, no shot'}, ${lSel.secs} s later</text>`;
    o += `<circle cx="${lSel.x}" cy="${lSel.y}" r="4.2" fill="none" stroke="var(--gold)" stroke-width=".5" class="${calm ? '' : 'pulse'}"/>`;
  }
  show.forEach(l => { const r = l.goal ? 2.1 : l.shot ? 1.8 : 1.3, sel = lSel && lossKey(l) === lossKey(lSel);
    o += `<circle cx="${l.x}" cy="${l.y}" r="${r}" fill="${l.goal ? 'var(--gold)' : l.shot ? 'transparent' : col(lTeam)}" fill-opacity="${l.goal || l.shot ? 1 : .45}" stroke="${l.shot ? 'var(--gold)' : 'var(--bg)'}" stroke-width="${l.shot ? .55 : .25}" data-k="${esc(lossKey(l))}" data-tip="${esc(l.lab)} ${esc(l.player)}: ${esc(l.how)}, ${l.m} m from his own goal" ${sel ? 'style="stroke:#fff;stroke-width:.7"' : ''}/>`; });
  o += `<text x="2" y="4" font-size="2.8" fill="var(--mute)">${NAME[lTeam]} attacking this way</text>`;
  $('lossmap').innerHTML = o;
  $('lossmap').querySelectorAll('[data-k]').forEach(c => c.addEventListener('click', () => { lSel = D.losses.find(l => lossKey(l) === c.dataset.k); losses(); }));
  const r = $('lossread');
  if (lSel) { const opp = NAME[other(lTeam)];
    r.innerHTML = `<b>${esc(lSel.lab)} ${esc(lSel.player)}</b>: ${esc(lSel.how)}, ${lSel.m} metres from his own goal. ${esc(lSel.winner)} picked it up. ` + (lSel.goal ? `${opp} scored ${lSel.secs} seconds later, ${esc(lSel.shooter)} with ${lSel.xg.toFixed(2)} xG.` : lSel.shot ? `${opp} had a shot ${lSel.secs} seconds later (${esc(lSel.shooter)}, ${lSel.xg.toFixed(2)} xG).` : `${opp} kept it for ${lSel.secs} seconds without a shot.`);
  } else r.textContent = L.length ? `${L.length} losses up to the match clock.` : 'No ball losses yet.';
  const zr = [0, 1, 2].map(z => { const a = L.filter(l => third(l.x) === z); return {z, n: a.length, s: a.filter(l => l.shot).length, g: a.filter(l => l.goal).length}; });
  const mz = Math.max(1, ...zr.map(z => z.n));
  $('lossz').innerHTML = zr.map(z => `<div class="r" data-tip="${z.n} losses in the ${THIRD[z.z]}; ${z.s} led to a shot, ${z.g} to a goal"><span>${THIRD[z.z][0].toUpperCase() + THIRD[z.z].slice(1)}</span><span class="track"><span class="fill" style="width:${100 * z.n / mz}%;background:${col(lTeam)}"></span></span><span class="n">${z.n}, ${z.s} shot${z.s === 1 ? '' : 's'}</span></div>`).join('');
  const hc = {}; L.forEach(l => hc[l.how] = (hc[l.how] || 0) + 1);
  const hs = Object.entries(hc).sort((a, b) => b[1] - a[1]).slice(0, 5), mh = Math.max(1, ...hs.map(h => h[1]));
  $('lossh').innerHTML = hs.map(([k, n]) => `<div class="r"><span>${esc(k[0].toUpperCase() + k.slice(1))}</span><span class="track"><span class="fill" style="width:${100 * n / mh}%;background:${col(lTeam)}"></span></span><span class="n">${n}</span></div>`).join('');
}
$('lArs').addEventListener('click', () => { lTeam = 'ars'; lSel = null; setPressed(['lArs', 'lRma'], 'lArs'); losses(); });
$('lRma').addEventListener('click', () => { lTeam = 'rma'; lSel = null; setPressed(['lArs', 'lRma'], 'lRma'); losses(); });
$('lShot').addEventListener('click', () => { lOnlyShot = !lOnlyShot; $('lShot').setAttribute('aria-pressed', lOnlyShot); losses(); });

// ---------- pressure ----------
let dTeam = 'ars';
const WIN = [[0, 15, "0 to 15'"], [15, 30, "16 to 30'"], [30, H1, "31' to HT"], [H1, H1 + 15, "46 to 60'"], [H1 + 15, H1 + 30, "61 to 75'"], [H1 + 30, END, "76' to the end"]];
const DEF = ['Tackle', 'Attempted tackle', 'Interception', 'Foul'];
const ppdaOf = (t, lo, hi) => { const o = D.allp.filter(p => p[1] === other(t) && p[2] < 72 && p[0] >= lo && p[0] < hi).length, d = D.defs.filter(x => x[1] === t && x[3] > 48 && x[0] >= lo && x[0] < hi).length; return {v: o / Math.max(1, d), o, d}; };
function ppda() {
  const svg = $('ppda'), W = svg.clientWidth || 560, rowH = 46, m = {l: 118, r: 18, t: 36, b: 30}, H = m.t + m.b + rowH * WIN.length;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
  const X = v => m.l + (W - m.l - m.r) * Math.min(v, 40) / 40;
  let o = `<text x="${m.l}" y="16" font-size="13" fill="var(--mute)">more pressing</text><text x="${W - m.r}" y="16" text-anchor="end" font-size="13" fill="var(--mute)">less pressing</text>`;
  [0, 10, 20, 30, 40].forEach(v => o += `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t - 10}" y2="${H - m.b}" stroke="var(--line)"/><text x="${X(v)}" y="${H - 10}" text-anchor="middle" font-size="12" fill="var(--mute)">${v}${v === 40 ? '+' : ''}</text>`);
  WIN.forEach(([lo, hi, lab], i) => { const y = m.t + i * rowH + rowH / 2, reached = T > lo;
    o += `<text x="0" y="${y + 4}" font-size="13" fill="${reached ? 'var(--ink)' : 'var(--mute)'}">${lab}</text>`;
    if (!reached) return;
    const a = ppdaOf('ars', lo, Math.min(hi, T)), b = ppdaOf('rma', lo, Math.min(hi, T));
    o += `<line x1="${X(a.v)}" x2="${X(b.v)}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="3"/>`;
    [['ars', a], ['rma', b]].forEach(([t, r]) => o += `<circle cx="${X(r.v)}" cy="${y}" r="7" fill="${col(t)}" stroke="var(--bg2)" stroke-width="2" style="transition:cx .4s" data-tip="${NAME[t]}, ${lab}: ${r.v.toFixed(1)} passes allowed per action (${r.o} passes, ${r.d} actions)${T < hi ? ', so far' : ''}"/>`); });
  o += `<circle cx="${W - m.r - 150}" cy="${H - 26 - 8}" r="0"/>`;
  svg.innerHTML = o;
}
function defmap() {
  const A = D.defs.filter(d => d[1] === dTeam && d[0] <= T);
  let o = lines;
  A.forEach(d => { const h2 = d[0] > H1; o += `<circle cx="${d[3]}" cy="${d[4]}" r="${h2 ? 1.5 : 1.3}" fill="${col(dTeam)}" fill-opacity="${h2 ? .95 : .32}" stroke="var(--bg)" stroke-width=".25" data-tip="${fmtMin(d[0])} ${esc(d[5])}: ${d[2].toLowerCase()}, ${Math.round(M(d[3]))} m from his own goal"/>`; });
  const m1 = median(A.filter(d => d[0] <= H1).map(d => d[3])), m2 = median(A.filter(d => d[0] > H1).map(d => d[3]));
  if (m1 != null) o += `<line x1="${m1}" x2="${m1}" y1="0" y2="80" stroke="var(--gold)" stroke-width=".4" stroke-dasharray="1.5 1.2" opacity=".7"/><text x="${m1 + 1}" y="4" font-size="2.9" fill="var(--gold)">first half ${Math.round(M(m1))} m</text>`;
  if (m2 != null) o += `<line x1="${m2}" x2="${m2}" y1="0" y2="80" stroke="var(--gold)" stroke-width=".6"/><text x="${m2 + 1}" y="9" font-size="2.9" fill="var(--gold)" font-weight="600">second half ${Math.round(M(m2))} m</text>`;
  $('defmap').innerHTML = o;
  $('defcap').textContent = `${A.length} tackles, attempted tackles, interceptions and fouls by ${fmtMin(T)}, ${A.filter(d => d[3] > 60).length} of them in the opponent's half. ${NAME[dTeam]} attack to the right.`;
}
$('dArs').addEventListener('click', () => { dTeam = 'ars'; setPressed(['dArs', 'dRma'], 'dArs'); defmap(); });
$('dRma').addEventListener('click', () => { dTeam = 'rma'; setPressed(['dArs', 'dRma'], 'dRma'); defmap(); });

// ---------- forcing turnovers ----------
const HOWWIN = w => w.type === 'Tackle' ? 'Tackle' : w.type === 'Interception' ? 'Interception' : w.type === 'Claim' ? 'Goalkeeper catch' : 'Loose ball picked up';
function wins(id, t) {
  const W = D.wins.filter(w => w.team === t && w.min < T);
  let o = lines;
  W.forEach(w => { const fresh = T - w.min < 4;
    o += `<circle class="${fresh ? 'pop' : ''}" cx="${w.x}" cy="${w.y}" r="${w.shot ? 2 : 1.4}" fill="${w.shot ? 'var(--gold)' : col(t)}" fill-opacity="${w.shot ? 1 : fresh ? .95 : .5}" stroke="var(--bg)" stroke-width=".3" data-tip="${fmtMin(w.min + .5)} ${esc(w.player)}: ${HOWWIN(w).toLowerCase()}, ${w.m} m from his own goal${w.shot ? '; the possession ended in a shot' : ''}"/>`; });
  if (W.length) { const med = median(W.map(w => w.x));
    o += `<line x1="${med}" x2="${med}" y1="0" y2="80" stroke="var(--gold)" stroke-dasharray="1.5 1.2" stroke-width=".4"/><text x="${med + 1.2}" y="4" font-size="3" fill="var(--gold)">median ${Math.round(M(med))} m from own goal</text>`; }
  $(id).innerHTML = o;
  $(id + 'c').textContent = `${W.length} regains by ${fmtMin(T)}, ${W.filter(w => w.shot).length} of them led to a shot in the same possession.`;
  const c = {}; W.forEach(w => c[HOWWIN(w)] = (c[HOWWIN(w)] || 0) + 1);
  const all = ['Interception', 'Tackle', 'Loose ball picked up', 'Goalkeeper catch'], mx = Math.max(1, ...Object.values(c));
  $(id + 'h').innerHTML = all.map(k => `<div class="r"><span>${k}</span><span class="track"><span class="fill" style="width:${100 * (c[k] || 0) / mx}%;background:${col(t)}"></span></span><span class="n">${c[k] || 0}</span></div>`).join('');
}

// ---------- through the lines ----------
let tTeam = 'ars';
function linemap() {
  const P = D.passes.filter(p => p[1] === tTeam && p[0] <= T && third(p[6]) > third(p[4]));
  const yAt = (p, X) => p[5] + (p[7] - p[5]) * (X - p[4]) / ((p[6] - p[4]) || 1);
  const gate = X => { const g = [0, 0, 0]; P.forEach(p => { if (p[4] < X && p[6] >= X) g[lane(yAt(p, X))]++; }); return g; };
  const G = {40: gate(40), 80: gate(80)}, mx = Math.max(1, ...G[40], ...G[80]);
  const sc = n => .5 + 4.5 * n / mx;
  let o = defs + lines;
  [80 / 3, 160 / 3].forEach(y => o += `<line x1="0" x2="120" y1="${y}" y2="${y}" stroke="var(--pl)" stroke-width=".2" stroke-dasharray=".8 1.2"/>`);
  [40, 80].forEach(X => { o += `<line x1="${X}" x2="${X}" y1="0" y2="80" stroke="var(--gold)" stroke-width=".35" stroke-dasharray="1 1"/>`;
    G[X].forEach((n, l) => { const y = l * 80 / 3 + 40 / 3, w = sc(n), c = l === 1 ? 'var(--gold)' : col(tTeam);
      o += `<g data-tip="${n} completed pass${n === 1 ? '' : 'es'} crossed into the ${X === 40 ? 'middle' : 'final'} third through the ${LANE[l]} lane">
        <path d="M${X - 6} ${y - w / 2} L${X + 2} ${y - w / 2} L${X + 2} ${y - w / 2 - 1.3} L${X + 6} ${y} L${X + 2} ${y + w / 2 + 1.3} L${X + 2} ${y + w / 2} L${X - 6} ${y + w / 2} Z" fill="${c}" stroke="${c}" stroke-width=".3" stroke-linejoin="round" opacity="${n ? .95 : .22}"/>
        <text x="${X + 8}" y="${y + 1.3}" font-size="3.6" font-weight="700" fill="var(--ink)" stroke="#123426" stroke-width=".9" paint-order="stroke">${n}</text></g>`; }); });
  ['Own third', 'Middle third', 'Final third'].forEach((t, i) => o += `<text x="${i * 40 + 20}" y="78" text-anchor="middle" font-size="2.8" fill="var(--mute)">${t}</text>`);
  o += `<text x="2" y="4" font-size="2.8" fill="var(--mute)">${NAME[tTeam]} attacking this way; gold gates are the centre lane</text>`;
  $('linemap').innerHTML = o;
  const c = (a, b) => P.filter(p => third(p[4]) === a && third(p[6]) === b).length, intoC = G[80][1], intoF = G[80].reduce((a, b) => a + b, 0);
  const rows = [['Own third to middle', c(0, 1)], ['Middle to final third', c(1, 2)], ['Own third straight to final', c(0, 2)], ['Into the final third through the centre', intoC]];
  const mr = Math.max(1, ...rows.map(r => r[1]));
  $('linerows').innerHTML = rows.map(([l, n]) => `<div class="r"><span>${l}</span><span class="track"><span class="fill" style="width:${100 * n / mr}%;background:${col(tTeam)}"></span></span><span class="n">${n}</span></div>`).join('')
    + `<p class="cap">Completed open-play passes by ${fmtMin(T)}. ${intoF ? `${Math.round(100 * intoC / intoF)}% of passes into the final third crossed the line through the centre gate.` : ''}</p>`;
  const pl = {}; P.forEach(p => pl[p[2]] = (pl[p[2]] || 0) + 1);
  const top = Object.entries(pl).sort((a, b) => b[1] - a[1]).slice(0, 5), mp = Math.max(1, ...top.map(t => t[1]));
  $('lineplayers').innerHTML = top.map(([n, v]) => `<div class="r"><span>${esc(n)}</span><span class="track"><span class="fill" style="width:${100 * v / mp}%;background:${col(tTeam)}"></span></span><span class="n">${v}</span></div>`).join('');
}
$('tArs').addEventListener('click', () => { tTeam = 'ars'; setPressed(['tArs', 'tRma'], 'tArs'); linemap(); });
$('tRma').addEventListener('click', () => { tTeam = 'rma'; setPressed(['tArs', 'tRma'], 'tRma'); linemap(); });

// ---------- width ----------
let cTeam = 'ars';
function crossmap() {
  const C = D.crosses.filter(c => c[1] === cTeam && c[0] <= T);
  let o = defs + lines;
  C.forEach(c => { const fresh = T - c[0] < 3, ok = c[7] === 1;
    if (!ok) o += `<circle cx="${c[5]}" cy="${c[6]}" r=".55" fill="${col(cTeam)}" opacity=".5"/>`;
    o += arrow(c[3], c[4], c[5], c[6], {bend: (c[4] < 40 ? -1 : 1) * .06, w: ok ? .55 : .28, color: ok ? 'var(--gold)' : col(cTeam), op: ok ? 1 : .4, head: ok, draw: fresh, cls: ok ? 'ok' : '',
      tip: `${fmtMin(c[0])} ${esc(c[2])}: cross from the ${c[4] < 40 ? 'left' : 'right'}, ${ok ? 'reached a teammate' : 'did not reach a teammate'}`}); });
  o = o.replace(/(<g class="arw ok"[\s\S]*?<\/g>)/g, '') + (o.match(/<g class="arw ok"[\s\S]*?<\/g>/g) || []).join('');   // completed crosses on top
  o += `<text x="2" y="4" font-size="2.8" fill="var(--mute)">${NAME[cTeam]} attacking this way; gold crosses reached a teammate</text>`;
  $('crossmap').innerHTML = o;
  const okN = C.filter(c => c[7]).length, left = C.filter(c => c[4] < 40).length;
  $('crosscap').textContent = `${NAME[cTeam]}: ${C.length} crosses by ${fmtMin(T)}, ${left} from the left and ${C.length - left} from the right; ${okN} reached a teammate.`;
  const ent = t => { const P = D.passes.filter(p => p[1] === t && p[0] <= T && p[4] < 80 && p[6] >= 80), r = [0, 0, 0]; P.forEach(p => r[lane(p[5] + (p[7] - p[5]) * (80 - p[4]) / ((p[6] - p[4]) || 1))]++); return r; };
  const a = ent('ars'), b = ent('rma'), mx = Math.max(1, ...a, ...b);
  $('lanes').innerHTML = [0, 1, 2].map(l => `<div class="r"><span>Arsenal, ${LANE[l]}</span><span class="track"><span class="fill" style="width:${100 * a[l] / mx}%;background:var(--ars)"></span></span><span class="n">${a[l]}</span></div>`).join('')
    + [0, 1, 2].map(l => `<div class="r"><span>Madrid, ${LANE[l]}</span><span class="track"><span class="fill" style="width:${100 * b[l] / mx}%;background:var(--rma)"></span></span><span class="n">${b[l]}</span></div>`).join('');
}
$('cArs').addEventListener('click', () => { cTeam = 'ars'; setPressed(['cArs', 'cRma'], 'cArs'); crossmap(); });
$('cRma').addEventListener('click', () => { cTeam = 'rma'; setPressed(['cArs', 'cRma'], 'cRma'); crossmap(); });

// ---------- shape: passing networks over a window ----------
let segWin = null;
const winOf = () => mode === '15' ? [Math.max(0, T - 15), T] : mode === 'h1' ? [0, Math.min(T, H1)] : mode === 'h2' ? [H1, T] : mode === 'seg' && segWin ? [segWin[0], Math.min(T, segWin[1])] : [0, T];
const winLab = () => { const [lo, hi] = winOf(); return mode === 'all' ? `by ${fmtMin(hi)}` : `from ${fmtMin(lo)} to ${fmtMin(hi)}`; };
const netEls = {};
function net(id, t) {
  const [lo, hi] = winOf();
  const ps = D.passes.filter(p => p[1] === t && p[0] <= hi && p[0] >= lo);
  const acc = {}, links = {};
  const add = (n, x, y, passer) => { const a = acc[n] ??= {x: 0, y: 0, k: 0, passes: 0}; a.x += x; a.y += y; a.k++; if (passer) a.passes++; };
  ps.forEach(p => { add(p[2], p[4], p[5], true); add(p[3], p[6], p[7], false); const k = [p[2], p[3]].sort().join('|'); links[k] = (links[k] || 0) + 1; });
  const nodes = Object.entries(acc).filter(([, a]) => a.k >= 3).map(([n, a]) => ({name: n, x: a.x / a.k, y: a.y / a.k, passes: a.passes}));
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
    g.dataset.tip = `${n.name}: ${n.passes} completed passes, average spot ${Math.round(M(n.x))} m from his own goal`;
    g.innerHTML = `<circle r="${r}" fill="${col(t)}" stroke="${edge(t)}" stroke-width=".45"/><text y="1" text-anchor="middle" font-size="2.8" font-weight="700" fill="${txt(t)}">${D.nums[n.name] ?? ''}</text><text x="${r + .8}" y="${-r + .4}" font-size="2.5" fill="var(--ink)" stroke="#123426" stroke-width=".8" paint-order="stroke">${esc(n.name)}</text>`; });
  Object.entries(netEls[id]).forEach(([n, g]) => { if (!live.has(n)) { g.style.opacity = 0; g.dataset.tip = ''; } });
  const of = nodes.filter(n => n.name !== 'Raya' && n.name !== 'Courtois');
  const height = of.length ? Math.round(M(of.reduce((a, n) => a + n.x, 0) / of.length)) : 0, width = of.length ? Math.round((Math.max(...of.map(n => n.y)) - Math.min(...of.map(n => n.y))) / .8 * .68) : 0;
  const top = [...L].sort((a, b) => b.n - a.n).slice(0, 2).map(l => `${l.a} and ${l.b} (${l.n})`).join(', ');
  $(id + 'c').textContent = ps.length ? `${ps.length} completed passes ${winLab()}. Outfield shape: average height ${height} m from own goal, ${width} m wide. Busiest pairs: ${top || 'none yet'}.` : 'No passes in this window yet.';
}
const setMode = m => { mode = m; setPressed(['mAll', 'm15', 'mH1', 'mH2'], {all: 'mAll', '15': 'm15', h1: 'mH1', h2: 'mH2'}[m] || ''); net('netf', 'ars'); net('netr', 'rma'); };

// ---------- tactical changes ----------
const SEG = [[0, H1, 'Kick-off to half-time'], [H1, toT(66), "Half-time to 66'"], [toT(66), END, "66' to the end"]];
function segs() {
  const cur = SEG.findIndex(([lo, hi]) => T > lo && T <= hi + .01);
  const met = (t, lo, hi) => { hi = Math.min(hi, T); if (hi <= lo) return null; const mins = hi - lo;
    const sh = D.shots.filter(s => s.team === t && s.min >= lo && s.min < hi), xt = D.xta.filter(x => x[1] === t && x[0] >= lo && x[0] < hi).reduce((a, x) => a + x[3], 0);
    const f3 = D.passes.filter(p => p[1] === t && p[0] >= lo && p[0] < hi && p[6] >= 80).length, cr = D.crosses.filter(c => c[1] === t && c[0] >= lo && c[0] < hi).length;
    const dh = median(D.defs.filter(d => d[1] === t && d[0] >= lo && d[0] < hi).map(d => d[3]));
    return {shots: sh.length, xg: sh.reduce((a, s) => a + s.xg, 0), xt: xt / mins * 10, f3: f3 / mins * 10, cr, ppda: ppdaOf(t, lo, hi).v, dh: dh == null ? null : M(dh)}; };
  const rows = [['Shots', 'shots', v => v], ['Expected goals', 'xg', v => v.toFixed(2)], ['Expected Threat per 10 minutes', 'xt', v => v.toFixed(2)], ['Passes into the final third per 10 minutes', 'f3', v => v.toFixed(1)], ['Crosses', 'cr', v => v], ['Passes allowed per defensive action', 'ppda', v => v.toFixed(1)], ['Median defensive action, metres from own goal', 'dh', v => v == null ? '' : Math.round(v)]];
  const M_ = SEG.map(([lo, hi]) => ({ars: met('ars', lo, hi), rma: met('rma', lo, hi)}));
  let h = `<thead><tr><th></th>${SEG.map(([, , l], i) => `<th colspan="2" style="text-align:center;${i === cur ? 'color:var(--gold)' : ''}">${l}</th>`).join('')}</tr><tr><th></th>${SEG.map(() => '<th>Arsenal</th><th>Madrid</th>').join('')}</tr></thead><tbody>`;
  rows.forEach(([l, k, f]) => { h += `<tr><td>${l}</td>${M_.map((s, i) => ['ars', 'rma'].map(t => `<td class="${t === 'ars' ? 'ars' : ''}" style="${i === cur ? 'background:rgba(240,194,75,.08)' : ''}">${s[t] ? f(s[t][k]) : '<span class="hint">not yet</span>'}</td>`).join('')).join('')}</tr>`; });
  $('segtable').innerHTML = h + '</tbody>';
  $('segbtns').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', mode === 'seg' && segWin && segWin[0] === SEG[i][0]));
}
$('segbtns').innerHTML = SEG.map(([, , l]) => `<button aria-pressed="false">${l}</button>`).join('');
$('segbtns').querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { segWin = SEG[i]; mode = 'seg'; setPressed(['mAll', 'm15', 'mH1', 'mH2'], ''); setT(SEG[i][1] - .01); }));

// ---------- shots and chances ----------
function shotmap() {
  let o = lines; const labs = {ars: [], rma: []};
  D.shots.filter(s => s.min <= T).forEach(s => {
    const [x, y] = flip(s.team, s.x, s.y), r = 1 + Math.sqrt(s.xg) * 6, on = s.out === 'Goal' || s.out === 'Saved', fresh = T - s.min < 3;
    const tipTxt = `${s.lab} ${s.player}: ${s.xg.toFixed(2)} xG, ${OUTW[s.out]}, ${(s.body || '').toLowerCase()}${s.kind && s.kind !== 'Regular Play' ? ', ' + s.kind.toLowerCase() : ''}`;
    if (fresh && !calm) o += `<circle class="pulse" cx="${x}" cy="${y}" r="${r}" fill="none" stroke="var(--gold)" stroke-width=".5"/>`;
    o += `<circle class="${fresh ? 'pop' : ''}" cx="${x}" cy="${y}" r="${r}" fill="${on ? col(s.team) : 'rgba(0,0,0,0)'}" fill-opacity="${on ? .85 : 1}" stroke="${col(s.team)}" stroke-width=".5" data-tip="${esc(tipTxt)}"/>`;
    if (s.out === 'Goal') { o += `<circle cx="${x}" cy="${y}" r="${r + 1.3}" fill="none" stroke="var(--gold)" stroke-width=".6"/>`; labs[s.team].push({x, y, r: r + 1.3, t: `${s.lab} ${s.player}`}); }
  });
  for (const t of ['ars', 'rma']) {   // labels in a column beside the box, leader lines to each goal
    const L = labs[t].sort((a, b) => a.y - b.y), colX = t === 'rma' ? 86 : 34;
    L.forEach((l, i) => { l.ly = Math.max(l.y, i ? L[i - 1].ly + 4.6 : 6); });
    const over = L.length ? L[L.length - 1].ly - 72 : 0; if (over > 0) L.forEach(l => l.ly -= over);
    L.forEach(l => { const ex = t === 'rma' ? l.x - l.r : l.x + l.r, tx = t === 'rma' ? colX : colX;
      o += `<path d="M${ex} ${l.y} L${t === 'rma' ? Math.min(ex - 1.5, tx + 1) : Math.max(ex + 1.5, tx - 1)} ${l.ly}" fill="none" stroke="var(--gold)" stroke-width=".25" opacity=".8"/>`
        + `<text x="${t === 'rma' ? tx : tx}" y="${l.ly + 1}" text-anchor="${t === 'rma' ? 'end' : 'start'}" font-size="2.7" font-weight="600" fill="var(--ink)" stroke="#123426" stroke-width=".8" paint-order="stroke">${esc(l.t)}</text>`; });
  }
  o += `<text x="30" y="77" text-anchor="middle" font-size="3.2" fill="var(--ars)" font-weight="700">Arsenal attack this way</text><text x="90" y="77" text-anchor="middle" font-size="3.2" fill="var(--rma)" font-weight="700">Madrid attack this way</text>`;
  $('shotmap').innerHTML = o;
  const part = t => { const s = shotsTo(T, t); if (!s.length) return 'no shots yet';
    return `${s.length} shot${s.length > 1 ? 's' : ''}, ${(s.reduce((a, x) => a + x.xg, 0) / s.length).toFixed(3)} xG per shot, ${Math.round(s.reduce((a, x) => a + Math.hypot(M(120 - x.x), (40 - x.y) / .8 * .68), 0) / s.length)} m from goal on average`; };
  $('shotcap').textContent = `By ${fmtMin(T)}: Arsenal ${part('ars')}; Madrid ${part('rma')}.`;
}
const drawn = new Set();
function chances() {
  let o = defs + lines;
  const mx = Math.max(...D.chances.map(c => c.xg));
  D.chances.filter(c => c.min <= T).forEach(c => { const [x1, y1] = flip(c.team, ...c.from), [x2, y2] = flip(c.team, ...c.to);
    const k = c.goal ? 'var(--gold)' : col(c.team), key = c.min + c.player, isNew = !drawn.has(key); drawn.add(key);
    o += `<circle cx="${x1}" cy="${y1}" r=".9" fill="${k}" opacity="${c.goal ? 1 : .8}"/>` + arrow(x1, y1, x2, y2, {s0: 1.4, s1: .4, bend: c.set ? .1 : .05, w: .35 + 1.1 * c.xg / mx, color: k, op: c.goal ? 1 : .7, dash: c.set ? '1.2 .9' : '', draw: isNew,
      tip: `${fmtMin(c.min)} ${esc(c.player)} to ${esc(c.shooter)}: ${c.xg.toFixed(2)} xG${c.set ? ', set piece' : ''}${c.goal ? ', goal' : ''}`});
    if (c.goal) o += `<text x="${x1}" y="${y1 - 2}" text-anchor="middle" font-size="2.9" fill="var(--ink)" stroke="#123426" stroke-width=".8" paint-order="stroke">${esc(c.player)}</text>`; });
  $('chmap').innerHTML = o;
  D.chances.forEach(c => { if (c.min > T) drawn.delete(c.min + c.player); });
}
function xtRows(id, tm) {
  const fin = {}, now = {};
  D.xta.forEach(([m, t, p, v]) => { if (t !== tm) return; fin[p] = (fin[p] || 0) + v; if (m <= T) now[p] = (now[p] || 0) + v; });
  const order = Object.entries(fin).sort((a, b) => b[1] - a[1]).slice(0, 8), mx = order[0][1];
  const el = $(id);
  if (!el.children.length) el.innerHTML = order.map(([p]) => `<div class="r" data-tip=""><span>${esc(p)}</span><span class="track"><span class="fill" style="width:0;background:${tm === 'rma' ? 'var(--gold)' : 'var(--ars)'}"></span></span><span class="n"></span></div>`).join('');
  order.forEach(([p], i) => { const v = now[p] || 0, row = el.children[i];
    row.querySelector('.fill').style.width = `${100 * v / mx}%`; row.querySelector('.n').textContent = v.toFixed(2);
    row.dataset.tip = `${p}: ${v.toFixed(2)} xT added by ${fmtMin(T)} (full match ${fin[p].toFixed(2)})`; });
}

// ---------- our xG model ----------
let xgSel = MO.xg.shots.reduce((a, s) => Math.abs(s.ours - s.opta) > Math.abs(a.ours - a.opta) ? s : a).i;
const pct = v => `${(v * 100).toFixed(v < .1 ? 1 : 0)}%`;
function xgPlot() {
  const mx = Math.max(...MO.xg.shots.map(s => Math.max(s.ours, s.opta))) * 1.08, P = 12, X = v => P + (97 - P) * v / mx, Y = v => 88 - 85 * v / mx;
  let o = '';
  for (let g = .1; g < mx; g += .1) o += `<line x1="${X(g)}" y1="3" x2="${X(g)}" y2="88" stroke="var(--line)" stroke-width=".25"/><line x1="${P}" y1="${Y(g)}" x2="97" y2="${Y(g)}" stroke="var(--line)" stroke-width=".25"/>`
    + `<text x="${X(g)}" y="93" text-anchor="middle" font-size="3" fill="var(--mute)">${g.toFixed(1)}</text><text x="${P - 1.5}" y="${Y(g) + 1}" text-anchor="end" font-size="3" fill="var(--mute)">${g.toFixed(1)}</text>`;
  o += `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(mx)}" y2="${Y(mx)}" stroke="var(--mute)" stroke-width=".35" stroke-dasharray="1.5 1.2"/>`
    + `<text x="${X(mx) - 1}" y="${Y(mx) + 4}" text-anchor="end" font-size="2.8" fill="var(--mute)">same value</text>`
    + `<text x="${(P + 97) / 2}" y="99" text-anchor="middle" font-size="3.4" fill="var(--mute)">Opta xG</text><text transform="translate(3.5 ${45}) rotate(-90)" text-anchor="middle" font-size="3.4" fill="var(--mute)">Our xG</text>`;
  MO.xg.shots.forEach(m => { const s = D.shots[m.i]; if (s.min > T) return; const sel = m.i === xgSel;
    o += `<g class="xgd" data-i="${m.i}" style="cursor:pointer" data-tip="${esc(`${s.lab} ${s.player}: Opta ${s.opta === undefined ? m.opta.toFixed(2) : m.opta.toFixed(2)}, ours ${m.ours.toFixed(2)}`)}">`
      + `<circle cx="${X(m.opta)}" cy="${Y(m.ours)}" r="${sel ? 2.3 : 1.7}" fill="${col(s.team)}" fill-opacity=".85" stroke="${sel ? 'var(--ink)' : 'none'}" stroke-width=".5"/>`
      + (s.out === 'Goal' ? `<circle cx="${X(m.opta)}" cy="${Y(m.ours)}" r="${(sel ? 2.3 : 1.7) + 1}" fill="none" stroke="var(--gold)" stroke-width=".45"/>` : '') + '</g>'; });
  $('xgplot').innerHTML = o;
}
function xgBreak() {
  const m = MO.xg.shots.find(q => q.i === xgSel), s = D.shots[m.i];
  $('xgsel').textContent = `${s.lab} ${s.player}, ${OUTW[s.out]}`;
  const top = Math.max(...m.steps.map(q => q[1])) * 1.15, el = $('xgsteps');
  const why = {Distance: `${m.distance} m out`, Angle: `${Math.round(m.angle)}° of goal`, 'Foot or head': s.body === 'Header' ? 'a header' : 'with the foot', Situation: (s.kind || 'Regular Play').toLowerCase()};
  el.innerHTML = m.steps.map((q, k) => { const prev = k ? m.steps[k - 1][1] : 0, lo = Math.min(prev, q[1]), hi = Math.max(prev, q[1]), up = q[1] >= prev;
    const d = k ? `${up ? '+' : '−'}${Math.abs((q[1] - prev) * 100).toFixed(1)} pts` : pct(q[1]);
    return `<div class="r" data-tip="${esc(k ? `${q[0]}: ${why[q[0]]}, takes the chance to ${pct(q[1])}` : 'The average non-penalty shot in the training data')}"><span>${k ? q[0] : 'Start'}</span><span class="track"><span class="seg" style="left:${100 * lo / top}%;width:${Math.max(.6, 100 * (hi - lo) / top)}%;background:${!k ? 'var(--mute)' : up ? 'var(--gold)' : '#8d9a92'}"></span></span><span class="n">${d}</span></div>`; }).join('')
    + `<div class="r"><span><b style="color:var(--ink)">Our xG</b></span><span class="track"><span class="seg" style="left:0;width:${100 * m.ours / top}%;background:${col(s.team)}"></span></span><span class="n"><b style="color:var(--ink)">${m.ours.toFixed(2)}</b></span></div>`
    + `<div class="r"><span>Opta xG</span><span class="track"><span class="seg" style="left:0;width:${100 * m.opta / top}%;background:rgba(242,240,232,.35)"></span></span><span class="n">${m.opta.toFixed(2)}</span></div>`;
  const tot = t => { const q = MO.xg.shots.filter(z => D.shots[z.i].team === t && D.shots[z.i].min <= T); return [q.reduce((a, z) => a + z.ours, 0), q.reduce((a, z) => a + z.opta, 0)]; };
  const [ao, ap] = tot('ars'), [ro, rp] = tot('rma');
  $('xgcap').textContent = `By ${fmtMin(T)}: Arsenal ${ao.toFixed(2)} on our model and ${ap.toFixed(2)} on Opta's; Madrid ${ro.toFixed(2)} and ${rp.toFixed(2)}.`;
}
function xgCal() {
  let o = `<rect x="10" y="2" width="88" height="88" fill="none" stroke="var(--line)" stroke-width=".5"/><line x1="10" y1="90" x2="98" y2="2" stroke="var(--mute)" stroke-width=".5" stroke-dasharray="2 1.5"/>`;
  const mx = Math.max(...MO.xg.test.calibration.map(c => Math.max(c[0], c[1]))) * 1.05, X = v => 10 + 88 * v / mx, Y = v => 90 - 88 * v / mx;
  o += `<path d="${MO.xg.test.calibration.map((c, k) => `${k ? 'L' : 'M'}${X(c[0])} ${Y(c[1])}`).join('')}" fill="none" stroke="var(--gold)" stroke-width="1"/>`;
  MO.xg.test.calibration.forEach(c => o += `<circle cx="${X(c[0])}" cy="${Y(c[1])}" r="2" fill="var(--gold)" data-tip="${esc(`Shots the model rated ${pct(c[0])} on average: ${pct(c[1])} were scored (${c[2]} shots)`)}"/>`);
  o += `<text x="54" y="99" text-anchor="middle" font-size="7" fill="var(--mute)">predicted</text><text transform="translate(5 46) rotate(-90)" text-anchor="middle" font-size="7" fill="var(--mute)">scored</text>`;
  $('xgcal').innerHTML = o;
  const t = MO.xg.test;
  $('xgtest').innerHTML = `Tested on ${t.shots.toLocaleString('en')} shots from matches it never saw. Points near the dashed line mean a shot rated 20% went in about 20% of the time. Log loss ${t.ours.logloss.toFixed(3)} against ${t.statsbomb.logloss.toFixed(3)} for StatsBomb's own model, which also knows where every defender and the goalkeeper stood (lower is better).`;
}
$('xgplot').addEventListener('click', e => { const g = e.target.closest('.xgd'); if (!g) return; xgSel = +g.dataset.i; xgPlot(); xgBreak(); });

// ---------- VAEP ----------
const VA = MO.vaep.actions;   // [t, lab, team, player, label, result, x0, y0, x1, y1, value, offence, defence]
let vTeam = 'both', vMode = 'tot', vSel = null, vAct = null, vShots = false;
const isShot = a => a[4] === 'Shot' || a[4] === 'Goal';
const VUSE = a => vShots || !isShot(a);
const PL = Object.fromEntries(D.players.map(p => [p.name, p]));
const played = n => { const p = PL[n]; if (!p) return 0; const on = p.starter ? 0 : (p.on ?? null); if (on == null) return 0; const off = p.off ?? END; return Math.max(0, Math.min(T, off) - on); };
const sgn = v => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}`;
const LBL = {'Pass': 'pass', 'Cross': 'cross', 'Corner': 'corner', 'Free Kick': 'free kick', 'Throw In': 'throw-in', 'Goal Kick': 'goal kick', 'Kickoff': 'kick-off', 'Blocked Pass': 'pass, blocked',
  'Goal': 'shot, scored', 'Shot': 'shot', 'Take On': 'dribble', 'Tackle': 'tackle', 'Missed tackle': 'missed tackle', 'Interception': 'interception', 'Clear': 'clearance', 'Foul': 'foul',
  'Save': 'save', 'Claim': 'catch', 'Punch': 'punch', 'Miscontrol': 'miscontrol', 'Carry': 'carry'};
const actTxt = a => `${a[1]} ${a[3]}, ${LBL[a[4]] || a[4].toLowerCase()}${a[5] === 'fail' && !['Shot', 'Missed tackle', 'Foul', 'Miscontrol', 'Blocked Pass'].includes(a[4]) ? ', did not come off' : ''}`;
function vTotals() {
  const o = {}; VA.forEach(a => { if (a[0] > T || !VUSE(a)) return; const k = a[2] + '|' + a[3]; const q = o[k] || (o[k] = {team: a[2], name: a[3], v: 0, off: 0, def: 0, n: 0}); q.v += a[10]; q.off += a[11]; q.def += a[12]; q.n++; });
  return Object.values(o).filter(q => vTeam === 'both' || q.team === vTeam).map(q => { const m = played(q.name); q.mins = m; q.show = vMode === '90' ? (m >= 20 ? q.v / m * 90 : null) : q.v; return q; }).filter(q => q.show !== null).sort((a, b) => b.show - a.show);
}
function vaepRows() {
  const L = vTotals(); if (!L.length) { $('vrows').innerHTML = '<p class="cap">No actions yet.</p>'; return; }
  if (!vSel || !L.some(q => q.name === vSel)) vSel = L[0].name;
  const show = L.slice(0, 14), lo = Math.min(0, ...show.map(q => q.show)), hi = Math.max(...show.map(q => q.show)), span = (hi - lo) || 1, z = 100 * -lo / span;
  $('vrows').innerHTML = show.map(q => { const a = 100 * (Math.min(0, q.show) - lo) / span, w = 100 * Math.abs(q.show) / span;
    return `<div class="r${q.name === vSel ? ' sel' : ''}" data-n="${esc(q.name)}" tabindex="0" role="button" data-tip="${esc(`${q.name}: ${sgn(q.v)} from ${q.n} actions in ${Math.round(q.mins)} minutes (attack ${sgn(q.off)}, defence ${sgn(q.def)})`)}"><span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${col(q.team)};margin-right:7px"></i>${esc(q.name)}</span>`
      + `<span class="track"><span class="seg" style="left:${a}%;width:${Math.max(.8, w)}%;background:${q.show >= 0 ? col(q.team) : '#8d9a92'}"></span><span class="zero" style="left:${z}%"></span></span><span class="n">${sgn(q.show)}</span></div>`; }).join('');
}
function vaepMap() {
  let o = lines; const mine = VA.map((a, k) => [a, k]).filter(([a]) => a[3] === vSel && a[0] <= T && VUSE(a));
  const big = Math.max(.05, ...mine.map(([a]) => Math.abs(a[10])));
  mine.sort((p, q) => Math.abs(p[0][10]) - Math.abs(q[0][10])).forEach(([a, k]) => {
    const [x1, y1] = flip(a[2], a[6], a[7]), v = a[10], c = v >= 0 ? 'var(--gold)' : '#8d9a92', s = Math.abs(v) / big, sel = k === vAct, tip = `${actTxt(a)}: ${sgn(v)}`;
    if (['Shot', 'Goal'].includes(a[4])) { o += `<circle cx="${x1}" cy="${y1}" r="${1 + 2.2 * s}" fill="${c}" fill-opacity=".8" stroke="${a[4] === 'Goal' ? 'var(--ink)' : 'none'}" stroke-width=".5" data-tip="${esc(tip)}"/>`; }
    else if (['Pass', 'Cross', 'Corner', 'Free Kick', 'Throw In', 'Goal Kick', 'Kickoff', 'Carry', 'Blocked Pass'].includes(a[4]) && Math.hypot(a[8] - a[6], a[9] - a[7]) > 2) {
      const [x2, y2] = flip(a[2], a[8], a[9]);
      o += arrow(x1, y1, x2, y2, {s0: .6, s1: .4, bend: a[4] === 'Cross' || a[4] === 'Corner' ? .08 : .03, w: .18 + 1.1 * s, color: c, op: .3 + .7 * s, dash: a[4] === 'Carry' ? '1 .8' : '', head: s > .12, tip});
    } else o += `<circle cx="${x1}" cy="${y1}" r="${.6 + 1.4 * s}" fill="none" stroke="${c}" stroke-width="${.3 + .5 * s}" opacity="${.4 + .6 * s}" data-tip="${esc(tip)}"/>`;
    if (sel) o += `<circle class="${calm ? '' : 'pulse'}" cx="${x1}" cy="${y1}" r="3.2" fill="none" stroke="var(--ink)" stroke-width=".5"/><circle cx="${x1}" cy="${y1}" r="3.2" fill="none" stroke="var(--ink)" stroke-width=".4"/>`;
  });
  const p = PL[vSel]; if (p) o += `<text x="${p.team === 'ars' ? 30 : 90}" y="77" text-anchor="middle" font-size="3.2" fill="${col(p.team)}" font-weight="700">${esc(vSel)} attacks this way</text>`;
  $('vmap').innerHTML = o;
  const tot = mine.reduce((s, [a]) => s + a[10], 0), best = mine.reduce((b, x) => !b || x[0][10] > b[0][10] ? x : b, null), worst = mine.reduce((b, x) => !b || x[0][10] < b[0][10] ? x : b, null);
  $('vcap').textContent = !mine.length ? `${vSel} has no actions by ${fmtMin(T)}.` : `${vSel} by ${fmtMin(T)}: ${sgn(tot)} from ${mine.length} actions. Best: ${actTxt(best[0])}, ${sgn(best[0][10])}. Most costly: ${actTxt(worst[0])}, ${sgn(worst[0][10])}.`;
}
function vaepTop() {
  const L = VA.map((a, k) => [a, k]).filter(([a]) => a[0] <= T && VUSE(a) && (vTeam === 'both' || a[2] === vTeam));
  const chip = ([a, k]) => `<button data-k="${k}" aria-pressed="${k === vAct}"><span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${col(a[2])};margin-right:8px"></i>${esc(actTxt(a))}</span><b>${sgn(a[10])}</b></button>`;
  $('vtop').innerHTML = [...L].sort((p, q) => q[0][10] - p[0][10]).slice(0, 8).map(chip).join('');
  $('vlow').innerHTML = [...L].sort((p, q) => p[0][10] - q[0][10]).slice(0, 8).map(chip).join('');
}
const vRedraw = () => { vaepRows(); vaepMap(); vaepTop(); };
$('vrows').addEventListener('click', e => { const r = e.target.closest('.r'); if (!r) return; vSel = r.dataset.n; vAct = null; vRedraw(); });
$('vrows').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.n) { e.preventDefault(); vSel = e.target.dataset.n; vAct = null; vRedraw(); } });
['vtop', 'vlow'].forEach(id => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; vAct = +b.dataset.k; vSel = VA[vAct][3]; vRedraw(); $('vmap').scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'center'}); }));
[['vBoth', 'both'], ['vArs', 'ars'], ['vRma', 'rma']].forEach(([id, t]) => $(id).addEventListener('click', () => { vTeam = t; setPressed(['vBoth', 'vArs', 'vRma'], id); vSel = null; vAct = null; vRedraw(); }));
[['vWith', true], ['vNo', false]].forEach(([id, v]) => $(id).addEventListener('click', () => { vShots = v; setPressed(['vWith', 'vNo'], id); vAct = null; vRedraw(); }));
[['vTot', 'tot'], ['v90', '90']].forEach(([id, m]) => $(id).addEventListener('click', () => { vMode = m; setPressed(['vTot', 'v90'], id); vRedraw(); }));
xgCal();

// ---------- one render for everything the clock drives ----------
function render() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
  renderState(); figs(); race(); terr(); losses(); ppda(); defmap(); wins('winf', 'ars'); wins('winr', 'rma'); linemap(); crossmap();
  net('netf', 'ars'); net('netr', 'rma'); segs(); shotmap(); chances(); xtRows('xtr', 'rma'); xtRows('xtf', 'ars'); xgPlot(); xgBreak(); vRedraw(); }); }
function setT(t) { T = Math.max(0, Math.min(END, t)); $('ct').value = T; render(); }
const stopClock = () => { clearInterval(clockTimer); clockTimer = null; $('cplay').textContent = 'Play'; };
$('gtabs').querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { openGoal(i); setT(D.goals[i].tmin + 0.01); }));
$('mAll').addEventListener('click', () => setMode('all'));
$('m15').addEventListener('click', () => setMode('15'));
$('mH1').addEventListener('click', () => setMode('h1'));
$('mH2').addEventListener('click', () => setMode('h2'));
$('ct').addEventListener('input', e => { stopClock(); setT(+e.target.value); });
$('cback').addEventListener('click', () => { stopClock(); setT(Math.ceil(T - 1.001)); });
$('cfwd').addEventListener('click', () => { stopClock(); setT(Math.floor(T + 1.001)); });
const clk = document.querySelector('.clock'), fitClock = () => document.documentElement.style.setProperty('--ch', clk.offsetHeight + 'px');
new ResizeObserver(fitClock).observe(clk); fitClock();
$('cplay').addEventListener('click', () => {
  if (clockTimer) return stopClock();
  if (T >= END) setT(0);
  $('cplay').textContent = 'Pause';
  clockTimer = setInterval(() => { if (T >= END) return stopClock(); setT(T + 0.5); }, 200);
});
const dragChart = (svg, geo, onGoal) => { let drag = false;
  const at = e => { const r = svg.getBoundingClientRect(), {m, W} = geo(), x = (e.clientX - r.left) * W / r.width; setT((x - m.l) / (W - m.l - m.r) * END); };
  svg.addEventListener('pointerdown', e => { const g = onGoal && e.target.closest('[data-goal]'); if (g && +g.dataset.goal >= 0) { openGoal(+g.dataset.goal); $('goals').scrollIntoView({behavior: calm ? 'auto' : 'smooth'}); return; } drag = true; stopClock(); at(e); });
  svg.addEventListener('pointermove', e => { if (drag) at(e); });
  addEventListener('pointerup', () => { drag = false; }); };
dragChart($('race'), () => raceGeo, true); dragChart($('terr'), () => terrGeo, false);
const ro = new ResizeObserver(() => { race(); terr(); ppda(); }); ro.observe($('race'));
$('ct').max = END;
setT(END);
}
if (window.noWidow) noWidow();
