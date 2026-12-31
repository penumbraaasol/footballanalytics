"""Our own xG model and VAEP action values, trained on StatsBomb open data, applied to Argentina 3-3 France.

    python ../arsenal-real-madrid-2026/fetch_sb.py   # once: training matches into data/sb/
    python build.py     # writes <dir>/actions_src.json
    python models.py    # -> the config's models file

xG: an XGBoost classifier on shot distance and angle (metres), header or not, and the situation
(open play, corner, other set piece, fast break). Those are the inputs every event feed gives, so the
model can be applied to this match. Penalties and direct free kicks are left out. Tested on matches
held out from training, against StatsBomb's own xG on the same shots.

VAEP (Decroos et al., 2019, via socceraction): two XGBoost models estimate, before and after every
action, the chance that the acting team scores and concedes within the next ten actions. An action's
value is the change in (scoring - conceding). The match events are converted to SPADL, socceraction's
common action format, with the inferred pass outcomes and carries from build.py.
"""
import json, sys, math, warnings
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
import socceraction.spadl as spadl
from socceraction.vaep import VAEP

warnings.filterwarnings('ignore')
SB = Path('data/sb')
GOAL_HALF = 7.32 / 2

# ---------------------------------------------------------------- xG
def shot_features(df):
    """df has x, y in the 120 x 80 frame (attacking towards x = 120), body, situation."""
    dx = (120 - df.x) * 105 / 120; dy = (40 - df.y) * 68 / 80
    f = pd.DataFrame(index=df.index)
    f['distance'] = np.hypot(dx, dy)
    a1 = np.arctan2(dy + GOAL_HALF, dx); a2 = np.arctan2(dy - GOAL_HALF, dx)
    f['angle'] = np.abs(a1 - a2)
    f['header'] = (df.body == 'Head').astype(int)
    f['corner'] = (df.situation == 'From Corner').astype(int)
    f['set_piece'] = (df.situation == 'Set Piece').astype(int)
    f['fast_break'] = (df.situation == 'Fast Break').astype(int)
    return f

shots = duckdb.sql(f"""
    select s.*, g.competition_id, g.season_id from read_parquet('{SB}/shots/*.parquet') s
    join read_parquet('{SB}/games.parquet') g using (game_id)
    where situation not in ('Penalty', 'Free Kick')""").df()
X, y = shot_features(shots), shots.goal.values
tr, te = next(GroupShuffleSplit(n_splits=1, test_size=.2, random_state=7).split(X, y, shots.game_id))
params = dict(n_estimators=400, learning_rate=.03, max_depth=3, subsample=.8, colsample_bytree=.9, min_child_weight=5,
              monotone_constraints='(-1,1,0,0,0,0)', eval_metric='logloss', random_state=7)
m = xgb.XGBClassifier(**params).fit(X.iloc[tr], y[tr])
p = m.predict_proba(X.iloc[te])[:, 1]; sbx = shots.sb_xg.values[te]
test = {'shots': int(len(te)), 'goals': int(y[te].sum()), 'train_shots': int(len(tr)), 'matches': int(shots.game_id.nunique()),
        'ours': {'logloss': round(log_loss(y[te], p), 4), 'auc': round(roc_auc_score(y[te], p), 3), 'brier': round(brier_score_loss(y[te], p), 4)},
        'statsbomb': {'logloss': round(log_loss(y[te], sbx), 4), 'auc': round(roc_auc_score(y[te], sbx), 3), 'brier': round(brier_score_loss(y[te], sbx), 4)}}
# calibration on the held-out shots: ten bins by predicted xG
cal = pd.DataFrame({'p': p, 'y': y[te]}); cal['bin'] = pd.qcut(cal.p, 10, labels=False, duplicates='drop')
test['calibration'] = [[round(g.p.mean(), 3), round(g.y.mean(), 3), int(len(g))] for _, g in cal.groupby('bin')]
print('xG test', test)
xg_model = xgb.XGBClassifier(**params).fit(X, y)          # final model on every shot

