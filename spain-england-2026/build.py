"""Build a match page's data from ESPN's public play-by-play.

    python build.py           # reads match.json

Source: ESPN's Opta-style events with pitch coordinates and per-shot xG, plus the match summary,
fetched once into the match's data folder. Coordinates use a 120 x 80 frame; distances in the
output text are in metres on a 105 x 68 pitch. Internal team keys: 'ars' is the home side, 'rma' the away side.
"""
import json, math, statistics, sys, urllib.request
from collections import Counter, defaultdict
from pathlib import Path

CFG = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'match.json'))
EV, LG = CFG['event'], CFG['league']
D = Path(CFG['dir']); D.mkdir(parents=True, exist_ok=True)
BASE = f'https://sports.core.api.espn.com/v2/sports/soccer/leagues/{LG}/events/{EV}/competitions/{EV}/plays?limit=1000'
if not (D / 'plays_all.json').exists():
    items = []
    for page in (1, 2):
        items += json.load(urllib.request.urlopen(f'{BASE}&page={page}', timeout=30))['items']
    json.dump(items, open(D / 'plays_all.json', 'w'))
if not (D / 'espn.json').exists():
    urllib.request.urlretrieve(f'https://site.api.espn.com/apis/site/v2/sports/soccer/{LG}/summary?event={EV}', D / 'espn.json')
if not Path('data/xt_12x8.json').exists():
    urllib.request.urlretrieve('https://karun.in/blog/data/open_xt_12x8_v1.json', 'data/xt_12x8.json')

plays = json.load(open(D / 'plays_all.json'))
summ = json.load(open(D / 'espn.json'))
XT = json.load(open('data/xt_12x8.json'))
def xt(x, y): return XT[min(7, max(0, int(y / 80 * 8)))][min(11, max(0, int(x / 120 * 12)))]

TEAM = CFG['teams']
SHORT = CFG.get('short', {})
name, num, starters, pos = {}, {}, {}, {}
for r in summ['rosters']:
    for a in r['roster']:
        full = a['athlete']['displayName']; aid = a['athlete']['id']
        name[aid] = SHORT.get(full, full.split()[-1]); num[name[aid]] = int(a['jersey'])
        if a.get('starter'): starters.setdefault(TEAM[r['team']['id']], []).append({'name': name[aid], 'num': int(a['jersey']), 'pos': a.get('position', {}).get('abbreviation'), 'place': int(a.get('formationPlace') or 0)})

ref_id = lambda ref: ref.split('/athletes/')[1].split('?')[0]
team_of = lambda p: TEAM.get(p['team']['$ref'].split('teams/')[1].split('?')[0]) if p.get('team') else None

# continuous match clock in minutes: first half 0..L1 (including stoppage), second half after it
H1 = [p for p in plays if p['period']['number'] == 1]
L1 = max((p['clock']['value'] + p['addedClock']['value']) for p in H1) / 60
def tmin(p):
    s = p['clock']['value'] + p['addedClock']['value']
    return round(s / 60 if p['period']['number'] == 1 else L1 + (s - 2700) / 60, 3)
def label(p):
    return p['clock']['displayValue'] or "0'"

SHOTS = {'Goal', 'Goal - Header', 'Goal - Volley', 'Shot Off Target', 'Shot On Target', 'Shot Blocked', 'Shot Hit Woodwork',
         'Penalty - Scored', 'Penalty - Saved', 'Penalty - Missed'}
ONBALL = {'Pass', 'Cross', 'Blocked Pass', 'Ball touch', 'Take On', 'Clear', 'Tackle', 'Interception', 'Free Kick', 'Throw In',
          'Goal Kick', 'Claim', 'Punch', 'Save', 'Dispossessed', 'Kickoff'} | SHOTS
PASSLIKE = {'Pass', 'Cross', 'Blocked Pass', 'Free Kick', 'Throw In', 'Goal Kick'}
RESTART = {'Free Kick', 'Throw In', 'Goal Kick', 'Kickoff'}

