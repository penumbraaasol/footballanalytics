# Argentina 3–3 France, 18 December 2022

World Cup final at the Lusail Stadium, won by Argentina 4–2 on penalties. A match report written for Argentina's coaching staff, built from StatsBomb's open event data. [Live page](https://penumbraaasol.github.io/footballanalytics/argentina-france-2022/site/)

Argentina led 2–0 for 44 minutes through Messi's penalty and a ten-second counter finished by Di María, and France did not have a shot until the 68th minute. After Di María went off on 64 minutes France's threat more than doubled; Mbappé scored twice in under two minutes, Messi restored the lead in extra time and Mbappé's second penalty took the final to a shoot-out. The report covers the six goals step by step, the press, ball losses and regains, play through the lines, width, shape, the phases of the match including extra time, shots, and every action valued with VAEP, and ends with recommendations.

## Rebuild

```bash
python build.py      # fetches StatsBomb's events and line-ups and ESPN's match summary once into data/raw/, writes the match JSON
python ../arsenal-real-madrid-2026/fetch_sb.py   # StatsBomb open data for the models, into data/sb/
python models.py     # trains the xG and VAEP models and scores this match
python ../arsenal-real-madrid-2026/fetch_photos.py data/raw/espn.json data/raw/img   # portraits; crests from ESPN's CDN
python media.py      # crests and portraits as data URIs
python site/render.py
```

StatsBomb's data gives pass outcomes, carries, possessions and xG directly, so the page uses StatsBomb's xG. Extra time runs on the same match clock as normal time, and the shoot-out is kept apart from the match events. The VAEP models were trained on 90-minute matches, so extra-time actions are scored as a continuation of the second half. The models retrain on every run, so figures can move in the second decimal place; the page text matches the model files committed here.
