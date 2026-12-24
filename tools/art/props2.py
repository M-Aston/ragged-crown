"""Props for levels 2 to 4. Same rules as props.py: each function returns a list of frames."""
import random
from core import *
import props
from props import GLYPH, flame

I, W, ST, G, B, RU, SN = R['iron'], R['wood'], R['steel'], R['gold'], R['bone'], R['rust'], R['stone']
VOID = hx('05040a')


def hook(c, x, y, b=1.4):
    c.part(c.cap((x - 3, y - 3), (x, y), 1.2) | c.cap((x, y), (x - 3, y + 3), 1.2), I, bias=b)


def gate():
    """A narrow barred gate, seen from the side."""
    c = Canvas(14, 64)
    for x in (2, 9):
        c.part(c.rect(x, 0, 3, 64, 1.5), I, bias=.5)
    for y in range(3, 62, 11):
        c.part(c.rect(1, y, 12, 3, 1.4), I, bias=1)
        for x in (3, 10):
            c.px(x, y + 1, tuple(ST[4]))
    return [c]


def bell():
    c = Canvas(22, 24)
    c.part(c.cap((11, 0), (11, 4), 1), I)
    c.part(c.poly([(8, 4), (14, 4), (16, 14), (20, 19), (2, 19), (6, 14)], 5), G, bias=-.2, gloss=True)
    c.part(c.ell((11, 20.5), 2.4, 2.2), I, bias=.8)
    return [c]


def pullcord():
    c = Canvas(11, 13)
    s = c.ell((5.5, 7), 4, 4.4); s.m &= ~c.ell((5.5, 7), 2, 2.4).m
    c.part(s, I, bias=1); c.part(c.rect(4, 0, 3, 4, 1), R['red'], bias=.6)
    return [c]


def supper():
    """A hanging sign with a steaming bowl on it."""
    c = Canvas(26, 24)
    c.line((6, 0), (6, 5), tuple(I[3])); c.line((20, 0), (20, 5), tuple(I[3]))
    c.part(c.rect(1, 5, 24, 18, 3), W)
    k = tuple(R['linen'][4])
    for x, y in ((8, 14), (18, 14), (9, 16), (17, 16), (10, 18), (16, 18)):
        c.px(x, y, k)
    c.line((7, 13), (19, 13), k); c.line((11, 19), (15, 19), k)
    for x in (10, 13, 16):
        c.px(x, 10, k); c.px(x + 1, 9, k); c.px(x, 8, k)
    return [c]


def table():
    c = Canvas(56, 32)
    c.part(c.rect(1, 10, 54, 5, 2), W, bias=.3)
    for x in (5, 46):
        c.part(c.rect(x, 15, 5, 17, 2), W, bias=-.4)
    c.part(c.rect(10, 3, 6, 7, 2), I, bias=.8); c.part(c.cap((17, 5), (17, 8), .8), I)
    c.part(c.ell((33, 9), 8, 2), I, bias=.6)
    c.part(c.cap((29, 7), (37, 7), 1.6), B)
    return [c]


def chair():
    c = Canvas(18, 30)
    c.part(c.rect(13, 1, 4, 28, 2), W)
    c.part(c.rect(2, 16, 14, 4, 2), W, bias=.4)
    c.part(c.rect(2, 20, 3, 10, 1.5), W, bias=-.3)
    return [c]


def lantern():
    c = Canvas(20, 30)
    s = c.ell((10, 5), 4, 4); s.m &= ~c.ell((10, 5), 2, 2).m
    c.part(s, I, bias=1.2)
    c.part(c.poly([(5, 12), (15, 12), (12, 8), (8, 8)], 2), I, bias=.8)
    c.part(c.rect(3, 12, 14, 16, 3), I, bias=.6)
    c.flat(c.rect(5, 14, 10, 11, 1), R['fire'][2], INK)
    c.flat(c.ell((10, 20), 3.4, 4.6), R['fire'][3]); c.flat(c.ell((10, 21), 2, 3), R['fire'][4])
    c.line((10, 14), (10, 16), tuple(I[1]))
    return [c]


