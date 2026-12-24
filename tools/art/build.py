"""Builds every sheet into public/assets. Run with `npm run art`."""
import json, os, sys, time
from concurrent.futures import ProcessPoolExecutor
from core import *
import hero, tiles, props, props2, pages, fx, ui, scenes

props.ALL.update(props2.ALL)
# Outfit plus whatever is in hand, as the levels need them
SHEETS = ['prisoner', 'guard', 'jerkin_none', 'jerkin_lantern', 'studded_none', 'studded_lantern', 'mail_none', 'mail_lantern', 'mail_hammer']

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets')


def save(im, *path):
    p = os.path.join(OUT, *path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, optimize=True)


def do_hero(tier):
    a, n = sheet(hero.frames(tier), 8)
    save(a, 'hero', f'{tier}.png'); save(n, 'hero', f'{tier}_n.png')


def do_tiles(kind):
    c = tiles.build(kind)
    save(c.image(), 'tiles', f'{kind}.png'); save(c.normal(), 'tiles', f'{kind}_n.png')


def do_atlas(name):
    """Shelf-pack named frames, with a 1 px gap, into a Phaser hash atlas."""
    mod = dict(props=props, fx=fx, ui=ui)[name]
    items = []
    for key, fn in mod.ALL.items():
        for i, f in enumerate(fn()):
            items.append((f'{key}_{i}', f))
    items.sort(key=lambda t: (-t[1].h, t[0]))
    W = 512
    x = y = row = 1
    pos = []
    for k, f in items:
        if x + f.w + 1 > W:
            x, y, row = 1, y + row + 1, 0
        pos.append((x, y)); x += f.w + 1; row = max(row, f.h)
    Ht = y + row + 1
    a, n = Image.new('RGBA', (W, Ht)), Image.new('RGBA', (W, Ht))
    fr = {}
    for (k, f), (px, py) in zip(items, pos):
        a.paste(f.image(), (px, py)); n.paste(f.normal(), (px, py))
        fr[k] = dict(frame=dict(x=px, y=py, w=f.w, h=f.h), rotated=False, trimmed=False,
                     spriteSourceSize=dict(x=0, y=0, w=f.w, h=f.h), sourceSize=dict(w=f.w, h=f.h))
    save(a, name, f'{name}.png')
    if name == 'props':
        save(n, name, f'{name}_n.png')
    with open(os.path.join(OUT, name, f'{name}.json'), 'w') as h:
        json.dump(dict(frames=dict(sorted(fr.items())), meta=dict(image=f'{name}.png', size=dict(w=W, h=Ht), scale='1')), h)


if __name__ == '__main__':
    t = time.time()
    with ProcessPoolExecutor(min(4, os.cpu_count() or 1)) as ex:
        jobs = [ex.submit(do_hero, k) for k in SHEETS + hero.TIERS]
        jobs += [ex.submit(do_tiles, k) for k in ('dungeon', 'throne', 'cistern', 'forge')]
        jobs += [ex.submit(do_atlas, j) for j in ('props', 'fx', 'ui')]
        for j in jobs:
            j.result()
    meta = dict(frame=[hero.FW, hero.FH], origin=[hero.GX, hero.GY], columns=8, tiers=hero.TIERS,
                anims={n: dict(row=r, frames=c) for r, (n, c) in enumerate(hero.ANIMS)},
                hands={n: [hero.draw('prisoner', n, i, c).hand for i in range(c)] for n, c in hero.ANIMS})
    with open(os.path.join(OUT, 'hero', 'hero.json'), 'w') as h:
        json.dump(meta, h, indent=1)
    with open(os.path.join(OUT, 'scenes.json'), 'w') as h:
        json.dump(scenes.SCENES, h)
    for name, fn in pages.ALL.items():
        save(fn().image(), 'pages', f'{name}.png')
    import peek  # needs the sheets above
    save(peek.render(), 'level1', 'peek.png')
    print(f'art built in {time.time() - t:.1f}s')
