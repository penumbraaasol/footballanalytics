"""Inject the clips' web.json into site/template.html -> site/index.html.

    .venv/bin/python site/render.py data/2e57b9_0:"Clip A, with a staged close-up" data/0bfacc_0:"Clip B" [--back URL] [--video]
"""
import json, sys
from pathlib import Path
root = Path(__file__).resolve().parent.parent


def page():
    """The template with its stylesheet and script inlined, so the built page is one self-contained file."""
    site = root / 'site'
    return (site / 'template.html').read_text().replace('__CSS__', (site / 'style.css').read_text()).replace('__JS__', (site / 'app.js').read_text())


args = [a for a in sys.argv[1:] if not a.startswith('--')]
back = sys.argv[sys.argv.index('--back') + 1] if '--back' in sys.argv else ''
args = [a for a in args if a != back]
clips = []
for a in args:
    path, label = a.split(':', 1)
    w = json.loads((root / path / 'web.json').read_text()); w['label'] = label
    if '--video' in sys.argv and (root / path / 'annotated.mp4').exists():   # local page only: footage is not ours to publish
        w['video'] = f'../{path}/annotated.mp4'
    clips.append(w)
data = json.dumps(clips, separators=(',', ':')).replace('</', '<\\/')
link = f'<a href="{back}">Match analysis: Arsenal 2–4 Real Madrid</a>' if back else ''
html = page().replace('__DATA__', data).replace('__BACKLINK__', link)
(root / 'site/index.html').write_text(html)
print('wrote site/index.html', round(len(html) / 1024), 'KB')
