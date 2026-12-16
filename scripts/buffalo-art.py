"""Buffalo in the MS-Paint airbrush style: final art for the site.

Drawn on a 120x120 pixel canvas without anti-aliasing. The head is centred
at (60, 74); hats use the space above it. Ears are attached to the head (their
base sits inside the head shape) and are uneven: the left one perks up high,
the right one hangs low.

Usage: python3 scripts/buffalo-art.py web/src/components
Writes buffaloArt.js: layers as [[colour, pathData], ...] for Buffalo.jsx.
Needs Pillow.
"""
import json, math, random, sys
from PIL import Image, ImageDraw

OUT = sys.argv[1]
W = H = 120
CX, CY = 60, 74

INK = (12, 12, 14, 255)
EAR = (10, 10, 12, 255)
FUR = (30, 30, 37, 255)
SHINE = (58, 58, 70, 255)  # forehead sheen
MUZZLE = (80, 80, 94, 255)
WHITE = (255, 255, 255, 255)
BROWN = (120, 66, 24, 255)
PINK = (255, 128, 160, 255)
CHEEK = (255, 120, 150, 255)
RED = (128, 0, 32, 255)
TEAR = (110, 190, 255, 255)
GREY = (150, 150, 168, 255)
YELLOW = (255, 214, 0, 255)


def new():
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


def wobble(cx, cy, rx, ry, rnd, amp=1.5, n=32):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        k = 1 + rnd.uniform(-amp, amp) / max(rx, ry)
        pts.append((cx + math.cos(t) * rx * k, cy + math.sin(t) * ry * k))
    return pts


def jitter(pts, rnd, amp=0.8):
    return [(x + rnd.uniform(-amp, amp), y + rnd.uniform(-amp, amp)) for x, y in pts]


def stroke(d, pts, rnd, width, fill, amp=0.5, closed=False):
    pts = jitter(pts, rnd, amp)
    if closed:
        pts = pts + pts[:1]
    d.line(pts, fill=fill, width=width, joint="curve")


def arc(cx, cy, rx, ry, a0, a1, n=8):
    return [(cx + math.cos(a0 + (a1 - a0) * i / n) * rx, cy + math.sin(a0 + (a1 - a0) * i / n) * ry) for i in range(n + 1)]


def spray(d, cx, cy, r, n, fill, rnd):
    for _ in range(n):
        rr = r * math.sqrt(rnd.random())
        t = rnd.random() * 2 * math.pi
        d.point([(cx + rr * math.cos(t), cy + rr * math.sin(t))], fill=fill)


