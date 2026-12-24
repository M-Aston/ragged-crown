"""Lit room mock-ups, using the same maths as the game's lights.

python mock.py <folder>   writes cell.png and throne.png at 480 x 270
"""
import json, os, random, sys
from core import *
from scipy.ndimage import gaussian_filter
import hero, scenes

A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets')
im = lambda *p: np.asarray(Image.open(os.path.join(A, *p)).convert('RGBA'))
P, PN, PJ = im('props', 'props.png'), im('props', 'props_n.png'), json.load(open(f'{A}/props/props.json'))['frames']
X, XJ = im('fx', 'fx.png'), json.load(open(f'{A}/fx/fx.json'))['frames']
U, UJ = im('ui', 'ui.png'), json.load(open(f'{A}/ui/ui.json'))['frames']
VW, VH = 480, 270


def cut(src, j, key):
    f = j[key]['frame']
    return src[f['y']:f['y'] + f['h'], f['x']:f['x'] + f['w']]


class Room:
    def __init__(s):
        s.alb = np.zeros((VH, VW, 3), np.float32)
        s.nrm = np.zeros((VH, VW, 3), np.float32); s.nrm[..., 2] = 1
        s.emi = np.zeros((VH, VW, 3), np.float32)

    def blit(s, a, n, x, y, glow=None):
        h, w = a.shape[:2]
        x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + w, VW), min(y + h, VH)
        if x0 >= x1 or y0 >= y1:
            return
        a, n = a[y0 - y:y1 - y, x0 - x:x1 - x], n[y0 - y:y1 - y, x0 - x:x1 - x]
        m = a[..., 3] > 0
        s.alb[y0:y1, x0:x1][m] = a[..., :3][m] / 255
        v = n[..., :3][m] / 127.5 - 1
        v[:, 1] *= -1
        s.nrm[y0:y1, x0:x1][m] = v
        s.emi[y0:y1, x0:x1][m] = 0
        if glow is not None:
            g = m & glow(a)
            s.emi[y0:y1, x0:x1][g] = a[..., :3][g] / 255


def hot(a):
    """Flames, moonlit glyphs and gems glow by themselves."""
    r, g, b = (a[..., i].astype(int) for i in range(3))
    f = {tuple(c) for c in R['fire'][1:]}
    m = np.zeros(r.shape, bool)
    for c in f:
        m |= (r == c[0]) & (g == c[1]) & (b == c[2])
    return m


def over(img, a, x, y, add_=False, k=1.0):
    h, w = a.shape[:2]
    x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + w, VW), min(y + h, VH)
    a = a[y0 - y:y1 - y, x0 - x:x1 - x]
    m = a[..., 3] > 0
    t = img[y0:y1, x0:x1]
    t[m] = np.clip(t[m] + a[..., :3][m] / 255 * k, 0, 1) if add_ else t[m] * (1 - k) + a[..., :3][m] / 255 * k


