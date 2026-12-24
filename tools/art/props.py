"""Props for the first and last rooms. Each function returns a list of frames."""
import random
from core import *

I, W, ST, G, B = R['iron'], R['wood'], R['steel'], R['gold'], R['bone']

GLYPH = {
    'crow': ['.....##..', '....####.', '##..#####', '.#######.', '..#####..', '...###...', '..#..#...'],
    'moon': ['..####...', '.###.....', '###......', '###......', '###......', '.###...#.', '..#####..'],
    'key':  ['.###.....', '#...#....', '#...#####', '#...#.#.#', '.###..#.#', '.........', '.........'],
    'crown': ['#...#...#', '##.###.##', '#########', '#########', '.#######.', '.........', '.#######.'],
}


def flame(c, x, y, size, k, seed=0):
    """A stylised flame: three nested tongues."""
    for j, (rp, s) in enumerate([(1, 1), (2, .74), (3, .5), (4, .28)]):
        sway = math.sin((k / 6 + seed) * math.tau) * size * .16
        flick = 1 + .16 * math.sin((k / 6 * 2 + seed + j * .2) * math.tau)
        w, h = size * .36 * s, size * s * flick
        p = [(x - w, y - h * .22), (x - w * .75, y - h * .5), (x + sway * .4, y - h * .74), (x + sway, y - h),
             (x + w * .5 + sway * .4, y - h * .6), (x + w, y - h * .3), (x + w * .7, y), (x - w * .7, y)]
        c.flat(c.poly(p, 2), R['fire'][rp])


def torch():
    out = []
    for k in range(6):
        c = Canvas(20, 40)
        c.part(c.cap((10, 34), (10, 20), 1.6, 2.2), W)
        c.part(c.rect(6, 27, 8, 3, 1), I, bias=1)
        c.part(c.poly([(5, 21), (15, 21), (13, 25), (7, 25)], 2), I, bias=.8)
        flame(c, 10, 21, 17, k)
        out.append(c)
    return out


def brazier():
    out = []
    for k in range(6):
        c = Canvas(36, 60)
        c.part(c.cap((18, 56), (18, 34), 1.8), G)
        c.part(c.poly([(10, 58), (26, 58), (21, 53), (15, 53)], 2), G)
        c.part(c.poly([(6, 28), (30, 28), (25, 37), (11, 37)], 4), G, gloss=True)
        flame(c, 13, 29, 17, k, .3); flame(c, 24, 29, 16, k, .7); flame(c, 18, 29, 25, k)
        out.append(c)
    return out


def window():
    """Shutters: 0 shut, 1 open, 2 to 4 on the way there. The frame is identical in all of them."""
    return [_window(t) for t in (0, 1, .25, .5, .75)]


def _window(t):
    c = Canvas(44, 52)
    c.part(c.rect(3, 14, 38, 33, 3) | c.ell((22, 17), 19, 15), R['stone'], bias=-.2)
    hole = c.rect(9, 16, 26, 27, 2)
    hole.m |= c.ell((22, 17), 13, 10).m
    c.flat(hole, hx('0c1026'), INK)
    if t:
        c.flat(Shape(hole.m & (c.iy > 6), hole.nx, hole.ny, hole.nz), hx('24407c'))
        c.flat(c.ell((23, 19), 5.4, 5.4), hx('b8d4ff')); c.flat(c.ell((22, 18), 4.2, 4.2), hx('ffffff'))
        for x, y in ((13, 14), (16, 24), (31, 30), (13, 35)):
            c.px(x, y, hx('a8c8f0'))
        for x in (15, 30):
            c.part(c.rect(x - 1, 8, 2, 36, 1), I, bias=.8)
    if t == 1:
        c.part(c.rect(1, 15, 6, 28, 2), W); c.part(c.rect(38, 15, 6, 28, 2), W)
    elif t == 0:
        for i in range(4):
            c.part(c.rect(9 + i * 7 - (i > 1), 10 + (i in (0, 3)) * 4, 6, 33 - (i in (0, 3)) * 4, 2), W, bias=(-.4, .1, -.2, .2)[i])
        for y in (18, 36):
            c.part(c.rect(9, y, 26, 3, 1.4), I, bias=.8)
        c.line((22, 9), (22, 42), hx('6aa0e8'))
    else:  # each leaf turns on its outer hinge, so its free edge travels outwards
        q = math.cos(t * math.pi / 2)
        for side in (-1, 1):
            hx_ = 22 + side * 14
            fx_ = hx_ - side * (13 * q + 1.5)
            g = 3.5 * math.sin(t * math.pi / 2)
            c.part(c.poly([(hx_, 14), (fx_, 13 - g), (fx_, 42 + g), (hx_, 41)], 2), W, bias=-.2 + side * .2)
            for y in (19, 36):
                c.line((hx_, y), (fx_, y - g * .5 if y < 30 else y + g * .5), tuple(I[4])); c.line((hx_, y + 1), (fx_, (y - g * .5 if y < 30 else y + g * .5) + 1), tuple(I[2]))
    if t < 1:
        x = 29 if t == 0 else 22 + 14 - 13 * math.cos(t * math.pi / 2) + 3
        c.part(c.cap((x, 27), (x + 3, 30), 1.2) | c.cap((x + 3, 30), (x, 32), 1.2), I, bias=1.4)
    c.part(c.rect(2, 45, 40, 5, 2), R['stone'])
    return c


