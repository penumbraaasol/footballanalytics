# Broadcast footage to tactical replay

Computer vision that turns an ordinary TV clip into tracked player positions on a 2D pitch, then an
interactive replay, both as a web page (`site/index.html`) and a pygame viewer: player trails, heat maps,
the space each team controls, possession, passes, and each player's speed and distance. It also draws the
tracking back onto the footage itself.

![Tactical replay of a 30-second Bundesliga clip](media/replay.gif)

## How it works

1. **`extract.py`**: for every frame of the clip
   - YOLO (Roboflow's football models) detects players, goalkeepers, referees and the ball;
   - ByteTrack keeps each person's id from frame to frame;
   - SigLIP image embeddings, reduced with UMAP and clustered with KMeans, split the players into two teams by kit; goalkeepers join the team whose players are nearest;
   - a YOLO keypoint model finds up to 32 pitch markings, which give a homography from the TV image to a 105 × 68 m pitch;
   - **camera cuts and close-ups**: each frame is labelled wide or not from the share of grass, the pitch markings found and
     player size. A cut is a sharp change in the colour histogram or in player size. On a cut or close-up the tracker and
     homography reset and tracking pauses, so a close-up never puts players in the wrong place;
   - **the small ball**: when the full-frame model misses it, the frame is searched again in overlapping 640 × 640 tiles,
     where the ball is several times bigger relative to the input.

   Output: `data/<clip>/tracks.csv` (frame, id, team, role, x and y in metres, image box) and `meta.json`.
2. **`clean.py`**: stitches ids back together across breaks (same role and team, the new track starts within 3 s
   at a distance a running player could cover), drops ball detections that would need an impossible jump, smooths each track, gives each track its most common team label, interpolates short ball gaps, and works out speeds,
   ball control and passes. A player controls the ball when he is within 2.5 m of it on the pitch **and** the ball is at his feet in
   the image (a ball in the air projects to the wrong ground spot). A pass is control moving from one player to a teammate.
3. **`export_web.py`** writes `web.json` for the web page; **`site/render.py`** builds `site/index.html` from one or
   more clips (`--video` adds the annotated footage, for local use only).
4. **`annotate.py`**: draws the tracking on the broadcast: an ellipse per player in his kit colour with his id, a ring
   on the player with the ball, a ball marker, a possession bar and a mini-map, saved as `annotated.mp4`.
5. **`viewer.py`**: the pygame replay, with the broadcast frame beside the pitch, in sync.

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

On sample A, with an 8× close-up staged at 12–14 s to test the cut handling: 23 people tracked per frame, the
close-up detected and its 50 frames skipped, 54 raw ids stitched back to 29, and the ball found in 646 of the
700 wide frames (444 by the full frame, 202 more by tiles). On sample B the ball is found in every frame.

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
- Ids can still switch after collisions; stitching after a cut is by position, so two players who swap places
  during a long close-up can swap ids.
- Speeds come from smoothed positions and are roughly ±10–20%. Ball control and passes are estimates from detections, not event data.

## Credits and licences

- Detection, tracking and pitch tools: Roboflow [`sports`](https://github.com/roboflow/sports) (MIT) and [`trackers`](https://github.com/roboflow/trackers); the trained YOLO
  models run on [Ultralytics](https://github.com/ultralytics/ultralytics), which is AGPL-3.0, so this project is shared as open source.
- Sample clips: [DFL – Bundesliga Data Shootout](https://www.kaggle.com/competitions/dfl-bundesliga-data-shootout) on Kaggle. They are not in this repo;
  `setup.sh` fetches them. The GIF and the web page show only the 2D replay; the annotated footage stays local.
- Team split: Google's [SigLIP](https://huggingface.co/google/siglip-base-patch16-224), UMAP and scikit-learn.