def render(name, action=None):
    S = scenes.SCENES[name]
    r = Room()
    t, tn = im('tiles', S['tiles'] + '.png'), im('tiles', S['tiles'] + '_n.png')
    tile = lambda c, w: (t[w * 16:w * 16 + 16, c * 16:c * 16 + 16], tn[w * 16:w * 16 + 16, c * 16:c * 16 + 16])
    g = S['solid']
    sol = lambda x, y: not (0 <= x < 30 and 0 <= y < 17) or g[y][x] == '#'
    for y in range(17):
        for x in range(30):
            r.blit(*tile(x % 4 + (4 if sol(x, y) else 0), y % 4), x * 16, y * 16)
            if sol(x, y):
                if not sol(x, y - 1): r.blit(*tile(x % 4, 4), x * 16, y * 16)
                if not sol(x, y + 1): r.blit(*tile(4 + x % 2, 4), x * 16, y * 16)
                if not sol(x - 1, y): r.blit(*tile(6, 4), x * 16, y * 16)
                if not sol(x + 1, y): r.blit(*tile(7, 4), x * 16, y * 16)
    for i, (key, x, y) in enumerate(S['props']):
        k = key if key in PJ else f'{key}_{i % 4}'
        a, n = cut(P, PJ, k), cut(PN, PJ, k)
        lit = key in ('torch', 'brazier', 'door_0', 'tally_0', 'rose_0') or key == 'window_1'
        r.blit(a, n, x - a.shape[1] // 2, y - a.shape[0], hot if key in ('torch', 'brazier', 'door_0') else (lambda q: q[..., 2] > 120) if lit else None)
    anim, fr = action or ('idle', 0)
    f = hero.draw(S['tier'], anim, fr, dict(hero.ANIMS)[anim])
    hxy = S['hero']
    r.blit(np.asarray(f.image()), np.asarray(f.normal()), hxy[0] - hero.GX, hxy[1] - hero.GY, hot if S['tier'] == 'dawn' else None)

    yy, xx = np.mgrid[0:VH, 0:VW] + 0.5
    amb = np.array([S['ambient'] >> 16, S['ambient'] >> 8 & 255, S['ambient'] & 255]) / 255
    lit = np.zeros((VH, VW, 3)) + amb
    extra = [[hxy[0] + 40, hxy[1] - 40, 230, 0xffc060, 3.2, 30, '']] if action else []
    for lx, ly, rad, col, inten, z, _ in S['lights'] + extra:
        c = np.array([col >> 16, col >> 8 & 255, col & 255]) / 255
        dx, dy = lx - xx, ly - yy
        d = np.sqrt(dx * dx + dy * dy)
        att = np.clip(1 - (d / rad) ** 2, 0, 1) ** 2
        l = np.stack([dx, dy, np.full_like(dx, z)], -1)
        l /= np.linalg.norm(l, axis=-1, keepdims=True)
        lit += (np.clip((r.nrm * l).sum(-1), 0, 1) * att * inten)[..., None] * c
    img = np.clip(r.alb * lit, 0, 1)
    m = r.emi.sum(-1) > 0
    img[m] = np.maximum(img[m], r.emi[m])
    # light beam
    bm = Image.new('L', (VW, VH))
    ImageDraw.Draw(bm).polygon([tuple(p) for p in S['beam']], fill=255)
    b = np.asarray(bm, np.float32) / 255 * np.clip(1.1 - yy / 330, 0, 1)
    solid = np.array([[sol(int(x // 16), int(y // 16)) for x in range(0, VW)] for y in range(0, VH, 16)]).repeat(16, 0)[:VH]
    tint = np.array([.42, .58, .95]) if name == 'cell' else np.array([.62, .5, .95])
    img = np.clip(img + (gaussian_filter(b, 1.2) * ~solid * .17)[..., None] * tint, 0, 1)
    glow = np.stack([gaussian_filter(r.emi[..., i], 9) for i in range(3)], -1)
    img = np.clip(img + glow * .9, 0, 1)
    rnd = random.Random(5)
    for _ in range(70):
        x, y = rnd.randrange(VW), rnd.randrange(30, 220)
        if b[y, x] > 0:
            img[y, x] = np.clip(img[y, x] + tint * rnd.uniform(.2, .7), 0, 1)
    if action:
        hx_, hy = hxy
        q = cut(X, XJ, 'sunburst_3'); over(img, q, hx_ + 74 - 80, hy - 22 - 80, False, .8)
        q = cut(X, XJ, 'shock_3'); over(img, q, hx_ + 60 - 64, hy - 34, True, 1)
        q = cut(X, XJ, 'slash_dawn_3'); over(img, q, hx_ - 34, hy - 84, True, .95)
        for _ in range(90):
            a, d = rnd.uniform(0, math.tau), abs(rnd.gauss(0, 60)) + 14
            x, y = int(hx_ + 66 + math.cos(a) * d), int(hy - 26 + math.sin(a) * d * .8)
            if 0 <= x < VW - 1 and 0 <= y < hy:
                c = R['fire'][rnd.choice((2, 3, 4))] / 255
                img[y, x] = c
                if rnd.random() < .35: img[y, x + 1] = c
    return img


def hud(img, hearts, gear, sel, prompt=None):
    for i in range(5):
        over(img, cut(U, UJ, f'heart_{0 if i < hearts else 2}'), 12 + i * 18, 10)
    for i in range(len(gear)):
        x = VW - 12 - (len(gear) - i) * 32
        over(img, cut(U, UJ, f'slot_{int(i == sel)}'), x, VH - 40)
        over(img, cut(U, UJ, f'icon_{gear[i]}'), x + 3, VH - 37)
    over(img, cut(U, UJ, 'journal_0'), VW - 34, 10)
    if prompt:
        over(img, cut(U, UJ, 'keycap_0'), *prompt)
        x, y = prompt
        for d in ((0, 0), (0, 1), (0, 2), (0, 3), (0, 4), (1, 0), (2, 0), (1, 2), (1, 4), (2, 4)):
            img[y + 4 + d[1], x + 6 + d[0]] = np.array(INK) / 255
    return img


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    sv = lambda i, n: Image.fromarray((i * 255).astype(np.uint8)).save(os.path.join(out, n), optimize=True)
    sv(hud(render('cell'), 5, [0], 0, (205, 206)), 'cell.png')
    sv(hud(render('throne', ('attack', 4)), 5, range(8), 7), 'throne.png')
