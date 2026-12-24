"""Pixel-art drawing core.

Shapes are described mathematically, sampled at pixel centres, and shaded into
short colour ramps, so results are true pixel art (hard edges, few colours).
Every canvas also records a surface normal per pixel, which becomes the normal
map that Phaser's lights use.
"""
import math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage


def hx(s):
    s = s.lstrip('#')
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def ramp(*cols):
    return np.array([hx(c) for c in cols], dtype=np.uint8)


INK = hx('120e1a')

# One shared palette. Every ramp runs dark to light.
R = dict(
    skin=ramp('5a2e32', '8f4b3f', 'c67a55', 'e8a878', 'f8cfa0'),
    hair=ramp('1f1420', '38222a', '573432', '7a4c3b', 'a06a48'),
    burlap=ramp('32262a', '54413a', '7a614a', '9e8460', 'c2aa7e'),
    linen=ramp('4a4252', '7b7078', 'aba08f', 'd4c9a8', 'f2e9c8'),
    leather=ramp('2a171c', '4a2828', '713d2e', '9a5a38', 'c28048'),
    dkleather=ramp('1c141f', '2f2030', '46303a', '624548', '86645a'),
    iron=ramp('16161f', '2b2d3b', '474c5c', '6d7584', '9aa5ae'),
    mail=ramp('1d2030', '343a4e', '555e74', '7f8a9c', 'b4c0c8'),
    steel=ramp('1c2136', '39435f', '66759a', '9fb0c9', 'dbe8f0', 'ffffff'),
    dawn=ramp('4b3350', '8a6a80', 'c9b0a8', 'f0e2c6', 'fffbe8', 'ffffff'),
    gold=ramp('4a2218', '8a4a1c', 'cc8424', 'f4bf3c', 'ffe98a', 'fffbe0'),
    red=ramp('2e0f22', '5c1630', '92243a', 'c63d3f', 'ea6a4c'),
    blue=ramp('141a3c', '1f2f66', '2f4f96', '4a7cc4', '7fb4e6'),
    cyan=ramp('0e3a5c', '14709a', '2cb2d4', '7ceaf0', 'e4ffff'),
    violet=ramp('24123e', '442068', '7038a0', 'a660d4', 'dca4f8'),
    stone=ramp('1b1a29', '29293c', '3b3d52', '53576c', '70768a', '949ba8'),
    bgstone=ramp('0f0e19', '161624', '1e1f30', '282a3d', '33364a'),
    wood=ramp('23151c', '3e2526', '5e3a2e', '835438', 'a97648'),
    moss=ramp('16261f', '234030', '3a6038', '5f8840', '98b450'),
    bone=ramp('4a3c44', '7f6f68', 'b4a68e', 'ddd2b4', 'f6f0d8'),
    fire=ramp('6a1a24', 'c23a1e', 'f47a20', 'fcc23c', 'fff4b0', 'ffffff'),
    water=ramp('10233a', '1a4058', '2a6a7c', '4aa0a4', '94dccc'),
    straw=ramp('3c2a24', '6a4c2c', '9c7634', 'cca24a', 'ecd078'),
    rust=ramp('2a1620', '54261f', '843c24', 'b45c2e', 'd88c4c'),
)

L = np.array([-0.52, -0.66, 0.55])
L = L / np.linalg.norm(L)


class Shape:
    """Mask plus normals over the whole canvas."""

    def __init__(self, m, nx, ny, nz):
        self.m, self.nx, self.ny, self.nz = m, nx, ny, nz

    def __or__(self, o):
        take = o.m & (~self.m | (o.nz > self.nz))
        w = lambda a, b: np.where(take, b, a)
        return Shape(self.m | o.m, w(self.nx, o.nx), w(self.ny, o.ny), w(self.nz, o.nz))


