# Football analytics

Interactive football match analysis built from free event data. Every chart moves: scrub a match clock, step through goals, hover for details.

**Live site: https://penumbraaasol.github.io/footballanalytics/**

**Built with** Python, pandas, XGBoost, scikit-learn, socceraction (VAEP), statsbombpy, DuckDB, YOLO (Ultralytics), ByteTrack, OpenCV, JavaScript, CSS and SVG.

| Piece | What it is |
|---|---|
| [Arsenal 2–4 Real Madrid, 2026](arsenal-real-madrid-2026/) | Champions League match analysis: goal build-ups, pressing, width, rest defence, an XGBoost xG model and VAEP action values trained on StatsBomb open data. [Live page](https://penumbraaasol.github.io/footballanalytics/arsenal-real-madrid-2026/site/) |
| [Barcelona 1–2 Real Madrid, 2016](clasico-2016/) | Event-data match analysis: animated goal build-ups, a match clock that drives the xG race, shot map, passing networks, ball-winning and chance-creation maps, and Expected Threat. [Live page](https://penumbraaasol.github.io/footballanalytics/clasico-2016/site/) |
| [Broadcast footage to tactical replay](football-cv/) | Computer vision: YOLO detection, ByteTrack, a team split and a pitch homography turn a TV clip into 2D positions, replayed with trails, heat maps, team space, ball control, passes and player speeds. [Live page](https://penumbraaasol.github.io/footballanalytics/football-cv/site/) |

Each piece's page lives in its folder's `site/`: `template.html`, `app.js` and `style.css` are the source, and `render.py` bundles them with the data into one self-contained `index.html`.