def door():
    c = Canvas(44, 66)
    c.part(c.rect(1, 12, 42, 54, 3) | c.ell((22, 16), 21, 15), R['stone'], bias=-.2)
    s = c.rect(6, 17, 32, 49, 3)
    s.m |= c.ell((22, 19), 16, 12).m
    c.part(s, W, tex=lambda x, y: np.where((x - 6) % 6 == 0, -2.2, 0) + np.where((x * 7 + y * 3) % 23 == 0, -.8, 0))
    for y in (22, 40, 57):
        c.part(c.rect(6, y, 32, 4, 1.6), I, bias=.6)
        for x in (8, 15, 22, 29, 35):
            c.px(x, y + 1, tuple(ST[4]))
    c.part(c.rect(14, 28, 16, 8, 1.5), I)
    c.flat(c.rect(16, 30, 12, 4, 1), hx('ff9a3c'), INK)
    for x in (19, 22, 25):
        c.line((x, 30), (x, 33), INK)
    c.part(c.ell((33, 49), 3, 3), I, bias=1); c.px(33, 49, INK)
    return [c]


def bed():
    c = Canvas(64, 26)
    c.part(c.rect(3, 15, 58, 4, 2), W)
    for x in (4, 55):
        c.part(c.rect(x, 13, 5, 12, 2), W, bias=-.2)
    rnd = random.Random(2)
    c.part(c.cap((9, 12), (54, 12), 4.5), R['straw'], tex=lambda x, y: np.where((x * 5 + y * 3) % 7 < 2, -1, 0))
    for _ in range(26):
        x = rnd.randrange(4, 60); y = rnd.randrange(7, 15)
        c.line((x, y), (x + rnd.choice((-4, 4, 3)), y + rnd.randrange(-2, 5)), tuple(R['straw'][rnd.randrange(1, 5)]))
    c.part(c.poly([(24, 7), (52, 8), (57, 20), (50, 18), (44, 22), (36, 18), (28, 21)], 4), R['burlap'],
           tex=lambda x, y: np.where((x + y) % 9 == 0, -.9, 0))
    return [c]


def bucket():
    c = Canvas(20, 22)
    c.part(c.poly([(3, 6), (17, 6), (15, 20), (5, 20)], 5), W, tex=lambda x, y: np.where(x % 4 == 0, -1.2, 0))
    c.part(c.ell((10, 6), 7.5, 2.4), I)
    c.flat(c.ell((10, 6), 5.6, 1.4), R['water'][3])
    c.line((8, 5), (10, 5), tuple(R['water'][4]))
    for y in (10, 16):
        c.line((4, y), (15, y), tuple(I[3])); c.line((4, y + 1), (15, y + 1), tuple(I[1]))
    return [c]


SKULL = ['..55554..', '.5555554.', '555555544', '55##5##44', '54##5##43', '.555#544.', '..54443..', '..5#4#3..', '...333...']


def skull():
    c = Canvas(13, 13)
    k = {str(i): tuple(B[i - 1]) for i in range(1, 6)}
    k['#'] = INK
    c.stamp(SKULL, k, 2, 2)
    return [c]


def skeleton():
    """0 as found, 1 headless, 2 headless and slumped comfortably. The game adds its own skull."""
    return [_skeleton(0, True), _skeleton(0, False), _skeleton(4, False)]