# apply to the match; break each prediction into steps (log-odds contributions, applied in a fixed order)
CFG = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'match.json'))
D = json.load(open(CFG['out']))
ms = pd.DataFrame(D['shots'])
ms['body'] = ms.body.map(lambda b: 'Head' if b == 'Header' else b)
ms['situation'] = ms.kind
MX = shot_features(ms)
contrib = xg_model.get_booster().predict(xgb.DMatrix(MX), pred_contribs=True)
names = list(MX.columns)
sig = lambda z: 1 / (1 + math.exp(-z))
match_shots = []
for i, r in ms.iterrows():
    c = dict(zip(names + ['bias'], contrib[i]))
    groups = [('Distance', c['distance']), ('Angle', c['angle']), ('Foot or head', c['header']),
              ('Situation', c['corner'] + c['set_piece'] + c['fast_break'])]
    z = float(c['bias']); steps = [['Average shot', round(sig(z), 3)]]
    for nm, v in groups:
        z += float(v); steps.append([nm, round(sig(z), 3)])
    match_shots.append({'i': int(i), 'ours': steps[-1][1], 'opta': float(r.xg) if r.xg else None, 'distance': round(float(MX.distance[i]), 1),
                        'angle': round(math.degrees(float(MX.angle[i])), 1), 'steps': steps})
PEN = 0.76   # average conversion of a penalty; the open-play model does not cover them
for sh, (_, r) in zip(match_shots, ms.iterrows()):
    if r.kind == 'Penalty': sh['ours'] = PEN; sh['steps'] = [['Penalty', PEN]]
if not any(s['xg'] for s in D['shots']):
    # the feed carries no per-shot xG for this match: use our model's values everywhere on the page
    for sh, s in zip(match_shots, D['shots']): s['xg'] = sh['ours']; sh['opta'] = None
    for g in D['goals']:
        g['xg'] = next(s['xg'] for s in D['shots'] if s['out'] == 'Goal' and s['player'] == g['scorer'] and s['lab'].rstrip("'") == g['minute'])
        for st_ in g['steps']:
            if st_.get('xg') is not None: st_['xg'] = g['xg']
    for c in D.get('chances', []):
        c['xg'] = next((s['xg'] for s in D['shots'] if abs(s['min'] - c['min']) < 0.2 and s['player'] == c['shooter']), c['xg'])
    for l in D.get('losses', []):
        if l.get('shot') and l.get('shooter'):
            at = l['t'] + l['secs'] / 60
            l['xg'] = min((s for s in D['shots'] if s['player'] == l['shooter'] and s['team'] != l['team']), key=lambda s: abs(s['min'] - at))['xg']
    for p in D.get('players', []): p['xg'] = round(sum(s['xg'] for s in D['shots'] if s['team'] == p['team'] and s['player'] == p['name']), 2)
    for t in ('ars', 'rma'): D['stats'][t]['xg'] = round(sum(s['xg'] for s in D['shots'] if s['team'] == t), 2)
    D['match']['xg_source'] = 'ours'
    Path(CFG['out']).write_text(json.dumps(D, ensure_ascii=False, separators=(',', ':')))
for t in ('ars', 'rma'):
    print(t, 'xG ours', round(sum(s['ours'] for s, (_, r) in zip(match_shots, ms.iterrows()) if r.team == t), 2),
          'feed', round(ms[ms.team == t].xg.sum(), 2))

# ---------------------------------------------------------------- VAEP
games = pd.read_parquet(SB / 'games.parquet').set_index('game_id')
have = {int(p.stem) for p in (SB / 'actions').glob('*.parquet')}
games = games.loc[sorted(have & set(games.index))]
vaep = VAEP(nb_prev_actions=3)
held = set(games.sample(frac=.15, random_state=7).index)        # whole matches kept out of training for the check
Xs, Ys, Xh, Yh = [], [], [], []
for gid, g in games.iterrows():
    a = pd.read_parquet(SB / 'actions' / f'{gid}.parquet')
    g = g.copy(); g['game_id'] = gid
    (Xh if gid in held else Xs).append(vaep.compute_features(g, a)); (Yh if gid in held else Ys).append(vaep.compute_labels(g, a))
VX, VY = pd.concat(Xs, ignore_index=True), pd.concat(Ys, ignore_index=True)
HX, HY = pd.concat(Xh, ignore_index=True), pd.concat(Yh, ignore_index=True)
print('VAEP training actions', len(VX), 'held out', len(HX))
vaep.fit(VX, VY, learner='xgboost', val_size=.15, tree_params=dict(n_estimators=200, max_depth=4, learning_rate=.08),
         fit_params=dict(verbose=False))
vaep_eval = {k: {'auc': round(float(v['auroc']), 3), 'brier': round(float(v['brier']), 4)} for k, v in vaep.score(HX, HY).items()}
vaep_eval['held_matches'] = len(held)
print('VAEP on held-out matches', vaep_eval)