ev = []
for p in plays:
    typ = p['type']['text']
    if typ not in ONBALL and typ not in {'Foul', 'Attempted tackle', 'Out', 'Offside', 'Aerial', 'Substitution', 'Yellow Card', 'Halftime', 'Start 2nd Half'}:
        continue
    parts = p.get('participants', [])
    pl = name.get(ref_id(parts[0]['athlete']['$ref'])) if parts else None
    e = {'t': tmin(p), 'lab': label(p), 'per': p['period']['number'], 'type': typ, 'team': team_of(p), 'player': pl, 'text': p.get('text', '')}
    if 'fieldPositionX' in p:                       # Opta 0-100, own team attacking x=100, y=100 on its left
        e['x'], e['y'] = round(p['fieldPositionX'] * 1.2, 1), round((100 - p['fieldPositionY']) * .8, 1)
    if 'fieldPosition2X' in p:
        e['ex'], e['ey'] = round(p['fieldPosition2X'] * 1.2, 1), round((100 - p['fieldPosition2Y']) * .8, 1)
    if typ in SHOTS:
        e['xg'] = p.get('expectedGoals', 0); e['body'] = (p.get('contactType') or {}).get('text'); e['kind'] = (p.get('shotInfo') or {}).get('text')
    if typ == 'Substitution':
        r = {q.get('type'): name.get(ref_id(q['athlete']['$ref'])) for q in parts}
        e['on'], e['off'] = r.get('subbed-in'), r.get('subbed-out')
    if typ == 'Foul':
        r = {q.get('type'): (name.get(ref_id(q['athlete']['$ref'])), team_of(q)) for q in parts}
        if 'fouler' in r: e['player'], e['team'] = r['fouler']
    ev.append(e)
ev.sort(key=lambda e: e['t'])   # plays come in wallclock order already; t keeps that order
for i, e in enumerate(ev): e['i'] = i
opp = lambda t: 'rma' if t == 'ars' else 'ars'
m_len = lambda a, b: math.hypot((b[0] - a[0]) / 1.2 * 1.05, (b[1] - a[1]) / .8 * .68)   # metres on 105 x 68

# ---------- pass outcomes and recipients: the next on-ball action decides ----------
def next_onball(i):
    for e in ev[i + 1:i + 8]:
        if e['type'] in ('Out', 'Offside'): return e
        if e['type'] in ONBALL and e['type'] not in ('Dispossessed',) and 'x' in e: return e
    return None
for i, e in enumerate(ev):
    if e['type'] in PASSLIKE and 'ex' in e:
        n = next_onball(i)
        e['ok'] = bool(n and n['type'] in ONBALL and n['team'] == e['team'] and n['player'] != e['player'] and n['type'] not in ('Blocked Pass',))
        e['rec'] = n['player'] if e['ok'] else None
        if e['type'] == 'Blocked Pass': e['ok'], e['rec'] = False, None
        x0, y0 = e['x'], e['y']
        e['corner'] = (x0 > 118.5 and (y0 < 1.5 or y0 > 78.5))
        e['xt'] = round(xt(e['ex'], e['ey']) - xt(x0, y0), 4) if e['ok'] else 0.0

# ---------- possessions: a new one starts when the other team makes an on-ball action ----------
# A lone clearance, block, touch or save that goes straight back to the attacking side does not end its
# possession; the other team takes over when it controls the ball (a pass, a dribble, a catch, a shot,
# a restart, or a tackle/interception that it follows up with its own action).
CONTROL = PASSLIKE - {'Blocked Pass'} | {'Take On', 'Claim', 'Kickoff'} | SHOTS
BRIEF = {'Clear', 'Ball touch', 'Blocked Pass', 'Tackle', 'Interception', 'Save', 'Punch'}
onb = [e for e in ev if e['type'] in ONBALL and e['team'] and e['type'] != 'Dispossessed']
nxt = {a['i']: b for a, b in zip(onb, onb[1:])}
pid, cur, starts = 0, None, set()
for e in onb:
    if e['team'] == cur: continue
    follow = nxt.get(e['i'])
    if e['type'] in CONTROL or (e['type'] in BRIEF and follow is not None and follow['team'] == e['team']):
        pid += 1; cur = e['team']; starts.add(e['i'])
pid, cur = 0, None
for e in ev:
    if e['i'] in starts: pid += 1; cur = e['team']; e['start'] = True
    e['pos'] = pid; e['pos_team'] = cur
shot_pos = {(e['pos'], e['team']) for e in ev if e['type'] in SHOTS}