def _skeleton(slump, head):
    c = Canvas(46, 36)
    k = {str(i): tuple(B[i - 1]) for i in range(1, 6)}
    k['#'] = INK
    b = lambda p, q, r=1.3: c.part(c.cap(p, q, r), B)
    z = slump
    c.part(c.cap((12 - z, 14 + z), (14, 28), 5.4, 4.6), R['burlap'], bias=-1.4)
    b((13 - z, 12 + z), (15, 28), 1.4)
    for i in range(4):
        q = z * (1 - i / 4)
        b((9 + i * .4 - q, 15 + i * 3 + q * .8), (19 - i * .5 - q, 15.6 + i * 3 + q * .8), .8)
    b((15, 30), (25, 22), 1.5); b((25, 22), (29, 33), 1.3); b((29, 33), (34, 33), 1.2)
    b((13, 31), (27, 32), 1.5); b((27, 32), (38, 33), 1.3); b((38, 33), (41, 30), 1.2)
    c.part(c.cap((8, 29), (19, 31), 3.4), R['burlap'], bias=-.7)
    if z:  # hands folded in its lap
        b((15, 18), (20, 26)); b((20, 26), (24, 29)); b((6, 18), (8, 26)); b((8, 26), (21, 30))
    else:
        b((18, 14), (22, 22)); b((22, 22), (28, 25)); b((9, 14), (6, 23)); b((6, 23), (9, 31))
    c.part(c.poly([(27, 21), (34, 22), (33, 28), (26, 27)], 1), R['linen'], bias=.5)
    c.line((29, 23), (32, 24), tuple(R['linen'][1])); c.line((28, 25), (31, 26), tuple(R['linen'][1]))
    if head:
        c.stamp(SKULL, k, 9, 3)
    return c


def ring():
    """0 to 2 are more and more loose, 3 is the hole it leaves behind."""
    out = []
    for k in range(3):
        c = _ring()
        for i in range(k * 3):
            a = math.radians(200 + i * 47)
            p = (9 + math.cos(a) * 5, 6 + math.sin(a) * 5)
            c.line(p, (9 + math.cos(a) * 8.5, 6 + math.sin(a) * 6.5), tuple(R['bgstone'][0]))
            c.px(9 + math.cos(a) * 7, 6 + math.sin(a) * 6 + 1, tuple(R['stone'][4]))
        out.append(c)
    c = Canvas(18, 24)
    c.part(c.poly([(3, 3), (8, 1), (15, 3), (16, 9), (11, 13), (4, 11), (1, 7)], 2), R['bgstone'], outline=None, bias=1.2)
    c.flat(c.poly([(5, 4), (9, 3), (13, 5), (14, 8), (10, 11), (5, 9)], 1), hx('05040a'))
    return out + [c]


def _ring():
    c = Canvas(18, 24)
    c.part(c.rect(4, 2, 10, 9, 2), R['rust'])
    for x, y in ((5, 3), (12, 3), (5, 9), (12, 9)):
        c.px(x, y, tuple(I[4]))
    s = c.ell((9, 14), 5.6, 6.4)
    s.m &= ~c.ell((9, 14), 3.2, 4).m
    c.part(s, I, bias=.7)
    for x, y in ((7, 12), (8, 20), (12, 15)):
        c.px(x, y, tuple(R['rust'][3]))
    return c


def stones():
    out = []
    for name in ('crow', 'moon', 'key', 'crown'):
        for lit in (0, 1):
            c = Canvas(20, 20)
            c.part(c.rect(1, 1, 18, 18, 3), R['stone'], bias=-.9 if lit else .3)
            c.part(c.rect(4, 4, 12, 12, 1.4), R['stone'], outline=tuple(R['stone'][1]), bias=-1.4)
            for j, row in enumerate(GLYPH[name]):
                for i, ch in enumerate(row):
                    if ch == '#':
                        c.px(5 + i, 6 + j, tuple(R['cyan'][4 if j < 3 else 3]) if lit else tuple(R['stone'][5 if j < 3 else 4]))
            out.append(c)
    return out


