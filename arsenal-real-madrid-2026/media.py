"""Build data/arsenal_real_madrid_2026_media.json: club crests, the competition logo and player portraits as data URIs.

Crests and the competition logo come from ESPN's image CDN. Portraits are free-licensed Wikimedia Commons
photos of each player in his club kit (picked by eye, face-cropped by the fetch script), each with its photographer and licence for the credit line.
The downloads live in data/img/ (see the fetch script); this step only crops, shrinks and encodes.
"""
import base64, io, json, re
from pathlib import Path
from PIL import Image

IMG = Path('data/img')
def uri(im, size, q=72):
    buf = io.BytesIO(); im.save(buf, 'WEBP', quality=q, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()

out = {'crest': {}, 'photo': {}, 'credit': {}}
for k in ('ars', 'rma', 'ucl'):
    im = Image.open(IMG / f'{k}.png').convert('RGBA'); im.thumbnail((200, 200), Image.LANCZOS)
    out['crest'][k] = uri(im, 200, 88)
# A photo in his Arsenal or Real Madrid kit where there is one, otherwise his Wikipedia portrait.
for pid, c in json.load(open(IMG / 'credits.json')).items():
    im = Image.open(IMG / f'w{pid}.jpg').convert('RGB'); w, h = im.size
    side = min(w, int(h * .62)); left = (w - side) // 2; top = int(h * .02) if h > w else 0
    im = im.crop((left, top, left + side, top + side)).resize((168, 168), Image.LANCZOS)
    out['photo'][c['name']] = uri(im, 168)
    out['credit'][c['name']] = f"{c['artist'] or 'Unknown'}, {c['license']}, via Wikimedia Commons, cropped"
picks = json.load(open(IMG / 'club_picks.json'))
for pid, c in picks.items():
    if c.get('skip'): continue
    im = Image.open(IMG / f'club_{pid}.jpg').convert('RGB').resize((168, 168), Image.LANCZOS)
    artist = re.sub(r'<[^>]+>', '', c['artist'] or 'Unknown').strip()
    out['photo'][c['name']] = uri(im, 168)
    out['credit'][c['name']] = f"{artist}, {c['license']}, via Wikimedia Commons, cropped"
Path('data/arsenal_real_madrid_2026_media.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(len(out['photo']), 'portraits,', round(Path('data/arsenal_real_madrid_2026_media.json').stat().st_size / 1024), 'KB')
