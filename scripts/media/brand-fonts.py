"""Brand kit helpers (run once when the wordmark or brand fonts change):

  python3 scripts/media/brand-fonts.py

1. Outlines the "Diplomatica" wordmark in Inter Display SemiBold and writes the path to
   data/brand-wordmark.json, so the logo SVGs need no font.
2. Subsets Inter Display, Inter and JetBrains Mono (SIL Open Font License 1.1) to Latin
   WOFF2 files in public/fonts/ for the type specimens on /brand/.

Needs fontTools and brotli (pip install fonttools brotli) and the fonts installed in
/usr/share/fonts (fonts-inter, fonts-jetbrains-mono).
"""
import json, os, subprocess, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
INTER = '/usr/share/fonts/opentype/inter'
MONO = '/usr/share/fonts/truetype/jetbrains-mono'

def outline(font_path, text, tracking=-0.02):
    f = TTFont(font_path)
    gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    hmtx = f['hmtx']
    x = 0; parts = []
    kern = {}
    for ch in text:
        name = cmap[ord(ch)]
        pen = SVGPathPen(gs, lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
        from fontTools.pens.transformPen import TransformPen
        tp = TransformPen(pen, (1, 0, 0, -1, x, 0))
        gs[name].draw(tp)
        parts.append(pen.getCommands())
        x += hmtx[name][0] + tracking * upm
    x -= tracking * upm
    bp = BoundsPen(gs)
    os2 = f['OS/2']
    return {'d': ' '.join(parts), 'advance': round(x), 'capHeight': os2.sCapHeight, 'xHeight': os2.sxHeight,
            'ascender': os2.sTypoAscender, 'descender': os2.sTypoDescender, 'unitsPerEm': upm,
            'font': os.path.basename(font_path), 'text': text}

wm = outline(f'{INTER}/InterDisplay-SemiBold.otf', 'Diplomatica')
with open(os.path.join(ROOT, 'data/brand-wordmark.json'), 'w') as fh:
    json.dump(wm, fh)
print('wordmark', wm['advance'], len(wm['d']))

LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
jobs = [
    (f'{INTER}/InterDisplay-SemiBold.otf', 'inter-display-semibold.woff2'),
    (f'{INTER}/Inter-Regular.otf', 'inter-regular.woff2'),
    (f'{INTER}/Inter-SemiBold.otf', 'inter-semibold.woff2'),
    (f'{MONO}/JetBrainsMono-Regular.ttf', 'jetbrains-mono-regular.woff2'),
]
for src, out in jobs:
    subprocess.run([sys.executable, '-m', 'fontTools.subset', src, f'--unicodes={LATIN}', '--flavor=woff2',
                    '--layout-features=kern,liga,calt,tnum,ss01,cv11', f'--output-file={os.path.join(ROOT, "public/fonts", out)}'], check=True)
    print(out, os.path.getsize(os.path.join(ROOT, 'public/fonts', out)))
