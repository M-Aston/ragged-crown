"""Paper, books and ink: the art behind the page overlay. Each function returns one image."""
import random
from core import *
import props, props2, props3
from scipy.ndimage import gaussian_filter, zoom

LIN = ramp('6e5a48', '9c8360', 'c2a97c', 'd9c598', 'e8d9b0', 'f3e8c8')
INKB = hx('43291f')


def noise(w, h, cell, seed):
    r = np.random.RandomState(seed).rand(h // cell + 3, w // cell + 3)
    return zoom(r, cell, order=1)[:h, :w]


def sheet_mask(w, h, seed, tear=5):
    """A sheet with uneven, torn edges."""
    rnd = np.random.RandomState(seed)
    def edge(n):
        a = gaussian_filter(rnd.rand(n) * 2 - 1, 2.2, mode='wrap') * tear * 1.7 + (gaussian_filter(rnd.rand(n) * 2 - 1, .6)) * 1.4
        return tear + a
    yy, xx = np.mgrid[0:h, 0:w]
    m = (yy > edge(w)[xx]) & (yy < h - 1 - edge(w)[xx]) & (xx > edge(h)[yy]) & (xx < w - 1 - edge(h)[yy])
    lab, _ = ndimage.label(m)
    return lab == lab[h // 2, w // 2]


def tone(c, m, v):
    i = np.clip(np.round(v), 0, 5).astype(int)
    c.rgb[m] = LIN[i][m]; c.a[m] = 255


def parchment():
    w, h = 168, 124
    c = Canvas(w, h)
    m = sheet_mask(w, h, 3)
    d = ndimage.distance_transform_edt(m)
    v = 4.1 + (noise(w, h, 14, 1) - .5) * .9 + (noise(w, h, 3, 2) - .5) * .7 - np.clip(1 - d / 7, 0, 1) * 2.4
    v -= np.where(np.abs(c.iy - 60 - np.sin(c.ix * .06) * 1.2) < 1, 1, 0); v += np.where(np.abs(c.iy - 62 - np.sin(c.ix * .06) * 1.2) < 1, .6, 0)  # the fold
    r = np.hypot(c.ix - 134, c.iy - 96); v -= np.where(np.abs(r - 13) < 1.2 + noise(w, h, 5, 4), .9, 0)  # a cup stood here
    tone(c, m, v)
    e = m & ~ndimage.binary_erosion(m); c.rgb[e] = LIN[0]
    return c


def book():
    w, h = 300, 178
    c = Canvas(w, h)
    lea = R['leather']
    c.part(c.rect(3, 6, 294, 168, 5), lea, bias=-.3, tex=lambda x, y: (noise(w, h, 4, 8) - .5) * 1.3)
    for x, y in ((3, 6), (283, 6), (3, 160), (283, 160)):
        c.part(c.rect(x, y, 14, 14, 3), R['gold'], bias=-.5)
    for k in range(3):  # page edges
        c.part(c.rect(10 - k, 9 + k, 280 + k * 2, 158, 2), LIN, outline=tuple(LIN[0]), bias=-1.4)
    m = c.rect(12, 8, 276, 156, 1).m
    curve = np.abs(c.ix - 150)
    lift = np.round(3.0 * np.exp(-((curve - 60) / 55.0) ** 2)).astype(int)
    m2 = m & (c.iy >= 11 - lift) & (c.iy <= 163 - lift) | (m & (c.iy > 11) & (c.iy < 160))
    v = 4.2 + (noise(w, h, 12, 5) - .5) * .5 + (noise(w, h, 2, 6) - .5) * .5 - 3.2 * np.exp(-curve / 7.0) - .8 * np.exp(-((curve - 16) / 10.0) ** 2) - np.clip(1 - (138 - curve) / 8.0, 0, 1) * 1.1
    tone(c, m2, v)
    c.rgb[8:166, 149:151] = LIN[0]
    s = c.poly([(216, 6), (228, 6), (228, 176), (222, 170), (216, 176)], 2); s.m &= (c.iy < 12) | (c.iy > 162)
    c.part(s, R['red'], outline=None)
    return c


def redraw(src, w, h, dark):
    """Copies a glowing or painted sprite as ink on paper."""
    c = Canvas(w, h)
    c.a = src.a.copy(); c.rgb[:] = dark
    return c


def sk_tally():
    a = props.tally()[0]
    return redraw(a, a.w, a.h, INKB)


def sk_rota():
    c = Canvas(56, 46)
    for r in range(4):
        y = 4 + r * 11
        props2.numeral(c, 8, y, r + 1, INKB, 6)
        if props2.ROTA[r]:
            for j, row in enumerate(['...#...', '..##...', '..###..', '.####..', '.#####.', '.##.##.', '..###..']):
                for i, ch in enumerate(row):
                    if ch == '#':
                        c.px(32 + i, y + j - 1, INKB)
        else:
            for i in range(6):
                c.px(32 + i, y + i, INKB); c.px(37 - i, y + i, INKB)
    return c


def sk_key():
    c = Canvas(52, 24)
    props2.keyshape(c, 3, 4, INKB, 1.4)
    return c


def sk_crate():
    """The weight, the plate and the water going down."""
    c = Canvas(60, 46)
    for a, b in (((18, 6), (38, 6)), ((38, 6), (38, 22)), ((38, 22), (18, 22)), ((18, 22), (18, 6)), ((18, 6), (38, 22)), ((12, 40), (46, 40)), ((14, 38), (44, 38)), ((28, 26), (28, 34)), ((25, 31), (28, 34)), ((31, 31), (28, 34))):
        c.line(a, b, INKB)
    for x in range(0, 60):
        c.px(x, 14 + round(math.sin(x * .7)), INKB) if x < 15 or x > 41 else None
    return c


def sk_pair():
    """Two hands, two levers."""
    c = Canvas(52, 34)
    for x, g in ((6, 'moon'), (36, 'crown')):
        props3.glyph(c, g, x, 2, INKB, INKB)
        c.line((x + 4, 14), (x + 4, 26), INKB); c.line((x, 27), (x + 8, 27), INKB); c.line((x + 2, 14), (x + 6, 14), INKB)
    for x in range(19, 34, 3):
        c.px(x, 20, INKB)
    return c


def sk_hymn():
    c = Canvas(64, 22)
    for i, k in enumerate(props3.HYMN):
        props3.tinybell(c, 9 + i * 15, 16, k, INKB)
    return c


class Ink:
    """A picture gone over with a pen: dark outlines, and dots where the shadows are."""
    def __init__(self, w, h):
        self.im = Image.new('RGBA', (w, h))

    def add(self, src, x, y, flip=False, down=False, faint=False):
        """Draws a sprite with its feet at x, y. `down` hangs it upside down, like something in water."""
        im = src.image() if hasattr(src, 'image') else src
        box = im.getbbox(); im = im.crop(box)
        if flip:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        if down:
            im = im.transpose(Image.FLIP_TOP_BOTTOM)
        p = np.asarray(im).astype(int); a = p[..., 3] > 0; v = p[..., :3] @ np.array([.3, .55, .15]) / 255
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
        edge = a & ~ndimage.binary_erosion(a)
        on = edge | (a & (v < .17)) | (a & (v < .4) & ((xx + yy) % 2 == 0)) | (a & (v < .55) & (xx % 2 == 0) & (yy % 2 == 0))
        if faint:
            on &= (yy % 4 != 0); a &= (yy % 4 != 0)
        out = np.zeros(p.shape, np.uint8); out[a] = (*LIN[4], 255); out[on] = (*INKB, 255)
        self.im.alpha_composite(Image.fromarray(out, 'RGBA'), (int(x - im.width / 2), int(y if down else y - im.height)))
        return self

    def ground(self, y, x0=2, x1=None):
        for x in range(x0, x1 or self.im.width - 2):
            if (x * 7) % 11 > 1:
                self.im.putpixel((x, y + (1 if (x // 9) % 3 == 0 else 0)), (*INKB, 255))
        return self

    def image(self):
        return self.im


def man(tier, anim='idle', i=0):
    import hero
    return hero.draw(tier, anim, i, dict(hero.ANIMS)[anim])


def sk_coat():
    import props4
    return Ink(92, 52).ground(48).add(props4.bin_()[0], 30, 48).add(man('prisoner', 'reach', 2), 62, 48, flip=True)


def sk_child():
    import props4
    return Ink(92, 52).ground(48).add(man('jerkin_none', 'reach', 1), 30, 48).add(props4.child()[6], 62, 48, flip=True)


def sk_pool():
    k = Ink(92, 88).ground(40, 2, 24).ground(40, 66, 90)
    return k.add(man('studded_none', 'kneel', 2), 44, 40).add(man('dawn', 'idle', 0), 46, 43, down=True, faint=True)


def sk_kneel():
    import props4
    return Ink(92, 52).ground(48).add(props4.kneeler()[0], 28, 48).add(man('mail_none'), 68, 48, flip=True)


def sk_storm():
    return Ink(104, 58).ground(54).add(man('storm', 'kneel', 3), 34, 54).add(man('runed_none'), 78, 54, flip=True)


def sk_goodbye():
    import props4
    return Ink(92, 52).ground(48).add(man('plate_none', 'kneel', 3), 32, 48).add(props4.child()[6], 58, 48, flip=True)


def sk_crown():
    return Ink(60, 46).add(props3.crown()[0].image().resize((48, 36), 0), 30, 44)


def sk_twin():
    k = Ink(104, 52).ground(48).add(man('aegis_none'), 26, 48).add(man('aegis_none', 'attack', 1), 78, 48, flip=True)
    for y in range(2, 48):
        k.im.putpixel((52 + (1 if (y // 5) % 2 else 0), y), (*INKB, 255))
    return k


def sk_sword():
    import props4
    return Ink(100, 34).add(props4.reforge()[0].image().crop((0, 14, 96, 34)), 50, 30)


def sk_captain():
    import soldiers
    k = Ink(104, 122).ground(118).add(soldiers.standard()[0], 80, 118)
    return k.add(soldiers.one('captain', 'idle', 0, 6), 40, 118)


def sk_head():
    import props4
    return Ink(60, 50).ground(46).add(props4.stonehead()[0], 30, 46)


def sk_empty():
    import soldiers
    return Ink(104, 52).ground(48).add(soldiers.one('footman', 'rise', 0, 6), 24, 48).add(man('jerkin_none', 'run', 2), 74, 48)


def sk_minder():
    import winding
    return Ink(96, 76).ground(72).add(winding.one('idle', 0), 48, 72)


def sk_lies():
    k = Ink(84, 58).ground(54)
    for x in range(14, 62):
        for d in (0, 1):
            k.im.putpixel((x, 16 + d + (1 if (x // 6) % 3 == 0 else 0)), (*INKB, 255))
            if 20 < x < 52:
                k.im.putpixel((x, 12 + (1 if (x // 5) % 3 == 1 else 0)), (*INKB, 255))
    for i in range(12):
        for d in (0, 1):
            k.im.putpixel((61 - i, 16 - i + d), (*INKB, 255)); k.im.putpixel((61 - i, 17 + i + d), (*INKB, 255))
    star = ['....#....', '....#....', '...#.#...', '####.####', '.#.....#.', '..#...#..', '..#.#.#..', '.##...##.', '.#.....#.']
    for j, r in enumerate(star):
        for i, c in enumerate(r):
            if c == '#':
                k.im.putpixel((16 + i, 41 + j), (*INKB, 255))
    return k


def icon(px):
    """The crown on a dark stone, for browser tabs, home screens and the taskbar."""
    w = 32
    c = Canvas(w, w)
    c.part(c.rect(0, 0, w, w, 4), R['bgstone'], outline=None, bias=.6)
    s = c.rect(4, 19, 24, 8, 2.4)
    for x, top in ((4, 8), (12.5, 4), (21, 11)):  # one point has been broken short
        s = s | c.poly([(x, 20), (x + 7, 20), (x + 3.5, top)], 2.2)
    c.part(s, R['gold'], gloss=True, bias=.5)
    for x in (8, 16, 24):
        c.part(c.ell((x, 23), 1.6, 1.6), R['violet'], bias=1.4)
    c.line((12, 19), (14, 26), INKB)
    return c.image().resize((px, px), 0)


ALL = dict(sk_pair=sk_pair, sk_hymn=sk_hymn, parchment=parchment, book=book, sk_tally=sk_tally, sk_rota=sk_rota, sk_key=sk_key, sk_crate=sk_crate,
           sk_coat=sk_coat, sk_child=sk_child, sk_pool=sk_pool, sk_kneel=sk_kneel, sk_storm=sk_storm, sk_goodbye=sk_goodbye, sk_crown=sk_crown, sk_twin=sk_twin, sk_sword=sk_sword, sk_captain=sk_captain, sk_head=sk_head, sk_empty=sk_empty, sk_minder=sk_minder, sk_lies=sk_lies)
