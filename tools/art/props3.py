"""Props for levels 5 to 8. Same rules as props.py: each function returns a list of frames."""
import random
from core import *
import props
from props import GLYPH, flame

I, W, ST, G, B, SN, C5, V = R['iron'], R['wood'], R['steel'], R['gold'], R['bone'], R['stone'], R['cyan'], R['violet']
VOID = hx('05040a')
SPINES = ['red', 'blue', 'moss', 'leather', 'violet', 'burlap', 'dkleather', 'rust']
MARBLE = ramp('2a2840', '46466a', '6e7298', 'a4aac4', 'd8dcea')


def glyph(c, name, x, y, hi, lo):
    for j, row in enumerate(GLYPH[name]):
        for i, ch in enumerate(row):
            if ch == '#':
                c.px(x + i, y + j, tuple(hi if j < 3 else lo))


def books(c, x, y, w, h, seed, dim=0.0):
    """A row of spines standing on a shelf whose top is y + h."""
    rnd = random.Random(seed)
    at = x
    while at < x + w - 2:
        bw, bh = rnd.randrange(3, 7), h - rnd.randrange(0, max(2, h // 3))
        bw = min(bw, x + w - at)
        if rnd.random() < .1:
            at += bw; continue
        rp = R[rnd.choice(SPINES)]
        c.part(c.rect(at, y + h - bh, bw, bh, 1.6), rp, outline=None, bias=dim)
        if bw > 3:
            for q in (2, bh - 3):
                c.line((at + 1, y + h - bh + q), (at + bw - 2, y + h - bh + q), tuple(G[2] if dim > -.6 else G[1]))
        c.line((at + bw - 1, y + h - bh), (at + bw - 1, y + h - 1), INK)
        at += bw


def bookcase():
    """Two background bookcases."""
    out = []
    for k in range(2):
        c = Canvas(64, 128)
        c.part(c.rect(1, 1, 62, 126, 3), W, bias=-1.5)
        c.flat(c.rect(5, 7, 54, 114, 1), hx('0f0a12'))
        for r in range(5):
            books(c, 6, 8 + r * 23, 52, 18, k * 20 + r, -.9)
            c.part(c.rect(4, 26 + r * 23, 56, 4, 1.5), W, outline=None, bias=-.8)
        c.part(c.rect(0, 0, 64, 6, 2), W, bias=-.5)
        out.append(c)
    return out


def stack():
    """A pillar of shelving that slides up out of the floor."""
    c = Canvas(84, 116)
    c.part(c.rect(2, 4, 80, 112, 3), W, bias=-.5)
    for r in range(5):
        c.flat(c.rect(7, 11 + r * 22, 70, 17, 1), hx('120c14'))
        books(c, 8, 11 + r * 22, 68, 17, 60 + r)
    c.part(c.rect(0, 0, 84, 7, 2.4), W, bias=.6)
    for x in range(4, 82, 12):
        c.px(x, 3, tuple(G[4]))
    return [c]


def shelfdoor():
    c = Canvas(20, 64)
    c.part(c.rect(1, 0, 18, 64, 2), W, bias=-.2)
    for r in range(3):
        c.flat(c.rect(4, 3 + r * 20, 12, 16, 1), hx('120c14'))
        books(c, 5, 3 + r * 20, 10, 16, 90 + r)
    return [c]


def ladder():
    c = Canvas(34, 82)
    for x in (4, 27):
        c.part(c.rect(x, 0, 3, 76, 1.5), W, bias=.3)
    for y in range(12, 74, 12):
        c.part(c.rect(5, y, 24, 2, 1), W, bias=-.2)
    for y in (4, 41):  # the two you can stand on
        c.part(c.rect(1, y, 32, 5, 2), W, bias=.9)
    for x in (6, 28):
        c.part(c.ell((x, 78), 3, 3), G, bias=.2)
    return [c]


def gallery():
    c = Canvas(32, 14)
    c.part(c.rect(-4, 0, 40, 6, 2), W, bias=.7)
    c.part(c.rect(-4, 6, 40, 4, 2), W, outline=None, bias=-.6)
    for x in (6, 22):
        c.part(c.rect(x, 6, 5, 7, 1.6), W, bias=-.1)
    c.a[:, :] = np.where((c.ix >= 0), c.a, 0)
    return [c]


def _gauntlet(c, x, y):
    c.part(c.poly([(x - 5, y), (x + 5, y), (x + 6, y - 9), (x - 6, y - 9)], 3), V)
    for k in range(4):
        c.part(c.cap((x - 4.5 + k * 3, y - 10), (x - 4.5 + k * 3, y - 15 + (k in (0, 3)) * 2), 1.3), V, bias=.6)
    c.part(c.rect(x - 6, y - 2, 12, 3, 1.4), G)
    c.part(c.ell((x, y - 6), 2, 2), C5, bias=1)


def case():
    """0 the gauntlet under glass, 1 broken and empty."""
    out = []
    for k in (0, 1):
        c = Canvas(34, 46)
        c.part(c.rect(7, 28, 20, 18, 3), W); c.part(c.rect(4, 25, 26, 5, 2), G, bias=-.2)
        if k == 0:
            _gauntlet(c, 17, 24)
            s = c.rect(6, 3, 22, 22, 2)
            for x, y in [(x, y) for x in range(6, 28) for y in (3,)] + [(x, y) for x in (6, 27) for y in range(3, 25)]:
                c.px(x, y, tuple(C5[4]))
            for d in range(6):
                c.px(10 + d, 11 - d, tuple(C5[3])); c.px(10 + d, 15 - d, tuple(C5[3]))
        else:
            for x, h in ((6, 6), (9, 3), (22, 4), (26, 8), (13, 2)):
                c.line((x, 24), (x + (x < 16), 24 - h), tuple(C5[4]))
        out.append(c)
    return out


def glever():
    """A lever under a carved sign: crow, moon, key, crown, each up then pulled."""
    out = []
    for name in ('crow', 'moon', 'key', 'crown'):
        for down in (0, 1):
            c = Canvas(26, 48)
            c.part(c.rect(4, 1, 18, 15, 3), W, bias=.2)
            glyph(c, name, 9, 5, G[4], G[3])
            c.part(c.rect(7, 26, 12, 22, 3), I, bias=.2); c.flat(c.rect(11, 29, 4, 15, 1), VOID)
            y = 42 if down else 29
            c.part(c.cap((13, 36), (13, y), 1.3), I, bias=1); c.part(c.ell((13, y), 3.4, 2.8), G if down else R['red'], bias=.4)
            out.append(c)
    return out


def moonpic():
    c = Canvas(56, 48)
    c.part(c.rect(1, 1, 54, 46, 3), G, bias=-.4); c.flat(c.rect(6, 6, 44, 36, 1), hx('141a3c'), INK)
    c.flat(c.ell((20, 20), 9, 9), hx('dfe8ff')); c.flat(c.ell((24, 18), 8, 8), hx('141a3c'))
    c.part(c.rect(28, 28, 18, 5, 2), G)
    for x in (28, 36, 44):
        c.part(c.poly([(x, 28), (x + 2.4, 28), (x + 1.2, 21)], 1), G)
    for x, y in ((40, 12), (45, 17), (12, 34), (34, 10)):
        c.px(x, y, hx('a8c8f0'))
    c.line((24, 28), (30, 30), tuple(G[4]))
    return [c]


def lectern():
    c = Canvas(28, 36)
    c.part(c.rect(11, 12, 6, 20, 2), W); c.part(c.poly([(5, 35), (23, 35), (19, 30), (9, 30)], 2), W, bias=.2)
    c.part(c.poly([(2, 13), (26, 7), (26, 11), (3, 17)], 2), W, bias=.4)
    c.part(c.poly([(3, 11), (14, 7), (14, 10), (4, 14)], 1), R['linen'], bias=.6); c.part(c.poly([(14, 7), (25, 5), (25, 8), (14, 10)], 1), R['linen'], bias=.2)
    return [c]


def candle():
    out = []
    for k in range(6):
        c = Canvas(26, 52)
        c.part(c.cap((13, 48), (13, 22), 1.4), G); c.part(c.poly([(6, 51), (20, 51), (16, 46), (10, 46)], 2), G)
        c.part(c.cap((5, 22), (21, 22), 1.3), G)
        for i, x in enumerate((5, 13, 21)):
            c.part(c.rect(x - 1.5, 13 - (i == 1) * 3, 4, 9 + (i == 1) * 3, 1.4), R['linen'], bias=.5)
            flame(c, x + .5, 13 - (i == 1) * 3, 9, k, i * .3)
        out.append(c)
    return out


def globe():
    c = Canvas(28, 38)
    c.part(c.poly([(8, 37), (20, 37), (16, 31), (12, 31)], 2), W)
    c.part(c.ell((14, 16), 11, 11), R['water'], bias=.3, tex=lambda x, y: np.where(np.sin(x * .7) + np.cos(y * .6 + x * .3) > .7, 1.4, 0))
    c.line((14, 2), (14, 4), tuple(G[4])); c.part(c.cap((4, 25), (14, 30), 1) | c.cap((14, 30), (24, 25), 1), G)
    return [c]


def arch():
    """An open doorway with daylight or dark beyond."""
    out = []
    for inner in ('0c0a18', 'ffe6ae'):
        c = Canvas(48, 70)
        s = c.rect(1, 16, 46, 54, 3); s.m |= c.ell((24, 20), 23, 19).m
        c.part(s, SN, bias=.1, tex=lambda x, y: np.where((y % 10 == 0), -1.2, 0))
        t = c.rect(9, 22, 30, 48, 1); t.m |= c.ell((24, 24), 15, 13).m
        c.flat(t, hx(inner), INK)
        out.append(c)
    return out


# ---------------------------------------------------------------- the Storm Chapel
def lancet():
    """A tall window: 0 night, 1 lit by lightning."""
    out = []
    for k in (0, 1):
        c = Canvas(44, 104)
        s = c.rect(1, 24, 42, 78, 3); s.m |= c.poly([(1, 26), (22, 1), (43, 26)], 3).m
        c.part(s, SN, bias=-.5)
        t = c.rect(7, 28, 30, 68, 1); t.m |= c.poly([(7, 29), (22, 10), (37, 29)], 1).m
        c.flat(t, INK)
        cols = [('blue', 1), ('violet', 1), ('blue', 2), ('cyan', 0)]
        for r in range(9):
            for q in range(3):
                m = Shape(t.m & (c.ix >= 8 + q * 10) & (c.ix < 17 + q * 10) & (c.iy >= 10 + r * 10 + (q % 2) * 4) & (c.iy < 19 + r * 10 + (q % 2) * 4), t.nx, t.ny, t.nz)
                rp, sh = cols[(r * 2 + q) % 4]
                c.flat(m, R[rp][min(4, sh + (3 if k else 0))])
        if k:
            for a, b in (((24, 14), (18, 36)), ((18, 36), (26, 44)), ((26, 44), (17, 74)), ((17, 74), (22, 92))):
                c.line(a, b, hx('ffffff'))
        out.append(c)
    return out


def statue():
    """An armoured saint: 0 with the spear, 1 empty-handed, 2 about to be struck."""
    out = []
    for k in range(3):
        c = Canvas(56, 84)
        rp = MARBLE if k != 2 else ramp('2c5c80', '4a98b8', '7ceaf0', 'c4fbff', 'ffffff')
        c.part(c.rect(8, 72, 34, 12, 3), SN, bias=.3); c.part(c.rect(12, 67, 26, 6, 2), SN, bias=.6)
        c.part(c.cap((20, 66), (22, 48), 4) | c.cap((30, 66), (28, 48), 4), rp)
        c.part(c.poly([(16, 26), (34, 26), (36, 54), (31, 50), (25, 55), (19, 50), (14, 54)], 5), rp)
        c.part(c.ell((25, 17), 6, 7.4), rp); c.line((21, 17), (29, 17), INK); c.line((25, 17), (25, 22), INK)
        c.part(c.cap((16, 29), (13, 42), 3), rp); c.part(c.cap((34, 29), (42, 34), 3), rp); c.part(c.ell((43, 34), 2.8, 2.8), rp)
        if k != 1:
            c.part(c.cap((43, 70), (43, 16), 1.2), R['blue'], bias=.3 if k == 0 else 2)
            c.part(c.poly([(39, 17), (47, 17), (43, 2)], 2), ST, gloss=True); c.part(c.rect(39, 16, 9, 3, 1.4), G); c.line((43, 6), (43, 14), C5[3])
        out.append(c)
    return out


def liftp():
    c = Canvas(64, 12)
    c.part(c.rect(0, 0, 64, 6, 2), I, bias=.8); c.part(c.rect(6, 6, 52, 4, 2), W)
    for x in (3, 60):
        c.part(c.ell((x, 3), 2.4, 2.4), G, bias=.3)
    return [c]


def orb():
    """A brass conductor on a stand: 0 dull, 1 charged."""
    out = []
    for k in (0, 1):
        c = Canvas(24, 44)
        c.part(c.cap((12, 41), (12, 20), 1.6), G, bias=-.4); c.part(c.poly([(5, 43), (19, 43), (15, 37), (9, 37)], 2), G)
        c.part(c.ell((12, 12), 7.6, 7.6), C5 if k else G, bias=.8 if k else -.2, gloss=not k)
        for y in (9, 15):
            c.line((5, y), (19, y), tuple(C5[4] if k else G[1]))
        c.part(c.cap((12, 2), (12, 5), 1), G)
        out.append(c)
    return out


def suit():
    """An empty suit of armour on wheels: 0 dull, 1 charged."""
    out = []
    for k in (0, 1):
        c = Canvas(28, 54)
        b = 1.4 if k else 0
        c.part(c.rect(3, 45, 22, 4, 2), W)
        for x in (6, 21):
            c.part(c.ell((x, 50.5), 2.6, 2.6), I, bias=.5)
        c.part(c.cap((10, 44), (11, 32), 2.8) | c.cap((18, 44), (17, 32), 2.8), ST, bias=b)
        c.part(c.poly([(6, 17), (22, 17), (20, 33), (8, 33)], 5), ST, bias=b, gloss=True)
        c.part(c.cap((6, 19), (4, 31), 2.4) | c.cap((22, 19), (24, 31), 2.4), ST, bias=b - .4)
        c.part(c.ell((14, 9), 5.4, 6.6), ST, bias=b, gloss=True); c.line((10, 9), (18, 9), tuple(C5[4]) if k else INK); c.line((14, 9), (14, 13), INK)
        c.part(c.cap((14, 3), (9, 1), 1.4), R['red'], bias=.4)
        out.append(c)
    return out


def ironstand():
    out = []
    for k in (0, 1):
        c = Canvas(30, 60)
        rp, b = (C5, .6) if k else (I, .4)
        c.part(c.cap((15, 56), (15, 14), 1.8), rp, bias=b); c.part(c.poly([(6, 59), (24, 59), (19, 53), (11, 53)], 2), I, bias=.4)
        for x in (4, 26):
            c.part(c.cap((15, 24), (x, 18), 1.2) | c.cap((x, 18), (x, 11), 1.2), rp, bias=b)
        c.part(c.poly([(12, 14), (18, 14), (15, 3)], 1.5), rp, bias=b)
        out.append(c)
    return out


def cbell():
    """Four bells, smallest first, then the same four lit."""
    out = []
    for lit in (0, 1):
        for k in range(4):
            w, h = 7 + k * 2.6, 11 + k * 4
            c = Canvas(36, 40)
            c.part(c.cap((18, 0), (18, 6), 1), I, bias=.6)
            t = 6
            c.part(c.poly([(18 - w * .5, t), (18 + w * .5, t), (18 + w * .72, t + h * .7), (18 + w, t + h), (18 - w, t + h), (18 - w * .72, t + h * .7)], 5), C5 if lit else G, bias=.5 if lit else -.2, gloss=not lit)
            c.part(c.ell((18, t + h + 1.5), 2.2, 2), I, bias=.8)
            out.append(c)
    return out


# Which bell comes when. Indexes into cbell, smallest first.
HYMN = (0, 3, 1, 2)


def tinybell(c, x, y, k, col):
    """A bell in outline, k from 0 (small) to 3."""
    w, h = 3 + k, 4 + k * 1.6
    for a, b in (((x - w * .5, y - h), (x + w * .5, y - h)), ((x - w * .5, y - h), (x - w, y)), ((x + w * .5, y - h), (x + w, y)), ((x - w, y), (x + w, y))):
        c.line(a, b, col)
    c.px(x, y + 1, col)


def hymnboard():
    c = Canvas(64, 40)
    c.part(c.rect(1, 1, 62, 38, 3), W); c.flat(c.rect(5, 5, 54, 30, 1), hx('d9c598'), INK)
    for i, k in enumerate(HYMN):
        tinybell(c, 12 + i * 13.4, 25, k, hx('43291f'))
    for x in (17, 31, 44):
        c.px(x + 1, 31, hx('843c24')); c.px(x + 2, 31, hx('843c24')); c.px(x + 1, 30, hx('843c24')); c.px(x + 1, 32, hx('843c24'))
    return [c]


def pew():
    c = Canvas(52, 26)
    c.part(c.rect(2, 2, 5, 23, 2), W, bias=.2); c.part(c.rect(4, 13, 44, 4, 2), W, bias=.3); c.part(c.rect(44, 13, 4, 12, 2), W, bias=-.4); c.part(c.rect(7, 5, 38, 5, 2), W, bias=-.7)
    return [c]


def organ():
    c = Canvas(112, 128)
    c.part(c.rect(4, 84, 104, 44, 3), W, bias=-1.1)
    for i in range(13):
        h = 44 + abs(i - 6) * 6
        x = 8 + i * 7.6
        c.part(c.rect(int(x), 88 - h, 6, h, 2.6), G, bias=-1.2); c.line((x + 1, 80), (x + 4, 80), INK)
    c.part(c.rect(20, 98, 72, 6, 2), R['bone'], bias=-1); c.part(c.rect(0, 82, 112, 6, 2), W, bias=-.5)
    return [c]


def hatch():
    c = Canvas(66, 14)
    c.part(c.rect(1, 1, 64, 12, 2), I, bias=.3)
    for x in range(6, 62, 9):
        c.part(c.ell((x, 7), 1.6, 1.6), G, outline=None, bias=.2)
    return [c]


def beamledge():
    c = Canvas(60, 12)
    c.part(c.rect(0, 0, 60, 7, 2), W, bias=.4); c.part(c.poly([(4, 7), (12, 7), (4, 12)], 1), W, bias=-.5); c.part(c.poly([(56, 7), (48, 7), (56, 12)], 1), W, bias=-.5)
    return [c]


# ---------------------------------------------------------------- the Mirror Keep
def mirror():
    """0 to 3 on a stand, 4 to 7 hung from the ceiling. The glass lies at 0, 45, 90 and 135 degrees."""
    out = []
    for hung in (0, 1):
        for k in range(4):
            c = Canvas(44, 52)
            y = 22 if not hung else 30
            if hung:
                c.part(c.cap((22, 0), (22, y), 1.4), I, bias=.6)
                s = c.ell((22, y + 18), 3.6, 3.6); s.m &= ~c.ell((22, y + 18), 1.8, 1.8).m
                c.line((22, y), (22, y + 14), tuple(I[4])); c.part(s, I, bias=1)
            else:
                c.part(c.cap((22, 49), (22, y), 1.8), G, bias=-.3); c.part(c.poly([(12, 51), (32, 51), (27, 45), (17, 45)], 2), G)
            a = k * 45
            p, q = add((22, y), rot(-17, 0, a)), add((22, y), rot(17, 0, a))
            c.part(c.cap(p, q, 3.2), G, gloss=True)
            c.part(c.cap(mix(p, q, .06), mix(p, q, .94), 1.5), ramp('4a7cc4', '9fc8f0', 'dbf0ff', 'ffffff'), outline=None, bias=1)
            c.part(c.ell((22, y), 2.2, 2.2), G, bias=.8)
            out.append(c)
    return out


def cloth():
    c = Canvas(48, 56)
    c.part(c.poly([(24, 4), (34, 10), (42, 40), (45, 54), (37, 50), (30, 54), (22, 50), (14, 54), (8, 50), (3, 54), (8, 34), (14, 10)], 6), R['burlap'], tex=lambda x, y: np.sin(x * .6 + y * .12) * .8)
    return [c]


def crystal():
    """0 dark, 1 full of light."""
    out = []
    for k in (0, 1):
        c = Canvas(26, 30)
        c.part(c.ell((13, 15), 12, 13), G, bias=-.5); c.flat(c.ell((13, 15), 9, 10), hx('1c1430'), INK)
        rp = R['fire'][1:] if k else V
        c.part(c.poly([(13, 5), (19, 14), (13, 25), (7, 14)], 4), rp, bias=1.2 if k else -.4, gloss=True)
        c.line((13, 6), (13, 23), tuple(rp[4] if k else V[3])); c.line((8, 14), (18, 14), tuple(rp[4] if k else V[2]))
        out.append(c)
    return out


def slit():
    c = Canvas(34, 14)
    c.part(c.rect(1, 0, 32, 9, 2), MARBLE, bias=-.2); c.flat(c.rect(8, 0, 18, 7, 1), hx('fff4b0'), INK); c.flat(c.rect(11, 0, 12, 9, 1), hx('ffffff'))
    return [c]


def shieldcase():
    """The Sun Aegis: 0 behind bars, 1 free to take, 2 gone."""
    import hero
    out = []
    for k in range(3):
        c = Canvas(40, 60)
        c.part(c.rect(4, 46, 32, 14, 3), MARBLE, bias=-.2); c.part(c.rect(8, 41, 24, 6, 2), G, bias=-.3)
        if k < 2:
            hero.shield(c, (18.5, 26), None)
        if k == 0:
            for x in range(6, 36, 6):
                c.part(c.rect(x, 8, 2, 34, 1), I, bias=1)
            c.part(c.rect(4, 6, 32, 4, 2), G)
        out.append(c)
    return out


def portrait():
    c = Canvas(56, 72)
    c.part(c.rect(1, 1, 54, 70, 4), G, bias=-.2, gloss=True); c.flat(c.rect(7, 7, 42, 58, 1), hx('24123e'), INK)
    c.flat(c.ell((28, 34), 17, 22), hx('38205a'))
    c.part(c.poly([(13, 64), (43, 64), (39, 46), (17, 46)], 4), R['red']); c.part(c.poly([(20, 47), (36, 47), (28, 58)], 2), R['dawn'], bias=.6)
    import hero
    c.stamp(hero.HEADS['neat'], hero.KEY, 21, 32)
    for x in (21, 26, 31):
        c.part(c.poly([(x, 33), (x + 4, 33), (x + 2, 26)], 1), G)
    c.part(c.rect(20, 31, 16, 4, 1.6), G, gloss=True)
    return [c]


def glass():
    """The edge of a mirror as tall as the room: 0 whole, 1 broken."""
    out = []
    for k in (0, 1):
        c = Canvas(18, 192)
        for y0, y1 in ([(0, 192)] if not k else [(0, 34), (176, 192)]):
            c.part(c.rect(3, y0, 12, y1 - y0, 4), G, gloss=True)
            c.part(c.rect(7, y0, 4, y1 - y0, 1), ramp('4a7cc4', '9fc8f0', 'dbf0ff', 'ffffff'), outline=None, bias=1)
        for y in ((4, 60, 124, 184) if not k else (4, 184)):
            c.part(c.ell((9, y), 6, 4), G, gloss=True)
        if k:
            for a, b, d in ((34, 48, 4), (34, 42, 9), (176, 160, 6), (176, 166, 11)):
                c.line((d, a), (d + 1, b), hx('dbf0ff'))
        out.append(c)
    return out


def shard():
    out = []
    for k in range(3):
        c = Canvas(9, 9)
        p = [[(1, 7), (4, 1), (7, 5)], [(2, 2), (7, 3), (4, 7)], [(3, 1), (6, 4), (3, 7), (2, 4)]][k]
        c.part(c.poly(p, 1), ramp('4a7cc4', '9fc8f0', 'dbf0ff', 'ffffff'), outline=None, bias=1)
        out.append(c)
    return out


# ---------------------------------------------------------------- the Throne
def ironseal():
    """0 a cold iron clasp, 1 glowing, 2 half flattened, 3 broken off."""
    out = []
    for k in range(4):
        c = Canvas(44, 46)
        c.part(c.rect(2, 2, 40, 42, 4), MARBLE, bias=-.5); c.flat(c.rect(9, 9, 26, 28, 1), hx('120d20'), INK)
        if k < 3:
            rp = I if k == 0 else R['fire'][:5]
            h = 16 if k < 2 else 8
            c.part(c.rect(4, 23 - h // 2, 36, h, 4), rp, bias=.6 if k == 0 else .4)
            for x in (8, 35):
                c.part(c.ell((x, 23), 2.2, 2.2), rp, bias=1.2)
        else:
            c.part(c.ell((22, 23), 7, 7), G, gloss=True); glyph(c, 'crown', 18, 20, G[5], G[4])
            for x in (3, 37):
                c.part(c.rect(x, 20, 5, 6, 2), I, bias=.5)
        out.append(c)
    return out


def pedal():
    out = []
    for k in (0, 1):
        c = Canvas(40, 14)
        c.part(c.rect(2, 9, 36, 5, 2), I, bias=.2); c.part(c.rect(6, 2 + k * 5, 28, 6, 2), G, bias=.2)
        out.append(c)
    return out


def ringpull():
    """A ring in the wall: 0 waiting, 1 pulled."""
    out = []
    for k in (0, 1):
        c = Canvas(34, 38)
        c.part(c.rect(1, 1, 32, 36, 3), MARBLE, bias=-.5); c.flat(c.rect(6, 6, 22, 26, 1), hx('120d20'), INK)
        c.part(c.rect(14, 7, 6, 5 + k * 6, 1.4), I, bias=.6)
        s = c.ell((17, 19 + k * 6), 6, 6); s.m &= ~c.ell((17, 19 + k * 6), 3.4, 3.4).m
        c.part(s, G, gloss=True)
        out.append(c)
    return out


def ringdoor():
    c = Canvas(24, 28)
    c.part(c.rect(1, 0, 22, 28, 2), I, bias=.2)
    for y in (6, 13, 20):
        c.line((3, y), (20, y), tuple(I[4]))
    return [c]


def curtain():
    """0 drawn across, 1 the sun coming in."""
    out = []
    for k in (0, 1):
        c = Canvas(56, 92)
        c.part(c.rect(5, 8, 46, 82, 3), MARBLE, bias=-.4)
        c.flat(c.rect(11, 14, 34, 70, 1), hx('ffe6ae') if k else hx('1a1430'), INK)
        if k:
            c.flat(c.rect(16, 14, 24, 70, 1), hx('fff8dc'))
            for y in (36, 60):
                c.line((11, y), (44, y), hx('8a6a80'))
            c.line((28, 14), (28, 83), hx('8a6a80'))
        else:
            c.part(c.poly([(6, 8), (50, 8), (52, 88), (44, 85), (36, 89), (28, 85), (20, 89), (12, 85), (4, 88)], 5), R['red'], tex=lambda x, y: np.sin(x * .8) * 1.1)
        c.part(c.cap((2, 6), (54, 6), 1.8), G, gloss=True)
        out.append(c)
    return out


def greatdoor():
    c = Canvas(24, 96)
    c.part(c.rect(1, 0, 22, 96, 3), G, bias=-.7)
    for y in range(4, 96, 23):
        c.part(c.rect(4, y, 16, 18, 2), R['dawn'], bias=-.5); glyph(c, 'crown', 8, y + 5, G[4], G[2])
    return [c]


def seal():
    out = []
    for k in (0, 1):
        c = Canvas(20, 20)
        c.part(c.ell((10, 10), 9, 9), G, bias=-.4); c.part(c.ell((10, 10), 5.6, 5.6), R['fire'][1:] if k else V, bias=1.3 if k else -1, gloss=bool(k))
        out.append(c)
    return out


def tablet():
    c = Canvas(66, 34)
    c.part(c.rect(1, 1, 64, 32, 4), MARBLE, bias=-.7); c.line((33, 13), (33, 21), tuple(MARBLE[4])); c.line((29, 17), (37, 17), tuple(MARBLE[4]))
    return [c]


def altar():
    """The last of the armour: 0 waiting, 1 worn."""
    import hero
    out = []
    for k in (0, 1):
        c = Canvas(64, 92)
        c.part(c.rect(4, 76, 56, 16, 3), MARBLE); c.part(c.rect(10, 70, 44, 7, 2), G, bias=-.2)
        c.part(c.cap((32, 70), (32, 44), 2), W)
        if k == 0:
            D = R['dawn']
            c.part(c.poly([(20, 36), (44, 36), (42, 62), (32, 67), (22, 62)], 6), D, gloss=True); c.line((32, 38), (32, 64), G[4]); c.part(c.cap((22, 60), (42, 60), 1.4), G)
            for x in (18, 46):
                c.part(c.ell((x, 38), 6, 5), D, gloss=True, bias=.4)
            c.part(c.ell((32, 46), 3, 3), G, gloss=True)
            c.stamp(hero.HEADS['dawn'], hero.KEY, 24, 18)
            f = lambda d, s: add((54, 66), rot(d, s, -90))
            c.part(c.poly([f(2, -2.6), f(40, -2.2), f(45, 0), f(40, 2.2), f(2, 2.6)], 2.4), D, bias=.9); c.part(c.cap(f(2, -5), f(2, 5), 1.5), G, gloss=True); c.line(f(6, 0), f(40, 0), R['fire'][3])
        else:
            c.part(c.cap((22, 44), (42, 44), 2), W)
        out.append(c)
    return out


def crown():
    """0 whole, 1 cracked, 2 worse, 3 half of it."""
    out = []
    for k in range(4):
        c = Canvas(24, 18)
        s = c.rect(3, 9, 18, 6, 2)
        for x in (3, 9.7, 16.4):
            s = s | c.poly([(x, 10), (x + 4.8, 10), (x + 2.4, 1)], 1.6)
        if k == 3:
            s.m &= (c.ix < 12)
        c.part(s, G, gloss=True, bias=.2)
        for x in (6, 12, 18):
            if k < 3 or x < 12:
                c.px(x, 11, tuple(V[4])); c.px(x, 12, tuple(V[3]))
        for j in range(k if k < 3 else 0):
            c.line((9 + j * 6, 4), (10 + j * 5, 10), INK); c.line((10 + j * 5, 10), (8 + j * 6, 15), INK)
        out.append(c)
    return out


def shadebolt():
    out = []
    for k in range(4):
        c = Canvas(26, 16)
        for r, i in ((6.4, 0), (5, 2), (3.4, 3), (1.8, 4)):
            c.flat(c.ell((18, 8), r + (k % 2) * .4, r), tuple(V[i])); c.flat(c.poly([(18, 8 - r), (18, 8 + r), (18 - r * 2.6 - (k % 3), 8 + math.sin(k * 1.6) * 1.5)], 1), tuple(V[i]))
        out.append(c)
    return out


ALL = dict(bookcase=bookcase, stack=stack, shelfdoor=shelfdoor, ladder=ladder, gallery=gallery, case=case, glever=glever, moonpic=moonpic, lectern=lectern, candle=candle, globe=globe, arch=arch,
           lancet=lancet, statue=statue, liftp=liftp, orb=orb, suit=suit, ironstand=ironstand, cbell=cbell, hymnboard=hymnboard, pew=pew, organ=organ, hatch=hatch, beamledge=beamledge,
           mirror=mirror, cloth=cloth, crystal=crystal, slit=slit, shieldcase=shieldcase, portrait=portrait, glass=glass, shard=shard,
           ironseal=ironseal, pedal=pedal, ringpull=ringpull, ringdoor=ringdoor, curtain=curtain, greatdoor=greatdoor, seal=seal, tablet=tablet, altar=altar, crown=crown, shadebolt=shadebolt)
