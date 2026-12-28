#!/bin/bash
# Roboflow's football models (AGPL-3.0) and the DFL Bundesliga sample clips, from Roboflow's sports repo.
set -e
cd "$(dirname "$0")"; mkdir -p models data/raw
G=".venv/bin/gdown"
$G -O models/football-ball-detection.pt   "https://drive.google.com/uc?id=1isw4wx-MK9h9LMr36VvIWlJD6ppUvw7V"
$G -O models/football-player-detection.pt "https://drive.google.com/uc?id=17PXFNlx-jI7VjVo_vQnB1sONjRyvoB-q"
$G -O models/football-pitch-detection.pt  "https://drive.google.com/uc?id=1Ma5Kt86tgpdjCTKfum79YMgNnSjcoOyf"
$G -O data/raw/2e57b9_0.mp4 "https://drive.google.com/uc?id=19PGw55V8aA6GZu5-Aac5_9mCy3fNxmEf"
$G -O data/raw/0bfacc_0.mp4 "https://drive.google.com/uc?id=12TqauVZ9tLAv8kWxTTBFWtgt2hNQ4_ZF"
