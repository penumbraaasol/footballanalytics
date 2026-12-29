# Arsenal 2–4 Real Madrid, 9 December 2026

Champions League league phase, matchday 6, at the Emirates. An interactive match analysis built from free event data. Open `site/index.html` in a browser.

- **Line-up wardrobe**: club crests, and both starting elevens as kit shirts on a pitch, with the substitutes hanging on a rail. Pick a shirt for that player's portrait and numbers, or switch to "Where they played" to slide every shirt to the average spot of his touches.
- **All six goals, step by step**: every pass, carry and shot animated on the pitch with the Expected Threat (xT) each action added, plus why the goal happened and what could have stopped it.
- **Match clock**: play or scrub the whole match, first-half stoppage time included. Every chart below rebuilds to that moment.
- **Chapters that answer the "so what"**, each with how to read it, what happened and what could change:
  - Losing the ball: every open-play loss from the losing side's view; pick one to draw where the ball went next and whether it ended in a shot or goal.
  - Reading the pressure: passes allowed per defensive action in 15-minute spells, and a map of defensive actions with each half's median height.
  - Forcing turnovers: where and how each side won the ball back.
  - Playing through the lines: passes crossing into the middle and final thirds, counted by lane.
  - Width: every cross, and final-third entries by lane.
  - Shape: passing networks by half, last 15 minutes or kick-off to clock, with height and width.
  - Tactical changes: the match split at Arsenal's substitutions, with shots, xG, xT, final-third passes, crosses and pressing per period.
- Shot map, passes that led to shots, and xT by player.
- **Our own xG model**: an XGBoost model trained on StatsBomb's free data, plotted against Opta's xG for every shot. Pick a shot to see how distance, angle, a header and the situation build its number, plus a calibration check on held-out matches.
- **Every action valued (VAEP)**: each pass, carry, dribble, tackle and shot rated by how much it changed the chance of scoring minus conceding, with player rankings (total or per 90, shots in or out), each player's actions on the pitch, and the match's most valuable and most costly actions.

Hover or tap anything for details.

## What the data shows

