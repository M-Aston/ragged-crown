"""Props for the rooms between the levels, and for the story. Same rules as props.py."""
import random
from core import *
from props3 import MARBLE

I, W, ST, G, B, SN, CY, V = R['iron'], R['wood'], R['steel'], R['gold'], R['bone'], R['stone'], R['cyan'], R['violet']
VOID = hx('05040a')


def bin_():
    """0 stuffed with rags and a coat sleeve, 1 rummaged and empty."""
    out = []
    for k in (0, 1):
        c = Canvas(50, 46)
        if k == 0:
            c.part(c.ell((18, 17), 9, 6), R['linen'], bias=-1); c.part(c.ell((31, 16), 10, 7), R['leather'], bias=.6)
            c.part(c.cap((38, 17), (45, 25), 3, 2.6), R['leather'], bias=.9); c.part(c.ell((45.5, 28), 2.6, 2.2), R['linen'], bias=-.2)
            c.part(c.ell((24, 13), 6, 4), R['burlap']); c.part(c.cap((9, 19), (5, 27), 2.4, 1.8), R['burlap'], bias=.3)
        else:
            c.flat(c.ell((25, 20), 16, 4), VOID, INK); c.part(c.cap((8, 20), (3, 31), 2.4, 1.8), R['burlap'], bias=.2)
        c.part(c.poly([(6, 20), (44, 20), (40, 45), (10, 45)], 4), W, bias=.1, tex=lambda x, y: np.where(x % 7 == 0, -1.3, 0))
        for y in (24, 38):
            c.part(c.rect(7 + (y > 30) * 2, y, 36 - (y > 30) * 4, 3, 1.4), I, bias=.6)
        out.append(c)
    return out


def heap():
    """Kitchen rubbish: pots, bones, a wheel."""
    c = Canvas(64, 28)
    c.part(c.ell((32, 30), 30, 15), R['dkleather'], tex=lambda x, y: np.where((x * 7 + y * 5) % 9 == 0, 1.4, 0))
    c.part(c.ell((17, 17), 6, 5), I, bias=.4); c.part(c.cap((28, 14), (42, 12), 1.4), B); c.part(c.ell((43, 12), 2.2, 2.2), B)
    s = c.ell((50, 17), 8, 8); s.m &= ~c.ell((50, 17), 5.6, 5.6).m; c.part(s, W, bias=.4); c.line((43, 17), (57, 17), W[2]); c.line((50, 10), (50, 24), W[2])
    c.part(c.poly([(24, 24), (33, 18), (36, 25)], 2), R['linen'], bias=-.6)
    return [c]


def _face(c, x, y, rp, whole):
    """A stone head. Someone has been at it with a chisel, unless it's whole."""
    c.part(c.ell((x, y), 7, 8.4), rp, bias=.3)
    c.part(c.poly([(x - 8, y - 4), (x + 8, y - 4), (x + 8, y - 9), (x + 5, y - 6), (x + 4, y - 14), (x + 1, y - 7), (x, y - 16), (x - 2, y - 7), (x - 5, y - 14), (x - 5, y - 6), (x - 8, y - 9)], 1.6), G if whole else rp, bias=.2 if whole else .9)
    if whole:
        c.line((x - 1, y), (x + 1, y), INK); c.line((x + 4, y), (x + 5, y), INK); c.px(x + 3, y + 2, tuple(rp[1])); c.line((x + 1, y + 5), (x + 4, y + 5), tuple(rp[1]))
        c.part(c.poly([(x - 7, y - 3), (x - 3, y - 4), (x - 4, y + 6), (x - 8, y + 7)], 2), rp, outline=None, bias=-1)
    else:
        rnd = random.Random(4)
        c.flat(c.ell((x + 2, y + 1.5), 5, 5.6), tuple(rp[1]))
        for _ in range(12):
            a, b = x + rnd.uniform(-2, 6), y + rnd.uniform(-3, 6); c.line((a, b), (a + rnd.uniform(-3, 3), b + 2), tuple(rp[rnd.choice((0, 3))]))


