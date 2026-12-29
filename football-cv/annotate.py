"""Step 4: draw the tracking back onto the broadcast footage.

    .venv/bin/python annotate.py data/0bfacc_0            # -> data/0bfacc_0/annotated.mp4

Each player gets an ellipse at his feet in his team's kit colour with his track id, the player on the
ball gets a gold ring and the ball a marker above it. A possession bar and a mini-map of the 2D pitch
sit in the corners. Uses the cleaned tracks (stitched ids, one team per track); no detection is rerun.
"""
import json, subprocess, sys
from pathlib import Path

import cv2
import imageio_ffmpeg
import numpy as np

import clean

clip = Path(sys.argv[1])
meta = json.load(open(clip / "meta.json"))
FPS = int(meta["fps"])
people, ball, frames = clean.load(clip / "tracks.csv", FPS)
owner = clean.possession(people, ball)
web = json.loads((clip / "web.json").read_text()) if (clip / "web.json").exists() else None
kits = [tuple(int(v) for v in k[::-1]) for k in web["kits"]] if web else [(200, 200, 200), (60, 60, 200)]   # BGR
GOLD, INK, DARK = (75, 194, 240), (232, 240, 242), (25, 34, 13)
by_f = {f: g for f, g in people.groupby("frame")}

src = cv2.VideoCapture(meta["source"])
W, H = int(src.get(cv2.CAP_PROP_FRAME_WIDTH)), int(src.get(cv2.CAP_PROP_FRAME_HEIGHT))
tmp = clip / "annotated_raw.mp4"
out = cv2.VideoWriter(str(tmp), cv2.VideoWriter_fourcc(*"mp4v"), FPS, (W, H))
CU = meta.get("closeup_test")
mm_w, mm_h, mm_x, mm_y = 420, 272, W - 420 - 30, H - 272 - 30          # mini-map box
held, f = [0, 0], 0
font = cv2.FONT_HERSHEY_DUPLEX

def label(img, text, org, scale=.55, color=INK):
    cv2.putText(img, text, org, font, scale, DARK, 4, cv2.LINE_AA)
    cv2.putText(img, text, org, font, scale, color, 1, cv2.LINE_AA)

while True:
    ok, img = src.read()
    if not ok: break
    if CU and CU[0] <= f < CU[0] + CU[1]:                               # show the staged close-up as the pipeline saw it
        cx, cy = int(W * .55), int(H * .45)
        img = cv2.resize(img[cy - H // 16:cy + H // 16, cx - W // 16:cx + W // 16], (W, H), interpolation=cv2.INTER_CUBIC)
    g = by_f.get(f)
    own = owner.get(f)
    if own: held[own[1]] += 1
    if g is not None:
        over = img.copy()
        for r in g.itertuples():
            c = (30, 30, 30) if r.role == "referee" else kits[max(0, int(r.team))]
            w = r.x2 - r.x1; foot = (int((r.x1 + r.x2) / 2), int(r.y2))
            ax = (max(10, int(w * .7)), max(4, int(w * .22)))
            if own and own[0] == r.id:
                cv2.ellipse(over, foot, (ax[0] + 6, ax[1] + 3), 0, -45, 235, GOLD, 4, cv2.LINE_AA)
            cv2.ellipse(over, foot, ax, 0, -45, 235, c, 3, cv2.LINE_AA)
            if r.role != "referee":
                tag = f"{int(r.id) % 1000}" + (" GK" if r.role == "goalkeeper" else "")
                (tw, th), _ = cv2.getTextSize(tag, font, .45, 1)
                bx = foot[0] - tw // 2 - 5; by = foot[1] + ax[1] + 6
                cv2.rectangle(over, (bx, by), (bx + tw + 10, by + th + 8), c, -1)
                cv2.putText(over, tag, (bx + 5, by + th + 3), font, .45, DARK if sum(c) > 450 else INK, 1, cv2.LINE_AA)
        img = cv2.addWeighted(over, .9, img, .1, 0)
    if f in ball.index and ball.loc[f].seen:
        b = ball.loc[f]; bx, top = int((b.x1 + b.x2) / 2), int(b.y1) - 6
        tri = np.array([[bx, top], [bx - 9, top - 16], [bx + 9, top - 16]], np.int32)
        cv2.fillPoly(img, [tri], GOLD, cv2.LINE_AA); cv2.polylines(img, [tri], True, DARK, 2, cv2.LINE_AA)

    # possession bar, top left
    tot = sum(held) or 1; px, py, pw = 30, 30, 360
    cv2.rectangle(img, (px - 12, py - 12), (px + pw + 12, py + 58), DARK, -1)
    a = int(pw * held[0] / tot) if sum(held) else pw // 2
    cv2.rectangle(img, (px, py + 30), (px + a, py + 44), kits[0], -1); cv2.rectangle(img, (px + a, py + 30), (px + pw, py + 44), kits[1], -1)
    label(img, f"Possession  A {round(100 * held[0] / tot) if sum(held) else 50}%   B {round(100 * held[1] / tot) if sum(held) else 50}%", (px, py + 16), .6)

    # mini-map, bottom right
    cv2.rectangle(img, (mm_x - 8, mm_y - 8), (mm_x + mm_w + 8, mm_y + mm_h + 8), DARK, -1)
    cv2.rectangle(img, (mm_x, mm_y), (mm_x + mm_w, mm_y + mm_h), (38, 52, 18), -1)
    P = lambda x, y: (int(mm_x + x / 105 * mm_w), int(mm_y + y / 68 * mm_h))
    lc = (150, 170, 160)
    cv2.rectangle(img, P(0, 0), P(105, 68), lc, 1); cv2.line(img, P(52.5, 0), P(52.5, 68), lc, 1)
    cv2.circle(img, P(52.5, 34), int(9.15 / 105 * mm_w), lc, 1)
    cv2.rectangle(img, P(0, 13.84), P(16.5, 54.16), lc, 1); cv2.rectangle(img, P(88.5, 13.84), P(105, 54.16), lc, 1)
    if g is not None:
        for r in g.itertuples():
            c = (30, 30, 30) if r.role == "referee" else kits[max(0, int(r.team))]
            cv2.circle(img, P(r.x, r.y), 6, c, -1, cv2.LINE_AA); cv2.circle(img, P(r.x, r.y), 6, DARK if sum(c) > 450 else INK, 1, cv2.LINE_AA)
            if own and own[0] == r.id: cv2.circle(img, P(r.x, r.y), 9, GOLD, 2, cv2.LINE_AA)
    if f in ball.index and not np.isnan(ball.loc[f].x):
        cv2.circle(img, P(ball.loc[f].x, ball.loc[f].y), 4, (255, 255, 255), -1, cv2.LINE_AA)
    if g is None:
        label(img, "Close-up: tracking paused", (mm_x + 70, mm_y + mm_h // 2), .7)
    out.write(img); f += 1
out.release()
# re-encode to H.264 so browsers can play it
dst = clip / "annotated.mp4"
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", str(tmp), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-preset", "medium", "-movflags", "+faststart", str(dst)], check=True)
tmp.unlink()
print("wrote", dst, round(dst.stat().st_size / 1e6, 1), "MB")
