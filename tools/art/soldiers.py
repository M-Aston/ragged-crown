"""Everyone who was told to guard something. The hero's skeleton in somebody else's armour, and what they carry.

Frames match the hero's, so the game can pose them the same way. In 'attack', frames 0 to 2 are the warning, 3 and 4 the blow, and 5 to 7 getting over it.
"""
from core import *
import hero

G, W, ST, I, RD = R['gold'], R['wood'], R['steel'], R['iron'], R['red']
WORN = dict(
    footman=ramp('0b0916', '1b1434', '33265c', '56448e', '8a72c4', 'c4b2f0'),
    archer=ramp('140912', '2e1120', '5c1e2c', '943a34', 'c8684c', 'f0b488'),
    bearer=ramp('130c10', '2c1a1c', '523228', '845636', 'ba8a50', 'eccb92'),
)
EYES = dict(footman='d8c0ff', archer='ffd0a0', bearer='ffe0a0')


def dye(c, rp, eye):
    """Repaints a finished figure in one colour of metal, with a light behind the visor."""
    on, rgb = c.a > 0, c.rgb.astype(int)
    slit = on & (rgb == np.array(hx('1a1020'))).all(-1)
    v = rgb @ np.array((.3, .55, .15)) / 255
    out = rp[np.clip(np.floor(v ** 1.15 * 6.2), 0, 5).astype(int)]
    ink = (rgb == np.array(INK)).all(-1)
    out[ink] = INK; out[slit] = hx(eye)
    c.rgb[on] = out[on]


def tall_shield(c, at, a, rp, edge):
    """Knee to chin, a bit bent. `a` leans it."""
    f = lambda x, y: add(at, rot(x, y, a))
    c.part(c.poly([f(-4.6, -11), f(4.6, -11), f(5, 5), f(0, 11.5), f(-5, 5)], 3.4), edge, gloss=True)
    c.part(c.poly([f(-2.8, -9), f(2.8, -9), f(3.2, 4.4), f(0, 8.8), f(-3.2, 4.4)], 2.4), rp, outline=None, bias=.5)
    c.line(f(0, -8), f(0, 7), edge[3]); c.line(f(-2.6, -2), f(2.6, -2), edge[3])


def blade(c, h, a, long=25):
    f = lambda d, s: along(h, a, d, s)
    c.part(c.poly([f(3, -1.9), f(long - 4, -1.7), f(long, 0), f(long - 4, 1.7), f(3, 1.9)], 1.8), ST, gloss=True, bias=.4)
    c.part(c.cap(f(2.6, -4), f(2.6, 4), 1.2), G); c.part(c.cap(f(-3.4, 0), f(1, 0), 1.2), R['leather'])


along = hero.along


def bow(c, at, string, drawn, loose):
    """`string` is the hand on it. The arrow goes when it's `loose`."""
    x, y = at
    pull = drawn * 3
    top, low = (x - 2 - pull, y - 17 + pull * .5), (x - 2 - pull, y + 17 - pull * .5)
    pts = [top, (x + 1.6, y - 11), (x + 3, y), (x + 1.6, y + 11), low]
    s = None
    for p, q in zip(pts, pts[1:]):
        k = c.cap(p, q, 1.3); s = k if s is None else s | k
    c.part(s, W, bias=1.2)
    mid = string if drawn else (top[0], y)
    c.line(top, mid, tuple(R['bone'][4])); c.line(mid, low, tuple(R['bone'][4]))
    if not loose:
        tip = (x + 9, y) if drawn else (x + 11, y)
        c.line(add(mid, (0, -1)), add(tip, (0, -1)), INK); c.line(mid, tip, tuple(R['bone'][3])); c.line(add(mid, (0, 1)), add(tip, (0, 1)), INK)
        c.part(c.poly([tip, add(tip, (-4, -2.6)), add(tip, (-4, 2.6))], 1), ST, bias=1)


def rag(c, top, a, long, ph):
    """What's left of a standard, blowing off the end of its pole."""
    n, up, low = 8, [], []
    for i in range(n + 1):
        u = i / n
        w = math.sin((ph - u * 1.1) * math.tau) * 2.4 * u
        q = add(top, rot(-u * long, 0, a)); up.append(add(q, (0, w - 1))); low.append(add(q, (0, w + 13 - 2 * u + (2 if i % 2 else 0))))
    c.part(c.poly(up + low[::-1], 3), RD, tex=lambda x, y: np.sin(x * .6 + ph * math.tau) * .7)
    for p, q in zip(low, low[1:]):
        c.line(add(p, (0, -3)), add(q, (0, -3)), tuple(G[3]))