# ---- the match in SPADL
src = json.load(open(Path(CFG['dir']) / 'actions_src.json')); ev, carries, L1 = src['ev'], src['carries'], src['L1']
T = spadl.config
AT = {n: i for i, n in enumerate(T.actiontypes)}; RS = {n: i for i, n in enumerate(T.results)}; BP = {n: i for i, n in enumerate(T.bodyparts)}
TEAM_ID = {v: int(k) for k, v in CFG['teams'].items()}; HOME = TEAM_ID['ars']
players = sorted({e['player'] for e in ev if e.get('player')} | {c['player'] for c in carries})
PID = {p: k + 1 for k, p in enumerate(players)}
GOALS = {'Goal', 'Goal - Header', 'Goal - Volley', 'Penalty - Scored'}
PENS = {'Penalty - Scored', 'Penalty - Saved', 'Penalty - Missed'}
SHOTS = GOALS | PENS | {'Shot Off Target', 'Shot On Target', 'Shot Blocked', 'Shot Hit Woodwork'}
ONB = {'Pass', 'Cross', 'Blocked Pass', 'Ball touch', 'Take On', 'Clear', 'Tackle', 'Interception', 'Free Kick', 'Throw In',
       'Goal Kick', 'Claim', 'Punch', 'Save', 'Kickoff'} | SHOTS

def nxt(i):
    for q in ev[i + 1:i + 8]:
        if q['type'] in ('Out', 'Offside'): return q
        if q['type'] in ONB and 'x' in q: return q
def box(x, y): return x >= 102 and 18 <= y <= 62

rows = []
def add(e, typ, res, body='foot', end=None, order=0.0, label=None):
    x, y = e['x'], e['y']; ex, ey = end if end else (e.get('ex', x), e.get('ey', y))
    rows.append({'order': e['i'] + order, 't': e['t'], 'lab': e['lab'], 'per': e['per'], 'team': e['team'], 'player': e['player'],
                 'type': typ, 'result': res, 'body': body, 'label': label or e['type'], 'x0': x, 'y0': y, 'x1': ex, 'y1': ey})
for i, e in enumerate(ev):
    t, tm = e['type'], e['team']
    if 'x' not in e or not tm or not e.get('player'): continue
    n = nxt(i)
    if t in ('Pass', 'Cross', 'Blocked Pass', 'Free Kick', 'Throw In', 'Goal Kick', 'Kickoff'):
        if t == 'Throw In': typ = 'throw_in'
        elif t == 'Goal Kick': typ = 'goalkick'
        elif e.get('corner'): typ = 'corner_crossed' if box(e.get('ex', 0), e.get('ey', 0)) else 'corner_short'
        elif t == 'Free Kick': typ = 'freekick_crossed' if box(e.get('ex', 0), e.get('ey', 0)) else 'freekick_short'
        elif t == 'Cross': typ = 'cross'
        else: typ = 'pass'
        res = 'offside' if n and n['type'] == 'Offside' else ('success' if e.get('ok') else 'fail')
        add(e, typ, res, label='Corner' if e.get('corner') else t)
    elif t in SHOTS:
        body = 'head' if e.get('body') == 'Header' else 'foot'
        add(e, 'shot_penalty' if t in PENS else 'shot', 'success' if t in GOALS else 'fail', body, end=(120, 40), label=('Penalty scored' if t in GOALS else 'Penalty missed') if t in PENS else 'Goal' if t in GOALS else 'Shot')
    elif t == 'Take On':
        add(e, 'take_on', 'success' if n and n.get('team') == tm and n['type'] in ONB else 'fail', end=(e['x'], e['y']))
    elif t in ('Tackle', 'Interception', 'Clear'):
        add(e, {'Tackle': 'tackle', 'Interception': 'interception', 'Clear': 'clearance'}[t], 'success')
    elif t == 'Attempted tackle':
        add(e, 'tackle', 'fail', end=(e['x'], e['y']), label='Missed tackle')
    elif t == 'Foul':
        add(e, 'foul', 'fail', end=(e['x'], e['y']))
    elif t in ('Save', 'Claim', 'Punch'):
        add(e, {'Save': 'keeper_save', 'Claim': 'keeper_claim', 'Punch': 'keeper_punch'}[t], 'success', 'other', end=(e['x'], e['y']))
    elif t == 'Ball touch':
        add(e, 'bad_touch', 'fail', end=(e['x'], e['y']), label='Miscontrol')