def pegs():
    """0 a coat and boots on pegs, 1 empty pegs."""
    out = []
    for full in (1, 0):
        c = Canvas(34, 48)
        c.part(c.rect(2, 3, 30, 4, 2), W)
        for x in (9, 24):
            c.part(c.cap((x, 6), (x + 2, 9), 1.2), W, bias=.8)
        if full:
            c.part(c.poly([(6, 10), (22, 10), (27, 20), (23, 22), (22, 32), (6, 32), (5, 22), (1, 20)], 4), R['leather'])
            c.line((14, 12), (14, 30), tuple(R['leather'][0])); c.part(c.poly([(11, 10), (17, 10), (14, 15)], 1.5), R['linen'])
            c.part(c.cap((7, 27), (21, 27), 1), R['dkleather'], outline=None); c.px(14, 27, tuple(G[4]))
            for x in (10, 21):
                c.part(c.cap((x, 38), (x, 44), 2.6) | c.cap((x, 45), (x + 5, 45), 2.4), R['leather'], bias=-.3)
        out.append(c)
    return out


NUM = {1: ['#'], 2: ['#.#'], 3: ['#.#.#'], 4: ['#.#.#.#']}


def numeral(c, x, y, n, col, h=5):
    for k in range(n):
        for j in range(h):
            c.px(x + k * 2, y + j, col)


# lit, dark, lit, lit
ROTA = (1, 0, 1, 1)


def rota():
    """0 the chalk board, 1 what lantern light brings out on it."""
    c = Canvas(56, 50)
    c.part(c.rect(1, 1, 54, 48, 3), W)
    c.flat(c.rect(5, 5, 46, 40, 1), hx('1c2226'), INK)
    k, dim = hx('c8ccc4'), hx('6c7676')
    rnd = random.Random(4)
    for r in range(4):
        y = 8 + r * 9
        numeral(c, 9, y, r + 1, k)
        x = 20
        while x < 34:
            w = rnd.randrange(2, 5)
            c.line((x, y + 2 + rnd.randrange(-1, 2)), (x + w, y + 3), dim); x += w + 2
    ink = Canvas(56, 50)
    for r in range(4):
        y = 7 + r * 9
        if ROTA[r]:
            for j, row in enumerate(['...#...', '..##...', '..###..', '.####..', '.#####.', '.##.##.', '..###..']):
                for i, ch in enumerate(row):
                    if ch == '#':
                        ink.px(39 + i, y + j, tuple(R['fire'][4 if j > 3 else 3]))
        else:
            for i in range(6):
                ink.px(40 + i, y + i, tuple(R['fire'][2])); ink.px(45 - i, y + i, tuple(R['fire'][2]))
    return [c, ink]


def celldoor():
    """Cells I to IIII. Three prisoners sit up; the second is asleep."""
    out = []
    for n in range(4):
        c = Canvas(44, 62)
        c.part(c.rect(1, 12, 42, 50, 3) | c.ell((22, 15), 21, 14), SN, bias=-.3)
        s = c.rect(7, 17, 30, 45, 2); s.m |= c.ell((22, 18), 15, 11).m
        c.flat(s, hx('0a0914'), INK)
        if ROTA[n]:
            c.part(c.ell((20 + n * 2, 52), 8, 10), R['blue'], outline=None, bias=-.2)
            c.part(c.ell((20 + n * 2, 40), 5.4, 5.6), R['skin'], outline=None, bias=-1)
            c.px(18 + n * 2, 40, R['fire'][4]); c.px(21 + n * 2, 40, R['fire'][4])
        else:
            c.part(c.cap((13, 57), (30, 57), 4.8), R['blue'], outline=None, bias=0)
            for x, y in ((24, 46), (28, 40)):
                for i in range(4):
                    c.px(x + i, y, hx('8f97b4')); c.px(x + i, y + 4, hx('8f97b4')); c.px(x + 3 - i, y + i, hx('8f97b4'))
        for x in range(10, 36, 6):
            c.part(c.rect(x, 8, 2, 54, 1), I, bias=.6)
        for y in (24, 44):
            c.part(c.rect(7, y, 30, 2, 1), I, bias=.8)
        c.part(c.rect(13, 1, 18, 10, 2), I, bias=.2)
        numeral(c, 22 - n, 4, n + 1, tuple(R['linen'][4]), 4)
        out.append(c)
    return out


