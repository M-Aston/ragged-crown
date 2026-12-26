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


ALL = dict(sk_pair=sk_pair, sk_hymn=sk_hymn, parchment=parchment, book=book, sk_tally=sk_tally, sk_rota=sk_rota, sk_key=sk_key, sk_crate=sk_crate)
