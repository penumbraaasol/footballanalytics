"""Build data/clasico_2016.json for the analysis page from StatsBomb Open Data
(match 267533, Barcelona 1-2 Real Madrid, 2 Apr 2016) and Karun Singh's open xT grid."""
import json, math, warnings
import numpy as np, pandas as pd
from statsbombpy import sb
warnings.filterwarnings('ignore')
MID = 267533
from pathlib import Path
import urllib.request
Path('data').mkdir(exist_ok=True)
if not Path(f'data/ev_{MID}.pkl').exists():                # StatsBomb Open Data, fetched once
    sb.events(match_id=MID).to_pickle(f'data/ev_{MID}.pkl')
if not Path('data/xt_12x8.json').exists():                 # Karun Singh's open Expected Threat grid
    urllib.request.urlretrieve('https://karun.in/blog/data/open_xt_12x8_v1.json', 'data/xt_12x8.json')
ev = pd.read_pickle(f'data/ev_{MID}.pkl').sort_values('index').reset_index(drop=True)
XT = np.array(json.load(open('data/xt_12x8.json')))      # 8 rows (y) x 12 cols (x)
def xt(loc):
    x, y = loc[0], loc[1]
    return XT[min(7, int(y / 80 * 8)), min(11, int(x / 120 * 12))]
SHORT = {'Cristiano Ronaldo dos Santos Aveiro': 'Ronaldo', 'Lionel Andrés Messi Cuccittini': 'Messi', 'Neymar da Silva Santos Junior': 'Neymar',
 'Luis Alberto Suárez Díaz': 'Suárez', 'Andrés Iniesta Luján': 'Iniesta', 'Sergio Busquets i Burgos': 'Busquets', 'Ivan Rakitić': 'Rakitić',
 'Daniel Alves da Silva': 'Alves', 'Gerard Piqué Bernabéu': 'Piqué', 'Javier Alejandro Mascherano': 'Mascherano', 'Jordi Alba Ramos': 'Alba',
 'Claudio Andrés Bravo Muñoz': 'Bravo', 'Arda Turan': 'Arda', 'Keylor Navas Gamboa': 'Navas', 'Daniel Carvajal Ramos': 'Carvajal',
 'Sergio Ramos García': 'Ramos', 'Kléper Laveran Lima Ferreira': 'Pepe', 'Marcelo Vieira da Silva Júnior': 'Marcelo',
 'Carlos Henrique Casimiro': 'Casemiro', 'Luka Modrić': 'Modrić', 'Toni Kroos': 'Kroos', 'Gareth Frank Bale': 'Bale',
 'Karim Benzema': 'Benzema', 'Jesé Rodríguez Ruiz': 'Jesé', 'Lucas Vázquez Iglesias': 'Lucas Vázquez'}
nm = lambda p: SHORT.get(p, p) if isinstance(p, str) else None
r1 = lambda v: round(float(v), 1)
T = {'Barcelona': 'fcb', 'Real Madrid': 'rma'}

# shirt numbers and starting XI
lu = sb.lineups(match_id=MID)
num = {}
for team, df in lu.items():
    for _, p in df.iterrows(): num[p.player_name] = int(p.jersey_number)
xi = {}
for _, e in ev[ev.type == 'Starting XI'].iterrows():
    xi[T[e.team]] = {'formation': str(e.tactics['formation']),
                     'players': [{'name': nm(p['player']['name']), 'pos': p['position']['name'], 'num': p['jersey_number']} for p in e.tactics['lineup']]}

# xT added per successful pass/carry
def added(e):
    if e.type == 'Pass' and pd.isna(e.pass_outcome) and isinstance(e.pass_end_location, list): return xt(e.pass_end_location) - xt(e.location)
    if e.type == 'Carry' and isinstance(e.carry_end_location, list): return xt(e.carry_end_location) - xt(e.location)
    return 0.0
ev['xt'] = ev.apply(added, axis=1)

