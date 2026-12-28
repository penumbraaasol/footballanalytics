"""Step 2: tidy the raw tracks and derive possession, passes and speeds.

Positions jitter frame to frame (box bottoms wobble, the homography is refit every frame), so each
track is median- then mean-smoothed. The ball is detected far less often than players, so short
gaps are interpolated. Possession goes to the nearest player within CONTROL_M of the ball; a pass
is the ball moving from one player to a different player of the same team.
"""
import numpy as np
import pandas as pd

CONTROL_M = 2.5          # metres: a player this close to the ball controls it
BALL_GAP = 12            # frames: interpolate ball gaps up to about half a second
MAX_KMH = 36.0           # faster than a sprinter: treat as a tracking error


def load(path, fps):
    df = pd.read_csv(path)
    df = df[(df.x > -3) & (df.x < 108) & (df.y > -3) & (df.y < 71)]          # drop points projected off the pitch
    people = df[df.role != "ball"].copy()
    ball = df[df.role == "ball"].drop_duplicates("frame").set_index("frame")[["x", "y", "x1", "y1", "x2", "y2"]]

    # smooth every track; ids seen for under a second are mostly false detections
    keep = people.groupby("id").frame.transform("size") >= fps
    people = people[keep].sort_values(["id", "frame"])
    g = people.groupby("id")
    for c in ("x", "y"):
        people[c] = g[c].transform(lambda s: s.rolling(5, center=True, min_periods=1).median().rolling(9, center=True, min_periods=1).mean())

    # a track's team is its most common label (the classifier flips now and then)
    people["team"] = people.groupby("id").team.transform(lambda s: s.mode().iat[0])

    # speed in km/h from smoothed positions
    d = np.hypot(g.x.diff(), g.y.diff()) / g.frame.diff().clip(lower=1)
    people["kmh"] = (d * fps * 3.6).clip(upper=MAX_KMH).fillna(0)
    people.loc[people.kmh >= MAX_KMH, "kmh"] = np.nan
    people["kmh"] = people.groupby("id").kmh.transform(lambda s: s.rolling(fps // 2, min_periods=1).mean()).fillna(0)

    frames = np.arange(int(df.frame.min()), int(df.frame.max()) + 1)
    ball = ball.reindex(frames)
    ball["seen"] = ball.x.notna()
    ball["px"], ball["py"] = (ball.x1 + ball.x2) / 2, (ball.y1 + ball.y2) / 2    # ball centre in the image, real detections only
    ball[["x", "y"]] = ball[["x", "y"]].interpolate(limit=BALL_GAP, limit_area="inside")
    return people, ball, frames


def possession(people, ball):
    """Per frame: (id, team) of the player controlling the ball.

    Two tests, because a ball in the air projects through the homography to the wrong ground spot:
    the nearest player on the pitch must be within CONTROL_M, and in the broadcast image the ball must
    sit at his feet (inside the lower half of his box, widened a little). Only real ball detections count.
    """
    owner = {}
    by_frame = {f: grp for f, grp in people[people.role != "referee"].groupby("frame")}
    for f, r in ball[ball.seen].iterrows():
        grp = by_frame.get(f)
        if grp is None:
            continue
        dist = np.hypot(grp.x.values - r.x, grp.y.values - r.y)
        i = int(np.argmin(dist))
        x1, y1, x2, y2 = grp.x1.values[i], grp.y1.values[i], grp.x2.values[i], grp.y2.values[i]
        w, h = x2 - x1, y2 - y1
        at_feet = x1 - .6 * w <= r.px <= x2 + .6 * w and y1 + .5 * h <= r.py <= y2 + .25 * h
        if dist[i] <= CONTROL_M and at_feet and grp.team.values[i] >= 0:
            owner[f] = (int(grp.id.values[i]), int(grp.team.values[i]))
    return owner


def passes(owner, min_hold=2):
    """Ball moving between two different players of one team; each must hold it for min_hold frames."""
    runs, out = [], []
    for f in sorted(owner):
        pid, team = owner[f]
        if runs and runs[-1][0] == pid and f - runs[-1][2] <= 25:
            runs[-1][2] = f
        else:
            runs.append([pid, team, f, f])      # player, team, last frame, first frame
    runs = [r for r in runs if r[2] - r[3] + 1 >= min_hold]
    for a, b in zip(runs, runs[1:]):
        if a[0] != b[0]:
            out.append({"frame": b[3], "from": a[0], "to": b[0], "team": a[1], "complete": a[1] == b[1]})
    return out
