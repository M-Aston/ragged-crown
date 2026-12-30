"""The Winding: hedge and bone walls, the cogs, the Minder, and what there is to find."""
import random, math
from core import *
import tiles

LEAF = ramp('0c1a1a', '14302a', '204a34', '357044', '5c9a50', '94c468')
DIM = ramp('080f14', '0c1a1c', '122824', '1a382c', '244a34')
CLAY = ramp('17110f', '2a1f1c', '40302a', '58443a', '745c4c', '94785f')


def wrap(c):
    out = Canvas(64, 64); out.rgb, out.a, out.n = c.rgb[64:128, 64:128], c.a[64:128, 64:128], c.n[64:128, 64:128]
    return out


def leaves(rp, seed, n, base):
    """Clumps of small leaves, repeating every 64 px in both directions."""
    rnd = random.Random(seed); c = Canvas(192, 192); c.rgb[:] = base; c.a[:] = 255
    for _ in range(n):
        x, y, a, b, r = rnd.uniform(0, 64), rnd.uniform(0, 64), rnd.uniform(-.9, .9), rnd.uniform(-1.2, .5), rnd.uniform(2.6, 4.2)
        for i in range(3):
            for j in range(3):
                X, Y = x + i * 64, y + j * 64
                if 56 < X < 136 and 56 < Y < 136: c.part(c.cap((X, Y), (X + a * 3, Y + 2.4), r, r * .55), rp, outline=tuple(rp[0]), bias=b)
    return wrap(c)


def bones(rp, seed, bright):
    """Rows of skulls and the ends of long bones, set in clay."""
    c = Canvas(192, 192); c.rgb[:] = rp[0]; c.a[:] = 255; rnd = random.Random(seed); hole = tuple(rp[0])
    cells = [(x, y, rnd.random(), rnd.uniform(-.5, .5)) for y in range(4) for x in range(4)]
    for x, y, q, b in cells:
        for i in range(3):
            for j in range(3):
                X, Y = x * 16 + (y % 2) * 8 + i * 64 - 8, y * 16 + j * 64
                if not (40 < X < 144 and 40 < Y < 144): continue
                if q < bright:
                    c.part(c.rect(X, Y, 16, 16, 2.4), CLAY[:5] if rp is not DARK else rp, outline=hole, bias=-.8)
                    c.part(c.ell((X + 8, Y + 7), 5.6, 5.2) | c.rect(X + 5, Y + 10, 7, 4, 1.4), rp, outline=hole, bias=.5 + b)
                    for e in (4, 9): c.flat(c.rect(X + e, Y + 6, 3, 3), hole)
                    c.px(X + 7, Y + 10, hole); [c.px(X + k, Y + 13, hole) for k in (6, 8, 10)]
                else:
                    c.part(c.rect(X, Y, 16, 16, 2.4), CLAY[:5] if rp is not DARK else rp, outline=hole, bias=-.8)
                    for u, v in ((4, 4), (11, 5), (5, 11), (12, 12)): c.part(c.ell((X + u, Y + v), 2.7, 2.5), rp, outline=hole, bias=b); c.px(X + u, Y + v, hole)
    return wrap(c)


BONE = ramp('1c1514', '54463c', '84745f', 'b0a084', 'd6c8a4'); DARK = ramp('0b0909', '15110f', '211a17', '2e2520', '3c312a')


def sheet_of(bg, fg, cap, leafy):
    out = Canvas(128, 96); tiles.TOP['maze'] = cap; e = tiles.edges('maze')
    if leafy:
        rnd = random.Random(4); e = Canvas(128, 32)
        for x in range(64):
            for d in range(rnd.randrange(3, 7)): e.px(x, d, tuple(LEAF[5 if d == 0 and rnd.random() < .5 else 4 if d < 2 else 3]))
        for x in range(64, 96):
            for d in range(rnd.randrange(2, 5)): e.px(x, 15 - d, tuple(LEAF[0 if d < 2 else 1]))
        for y in range(16):
            for d in range(rnd.randrange(1, 4)): e.px(96 + d, y, tuple(LEAF[4 if d == 0 else 3]))
            for d in range(rnd.randrange(1, 4)): e.px(127 - d, y, tuple(LEAF[0]))
    for src, x, y in ((bg, 0, 0), (fg, 64, 0), (e, 0, 64)): out.rgb[y:y + src.h, x:x + src.w] = src.rgb; out.a[y:y + src.h, x:x + src.w] = src.a; out.n[y:y + src.h, x:x + src.w] = src.n
    return out