def lamp():
    """0 out, 1 to 4 burning."""
    out = []
    for k in range(5):
        c = Canvas(18, 28)
        c.part(c.cap((9, 0), (9, 5), 1), I)
        c.part(c.poly([(3, 10), (15, 10), (11, 5), (7, 5)], 2), I, bias=.8)
        c.flat(c.rect(4, 10, 10, 12, 1), hx('14121e'), INK)
        if k:
            c.flat(c.rect(4, 10, 10, 12, 1), R['fire'][1], INK); flame(c, 9, 22, 12, k * 1.5)
        for x in (3, 14):
            c.part(c.rect(x, 10, 2, 12, 1), I, bias=.8)
        c.part(c.rect(2, 22, 14, 3, 1.4), I, bias=.8)
        out.append(c)
    return out


def webwall():
    c = Canvas(34, 128)
    col = [hx('565c74'), hx('7f88a0'), hx('a8b0c0')]
    rnd = random.Random(9)
    mids = [(17 + rnd.uniform(-4, 4), y) for y in (18, 50, 82, 112)]
    for m in mids:
        ends = [(m[0] + math.cos(a) * 22, m[1] + math.sin(a) * 24) for a in np.arange(.2, 6.3, .7)]
        for e in ends:
            c.line(m, e, col[0])
        for t in (.25, .5, .78):
            for a, b in zip(ends, ends[1:] + ends[:1]):
                p, q = mix(m, a, t), mix(m, b, t); mid = mix(mix(p, q, .5), m, .12)
                c.line(p, mid, col[1 + (t < .4)]); c.line(mid, q, col[1])
    return [c]


def plank():
    c = Canvas(12, 7)
    c.part(c.rect(1, 1, 10, 5, 1.6), W, bias=.2); c.px(3, 3, tuple(I[4])); c.px(8, 3, tuple(I[4]))
    return [c]


def post():
    c = Canvas(14, 34)
    c.part(c.rect(4, 2, 6, 32, 3), W)
    for y in (6, 9, 12):
        c.part(c.rect(2, y, 10, 3, 1.4), R['straw'], bias=-.3)
    return [c]


def bar():
    """A drop bar with a hook, across the way out."""
    c = Canvas(52, 12)
    c.part(c.rect(1, 3, 50, 7, 2.4), W, bias=.3)
    for x in (4, 44):
        c.part(c.rect(x, 1, 5, 11, 2), I, bias=.6)
    c.part(c.rect(22, 2, 8, 9, 2), I, bias=.8); hook(c, 28, 6)
    return [c]


def drain():
    c = Canvas(36, 22)
    c.part(c.rect(2, 0, 32, 12, 4), I, bias=.2); c.part(c.rect(0, 10, 36, 7, 3), I, bias=.7)
    c.flat(c.ell((18, 17), 13, 3.4), VOID, INK)
    for x in (6, 12, 24, 29):
        for d in range(random.Random(x).randrange(2, 6)):
            c.px(x, 16 + d, tuple(R['moss'][3 if d < 2 else 2]))
    return [c]