def ear_shapes(mood):
    lift = {"happy": -3, "cheer": -4, "sad": 7, "sleep": 6}.get(mood, 0)
    # Left ear: set high, points up and flops outward at the tip.
    left = [(52, 50), (44, 36), (35, 29 + lift), (25, 31 + lift), (15, 41 + lift), (17, 47 + lift), (27, 44), (33, 60)]
    # Right ear: set lower, hangs down beside the face.
    right = [(72, 52), (86, 48), (97, 54 + lift // 2), (102, 68 + lift), (99, 81 + lift), (92, 83 + lift), (87, 72), (85, 62)]
    return left, right


def head(mood):
    """Ears, head, muzzle, nose and cheeks; the same shape for every mood."""
    img = new()
    d = ImageDraw.Draw(img)
    rnd = random.Random(11)
    left, right = ear_shapes(mood)
    for ear in (left, right):
        d.polygon(ear, fill=EAR)
        stroke(d, ear, rnd, 3, INK, 0.4, closed=True)
    # fur painted a little outside the outline, airbrush-style
    d.polygon(wobble(CX + 1.5, CY + 1.5, 32, 29, rnd, 1.0), fill=FUR)
    stroke(d, wobble(CX, CY, 31, 28, rnd, 1.4), rnd, 3, INK, 0.3, closed=True)
    # shine on the forehead
    spray(d, 48, 56, 4, 14, SHINE, rnd)
    # muzzle and nose
    d.polygon(wobble(CX, CY + 13, 15, 11, rnd, 0.8, 20), fill=MUZZLE, outline=INK)
    d.polygon(wobble(CX, CY + 7, 6, 4, rnd, 0.4, 12), fill=INK)
    d.point([(57, CY + 5), (58, CY + 5)], fill=GREY)
    d.line([(CX, CY + 11), (CX, CY + 14)], fill=INK, width=1)
    # airbrushed cheeks
    for s in (-1, 1):
        spray(d, CX + s * 22, CY + 9, 5, 70, CHEEK, rnd)
    return img


def face(img, mood):
    d = ImageDraw.Draw(img)
    rnd = random.Random(23)
    ey = CY - 4
    for s in (-1, 1):
        ex = CX + s * 13
        if mood in ("happy", "cheer"):
            stroke(d, arc(ex, ey + 1, 6, 5, math.pi * 1.05, math.pi * 1.95), rnd, 3, WHITE, 0.3)
        elif mood == "sleep":
            stroke(d, arc(ex, ey - 2, 6, 4, math.pi * 0.1, math.pi * 0.9), rnd, 2, GREY, 0.2)
        else:
            k = 1 if s < 0 else 0
            d.ellipse([ex - 5 - k, ey - 5 - k, ex + 5, ey + 5], fill=WHITE)
            dx, dy = (2, -2) if mood == "think" else (0, 0)
            d.ellipse([ex - 3 + dx, ey - 3 + dy, ex + 3 + dx, ey + 3 + dy], fill=BROWN)
            d.ellipse([ex - 1 + dx, ey - 1 + dy, ex + 1 + dx, ey + 1 + dy], fill=INK)
            d.point([(ex + 1 + dx, ey - 2 + dy)], fill=WHITE)
            if mood == "sad":
                stroke(d, [(ex + s * 7, ey - 8), (ex - s * 3, ey - 11)], rnd, 2, GREY, 0.2)
            if mood == "think" and s < 0:
                stroke(d, [(ex - 6, ey - 12), (ex + 4, ey - 10)], rnd, 2, GREY, 0.2)
    my = CY + 18
    if mood in ("happy", "cheer"):
        d.polygon([(CX - 9, my), (CX + 9, my), (CX + 7, my + 9), (CX, my + 13), (CX - 7, my + 9)], fill=RED, outline=INK)
        # tongue painted slightly off the mouth
        d.polygon([(CX - 3, my + 7), (CX + 7, my + 7), (CX + 5, my + 14), (CX - 1, my + 14)], fill=PINK)
    elif mood == "idle":
        stroke(d, [(CX - 7, my + 1), (CX - 4, my + 3), (CX, my), (CX + 4, my + 3), (CX + 7, my + 1)], rnd, 2, INK, 0.2)
        d.polygon([(CX - 2, my + 3), (CX + 3, my + 3), (CX + 2, my + 7), (CX - 1, my + 7)], fill=PINK)
    elif mood == "sad":
        stroke(d, arc(CX, my + 6, 6, 4, math.pi * 1.1, math.pi * 1.9), rnd, 2, INK, 0.2)
        d.polygon([(CX - 25, ey + 4), (CX - 23, ey + 9), (CX - 25, ey + 11), (CX - 27, ey + 9)], fill=TEAR)
    elif mood == "sleep":
        stroke(d, [(CX - 4, my + 2), (CX + 4, my + 2)], rnd, 2, INK, 0.2)
    else:  # think
        stroke(d, [(CX - 6, my + 3), (CX + 7, my + 1)], rnd, 2, INK, 0.2)
    # extras around the head
    if mood == "sleep":
        for x, y, s in ((96, 30, 7), (108, 18, 5)):
            stroke(d, [(x, y), (x + s, y), (x, y + s), (x + s, y + s)], rnd, 2, GREY, 0.2)
    if mood == "think":
        stroke(d, [(98, 26), (100, 21), (106, 20), (109, 24), (107, 29), (102, 32), (102, 37)], rnd, 3, (210, 60, 42, 255), 0.2)
        d.rectangle([101, 41, 103, 43], fill=(210, 60, 42, 255))
    if mood == "cheer":
        for x, y in ((14, 30), (106, 22), (108, 92), (12, 96)):
            spray(d, x, y, 6, 45, YELLOW, rnd)
            stroke(d, [(x - 4, y), (x + 4, y)], rnd, 2, YELLOW, 0.1)
            stroke(d, [(x, y - 4), (x, y + 4)], rnd, 2, YELLOW, 0.1)
    return img


def hat(name):
    img = new()
    d = ImageDraw.Draw(img)
    rnd = random.Random(31)
    top = CY - 28  # top of the head
    if name == "schoolCap":
        dome = arc(CX, top + 6, 25, 20, math.pi, 2 * math.pi, 14)
        d.polygon(dome, fill=(255, 205, 0, 255))
        stroke(d, dome + [dome[0]], rnd, 2, INK, 0.3)
        spray(d, CX - 8, top - 6, 5, 30, (255, 240, 140, 255), rnd)
        d.polygon([(CX - 32, top + 6), (CX + 32, top + 6), (CX + 30, top + 10), (CX - 30, top + 10)], fill=(220, 160, 0, 255), outline=INK)
    elif name == "hachimaki":
        band = [(CX - 31, top + 10), (CX, top + 2), (CX + 31, top + 10), (CX + 31, top + 17), (CX, top + 9), (CX - 31, top + 17)]
        d.polygon(band, fill=WHITE)
        stroke(d, band, rnd, 2, INK, 0.3, closed=True)
        d.ellipse([CX - 4, top + 2, CX + 4, top + 10], fill=(210, 30, 30, 255))
        for tail in ([(CX + 30, top + 11), (CX + 44, top + 4), (CX + 46, top + 10), (CX + 33, top + 15)],
                     [(CX + 30, top + 14), (CX + 42, top + 22), (CX + 38, top + 26), (CX + 29, top + 17)]):
            d.polygon(tail, fill=WHITE)
            stroke(d, tail, rnd, 2, INK, 0.3, closed=True)
    elif name == "partyHat":
        cone = [(CX - 14, top + 6), (CX + 8, top - 34), (CX + 18, top + 4)]
        d.polygon(cone, fill=(60, 120, 220, 255))
        for k in (0.35, 0.65):
            y = top + 6 - 40 * k
            d.line([(CX - 14 + 22 * k + 1, y), (CX + 18 - 10 * k - 1, y - 2)], fill=(255, 214, 0, 255), width=3)
        stroke(d, cone, rnd, 2, INK, 0.3, closed=True)
        spray(d, CX + 8, top - 36, 4, 50, (230, 40, 60, 255), rnd)
    elif name == "crown":
        crown = [(CX - 20, top + 6), (CX - 23, top - 18), (CX - 10, top - 6), (CX, top - 24), (CX + 10, top - 6), (CX + 23, top - 18), (CX + 20, top + 6)]
        d.polygon(crown, fill=(240, 180, 40, 255))
        stroke(d, crown, rnd, 2, INK, 0.3, closed=True)
        spray(d, CX - 10, top - 4, 4, 25, (255, 240, 150, 255), rnd)
        d.rectangle([CX - 2, top - 6, CX + 2, top - 2], fill=(230, 40, 60, 255))
    # --- gacha-only hats ---
    elif name == "stationCap":
        # Station master's cap: navy crown, red stripe, gold badge, black visor.
        crown = [(CX - 26, top + 6), (CX - 30, top - 10), (CX - 14, top - 17), (CX + 14, top - 17), (CX + 30, top - 10), (CX + 26, top + 6)]
        d.polygon(crown, fill=(29, 42, 74, 255))
        spray(d, CX - 12, top - 11, 5, 30, (60, 78, 120, 255), rnd)
        d.polygon([(CX - 27, top - 1), (CX + 27, top - 1), (CX + 26, top + 4), (CX - 26, top + 4)], fill=(210, 60, 42, 255))
        stroke(d, crown, rnd, 2, INK, 0.3, closed=True)
        d.ellipse([CX - 5, top - 12, CX + 5, top - 2], fill=(232, 169, 59, 255), outline=INK)
        d.point([(CX - 1, top - 9), (CX, top - 9)], fill=(255, 240, 170, 255))
        visor = [(CX - 28, top + 5), (CX + 28, top + 5), (CX + 22, top + 12), (CX - 22, top + 12)]
        d.polygon(visor, fill=(8, 8, 10, 255))
        d.line([(CX - 18, top + 7), (CX + 6, top + 7)], fill=(90, 90, 105, 255), width=1)
    elif name == "strawHat":
        brim = wobble(CX, top + 4, 40, 9, rnd, 0.6, 28)
        d.polygon(brim, fill=(236, 200, 110, 255))
        dome = arc(CX, top + 3, 20, 17, math.pi, 2 * math.pi, 14)
        d.polygon(dome, fill=(246, 214, 128, 255))
        d.polygon([(CX - 20, top - 3), (CX + 20, top - 3), (CX + 20, top + 3), (CX - 20, top + 3)], fill=(210, 50, 40, 255))
        for k in range(-36, 37, 6):
            d.point([(CX + k, top + 6 + abs(k) // 12)], fill=(200, 160, 80, 255))
        spray(d, CX - 8, top - 8, 4, 18, (255, 236, 170, 255), rnd)
        stroke(d, brim, rnd, 2, INK, 0.3, closed=True)
        stroke(d, dome, rnd, 2, INK, 0.3)
    elif name == "sakura":
        fx, fy = CX - 22, top + 12
        for i in range(5):
            t = -math.pi / 2 + i * 2 * math.pi / 5
            px_, py_ = fx + math.cos(t) * 6, fy + math.sin(t) * 6
            petal = wobble(px_, py_, 4.5, 4.5, rnd, 0.4, 10)
            d.polygon(petal, fill=(255, 183, 206, 255), outline=(200, 90, 130, 255))
            d.point([(fx + math.cos(t) * 9, fy + math.sin(t) * 9)], fill=(200, 90, 130, 255))
        d.ellipse([fx - 3, fy - 3, fx + 3, fy + 3], fill=(255, 214, 0, 255), outline=(200, 120, 40, 255))
    elif name == "leaf":
        # The leaf a tanuki puts on its head to transform.
        leaf = [(CX - 2, top + 4), (CX - 14, top - 6), (CX - 12, top - 20), (CX - 2, top - 28), (CX + 8, top - 18), (CX + 8, top - 4)]
        d.polygon(leaf, fill=(70, 160, 70, 255))
        spray(d, CX - 7, top - 16, 4, 20, (130, 205, 110, 255), rnd)
        stroke(d, leaf, rnd, 2, (20, 70, 25, 255), 0.3, closed=True)
        stroke(d, [(CX - 2, top + 6), (CX - 2, top - 24)], rnd, 1, (20, 90, 30, 255), 0.2)
        for y in (top - 6, top - 13, top - 19):
            d.line([(CX - 2, y), (CX - 8, y - 4)], fill=(20, 90, 30, 255), width=1)
            d.line([(CX - 2, y), (CX + 4, y - 4)], fill=(20, 90, 30, 255), width=1)
    return img


def acc(name):
    img = new()
    d = ImageDraw.Draw(img)
    rnd = random.Random(41)
    ey = CY - 4
    if name == "bowtie":
        y = CY + 32
        for s in (-1, 1):
            wing = [(CX, y), (CX + s * 15, y - 8), (CX + s * 15, y + 8)]
            d.polygon(wing, fill=(220, 40, 40, 255))
            stroke(d, wing, rnd, 2, INK, 0.3, closed=True)
        d.rectangle([CX - 3, y - 3, CX + 3, y + 3], fill=(170, 30, 30, 255), outline=INK)
    elif name == "glasses":
        for s in (-1, 1):
            stroke(d, wobble(CX + s * 13, ey, 9, 9, rnd, 0.6, 18), rnd, 2, (200, 160, 100, 255), 0.2, closed=True)
        stroke(d, [(CX - 4, ey - 1), (CX + 4, ey - 1)], rnd, 2, (200, 160, 100, 255), 0.1)
    elif name == "sunglasses":
        for s in (-1, 1):
            lens = [(CX + s * 3, ey - 7), (CX + s * 25, ey - 7), (CX + s * 23, ey + 3), (CX + s * 14, ey + 7), (CX + s * 5, ey + 3)]
            d.polygon(lens, fill=(5, 5, 8, 255), outline=(90, 90, 105, 255))
            d.line([(CX + s * 8, ey - 4), (CX + s * 14, ey - 4)], fill=(130, 130, 145, 255), width=1)
        d.line([(CX - 3, ey - 6), (CX + 3, ey - 6)], fill=(90, 90, 105, 255), width=2)
    # --- gacha-only accessories ---
    elif name == "bell":
        y = CY + 29
        collar = [(CX - 24, y - 2), (CX, y + 3), (CX + 24, y - 2), (CX + 24, y + 3), (CX, y + 8), (CX - 24, y + 3)]
        d.polygon(collar, fill=(210, 50, 40, 255))
        stroke(d, collar, rnd, 2, INK, 0.3, closed=True)
        bell = wobble(CX, y + 11, 6, 6, rnd, 0.3, 16)
        d.polygon(bell, fill=(240, 190, 40, 255))
        spray(d, CX - 3, y + 8, 2, 8, (255, 245, 180, 255), rnd)
        stroke(d, bell, rnd, 2, INK, 0.2, closed=True)
        d.line([(CX - 5, y + 11), (CX + 5, y + 11)], fill=INK, width=1)
        d.ellipse([CX - 1.5, y + 12, CX + 1.5, y + 15], fill=INK)
    elif name == "bandana":
        y = CY + 27
        cloth = [(CX - 26, y), (CX + 26, y), (CX + 4, y + 17), (CX - 4, y + 17)]
        d.polygon(cloth, fill=(42, 140, 130, 255))
        for (x, yy) in [(CX - 14, y + 4), (CX + 2, y + 4), (CX + 14, y + 4), (CX - 5, y + 10), (CX + 7, y + 10), (CX, y + 14)]:
            d.ellipse([x - 1.5, yy - 1.5, x + 1.5, yy + 1.5], fill=WHITE)
        stroke(d, cloth, rnd, 2, INK, 0.3, closed=True)
    return img


def layers(img):
    px = img.load()
    out = {}
    for y in range(H):
        x = 0
        while x < W:
            c = px[x, y]
            if c[3] == 0:
                x += 1
                continue
            x0 = x
            while x < W and px[x, y] == c:
                x += 1
            out.setdefault("#%02x%02x%02x" % c[:3], []).append(f"M{x0} {y}h{x - x0}v1H{x0}z")
    return [[col, "".join(d)] for col, d in out.items()]


def bbox(img):
    b = img.getbbox()
    return [b[0] - 2, b[1] - 2, b[2] - b[0] + 4, b[3] - b[1] + 4]


MOODS = ["idle", "happy", "cheer", "sad", "sleep", "think"]
HATS = ["schoolCap", "hachimaki", "partyHat", "crown", "stationCap", "strawHat", "sakura", "leaf"]
ACCS = ["bowtie", "glasses", "sunglasses", "bell", "bandana"]

art = {m: face(head(m), m) for m in MOODS}
hats = {h: hat(h) for h in HATS}
accs = {a: acc(a) for a in ACCS}

js = [
    "// Generated by scripts/buffalo-art.py: the airbrush-style Buffalo as pixel layers.",
    "// Each layer is [colour, path]; paths are 1px row runs on a 120x120 grid.",
    "/* eslint-disable */",
    f"export const MOODS = {json.dumps({m: layers(i) for m, i in art.items()})};",
    f"export const HATS = {json.dumps({h: layers(i) for h, i in hats.items()})};",
    f"export const ACCESSORIES = {json.dumps({a: layers(i) for a, i in accs.items()})};",
    f"export const BOXES = {json.dumps({**{h: bbox(i) for h, i in hats.items()}, **{a: bbox(i) for a, i in accs.items()}})};",
    "",
]
open(f"{OUT}/buffaloArt.js", "w").write("\n".join(js))

print("wrote", f"{OUT}/buffaloArt.js")
