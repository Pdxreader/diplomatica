#!/usr/bin/env python3
"""Turn downloaded country photos (JPEG) into WebP and point data/media.json at them.

Run after `npm run refresh:photos` (the "Refresh photos" GitHub Action does). Photo rows
whose path ends in .jpg get a .webp copy at quality 80 for both sizes; the JPEGs are
removed. Rows that already point at .webp are left alone. Needs Pillow.
"""
import json
import os
import sys

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MANIFEST = os.path.join(ROOT, 'data', 'media.json')


def to_webp(rel):
    src = os.path.join(ROOT, 'public', rel.lstrip('/'))
    dst_rel = rel[:-4] + '.webp'
    im = Image.open(src)
    kw = {'quality': 80, 'method': 6}
    if im.info.get('icc_profile'):
        kw['icc_profile'] = im.info['icc_profile']
    im.convert('RGB').save(os.path.join(ROOT, 'public', dst_rel.lstrip('/')), 'WEBP', **kw)
    os.remove(src)
    return dst_rel


def main():
    rows = json.load(open(MANIFEST, encoding='utf-8'))
    n = 0
    for r in rows:
        if r.get('kind') != 'photo' or not r['path'].endswith('.jpg'):
            continue
        r['path'] = to_webp(r['path'])
        if r.get('path_small', '').endswith('.jpg'):
            r['path_small'] = to_webp(r['path_small'])
        n += 1
    with open(MANIFEST, 'w', encoding='utf-8') as f:
        f.write(json.dumps(rows, indent=2, ensure_ascii=False) + '\n')
    print(f'photos: {n} converted to WebP', file=sys.stderr)


if __name__ == '__main__':
    main()