# carries implied between receiving a pass and the receiver's next action (Opta does not log them)
carries = []
for i, e in enumerate(ev):
    if e.get('ok') and e.get('rec'):
        n = next((q for q in ev[i + 1:i + 4] if q['type'] in ONBALL and 'x' in q), None)
        if n and n['player'] == e['rec'] and n['team'] == e['team']:
            d = m_len((e['ex'], e['ey']), (n['x'], n['y']))
            if 4 <= d <= 70:
                carries.append({'after': i, 't': n['t'], 'lab': n['lab'], 'team': e['team'], 'player': e['rec'], 'from': [e['ex'], e['ey']], 'to': [n['x'], n['y']],
                                'xt': round(xt(n['x'], n['y']) - xt(e['ex'], e['ey']), 4), 'm': round(d)})
carry_after = {c['after']: c for c in carries}

# ---------- shots ----------
OUT = {'Goal': 'Goal', 'Goal - Header': 'Goal', 'Goal - Volley': 'Goal', 'Penalty - Scored': 'Goal', 'Penalty - Saved': 'Saved', 'Penalty - Missed': 'Off T', 'Shot On Target': 'Saved', 'Shot Off Target': 'Off T',
       'Shot Blocked': 'Blocked', 'Shot Hit Woodwork': 'Post'}
shots = [{'team': e['team'], 'min': e['t'], 'lab': e['lab'], 'player': e['player'], 'xg': round(e['xg'], 3), 'x': e['x'], 'y': e['y'],
          'out': OUT[e['type']], 'body': e['body'], 'kind': e['kind']} for e in ev if e['type'] in SHOTS]

# ---------- goal build-ups ----------
goals = []
for gi, s in enumerate(e for e in ev if e['type'] in SHOTS and OUT[e['type']] == 'Goal'):
    seq = [e for e in ev if e['pos'] == s['pos'] and e['team'] == s['team'] and e['i'] <= s['i'] and e['type'] in ONBALL and 'x' in e]
    rs = [k for k, e in enumerate(seq) if e['type'] in RESTART or e.get('corner')]
    if rs: seq = seq[rs[-1]:]                # a set piece starts the move afresh
    steps = []
    for e in seq:
        if e['type'] in PASSLIKE:
            kind = 'Corner' if e.get('corner') else e['type'] if e['type'] in RESTART else None
            steps.append({'t': e['lab'], 'type': 'Pass', 'player': e['player'], 'num': num.get(e['player']), 'from': [e['x'], e['y']], 'to': [e['ex'], e['ey']],
                          'height': 'High Pass' if e['type'] == 'Cross' else None, 'rec': e['rec'], 'set': kind, 'xt': e['xt'], 'xg': None, 'ok': e['ok']})
            c = carry_after.get(e['i'])
            if c and c['t'] <= s['t']:
                steps.append({'t': c['lab'], 'type': 'Carry', 'player': c['player'], 'num': num.get(c['player']), 'from': c['from'], 'to': c['to'], 'xt': c['xt'], 'xg': None, 'm': c['m']})
        elif e['type'] in SHOTS:
            steps.append({'t': e['lab'], 'type': 'Shot', 'player': e['player'], 'num': num.get(e['player']), 'from': [e['x'], e['y']], 'to': [120.0, round((100 - 50) * .8, 1)],
                          'xt': 0, 'xg': round(e['xg'], 2), 'body': e['body']})
        else:
            steps.append({'t': e['lab'], 'type': e['type'], 'player': e['player'], 'num': num.get(e['player']), 'from': [e['x'], e['y']], 'to': None, 'xt': 0, 'xg': None})
    raw = next(p for p in plays if p.get('scoringPlay') and tmin(p) == s['t'])
    if 'goalPositionY' in raw:       # where it crossed the line: Opta goal-mouth y (0-100 across the pitch width)
        steps[-1]['to'] = [120.0, round((100 - raw['goalPositionY']) * .8, 1)]
    # the official assist (ESPN's goal text) names the last pass when our inference could not
    ka = next((k for k in summ['keyEvents'] if 'Goal' in k.get('type', {}).get('text', '') and k['clock']['displayValue'] == s['lab']), None)
    if ka and 'Assisted by ' in ka['text']:
        who = ka['text'].split('Assisted by ')[1].split(' following')[1 - 1].split(' with')[0].rstrip('.')
        who = SHORT.get(who, who.split()[-1])
        last = next((st for st in reversed(steps) if st['type'] == 'Pass' and st['player'] == who), None)
        if last: last['rec'], last['ok'], last['assist'] = s['player'], True, True
    secs = round((s['t'] - seq[0]['t']) * 60)
    if s['kind'] == 'Penalty':
        # the kick comes minutes after the foul: time the move to the last action before it, and drop the run-up 'carry' to the spot
        while len(steps) > 1 and steps[-2]['type'] == 'Carry' and steps[-2]['t'] == s['lab']: steps.pop(-2)
        pre = [e for e in seq if e['i'] < s['i']]
        secs = round((pre[-1]['t'] - seq[0]['t']) * 60) if pre else 0
    goals.append({'team': s['team'], 'minute': s['lab'].replace("'", ''), 'tmin': s['t'], 'scorer': s['player'], 'xg': round(s['xg'], 2),
                  'pattern': s['kind'], 'secs': secs, 'steps': steps, 'body': s['body']})