for c in carries:
    p = ev[c['after']]
    rows.append({'order': c['after'] + .5, 't': c['t'], 'lab': c['lab'], 'per': p['per'], 'team': c['team'], 'player': c['player'], 'type': 'dribble',
                 'result': 'success', 'body': 'foot', 'label': 'Carry', 'x0': c['from'][0], 'y0': c['from'][1], 'x1': c['to'][0], 'y1': c['to'][1]})
A = pd.DataFrame(rows).sort_values('order').reset_index(drop=True)
# 120 x 80, own goal on the left, y down  ->  SPADL 105 x 68, y up, home team attacking to the right
def tx(x, y, away):
    X, Y = x * 105 / 120, 68 - y * 68 / 80
    return (105 - X, 68 - Y) if away else (X, Y)
# the models were trained on 90-minute matches: extra time is scored as a continuation of the second half
sp = pd.DataFrame({'game_id': 1, 'original_event_id': A.index.astype(str), 'action_id': A.index, 'period_id': A.per.clip(upper=2),
                   'time_seconds': np.where(A.per == 1, A.t * 60, np.where(A.per >= 3, np.minimum((A.t - L1) * 60, 2880), (A.t - L1) * 60)).round(1),
                   'team_id': A.team.map(TEAM_ID), 'player_id': A.player.map(PID).astype(int),
                   'type_id': A.type.map(AT), 'result_id': A.result.map(RS), 'bodypart_id': A.body.map(BP)})
away = A.team != 'ars'
s = [tx(x, y, a) for x, y, a in zip(A.x0, A.y0, away)]; e_ = [tx(x, y, a) for x, y, a in zip(A.x1, A.y1, away)]
sp['start_x'], sp['start_y'] = [p[0] for p in s], [p[1] for p in s]
sp['end_x'], sp['end_y'] = [p[0] for p in e_], [p[1] for p in e_]
game = pd.Series({'game_id': 1, 'home_team_id': HOME, 'away_team_id': TEAM_ID['rma']})
R = vaep.rate(game, sp)
A['off'], A['def'], A['v'] = R.offensive_value.values, R.defensive_value.values, R.vaep_value.values
print(A.groupby('team').v.sum().round(2))

# per player
P = {p['name']: p for p in D['players']}
pl = A.groupby(['team', 'player']).agg(v=('v', 'sum'), off=('off', 'sum'), dfn=('def', 'sum'), n=('v', 'size')).reset_index()
pl['mins'] = pl.player.map(lambda n: P.get(n, {}).get('mins') or 0)
pl['p90'] = np.where(pl.mins >= 20, pl.v / pl.mins.clip(lower=1) * 90, np.nan)
pl = pl.sort_values('v', ascending=False)
print(pl.head(12).round(3).to_string())
# action-type totals per team
kind = A.assign(k=A.label.replace({'Free Kick': 'Pass', 'Throw In': 'Pass', 'Goal Kick': 'Pass', 'Kickoff': 'Pass', 'Blocked Pass': 'Pass', 'Corner': 'Cross'}))
by_kind = [[a, b, round(float(c), 3)] for a, b, c in kind.groupby(['team', 'k']).v.sum().reset_index().values.tolist()]

r3 = lambda v: round(float(v), 4)
out = {'xg': {'test': test, 'shots': match_shots, 'features': names},
       'vaep': {'eval': vaep_eval, 'train_actions': int(len(VX)), 'train_matches': int(len(games) - len(held)),
                'players': [{'team': r.team, 'name': r.player, 'v': r3(r.v), 'off': r3(r.off), 'def': r3(r.dfn), 'n': int(r.n), 'mins': int(r.mins),
                             'p90': None if np.isnan(r.p90) else r3(r.p90)} for r in pl.itertuples()],
                'actions': [[round(r.t, 3), r.lab, r.team, r.player, r.label, r.result, round(r.x0, 1), round(r.y0, 1), round(r.x1, 1), round(r.y1, 1), r3(r.v), r3(r.off), r3(r['def'])]
                            for _, r in A.iterrows()],
                'by_kind': by_kind}}
Path(CFG['models']).write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':'), default=float))
print('wrote', CFG['models'], round(Path(CFG['models']).stat().st_size / 1024), 'KB')
