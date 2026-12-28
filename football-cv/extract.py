"""Step 1: broadcast clip -> per-frame pitch positions.

For each frame: YOLO detects players, goalkeepers, referees and the ball; ByteTrack keeps ids;
SigLIP + UMAP + KMeans (Roboflow `sports`) splits players into two teams; the pitch-keypoint model
gives a homography from the image to a 105 x 68 m pitch. Writes data/<clip>/tracks.csv and meta.json.

    .venv/bin/python extract.py data/raw/2e57b9_0.mp4
"""
import csv, json, sys, time
from pathlib import Path

import cv2
import numpy as np
import supervision as sv
from tqdm import tqdm
from ultralytics import YOLO
from trackers import ByteTrackTracker
from sports.common.team import TeamClassifier
from sports.common.view import ViewTransformer
from sports.configs.soccer import SoccerPitchConfiguration

DEVICE = "mps"
BALL, GK, PLAYER, REF = 0, 1, 2, 3
CFG = SoccerPitchConfiguration()          # 12000 x 7000 cm
SX, SY = 105 / (CFG.length / 100), 68 / (CFG.width / 100)   # rescale to a standard 105 x 68 m pitch
MIN_KP = 4                                 # a homography needs at least four pitch points

src = Path(sys.argv[1])
out = Path("data") / src.stem
out.mkdir(parents=True, exist_ok=True)
players_m = YOLO("models/football-player-detection.pt")
pitch_m = YOLO("models/football-pitch-detection.pt")
info = sv.VideoInfo.from_video_path(str(src))

# 1. fit the team classifier on player crops from every 30th frame
crops = []
for frame in tqdm(sv.get_video_frames_generator(str(src), stride=30), desc="team crops"):
    d = sv.Detections.from_ultralytics(players_m(frame, imgsz=1280, device=DEVICE, verbose=False)[0])
    crops += [sv.crop_image(frame, b) for b in d[(d.class_id == PLAYER) & (d.confidence > .5)].xyxy]
teams = TeamClassifier(device=DEVICE)
teams.fit(crops)

# 2. every frame: detect, track, classify, project
tracker = ByteTrackTracker(frame_rate=info.fps, minimum_consecutive_frames=3, track_activation_threshold=0.4, lost_track_buffer=50)
rows, seen_kp, t0 = [], [], time.time()
last_vt = None
for f, frame in enumerate(tqdm(sv.get_video_frames_generator(str(src)), total=info.total_frames, desc="frames")):
    d = sv.Detections.from_ultralytics(players_m(frame, imgsz=1280, device=DEVICE, verbose=False)[0])
    ball = d[(d.class_id == BALL) & (d.confidence > .25)]
    people = tracker.update(d[(d.class_id != BALL) & (d.confidence > .3)])
    people = people[people.tracker_id >= 0] if people.tracker_id is not None else people[:0]

    kp = sv.KeyPoints.from_ultralytics(pitch_m(frame, device=DEVICE, verbose=False)[0])
    ok = kp.keypoint_confidence[0] > .5 if len(kp.xy) else np.zeros(0, bool)
    seen_kp.append(int(ok.sum()))
    if ok.sum() >= MIN_KP:
        last_vt = ViewTransformer(source=kp.xy[0][ok].astype(np.float32), target=np.array(CFG.vertices)[ok].astype(np.float32))
        stale = 0
    else:
        stale = 1                          # reuse the last good homography (camera rarely jumps in one frame)
    if last_vt is None:
        continue

    pl = people[people.class_id == PLAYER]
    pc = [sv.crop_image(frame, b) for b in pl.xyxy]
    team = teams.predict(pc) if len(pc) else np.array([], int)
    gk = people[people.class_id == GK]
    if len(gk) and np.any(team == 0) and np.any(team == 1):
        pxy = pl.get_anchors_coordinates(sv.Position.BOTTOM_CENTER)
        cents = [pxy[team == k].mean(0) for k in (0, 1)]
        gteam = np.array([int(np.linalg.norm(g - cents[1]) < np.linalg.norm(g - cents[0])) for g in gk.get_anchors_coordinates(sv.Position.BOTTOM_CENTER)])
    else:
        gteam = np.full(len(gk), -1)
    rf = people[people.class_id == REF]

    for group, tm, role in ((pl, team, "player"), (gk, gteam, "goalkeeper"), (rf, np.full(len(rf), -1), "referee")):
        if not len(group): continue
        xy = last_vt.transform_points(group.get_anchors_coordinates(sv.Position.BOTTOM_CENTER))
        for i in range(len(group)):
            rows.append([f, int(group.tracker_id[i]), int(tm[i]), role, round(xy[i][0] / 100 * SX, 2), round(xy[i][1] / 100 * SY, 2),
                         *[int(v) for v in group.xyxy[i]], stale])
    if len(ball):
        b = ball[int(np.argmax(ball.confidence))]
        bxy = last_vt.transform_points(b.get_anchors_coordinates(sv.Position.CENTER))[0]
        rows.append([f, 0, -1, "ball", round(bxy[0] / 100 * SX, 2), round(bxy[1] / 100 * SY, 2), *[int(v) for v in b.xyxy[0]], stale])

with open(out / "tracks.csv", "w", newline="") as fh:
    w = csv.writer(fh)
    w.writerow(["frame", "id", "team", "role", "x", "y", "x1", "y1", "x2", "y2", "stale_homography"])
    w.writerows(rows)
json.dump({"source": str(src), "fps": info.fps, "frames": info.total_frames, "width": info.width, "height": info.height,
           "pitch_m": [105, 68], "seconds": round(time.time() - t0), "keypoints_per_frame": seen_kp},
          open(out / "meta.json", "w"))
print("wrote", out / "tracks.csv", len(rows), "rows in", round(time.time() - t0), "s")