# ---------------------------------------------------------------- level 3
def valve():
    out = []
    for k in range(4):
        c = Canvas(34, 34)
        s = c.ell((17, 17), 13, 13); s.m &= ~c.ell((17, 17), 9.4, 9.4).m
        for i in range(3):
            d = rot(11, 0, k * 15 + i * 60)
            c.part(c.cap((17 - d[0], 17 - d[1]), (17 + d[0], 17 + d[1]), 1.4), RU, bias=.4)
        c.part(s, RU, bias=.6)
        c.part(c.ell((17, 17), 3.4, 3.4), I, bias=1)
        out.append(c)
    return out


def roots():
    c = Canvas(56, 56)
    rnd = random.Random(12)
    for k in range(9):
        a = k * .7; p = (28 + math.cos(a) * 25, 28 + math.sin(a) * 25)
        d = (28 - p[0], 28 - p[1]); q = p
        for i in range(9):
            n = (p[0] + d[0] * 1.7 * (i + 1) / 9 + rnd.uniform(-3.5, 3.5), p[1] + d[1] * 1.7 * (i + 1) / 9 + rnd.uniform(-3.5, 3.5))
            c.part(c.cap(q, n, 1.9 - i * .12), ramp('1c1418', '3a2a24', '5a4230', '7a5c3e', '98784e'))
            q = n
    for _ in range(16):
        x, y = rnd.uniform(6, 50), rnd.uniform(6, 50)
        c.part(c.ell((x, y), 2.2, 1.4), R['moss'], bias=.8)
    return [c]


def cork():
    """The float on the end of the valve chain."""
    c = Canvas(18, 22)
    s = c.ell((9, 5), 4.6, 4.6); s.m &= ~c.ell((9, 5), 2.4, 2.4).m
    c.part(s, I, bias=1.2)
    c.part(c.ell((9, 15), 7, 6), R['red'], gloss=True); c.part(Shape(c.ell((9, 15), 7, 6).m & (abs(c.iy - 15) < 2), c.xx * 0, c.yy * 0, c.xx * 0 + 1), R['linen'], outline=None)
    return [c]


def hcrate():
    a = props.crate()[0]
    c = Canvas(30, 34)
    for src, dst in ((a.rgb, c.rgb), (a.a, c.a), (a.n, c.n)):
        dst[7:33, 2:28] = src
    s = c.ell((15, 5), 4.6, 4.6); s.m &= ~c.ell((15, 5), 2.2, 2.2).m
    c.part(s, I, bias=1.3)
    return [c]


def plate():
    out = []
    for down in (0, 1):
        c = Canvas(52, 10)
        c.part(c.rect(1, 5 + down * 2, 50, 4 - down * 2 + 1, 2), G if down else I, bias=.2)
        c.part(c.rect(0, 8, 52, 2, 1), SN)
        for x in range(8, 46, 9):
            c.px(x, 6 + down * 2, tuple(ST[4]))
        out.append(c)
    return out


def boots():
    c = Canvas(30, 24)
    for x in (4, 15):
        c.part(c.cap((x + 4, 4), (x + 4, 14), 4, 3.8) | c.cap((x + 4, 17), (x + 9, 18), 4, 3.2), I, bias=.9)
        c.part(c.rect(x, 3, 9, 4, 2), R['leather'], bias=.6)
        c.line((x, 21), (x + 12, 21), tuple(I[4]))
    return [c]


def plinth():
    c = Canvas(42, 16)
    c.part(c.rect(4, 4, 34, 12, 3), SN); c.part(c.rect(1, 1, 40, 5, 2), SN, bias=.6)
    return [c]


def buoy():
    c = Canvas(20, 20)
    c.part(c.ell((10, 10), 8.6, 8.6), RU, gloss=True); c.part(c.rect(1, 8, 18, 3, 1), I, bias=.6)
    return [c]


