"""Tilesets. Each biome is a 128 x 96 sheet of 16 px tiles:

  columns 0-3, rows 0-3   background wall (a 64 px pattern that repeats)
  columns 4-7, rows 0-3   solid blocks (a 64 px pattern that repeats)
  row 4                   top edges x4, underside x2, left side, right side
  row 5                   corners TL, TR, then 6 background decorations
"""
import random
from core import *

T = 16


def bricks(rp, row_h, widths, seed, mortar, bevel, spread, chip=0.0, moss=0.0):
    rnd = random.Random(seed)
    c = Canvas(192, 64)
    c.rgb[:] = mortar
    c.a[:] = 255
    for r in range(64 // row_h):
        off, x, row = rnd.randrange(0, 12) if r % 2 else 0, 0, []
        while x < 64:
            w = rnd.choice(widths)
            if 64 - x - w < min(widths):
                w = 64 - x
            row.append((x, w, rnd.uniform(-spread, spread), rnd.random(), rnd.randrange(99)))
            x += w
        for x, w, b, q, sd in row:
            for k in range(-1, 4):
                X, Y = x + off + k * 64, r * row_h
                s = c.rect(X, Y, w - 1, row_h - 1, bevel)
                cut = [(X, Y), (X + w - 2, Y), (X, Y + row_h - 2), (X + w - 2, Y + row_h - 2)]
                for i, (a, d) in enumerate(cut):  # knock the corners off
                    s.m &= ~((c.ix == a) & (c.iy == d))
                rr = random.Random(sd)
                sp = [(rr.randrange(w), rr.randrange(row_h)) for _ in range(w * row_h // 26)]

                def tx(ix, iy, sp=sp, X=X, Y=Y):
                    o = np.zeros(ix.shape)
                    for a, d in sp:
                        o[(ix == X + a) & (iy == Y + d)] = -0.8
                    return o
                if s.m.any():
                    c.part(s, rp, outline=None, bias=b, tex=tx)
                if q < chip:
                    px, py = X + w // 2, Y + 2
                    for _ in range(row_h // 2):
                        c.px(px, py, tuple(rp[0]))
                        px += rr.choice((-1, 0, 1)); py += 1
                if q > 1 - moss:
                    for a in range(w - 2):
                        h = rr.randrange(0, 4)
                        for d in range(h):
                            c.px(X + a + 1, Y + d, tuple(R['moss'][1 + (d == 0) + (rr.random() < .3)]))
    out = Canvas(64, 64)
    out.rgb, out.a, out.n = c.rgb[:, 64:128], c.a[:, 64:128], c.n[:, 64:128]
    return out


def edges(kind):
    """Row 4 and 5 overlays, drawn on top of solid blocks."""
    c = Canvas(128, 32)
    rnd = random.Random(7)
    if kind != 'throne':
        cap, trim = TOP[kind], None
    else:
        cap, trim = R['mail'], R['gold']
    for i in range(4):
        x = i * T
        s = c.rect(x - 4, 0, T + 8, 5, 2)
        s.m &= (c.ix >= x) & (c.ix < x + T)
        c.part(s, cap, outline=None, bias=0.7)
        for a in range(T):
            c.px(x + a, 5, INK)
            if trim is not None:
                c.px(x + a, 0, tuple(trim[4 if a % 8 < 5 else 3])); c.px(x + a, 1, tuple(trim[2]))
            elif kind == 'meadow':
                for d in range(rnd.randrange(3, 8)):
                    c.px(x + a, d, tuple(R['moss'][4 if d == 0 else 3 if d < 3 else 2]))
            elif kind not in ('forge', 'library', 'keep') and rnd.random() < (.75 if i in (1, 3) else .12):
                for d in range(rnd.randrange(1, 7 if i == 3 else 4)):
                    c.px(x + a, d, tuple(R['moss'][3 if d == 0 else 2 if d < 3 else 1]))
        if trim is None and i != 3:
            c.line((x + 5 + i, 0), (x + 5 + i, 4), tuple(cap[1]))
    for i in (4, 5):
        for a in range(T):
            c.px(i * T + a, 15, INK); c.px(i * T + a, 14, tuple(cap[0])); c.px(i * T + a, 13, tuple(cap[1]))
    for d in range(T):
        c.px(6 * T, d, INK); c.px(6 * T + 1, d, tuple(cap[3])); c.px(6 * T + 2, d, tuple(cap[2]))
        c.px(7 * T + 15, d, INK); c.px(7 * T + 14, d, tuple(cap[0])); c.px(7 * T + 13, d, tuple(cap[1]))
    c.n[..., :] = np.where(c.n == 0, 0, c.n)
    return c


TOP = dict(dungeon=R['stone'], cistern=ramp('10222a', '1c3a42', '2c545a', '447474', '649690', '8cb8a8'), forge=ramp('1a1016', '2e1c20', '46302e', '62463e', '80604e', 'a07e62'),
           library=ramp('1c1218', '38222a', '563630', '7a4e3a', '9e6e48', 'c4965e'), meadow=ramp('1a1a18', '2a2a22', '45402e', '66583a', '8a7850', 'a89468'), chapel=ramp('161a2c', '283048', '3e4a66', '5a6a88', '8494ae', 'b0bed0'), keep=ramp('2a2840', '46466a', '6e7298', 'a4aac4', 'd8dcea', 'ffffff'))


def build(kind):
    if kind == 'dungeon':
        bg = bricks(R['bgstone'], 8, (13, 16, 19), 3, hx('0b0a13'), 1.6, .7, .10, .06)
        fg = bricks(R['stone'][:5], 16, (16, 22, 26), 5, INK, 2.6, .5, .3, .15)
    elif kind == 'cistern':
        bg = bricks(ramp('0a1420', '0f1d2a', '162a38', '1f3846', '2a4854'), 16, (16, 16, 32), 11, hx('08101a'), 2, .6, .15, .3)
        fg = bricks(TOP[kind][:5], 16, (16, 32), 6, INK, 2.8, .5, .2, .35)
    elif kind == 'forge':
        bg = bricks(ramp('130c14', '1e131a', '2c1c22', '3c282a', '4c3632'), 8, (12, 16, 20), 21, hx('0e0910'), 1.6, .8, .2)
        fg = bricks(TOP[kind][:5], 16, (16, 24, 24), 14, INK, 2.6, .5, .3)
    elif kind == 'library':
        bg = bricks(ramp('120b12', '1c1218', '2a1a20', '3a2628', '4c3430'), 32, (16, 16), 4, hx('0c070c'), 3, .4)
        fg = bricks(TOP[kind][:5], 16, (32, 32), 14, INK, 2.4, .4, .1)
    elif kind == 'chapel':
        bg = bricks(ramp('0c1020', '12182c', '1a2239', '26304a', '34405c'), 16, (16, 24, 24), 13, hx('090c18'), 1.8, .5, .1)
        fg = bricks(TOP[kind][:5], 16, (24, 24, 32), 6, INK, 2.8, .4, .2, .08)
    elif kind == 'keep':
        bg = bricks(ramp('1a1a30', '24243e', '30324e', '424666', '585e82'), 32, (32, 32), 5, hx('141428'), 2.4, .3)
        fg = bricks(TOP[kind][:5], 16, (32, 32), 9, INK, 2.6, .3)
    elif kind == 'meadow':
        bg = bricks(ramp('1a1a30', '24243e', '30324e', '424666', '585e82'), 16, (16, 24), 5, hx('141428'), 2.4, .3)
        fg = bricks(ramp('1a1418', '2c2222', '43332c', '5c4636', '785e44'), 16, (16, 16, 32), 9, hx('2c2222'), 5, .5, .3)
    else:
        bg = bricks(ramp('150f26', '1e1736', '2a2148', '382d5c', '483c70'), 16, (16, 16, 32), 8, hx('0f0a1c'), 2, .4)
        fg = bricks(R['mail'], 16, (32, 32), 9, INK, 2.6, .3)
    out = Canvas(128, 96)
    e = edges(kind)
    for src, x, y in ((bg, 0, 0), (fg, 64, 0), (e, 0, 64)):
        out.rgb[y:y + src.h, x:x + src.w] = src.rgb
        out.a[y:y + src.h, x:x + src.w] = src.a
        out.n[y:y + src.h, x:x + src.w] = src.n
    return out
