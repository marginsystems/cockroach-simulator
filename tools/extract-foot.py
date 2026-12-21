"""Extract the left foot from MPFB's CC0 data/3dobjs/base.obj in millimetres."""
import json
import sys
from pathlib import Path

vertices, position, index, used = [], [], [], {}
group = None
for row in Path(sys.argv[1]).read_text().splitlines():
    if row.startswith('v '):
        vertices.append(tuple(map(float, row.split()[1:4])))
    if row.startswith('g '):
        group = row.split()[1]
    if group != 'body' or not row.startswith('f '):
        continue
    face = [int(token.split('/')[0])-1 for token in row.split()[1:]]
    if any(vertices[i][0] < 0 or vertices[i][1] > -6.29 for i in face):
        continue
    for i in face:
        if i not in used:
            used[i] = len(used)
            x, y, z = vertices[i]
            position.extend([round(100*x-222, 1), round(100*y+816.8, 1), round(105*z-5, 1)])
    for i in range(2, len(face)):
        index.extend([used[face[0]], used[face[i-1]], used[face[i]]])
Path('foot.json').write_text(json.dumps(dict(position=position, index=index), separators=(',', ':')))