class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.rgb = np.zeros((h, w, 3), np.uint8)
        self.a = np.zeros((h, w), np.uint8)
        self.n = np.zeros((h, w, 3), np.float32)
        self.n[..., 2] = 1
        self.yy, self.xx = np.mgrid[0:h, 0:w] + 0.5
        self.iy, self.ix = np.mgrid[0:h, 0:w]

    # ---- shapes
    def cap(self, p, q, r0, r1=None):
        r1 = r0 if r1 is None else r1
        px, py = self.xx - p[0], self.yy - p[1]
        dx, dy = q[0] - p[0], q[1] - p[1]
        l2 = dx * dx + dy * dy or 1e-6
        t = np.clip((px * dx + py * dy) / l2, 0, 1)
        ox, oy = px - t * dx, py - t * dy
        r = r0 + (r1 - r0) * t
        d2 = (ox * ox + oy * oy) / (r * r)
        return Shape(d2 <= 1, ox / r, oy / r, np.sqrt(np.clip(1 - d2, 0, 1)))

    def ell(self, c, rx, ry):
        ox, oy = (self.xx - c[0]) / rx, (self.yy - c[1]) / ry
        d2 = ox * ox + oy * oy
        return Shape(d2 <= 1, ox, oy, np.sqrt(np.clip(1 - d2, 0, 1)))

    def from_mask(self, m, bevel=3.0):
        """Normals for any mask: rounded edges, flat middle."""
        pad = np.pad(m, 1)
        d = ndimage.distance_transform_edt(pad)
        h = np.sqrt(np.clip(1 - (1 - np.clip(d / bevel, 0, 1)) ** 2, 0, 1)) * bevel
        h = ndimage.gaussian_filter(h, 0.6)
        gy, gx = np.gradient(h)
        gx, gy = -gx[1:-1, 1:-1], -gy[1:-1, 1:-1]
        nz = 1 / np.sqrt(gx * gx + gy * gy + 1)
        return Shape(m, gx * nz, gy * nz, nz)

    def poly(self, pts, bevel=3.0):
        # Supersampled, then thresholded at half coverage, so thin shapes stay even.
        s = 4
        im = Image.new('L', (self.w * s, self.h * s))
        ImageDraw.Draw(im).polygon([(x * s, y * s) for x, y in pts], fill=255)
        a = np.asarray(im, np.float32).reshape(self.h, s, self.w, s).mean((1, 3))
        return self.from_mask(a >= 127, bevel)

    def rect(self, x, y, w, h, bevel=2.0):
        m = (self.ix >= x) & (self.ix < x + w) & (self.iy >= y) & (self.iy < y + h)
        return self.from_mask(m, bevel)

    # ---- painting
    def _put(self, m, rgb, s=None):
        self.rgb[m] = rgb[m] if isinstance(rgb, np.ndarray) and rgb.ndim == 3 else rgb
        self.a[m] = 255
        if s is not None:
            self.n[m] = np.stack([s.nx, s.ny, s.nz], -1)[m]

    def part(self, s, rp, outline=INK, bias=0.0, tex=None, gloss=False):
        if outline is not None:
            self._put(ndimage.binary_dilation(s.m) & ~s.m, outline)
        lam = s.nx * L[0] + s.ny * L[1] + s.nz * L[2]
        n = 5 if len(rp) >= 5 else len(rp)
        v = (lam + 0.45) / 1.45 * n + bias
        if tex is not None:
            v = v + tex(self.ix, self.iy)
        i = np.clip(np.floor(v), 0, n - 1).astype(int)
        if gloss and len(rp) > 5:
            i = np.where(lam > 0.965, 5, i)
        self._put(s.m, rp[i], s)
        return s

    def flat(self, s, col, outline=None):
        if outline is not None:
            self._put(ndimage.binary_dilation(s.m) & ~s.m, outline)
        self._put(s.m, np.array(col, np.uint8), s)

    def px(self, x, y, col):
        x, y = int(math.floor(x)), int(math.floor(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.rgb[y, x] = col
            self.a[y, x] = 255

    def line(self, p, q, col):
        n = int(max(abs(q[0] - p[0]), abs(q[1] - p[1]))) + 1
        for i in range(n + 1):
            t = i / n
            self.px(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, col)

    def stamp(self, art, key, x, y, outline=INK, bevel=4.0):
        """Hand-placed pixels. `key` maps a character to a colour."""
        x, y = int(round(x)), int(round(y))
        m = np.zeros((self.h, self.w), bool)
        img = np.zeros((self.h, self.w, 3), np.uint8)
        for j, row in enumerate(art):
            for i, ch in enumerate(row):
                if ch in '. ':
                    continue
                X, Y = x + i, y + j
                if 0 <= X < self.w and 0 <= Y < self.h:
                    m[Y, X] = True
                    img[Y, X] = key[ch]
        if outline is not None:
            self._put(ndimage.binary_dilation(m) & ~m, outline)
        self._put(m, img, self.from_mask(m, bevel))

    # ---- output
    def image(self):
        return Image.fromarray(np.dstack([self.rgb, self.a]), 'RGBA')

    def normal(self):
        n = self.n.copy()
        n[..., 1] *= -1  # green points up, the convention Phaser expects
        v = np.clip((n * 0.5 + 0.5) * 255, 0, 255).astype(np.uint8)
        v[self.a == 0] = (128, 128, 255)
        return Image.fromarray(np.dstack([v, self.a]), 'RGBA')


def keymap(**kw):
    """keymap(h='hair', s='skin') gives h0..h4 style lookups through letters."""
    return kw


def rot(x, y, deg):
    a = math.radians(deg)
    return x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)


def add(p, q):
    return p[0] + q[0], p[1] + q[1]


def mix(p, q, t):
    return p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t


def ik(s, t, a, b, bend):
    """Two-bone reach. Returns the middle joint and the reachable end."""
    dx, dy = t[0] - s[0], t[1] - s[1]
    d = math.hypot(dx, dy) or 1e-6
    k = min(d, (a + b) * 0.995) / d
    dx, dy, d = dx * k, dy * k, d * k
    c = (a * a - b * b + d * d) / (2 * d)
    h = math.sqrt(max(a * a - c * c, 0)) * bend
    return (s[0] + dx / d * c - dy / d * h, s[1] + dy / d * c + dx / d * h), (s[0] + dx, s[1] + dy)


def sheet(frames, cols):
    """Pack equal-sized canvases into a sheet and its normal map."""
    w, h = frames[0].w, frames[0].h
    rows = math.ceil(len(frames) / cols)
    a = Image.new('RGBA', (w * cols, h * rows))
    n = Image.new('RGBA', (w * cols, h * rows))
    for i, f in enumerate(frames):
        at = (i % cols * w, i // cols * h)
        a.paste(f.image(), at)
        n.paste(f.normal(), at)
    return a, n