def tally():
    c = Canvas(64, 44)
    col = [tuple(R['cyan'][4]), tuple(R['cyan'][3])]
    for r, (name, n) in enumerate((('crow', 1), ('moon', 2), ('key', 3), ('crown', 4))):
        x0, y0 = (r % 2) * 33, (r // 2) * 22
        for j, row in enumerate(GLYPH[name]):
            for i, ch in enumerate(row):
                if ch == '#':
                    c.px(x0 + 2 + i, y0 + 5 + j, col[(i + j) % 5 == 0])
        for k in range(n):
            c.line((x0 + 15 + k * 4, y0 + 4 + k % 2), (x0 + 14 + k * 4, y0 + 13 - k % 2), col[k % 2])
    return [c]


def grate():
    c = Canvas(48, 16)
    c.flat(c.rect(1, 3, 46, 13, 1), hx('05040a'), INK)
    for x in range(5, 45, 6):
        c.part(c.rect(x, 3, 3, 12, 1.5), I, bias=.3)
    c.part(c.rect(0, 1, 48, 4, 2), I, bias=1); c.part(c.rect(0, 12, 48, 4, 2), I, bias=.4)
    return [c]


def barrel():
    c = Canvas(24, 30)
    s = c.poly([(5, 2), (19, 2), (22, 10), (22, 20), (19, 28), (5, 28), (2, 20), (2, 10)], 8)
    c.part(s, W, tex=lambda x, y: np.where(x % 4 == 0, -1.1, 0))
    for y in (6, 22):
        c.part(Shape(s.m & (c.iy >= y) & (c.iy < y + 3), s.nx, s.ny, s.nz), I, outline=None, bias=.9)
    return [c]


def crate():
    c = Canvas(26, 26)
    c.part(c.rect(1, 1, 24, 24, 2), W, bias=-1, tex=lambda x, y: np.where(y % 6 == 0, -1.2, 0))
    c.part(c.poly([(3, 6), (6, 3), (23, 20), (20, 23)], 2), W)
    for r in ((1, 1, 24, 4), (1, 21, 24, 4), (1, 1, 4, 24), (21, 1, 4, 24)):
        c.part(c.rect(*r, 2), W, outline=None, bias=.3)
    for x, y in ((3, 3), (22, 3), (3, 22), (22, 22)):
        c.px(x, y, tuple(I[4]))
    return [c]


def chest():
    out = []
    for o in (0, 1):
        c = Canvas(34, 34)
        if o:
            c.part(c.poly([(3, 14), (31, 14), (29, 4), (5, 4)], 4), W, bias=-1.2)
            c.part(c.ell((17, 17), 12, 5), G, bias=1, gloss=True)
            for x, y in ((9, 15), (14, 13), (20, 14), (25, 16), (17, 15)):
                c.part(c.ell((x, y), 2.2, 1.8), G, gloss=True, bias=.5)
        else:
            c.part(c.poly([(2, 18), (2, 12), (6, 7), (28, 7), (32, 12), (32, 18)], 6), W)
            for x in (5, 26):
                c.part(c.rect(x, 7, 4, 11, 2), G)
        c.part(c.rect(2, 18, 30, 14, 3), W, tex=lambda x, y: np.where(y % 5 == 0, -1, 0))
        c.part(c.rect(2, 18, 30, 3, 1.4), G)
        for x in (5, 26):
            c.part(c.rect(x, 18, 4, 14, 2), G)
        c.part(c.rect(14, 17, 6, 7, 2), G, gloss=True, bias=.5); c.px(16, 20, INK); c.px(16, 21, INK)
        out.append(c)
    return out


def lever():
    out = []
    for a in (-40, 40):
        c = Canvas(24, 28)
        tip = add((12, 22), rot(0, -15, a))
        c.part(c.cap((12, 22), tip, 1.5), W)
        c.part(c.ell(tip, 2.8, 2.8), R['red'])
        c.part(c.poly([(5, 27), (19, 27), (17, 20), (7, 20)], 3), I, bias=.5)
        out.append(c)
    return out


def web():
    c = Canvas(30, 28)
    col = [hx('4a5068'), hx('6c738c')]
    ends = [(29, 0), (28, 9), (21, 18), (11, 24), (0, 27)]
    for e in ends:
        c.line((0, 0), e, col[0])
    for t in (.3, .55, .8):
        for a, b in zip(ends, ends[1:]):
            m = mix(mix((0, 0), a, t), mix((0, 0), b, t), .5)
            m = (m[0] * .9, m[1] * .9)
            c.line(mix((0, 0), a, t), m, col[1]); c.line(m, mix((0, 0), b, t), col[1])
    return [c]


def rat():
    out = []
    for k in range(4):
        c = Canvas(26, 14)
        s = math.sin(k / 4 * math.tau)
        rp = ramp('241c26', '3e3038', '5a464a', '78605e', '9c8076')
        c.line((7, 9), (3, 8 + s), R['skin'][2]); c.line((3, 8 + s), (0, 5 + s), R['skin'][2])
        for x, q in ((9, 1), (17, -1)):
            c.part(c.cap((x, 10), (x + 2.4 * s * q, 12.4), .9), R['skin'], bias=-1)
        c.part(c.ell((11, 8), 6, 4.4) | c.cap((14, 8), (20.5, 9.5), 3, 1.4), rp)
        c.part(c.ell((16, 5.2), 1.8, 1.8), R['skin'])
        c.px(19, 8, hx('ff5a4a')); c.px(22, 9, R['skin'][3])
        out.append(c)
    return out


def banner():
    out = []
    for k in range(6):
        c = Canvas(34, 88)
        n = 18
        lft, rgt = [], []
        for i in range(n + 1):
            u = i / n
            s = math.sin((k / 6 - u * 1.1) * math.tau) * 1.8 * u
            lft.append((6 + s, 6 + u * 66)); rgt.append((28 + s, 6 + u * 66))
        pts = lft + [(lft[-1][0], 80), (17 + lft[-1][0] - 6, 72), (rgt[-1][0], 80)] + rgt[::-1]
        c.part(c.poly(pts, 4), R['red'], tex=lambda x, y: np.sin(x * .55 + y * .05 + k / 6 * math.tau) * .8)
        for a, b in zip(lft, lft[1:]):
            c.line(add(a, (2, 0)), add(b, (2, 0)), G[3])
        for a, b in zip(rgt, rgt[1:]):
            c.line(add(a, (-3, 0)), add(b, (-3, 0)), G[2])
        ox = math.sin((k / 6 - .45) * math.tau) * .8
        crest = ['5.....5.....5', '4..5..4..5..4', '44.4.444.4.44', '4444444444444', '3443444443443', '.33333333333.', '.............', '.32333333323.']
        c.stamp(crest, {str(q): tuple(G[q - 1]) for q in range(1, 6)}, 10.6 + ox, 32, outline=tuple(R['red'][0]))
        c.part(c.cap((3, 5), (31, 5), 1.8), G, gloss=True)
        c.part(c.ell((3, 5), 2.6, 2.6), G); c.part(c.ell((31, 5), 2.6, 2.6), G)
        out.append(c)
    return out


def column():
    c = Canvas(40, 176)
    c.part(c.rect(8, 14, 24, 150, 11), R['mail'], bias=-.5, tex=lambda x, y: np.where((x - 8) % 5 == 0, -1.1, 0))
    for y, w in ((2, 36), (8, 30), (158, 30), (166, 38)):
        c.part(c.rect(20 - w // 2, y, w, 7 if y < 100 else 9, 3), R['mail'], bias=.3)
    for y in (15, 155):
        c.part(c.rect(7, y, 26, 3, 1.5), G)
    return [c]


def throne():
    c = Canvas(72, 104)
    red = R['red']
    for x in (12, 60):
        c.part(c.poly([(x - 5, 98), (x + 5, 98), (x + 4, 18), (x, 8), (x - 4, 18)], 4), G, bias=-.4)
    c.part(c.poly([(16, 96), (56, 96), (56, 24), (46, 14), (36, 9), (26, 14), (16, 24)], 6), G, bias=-.6)
    c.part(c.poly([(21, 78), (51, 78), (51, 28), (43, 20), (36, 17), (29, 20), (21, 28)], 6), red,
           tex=lambda x, y: np.where(((x - 36 + y) % 10 == 0) | ((x - 36 - y) % 10 == 0), -1, 0))
    for y in (30, 40, 50, 60):
        for x in (31, 41):
            c.px(x, y, G[4])
    for i in range(-3, 4):
        d = rot(0, -1, i * 24)
        c.part(c.cap(add((36, 11), (d[0] * 4, d[1] * 3)), add((36, 11), (d[0] * 11, d[1] * 9)), 1.7, .7), G, gloss=True)
    c.part(c.ell((36, 11), 5, 5), G, gloss=True); c.part(c.ell((36, 11), 2.6, 2.6), R['cyan'], outline=G[1], bias=1)
    c.part(c.rect(14, 74, 44, 9, 3), red, bias=.5)
    for x in (6, 54):
        c.part(c.rect(x, 60, 12, 8, 3), G, gloss=True); c.part(c.rect(x + 2, 68, 8, 26, 3), G, bias=-.6)
        c.part(c.ell((x + 6, 61), 5, 5), G, gloss=True)
    c.part(c.rect(12, 82, 48, 8, 3), G, bias=-.2)
    c.part(c.rect(2, 90, 68, 6, 2.5), R['mail']); c.part(c.rect(0, 96, 72, 8, 2.5), R['mail'], bias=-.4)
    return [c]


def rose():
    """Stained-glass rose window."""
    c = Canvas(92, 92)
    c.part(c.ell((46, 46), 45, 45), R['mail'], bias=-.8)
    c.flat(c.ell((46, 46), 40, 40), INK)
    cols = ['blue', 'violet', 'cyan', 'red', 'fire', 'blue', 'violet', 'cyan', 'red', 'fire', 'blue', 'violet']
    ang = (np.degrees(np.arctan2(c.yy - 46, c.xx - 46)) + 360) % 360
    d = np.hypot(c.yy - 46, c.xx - 46)
    for i in range(12):
        da = np.where(ang // 30 == i, ang % 30, 0)
        for lo, hi, sh in ((26, 38, 2), (13, 24, 3)):
            m = (da > 90 / hi) & (da < 30 - 90 / hi) & (d > lo) & (d < hi)
            cr = R[cols[(i + (lo < 20) * 2) % 12]]
            c.flat(Shape(m, c.xx * 0, c.yy * 0, c.xx * 0 + 1), cr[sh])
            hl = m & (da < 14) & (d > (lo + hi) / 2)
            c.flat(Shape(hl, c.xx * 0, c.yy * 0, c.xx * 0 + 1), cr[sh + 1])
    c.part(c.ell((46, 46), 11, 11), G, gloss=True)
    c.flat(c.ell((46, 46), 8, 8), R['fire'][3], INK); c.flat(c.ell((46, 46), 5, 5), R['fire'][4])
    return [c]


def lid():
    c = Canvas(52, 9)
    c.part(c.rect(1, 1, 50, 7, 2), I, bias=.5)
    for x in range(6, 46, 6):
        c.flat(c.rect(x, 3, 3, 3, 1), hx('05040a'))
    c.part(c.ell((26, 3), 4, 2.6), I, bias=1.4)
    c.px(25, 3, INK); c.px(26, 3, INK)
    return [c]


def shaft():
    """The way out: a brick-lined drop, darker the deeper it goes."""
    c = Canvas(48, 64)
    c.flat(c.rect(0, 0, 48, 64, 1), hx('07060d'))
    for r in range(8):
        for x, w in ((0, 9 if r % 2 else 6), (48 - (6 if r % 2 else 9), 6 if r % 2 else 9)):
            c.part(c.rect(x, r * 8, w, 7, 1.6), R['bgstone'], outline=None, bias=.9 - r * .45)
    for y in range(6, 64, 9):
        c.line((13, y), (17, y), tuple(I[2 if y < 30 else 1]))
    return [c]


def rathole():
    c = Canvas(16, 13)
    s = c.ell((8, 7), 6.4, 6); s.m |= c.rect(2, 7, 12, 6, 1).m
    c.part(s, R['stone'], bias=-.4)
    t = c.ell((8, 8), 4.4, 4.6); t.m |= c.rect(4, 8, 8, 5, 1).m
    c.flat(t, hx('05040a'))
    return [c]


def link():
    """Chain links face-on and edge-on, then the ring torn from the wall."""
    out = []
    for rx, ry, b in ((2.1, 1.6, .9), (1.2, 1.2, 1.7)):
        c = Canvas(7, 7)
        c.part(c.ell((3.5, 3.5), rx, ry), I, bias=b)
        out.append(c)
    c = Canvas(15, 15)
    s = c.ell((7.5, 7.5), 5.4, 5.4); s.m &= ~c.ell((7.5, 7.5), 2.8, 2.8).m
    c.part(s, I, bias=.9)
    for x, y in ((4, 11), (10, 12), (11, 5)):
        c.px(x, y, tuple(R['rust'][3]))
    return out + [c]


def chip():
    out = []
    for k, r in enumerate((3.2, 2.4, 1.6)):
        c = Canvas(8, 8)
        rnd = random.Random(k)
        c.part(c.poly([(4 + math.cos(a) * r * rnd.uniform(.8, 1.2), 4 + math.sin(a) * r * rnd.uniform(.7, 1.1)) for a in np.arange(0, 6.2, 1.1)], 1.5), R['stone'], bias=.3)
        out.append(c)
    return out


ALL = dict(lid=lid, shaft=shaft, rathole=rathole, link=link, chip=chip, skull=skull, torch=torch, brazier=brazier, window=window, door=door, bed=bed, bucket=bucket, skeleton=skeleton, ring=ring,
           stone=stones, tally=tally, grate=grate, barrel=barrel, crate=crate, chest=chest, lever=lever, web=web, rat=rat,
           banner=banner, column=column, throne=throne, rose=rose)
