# Spain 2–3 England, 15 November 2026

Nations League, league phase, at the Riyadh Air Metropolitano in Madrid. A match report written for England's coaching staff, built from free event data. [Live page](https://penumbraaasol.github.io/footballanalytics/spain-england-2026/site/)

England led 3–0 after 57 minutes with three goals from nine shots in the match: Kane's penalty just before half-time, Konsa's header from a corner and a 19-second move finished by Ben White. Anderson's red card on 63 minutes, and the penalty that came with it, turned the last half-hour into a defence of the box. Spain had 19 shots and 2.45 xG against ten men, scored twice and could not find a third. The report covers the goals step by step, the first-half press, ball losses and regains, play through the lines, width, shape, the phases either side of the red card, shots, and every action valued with VAEP, and ends with recommendations for the next meeting.

## Rebuild

```bash
python build.py      # fetches ESPN's public play-by-play and summary once into data/raw/, writes the match JSON
python ../arsenal-real-madrid-2026/fetch_sb.py   # StatsBomb open data for the models, into data/sb/
python models.py     # trains the xG and VAEP models and scores this match
python media.py      # crests and portraits as data URIs
python site/render.py
```

ESPN's feed carries no per-shot xG for this match, so the page uses our own xG model throughout, with 0.76 for a penalty. The models retrain on every run, so figures can move in the second decimal place; the page text matches the model files committed here.
