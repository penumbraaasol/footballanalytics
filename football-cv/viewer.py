"""Step 3: interactive tactical replay.

    .venv/bin/python viewer.py data/2e57b9_0

Left: the tracked positions on a 105 x 68 m pitch. Right: the broadcast frame with the detections, in sync.
Keys: space play/pause, left/right step a frame (shift: 1 s), 1-4 speed, T trails, H heat map
(cycles team A, team B, selected player, off), V team space (Voronoi), R reset selection.
Mouse: drag the timeline to scrub; click a player on the pitch to follow him (speed, distance, heat map).
"""
import json, os, sys
from pathlib import Path

import cv2
import numpy as np
import pygame
from scipy.ndimage import gaussian_filter

import clean

clip = Path(sys.argv[1] if len(sys.argv) > 1 else "data/2e57b9_0")
meta = json.load(open(clip / "meta.json"))
FPS = int(round(meta["fps"]))
people, ball, frames = clean.load(clip / "tracks.csv", FPS)
owner = clean.possession(people, ball)
pass_list = clean.passes(owner)
by_frame = {f: g for f, g in people.groupby("frame")}
video = cv2.VideoCapture(meta["source"]) if Path(meta["source"]).exists() else None   # the tracks replay without the footage

# ---------- layout ----------
W, H = 1600, 900
PX = 9.2                                    # pixels per metre on the pitch
PITCH = pygame.Rect(30, 70, int(105 * PX), int(68 * PX))
VID = pygame.Rect(PITCH.right + 30, 70, W - PITCH.right - 60, int((W - PITCH.right - 60) * 9 / 16))
PANEL = pygame.Rect(VID.x, VID.bottom + 20, VID.w, PITCH.bottom - VID.bottom - 20)
BAR = pygame.Rect(30, PITCH.bottom + 40, W - 60, 14)
BG, GRASS, LINE, INK, MUTE = (13, 34, 25), (18, 52, 38), (190, 205, 195), (242, 240, 232), (167, 184, 173)
TEAM = {0: (236, 236, 228), 1: (192, 22, 79), -1: (240, 194, 75)}     # team A white, team B garnet, referees gold
NAME = {0: "Team A", 1: "Team B"}

pygame.init()
screen = pygame.display.set_mode((W, H))
pygame.display.set_caption("Tactical replay")
font = pygame.font.SysFont("Helvetica", 16)
big = pygame.font.SysFont("Helvetica", 28, bold=True)
small = pygame.font.SysFont("Helvetica", 13)
clock = pygame.time.Clock()

to_px = lambda x, y: (PITCH.x + x * PX, PITCH.y + y * PX)
to_m = lambda px, py: ((px - PITCH.x) / PX, (py - PITCH.y) / PX)


def draw_pitch(surf):
    pygame.draw.rect(surf, GRASS, PITCH)
    for i in range(0, 105, 10):             # mowing stripes
        if i // 10 % 2: pygame.draw.rect(surf, (20, 57, 41), (PITCH.x + i * PX, PITCH.y, 5 * PX * 2, PITCH.h))
    r = lambda x, y, w, h: pygame.draw.rect(surf, LINE, (*to_px(x, y), w * PX, h * PX), 2)
    r(0, 0, 105, 68); pygame.draw.line(surf, LINE, to_px(52.5, 0), to_px(52.5, 68), 2)
    pygame.draw.circle(surf, LINE, to_px(52.5, 34), 9.15 * PX, 2)
    for x0, s in ((0, 1), (105, -1)):
        r(min(x0, x0 + s * 16.5), 13.85, 16.5, 40.3); r(min(x0, x0 + s * 5.5), 24.85, 5.5, 18.3)
        pygame.draw.circle(surf, LINE, to_px(x0 + s * 11, 34), 3)


pitch_bg = pygame.Surface((W, H)); pitch_bg.fill(BG); draw_pitch(pitch_bg)

# ---------- overlays ----------
gx, gy = np.meshgrid(np.arange(0.5, 105, 1.0), np.arange(0.5, 68, 1.0))       # 1 m grid


