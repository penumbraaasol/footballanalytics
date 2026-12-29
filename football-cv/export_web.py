"""Step 3: tracks -> one compact JSON for the web replay (site/movement/).

    .venv/bin/python export_web.py data/2e57b9_0 "Clip A"

Writes data/<clip>/web.json: positions at 12.5 frames a second, the ball, who controls it, passes,
possession by team, each camera shot, per-player distance and top speed, kit colours sampled from the
footage, and the pipeline's own numbers (ball found in the full frame, found by tiling, ids stitched).
No video frames are exported.
"""
import json, sys
from pathlib import Path

import cv2
import numpy as np
import pandas as pd

import clean

clip, label = Path(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else Path(sys.argv[1]).name
meta = json.load(open(clip / "meta.json"))
FPS, STEP = int(meta["fps"]), 2
raw = pd.read_csv(clip / "tracks.csv")
people, ball, frames = clean.load(clip / "tracks.csv", FPS)
owner = clean.possession(people, ball)
passes = clean.passes(owner)
ROLE = {"player": 0, "goalkeeper": 1, "referee": 2}

# kit colours: the median colour of the shirt area (upper middle of each box) for each team
cap, kit = cv2.VideoCapture(meta["source"]), {0: [], 1: []}
sample = people[(people.role == "player") & people.team.isin([0, 1])]
for f in sorted(sample.frame.unique())[::40][:20]:
    cap.set(cv2.CAP_PROP_POS_FRAMES, int(f)); ok, img = cap.read()
    if not ok: continue
    for r in sample[sample.frame == f].itertuples():
        w, h = r.x2 - r.x1, r.y2 - r.y1
        patch = img[int(r.y1 + .2 * h):int(r.y1 + .45 * h), int(r.x1 + .3 * w):int(r.x2 - .3 * w)]
        if patch.size: kit[int(r.team)].append(np.median(patch.reshape(-1, 3), 0))
def vivid(bgr):
    """Shirt pixels mix with shadow and grass; push the median colour back to the kit's own saturation."""
    hsv = cv2.cvtColor(np.uint8([[bgr]]), cv2.COLOR_BGR2HSV)[0, 0].astype(float)
    if hsv[1] > 60: hsv[1] = min(255, hsv[1] * 1.6); hsv[2] = min(255, max(hsv[2], 170))
    return [int(c) for c in cv2.cvtColor(np.uint8([[hsv]]), cv2.COLOR_HSV2BGR)[0, 0][::-1]]
kits = [vivid(np.median(kit[k], 0)) if kit[k] else [200, 200, 200] for k in (0, 1)]

# camera shots as runs of the per-frame label
shots, cur = [], None
for i, s in enumerate(meta.get("shots", ["wide"] * meta["frames"])):
    s = "close" if s == "cut" and i + 1 < len(meta["shots"]) and meta["shots"][i + 1] != "wide" else ("wide" if s == "cut" else s)
    if cur and cur[2] == s: cur[1] = i + 1
    else: cur = [i, i + 1, s]; shots.append(cur)

# possession: the team of the last player to control the ball, carried forward
team_at, last = [], -1
for f in frames:
    if f in owner: last = owner[f][1]
    team_at.append(last)
team_at = np.array(team_at)

by_f = {f: g for f, g in people.groupby("frame")}
out_f, out_b, out_o, out_p = [], [], [], []
for f in frames[::STEP]:
    g = by_f.get(f)
    rows = [] if g is None else [[round(r.x, 1), round(r.y, 1), int(r.team), int(r.id), ROLE[r.role], round(r.kmh, 1)] for r in g.itertuples()]
    out_f.append(rows)
    b = ball.loc[f] if f in ball.index else None
    out_b.append(None if b is None or np.isnan(b.x) else [round(b.x, 1), round(b.y, 1), int(bool(b.seen))])
    out_o.append(owner.get(f, (-1, -1))[0])
    out_p.append(int(team_at[f - frames[0]]))

players = {}
for pid, g in people.groupby("id"):
    g = g.sort_values("frame")
    step = np.hypot(g.x.diff(), g.y.diff())[g.frame.diff() <= 2]
    players[int(pid)] = {"team": int(g.team.iat[0]), "role": ROLE[g.role.iat[0]], "dist": round(float(step.sum()), 1),
                         "top": round(float(g.kmh.max()), 1), "secs": round(len(g) / FPS, 1)}

wide = sum(1 for s in meta.get("shots", []) if s == "wide") or meta["frames"]
held = team_at[team_at >= 0]
web = {
    "clip": clip.name, "label": label, "fps": FPS / STEP, "n": len(out_f), "t0": int(frames[0]), "kits": kits,
    "shots": [[a / FPS, b / FPS, s] for a, b, s in shots],
    "frames": out_f, "ball": out_b, "owner": out_o, "poss": out_p,
    "passes": [{"t": (p["frame"] - frames[0]) / FPS, "from": p["from"], "to": p["to"], "team": p["team"], "complete": p["complete"]} for p in passes],
    "players": players,
    "stats": {
        "frames": meta["frames"], "wide": wide, "cuts": max(0, len(shots) - 1),          # every change of camera shot
        "ball_full": meta.get("ball_full_frame"), "ball_tiled": meta.get("ball_tiled"),
        "ball_dropped": clean.load.stats["ball_dropped"], "ball_any": int(ball.x.notna().sum()),
        "ids_raw": int(raw[raw.role != "ball"].id.nunique()), "ids_final": int(people.id.nunique()),
        "stitched": clean.load.stats["stitched"], "per_frame": round(float(people.groupby("frame").size().mean()), 1),
        "share": [round(100 * float((held == k).mean()), 1) if len(held) else 0 for k in (0, 1)],
        "closeup_test": meta.get("closeup_test"),
    },
}
(clip / "web.json").write_text(json.dumps(web, separators=(",", ":")))
print(clip / "web.json", round((clip / "web.json").stat().st_size / 1024), "KB", web["stats"], "kits", kits)
