"""Inject data/clasico_2016.json into site/template.html -> site/index.html (one self-contained page)."""
from pathlib import Path
root = Path(__file__).resolve().parent.parent
data = (root / 'data/clasico_2016.json').read_text().replace('</', '<\\/')
(root / 'site/index.html').write_text((root / 'site/template.html').read_text().replace('__DATA__', data))
print('wrote site/index.html')