# ---------- chances: the completed pass straight before a shot, to the shooter ----------
chances = []
for s in (e for e in ev if e['type'] in SHOTS):
    prev = [e for e in ev[max(0, s['i'] - 6):s['i']] if e['team'] == s['team'] and e['type'] in PASSLIKE and 'ex' in e and e['pos'] == s['pos']]
    if prev and prev[-1].get('rec') == s['player']:
        p = prev[-1]
        chances.append({'min': p['t'], 'team': p['team'], 'player': p['player'], 'from': [p['x'], p['y']], 'to': [p['ex'], p['ey']], 'xg': round(s['xg'], 3),
                        'goal': OUT[s['type']] == 'Goal', 'shooter': s['player'], 'cross': p['type'] == 'Cross', 'set': bool(p.get('corner')) or p['type'] == 'Free Kick'})

# official assists our pass matching missed (a deflection or touch in between)
for g in goals:
    a = next((st for st in g['steps'] if st.get('assist')), None)
    if a and not any(c['goal'] and c['shooter'] == g['scorer'] and abs(c['min'] - g['tmin']) < 1 for c in chances):
        chances.append({'min': round(g['tmin'] - .01, 3), 'team': g['team'], 'player': a['player'], 'from': a['from'], 'to': a['to'], 'xg': g['xg'], 'goal': True,
                        'shooter': g['scorer'], 'cross': a.get('height') == 'High Pass', 'set': a.get('set') in ('Corner', 'Free Kick')})
chances.sort(key=lambda c: c['min'])

# ---------- regains: first open-play action of a possession won from the opponent ----------
wins = []
for e in ev:
    if e.get('start') and e['type'] not in RESTART and not e.get('corner') and e['type'] not in SHOTS and 'x' in e and e['t'] > 0.2:
        if abs(e['x'] - 60) < 1.5 and abs(e['y'] - 40) < 1.5: continue      # kick-offs are not regains
        wins.append({'team': e['team'], 'x': e['x'], 'y': e['y'], 'shot': (e['pos'], e['team']) in shot_pos, 'min': int(e['t']), 'type': e['type'], 'player': e['player'], 'm': round(e['x'] / 1.2 * 1.05)})

# ---------- team numbers ----------
def team_stats(t):
    mine = [e for e in ev if e['team'] == t]
    ps = [e for e in mine if e['type'] in PASSLIKE and 'ex' in e]
    opp_own = [e for e in ev if e['team'] == opp(t) and e['type'] in PASSLIKE and 'x' in e and e['x'] < 72]
    dact = [e for e in mine if e['type'] in ('Tackle', 'Attempted tackle', 'Interception', 'Foul') and 'x' in e and e['x'] > 48]
    sh = [s for s in shots if s['team'] == t]
    long_ = [e for e in ps if m_len((e['x'], e['y']), (e['ex'], e['ey'])) >= 30 and not e.get('corner')]
    fwd = [e for e in ps if e['ok']]
    return {'passes': len(ps), 'completion': round(100 * sum(e['ok'] for e in ps) / len(ps)), 'shots': len(sh),
            'on_target': sum(s['out'] in ('Goal', 'Saved') for s in sh), 'xg': round(sum(s['xg'] for s in sh), 2),
            'ppda': round(len(opp_own) / max(1, len(dact)), 1), 'long': len(long_), 'long_ok': sum(e['ok'] for e in long_),
            'crosses': sum(e['type'] == 'Cross' for e in ps), 'crosses_ok': sum(e['type'] == 'Cross' and e['ok'] for e in ps),
            'final_third': sum(1 for e in fwd if e['ex'] > 80), 'box_entries': sum(1 for e in fwd if e['ex'] > 102 and 18 < e['ey'] < 62 and not (e['x'] > 102 and 18 < e['y'] < 62)),
            'xt': round(sum(e.get('xt', 0) for e in ps) + sum(c['xt'] for c in carries if c['team'] == t), 2)}
