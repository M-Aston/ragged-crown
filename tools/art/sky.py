"""Skies: whole-screen backdrops, 480 x 270, in a few flat bands with dithered joins."""
import random
from core import *

SW, SH = 480, 270
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16


def bands(cols, bend=1.0):
    y, x = np.mgrid[0:SH, 0:SW]
    v = (y / SH) ** bend * (len(cols) - 1)
    i = np.clip(np.floor(v + BAYER[y % 4, x % 4]).astype(int), 0, len(cols) - 1)
    return np.array([hx(c) for c in cols], np.uint8)[i]


def ridge(a, base, amp, seed, col, rough=3):
    rnd = np.random.RandomState(seed); x = np.arange(SW); h = np.zeros(SW)
    for k in range(1, 7):
        h += np.sin(x / SW * math.tau * k * rough * .5 + rnd.rand() * 9) * amp / k ** 1.1
    top = np.round(base - h).astype(int)
    for i in range(SW):
        a[max(0, top[i]):, i] = hx(col)
    return top


def clouds(a, n, seed, cols, y0, y1):
    rnd = random.Random(seed); yy, xx = np.mgrid[0:SH, 0:SW]
    for _ in range(n):
        x, y, w = rnd.uniform(0, SW), rnd.uniform(y0, y1), rnd.uniform(40, 110); m = np.zeros((SH, SW), bool); lo = np.zeros((SH, SW), bool)
        for _ in range(9):
            cx, cy, r = x + rnd.uniform(-w / 2, w / 2), y + rnd.uniform(-5, 4), rnd.uniform(8, 18)
            m |= ((xx - cx) / 1.7) ** 2 + (yy - cy) ** 2 < (r * .7) ** 2; lo |= ((xx - cx) / 1.7) ** 2 + (yy - cy + 3) ** 2 < (r * .7) ** 2
        m &= yy < y + 7; a[m] = hx(cols[0]); a[m & lo & (yy < y + 1)] = hx(cols[1])


def houses(a, top, xs, burning, seed=3):
    rnd = random.Random(seed)
    for x in xs:
        y, w, h = top[min(SW - 1, x)] + 1, rnd.randrange(6, 11), rnd.randrange(5, 8)
        a[y - h:y + 3, x:x + w] = hx('0a0812')
        for i in range(w // 2 + 1):
            a[y - h - i, x + i:x + w - i] = hx('0a0812')
        if burning:
            for i in range(w):
                f = rnd.randrange(3, 9); a[y - h - f:y - h + 2, min(SW - 1, x + i)] = hx('c23a1e'); a[y - h - f // 2:y - h + 1, min(SW - 1, x + i)] = hx('fcc23c')
            sx = x + w // 2
            for j in range(0, 90):
                q = int(sx + math.sin(j * .11 + x) * 4 + j * .25); r = 2 + j // 16
                if 0 < q - r and q + r < SW and y - h - 6 - j > 0:
                    m = BAYER[(y - h - 6 - j) % 4, np.arange(q - r, q + r) % 4] > j / 110
                    a[y - h - 6 - j, q - r:q + r][m] = hx('2a2236')


def storm():
    a = bands(['0a0c1a', '10142a', '182040', '22305a', '2c4070'], .8)
    clouds(a, 26, 5, ('0c1022', '1a2444'), 4, 120); ridge(a, 226, 12, 3, '0c1020')
    return Image.fromarray(a)


def high():
    """From the top of the castle: a land that has burned, under a violet moon."""
    a = bands(['0d0a1e', '161232', '241a4a', '3c2560', '5c2f64', '7e3c58'], 1.1)
    rnd = random.Random(2)
    for _ in range(90):
        a[rnd.randrange(0, 120), rnd.randrange(SW)] = hx(rnd.choice(('8a80b0', 'dcd4ff')))
    yy, xx = np.mgrid[0:SH, 0:SW]; m = (xx - 372) ** 2 + (yy - 58) ** 2
    a[m < 26 ** 2] = hx('dcc8f0'); a[(m < 26 ** 2) & ((xx - 364) ** 2 + (yy - 66) ** 2 > 27 ** 2)] = hx('f6ecff')
    clouds(a, 9, 8, ('1c1438', '38285c'), 60, 130)
    ridge(a, 176, 14, 7, '2a1c44'); t = ridge(a, 196, 9, 12, '1c1434'); houses(a, t, (40, 58, 150, 236, 252, 270, 410), True)
    t = ridge(a, 222, 8, 21, '120d24'); houses(a, t, (96, 112, 330, 346, 364), True, 8); ridge(a, 250, 5, 30, '0b0818')
    return Image.fromarray(a)


def dawn():
    a = bands(['3c5c9c', '5c7cb4', '8ca0c8', 'd0b8b8', 'f4c898', 'fce0a0', 'fff0c0'], 1.0)
    yy, xx = np.mgrid[0:SH, 0:SW]; m = (xx - 330) ** 2 + (yy - 150) ** 2
    a[m < 34 ** 2] = hx('fff4c8'); a[m < 28 ** 2] = hx('fffdf0')
    clouds(a, 12, 4, ('d89890', 'fbe0c0'), 20, 105)
    ridge(a, 176, 13, 7, '9a90b0'); ridge(a, 194, 10, 12, '7a88a0'); t = ridge(a, 214, 8, 21, '5a7c6c'); houses(a, t, (60, 74, 190, 206, 222, 420), False); ridge(a, 238, 5, 30, '3e6048')
    return Image.fromarray(a)


ALL = dict(storm=storm, high=high, dawn=dawn)