def voronoi_surface(g):
    """Each square metre goes to the team of the nearest outfield player: the space each side controls."""
    pl = g[(g.team >= 0) & (g.role == "player")]
    if len(pl) < 4: return None, None
    d = (gx[..., None] - pl.x.values) ** 2 + (gy[..., None] - pl.y.values) ** 2
    team = pl.team.values[np.argmin(d, axis=2)]
    rgb = np.where(team[..., None] == 0, np.array(TEAM[0]), np.array(TEAM[1])).astype(np.uint8)
    surf = pygame.surfarray.make_surface(np.transpose(rgb, (1, 0, 2)))
    surf = pygame.transform.smoothscale(surf, PITCH.size); surf.set_alpha(48)
    return surf, (team == 0).mean()


def heat_surface(sel, upto):
    """Kernel-smoothed time spent per square metre, up to the current frame."""
    if sel is None: return None
    kind, val = sel
    p = people[people.frame <= upto]
    p = p[p.team == val] if kind == "team" else p[p.id == val]
    if p.empty: return None
    h, _, _ = np.histogram2d(p.y.clip(0, 67.9), p.x.clip(0, 104.9), bins=[68, 105], range=[[0, 68], [0, 105]])
    h = gaussian_filter(h, 2.2); h = h / (h.max() or 1)
    c0, c1 = np.array([255, 214, 90]), np.array([229, 72, 77])
    rgb = (c0 + (c1 - c0) * h[..., None]).astype(np.uint8)
    surf = pygame.surfarray.make_surface(np.transpose(rgb, (1, 0, 2)))
    alpha = (h * 210).astype(np.uint8).T
    surf = surf.convert_alpha(); pygame.surfarray.pixels_alpha(surf)[:] = alpha
    return pygame.transform.smoothscale(surf, PITCH.size)


def video_frame(f):
    """Broadcast frame f with each tracked box outlined in its team colour."""
    if video is None: return None
    if video_frame.last != f - 1: video.set(cv2.CAP_PROP_POS_FRAMES, f)
    ok, img = video.read(); video_frame.last = f
    if not ok: return None
    g = by_frame.get(f)
    if g is not None:
        for _, r in g.iterrows():
            c = TEAM.get(int(r.team), TEAM[-1])
            cv2.rectangle(img, (int(r.x1), int(r.y1)), (int(r.x2), int(r.y2)), c[::-1], 3)
    img = cv2.resize(img, VID.size)
    return pygame.image.frombuffer(cv2.cvtColor(img, cv2.COLOR_BGR2RGB).tobytes(), VID.size, "RGB")
video_frame.last = -10


# ---------- running stats ----------
def stats(upto):
    held = [owner[f][1] for f in owner if f <= upto]
    share = {t: (held.count(t) / len(held) * 100 if held else 0) for t in (0, 1)}
    done = [p for p in pass_list if p["frame"] <= upto]
    comp = {t: sum(1 for p in done if p["team"] == t and p["complete"]) for t in (0, 1)}
    att = {t: sum(1 for p in done if p["team"] == t) for t in (0, 1)}
    return share, comp, att, done


# ---------- main loop ----------
i, playing, speed, acc = 0, True, 1.0, 0.0
show_trails, show_vor, heat_mode, sel_id, dragging = True, False, 0, None, False
# SNAP="frame:path" renders one frame with team space and team-A heat on, saves it and exits (README stills, tests)
snap = os.environ.get("SNAP")
if snap:
    i, playing, show_vor, heat_mode = int(snap.split(":")[0]), False, True, 0
    sel_id = int(people[people.frame == frames[i]].id.iloc[0])
# RECORD=path.mp4 plays the clip once at 1x with team space on and writes it to a video file
record = os.environ.get("RECORD")
writer = None
if record:
    import imageio_ffmpeg
    writer = imageio_ffmpeg.write_frames(record, (W, H), fps=FPS, quality=7, macro_block_size=8); writer.send(None)
    show_vor, playing = True, True
