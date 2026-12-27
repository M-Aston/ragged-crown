"""The hero: one skeleton, eight outfits, every animation.

Frames are 112 x 80 with the feet on y = 72 and the body centred on x = 46.
"""
import math
from core import *

FW, FH, GX, GY = 112, 80, 46, 72
TIERS = ['rags', 'jerkin', 'studded', 'mail', 'runed', 'plate', 'aegis', 'dawn']
ANIMS = [('idle', 6), ('run', 8), ('jump', 4), ('pull', 6), ('attack', 8), ('reach', 4), ('rise', 6), ('kneel', 4)]

H = R['hair']; S = R['skin']; M = R['mail']; ST = R['steel']; G = R['gold']; D = R['dawn']
RD = R['red']; CY = R['cyan']
KEY = {
    'a': H[0], 'b': H[1], 'c': H[2], 'd': H[3], 'f': H[4],
    '1': S[0], '2': S[1], '3': S[2], '4': S[3], '5': S[4],
    'e': hx('1a1020'), 'w': hx('fff8ea'),
    'm': M[1], 'n': M[2], 'o': M[3], 'p': M[4],
    'q': ST[0], 'r': ST[1], 's': ST[2], 't': ST[3], 'u': ST[4], 'v': ST[5],
    'G': G[1], 'H': G[2], 'I': G[3], 'J': G[4], 'K': G[5],
    'A': D[1], 'B': D[2], 'C': D[3], 'D': D[4],
    'R': RD[1], 'S': RD[2], 'T': RD[3], 'U': RD[4],
    'x': CY[2], 'y': CY[3], 'z': CY[4], '#': INK,
}

HEADS = {
    'wild': [
        '...b..bcc.b...',
        '..bccbcddcccb.',
        '.bccddddccdccb',
        'bccddfddcccccb',
        'bcddfddcccbccb',
        'bccddcccb4b4cb',
        'accdcc3444444.',
        'bccccb34e44e4.',
        'abccc334e44e4.',
        '.bccc2344444 5'.replace(' ', ''),
        'abbccb2344433.',
        '.abbcbbb33bbc.',
        '..abccbbcccc..',
        '...abcccccb...',
        '.....abbcb....',
    ],
    'neat': [
        '....bccccb....',
        '..bccddddccb..',
        '.bcddffddccccb',
        '.bcdffddccccc.',
        'bccddddcccccb.',
        'bccddcccb4444.',
        'bccdcc3444455.',
        'bcccc334e44e4.',
        '.bccc334e44e4.',
        '.bbcc23444445.',
        'cbb.b2344443..',
        'cb...bb3333b..',
        'b.....bbbbb...',
    ],
    'coif': [
        '....nooopn....',
        '..nnoppppoon..',
        '.nopopopopoon.',
        '.nnopopopopon.',
        'mnopopoonnnnm.',
        'mnnopon444444.',
        'mnopo3444455..',
        'mnnon34e44e4..',
        'mnopn34e44e4..',
        '.nnon2344444..',
        '.mnono23443n..',
        '.mnnonnnnnn...',
        '..mnnononm....',
        '...mmnnmm.....',
    ],
    'sallet': [
        '....rsttsr....',
        '..rsttuuttsr..',
        '.rsttuvutttsr.',
        '.rsttuuttttss.',
        'rsstttttttttsr',
        'rGHHIIJJIIHHHG',
        'rsssr344444...',
        'qrssr34e44e4..',
        '.qrsr34e44e4..',
        'qrrssr344444..',
        'rqrrsttuuts...',
        '..qrssttts....',
        '...qrrsss.....',
    ],
    'greathelm': [
        '...rssttsr....',
        '..rsttuuutsr..',
        '.rsttuvuutttr.',
        '.rstuuuutttts.',
        '.rsttuuIIttts.',
        '.GHHIIIJJIIHH.',
        '.rs#####I####.',
        '.rsst##tI#t##.',
        '.rsttuttItttt.',
        '.qrsttt#I#t#s.',
        '.qrsstttIttts.',
        '..qrssttItts..',
        '...qrrsssss...',
    ],
    'storm': [
        '.....z....z.....',
        '....yz....zy....',
        '....yr....ry....',
        '...yrsttttsry...',
        '...rsttuuttsr...',
        '..rsttuvuuttsr..',
        '..rsttuuuuttss..',
        '..GHHIIIJJIIHG..',
        '..rss##zz##zz...',
        '..rsst##tt##r...',
        '..qrsttttttr....',
        '..qrrstttts.....',
        '...qrrssss......',
    ],
    'dawn': [
        '......J...J...J.',
        '..J...JJ.JKJ.JJ.',
        '..JJ..IJJJKJJJI.',
        'J.IJ..GHIxyxIHG.',
        'JJIJ.BCDDDDDDCB.',
        '.IJJBCDDDDDDDCC.',
        '.HIJACDDDDJDDCC.',
        '..HIACGHHIJIHHG.',
        '..GHAC#zzz#zzz#.',
        '....ABC###I###..',
        '....ABCCD#J#DC..',
        '....AABCC#J#C...',
        '.....AABCCJCB...',
        '......AAABBB....',
    ],
}


