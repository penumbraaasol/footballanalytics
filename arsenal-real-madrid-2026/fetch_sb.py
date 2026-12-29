"""Download StatsBomb open data for model training and store it as Parquet.

    .venv-models/bin/python fetch_sb.py

For each men's match in the competitions below this writes, under data/sb/ (not in the repo):
  actions/<game_id>.parquet   SPADL actions (socceraction's common action format)
  shots/<game_id>.parquet     every shot with its location, body part, situation, outcome and StatsBomb's xG
  games.parquet               one row per match (home team id, competition, season)
Matches already on disk are skipped, so the script can be stopped and rerun.
"""
import sys, warnings
from pathlib import Path

import pandas as pd
import socceraction.spadl as spadl
from socceraction.data.statsbomb import StatsBombLoader

warnings.filterwarnings('ignore')
OUT = Path('data/sb'); (OUT / 'actions').mkdir(parents=True, exist_ok=True); (OUT / 'shots').mkdir(exist_ok=True)
COMPS = [(43, 106), (43, 3), (55, 282), (55, 43), (223, 282), (9, 281), (2, 27)]   # World Cups 2022/18, Euros 2024/20, Copa América 2024, Bundesliga 23/24, Premier League 15/16
SB = StatsBombLoader(getter='remote', creds={'user': None, 'passwd': None})

def situation(pattern, shot_type):
    if shot_type == 'Penalty': return 'Penalty'
    if shot_type == 'Free Kick': return 'Free Kick'
    return {'From Corner': 'From Corner', 'From Free Kick': 'Set Piece', 'From Throw In': 'Set Piece', 'From Counter': 'Fast Break'}.get(pattern, 'Regular Play')

games = pd.concat([SB.games(c, s) for c, s in COMPS], ignore_index=True)
games.to_parquet(OUT / 'games.parquet')
todo = [g for g in games.itertuples() if not (OUT / 'actions' / f'{g.game_id}.parquet').exists()]
print(len(games), 'matches,', len(todo), 'to fetch', flush=True)
for k, g in enumerate(todo):
    try:
        ev = SB.events(g.game_id)
    except Exception as e:
        print('skip', g.game_id, e, flush=True); continue
    sh = ev[ev.type_name == 'Shot']
    rows = []
    for e in sh.itertuples():
        s = (e.extra or {}).get('shot', {})
        rows.append({'game_id': g.game_id, 'x': e.location[0], 'y': e.location[1], 'body': s.get('body_part', {}).get('name'),
                     'situation': situation(e.play_pattern_name, s.get('type', {}).get('name')),
                     'goal': int(s.get('outcome', {}).get('name') == 'Goal'), 'sb_xg': s.get('statsbomb_xg')})
    pd.DataFrame(rows).to_parquet(OUT / 'shots' / f'{g.game_id}.parquet')
    a = spadl.statsbomb.convert_to_actions(ev, home_team_id=g.home_team_id)
    a.to_parquet(OUT / 'actions' / f'{g.game_id}.parquet')
    if k % 25 == 0: print(k, '/', len(todo), flush=True)
print('done', flush=True)
