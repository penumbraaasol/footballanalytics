# Barcelona 1–2 Real Madrid, 2 April 2016

An interactive match analysis built only from free event data. Open `site/index.html` in a browser.

- **Goal build-ups**: step through all three goals action by action, with the ball moving along each pass and carry and the Expected Threat (xT) each action added.
- **Match clock**: play or scrub 0–95'; the score, key numbers, xG race, shot map, passing networks, ball-winning map, chance-creation map and xT table all rebuild to that minute.
- **Passing networks**: from kick-off to the clock, or a rolling 15-minute window where players glide to their new average positions.
- Hover or tap any shot, pass, regain or player for details.

## What the data shows

Barcelona had 67% of the passes but made 0.73 xG and 3 shots on target; Madrid made 1.32 xG and 6. Madrid sat deep (22.4 passes allowed per defensive action against Barcelona's 8.7), won the ball a median 34 yards from their own goal line and went forward fast: both Madrid goals started with a regain in their own half and took 16 and 11 seconds.

## Rebuild

```bash
pip install -r requirements.txt
python build.py          # fetches StatsBomb match 267533 and the xT grid, writes data/clasico_2016.json
python site/render.py    # injects the data into site/template.html -> site/index.html
```

## Sources

- Event data and xG: [StatsBomb Open Data](https://github.com/statsbomb/open-data), match 267533, used under StatsBomb's public data licence.
- Expected Threat: Karun Singh's open 12×8 grid ([karun.in/blog/expected-threat.html](https://karun.in/blog/expected-threat.html)).
- Distances are in yards on StatsBomb's 120 × 80 pitch. Definitions (PPDA, networks, regains) are in the page's Method section.