def cap():
    """Cracked slab over the spring: whole, then giving way."""
    out = []
    for k in range(2):
        c = Canvas(48, 16)
        c.part(c.rect(0, 0, 48, 16, 3), SN, bias=.4)
        rnd = random.Random(3)
        for s in range(3 + k * 4):
            x, y = rnd.uniform(6, 42), 0
            while y < 15:
                n = (x + rnd.uniform(-5, 5), y + rnd.uniform(2, 5)); c.line((x, y), n, INK); x, y = n
        for x in (9, 24, 38):
            c.px(x, 2, tuple(R['cyan'][3])); c.px(x, 3, tuple(R['cyan'][2]))
        out.append(c)
    return out


def cover():
    c = Canvas(50, 10)
    for x in (1, 13, 25, 37):
        c.part(c.rect(x, 2, 12, 6, 2), W, bias=random.Random(x).uniform(-.5, .4))
    c.part(c.rect(0, 0, 50, 3, 1), I, bias=.3)
    return [c]


def pipe():
    """0 upright, 1 flat, both 32 px long and made to repeat."""
    a = Canvas(14, 32); a.part(a.rect(2, -4, 10, 40, 5), RU, bias=-.3); a.part(a.rect(0, 12, 14, 6, 2), I, bias=.2)
    b = Canvas(32, 14); b.part(b.rect(-4, 2, 40, 10, 5), RU, bias=-.3); b.part(b.rect(12, 0, 6, 14, 2), I, bias=.2)
    return [a, b]


def vine():
    out = []
    for k in range(2):
        c = Canvas(16, 52)
        x = 8.0
        rnd = random.Random(k + 5)
        for y in range(0, 50 - k * 14):
            x += rnd.uniform(-.7, .7); c.px(x, y, tuple(R['moss'][1])); c.px(x + 1, y, tuple(R['moss'][0]))
            if y % 5 == 2:
                s = rnd.choice((-1, 1)); c.part(c.ell((x + s * 3, y + 1), 2.6, 1.5), R['moss'], outline=None, bias=.6)
        out.append(c)
    return out


