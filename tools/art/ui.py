"""HUD pieces and gear icons."""
from core import *
import hero, props

G, I, ST = R['gold'], R['iron'], R['steel']


def heart():
    out = []
    for f in (2, 1, 0):
        c = Canvas(17, 16)
        s = c.ell((5.5, 6), 4, 4) | c.ell((11.5, 6), 4, 4) | c.poly([(1.6, 7), (15.4, 7), (8.5, 14.4)], 4)
        c.part(s, ramp('1a1524', '241d30', '30273e', '3c324c', '4a3f5c'))
        if f:
            t = Shape(s.m & ((c.ix < 9) if f == 1 else True), s.nx, s.ny, s.nz)
            c.part(t, ramp('5c1630', '92243a', 'd0383f', 'f05a4c', 'ff9470'), outline=None, bias=.2)
            c.px(4, 4, (255, 236, 220)); c.px(5, 4, (255, 236, 220)); c.px(4, 5, (255, 236, 220))
        out.append(c)
    return out


def slot():
    out = []
    for sel in (0, 1):
        c = Canvas(34, 34)
        ring = c.ell((17, 17), 15.4, 15.4); ring.m &= ~c.ell((17, 17), 12.4, 12.4).m
        c.flat(c.ell((17, 17), 13, 13), hx('241e36') if sel else hx('14121e'))
        c.part(ring, G if sel else I, bias=.4 if sel else -.4, tex=lambda x, y: np.where((np.degrees(np.arctan2(y - 17, x - 17)) // 15) % 2 == 0, .3, -.3))
        out.append(c)
    return out


def icons():
    out = []
    h = (4, 20)
    for i in range(9):
        big = Canvas(48, 48)
        if i == 0:
            for k in range(6):
                q = (8 + k * 2.3, 8 + k * 2.1)
                big.part(big.ell(q, 2.4, 1.7), I, bias=1)
            s = big.ell((24, 21.5), 5.6, 5.6); s.m &= ~big.ell((24, 21.5), 2.9, 2.9).m
            big.part(s, I, bias=.8, gloss=False)
        elif i == 1:
            s = big.ell((17, 9), 4, 4); s.m &= ~big.ell((17, 9), 2, 2).m
            big.part(s, I, bias=1)
            big.part(big.rect(10, 12, 15, 15, 3), I, bias=.6)
            big.flat(big.rect(12, 15, 11, 9, 1), R['fire'][2], INK); big.flat(big.ell((17.5, 20), 4, 4), R['fire'][3]); big.flat(big.ell((17.5, 21), 2, 2.6), R['fire'][5])
        elif i == 2:
            big.part(big.cap((14, 9), (14, 21), 4.6, 4.2) | big.cap((14, 23), (24, 24), 3.8, 3.2), I, bias=.8)
            big.part(big.rect(9, 8, 11, 4, 2), R['leather'], bias=.6)
            big.line((11, 27), (27, 27), I[4])
        elif i == 3:
            big.part(big.cap((9, 27), (20, 14), 1.6), R['wood'])
            f = lambda d, s: add((20, 14), rot(d, s, -50))
            big.part(big.poly([f(-4, -9), f(5, -9), f(5, 9), f(-4, 9)], 2.5), I, bias=.6)
            big.line(f(0, -6), f(1, 6), R['fire'][2]); big.line(f(1, -6), f(2, 6), R['fire'][3])
        elif i == 4:
            big.part(big.poly([(12, 28), (22, 28), (24, 18), (11, 18)], 3), R['violet'])
            big.part(big.rect(10, 15, 15, 6, 2.5), R['violet'], bias=.6)
            for k in range(4):
                big.part(big.cap((12 + k * 3.7, 15), (12 + k * 3.7, 9 + (k in (0, 3)) * 2), 1.7), R['violet'], bias=.6)
            big.part(big.rect(10, 25, 14, 3, 1.4), G); big.part(big.ell((17.5, 19), 2.6, 2.6), R['cyan'], bias=1)
        elif i == 5:
            f = lambda d, s: add((9, 27), rot(d, s, -45))
            big.part(big.cap(f(-1, 0), f(14, 0), 1.4), R['blue'], bias=.3)
            big.part(big.poly([f(12, -3), f(16, -4.5), f(27, 0), f(16, 4.5), f(12, 3)], 2.2), ST, gloss=True)
            big.part(big.cap(f(12, -4), f(12, 4), 1.4), G); big.line(f(15, 0), f(24, 0), R['cyan'][3])
        elif i == 6:
            hero.shield(big, (16, 18), None)
        elif i == 8:
            f = lambda d, s: add((12, 24), rot(d, s, -45))
            big.part(big.poly([f(3, -1.2), f(16, -1.2), f(16, 1.6), f(3, 1.6)], 1.4) | big.poly([f(8, -2.2), f(12, -2.2), f(12, 2.4), f(8, 2.4)], 1.6), ST, bias=.6, gloss=True)
            big.part(big.cap(f(13, 1), f(13, 5), 1.1) | big.cap(f(16, 1), f(16, 4.4), 1.1), ST, bias=.4)
            s = big.ell((12, 24), 5, 5); s.m &= ~big.ell((12, 24), 2.5, 2.5).m
            big.part(s, G, bias=.5, gloss=True)
        else:
            f = lambda d, s: add((9, 27), rot(d, s, -45))
            big.part(big.cap(f(-2, 0), f(4, 0), 1.3), R['red'])
            big.part(big.poly([f(5, -2.6), f(24, -2.2), f(28, 0), f(24, 2.2), f(5, 2.6)], 2.4), R['dawn'], bias=.9)
            big.line(f(7, 0), f(23, 0), R['fire'][3])
            big.part(big.cap(f(4.5, -6), f(4.5, 6), 1.7), G, gloss=True); big.part(big.ell(f(-3, 0), 2, 2), G)
        c = Canvas(24, 24)
        c.rgb, c.a, c.n = big.rgb[6:30, 6:30], big.a[6:30, 6:30], big.n[6:30, 6:30]
        out.append(c)
    return out


def keycap():
    c = Canvas(15, 16)
    c.part(c.rect(1, 3, 13, 12, 2), R['linen'], bias=-1.8)
    c.part(c.rect(1, 1, 13, 11, 2), R['linen'], bias=.5)
    return [c]


def journal():
    c = Canvas(22, 22)
    c.part(c.rect(4, 3, 15, 17, 2), R['linen'])
    c.part(c.rect(2, 2, 15, 18, 3), R['leather'])
    c.part(c.rect(2, 2, 3, 18, 1.4), R['leather'], outline=None, bias=-1.2)
    for j, row in enumerate(props.GLYPH['crown']):
        for i, ch in enumerate(row):
            if ch == '#':
                c.px(6 + i, 7 + j, G[4 if j < 2 else 3])
    return [c]


def panel():
    c = Canvas(48, 48)
    c.part(c.rect(1, 1, 46, 46, 3), I, bias=.2)
    c.flat(c.rect(4, 4, 40, 40, 1), hx('17131f'), INK)
    for x, y in ((4, 4), (43, 4), (4, 43), (43, 43)):
        c.part(c.ell((x + .5, y + .5), 3, 3), G, gloss=True)
    return [c]


def mouse():
    """0 click, 1 hold."""
    out = []
    for k in range(2):
        c = Canvas(13, 17)
        s = c.ell((6.5, 6.5), 5, 5.4); s.m |= c.rect(2, 6, 9, 5, 1).m | c.ell((6.5, 11), 5, 5).m
        c.flat(s, R['linen'][4], INK)
        c.flat(Shape(s.m & (c.ix < 6) & (c.iy < 8), s.nx, s.ny, s.nz), R['fire'][3 if k == 0 else 2])
        c.line((6, 2), (6, 8), INK); c.line((2, 8), (10, 8), INK)
        out.append(c)
    return out


def marker():
    """The menu pointer: a little gauntlet-gold arrowhead."""
    c = Canvas(12, 11)
    c.part(c.poly([(1, 1), (11, 5.5), (1, 10), (4, 5.5)], 2), G, gloss=True)
    return [c]


def reticle():
    """0 free aim, 1 something to hook, 2 out of reach."""
    out = []
    for col, r in ((R['linen'][3], 3), (G[3], 5), (R['red'][3], 4)):
        c = Canvas(15, 15)
        col = tuple(int(v) for v in col)
        for sx in (-1, 1):
            for sy in (-1, 1):
                x, y = 7 + sx * r, 7 + sy * r
                for a, b in ((0, 0), (-sx, 0), (0, -sy)):
                    for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        if c.a[y + b + oy, x + a + ox] == 0:
                            c.px(x + a + ox, y + b + oy, INK)
                for a, b in ((0, 0), (-sx, 0), (0, -sy)):
                    c.px(x + a, y + b, col)
        c.px(7, 7, col)
        out.append(c)
    return out


ALL = dict(mouse=mouse, marker=marker, reticle=reticle, heart=heart, slot=slot, icon=icons, keycap=keycap, journal=journal, panel=panel)