def kingstat():
    """The king in stone: 0 whole, 1 with the face cut away, 2 only the legs left."""
    out = []
    for k in range(3):
        c = Canvas(64, 124)
        rp = MARBLE
        c.part(c.rect(8, 104, 48, 20, 3), SN, bias=.2); c.part(c.rect(12, 97, 40, 8, 2), SN, bias=.6); c.part(c.rect(20, 109, 24, 9, 2), SN, bias=-.7)
        for d in (-4, 0, 4):  # a crown on the plinth, worn smooth
            c.line((32 + d, 111), (32 + d, 114), tuple(SN[4]))
        c.line((27, 115), (37, 115), tuple(SN[4]))
        c.part(c.cap((26, 96), (27, 72), 4.6) | c.cap((38, 96), (36, 72), 4.6), rp)
        if k == 2:
            c.part(c.poly([(20, 74), (44, 74), (42, 64), (36, 68), (31, 60), (26, 67), (21, 63)], 3), rp, bias=-.2)
            out.append(c); continue
        c.part(c.poly([(18, 34), (46, 34), (50, 92), (42, 86), (32, 93), (22, 86), (12, 92)], 6), rp, bias=-.2, tex=lambda x, y: np.where((x + y // 9) % 8 == 0, -.8, 0))
        c.part(c.poly([(20, 34), (44, 34), (41, 66), (23, 66)], 6), rp, bias=.3)
        c.part(c.cap((19, 38), (22, 56), 4, 3.4) | c.cap((45, 38), (42, 56), 4, 3.4), rp)
        c.part(c.cap((32, 96), (32, 50), 2.2), rp, bias=.5); c.part(c.cap((25, 53), (39, 53), 1.8), rp, bias=.5); c.part(c.ell((27, 57), 3.2, 2.6) | c.ell((37, 57), 3.2, 2.6), rp, bias=.6)
        _face(c, 32, 24, rp, k == 0)
        out.append(c)
    return out


def stonehead():
    """What was knocked off."""
    c = Canvas(26, 24)
    _face(c, 13, 15, MARBLE, False)
    return [c]


def kneeler():
    """A knight who died on his knees: 0 holding out a mail shirt, 1 with empty hands."""
    out = []
    for k in (0, 1):
        c = Canvas(46, 44)
        rp = R['iron']
        c.part(c.cap((13, 40), (22, 33), 3) | c.cap((22, 33), (18, 26), 3), rp, bias=.2); c.part(c.cap((30, 41), (31, 32), 2.8) | c.cap((31, 32), (20, 28), 3), rp, bias=.5)
        c.part(c.poly([(13, 14), (26, 14), (26, 30), (13, 30)], 5), rp, bias=.5); c.part(c.poly([(13, 27), (26, 27), (28, 36), (10, 37)], 3), R['moss'], bias=-.4)
        c.part(c.ell((26, 10), 5.4, 5.6), B); c.flat(c.ell((28.6, 10), 1.4, 1.7), VOID); c.px(31, 12, VOID); c.line((26, 15), (30, 15), tuple(B[0]))
        c.part(c.poly([(19, 9), (31, 6), (28, 2), (21, 3)], 2), rp, bias=.9)
        c.part(c.cap((17, 17), (27, 24), 2.4) | c.cap((27, 24), (36, 23), 2), rp, bias=.8); c.part(c.ell((37, 23), 1.8, 1.8), B)
        if k == 0:
            c.part(c.poly([(28, 22), (44, 22), (43, 37), (39, 34), (35, 38), (31, 34), (28, 37)], 3), R['mail'], bias=.6, tex=lambda x, y: np.where((x + y) % 2 == 0, .35, -.65))
            c.part(c.poly([(33, 23), (40, 23), (39, 36), (34, 36)], 2), R['red'], bias=.2)
        out.append(c)
    return out


def armstand():
    """0 a bare stand, 1 one still wearing an old breastplate."""
    out = []
    for k in (0, 1):
        c = Canvas(30, 58)
        c.part(c.cap((15, 55), (15, 12), 1.8), W, bias=.3); c.part(c.poly([(5, 57), (25, 57), (20, 52), (10, 52)], 2), W); c.part(c.cap((5, 20), (25, 20), 1.7), W, bias=.4); c.part(c.ell((15, 9), 4, 5), W, bias=.1)
        if k:
            c.part(c.poly([(6, 17), (24, 17), (22, 36), (8, 36)], 5), R['rust'], bias=.3); c.part(c.ell((15, 8), 5.4, 6), R['rust'], bias=.1); c.line((12, 8), (19, 8), INK)
        out.append(c)
    return out


def rack():
    c = Canvas(64, 58)
    c.part(c.rect(2, 20, 60, 4, 2), W, bias=.3); c.part(c.rect(2, 44, 60, 4, 2), W, bias=.1)
    for x in (4, 56):
        c.part(c.rect(x, 12, 4, 46, 2), W)
    for x, h in ((14, 4), (24, 9), (46, 6)):
        c.part(c.cap((x, 54), (x, h + 8), 1.1), W, bias=.6); c.part(c.poly([(x - 3, h + 10), (x + 3, h + 10), (x, h)], 1.4), R['rust'], bias=.4)
    c.part(c.ell((35, 34), 7.6, 8.6), R['rust'], bias=-.2); c.part(c.ell((35, 34), 2, 2), I, bias=1)
    return [c]


def slab():
    """A thin bit of floor: 0 cracked, 1 more so."""
    out = []
    for k in (0, 1):
        c = Canvas(50, 16)
        c.part(c.rect(1, 0, 48, 14, 2), SN, bias=.4)
        for a, b in (((24, 0), (20, 7)), ((20, 7), (26, 14)), ((20, 7), (9, 10)), ((22, 4), (36, 6)), ((36, 6), (42, 13)))[:3 + k * 2]:
            c.line(a, b, INK)
        out.append(c)
    return out


def merlon():
    c = Canvas(64, 30)
    c.part(c.rect(-3, 14, 70, 16, 3), R['stone'], bias=.2)
    for x in (2, 34):
        c.part(c.rect(x, 0, 20, 16, 3), R['stone'], bias=.4)
    return [c]


def gargoyle():
    c = Canvas(48, 44)
    rp = SN
    c.part(c.rect(2, 34, 26, 10, 2), rp, bias=.2); c.part(c.poly([(6, 22), (2, 2), (13, 10), (19, 20)], 3), rp, bias=-.4)
    c.part(c.cap((13, 28), (25, 21), 7.4, 5.4), rp); c.part(c.cap((24, 26), (29, 34), 2.8), rp, bias=.3); c.part(c.cap((10, 32), (15, 36), 3), rp, bias=.2)
    c.part(c.ell((33, 18), 6, 5) | c.cap((34, 20), (42, 21), 3, 2), rp, bias=.4); c.line((36, 22), (44, 22), INK); c.px(35, 16, INK); c.part(c.poly([(28, 14), (27, 5), (32, 12)], 1.4) | c.poly([(34, 13), (36, 5), (38, 13)], 1.4), rp, bias=.5)
    return [c]


def grave():
    c = Canvas(26, 34)
    s = c.rect(3, 10, 20, 24, 3); s.m |= c.ell((13, 11), 10, 9).m
    c.part(s, SN, bias=.1); c.line((13, 9), (13, 20), tuple(SN[1])); c.line((9, 13), (17, 13), tuple(SN[1]))
    return [c]


def tree():
    """0 bare, 1 in leaf."""
    out = []
    for k in (0, 1):
        c = Canvas(110, 130)
        for a, b, r, q in (((54, 128), (52, 74), 6, 4), ((52, 78), (30, 48), 3.4, 1.6), ((52, 76), (76, 44), 3.4, 1.6), ((52, 74), (54, 32), 3, 1.2), ((38, 58), (20, 56), 1.8, .9), ((66, 57), (88, 58), 1.8, .9), ((54, 48), (42, 28), 1.6, .8), ((72, 50), (74, 28), 1.6, .8)):
            c.part(c.cap(a, b, r, q), W, bias=-.2)
        if k:
            rnd = random.Random(9)
            for _ in range(80):
                a, r = rnd.uniform(0, math.tau), rnd.uniform(4, 38); x, y = 54 + math.cos(a) * r * 1.15, 40 + math.sin(a) * r * .8
                c.part(c.ell((x, y), rnd.uniform(7, 11), rnd.uniform(6, 9)), R['moss'], outline=None, bias=.5 - (y - 40) * .025, tex=lambda X, Y: np.where((X * 5 + Y * 3) % 11 == 0, .9, 0))
        out.append(c)
    return out


def flower():
    out = []
    for col in ('red', 'gold', 'violet'):
        c = Canvas(12, 16)
        c.line((6, 7), (5, 15), R['moss'][3]); c.px(4, 12, R['moss'][4]); c.px(3, 11, R['moss'][4])
        for a, b in ((5, 3), (7, 3), (4, 5), (8, 5), (6, 6)):
            c.px(a, b, tuple(R[col][3])); c.px(a, b + 1, tuple(R[col][2]))
        c.px(6, 4, tuple(G[4])); out.append(c)
    return out


def fence():
    c = Canvas(48, 26)
    for x in (4, 22, 40):
        c.part(c.rect(x, 2, 4, 24, 1.6), W, bias=.3)
    for y in (7, 16):
        c.part(c.rect(0, y, 48, 3, 1.4), W, bias=.1)
    return [c]


def gatehouse():
    """The front gate, open, seen from outside."""
    c = Canvas(150, 176)
    rp = R['stone']
    tx = lambda x, y: np.where((y % 12 == 0) | ((x + (y // 12) * 9) % 22 == 0), -1.1, 0)
    c.part(c.rect(8, 24, 134, 152, 3), rp, bias=.1, tex=tx)
    for x in (4, 34, 64, 94, 124):
        c.part(c.rect(x, 6, 22, 22, 2), rp, bias=.4)
    for x in (0, 122):
        c.part(c.rect(x, 48, 28, 128, 4), rp, bias=.3, tex=tx); c.part(c.rect(x + 11, 74, 6, 22, 1), rp, outline=None, bias=-3)
    s = c.rect(45, 104, 60, 72, 1); s.m |= c.ell((75, 106), 30, 26).m
    c.flat(s, hx('0c0a14'), INK)
    for x in range(50, 104, 9):
        c.line((x, 82), (x, 96), tuple(I[3])); c.line((x + 1, 82), (x + 1, 97), tuple(I[1]))
    return [c]


# ---------------------------------------------------------------- the king's child, and what they left lying about
def child():
    """0-1 standing, 2-5 running, 6 arms up, 7 stepping back."""
    out = []
    hair, dress = R['hair'], R['red']
    for k in range(8):
        c = Canvas(26, 32)
        run = 2 <= k <= 5
        s = math.sin((k - 2) / 4 * math.tau) if run else 0
        bob = (k == 1) * .6 + (abs(s) if run else 0)
        x, y = 13, 30
        a, b = (3.6 * s, -3.6 * s) if run else (1.6, -1.6)
        if k == 7:
            a, b = 3, -3.4
        c.part(c.cap((x - .6, y - 8 - bob), (x + b, y - 1), 1.7), R['linen'], bias=-1); c.part(c.cap((x + .6, y - 8 - bob), (x + a, y - 1), 1.7), R['linen'], bias=-.3)
        top = y - 17 - bob
        c.part(c.poly([(x - 2.6, top), (x + 2.8, top), (x + 5, y - 6 - bob), (x - 5, y - 6 - bob)], 3), dress, bias=.4)
        hands = [((-3, 6), (4, 6)), ((-3, 6), (4, 6))] + [((-4 * s - 1, 5), (4 * s + 1, 5))] * 4 + [((4, -6), (6, -5)), ((5, 1), (6, 3))]
        for q in hands[k]:
            c.part(c.cap((x, top + 2), (x + q[0], top + 2 + q[1]), 1.3), dress, bias=.8); c.px(x + q[0], top + 2 + q[1], tuple(R['skin'][3]))
        c.part(c.ell((x + .6, top - 4.4), 4.7, 4.6), R['skin'], bias=.5)
        c.part(c.ell((x - 1.4, top - 6), 5, 4.2) | c.cap((x - 4, top - 4), (x - 5 - (run * 1.6), top + 2), 2, 1.4), hair, bias=.7)
        c.px(x + 2, top - 4, INK); c.px(x + 4, top - 4, INK)
        c.line((x - 5, top - 9), (x + 3, top - 9), tuple(R['linen'][4]))  # a paper crown
        for d in (-5, -1, 3):
            c.px(x + d, top - 10, tuple(R['linen'][4])); c.px(x + d, top - 11, tuple(R['linen'][3]))
        out.append(c)
    return out


def keepsake():
    """Seven small things: a toy knight, a ribbon, a music box, a wooden sword, a paper crown, a kite, a drawing."""
    out = []
    LN = R['linen']
    for k in range(7):
        c = Canvas(20, 20)
        if k == 0:
            c.part(c.rect(6, 15, 8, 3, 1), W); c.part(c.rect(7, 8, 6, 8, 2), ST, bias=.2); c.part(c.ell((10, 5.4), 2.8, 3), ST, bias=.4); c.line((9, 5), (12, 5), INK); c.part(c.cap((15, 15), (15, 4), .8), W, bias=.8)
        elif k == 1:
            c.part(c.poly([(10, 9), (3, 4), (3, 13)], 2), R['red'], bias=.7); c.part(c.poly([(10, 9), (17, 4), (17, 13)], 2), R['red'], bias=.5); c.part(c.poly([(9, 10), (6, 18), (9, 17)], 1) | c.poly([(11, 10), (14, 18), (11, 17)], 1), R['red'], bias=.2); c.part(c.ell((10, 9), 2, 2.2), R['red'], bias=1)
        elif k == 2:
            c.part(c.rect(3, 9, 14, 8, 2), W, bias=.4); c.part(c.poly([(3, 9), (17, 9), (15, 3), (5, 3)], 2), W, bias=.9); c.part(c.cap((17, 13), (19, 11), .9), G); c.px(10, 12, tuple(G[4])); c.px(10, 13, tuple(G[3]))
        elif k == 3:
            c.part(c.cap((5, 16), (16, 4), 1.5), W, bias=1); c.part(c.cap((4, 10), (10, 16), 1.2), W, bias=.3); c.part(c.cap((3, 18), (6, 15), 1.3), R['red'], bias=.2)
        elif k == 4:
            c.part(c.poly([(3, 16), (17, 16), (18, 6), (14, 11), (10, 4), (6, 11), (2, 6)], 1.6), LN, bias=.6); c.line((4, 14), (16, 14), tuple(LN[2])); c.px(10, 8, tuple(R['red'][3])); c.px(5, 12, tuple(R['blue'][3])); c.px(15, 12, tuple(R['moss'][3]))
        elif k == 5:
            c.part(c.poly([(12, 1), (18, 8), (9, 15), (6, 6)], 2), R['blue'], bias=.8); c.line((12, 1), (9, 15), tuple(LN[4])); c.line((6, 6), (18, 8), tuple(LN[4]))
            for a, b in ((8, 16), (7, 17), (5, 17), (4, 18), (2, 18)):
                c.px(a, b, tuple(R['red'][3]))
        else:
            c.part(c.rect(2, 2, 16, 16, 1.4), LN, bias=.7); c.line((7, 8), (7, 13), INKY); c.px(7, 6, INKY); c.line((5, 10), (9, 10), INKY); c.line((6, 5), (8, 5), tuple(G[2])); c.line((13, 11), (13, 14), INKY); c.px(13, 9, INKY); c.line((9, 11), (12, 12), INKY); c.px(15, 4, tuple(G[3])); c.px(16, 4, tuple(G[3])); c.px(15, 5, tuple(G[3]))
        out.append(c)
    return out


INKY = hx('43291f')


# ---------------------------------------------------------------- six windows that tell all of it
GW, GH = 76, 108


def _pane():
    c = Canvas(GW, GH)
    s = c.rect(1, 26, GW - 2, GH - 28, 3); s.m |= c.poly([(1, 28), (GW / 2, 1), (GW - 1, 28)], 3).m
    t = c.rect(6, 28, GW - 12, GH - 35, 1); t.m |= c.poly([(6, 29), (GW / 2, 8), (GW - 6, 29)], 1).m
    return c, s, t


def _man(c, x, y, col, crown=False, h=20, kneel=False, skin='e8a878'):
    """A little glass figure standing on y."""
    k = h / 20
    if kneel:
        c.flat(c.poly([(x - 5 * k, y), (x + 5 * k, y), (x + 3 * k, y - 9 * k), (x - 3 * k, y - 9 * k)], 1), col, INK); c.flat(c.ell((x + 2 * k, y - 11 * k), 2.6 * k, 2.8 * k), hx(skin), INK); return
    c.flat(c.poly([(x - 4 * k, y), (x + 4 * k, y), (x + 3 * k, y - 14 * k), (x - 3 * k, y - 14 * k)], 1), col, INK)
    c.flat(c.ell((x, y - 16.4 * k), 2.8 * k, 3 * k), hx(skin), INK)
    if crown:
        _crown(c, x, y - 19 * k, 4 * k)


def _crown(c, x, y, r, col=None):
    col = col or tuple(G[3])
    c.flat(c.poly([(x - r, y + r * .5), (x + r, y + r * .5), (x + r * 1.15, y - r * .7), (x + r * .45, y), (x, y - r), (x - r * .45, y), (x - r * 1.15, y - r * .7)], 1), col, INK)


def saga():
    """0 finding the crown, 1 the good years, 2 what it made of him, 3 taking it off, 4 going down, 5 the cell. Then the same six unlit."""
    cols = dict(night='1c2350', dusk='4a2f6a', gold='f4bf3c', sun='ffe98a', sky='4a7cc4', green='5f8840', fire='f47a20', blood='92243a', dark='120c22', stone='3b3d52', pale='c9d6ea', violet='7038a0', robe='c63d3f')
    C = {k: hx(v) for k, v in cols.items()}
    out = []
    for k in range(6):
        c, s, t = _pane()
        clip = t.m.copy(); base = {0: 'night', 1: 'sky', 2: 'blood', 3: 'dusk', 4: 'stone', 5: 'dark'}[k]
        c.flat(t, C[base])
        mid = GW / 2
        if k == 0:
            for a in range(-60, 61, 24):  # light coming up out of the ground round the crown
                q = rot(0, -70, a); c.flat(c.poly([(mid, 74), (mid + q[0] - 4, 74 + q[1]), (mid + q[0] + 4, 74 + q[1])], 1), C['violet'])
            c.flat(c.ell((mid, 104), 34, 26), C['stone'], INK); c.flat(c.ell((mid, 84), 13, 5), C['dark'], INK); _crown(c, mid, 74, 9)
            _man(c, 17, 92, C['pale'], h=22); c.line((21, 78), (28, 76), hx('e8a878'))
        elif k == 1:
            c.flat(c.ell((mid, 40), 17, 17), C['sun'], INK)
            for a in range(0, 360, 30):
                q, r = rot(19, 0, a), rot(27, 0, a); c.line((mid + q[0], 40 + q[1]), (mid + r[0], 40 + r[1]), C['gold'])
            c.flat(c.rect(0, 88, GW, 20, 1), C['green'], INK); _man(c, mid, 90, C['robe'], True, 36)
            _man(c, mid + 13, 90, C['gold'], h=13); c.line((mid + 5, 76), (mid + 11, 80), hx('e8a878'))
            for x in (13, 63):
                _man(c, x, 96, C['pale'], h=20, kneel=True)
        elif k == 2:
            c.flat(c.poly([(8, 100), (10, 44), (24, 22), (mid, 15), (52, 22), (66, 44), (68, 100)], 1), C['dark'], INK)  # the shadow
            for x in (26, 50):
                c.flat(c.poly([(x - 6, 36), (x + 6, 34 + (x < 40) * 4), (x, 42)], 1), hx('dca4f8'), INK)
            _crown(c, mid, 20, 10, C['violet'])
            _man(c, mid, 92, C['robe'], True, 30)
            for x in (22, 32, 44, 54):  # strings
                c.line((x, 46), (mid + (x - mid) * .35, 74), hx('dca4f8'))
            for x, h in ((11, 12), (20, 17), (56, 17), (65, 12)):
                c.flat(c.poly([(x - 6, 102), (x + 6, 102), (x + 1, 102 - h)], 1), C['fire'], INK); c.flat(c.poly([(x - 3, 102), (x + 3, 102), (x, 102 - h * .6)], 1), C['sun'])
        elif k == 3:
            c.flat(c.poly([(38, 96), (66, 96), (66, 40), (60, 48), (52, 34), (44, 48), (38, 40)], 1), C['stone'], INK); c.flat(c.rect(40, 78, 24, 6, 1), C['robe'], INK)
            for a in (-30, 0, 30):
                q = rot(0, -26, a); c.line((52, 70), (52 + q[0], 70 + q[1]), C['violet'])
            _crown(c, 52, 73, 8); c.flat(c.rect(0, 96, GW, 12, 1), C['stone'], INK)
            _man(c, 20, 96, C['robe'], h=32); c.line((25, 78), (38, 74), hx('e8a878')); c.line((25, 79), (38, 75), INK)
        elif k == 4:
            for i in range(6):
                c.flat(c.rect(int(6 + i * 11), int(92 - i * 11), 72, 30, 1), hx(['1b1a29', '29293c', '3b3d52', '53576c', '70768a', '949ba8'][i]), INK)
            c.flat(c.ell((60, 22), 6, 6), C['sun'])
            _man(c, 23, 81, C['pale'], h=22)
            c.flat(c.ell((45, 57), 4, 4.6), C['gold'], INK); c.flat(c.poly([(52, 46), (60, 46), (59, 38), (53, 38)], 1), C['pale'], INK); c.line((34, 70), (38, 61), C['pale'])
        else:
            c.flat(c.poly([(20, 24), (34, 20), (62, 100), (24, 100)], 1), C['night']); c.flat(c.rect(0, 98, GW, 10, 1), C['stone'], INK)
            _man(c, 42, 98, hx('9e8460'), h=20, kneel=True)
            for i in range(9):
                c.flat(c.ell((13 + i * 3, 60 + (i ** 1.6) * .9), 2, 1.5), C['pale'], INK)
            c.flat(c.ell((11, 57), 3, 3), C['stone'], INK)
            for i in range(4):
                c.line((56 + i * 3, 46), (56 + i * 3, 54), C['pale'])
            c.line((54, 53), (67, 47), C['pale'])
        # leading, and the stone frame over the top
        for y in range(38, GH, 22):
            for x in range(6, GW - 6):
                yy = y + int(round(math.sin(x * .12 + k) * 2)); c.rgb[min(GH - 1, yy), x] = INK
        for x in (28, 50):
            for y in range(12, GH - 6):
                c.rgb[y, min(GW - 1, x + int(round(math.sin(y * .1 + k + x) * 2)))] = INK
        glass = c.rgb.copy(); art = c.a.copy() > 0
        f = Shape(s.m & ~t.m, s.nx, s.ny, s.nz)
        c.a[:] = 0; c.n[:] = (0, 0, 1)
        c.part(f, SN, bias=.2); c.a[clip] = 255; c.rgb[clip] = glass[clip]
        out.append(c)
    for c in list(out):
        d = Canvas(GW, GH); _, s, t = _pane()
        d.rgb[:] = c.rgb; d.a[:] = c.a; d.n[:] = c.n
        lum = c.rgb @ np.array([.3, .55, .15]); d.rgb[t.m] = np.clip(np.stack([lum * .16 + 9, lum * .17 + 10, lum * .25 + 22], -1), 0, 255).astype(np.uint8)[t.m]
        out.append(d)
    return out


def gatekey():
    """The key you make at the anvil, big enough to hold up: a ring, then thin, thick, middling, and its teeth."""
    c = Canvas(56, 26)
    r = c.ell((9, 11), 8, 8); r.m &= ~c.ell((9, 11), 4.4, 4.4).m
    c.part(c.rect(16, 9, 14, 4, 1.6) | c.rect(29, 5, 13, 12, 2.4) | c.rect(41, 7, 12, 8, 2), ST, bias=.5, gloss=True)
    c.part(c.rect(44, 14, 3.4, 8, 1.2) | c.rect(49, 14, 3.4, 6, 1.2), ST, bias=.3)
    c.part(r, G, bias=.5, gloss=True); c.part(c.rect(16, 7, 3, 8, 1.2), G, bias=.4)
    return [c]


def blanks():
    """Bars waiting to be made into something."""
    c = Canvas(66, 20)
    for x, y in ((2, 12), (8, 6), (4, 0)):
        c.part(c.rect(x, y, 56, 7, 2), I, bias=.5 - y * .02, tex=lambda a, b: np.where((a * 5 + b) % 23 == 0, -.7, 0))
    return [c]


def coldfire():
    """The same braziers once the king has them."""
    import props
    out, ends = props.brazier(), np.array([hx('1c0c34'), hx('4a1c80'), hx('8a3cd8'), hx('c878ff'), hx('f0c8ff'), hx('ffffff')], float)
    for c in out:
        hot = (c.a > 0) & (c.rgb[..., 0].astype(int) > c.rgb[..., 2].astype(int) + 30) & (c.iy < 28)
        v = np.clip(c.rgb.astype(float) @ (.35, .5, .15) / 215, 0, 1) * 4.99; i = v.astype(int); t = (v - i)[..., None]
        c.rgb[hot] = (ends[i] * (1 - t) + ends[np.minimum(i + 1, 5)] * t)[hot]
    return out


def reforge():
    """The king's sword on its slab. 0 cold and in two, 1 hot and in two, 2 to 4 pushed together with fewer cracks each time, 5 whole and cold, 6 awake, 7 gone."""
    out = []
    for k in range(8):
        c = Canvas(96, 62)
        c.part(c.poly([(20, 40), (76, 40), (70, 62), (26, 62)], 4), MARBLE, bias=-.5); c.part(c.rect(8, 33, 80, 8, 3), MARBLE); c.part(c.rect(14, 41, 68, 3, 1), G, bias=-.2)
        for x in (24, 48, 72):
            c.part(c.ell((x, 37), 1.8, 1.8), G, bias=.6)
        for x in (12, 84):  # something for it to lie on
            c.part(c.rect(x - 3, 27, 6, 7, 1.5), I, bias=.5)
        if k == 7:
            out.append(c); continue
        hot, whole = 1 <= k <= 4, k >= 2
        rp = R['fire'] if hot else R['dawn'] if k == 6 else ST
        y, gap = 24, 0 if whole else 9
        blade = lambda pts, b=.4: c.part(c.poly(pts, 2.2), rp, bias=b - (1.1 if hot else 0), gloss=not hot)
        if whole:
            blade([(24, y - 3), (80, y - 2.6), (87, y), (80, y + 2.6), (24, y + 3)])
        else:
            blade([(20, y - 3), (46, y - 3), (43, y - 1), (47, y + 1), (42, y + 3), (20, y + 3)])
            blade([(48 + gap, y - 1), (52 + gap, y + 1), (48 + gap, y + 3), (52 + gap, y + 5), (76, y + 4.4), (83, y + 2), (76, y - .6), (52 + gap, y - 1)])
        x0 = 24 if whole else 20
        c.part(c.cap((x0 - 14, y), (x0 - 4, y), 1.6), R['leather'], bias=.3); c.part(c.ell((x0 - 15, y), 2.6, 2.6), G, gloss=True, bias=.3); c.part(c.cap((x0 - 1, y - 7), (x0 - 1, y + 7), 1.7), G, gloss=True, bias=.2)
        for i in range(max(0, 5 - k) if whole else 0):  # what's left to close
            x = 49 + i * 5
            c.line((x, y - 3), (x - 2, y), INK); c.line((x - 2, y), (x + 1, y + 3), INK)
        if k == 6:
            c.line((27, y), (80, y), tuple(R['fire'][3]))
            for x in range(30, 80, 8):
                c.px(x, y - 1, tuple(R['fire'][4]))
        out.append(c)
    return out


def longtablet():
    """Room for four pictures in a row."""
    c = Canvas(126, 34)
    c.part(c.rect(1, 1, 124, 32, 4), MARBLE, bias=-.7)
    for x in (32, 63, 94):
        for d in range(3):
            c.px(x + d - 1, 15 + d, tuple(MARBLE[4])); c.px(x + d - 1, 19 - d, tuple(MARBLE[4]))
    return [c]


ALL = dict(coldfire=coldfire, gatekey=gatekey, blanks=blanks, bin=bin_, heap=heap, kingstat=kingstat, stonehead=stonehead, kneeler=kneeler, armstand=armstand, rack=rack, slab=slab, merlon=merlon, gargoyle=gargoyle, grave=grave, tree=tree,
           flower=flower, fence=fence, gatehouse=gatehouse, child=child, keepsake=keepsake, saga=saga, reforge=reforge, longtablet=longtablet)
