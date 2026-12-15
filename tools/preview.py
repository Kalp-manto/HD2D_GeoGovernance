"""把选定素材放大导出到 tools/_preview，便于肉眼检查像素细节。"""
import os
import sys
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.path.join(ROOT, 'public', 'art')
DST = os.path.join(ROOT, 'tools', '_preview')

def main(args):
    k = 3
    os.makedirs(DST, exist_ok=True)
    for rel in args:
        p = os.path.join(SRC, rel)
        if not os.path.exists(p):
            print('missing', rel)
            continue
        im = Image.open(p)
        im = im.resize((im.width * k, im.height * k), Image.NEAREST)
        dst = os.path.join(DST, rel.replace('\\', '_').replace('/', '_'))
        im.save(dst)
        print(dst, im.size)

if __name__ == '__main__':
    main(sys.argv[1:])
