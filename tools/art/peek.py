"""What you see through the slot in the Oubliette's door: a glimpse of level 2."""
from core import *
import hero, mock
from scipy.ndimage import gaussian_filter

W, H = 200, 78


def render():
    r = mock.Room()
    t, tn = mock.im('tiles', 'dungeon.png'), mock.im('tiles', 'dungeon_n.png')
    for y in range(6):
        for x in range(14):
            c, w = (x % 4 + (4 if y >= 4 else 0)) * 16, (y % 4) * 16
            r.blit(t[w:w + 16, c:c + 16], tn[w:w + 16, c:c + 16], x * 16, y * 16)
            if y == 4:
                r.blit(t[64:80, x % 4 * 16:x % 4 * 16 + 16], tn[64:80, x % 4 * 16:x % 4 * 16 + 16], x * 16, y * 16)
    for k, x in (('barrel_0', 6), ('crate_0', 34)):
        a, n = mock.cut(mock.P, mock.PJ, k), mock.cut(mock.PN, mock.PJ, k)
        r.blit(a, n, x, 64 - a.shape[0])
    c = Canvas(W, H)
    c.part(c.rect(70, 44, 46, 4, 2), R['wood'])                       # table
    for x in (74, 108):
        c.part(c.rect(x, 48, 4, 16, 2), R['wood'], bias=-.4)
    c.part(c.rect(82, 37, 6, 7, 2), R['iron'], bias=.8)               # tankard
    c.part(c.cap((94, 43), (104, 42), 1.6), R['bone'])                # supper
    c.part(c.cap((146, 6), (156, 6), 1.2) | c.cap((156, 6), (156, 11), 1.2), R['iron'], bias=1)
    c.part(c.rect(150, 15, 13, 15, 3), R['iron'], bias=.6)            # the Warden's Lantern
    c.part(c.cap((156, 11), (156, 15), 1.4), R['iron'])
    c.flat(c.rect(152, 18, 9, 9, 1), R['fire'][3], INK)
    c.flat(c.ell((156.5, 23), 2.4, 3.4), R['fire'][4])
    r.blit(np.asarray(c.image()), np.asarray(c.normal()), 0, 0, mock.hot)
    g = hero.draw('mail', 'rise', 0, 6, armed=False)                  # the guard, hard at work
    r.blit(np.asarray(g.image())[:, ::-1], np.asarray(g.normal())[:, ::-1], 124 - (hero.FW - hero.GX), 64 - hero.GY)
    alb, nrm, emi = r.alb[:H, :W], r.nrm[:H, :W], r.emi[:H, :W]
    yy, xx = np.mgrid[0:H, 0:W] + .5
    lit = np.zeros((H, W, 3)) + (.16, .15, .24)
    for lx, ly, rad, col, k in ((156, 23, 150, (1, .68, .34), 2.8), (156, 23, 46, (1, .8, .5), 1.0)):
        dx, dy = lx - xx, ly - yy
        v = np.stack([dx, dy, np.full_like(dx, 22)], -1)
        v /= np.linalg.norm(v, axis=-1, keepdims=True)
        att = np.clip(1 - (dx ** 2 + dy ** 2) / rad ** 2, 0, 1) ** 2
        lit += (np.clip((nrm * v).sum(-1), 0, 1) * att * k)[..., None] * np.array(col)
    img = np.clip(alb * lit, 0, 1)
    img = np.where(emi.sum(-1, keepdims=True) > 0, np.maximum(img, emi), img)
    img = np.clip(img + np.stack([gaussian_filter(emi[..., i], 6) for i in range(3)], -1), 0, 1)
    return Image.fromarray((img * 255).astype(np.uint8))
