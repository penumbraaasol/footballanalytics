"""Inject data/clasico_2016.json into site/template.html -> site/index.html (one self-contained page)."""
from pathlib import Path
root = Path(__file__).resolve().parent.parent


def page():
    """The template with its stylesheet and script inlined, so the built page is one self-contained file."""
    site = root / 'site'
    return (site / 'template.html').read_text().replace('__CSS__', (site / 'style.css').read_text()).replace('__JS__', (site / 'app.js').read_text())


data = (root / 'data/clasico_2016.json').read_text().replace('</', '<\\/')
(root / 'site/index.html').write_text(page().replace('__DATA__', data))
print('wrote site/index.html')