stats = {t: team_stats(t) for t in ('ars', 'rma')}
tot = sum(stats[t]['passes'] for t in stats)
for t in stats: stats[t]['share'] = round(100 * stats[t]['passes'] / tot)
# field tilt: share of final-third passes
ft = {t: stats[t]['final_third'] for t in stats}
for t in stats: stats[t]['tilt'] = round(100 * ft[t] / sum(ft.values()))

events = [{'min': e['t'], 'lab': e['lab'], 'team': e['team'], 'kind': 'sub', 'player': e['on'], 'off': e['off']} for e in ev if e['type'] == 'Substitution']
events += [{'min': e['t'], 'lab': e['lab'], 'team': e['team'], 'kind': 'yellow', 'player': e['player']} for e in ev if e['type'] == 'Yellow Card']

open_ps = [e for e in ev if e['type'] in ('Pass', 'Cross') and e.get('ok') and not e.get('corner')]
passes = [[e['t'], e['team'], e['player'], e['rec'], e['x'], e['y'], e['ex'], e['ey']] for e in open_ps]
xta = [[e['t'], e['team'], e['player'], e['xt']] for e in ev if e.get('xt', 0) > 0] + [[c['t'], c['team'], c['player'], c['xt']] for c in carries if c['xt'] > 0]
xta.sort()