# goal build-ups: on-ball actions of the scoring possession
goals = []
for _, s in ev[(ev.type == 'Shot') & (ev.shot_outcome == 'Goal')].iterrows():
    p = ev[(ev.possession == s.possession) & (ev.team == s.team) & ev.type.isin(['Pass', 'Carry', 'Shot', 'Ball Recovery', 'Interception', 'Dribble'])]
    p = p[p['index'] <= s['index']]
    steps = []
    for _, e in p.iterrows():
        end = e.pass_end_location if e.type == 'Pass' else e.carry_end_location if e.type == 'Carry' else e.shot_end_location if e.type == 'Shot' else None
        if e.type == 'Carry' and math.dist(e.location, end) < 3: continue   # skip tiny touches
        steps.append({'t': f"{e.minute}:{e.second:02d}", 'type': e.type, 'player': nm(e.player), 'num': num.get(e.player),
                      'from': [r1(v) for v in e.location[:2]], 'to': [r1(v) for v in end[:2]] if isinstance(end, list) else None,
                      'height': e.pass_height if e.type == 'Pass' else None, 'rec': nm(e.pass_recipient) if e.type == 'Pass' else None, 'set': e.pass_type if e.type == 'Pass' and isinstance(e.pass_type, str) else None,
                      'xt': round(float(e.xt), 3), 'xg': round(float(e.shot_statsbomb_xg), 2) if e.type == 'Shot' else None})
    first, last = p.iloc[0], s
    secs = (last.minute * 60 + last.second) - (first.minute * 60 + first.second)
    goals.append({'team': T[s.team], 'minute': int(s.minute) + 1, 'scorer': nm(s.player), 'xg': round(float(s.shot_statsbomb_xg), 2),
                  'pattern': s.play_pattern, 'secs': int(secs), 'steps': steps})

# shots + xG race
shots = [{'team': T[e.team], 'min': round(e.minute + e.second / 60, 2), 'player': nm(e.player), 'xg': round(float(e.shot_statsbomb_xg), 3),
          'x': r1(e.location[0]), 'y': r1(e.location[1]), 'out': e.shot_outcome, 'body': e.shot_body_part, 'kind': e.shot_type}
         for _, e in ev[ev.type == 'Shot'].iterrows()]

# chances created: passes that led to a shot
sx = ev[ev.type == 'Shot'].set_index('id')
chances = []
for _, e in ev[(ev.type == 'Pass') & ev.pass_assisted_shot_id.notna()].iterrows():
    s = sx.loc[e.pass_assisted_shot_id]
    chances.append({'min': round(e.minute + e.second / 60, 2), 'team': T[e.team], 'player': nm(e.player), 'from': [r1(v) for v in e.location[:2]], 'to': [r1(v) for v in e.pass_end_location[:2]],
                    'xg': round(float(s.shot_statsbomb_xg), 3), 'goal': s.shot_outcome == 'Goal', 'shooter': nm(s.player), 'cross': bool(e.pass_cross == True),
                    'set': isinstance(e.pass_type, str) and e.pass_type in ('Corner', 'Free Kick')})

# passing networks: completed passes between starters before the team's first substitution
nets = {}
for team, code in T.items():
    cut = ev[(ev.team == team) & (ev.type == 'Substitution')]['index'].min()
    p = ev[(ev.team == team) & (ev.type == 'Pass') & ev.pass_outcome.isna() & (ev['index'] < cut) & ev.pass_recipient.notna()]
    p = p[~p.pass_type.isin(['Corner', 'Free Kick', 'Throw-in', 'Goal Kick', 'Kick Off'])]
    rec = ev[(ev.team == team) & (ev.type == 'Ball Receipt*') & (ev['index'] < cut)]
    pos = {}
    for pl in set(p.player) | set(p.pass_recipient):
        locs = list(p[p.player == pl].location) + list(rec[rec.player == pl].location)
        if locs: pos[pl] = [r1(np.mean([l[0] for l in locs])), r1(np.mean([l[1] for l in locs])), int((p.player == pl).sum())]
    pairs = p.groupby(['player', 'pass_recipient']).size()
    links = {}
    for (a, b), n in pairs.items():
        k = tuple(sorted([a, b])); links[k] = links.get(k, 0) + int(n)
    nets[code] = {'until': int(ev.loc[ev['index'] == cut, 'minute'].iloc[0]),
                  'nodes': [{'name': nm(k), 'num': num.get(k), 'x': v[0], 'y': v[1], 'passes': v[2]} for k, v in pos.items()],
                  'links': [{'a': nm(a), 'b': nm(b), 'n': n} for (a, b), n in links.items() if n >= 3]}

# ball-winning: where each side won the ball, and which wins led to a shot within that possession
wins = []
shot_pos = set(ev[ev.type == 'Shot'].possession)
for _, e in ev[ev.type.isin(['Ball Recovery', 'Interception']) | ((ev.type == 'Duel') & (ev.duel_type == 'Tackle') & ev.duel_outcome.isin(['Won', 'Success In Play', 'Success Out']))].iterrows():
    if e.type == 'Ball Recovery' and e.get('ball_recovery_recovery_failure') == True: continue
    if e.type == 'Interception' and e.interception_outcome in ('Lost In Play', 'Lost Out'): continue
    nxt = ev[(ev['index'] > e['index'])].head(1)
    led = bool(len(nxt) and nxt.possession.iloc[0] in shot_pos and nxt.possession_team.iloc[0] == e.team)
    wins.append({'team': T[e.team], 'x': r1(e.location[0]), 'y': r1(e.location[1]), 'shot': led, 'min': int(e.minute)})

