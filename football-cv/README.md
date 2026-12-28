# Broadcast footage to tactical replay

Computer vision that turns an ordinary TV clip into tracked player positions on a 2D pitch, then an
interactive pygame viewer to replay it: player trails, heat maps, the space each team controls,
ball control, passes, and each player's speed and distance.

![Tactical replay of a 30-second Bundesliga clip](media/replay.gif)

## How it works

1. **`extract.py`**: for every frame of the clip
   - YOLO (Roboflow's football models) detects players, goalkeepers, referees and the ball;
   - ByteTrack keeps each person's id from frame to frame;
   - SigLIP image embeddings, reduced with UMAP and clustered with KMeans, split the players into two teams by kit; goalkeepers join the team whose players are nearest;
   - a YOLO keypoint model finds up to 32 pitch markings, which give a homography from the TV image to a 105 × 68 m pitch.

   Output: `data/<clip>/tracks.csv` (frame, id, team, role, x and y in metres, image box) and `meta.json`.
2. **`clean.py`**: smooths each track, gives each track its most common team label, interpolates short ball gaps, and works out speeds,
   ball control and passes. A player controls the ball when he is within 2.5 m of it on the pitch **and** the ball is at his feet in
   the image (a ball in the air projects to the wrong ground spot). A pass is control moving from one player to a teammate.
3. **`viewer.py`**: the interactive replay, with the broadcast frame beside the pitch, in sync.

| Key / mouse | Does |
|---|---|
| Space | play or pause |
| Left / right (shift: 1 s) | step a frame |
| 1–4 | 0.25×, 0.5×, 1×, 2× speed |
| Drag the timeline | scrub; ticks mark passes (red: turnovers) |
| Click a player | follow him: current and top speed, distance covered, his heat map |
| H | heat map: team A, team B, selected player, off |
| V | team space: each square metre coloured by the nearest outfield player's team, with the share each side controls |
| T | trails for the last 2 seconds |

On the 30-second sample: about 23 people tracked per frame under 32 ids, pitch markings found in every frame,
the ball detected in 489 of 750 frames, top sprint 29 km/h, six ball transfers of which five reached a teammate.

## Run it

```bash
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
./setup.sh                                            # models and the sample clips (Google Drive, via gdown)
.venv/bin/python extract.py data/raw/2e57b9_0.mp4      # about 6 minutes on an Apple M5 GPU (2 frames a second)
.venv/bin/python viewer.py data/2e57b9_0
```

`data/2e57b9_0/` already holds the tracks for the sample, so `viewer.py` runs straight away; the broadcast panel
appears once the clip is in `data/raw/`. `RECORD=out.mp4 viewer.py …` exports the replay as a video.

## Limits

- The camera shows only part of the pitch, so off-screen players drop out and team space covers visible players only.
- Ids can switch after collisions and when the broadcast cuts to a replay or close-up.
- Speeds come from smoothed positions and are roughly ±10–20%. Ball control and passes are estimates from detections, not event data.

## Credits and licences

- Detection, tracking and pitch tools: Roboflow [`sports`](https://github.com/roboflow/sports) (MIT) and [`trackers`](https://github.com/roboflow/trackers); the trained YOLO
  models run on [Ultralytics](https://github.com/ultralytics/ultralytics), which is AGPL-3.0, so this project is shared as open source.
- Sample clips: [DFL – Bundesliga Data Shootout](https://www.kaggle.com/competitions/dfl-bundesliga-data-shootout) on Kaggle. They are not in this repo;
  `setup.sh` fetches them, and the GIF above shows only the 2D replay.
- Team split: Google's [SigLIP](https://huggingface.co/google/siglip-base-patch16-224), UMAP and scikit-learn.
