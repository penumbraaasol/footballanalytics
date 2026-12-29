"""Inject data/arsenal_real_madrid_2026.json into site/template.html -> site/index.html."""
from pathlib import Path
root = Path(__file__).resolve().parent.parent
data = (root / 'data/arsenal_real_madrid_2026.json').read_text().replace('</', '<\\/')
out = root / 'site/index.html'; out.parent.mkdir(exist_ok=True)
media = (root / 'data/arsenal_real_madrid_2026_media.json').read_text().replace('</', '<\\/')
models = (root / 'data/arsenal_real_madrid_2026_models.json').read_text().replace('</', '<\\/')
out.write_text((root / 'site/template.html').read_text().replace('__DATA__', data).replace('__MEDIA__', media).replace('__MODELS__', models).replace('__MOVEMENT__', '../../football-cv/site/'))
print('wrote', out.relative_to(root))