Madrid scored with four of their seven first-half shots (1.04 xG between them) and led 4–2 at half-time. Arsenal then had 74% of the completed passes into the final third, 17 shots and 29 crosses, but only three shots on target and none in the second half. Madrid let Arsenal play (27.6 passes per defensive action against Arsenal's 15.2), won the ball a median 21 metres from their own goal line and went long: 47 passes of 30 metres or more, against Arsenal's 22. The third goal took 13 seconds from Valverde's tackle beside his own box to Mbappé's finish.

## Rebuild

```bash
python build.py          # fetches ESPN's public play-by-play and summary once into data/raw/, writes the match JSON
python fetch_photos.py data/raw/espn.json data/raw/img   # player portraits from Wikimedia Commons (crests: see the script header)
python media.py          # crops and encodes crests and portraits into the media JSON
python site/render.py    # injects the data into site/template.html -> site/index.html
```

The models run in a separate environment, because socceraction pins older libraries:

```bash
uv venv --python 3.12 .venv-models && uv pip install --python .venv-models/bin/python -r requirements-models.txt
.venv-models/bin/python fetch_sb.py     # ~680 StatsBomb open-data matches into data/sb/ as Parquet (not in the repo)
.venv-models/bin/python models.py       # trains xG and VAEP, applies them to this match -> data/arsenal_real_madrid_2026_models.json
```

## Method

- **Source**: ESPN's public play-by-play (Opta-style events with pitch coordinates and per-shot xG) and match summary (line-ups, assists).
- **Inferred, because Opta doesn't log them**: pass receivers (the next player on the ball), carries (the gap between receiving and the next action) and possessions (a lone clearance that comes straight back does not end one). These slightly undercount completed passes compared with the official 91% and 88%.
- **Expected Threat**: Karun Singh's open 12×8 grid ([karun.in/blog/expected-threat.html](https://karun.in/blog/expected-threat.html)).
- **Distances**: metres on a 105 × 68 pitch.
- **Our xG**: XGBoost on distance, goal-mouth angle, header and situation (open play, corner, other set piece, fast break), the inputs ESPN's feed also has. Trained on non-penalty shots from the 2018 and 2022 World Cups, Euro 2020 and 2024, Copa América 2024, Bundesliga 2023/24 and Premier League 2015/16 (StatsBomb Open Data), tested on held-out matches against StatsBomb's own xG.
- **VAEP**: Decroos et al. (2019) via [socceraction](https://github.com/ML-KULeuven/socceraction), trained on the same matches. ESPN's events are converted to SPADL, with the inferred pass outcomes and carries above.
- **Ball losses**: a possession that ends with the other side starting one in open play. PPDA counts the opponent's passes in their own 60% of the pitch against tackles, interceptions and fouls in the pressing side's attacking 60%.
- **Limits**: event data shows the ball, not every player, so remarks about space behind a team are readings to check against the footage. Player photos are free-licensed images from Wikimedia Commons, cropped; credits are listed below. Club crests and the UEFA Champions League logo come from ESPN and belong to their owners; they appear only to identify the teams.

## Photo credits

All from Wikimedia Commons, cropped to a square portrait.

- Trent Alexander-Arnold: Антон Зайцев, CC BY-SA 3.0
- Kepa Arrizabalaga: Vyacheslav Evdokimov, CC BY-SA 3.0
- Jude Bellingham: Bryan Berlin, CC BY-SA 4.0
- Riccardo Calafiori: Chensiyuan, CC BY-SA 4.0
- Eduardo Camavinga: Fotografías Archimadrid.es, CC BY 2.0
- Álvaro Carreras: Sport Lisboa e Benfica, CC BY 3.0
- Thibaut Courtois: Bryan Berlin, CC BY-SA 4.0
- Marc Cucurella: Bryan Berlin, CC BY-SA 4.0
- Yan Diomande: Bryan Berlin, CC BY-SA 4.0
- Max Dowman: Chensiyuan, CC BY-SA 4.0
- Denzel Dumfries: Erjonallaraj, CC BY-SA 4.0
- Brahim Díaz: Bryan Berlin, CC BY-SA 4.0
- Endrick: YantsImages, CC BY-SA 4.0
- Eberechi Eze: Chensiyuan, CC BY-SA 4.0
- Bruno Guimarães: Bryan Berlin, CC BY-SA 4.0
- Viktor Gyökeres: Chensiyuan, CC BY-SA 4.0
- Arda Güler: LawEnthusiast, CC BY-SA 4.0
- Kai Havertz: Chensiyuan, CC BY-SA 4.0
- Piero Hincapié: Chensiyuan, CC BY-SA 4.0
- Dean Huijsen: AFC Bournemouth, CC BY 3.0
- Vinícius Júnior: Bryan Berlin, CC BY-SA 4.0
- Ibrahima Konaté: Bryan Berlin, CC BY-SA 4.0
- Ezri Konsa: Bryan Berlin, CC BY-SA 4.0
- Myles Lewis-Skelly: Chensiyuan, CC BY-SA 4.0
- Andriy Lunin: Fotografías Archimadrid.es, CC BY 2.0
- Noni Madueke: Chensiyuan, CC BY-SA 4.0
- Gabriel Magalhães: Bryan Berlin, CC BY-SA 4.0
- Kylian Mbappé: SdHb, CC BY-SA 4.0
- Mikel Merino: Chensiyuan, CC BY-SA 4.0
- Illan Meslier: Timmy96, CC0
- Éder Militão: Real Madrid, CC BY 3.0
- Cristhian Mosquera: Chensiyuan, CC BY-SA 4.0
- David Raya: Supporterhéninois, CC0
- Declan Rice: Bryan Berlin, CC BY-SA 4.0
- Antonio Rüdiger: Junta de Andalucía, CC BY-SA 2.0
- William Saliba: Chensiyuan, CC BY-SA 4.0
- Bernardo Silva: Bryan Berlin, CC BY-SA 4.0
- Aurélien Tchouaméni: Bryan Berlin, CC BY-SA 4.0
- Jurriën Timber: Carlo Bruil Fotografie, CC BY 2.0
- Christos Tzolis: Mikael Hervestad, CC BY-SA 4.0
- Federico Valverde: All-Pro Reels from District of Columbia, USA, CC BY-SA 2.0
- Ben White: James Boyes from UK, CC BY 2.0
- Martin Ødegaard: Maryland GovPics, CC BY 2.0