def lerp(a, b, t):
    return a + (b - a) * t


def pose(anim, i, n, style='swing'):
    """Joint targets for one frame. Feet are offsets from the ground point."""
    t = i / n
    s = math.sin(t * math.tau)
    p = dict(hip=(0, -15), lean=0, fn=(4, -2), ff=(-4, -2), hn=(4, 10), hf=(-3, 10),
             tn=0, tf=0, wa=60, wind=0.15 + 0.06 * s, ph=t, hd=(0, 0), both=False)
    if anim == 'idle':
        b = 0.5 - 0.5 * math.cos(t * math.tau)
        p.update(hip=(0, -15 + b * 0.9), hn=(3.5, 9.4 + b), hf=(-2.5, 9.4 + b), wa=62 + 2 * s)
    elif anim == 'run':
        def foot(u):
            u %= 1
            if u < 0.5:
                return (lerp(9, -8, u * 2), -2), (0 if u < 0.35 else 25)
            k = (u - 0.5) * 2
            return (lerp(-8, 9, k), -2 - 7.5 * math.sin(k * math.pi)), lerp(45, -12, k)
        p['fn'], p['tn'] = foot(t)
        p['ff'], p['tf'] = foot(t + 0.5)
        bob = abs(math.sin((t + 0.12) * math.tau))
        a = math.cos(t * math.tau)
        p.update(hip=(0, -14 - 2.0 * bob), lean=11, hn=(-7.5 * a + 1, 6.5 + abs(a)),
                 hf=(7.5 * a + 1, 6.5 + abs(a)), wa=35 + 14 * a, wind=0.95 + 0.1 * s)
    elif anim == 'jump':
        k = i / (n - 1)
        p.update(hip=(0, lerp(-18, -16, k)), lean=lerp(6, -3, k), fn=(lerp(4, 6, k), lerp(-9, -3, k)),
                 ff=(lerp(-6, -4, k), lerp(-3, -5, k)), tn=lerp(20, -10, k), tf=lerp(45, 15, k),
                 hn=(lerp(6, 8, k), lerp(4, -3, k)), hf=(lerp(-7, -8, k), lerp(5, -2, k)),
                 wa=lerp(30, -20, k), wind=lerp(0.2, 1.6, k))
    elif anim == 'pull':
        k = 0.5 - 0.5 * math.cos(t * math.tau)
        p.update(hip=(lerp(0, -5, k), lerp(-14, -12, k)), lean=lerp(4, -20, k), fn=(7, -2), ff=(-6, -2),
                 hn=(lerp(11, 8, k), lerp(4, 5, k)), hf=(lerp(10, 7, k), lerp(5, 6, k)), wa=-8, wind=0.2,
                 both=True)
    elif anim == 'reach':
        k = [0.2, 0.8, 1, 0.6][i]
        p.update(hip=(k * 2, -14.5), lean=8 * k, fn=(6, -2), ff=(-5, -2), hn=(lerp(5, 12, k), lerp(8, -4, k)))
    elif anim == 'rise':
        # Slumped on the floor, then up to standing. Frame 0 doubles as the sitting pose.
        k = [0, .06, .3, .62, .88, 1][i]
        p.update(hip=(lerp(-5, 0, k), lerp(-4, -15, k)), lean=[-6, -2, 26, 24, 8, 0][i], fn=(lerp(6, 4, k), -2),
                 ff=(lerp(4, -4, k), -2), hn=(lerp(8, 4, k), lerp(8, 10, k)), hf=(lerp(9, -3, k), lerp(8, 10, k)),
                 hd=[(2, 2.5), (1, 1), (0, 0), (0, 0), (0, 0), (0, 0)][i])
    elif anim == 'kneel':
        # Down on one knee, head bowed. The last frame holds.
        k = [.25, .7, .95, 1][i]
        p.update(hip=(lerp(0, -1, k), lerp(-15, -8.4, k)), lean=lerp(0, 13, k), fn=(lerp(4, 7, k), -2), ff=(lerp(-4, -8, k), lerp(-2, -1.4, k)), tf=lerp(0, 55, k),
                 hn=(lerp(4, 9, k), lerp(10, 5.5, k)), hf=(lerp(-3, 4, k), lerp(10, 8.5, k)), hd=(1.6 * k, 2.6 * k), wa=lerp(60, -86, k), wind=.05)
    elif anim == 'attack':
        if style == 'thrust':
            hx_ = [0, -5, -7, 8, 12, 11, 6, 2][i]
            p.update(hip=([0, -1, -2, 4, 6, 5, 3, 1][i], -13), lean=[2, -4, -8, 12, 18, 15, 8, 3][i],
                     fn=([5, 5, 6, 11, 13, 13, 9, 6][i], -2), ff=(-7, -2), hn=(hx_, 3), hf=(hx_ - 5, 5),
                     wa=[-6, -8, -8, -2, 0, 0, -3, -6][i], both=True, wind=[.2, .1, 0, .9, 1, .8, .5, .3][i])
        else:
            ang = [-60, -115, -140, -70, 15, 48, 52, 30][i]
            hd = [(4, 1), (-3, -7), (-6, -8), (6, -8), (11, 3), (8, 8), (7, 9), (5, 8)][i]
            p.update(hip=([0, -1, -2, 2, 4, 4, 3, 1][i], [-15, -14, -14, -14, -12, -12, -12, -14][i]),
                     lean=[0, -8, -12, 6, 18, 20, 17, 8][i], fn=([4, 5, 6, 9, 11, 11, 10, 6][i], -2),
                     ff=(-7, -2), hn=hd, hf=add(hd, (-3, 1)), wa=ang, both=True,
                     wind=[.15, .0, -.1, .7, 1, .8, .5, .3][i])
    return p