HEAT = [None, ("team", 0), ("team", 1), "player"]
vid_surf = None
while True:
    dt = clock.tick(60) / 1000
    for e in pygame.event.get():
        if e.type == pygame.QUIT or (e.type == pygame.KEYDOWN and e.key == pygame.K_ESCAPE):
            pygame.quit(); sys.exit()
        if e.type == pygame.KEYDOWN:
            step = FPS if e.mod & pygame.KMOD_SHIFT else 1
            if e.key == pygame.K_SPACE: playing = not playing
            elif e.key == pygame.K_RIGHT: i = min(len(frames) - 1, i + step); playing = False
            elif e.key == pygame.K_LEFT: i = max(0, i - step); playing = False
            elif e.key in (pygame.K_1, pygame.K_2, pygame.K_3, pygame.K_4): speed = [0.25, 0.5, 1, 2][e.key - pygame.K_1]
            elif e.key == pygame.K_t: show_trails = not show_trails
            elif e.key == pygame.K_v: show_vor = not show_vor
            elif e.key == pygame.K_h: heat_mode = (heat_mode + 1) % len(HEAT)
            elif e.key == pygame.K_r: sel_id = None
        if e.type == pygame.MOUSEBUTTONDOWN and e.button == 1:
            if BAR.inflate(0, 24).collidepoint(e.pos): dragging = True; playing = False
            elif PITCH.collidepoint(e.pos):
                g = by_frame.get(frames[i])
                if g is not None and len(g):
                    mx, my = to_m(*e.pos); d = np.hypot(g.x - mx, g.y - my)
                    sel_id = int(g.id.values[int(np.argmin(d.values))]) if d.min() < 3 else None
        if e.type == pygame.MOUSEBUTTONUP: dragging = False
    if dragging:
        mx = pygame.mouse.get_pos()[0]
        i = int(np.clip((mx - BAR.x) / BAR.w, 0, 1) * (len(frames) - 1))
    if writer:
        i += 1
        if i >= len(frames): writer.close(); pygame.quit(); sys.exit()
    elif playing:
        acc += dt * FPS * speed
        while acc >= 1: acc -= 1; i += 1
        if i >= len(frames): i = 0
    f = int(frames[i])

    screen.blit(pitch_bg, (0, 0))
    g = by_frame.get(f)
    sel = HEAT[heat_mode]
    if sel == "player": sel = ("id", sel_id) if sel_id is not None else None
    hs = heat_surface(sel, f) if sel else None
    if hs: screen.blit(hs, PITCH.topleft)
    vor_share = None
    if show_vor and g is not None:
        vs, vor_share = voronoi_surface(g)
        if vs: screen.blit(vs, PITCH.topleft)

    if g is not None:
        if show_trails:
            tr = people[(people.frame > f - 2 * FPS) & (people.frame <= f)]
            for pid, t in tr.groupby("id"):
                if len(t) > 1:
                    pygame.draw.lines(screen, TEAM.get(int(t.team.iat[0]), TEAM[-1]), False, [to_px(x, y) for x, y in zip(t.x, t.y)], 2)
        for _, r in g.iterrows():
            c = TEAM.get(int(r.team), TEAM[-1]); p = to_px(r.x, r.y)
            rad = 9 if r.role != "referee" else 6
            pygame.draw.circle(screen, c, p, rad); pygame.draw.circle(screen, BG, p, rad, 2)
            if r.role == "goalkeeper": pygame.draw.circle(screen, (90, 200, 255), p, rad + 3, 2)
            if int(r.id) == sel_id: pygame.draw.circle(screen, (240, 194, 75), p, rad + 6, 3)
            lab = small.render(str(int(r.id)), True, BG if int(r.team) == 0 else INK)
            screen.blit(lab, lab.get_rect(center=p))
    b = ball.loc[f] if f in ball.index else None
    if b is not None and not np.isnan(b.x):
        bp = to_px(b.x, b.y)
        pygame.draw.circle(screen, (255, 255, 255), bp, 6); pygame.draw.circle(screen, (0, 0, 0), bp, 6, 2)
        if f in owner:
            gg = g[g.id == owner[f][0]] if g is not None else None
            if gg is not None and len(gg): pygame.draw.line(screen, (240, 194, 75), bp, to_px(gg.x.iat[0], gg.y.iat[0]), 2)

    # broadcast view, refreshed every frame while playing, on demand when scrubbing
    if playing or dragging or writer or vid_surf is None or video_frame.last != f:
        vs2 = video_frame(f); vid_surf = vs2 or vid_surf
    if vid_surf: screen.blit(vid_surf, VID.topleft)
    elif video is None:
        msg = font.render("Broadcast view: put the source clip at " + meta["source"], True, MUTE)
        screen.blit(msg, msg.get_rect(center=VID.center))
    pygame.draw.rect(screen, LINE, VID, 1)

    # stats panel
    share, comp, att, done = stats(f)
    y = PANEL.y
    screen.blit(big.render("Ball control", True, INK), (PANEL.x, y)); y += 40
    tot = PANEL.w
    a = int(tot * share[0] / 100) if share[0] + share[1] else tot // 2
    pygame.draw.rect(screen, TEAM[0], (PANEL.x, y, a, 16)); pygame.draw.rect(screen, TEAM[1], (PANEL.x + a, y, tot - a, 16)); y += 24
    screen.blit(font.render(f"{NAME[0]} {share[0]:.0f}%   {NAME[1]} {share[1]:.0f}%   (nearest player within {clean.CONTROL_M} m)", True, MUTE), (PANEL.x, y)); y += 30
    screen.blit(font.render(f"Passes completed:  {NAME[0]} {comp[0]}/{att[0]}   {NAME[1]} {comp[1]}/{att[1]}", True, INK), (PANEL.x, y)); y += 26
    if vor_share is not None:
        screen.blit(font.render(f"Space controlled:  {NAME[0]} {vor_share * 100:.0f}%   {NAME[1]} {(1 - vor_share) * 100:.0f}%", True, INK), (PANEL.x, y)); y += 26
    if sel_id is not None:
        t = people[(people.id == sel_id) & (people.frame <= f)]
        if len(t):
            dist = np.hypot(t.x.diff(), t.y.diff()).fillna(0).clip(upper=0.5).sum()
            cur = t.kmh.iat[-1]; top = t.kmh.max()
            screen.blit(font.render(f"Player {sel_id} ({NAME.get(int(t.team.iat[0]), 'referee')}):  {cur:.1f} km/h now, top {top:.1f} km/h, {dist:.0f} m covered", True, (240, 194, 75)), (PANEL.x, y)); y += 26
    if done:
        last = done[-1]
        screen.blit(small.render(f"Last ball transfer at {last['frame'] / FPS:.1f}s: {last['from']} to {last['to']} ({'completed' if last['complete'] else 'turnover'})", True, MUTE), (PANEL.x, y))

    # header and timeline
    screen.blit(big.render("Tactical replay", True, INK), (30, 20))
    mode = ["heat off", f"heat {NAME[0]}", f"heat {NAME[1]}", "heat selected player"][heat_mode]
    screen.blit(font.render(f"{f / FPS:5.1f}s   {speed}x   {'playing' if playing else 'paused'}   {mode}   trails {'on' if show_trails else 'off'}   space {'on' if show_vor else 'off'}", True, MUTE), (270, 28))
    pygame.draw.rect(screen, (40, 70, 55), BAR, border_radius=7)
    pygame.draw.rect(screen, (240, 194, 75), (BAR.x, BAR.y, BAR.w * i / (len(frames) - 1), BAR.h), border_radius=7)
    for p in pass_list:                       # pass ticks on the timeline
        x = BAR.x + BAR.w * (p["frame"] - frames[0]) / (len(frames) - 1)
        pygame.draw.line(screen, TEAM[p["team"]] if p["complete"] else (229, 72, 77), (x, BAR.y - 8), (x, BAR.y - 2), 2)
    pygame.draw.circle(screen, INK, (BAR.x + BAR.w * i / (len(frames) - 1), BAR.centery), 10)
    screen.blit(small.render("Space play/pause   arrows step (shift = 1 s)   1-4 speed   T trails   H heat map   V team space   click a player to follow   R clear", True, MUTE), (30, H - 30))
    pygame.display.flip()
    if writer: writer.send(pygame.image.tobytes(screen, "RGB"))
    if snap:
        pygame.image.save(screen, snap.split(":", 1)[1]); pygame.quit(); sys.exit()