def stance(kind, anim, i):
    """Moves the arms for whatever is in them."""
    def go(p):
        up = anim in ('idle', 'run', 'jump')
        if kind == 'archer':
            if up:
                p.update(hf=(7, 6), hn=(1, 9), both=False)
            elif anim == 'attack':
                d = [.35, .75, 1, 0, 0, 0, 0, 0][i]
                p.update(hip=(-1, -14.5), lean=-3 if i < 3 else 1, fn=(6, -2), ff=(-6, -2), hf=(12, 0), hn=(4 - 6 * d, 0) if i < 3 else (-5, 1), both=False)
        elif kind == 'bearer':
            if up or anim == 'attack':
                p.update(hn=(9, 1), hf=(8, 7), hip=(0, -15 + (.6 if anim == 'idle' and i % 3 else 0)), lean=0, fn=(4, -2), ff=(-4, -2))
        elif kind == 'captain' and anim == 'jump':  # hanging off the end of the wall by one hand
            p.update(hip=(-3, -15), lean=-4 + 2 * i, fn=(-1 + i, -1), ff=(-6 + i, -2), tn=40, tf=50, hf=(6, -12), hn=(-4, 10), hd=(0, -.5))
        elif kind in ('footman', 'captain'):
            if up:
                p.update(hf=(9, 5), hn=(-3, 8), wa=-34)
            elif anim == 'attack':
                p.update(hf=[(8, 7), (-6, 9), (-7, 9), (-7, 7), (-8, 6), (-6, 8), (2, 8), (7, 6)][i], both=False)
                if i < 3:
                    p.update(hn=[(-5, 4), (-9, 0), (-10, -2)][i], wa=[-60, -120, -150][i])
        elif kind == 'captain_pole':
            if up:
                p.update(hn=(8, 2), hf=(5, 8), wa=-84)
            elif anim == 'attack':
                p['wa'] = [-100, -140, -160, -60, 6, 10, 10, -30][i]
        return p
    return go


def one(kind, anim, i, n):
    cap = kind.startswith('captain')
    c = hero.draw('aegis_none' if cap else 'guard_none', anim, i, n, tweak=stance(kind, anim, i))
    near, far, p, down = c.near, c.far, c.p, anim in ('kneel', 'rise') or (kind == 'captain' and anim == 'jump')
    if cap:
        # The same make as the knights downstairs, gone dark, and red where the hero's is violet.
        for a, b in zip(R['violet'], RD):
            c.rgb[(c.rgb == a).all(-1) & (c.a > 0)] = b
        for a, b in zip(ST, ramp('12141f', '272c3e', '474f66', '727d94', 'b0bcc8', 'eef2f4')):
            c.rgb[(c.rgb == a).all(-1) & (c.a > 0)] = b
    else:
        dye(c, WORN[kind], EYES[kind])
    glove = lambda h: c.part(c.ell(h, 2.2, 2.2), ST if cap else WORN[kind], bias=.4)
    if kind == 'footman':
        if not down:
            blade(c, near, p['wa']); glove(near)
            tall_shield(c, add(far, (2.4, 0)), 0 if anim != 'attack' else -14, R['violet'], G)
        elif anim == 'rise' and i < 3:
            tall_shield(c, (hero.GX + 17, hero.GY - 6), 78, R['violet'], G)
    elif kind == 'captain':
        if not down:
            blade(c, near, p['wa'], 31); glove(near)
        if not down or anim == 'kneel':
            tall_shield(c, add(far, (3, 0)), 0 if anim != 'attack' else -14, RD, G)
    elif kind == 'captain_pole' and not down:
        a = min(p['wa'], 12)
        c.part(c.cap(along(near, a, -20), along(near, a, 44), 1.4), W, bias=.6)
        rag(c, along(near, a, 41), a if abs(a) < 60 else 0, 22, p['ph']); c.part(c.poly([along(near, a, 43), along(near, a, 45, -2.6), along(near, a, 52), along(near, a, 45, 2.6)], 1.6), G, gloss=True)
        glove(near); glove(far)
    elif kind == 'archer':
        if not down:
            draw = anim == 'attack' and i < 3
            bow(c, add(far, (1.5, 0)), near, [.35, .75, 1][i] if draw else 0, anim != 'attack' or i >= 3); glove(near); glove(far)
        elif anim == 'rise' and i < 3:
            bow(c, (hero.GX + 18, hero.GY - 17), None, 0, True)
    return c


KINDS = ['footman', 'archer', 'bearer', 'captain', 'captain_pole']