# ---------------------------------------------------------------- level 4
def furnace():
    out = []
    for lit in (0, 1):
        c = Canvas(84, 92)
        c.part(c.poly([(28, 34), (56, 34), (52, 0), (32, 0)], 5), SN, bias=-.5, tex=lambda x, y: np.where(y % 8 == 0, -1.4, 0))
        c.part(c.rect(4, 34, 76, 58, 5) | c.ell((42, 38), 38, 16), SN, tex=lambda x, y: np.where((y % 10 == 0) | ((x + (y // 10 % 2) * 7) % 14 == 0), -1.2, 0))
        m = c.rect(18, 56, 48, 24, 3); m.m |= c.ell((42, 57), 24, 15).m
        c.flat(m, hx('4a1418') if lit else hx('0b0a12'), INK)
        c.part(c.rect(10, 80, 64, 8, 3), I, bias=.3)
        rnd = random.Random(6)
        for i in range(17):
            c.part(c.ell((20 + i * 2.8, 77 - rnd.uniform(0, 4)), 3, 2.6), R['fire'] if lit and i % 3 else ramp('0e0c14', '1a1722', '282430', '383242', '4a4456'), bias=-.6 if lit else 0)
        out.append(c)
    return out


def bellows():
    out = []
    for k in range(3):
        c = Canvas(64, 44)
        h = (15, 9, 3)[k]
        c.part(c.poly([(60, 28), (48, 24), (48, 32)], 2), I, bias=.6)
        c.part(c.poly([(50, 27), (6, 27 - h), (6, 27 + h), (50, 30)], 5), R['leather'], tex=lambda x, y: np.where(x % 8 < 2, -1.3, 0))
        c.part(c.cap((6, 26 - h), (52, 26), 2), W, bias=.4); c.part(c.cap((6, 29 + h), (52, 31), 2), W, bias=-.2)
        c.part(c.rect(26, 34, 5, 10, 2), W, bias=-.3)
        hook(c, 8, 21 - h)
        out.append(c)
    return out


def anvil():
    c = Canvas(84, 30)
    c.part(c.rect(24, 12, 36, 18, 4), W, bias=-.4)
    c.part(c.poly([(6, 2), (78, 2), (82, 6), (66, 12), (18, 12), (2, 7)], 3), I, bias=.6)
    c.line((8, 3), (76, 3), tuple(ST[4]))
    return [c]


def slag():
    """0 the hammer set fast in cold slag, 1 glowing soft, 2 the slag alone."""
    out = []
    for k in range(3):
        c = Canvas(44, 46)
        if k < 2:
            c.part(c.cap((22, 34), (27, 7), 1.6), W)
            s = c.ell((28, 4.5), 3.6, 3.6); s.m &= ~c.ell((28, 4.5), 1.6, 1.6).m
            c.part(s, I, bias=1.3)
            c.part(c.rect(12, 26, 22, 11, 2.5), I, bias=.4); c.line((15, 29), (22, 33), R['fire'][2]); c.line((22, 33), (31, 28), R['fire'][3])
        rp = R['fire'] if k == 1 else ramp('17131c', '28222c', '3c343c', '52484c', '6a5e5c')
        c.part(c.poly([(3, 45), (8, 34), (18, 31), (30, 33), (39, 36), (43, 45)], 5), rp, bias=-.8 if k == 1 else 0, tex=lambda x, y: np.where((x * 5 + y * 3) % 11 < 2, -1, 0))
        out.append(c)
    return out


def cracked():
    """A wall that has had enough. More broken each time."""
    out = []
    for k in range(3):
        c = Canvas(24, 96)
        c.part(c.rect(0, 0, 24, 96, 2), SN, bias=-.2, tex=lambda x, y: np.where((y % 12 == 0) | ((x + (y // 12 % 2) * 8) % 16 == 0), -1.6, 0))
        rnd = random.Random(2)
        for s in range(3 + k * 4):
            x, y = rnd.uniform(4, 20), rnd.uniform(20, 70)
            for _ in range(7 + k * 2):
                n = (x + rnd.uniform(-5, 5), y + rnd.uniform(-1, 7)); c.line((x, y), n, INK); c.line((x + 1, y), (n[0] + 1, n[1]), tuple(SN[4])); x, y = n
        if k == 2:
            for x, y, r in ((6, 40, 5), (17, 56, 6), (9, 72, 5)):
                c.flat(c.ell((x, y), r, r * .8), VOID)
        out.append(c)
    return out


KEY = (1, 3, 2)  # how tall each part of the finished key is


def keyshape(c, x, y, col, s=1):
    """The key in profile: a ring, then three steps."""
    r = c.ell((x + 5 * s, y + 5 * s), 5 * s, 5 * s); r.m &= ~c.ell((x + 5 * s, y + 5 * s), 2.4 * s, 2.4 * s).m
    c.flat(r, col)
    for i, h in enumerate(KEY):
        c.flat(c.rect(x + (10 + i * 7) * s, y + (5 - h) * s + s, 7 * s, h * 2 * s, 1), col)


def blueprint():
    c = Canvas(64, 40)
    c.part(c.poly([(2, 3), (60, 1), (62, 36), (40, 38), (3, 37)], 2), R['linen'], bias=-.6)
    keyshape(c, 11, 12, hx('3a2430'), 1.3)
    for x, y in ((4, 5), (58, 4)):
        c.part(c.ell((x, y), 1.6, 1.6), I, bias=1)
    return [c]


def lock():
    c = Canvas(46, 34)
    c.part(c.rect(1, 1, 44, 32, 4), I, bias=.4)
    for x, y in ((4, 4), (41, 4), (4, 29), (41, 29)):
        c.part(c.ell((x + .5, y + .5), 2, 2), G)
    keyshape(c, 8, 11, VOID)
    return [c]


def shelf():
    c = Canvas(52, 14)
    c.part(c.rect(1, 1, 50, 4, 2), W, bias=.4); c.part(c.poly([(6, 5), (12, 5), (6, 13)], 1.5), W); c.part(c.poly([(46, 5), (40, 5), (46, 13)], 1.5), W)
    return [c]


def boiler():
    out = []
    for k in range(2):
        c = Canvas(72, 120)
        c.part(c.rect(28, 0, 14, 30, 6), RU, bias=-.4)
        c.part(c.cap((36, 58), (36, 84), 30), RU, tex=lambda x, y: np.where((x * 3 + y * 7) % 29 == 0, -1, 0))
        for y in (40, 70, 100):
            c.part(c.rect(4, y, 64, 5, 2), I, bias=.3)
            for x in range(9, 66, 8):
                c.px(x, y + 2, tuple(ST[4]))
        c.part(c.ell((36, 58), 9, 9), I, bias=.8); c.flat(c.ell((36, 58), 6.6, 6.6), R['linen'][3], INK)
        c.line((36, 58), (41, 55) if k else (32, 54), R['red'][3])
        c.part(c.rect(10, 112, 10, 8, 2), I); c.part(c.rect(52, 112, 10, 8, 2), I)
        if k:
            c.flat(c.poly([(14, 78), (30, 74), (26, 84), (40, 80), (30, 94), (16, 92)], 1), R['fire'][3], R['fire'][1]); c.flat(c.poly([(20, 82), (26, 80), (28, 86), (20, 88)], 1), R['fire'][5])
        out.append(c)
    return out


def well():
    c = Canvas(64, 24)
    c.part(c.rect(2, 4, 60, 20, 4), SN, tex=lambda x, y: np.where(((x + (y // 7 % 2) * 6) % 12 == 0) | (y % 7 == 3), -1.2, 0)); c.part(c.rect(0, 1, 64, 6, 3), SN, bias=.6)
    c.flat(c.rect(6, 2, 52, 3, 1), R['water'][3])
    return [c]


def tools():
    """Tongs and hammers on a rack, for the forge wall."""
    c = Canvas(60, 34)
    c.part(c.rect(1, 2, 58, 4, 2), W)
    c.part(c.cap((10, 6), (10, 26), 1), W); c.part(c.rect(5, 20, 10, 6, 2), I, bias=.5)
    c.part(c.cap((25, 6), (22, 28), 1.1) | c.cap((27, 6), (30, 28), 1.1), I, bias=.6)
    c.part(c.cap((43, 6), (43, 30), 1.1), I, bias=.8); c.part(c.ell((43, 30), 2.4, 2.4), I, bias=.6)
    c.part(c.cap((53, 6), (53, 20), 1), W); c.part(c.poly([(48, 18), (58, 18), (53, 29)], 2), I, bias=.8)
    return [c]


def paper():
    c = Canvas(14, 17)
    c.part(c.poly([(1, 2), (13, 1), (12, 16), (2, 15)], 1), R['linen'], bias=.3)
    for y in (5, 8, 11):
        c.line((4, y), (10 - y % 3, y), hx('6a4a40'))
    c.px(7, 2, tuple(R['red'][3]))
    return [c]


ALL = dict(paper=paper, gate=gate, bell=bell, pullcord=pullcord, supper=supper, table=table, chair=chair, lantern=lantern, pegs=pegs, rota=rota, celldoor=celldoor,
           lamp=lamp, webwall=webwall, plank=plank, post=post, bar=bar, drain=drain, valve=valve, roots=roots, cork=cork, hcrate=hcrate, plate=plate,
           boots=boots, plinth=plinth, buoy=buoy, cap=cap, cover=cover, pipe=pipe, vine=vine, furnace=furnace, bellows=bellows, anvil=anvil, slag=slag,
           cracked=cracked, blueprint=blueprint, lock=lock, shelf=shelf, boiler=boiler, well=well, tools=tools)
