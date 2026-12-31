# Football analytics

Interactive football match analysis built from free event data. Every chart moves: scrub a match clock, step through goals, hover for details.

**Live site: https://penumbraaasol.github.io/footballanalytics/**

**Built with** Python, pandas, XGBoost, scikit-learn, socceraction (VAEP), statsbombpy, DuckDB, YOLO (Ultralytics), ByteTrack, OpenCV, JavaScript, CSS and SVG.

| Piece | What it is |
|---|---|
| [Argentina 3–3 France, 2022](argentina-france-2022/) | World Cup final analysis written for Argentina's staff: the first-hour press, the change that let France back in, the two goals in two minutes, extra time and the shoot-out, and recommendations. [Live page](https://penumbraaasol.github.io/footballanalytics/argentina-france-2022/site/) |
| [Spain 2–3 England, 2026](spain-england-2026/) | Nations League match analysis written for England's staff: the first-half press, the red card, how the lead was protected with ten men, and recommendations for the next meeting. [Live page](https://penumbraaasol.github.io/footballanalytics/spain-england-2026/site/) |
| [Arsenal 2–4 Real Madrid, 2026](arsenal-real-madrid-2026/) | Champions League match analysis: goal build-ups, pressing, width, rest defence, an XGBoost xG model and VAEP action values trained on StatsBomb open data. [Live page](https://penumbraaasol.github.io/footballanalytics/arsenal-real-madrid-2026/site/) |
| [Barcelona 1–2 Real Madrid, 2016](clasico-2016/) | Event-data match analysis: animated goal build-ups, a match clock that drives the xG race, shot map, passing networks, ball-winning and chance-creation maps, and Expected Threat. [Live page](https://penumbraaasol.github.io/footballanalytics/clasico-2016/site/) |
| [Broadcast footage to tactical replay](football-cv/) | Computer vision: YOLO detection, ByteTrack, a team split and a pitch homography turn a TV clip into 2D positions, replayed with trails, heat maps, team space, ball control, passes and player speeds. [Live page](https://penumbraaasol.github.io/footballanalytics/football-cv/site/) |

Each piece's page lives in its folder's `site/`, and `render.py` bundles it with the data into one self-contained `index.html`. The 2026 match reports and the 2022 World Cup final share one engine, `engine/app.js` and `engine/style.css`; each has its own `template.html` with the report text and a small story file for the goal notes and match phases. The Clásico and the replay keep their own `app.js` and `style.css`.