def cog(r, teeth, frames=24):
    """Four teeth's worth of turning, which is one spoke, so that it loops."""
    out, D = [], int(r * 2 + 14)
    for f in range(frames):
        c = Canvas(D, D); m = (D / 2, D / 2); rp = R['rust']
        s = c.ell(m, r, r)
        for t in range(teeth):
            a = (t + f / 6) * math.tau / teeth; u, v = math.cos(a), math.sin(a); s = s | c.cap((m[0] + u * r * .9, m[1] + v * r * .9), (m[0] + u * (r + 4), m[1] + v * (r + 4)), max(2.2, r * .11))
        s.m &= ~c.ell(m, r * .66, r * .66).m; s = c.from_mask(s.m, 3)
        for k in range(teeth // 2):
            a = (k * 2 + f / 6) * math.tau / teeth
            if k % 2 == 0: c.part(c.cap(m, (m[0] + math.cos(a) * r * .74, m[1] + math.sin(a) * r * .74), r * .09), rp, bias=.1)
        c.part(s, rp, bias=.5); c.part(c.ell(m, r * .24, r * .24), R['iron'], bias=.8); c.part(c.ell(m, r * .09, r * .09), R['iron'], bias=-1)
        out.append(c)
    return out


def hedge(): return sheet_of(leaves(DIM, 3, 150, tuple(DIM[0])), leaves(LEAF[:5], 8, 170, tuple(LEAF[0])), LEAF, True)
def bonewall(): return sheet_of(bones(DARK, 5, .35), bones(BONE, 9, .6), CLAY, False)


# ---------------------------------------------------------------- the Minder
MW, MH, MX, MY = 96, 80, 44, 76
WALK, IDLE, UP, BOW, GRAB = 8, 4, 2, 3, 3
I, G, LE = R['iron'], R['gold'], R['leather']
PLATE = ramp('0d0e18', '1c1f2e', '343a4e', '525c72', '7e8ba0', 'b8c4cc')


def one(kind, i):
    """A suit made for somebody twice your size, who was told to look after you. An apron, every key in the place, and very big hands."""
    c = Canvas(MW, MH); T = math.tau
    t = i / WALK; w = kind == 'walk'
    bob = (abs(math.sin(t * T)) * 2 if w else [0, .5, 1, .5][i % 4] if kind == 'idle' else 0)
    lean = {'bow': [5, 11, 15], 'grab': [5, 9, 4]}.get(kind, [2] * 8)[i]
    dip = {'bow': [3, 9, 13], 'grab': [1, 4, 0]}.get(kind, [0] * 8)[i]
    foot = lambda u: ((math.cos(u * T) * 14), max(0, -math.sin(u * T)) * 6) if w else (0, 0)  # planted while it slides back
    (nx, ny), (fx, fy) = foot(t), foot(t + .5)
    hip = (MX - 1, MY - 19 + bob * .4)
    if not w: nx, fx = 6, -8
    body = (MX + lean * .55, MY - 34 + bob + dip * .55); head = (body[0] + 11 + lean * .5, body[1] - 14 + dip * .8)
    swing = math.cos(t * T) * 7 if w else 0
    sh = (body[0] - 3, body[1] - 8); shf = (body[0] + 9, body[1] - 8)
    if kind == 'bow': hn, hf = (body[0] + 12, body[1] + 13), (body[0] + 16, body[1] + 12)
    elif kind == 'grab':
        r = [(24, 0), (29, 11), (22, 0)][i]; hn, hf = (body[0] + r[0], body[1] + r[1]), (body[0] + r[0] + 6, body[1] + r[1] - 3)
    else: hn, hf = (sh[0] + 5 - swing, sh[1] + 31), (shf[0] + 6 + swing, shf[1] + 29)

    def arm(a, h, rp, bias):
        el = (min(a[0], h[0]) - 3 if kind != 'grab' else (a[0] + h[0]) / 2 - 2, (a[1] + h[1]) / 2 + (0 if kind != 'grab' else 5))
        c.part(c.cap(a, el, 5, 4.4), rp, bias=bias); c.part(c.cap(el, h, 4.6, 5.4), rp, bias=bias)
        c.part(c.ell(h, 6.4, 6), rp, bias=bias + .2)
        d = 1 if kind != 'grab' else 3
        for k in (-3, 0, 3): c.part(c.cap(add(h, (k * .6 + d, 3 if kind != 'grab' else k)), add(h, (k + d * 2, 8 if kind != 'grab' else k + 1)), 1.9), rp, bias=bias)

    def leg(x, lift, rp, bias, off):
        f = (hip[0] + off + x, MY - 4 - lift); k = ((hip[0] + off + f[0]) / 2 + 3, (hip[1] + f[1]) / 2)
        c.part(c.cap((hip[0] + off, hip[1]), k, 6.4, 5.6), rp, bias=bias); c.part(c.cap(k, f, 5.8, 5), rp, bias=bias)
        c.part(c.poly([(f[0] - 7, f[1] + 4), (f[0] - 6, f[1] - 3), (f[0] + 2, f[1] - 4), (f[0] + 10, f[1] + 1), (f[0] + 11, f[1] + 4)], 3), rp, bias=bias)

    arm(shf, hf, PLATE, -1.1); leg(fx, fy, PLATE, -1.1, 4)
    leg(nx, ny, PLATE, 0, -3)
    c.part(c.ell(body, 19, 17) | c.ell((body[0] - 4, body[1] - 6), 16, 14), PLATE, bias=.1, gloss=True)
    c.part(c.cap((body[0] - 16, body[1] + 9), (body[0] + 15, body[1] + 11), 2), LE, bias=.4)
    for k in range(-2, 3): c.part(c.ell((body[0] - 7 + k * 4.4, body[1] - 14 + abs(k)), 1, 1), G, outline=None, bias=.6)
    # The apron hangs off his neck and moves a beat behind his knees.
    ax, ay = body[0] + 8, body[1] - 4; q = swing * .35
    c.part(c.poly([(ax - 7, ay), (ax + 8, ay + 1), (ax + 11, ay + 14), (ax + 9 - q, MY - 11), (ax - 9 - q, MY - 11), (ax - 10, ay + 14)], 3), R['linen'], bias=-1.1, tex=lambda x, y: np.where((x * 7 + y * 13) % 17 < 2, -.9, 0))
    c.line((ax - 6, ay + 17), (ax + 8, ay + 18), tuple(R['linen'][1]))
    # Keys.
    kx, ky = body[0] - 12, body[1] + 15
    for a in range(12): c.px(kx + math.cos(a * T / 12) * 4, ky + 3 + math.sin(a * T / 12) * 4, tuple(G[3]))
    for k, l in ((-4, 8), (0, 10), (4, 7)):
        e = (kx + k - swing * .3, ky + 6 + l); c.line((kx + k * .6, ky + 6), e, tuple(G[2])); c.line(add(e, (1, 0)), add(e, (2, 0)), tuple(G[3])); c.line(add(e, (1, -2)), add(e, (2, -2)), tuple(G[3]))
    # A head like a bell, with a grille in it.
    hx0, hy = head; up = kind == 'up'
    if up: hy -= 1; hx0 -= 2
    c.part(c.cap((body[0] + 2, body[1] - 11), (hx0, hy + 5), 7, 6), PLATE, bias=-.8)
    c.part(c.poly([(hx0 - 10, hy + 8), (hx0 - 9, hy - 3), (hx0 - 5, hy - 9), (hx0 + 1, hy - 11), (hx0 + 7, hy - 8), (hx0 + 10, hy - 1), (hx0 + 11, hy + 8)], 5), PLATE, bias=.5, gloss=True)
    c.part(c.cap((hx0 - 10, hy + 8), (hx0 + 11, hy + 8), 1.7), G, bias=-.2); c.part(c.ell((hx0 + 1, hy - 11), 2, 2), G)
    o = (-2, -3) if up else (0, 0)
    c.flat(c.rect(hx0 + 1 + o[0], hy - 3 + o[1], 9, 8, 1), INK)
    for k in (2, 5, 8): c.line((hx0 + k + o[0], hy - 2 + o[1]), (hx0 + k + o[0], hy + 3 + o[1]), hx('ffd27a')); c.px(hx0 + k + o[0], hy + o[1], hx('fff6d8'))
    c.part(c.ell(add(sh, (-2, -1)), 9.5, 8.5), PLATE, bias=.5, gloss=True); arm(sh, hn, PLATE, .15)
    return c


def minder(): return [one(k, i) for k, n in (('walk', WALK), ('idle', IDLE), ('up', UP), ('bow', BOW), ('grab', GRAB)) for i in range(n)]


# ---------------------------------------------------------------- props
def niche():
    """A gap between two shelves, just deep enough."""
    c = Canvas(44, 62); W = R['wood']
    c.flat(c.rect(5, 5, 34, 57), hx('08060c'))
    for x in range(7, 37):
        for y in range(8, 60):
            if (x * 3 + y * 5) % 23 == 0: c.px(x, y, hx('14101a'))
    for x in (0, 38): c.part(c.rect(x, 2, 6, 60, 2), W, bias=.1)
    c.part(c.rect(0, 0, 44, 6, 2), W, bias=.6); c.part(c.rect(6, 17, 9, 2, 1), W, bias=-.6); c.part(c.rect(29, 24, 9, 2, 1), W, bias=-.6)
    return [c]


def handdoor():
    """Two handprints, further apart than anyone's arms."""
    out = []
    for lit in (0, 1):
        c = Canvas(108, 84); S = R['stone']
        c.part(c.poly([(2, 84), (2, 30), (18, 9), (54, 1), (90, 9), (106, 30), (106, 84)], 4), S, bias=.3)
        c.part(c.poly([(10, 84), (10, 33), (24, 16), (54, 9), (84, 16), (98, 33), (98, 84)], 3), R['bgstone'], bias=1.4)
        c.line((54, 10), (54, 83), INK); c.line((55, 10), (55, 83), tuple(S[3]))
        for x, m in ((25, 1), (83, -1)):
            c.part(c.ell((x, 50), 12, 13), S, bias=-.9); rp = R['cyan'] if lit else R['bgstone']; pal = tuple(rp[2 if lit else 0])
            c.flat(c.ell((x, 53), 4.4, 4.6), pal)
            for k, l in ((-4, 6), (-1.6, 8.6), (1.2, 8.4), (3.8, 6.4)): c.flat(c.cap((x + k, 50), (x + k * 1.35, 50 - l), 1.1), pal)
            c.flat(c.cap((x + 3 * m, 54), (x + 8 * m, 51), 1.2), pal)
        out.append(c)
    return out


ALL = dict(niche=niche, handdoor=handdoor)
TILES = dict(hedge=hedge, bones=bonewall)
STRIPS = dict(minder=minder, cog_small=lambda: cog(20, 12), cog_big=lambda: cog(38, 20))

if __name__ == '__main__':
    import sys
    fs = minder(); im = Image.new('RGBA', (MW * 7, MH * 3 + 90), (52, 50, 70, 255))
    for k, f in enumerate(fs): im.alpha_composite(f.image(), (k % 7 * MW, k // 7 * MH))
    x = 4
    for f in [*niche(), *handdoor()]: im.alpha_composite(f.image(), (x, MH * 3 + 2)); x += f.w + 8
    im.resize((im.width * 2, im.height * 2), 0).save(sys.argv[1])