# 5-minute momentum: xT per team per bin (for the race chart's background)
END = max(e['t'] for e in ev)
bins = defaultdict(lambda: {'ars': 0.0, 'rma': 0.0})
for m, t, p, v in xta: bins[int(m // 5)][t] += v
momentum = [[k * 5, round(bins[k]['ars'], 3), round(bins[k]['rma'], 3)] for k in range(int(END // 5) + 1)]


# ---------- ball losses: a possession that ends with the other side taking over in open play ----------
by_pos = defaultdict(list)
for e in ev:
    if e['team'] and e['type'] in ONBALL and 'x' in e: by_pos[e['pos']].append(e)
HOW = {'Pass': 'pass cut out', 'Cross': 'cross cleared', 'Blocked Pass': 'pass blocked', 'Ball touch': 'lost control', 'Take On': 'lost it taking on his man',
       'Dispossessed': 'tackled', 'Clear': 'clearance picked up', 'Free Kick': 'free kick lost', 'Throw In': 'throw lost', 'Goal Kick': 'goal kick lost',
       'Tackle': 'tackle ran loose', 'Interception': 'interception ran loose', 'Save': 'save ran loose', 'Punch': 'punch picked up'}
losses = []
for e in ev:
    if not e.get('start') or e['type'] in RESTART or e.get('corner') or 'x' not in e: continue
    prevp = by_pos.get(e['pos'] - 1, [])
    if not prevp or prevp[0]['team'] == e['team']: continue
    A = prevp[0]['team']; mine = [q for q in prevp if q['team'] == A]
    last = mine[-1]
    if last['type'] in SHOTS: continue
    nxtp = [q for q in by_pos.get(e['pos'], []) if q['team'] == e['team']]
    shot = next((q for q in nxtp if q['type'] in SHOTS), None)
    upto = nxtp[:nxtp.index(shot) + 1] if shot else nxtp
    path = []
    for q in upto:
        path.append([q['x'], q['y']])
        if 'ex' in q and q['type'] not in SHOTS: path.append([q['ex'], q['ey']])
    losses.append({'t': e['t'], 'lab': e['lab'], 'team': A, 'player': last['player'], 'how': HOW.get(last['type'], last['type'].lower()),
                   'x': last['x'], 'y': last['y'], 'winner': e['player'], 'wtype': e['type'], 'wx': e['x'], 'wy': e['y'],
                   'shot': bool(shot), 'goal': bool(shot and OUT[shot['type']] == 'Goal'), 'xg': round(shot['xg'], 3) if shot else 0,
                   'secs': round((shot['t'] - e['t']) * 60) if shot else round((upto[-1]['t'] - e['t']) * 60), 'shooter': shot['player'] if shot else None,
                   'path': path[:40], 'm': round(last['x'] / 1.2 * 1.05)})

# defensive actions (for pressure) and every attempted pass (for PPDA)
DEF = ('Tackle', 'Attempted tackle', 'Interception', 'Foul')
defs = [[e['t'], e['team'], e['type'], e['x'], e['y'], e['player']] for e in ev if e['type'] in DEF and 'x' in e and e['team']]
allp = [[e['t'], e['team'], e['x']] for e in ev if e['type'] in PASSLIKE and 'x' in e]
crosses = [[e['t'], e['team'], e['player'], e['x'], e['y'], e['ex'], e['ey'], int(e['ok'])] for e in ev if e['type'] == 'Cross' and 'ex' in e]

# ---------- the wardrobe: line-ups with each player's numbers ----------
subs = {e['on']: e for e in ev if e['type'] == 'Substitution'}
offs = {e['off']: e for e in ev if e['type'] == 'Substitution'}
assists = {st['player'] for g in goals for st in g['steps'] if st.get('assist')}
prog = lambda e: e.get('ok') and (e['ex'] - e['x']) / 1.2 * 1.05 >= 10 and e['ex'] > 48
players = []
for r in summ['rosters']:
    t = TEAM[r['team']['id']]
    for a in r['roster']:
        nm_ = name[a['athlete']['id']]; on = 0.0 if a.get('starter') else (subs[nm_]['t'] if nm_ in subs else None)
        off = offs[nm_]['t'] if nm_ in offs else END
        mine = [e for e in ev if e['team'] == t and e['player'] == nm_]
        tch = [e for e in mine if e['type'] in ONBALL and 'x' in e]
        ps = [e for e in mine if e['type'] in PASSLIKE and 'ex' in e]
        sh = [x for x in shots if x['player'] == nm_ and x['team'] == t]
        h1 = L1
        mins = 0 if on is None else round(((min(off, h1) - min(on, h1)) * 60 + max(0, off - max(on, h1)) * 60) / 60 if True else 0)
        players.append({'team': t, 'name': nm_, 'full': a['athlete']['displayName'], 'num': int(a['jersey']), 'pos': a.get('position', {}).get('abbreviation'),
                        'posName': a.get('position', {}).get('displayName'), 'starter': bool(a.get('starter')), 'on': on, 'off': offs[nm_]['t'] if nm_ in offs else None,
                        'onLab': subs[nm_]['lab'] if nm_ in subs else None, 'offLab': offs[nm_]['lab'] if nm_ in offs else None,
                        'for': subs[nm_]['off'] if nm_ in subs else None, 'by': offs[nm_]['on'] if nm_ in offs else None,
                        'mins': mins, 'touches': len(tch), 'passes': len(ps), 'comp': sum(1 for e in ps if e['ok']), 'prog': sum(1 for e in ps if prog(e)),
                        'xt': round(sum(v for m, tt, pp, v in xta if tt == t and pp == nm_), 2), 'shots': len(sh), 'xg': round(sum(x['xg'] for x in sh), 2),
                        'goals': sum(1 for x in sh if x['out'] == 'Goal'), 'assists': int(nm_ in assists),
                        'regains': sum(1 for w in wins if w['team'] == t and w['player'] == nm_), 'lost': sum(1 for l in losses if l['team'] == t and l['player'] == nm_),
                        'def': sum(1 for d in defs if d[1] == t and d[5] == nm_),
                        'ax': round(statistics.mean(e['x'] for e in tch), 1) if tch else None, 'ay': round(statistics.mean(e['y'] for e in tch), 1) if tch else None})
kits = {TEAM[r['team']['id']]: {'type': r['uniform']['type'], 'color': '#' + r['uniform']['color'], 'alt': '#' + r['uniform'].get('alternateColor', 'ffffff')} for r in summ['rosters']}
forms = {TEAM[r['team']['id']]: r.get('formation') for r in summ['rosters']}
xi = {t: {'formation': next(l['formation'] for l in json.load(open(D / 'lineups.json'))['response'] if l['team']['name'][:3].lower() == CFG['lineup_prefix'][t]) if (D / 'lineups.json').exists() else '',
          'players': sorted(starters[t], key=lambda p: p['place'])} for t in ('ars', 'rma')}
out = {'passes': passes, 'xta': xta, 'nums': num, 'xi': xi, 'losses': losses, 'defs': defs, 'allp': allp, 'crosses': crosses, 'players': players, 'kits': kits, 'forms': forms, 'goals': goals, 'shots': shots, 'chances': chances, 'wins': wins, 'stats': stats,
       'events': events, 'momentum': momentum,
       'match': {'id': EV, **CFG['match'],
                 'h1': round(L1, 2), 'end': round(END + .3, 2)}}
json.dump(out, open(CFG['out'], 'w'), ensure_ascii=False, separators=(',', ':'))

if __name__ == '__main__':
    print('H1 length', round(L1, 2), 'end', round(END, 2), 'events', len(ev))
    for t in stats: print(t, stats[t])
    for g in goals:
        print(g['minute'], g['scorer'], g['pattern'], g['secs'], 's', len(g['steps']), 'steps, xT', round(sum(s['xt'] for s in g['steps']), 3))
        for s in g['steps']: print('    ', s['t'], s['type'], s['player'], '->', s.get('rec'), s.get('set') or '', s.get('m') or '', s['from'], s['to'], s['xt'])
    import pandas as pd
    w = pd.DataFrame(wins); print(w.groupby('team').agg(n=('x', 'size'), med_m=('m', 'median'), shots=('shot', 'sum')))
    c = pd.DataFrame(chances); print(c.groupby('team').agg(n=('xg', 'size'), xg=('xg', 'sum'), crosses=('cross', 'sum'), sets=('set', 'sum')))
    print(pd.DataFrame(xta, columns=['m', 't', 'p', 'v']).groupby(['t', 'p']).v.sum().sort_values(ascending=False).groupby(level=0).head(5).round(3))
    print('momentum', momentum)
    print('carries', len(carries), sorted(carries, key=lambda c: -c['m'])[:5])

# events with pass outcomes and inferred carries, for the VAEP ratings (models.py)
json.dump({'ev': ev, 'carries': carries, 'L1': L1}, open(D / 'actions_src.json', 'w'), ensure_ascii=False)

# ---------- tactical measures for the five-question chapters ----------
# Event data shows the ball, not the players, so shape and rest defence are measured through ball events
# (where each side defended, where the other side got through) and labelled as estimates on the page.
MX, MY = 105 / 120, 68 / 80                      # pitch units to metres
half_of = lambda t: 1 if t <= L1 else 2
def iqr(a):
    a = sorted(a); n = len(a)
    return round((a[int(n * .75)] - a[int(n * .25)]), 1) if n > 3 else None
tac = {}
own = [e for e in ev if e.get('team') in ('ars', 'rma') and 'x' in e]
# pressing: time from losing the ball to winning it back, and what the opponent did just before each high regain
starts_by_team = {t: sorted(e['t'] for e in ev if e.get('start') and e['team'] == t) for t in ('ars', 'rma')}
regain = {}
for t in ('ars', 'rma'):
    secs = {1: [], 2: []}
    for e in ev:
        if e.get('start') and e['team'] == opp(t) and e['t'] > 0:
            nxt_own = next((s for s in starts_by_team[t] if s > e['t']), None)
            if nxt_own is not None and half_of(nxt_own) == half_of(e['t']): secs[half_of(e['t'])].append((nxt_own - e['t']) * 60)
    regain[t] = {h: round(statistics.median(v)) if v else None for h, v in secs.items()}
trig = {'ars': Counter(), 'rma': Counter()}
for i, e in enumerate(ev):
    if not (e.get('start') and e['team'] in ('ars', 'rma') and 'x' in e and e['x'] >= 60): continue   # won in the opponent's half
    prev = next((q for q in reversed(ev[max(0, i - 4):i]) if q.get('team') == opp(e['team']) and q['type'] in ONBALL and 'x' in q), None)
    if not prev: continue
    if prev['type'] in ('Ball touch', 'Dispossessed'): k = 'poor touch'
    elif prev['type'] in PASSLIKE and 'ex' in prev:
        d = m_len((prev['x'], prev['y']), (prev['ex'], prev['ey']))
        if d >= 30: k = 'long ball'
        elif prev['ex'] < prev['x'] - 2: k = 'pass backwards'
        elif prev['ey'] < 16 or prev['ey'] > 64: k = 'pass to the touchline'
        else: k = 'pass forwards or square'
    elif prev['type'] == 'Take On': k = 'dribble'
    else: k = {'Clear': 'clearance', 'Tackle': 'lost a duel', 'Interception': 'lost a duel', 'Save': 'clearance', 'Punch': 'clearance', 'Claim': 'clearance', 'Blocked Pass': 'blocked pass'}.get(prev['type'], prev['type'].lower())
    trig[e['team']][k] += 1
tac['press'] = {t: {'regain_s': regain[t], 'triggers': trig[t].most_common()} for t in ('ars', 'rma')}
# width: horizontal spread of touches in possession, and switches of play
tac['width'] = {}
for t in ('ars', 'rma'):
    tt = [e for e in own if e['team'] == t and e['type'] in ONBALL and e.get('pos_team') == t]
    sw = [e for e in ev if e.get('team') == t and e['type'] in PASSLIKE and e.get('ok') and 'ex' in e and abs(e['ey'] - e['y']) * MY >= 30 and e['type'] != 'Throw In' and not e.get('corner') and e['x'] < 102]
    tac['width'][t] = {'spread': {h: iqr([e['y'] * MY for e in tt if half_of(e['t']) == h]) for h in (1, 2)},
                       'switches': {h: sum(1 for e in sw if half_of(e['t']) == h) for h in (1, 2)},
                       'switch_list': [[e['lab'], e['player'], e['rec'], round(e['x'], 1), round(e['y'], 1), round(e['ex'], 1), round(e['ey'], 1)] for e in sw]}
# through the lines: progressive carries and receptions between the lines (in front of the box, inside the width of it)
tac['lines'] = {}
for t in ('ars', 'rma'):
    pc = [c for c in carries if c['team'] == t and (c['to'][0] - c['from'][0]) * MX >= 10 and c['to'][0] >= 60]
    btw = [e for e in ev if e.get('team') == t and e['type'] in PASSLIKE and e.get('ok') and 'ex' in e and 80 <= e['ex'] < 102 and 18 <= e['ey'] <= 62 and e['x'] < e['ex']]
    tac['lines'][t] = {'prog_carries': len(pc), 'between': len(btw), 'between_h': {h: sum(1 for e in btw if half_of(e['t']) == h) for h in (1, 2)},
                       'between_who': Counter(e['rec'] for e in btw).most_common(4)}
# defensive shape from defensive actions: how tall and how wide the area each side defended, per half
DEFT = {'Tackle', 'Interception', 'Clear', 'Attempted tackle', 'Foul', 'Blocked Pass'}
tac['shape'] = {}
for t in ('ars', 'rma'):
    da = [e for e in own if e['team'] == t and e['type'] in DEFT]
    tac['shape'][t] = {h: {'depth': iqr([e['x'] * MX for e in da if half_of(e['t']) == h]), 'width': iqr([e['y'] * MY for e in da if half_of(e['t']) == h]),
                           'n': sum(1 for e in da if half_of(e['t']) == h)} for h in (1, 2)}
    # exposed areas: where the opponent got into the final third, by lane (lanes from the attacker's view)
    ent = [e for e in ev if e.get('team') == opp(t) and e['type'] in PASSLIKE and e.get('ok') and 'ex' in e and e['x'] < 80 <= e['ex']]
    tac['shape'][t]['conceded_entries'] = dict(Counter(['left', 'centre', 'right'][min(2, int(e['ey'] / (80 / 3)))] for e in ent))
    tac['shape'][t]['conceded_shots'] = dict(Counter(['left', 'centre', 'right'][min(2, int(s_['y'] / (80 / 3)))] for s_ in out['shots'] if s_['team'] == opp(t)))
# rest defence: after a loss in the attacking half, how often and how fast the other side reached the box or a shot
tac['rest'] = {}
for t in ('ars', 'rma'):
    rows = []
    for l in out['losses']:
        if l['team'] != t or l['x'] < 60: continue
        rows.append(l)
    fast_shot = [l for l in rows if l['shot'] and l['secs'] is not None and l['secs'] <= 20]
    tac['rest'][t] = {'high_losses': len(rows), 'shots_20s': len(fast_shot), 'goals_20s': sum(1 for l in fast_shot if l['goal']),
                      'list': [[l['lab'], l['player'], l['secs'], l['goal']] for l in fast_shot]}
out['tac'] = tac
json.dump(out, open(CFG['out'], 'w'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps(tac, ensure_ascii=False, default=str)[:4000])
