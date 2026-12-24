"""Effect sprites. Drawn without outlines, meant for additive blending."""
import random
from core import *

F, C, V = R['fire'], R['cyan'], R['violet']


def rings(c, d, bands):
    for m, col in bands:
        c.rgb[m] = col
        c.a[m] = 255


def slash(rp, n=6, size=112):
    """A crescent that sweeps from overhead to the ground."""
    out = []
    for k in range(n):
        c = Canvas(size, size)
        o = size * .42
        x, y = c.xx - o, c.yy - size * .55
        d = np.hypot(x, y) / (size * .52)
        a = np.degrees(np.arctan2(y, x))
        head = [-70, -10, 40, 62, 68, 72][k]
        tail = [-128, -118, -96, -48, 0, 40][k]
        u = np.clip((a - tail) / (head - tail), 0, 1)
        inside = (a > tail) & (a < head)
        th = .34 * np.sin(np.clip(u, 0, 1) ** 1.7 * np.pi) ** .7 * (1 - k / n * .55)
        mid = .82 + k * .012
        for w, col in ((1, rp[1]), (.78, rp[2]), (.52, rp[3]), (.26, rp[4])):
            m = inside & (d < mid + .10 * w) & (d > mid + .10 - th * w - .02)
            c.rgb[m] = col; c.a[m] = 255
        rnd = random.Random(k)
        for _ in range(14):
            q = math.radians(rnd.uniform(tail, head)); r = size * .52 * rnd.uniform(.86, 1.02)
            c.px(o + math.cos(q) * r, size * .55 + math.sin(q) * r, rp[rnd.choice((3, 4))])
        out.append(c)
    return out


def shock(rp, n=7):
    out = []
    for k in range(n):
        c = Canvas(128, 54)
        t = (k + 1) / n
        R_ = 62 * (1 - (1 - t) ** 2)
        d = np.hypot((c.xx - 64), (c.yy - 32) * 3.4)
        th = 11 * (1 - t) + 1.2
        for w, i in ((1, 1), (.65, 2), (.35, 3)):
            m = (np.abs(d - R_ + th) < th * w)
            c.rgb[m] = rp[i]; c.a[m] = 255
        rnd = random.Random(3)
        for _ in range(18):
            q = rnd.uniform(-1, 1); h = rnd.uniform(4, 26) * math.sin(t * 3.0)
            c.px(64 + q * R_, 32 - h * (1 - abs(q) * .5), rp[rnd.choice((2, 3, 4))])
        out.append(c)
    return out


def sunburst(n=8, size=160):
    out = []
    rnd = random.Random(4)
    rays = [(i * 360 / 16 + rnd.uniform(-4, 4), rnd.uniform(.6, 1) if i % 2 else 1) for i in range(16)]
    for k in range(n):
        c = Canvas(size, size)
        t = k / (n - 1)
        m = size / 2
        x, y = c.xx - m, c.yy - m
        d = np.hypot(x, y); a = np.degrees(np.arctan2(y, x))
        g = math.sin(min(1, t * 1.7) * math.pi / 2)
        fade = max(0, 1 - max(0, t - .35) / .65)
        inner = m * .75 * max(0, t - .3)
        for w, i in ((1, 1), (.7, 2), (.44, 3), (.2, 4)):
            for ra, ln in rays:
                da = np.abs((a - ra - t * 10 + 180) % 360 - 180)
                r1 = m * ln * g
                wide = 11.0 * w * fade ** 1.5 * np.clip(1 - d / max(r1, 1), 0, 1) ** .7
                q = (da < wide) & (d < r1) & (d > inner)
                c.rgb[q] = F[i]; c.a[q] = 255
        core = m * .34 * fade * (1 if t < .5 else .8)
        for w, i in ((1, 2), (.82, 3), (.62, 4), (.4, 5)):
            q = (d < core * w) & (d > inner * .8)
            c.rgb[q] = F[i]; c.a[q] = 255
        ring = m * .95 * g
        rf = max(0, 1 - t * 1.5) if k else 0
        for w, i in ((3.0 * rf, 2), (1.4 * rf, 4)):
            q = np.abs(d - ring) < w
            c.rgb[q] = F[i]; c.a[q] = 255
        out.append(c)
    return out


def bolt(n=6, w=144, h=40):
    out = []
    for k in range(n):
        c = Canvas(w, h)
        rnd = random.Random(k * 17 + 1)

        def path(p, q, amp):
            pts = [p, q]
            while abs(pts[1][0] - pts[0][0]) > 5:
                new = [pts[0]]
                for a, b in zip(pts, pts[1:]):
                    new += [(lerp(a[0], b[0], .5) + rnd.uniform(-1, 1), lerp(a[1], b[1], .5) + rnd.uniform(-amp, amp)), b]
                pts = new; amp *= .56
            return pts
        lerp = lambda a, b, t: a + (b - a) * t
        main = path((2, h / 2), (w - 3, h / 2), h * .3)
        forks = []
        for _ in range(3):
            a = main[rnd.randrange(3, len(main) - 6)]
            forks.append(path(a, (min(w - 2, a[0] + rnd.uniform(18, 38)), rnd.uniform(3, h - 3)), 5))
        for r, i in ((2.6, 1), (1.5, 3)):
            for a, b in zip(main, main[1:]):
                s = c.cap(a, b, r); c.rgb[s.m] = C[i]; c.a[s.m] = 255
            for f in forks:
                for a, b in zip(f, f[1:]):
                    s = c.cap(a, b, r * .55); c.rgb[s.m] = C[i]; c.a[s.m] = 255
        for a, b in zip(main, main[1:]):
            c.line(a, b, C[4])
        out.append(c)
    return out


def puff(n=6):
    out = []
    rp = ramp('3a3848', '5a5868', '85828c', 'b4b0b0', 'dcd8d0')
    for k in range(n):
        c = Canvas(28, 28)
        t = k / (n - 1)
        rnd = random.Random(5)
        s = None
        for i in range(6):
            q = i / 6 * math.tau
            r = (3.4 + 2.2 * math.sin(t * 2.4)) * rnd.uniform(.7, 1.1) * (1 - t * .55)
            e = c.ell((14 + math.cos(q) * (2 + t * 8), 15 + math.sin(q) * (1.6 + t * 6) - t * 3), r + .3, r)
            s = e if s is None else s | e
        c.part(s, rp, outline=None, bias=-t * 1.2)
        out.append(c)
    return out


def flame_loop(n=6):
    from props import flame
    out = []
    for k in range(n):
        c = Canvas(24, 32)
        flame(c, 12, 31, 27, k)
        out.append(c)
    return out


def dots():
    """Particle dots: soft 7, spark 5, ember 3, mote 1, star 9."""
    out = []
    for size in (7, 5, 3, 1):
        c = Canvas(9, 9)
        d = np.hypot(c.xx - 4.5, c.yy - 4.5)
        m = d <= size / 2 + .1
        c.rgb[m] = (255, 255, 255); c.a[m] = 255
        out.append(c)
    c = Canvas(9, 9)
    for i in range(9):
        c.px(i, 4, (255, 255, 255)); c.px(4, i, (255, 255, 255))
    for i in (3, 5):
        c.px(i, 3, (255, 255, 255)); c.px(i, 5, (255, 255, 255))
    out.append(c)
    return out


ALL = dict(slash_dawn=lambda: slash(F), slash_ember=lambda: slash(R['rust'], size=80), slash_arcane=lambda: slash(V, size=80),
           shock=lambda: shock(F), sunburst=sunburst, bolt=bolt, puff=puff, flame=flame_loop, dot=dots)