def mailtex(x, y):
    return np.where((x + (y // 1) * 1) % 2 == 0, 0.35, -0.65) * np.where(y % 2 == 0, 1, 0.4)


def weave(x, y):
    return np.where(((x * 3 + y * 5) % 7) == 0, -0.7, 0.0)


# ---- weapons and held gear. `h` is the hand, `a` the angle in degrees.
def along(h, a, d, side=0):
    return add(h, rot(d, side, a))


def w_chain(c, h, a, p, t):
    pts, x, y = [], *h
    ang = a
    n = 13
    for k in range(n):
        pts.append((x, y))
        d = rot(3, 0, ang)
        x, y = x + d[0], min(y + d[1], GY - 1)
        ang = lerp(ang, 90, 0.16)
    for k, q in enumerate(pts[1:]):
        if k % 2 == 0:
            c.part(c.ell(q, 2.0, 1.5), R['iron'], bias=0.8)
        else:
            c.part(c.ell(q, 1.2, 1.2), R['iron'], bias=1.6)
    c.part(c.ell(pts[-1], 3, 3), R['rust'])


def w_lantern(c, h, a, p, t):
    x, y = round(h[0]), round(h[1]) + 3
    c.line((x - 2, y), (x + 2, y), R['iron'][3])
    c.part(c.rect(x - 3, y + 1, 7, 9), R['iron'], bias=0.5)
    c.flat(c.rect(x - 2, y + 3, 5, 5), R['fire'][3])
    c.flat(c.rect(x - 1, y + 4, 3, 4), R['fire'][4])
    c.px(x, y + 5, R['fire'][5]); c.px(x, y + 6, R['fire'][5])


def w_hammer(c, h, a, p, t):
    c.part(c.cap(along(h, a, -7), along(h, a, 20), 1.3), R['wood'])
    f = lambda d, s: along(h, a, d, s)
    c.part(c.poly([f(17, -7), f(27, -7), f(27, 7), f(17, 7)], 2.5), R['iron'], bias=0.4)
    c.part(c.poly([f(18.5, -9), f(25.5, -9), f(25.5, -6), f(18.5, -6)], 2), R['fire'], outline=None)
    c.part(c.poly([f(18.5, 6), f(25.5, 6), f(25.5, 9), f(18.5, 9)], 2), R['fire'], outline=None)
    c.line(f(19, -4), f(25, 0), R['fire'][2]); c.line(f(25, 0), f(20, 4), R['fire'][3])


def w_spear(c, h, a, p, t):
    c.part(c.cap(along(h, a, -18), along(h, a, 23), 1.2), R['blue'], bias=0.3)
    f = lambda d, s: along(h, a, d, s)
    c.part(c.poly([f(21, -3.5), f(26, -5), f(39, 0), f(26, 5), f(21, 3.5)], 2.2), ST, gloss=True)
    c.part(c.poly([f(20, -6), f(22.5, -6), f(24, 0), f(22.5, 6), f(20, 6)], 1.5), G)
    c.line(f(25, 0), f(35, 0), CY[3])
    c.px(*f(36, 0), CY[4])


def w_sword(c, h, a, p, t):
    f = lambda d, s: along(h, a, d, s)
    c.part(c.cap(f(-7, 0), f(3, 0), 1.3), R['red'])
    c.part(c.ell(f(-8, 0), 2.2, 2.2), G, gloss=True)
    c.part(c.poly([f(5, -3.2), f(35, -2.8), f(41, 0), f(35, 2.8), f(5, 3.2)], 2.6), D, bias=0.9)
    c.line(f(7, 0), f(35, 0), R['fire'][3])
    c.line(f(7, 1), f(30, 1), R['fire'][2])
    c.part(c.poly([f(3, -8), f(6, -6), f(6.5, 0), f(6, 6), f(3, 8), f(2.4, 0)], 1.6), G, gloss=True)
    c.px(*f(4.5, 0), CY[4])


def shield(c, h, p):
    x, y = h[0] + 1.5, h[1]
    c.part(c.ell((x, y), 7.6, 9.4), G, gloss=True)
    c.part(c.ell((x, y), 5.6, 7.3), ST, outline=G[1], gloss=True)
    for k in range(8):
        d = rot(1, 0, k * 45)
        c.line((x + d[0] * 2.5, y + d[1] * 3), (x + d[0] * 4.6, y + d[1] * 6), G[3])
    c.part(c.ell((x, y), 2.3, 2.6), R['fire'], outline=G[1], bias=1)


# ---- outfits
OUT = {
    'rags':    dict(head='wild', torso='burlap', sleeve=None, legs='skin', boots=None, weapon=w_chain, arm='skin'),
    'jerkin':  dict(head='neat', torso='leather', sleeve='linen', legs='dkleather', boots='leather', weapon=w_lantern, arm='skin'),
    'studded': dict(head='neat', torso='dkleather', sleeve='linen', legs='leather', boots='iron', weapon=w_chain, arm='leather'),
    'mail':    dict(head='coif', torso='mail', sleeve='mail', legs='dkleather', boots='iron', weapon=w_hammer, arm='mail'),
    'runed':   dict(head='coif', torso='mail', sleeve='mail', legs='mail', boots='steel', weapon=None, arm='mail'),
    'plate':   dict(head='sallet', torso='steel', sleeve='mail', legs='steel', boots='steel', weapon=w_spear, arm='steel'),
    'aegis':   dict(head='greathelm', torso='steel', sleeve='mail', legs='steel', boots='steel', weapon=None, arm='steel'),
    'dawn':    dict(head='dawn', torso='dawn', sleeve='mail', legs='dawn', boots='dawn', weapon=w_sword, arm='dawn'),
}
OUT['storm'] = dict(head='storm', torso='steel', sleeve='mail', legs='steel', boots='steel', weapon=w_spear, arm='steel')
OUT['guard'] = dict(head='sallet', torso='mail', sleeve='mail', legs='dkleather', boots='leather', weapon=None, arm='mail')
# What an outfit is holding, for sheets named like 'jerkin_lantern' or 'mail_none'
HELD = {'none': None, 'lantern': w_lantern, 'hammer': w_hammer, 'spear': w_spear, 'shield': None, 'sword': w_sword}
CAPE = {'storm': ('blue', 27), 'runed': ('blue', 16), 'aegis': ('red', 23), 'dawn': ('red', 27)}
STYLE = {'storm': 'thrust', 'plate': 'thrust', 'runed': 'thrust', 'jerkin': 'thrust'}


# Long weapons are carried, not dragged: (idle angle, running angle)
REST = {'hammer': (-118, -128), 'spear': (-82, -24), 'sword': (-74, -152)}
OWN = {'mail': 'hammer', 'plate': 'spear', 'storm': 'spear', 'dawn': 'sword'}


def draw(tier, anim, i, n, armed=True, tweak=None):
    if tier == 'prisoner':  # rags without the painted chain; the game simulates that one
        tier, armed = 'rags', False
    tier, _, held = tier.partition('_')
    o = OUT[tier] if armed else dict(OUT[tier], weapon=None)
    if held:
        o = dict(o, weapon=HELD[held])
    p = pose(anim, i, n, 'swing' if held in ('none', 'hammer', 'sword') else 'thrust' if held else STYLE.get(tier, 'swing'))
    kind = held or OWN.get(tier)
    heavy = kind in REST and o['weapon'] is not None
    if heavy and anim in ('idle', 'run', 'jump'):
        sw = math.sin(p['ph'] * math.tau)
        p['wa'] = REST[kind][0 if anim == 'idle' else 1] + sw * (1.5 if anim == 'idle' else 4)
        if kind in ('hammer', 'sword'):
            p['hn'] = (5 + sw * (0 if anim == 'idle' else 1), 3.5)
        if kind in ('spear', 'sword') and anim == 'idle':
            p['hn'] = (11, 4 + sw * .4)
            p['hf'] = (6.5, 7 + sw * .4) if kind == 'sword' else p['hf']
    if heavy and anim == 'kneel' and kind == 'spear':
        p['wa'], p['hn'] = -88, (10, 1)
    if heavy and anim == 'attack':
        p['wa'] = min(p['wa'], 17)  # long weapons stop at the floor
    if tweak:
        p = tweak(p)
    c = Canvas(FW, FH)
    lv = {'guard': 3, 'storm': 5}.get(tier) or TIERS.index(tier)
    hip = (GX + p['hip'][0], GY + p['hip'][1])
    sh = add(hip, rot(0, -11.5, p['lean']))
    shn, shf = add(sh, (-2.2, 0.8)), add(sh, (2.6, 0.2))
    hipn, hipf = add(hip, (-1.4, 0)), add(hip, (1.6, 0))
    fn, ff = (GX + p['fn'][0], GY + p['fn'][1]), (GX + p['ff'][0], GY + p['ff'][1])
    kn, fn = ik(hipn, fn, 7.2, 7.2, -1)
    kf, ff = ik(hipf, ff, 7.2, 7.2, -1)
    en, hn = ik(shn, add(shn, p['hn']), 6, 6.2, 1)
    ef, hf = ik(shf, add(shf, p['hf']), 6, 6.2, 1)

    def cape():
        if tier not in CAPE:
            return
        rp, ln = CAPE[tier]
        w = p['wind']
        L_, R_ = [], []
        for k in range(7):
            u = k / 6
            a = 90 + w * 62 * min(1, u * 1.6) + 9 * math.sin((p['ph'] - u * 0.8) * math.tau) * u * (0.5 + abs(w))
            x = sh[0] - 1.5 + math.cos(math.radians(a)) * ln * u
            y = sh[1] + 0.5 + math.sin(math.radians(a)) * ln * u
            y = min(y, GY - 1.5)
            nx, ny = math.sin(math.radians(a)), -math.cos(math.radians(a))
            hw = lerp(4.5, 7.5 if tier != 'dawn' else 9.5, u)
            L_.append((x - nx * hw, y - ny * hw)); R_.append((x + nx * hw * 0.7, y + ny * hw * 0.7))
        s = c.poly(L_ + R_[::-1], 5)
        ph = p['ph'] * 6
        c.part(s, R[rp], tex=lambda X, Y: np.sin((X * 1.0 + Y * 0.22 * (1 + w)) * 1.15 + ph) * 0.75 + 0.1)
        if tier != 'runed':
            c.line(L_[-1], R_[-1], G[3])

    def leg(hp, k, f, ang, far):
        b = -1.1 if far else 0
        lr = R[o['legs']]
        c.part(c.cap(hp, k, 3.1, 2.7) | c.cap(k, f, 2.6, 2.0), lr, bias=b, gloss=not far,
               tex=mailtex if o['legs'] == 'mail' else None)
        toe = add(f, rot(4.0, 0.4, ang))
        heel = add(f, rot(-0.8, 0.3, ang))
        if o['boots']:
            big = 0.7 if tier in ('studded', 'mail') else 0
            top = mix(k, f, 0.25)
            c.part(c.cap(top, f, 2.8 + big, 2.3 + big) | c.cap(heel, toe, 2.2 + big * .5, 1.8 + big * .5),
                   R[o['boots']], bias=b, gloss=not far)
            if lv >= 5:
                c.part(c.ell(add(k, (0.6, 0)), 2.5, 2.4), G if tier == 'dawn' else ST, bias=b + .3, gloss=not far)
        else:
            c.part(c.cap(heel, toe, 1.8, 1.4), lr, bias=b)
            c.part(c.cap(mix(k, f, .55), mix(k, f, .95), 2.3), R['burlap'], bias=b)

    def arm(s, e, h, far):
        b = -1.1 if far else 0.1
        rp = o['arm'] if o['sleeve'] is None else o['sleeve']
        c.part(c.cap(s, e, 2.7, 2.3) | c.cap(e, h, 2.2, 1.9), R[rp], bias=b,
               tex=mailtex if rp == 'mail' else None)
        if lv >= 1 and o['arm'] != rp:
            c.part(c.cap(mix(e, h, .2), mix(e, h, .85), 2.5, 2.2), R[o['arm']], bias=b, gloss=not far)
        glove = {'rags': 'skin', 'jerkin': 'skin', 'studded': 'leather', 'mail': 'leather'}.get(tier, 'steel')
        if tier == 'dawn':
            glove = 'gold'
        c.part(c.ell(h, 2.2, 2.2), R[glove], bias=b + .2)
        if tier == 'rags' and not far:
            c.part(c.cap(mix(e, h, .62), mix(e, h, .82), 2.6), R['iron'], bias=.8)
        if tier in ('runed', 'plate', 'aegis') and not far:
            c.part(c.cap(mix(e, h, .25), mix(e, h, .8), 2.6, 2.3), R['violet'], bias=-.5)
            c.part(c.ell(mix(e, h, .1), 1.6, 1.6), G)
            c.px(*mix(e, h, .35), CY[3]); c.px(*mix(e, h, .6), CY[3])
            c.part(c.ell(h, 2.0, 2.0), CY if tier == 'runed' else R['violet'], bias=.6)
        if lv >= 5:
            q = add(s, (-0.4, -0.3))
            if tier == 'dawn':
                c.part(c.ell(add(q, (-.6, .4)), 5.0, 3.9), D, bias=b + .5, gloss=not far)
                if not far:
                    c.part(c.poly([add(q, (-6, -1)), add(q, (-7.5, -6)), add(q, (-3, -3.6)), add(q, (3.4, -3)), add(q, (4.4, .4)), add(q, (0, -.8))], 1.8), G, gloss=True, bias=.4)
            else:
                c.part(c.ell(q, 4.1, 3.4), ST, bias=b, gloss=not far)
                if not far:
                    c.part(c.ell(add(q, (0, -.8)), 2.6, 1.7), ST, outline=ST[1], bias=.6, gloss=True)
        elif lv == 2 and not far:
            c.part(c.ell(add(s, (-.4, -.3)), 3.4, 2.7), R['leather'], bias=.4)

    def torso():
        rp = R[o['torso']]
        waist = add(hip, (0, -1.5))
        ch = add(sh, (0.3, 2.2))
        body = c.cap(ch, waist, 5.6, 4.6)
        d = lambda x, y: add(hip, rot(x, y, p['lean'] * .5))
        sway = -p['wind'] * 3
        hem = 4 if tier == 'rags' else 5
        if tier == 'rags':
            pts = [d(-5, -3), d(5, -3), d(5.6 + sway * .3, 4), d(4 + sway, 2.6), d(2.4 + sway, 6), d(0 + sway, 3),
                   d(-2 + sway, 6.5), d(-3.8 + sway, 3.2), d(-6.4 + sway, 5.5)]
        else:
            pts = [d(-4.8, -3), d(4.8, -3), d(6 + sway * .4, hem), d(-6.2 + sway, hem)]
        skirt = c.poly(pts, 3)
        tx = {'burlap': weave, 'mail': mailtex}.get(o['torso'])
        c.part(body | skirt, rp, tex=tx, gloss=True)
        if tier == 'rags':
            for q in [(1, 5), (2, 6), (3, 5)]:
                c.px(*add(sh, q), S[3])
            c.px(*add(sh, (2, 5)), S[4])
            c.line(d(-5, -2), d(5, -1.6), R['straw'][2])
            c.line(d(3, -1), d(4, 3), R['straw'][3])
            c.part(c.poly([add(sh, (-4, 5)), add(sh, (-1, 5)), add(sh, (-1, 8.4)), add(sh, (-4, 8.4))], 1), R['dkleather'], outline=None, bias=1.2)
        if tier == 'jerkin':
            c.line(add(sh, (2.5, 0)), d(2.5, -4), R['linen'][3]); c.line(add(sh, (3.5, 0)), d(3.4, -4), R['linen'][2])
        if tier == 'studded':
            for y in (2, 5, 8):
                for x in (-3, 0, 3):
                    c.px(*add(sh, rot(x + .5, y, p['lean'])), ST[4])
        if tier in ('mail', 'runed', 'guard'):
            rb = dict(mail='red', runed='blue', guard='moss')[tier]
            tab = c.poly([add(sh, (-1.5, 2)), add(sh, (5, 2)), d(4.2, -2), d(5.4 + sway * .5, 7.5), d(-1.5 + sway, 7.5), d(-1.5, -2)], 3)
            c.part(tab, R[rb], bias=.2)
            q = add(sh, (2, 6))
            for a, b in [(0, -1), (0, 0), (0, 1), (-1, 0), (1, 0)]:
                c.px(q[0] + a, q[1] + b, G[3])
        if lv >= 5:
            # breastplate ridge, gorget and tassets
            gd = tier == 'dawn'
            c.line(add(sh, (3.0, 2)), d(3.0, -4), G[4] if gd else ST[5])
            c.line(add(sh, (-4, 8)), add(sh, (5, 8)), G[2] if gd else ST[1])
            c.part(c.poly([d(-5, -1), d(0, -1), d(-.6, 5.5), d(-6 + sway * .5, 4.5)], 2.5), rp, gloss=True)
            c.part(c.poly([d(.4, -1), d(5, -1), d(6, 4.5), d(1, 5.5)], 2.5), rp, gloss=True)
            c.part(c.cap(add(sh, (-2, -1)), add(sh, (3.6, -1)), 2), G if gd or tier == 'aegis' else ST)
            if gd:
                q = add(sh, (2.6, 4.6))
                c.part(c.ell(q, 2.4, 2.4), G, gloss=True)
                c.px(*q, CY[4]); c.px(q[0] - 1, q[1], CY[3]); c.px(q[0], q[1] - 1, CY[3]); c.px(q[0] + 1, q[1], CY[2]); c.px(q[0], q[1] + 1, CY[2])
                c.line(d(-5.6, 4.4), d(5.6, 4.4), G[3])
        if lv >= 1:
            c.part(c.cap(d(-4.4, -2), d(4.6, -2), 1.2), R['dkleather'] if tier not in ('dawn', 'aegis', 'studded') else (G if tier != 'studded' else R['leather']))
            c.px(*d(2, -2.4), G[4]); c.px(*d(3, -2.4), G[3])

    def head():
        art = HEADS[o['head']]
        at = add(add(sh, rot(0.8, -7.4, p['lean'] * .55)), p['hd'])
        w, h = max(map(len, art)), len(art)
        if tier == 'aegis':
            s = math.sin(p['ph'] * math.tau)
            base = add(at, (-1, -6))
            q = [base, add(base, (-3, -4)), add(base, (-8 - 3 * p['wind'], -3 + s)), add(base, (-11 - 3 * p['wind'], 3 + s * 1.5))]
            c.part(c.cap(q[0], q[1], 1.8, 2.8) | c.cap(q[1], q[2], 2.8, 2.6) | c.cap(q[2], q[3], 2.6, 1.0), R['red'], bias=.4)
        top = 1 if o['head'] == 'dawn' else 0
        c.stamp(art, KEY, at[0] - w / 2 + (0.5 if o['head'] == 'dawn' else 0), at[1] - h / 2 - top)

    def weapon():
        if o['weapon']:
            o['weapon'](c, hn, p['wa'], p, p['ph'])

    cape()
    arm(shf, ef, hf, True)
    leg(hipf, kf, ff, p['tf'], True)
    leg(hipn, kn, fn, p['tn'], False)
    torso()
    c.part(c.cap(add(sh, (.4, -.5)), add(sh, (.8, -3)), 2.2), S, bias=-.6)
    head()
    weapon()
    arm(shn, en, hn, False)
    if held == 'shield' or (tier == 'aegis' and not held):
        shield(c, hn, p)
    c.hand = (round(hn[0] - GX, 1), round(hn[1] - GY, 1))
    c.near, c.far, c.p = hn, hf, p  # for soldiers.py to put things in
    return c


def frames(tier):
    """Row-major list, 8 columns. Short animations leave empty cells."""
    out = []
    for name, n in ANIMS:
        out += [draw(tier, name, i, n) for i in range(n)]
        out += [Canvas(FW, FH) for _ in range(8 - n)]
    return out


if __name__ == '__main__':
    import sys
    pick = [('idle', 0), ('run', 1), ('run', 5), ('jump', 3), ('pull', 3), ('attack', 2), ('attack', 4)]
    im = Image.new('RGBA', (FW * 8, FH * len(pick)), (52, 50, 70, 255))
    for r, t in enumerate(TIERS):
        for cc, (a, i) in enumerate(pick):
            im.alpha_composite(draw(t, a, i, dict(ANIMS)[a]).image(), (r * FW, cc * FH))
    im.resize((im.width * 2, im.height * 2), 0).save(sys.argv[1])
    z = Image.new('RGBA', (56 * 8, 72), (52, 50, 70, 255))
    for k in range(8):
        z.paste(im.crop((k * FW + 14, 4, k * FW + 70, 76)), (k * 56, 0))
    z.resize((z.width * 4, z.height * 4), 0).save(sys.argv[1].replace('.png', '_a.png'))
