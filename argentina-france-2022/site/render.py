"""Inject data/argentina_france_2022.json into site/template.html -> site/index.html."""
from pathlib import Path
root = Path(__file__).resolve().parent.parent


def page():
    """The template with the shared engine's stylesheet and script inlined, so the built page is one self-contained file."""
    eng = root.parent / 'engine'
    return (root / 'site/template.html').read_text().replace('__CSS__', (eng / 'style.css').read_text()).replace('__JS__', (eng / 'app.js').read_text())


data = (root / 'data/argentina_france_2022.json').read_text().replace('</', '<\\/')
out = root / 'site/index.html'; out.parent.mkdir(exist_ok=True)
media = (root / 'data/argentina_france_2022_media.json').read_text().replace('</', '<\\/')
models = (root / 'data/argentina_france_2022_models.json').read_text().replace('</', '<\\/')
out.write_text(page().replace('__DATA__', data).replace('__MEDIA__', media).replace('__MODELS__', models))
print('wrote', out.relative_to(root))