def frames(kind):
    out = []
    for name, n in hero.ANIMS:
        out += [one(kind, name, i, n) for i in range(n)] + [Canvas(hero.FW, hero.FH) for _ in range(8 - n)]
    return out


# ---------------------------------------------------------------- things that stand about on the wall
def standard():
    """0 to 5 flying, 6 to 8 burning away. The pole is planted at x = 32."""
    out = []
    for k in range(9):
        c = Canvas(64, 116)
        c.part(c.cap((32, 114), (32, 8), 1.6), W, bias=.6); c.part(c.cap((32, 14), (6, 14), 1.4), G)
        c.part(c.poly([(32, 0), (29, 8), (35, 8)], 1.4), G, gloss=True)
        long = 66 if k < 6 else (44, 20, 6)[k - 6]
        ph = k / 6
        lft, rgt = [], []
        for i in range(13):
            u = i / 12
            s = math.sin((ph - u * 1.1) * math.tau) * 2.6 * u - 3 * u
            lft.append((8 + s, 15 + u * long)); rgt.append((29 + s * .6, 15 + u * long))
        foot = [(lft[-1][0] + 7, lft[-1][1] - 7), (lft[-1][0] + 11, lft[-1][1] + 5), (lft[-1][0] + 15, lft[-1][1] - 5)]
        c.part(c.poly(lft + foot + rgt[::-1], 4), RD, tex=lambda x, y: np.sin(x * .55 + y * .05 + ph * math.tau) * .8)
        for a, b in zip(lft, lft[1:]):
            c.line(add(a, (2, 0)), add(b, (2, 0)), tuple(G[3]))
        if long > 40:
            x = lft[5][0] + 6
            for a, b in (((0, 0), (0, 7)), ((0, 7), (8, 7)), ((8, 7), (8, 0)), ((0, 0), (2, 4)), ((4, 0), (4, 5)), ((8, 0), (6, 4))):
                c.line(add((x, 36), a), add((x, 36), b), tuple(G[4]))
        if k > 5:
            F = R['fire']
            for a, b in zip(lft[-1:] + foot, foot + rgt[-1:]):
                c.line(a, b, tuple(F[3])); c.line(add(a, (0, -1)), add(b, (0, -1)), tuple(F[2])); c.line(add(a, (0, -2)), add(b, (0, -2)), tuple(R['bgstone'][0]))
        out.append(c)
    return out


def arrow():
    c = Canvas(26, 9)
    c.line((2, 4), (20, 4), tuple(R['bone'][3])); c.line((2, 5), (20, 5), tuple(W[1]))
    c.part(c.poly([(25, 4.5), (19, 1.6), (20.4, 4.5), (19, 7.4)], 1), ST, bias=1)
    for d in (0, 2, 4):
        c.px(1 + d, 2, tuple(RD[4])); c.px(1 + d, 6, tuple(RD[4])); c.px(2 + d, 3, tuple(RD[3])); c.px(2 + d, 5, tuple(RD[3]))
    return [c]


def deadfire():
    """A brazier nobody has lit yet."""
    c = Canvas(36, 60)
    c.part(c.cap((18, 56), (18, 34), 1.8), G); c.part(c.poly([(10, 58), (26, 58), (21, 53), (15, 53)], 2), G)
    c.part(c.ell((18, 28), 11, 4), R['bgstone'], bias=1)
    for x in (11, 17, 23):
        c.part(c.cap((x, 29), (x + 4, 25), 1.6), R['dkleather'])
    c.part(c.poly([(6, 28), (30, 28), (25, 37), (11, 37)], 4), G, gloss=True)
    return [c]


ALL = dict(standard=standard, arrow=arrow, deadfire=deadfire)


if __name__ == '__main__':  # a look at everybody: python soldiers.py out.png
    import sys
    pick = [('idle', 0), ('run', 1), ('attack', 0), ('attack', 2), ('attack', 4), ('pull', 3), ('rise', 0), ('rise', 2), ('kneel', 3), ('reach', 2)]
    im = Image.new('RGBA', (len(pick) * 96, len(KINDS) * 80 + 120), (52, 50, 70, 255))
    for r, k in enumerate(KINDS):
        for q, (a, i) in enumerate(pick):
            im.alpha_composite(one(k, a, i, dict(hero.ANIMS)[a]).image().crop((8, 0, 104, 80)), (q * 96, r * 80))
    x = 4
    for f in [*standard()[::2], standard()[7], *arrow(), *deadfire()]:
        im.alpha_composite(f.image(), (x, len(KINDS) * 80 + 2)); x += f.w + 6
    im.resize((im.width * 2, im.height * 2), 0).save(sys.argv[1])
