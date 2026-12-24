"""Contact sheets for reviewing art by eye: python preview.py <folder>"""
import os, sys
from PIL import Image
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets')
S = sys.argv[1]
for n in ('props', 'fx', 'ui'):
    im = Image.open(f'{A}/{n}/{n}.png')
    bg = Image.new('RGBA', im.size, (20, 18, 30, 255) if n == 'fx' else (70, 68, 92, 255))
    bg.alpha_composite(im)
    bg.resize((im.width * 3, im.height * 3), 0).save(f'{S}/{n}.png')
o = Image.new('RGBA', (272, 96), (90, 60, 90, 255))
o.alpha_composite(Image.open(f'{A}/tiles/dungeon.png'), (0, 0))
o.alpha_composite(Image.open(f'{A}/tiles/throne.png'), (144, 0))
o.resize((1632, 576), 0).save(f'{S}/tiles.png')