# team numbers
def team_stats(team):
    t = ev[ev.team == team]; o = ev[ev.team != team]
    passes = t[t.type == 'Pass']; comp = passes.pass_outcome.isna().sum()
    opp_pass_own = o[(o.type == 'Pass') & o.location.apply(lambda l: isinstance(l, list) and l[0] < 72)]     # opponent passes in their own 60%
    def_act = t[t.type.isin(['Interception', 'Foul Committed']) | ((t.type == 'Duel') & (t.duel_type == 'Tackle'))]
    def_act = def_act[def_act.location.apply(lambda l: isinstance(l, list) and l[0] > 48)]
    sh = t[t.type == 'Shot']
    return {'passes': int(len(passes)), 'completion': round(100 * comp / len(passes)), 'shots': int(len(sh)),
            'on_target': int(sh.shot_outcome.isin(['Goal', 'Saved']).sum()), 'xg': round(float(sh.shot_statsbomb_xg.sum()), 2),
            'ppda': round(len(opp_pass_own) / max(1, len(def_act)), 1),
            'counters': int(t[t.play_pattern == 'From Counter'].possession.nunique()),
            'xt': round(float(t.xt.sum()), 2)}
tp = ev[ev.type == 'Pass'].groupby('team').size()
stats = {T[k]: team_stats(k) for k in T}
for k in T: stats[T[k]]['share'] = round(100 * tp[k] / tp.sum())

# who moved Madrid up the pitch: xT added by player
cre = ev[(ev.team == 'Real Madrid') & (ev.xt > 0)].groupby('player').xt.sum().sort_values(ascending=False)
creators = [{'player': nm(p), 'xt': round(float(v), 3)} for p, v in cre.head(8).items()]
creb = ev[(ev.team == 'Barcelona') & (ev.xt > 0)].groupby('player').xt.sum().sort_values(ascending=False)
creators_b = [{'player': nm(p), 'xt': round(float(v), 3)} for p, v in creb.head(8).items()]

events = [{'min': int(e.minute) + 1, 'team': T[e.team], 'kind': 'red', 'player': nm(e.player)} for _, e in ev[(ev.foul_committed_card == 'Second Yellow') | (ev.bad_behaviour_card == 'Red Card')].iterrows()]
events += [{'min': int(e.minute) + 1, 'team': T[e.team], 'kind': 'sub', 'player': nm(e.substitution_replacement), 'off': nm(e.player)} for _, e in ev[ev.type == 'Substitution'].iterrows()]

# every completed open-play pass (for time-windowed networks) and every positive xT action (for the running xT table)
op = ev[(ev.type == 'Pass') & ev.pass_outcome.isna() & ev.pass_recipient.notna() & ~ev.pass_type.isin(['Corner', 'Free Kick', 'Throw-in', 'Goal Kick', 'Kick Off'])]
passes = [[round(e.minute + e.second / 60, 2), T[e.team], nm(e.player), nm(e.pass_recipient), r1(e.location[0]), r1(e.location[1]), r1(e.pass_end_location[0]), r1(e.pass_end_location[1])] for _, e in op.iterrows()]
xta = [[round(e.minute + e.second / 60, 2), T[e.team], nm(e.player), round(float(e.xt), 4)] for _, e in ev[ev.xt > 0].iterrows()]
nums = {nm(k): v for k, v in num.items()}
out = {'passes': passes, 'xta': xta, 'nums': nums, 'match': {'id': MID, 'date': '2016-04-02', 'home': 'Barcelona', 'away': 'Real Madrid', 'score': [1, 2], 'venue': 'Camp Nou', 'competition': 'La Liga 2015/16, matchday 31'},
       'xi': xi, 'goals': goals, 'shots': shots, 'chances': chances, 'nets': nets, 'wins': wins, 'stats': stats,
       'creators': {'rma': creators, 'fcb': creators_b}, 'events': events}
json.dump(out, open('data/clasico_2016.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps(stats, indent=0)); print(xi['rma']['formation'], xi['fcb']['formation'])
for g in goals: print(g['minute'], g['scorer'], g['pattern'], g['secs'], 's', len(g['steps']), 'steps', 'xT', round(sum(s['xt'] for s in g['steps']), 3))
print('creators', creators); print('creators fcb', creators_b)
print({k: (v['until'], len(v['nodes']), sorted(v['links'], key=lambda l: -l['n'])[:4]) for k, v in nets.items()})
w = pd.DataFrame(wins); print(w.groupby('team').agg(n=('x', 'size'), med_x=('x', 'median'), shots=('shot', 'sum')))
print('events', events)
c = pd.DataFrame(chances); print(c.groupby('team').agg(n=('xg', 'size'), xg=('xg', 'sum'), crosses=('cross', 'sum')))
