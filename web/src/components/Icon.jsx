// Pixel icons for the RPG theme. Each icon is a small grid:
// X = main colour (currentColor), o = second colour (--icon-2), . = empty.
// Icons are drawn at a whole-number scale so every pixel stays square.

const GRIDS = {
  learn: ["XX......", "XX......", ".X......", ".XXXXX..", ".....X..", ".....X..", "....XX..", "....XX.."],
  notes: ["XXXX.XXXX", "XooX.XooX", "XooX.XooX", "XooX.XooX", "XooXXXooX", "XXXXXXXXX"],
  book: ["XXXX.XXXX", "XooX.XooX", "XooX.XooX", "XooX.XooX", "XooXXXooX", "XXXXXXXXX"],
  trophy: ["XXXXXXXXX", "X.XXXXX.X", "X.XXXXX.X", ".XXXXXXX.", "...XXX...", "....X....", "...XXX...", "..XXXXX.."],
  bone: ["XX.......XX", "XXX.....XXX", ".XXXXXXXXX.", ".XXXXXXXXX.", "XXX.....XXX", "XX.......XX"],
  user: ["..XXXX..", ".XXXXXX.", ".XXXXXX.", "..XXXX..", "........", ".XXXXXX.", "XXXXXXXX", "XXXXXXXX"],
  flame: [
    "....X....", "...XX....", "...XXX...", "..XXXX.X.", ".XXXXXXX.",
    ".XXXoXXXX", "XXXooo.XX", "XXooooXXX", ".XXoooXX.", "..XXXXX..",
  ],
  heart: [".XX...XX.", "XXXX.XXXX", "XoXXXXXXX", "XXXXXXXXX", ".XXXXXXX.", "..XXXXX..", "...XXX...", "....X...."],
  check: [".......XX", "......XXX", "X....XXX.", "XX..XXX..", "XXXXXX...", ".XXXX....", "..XX....."],
  lock: ["..XXXX..", ".X....X.", ".X....X.", "XXXXXXXX", "XXXooXXX", "XXXooXXX", "XXXXXXXX", "XXXXXXXX"],
  cards: ["XXXXXXXXX.", "XoooooooXX", "XoXXXXXoXX", "XoooooooXX", "XoXXXoooXX", "XoooooooXX", "XXXXXXXXXX", ".XXXXXXXXX"],
  mistakes: ["XXXXXXXXX", "XoooooooX", "XoXoooXoX", "XooXoXooX", "XoooXoooX", "XooXoXooX", "XoXoooXoX", "XXXXXXXXX"],
  star: ["....X....", "...XXX...", "XXXXXXXXX", ".XXXXXXX.", "..XXXXX..", ".XXX.XXX.", "XX.....XX"],
  cursor: ["X...", "XX..", "XXX.", "XXXX", "XXX.", "XX..", "X..."],
  station: [
    "...XXXXXX...", ".XXXXXXXXXX.", "XXXXXXXXXXXX", ".XooXXXXooX.",
    ".XooXXXXooX.", ".XXXXooXXXX.", ".XXXXooXXXX.", "XXXXXXXXXXXX",
  ],
  tuft: ["X...X", "X.X.X", ".XXX."],
  flag: ["XXXXX..", "XooooX.", "XoooooX", "XooooX.", "XXXXX..", "X......", "X......", "X......"],
  crown: ["X...X...X", "XX.XXX.XX", "XXXXXXXXX", "XoXXoXXoX", "XXXXXXXXX", "XXXXXXXXX"],
  pencil: ["......XX", ".....XoX", "....XoX.", "...XoX..", "..XoX...", ".XoX....", "XXX.....", "XX......"],
  plus: ["..XXX..", "..XXX..", "XXXXXXX", "XXXXXXX", "XXXXXXX", "..XXX..", "..XXX.."],
  snow: [
    "....X....", ".X..X..X.", "..X.X.X..", "...XXX...", "XXXXXXXXX",
    "...XXX...", "..X.X.X..", ".X..X..X.", "....X....",
  ],
  bolt: ["...XXXX", "..XXXX.", "..XXX..", ".XXX...", "XXXXXXX", "..XXXX.", "..XXX..", ".XXX...", ".XX....", "XX....."],
  sound: [
    "...X....X..", "..XX..X..X.", "XXXX...X.X.", "XXXX...X..X",
    "XXXX...X..X", "XXXX...X.X.", "..XX..X..X.", "...X....X..",
  ],
  mute: [
    "...X.......", "..XX.......", "XXXX.X...X.", "XXXX..X.X..",
    "XXXX...X...", "XXXX..X.X..", "..XX.X...X.", "...X.......",
  ],
  stamp: [
    "..XXXXX..", ".XX...XX.", "XX..X..XX", "X...X...X", "X.XXXXX.X",
    "X...X...X", "XX..X..XX", ".XX...XX.", "..XXXXX..",
  ],
  capsule: [
    "..XXXXX..", ".XXXXXXX.", "XXXoXXXXX", "XXXXXXXXX", "XXXXXXXXX",
    "ooooooooo", "ooooooooo", ".ooooooo.", "..ooooo..",
  ],
  close: ["XX...XX", "XXX.XXX", ".XXXXX.", "..XXX..", ".XXXXX.", "XXX.XXX", "XX...XX"],
  camera: ["...XXX.....", "XXXXXXXXXXX", "XXXXoooXXXX", "XXXoXXXoXXX", "XXXoXXXoXXX", "XXXXoooXXXX", "XXXXXXXXXXX"],
  image: ["XXXXXXXXXX", "X........X", "X.oo.....X", "X.oo...X.X", "X.....XXXX", "X..X.XXXXX", "X.XXXXXXXX", "XXXXXXXXXX"],
  warning: ["....X....", "...XXX...", "...XoX...", "..XXoXX..", "..XXoXX..", ".XXXXXXX.", ".XXXoXXX.", "XXXXXXXXX"],
  target: [
    "..XXXXX..", ".X.....X.", "X..XXX..X", "X.X...X.X", "X.X.X.X.X",
    "X.X...X.X", "X..XXX..X", ".X.....X.", "..XXXXX..",
  ],
  bag: ["...XXX...", "..X...X..", "XXXXXXXXX", "XoooooooX", "XooXXXooX", "XoooooooX", "XoooooooX", "XXXXXXXXX"],
};

const cache = {};
function build(name) {
  if (cache[name]) return cache[name];
  const rows = GRIDS[name];
  if (!rows) return null;
  const paths = { X: "", o: "" };
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (c in paths) {
        const x0 = x;
        while (x < row.length && row[x] === c) x++;
        paths[c] += `M${x0} ${y}h${x - x0}v1H${x0}z`;
      } else x++;
    }
  });
  const art = { w: Math.max(...rows.map((r) => r.length)), h: rows.length, ...paths };
  cache[name] = art;
  return art;
}

export const ICON_NAMES = Object.keys(GRIDS);

export default function Icon({ name, size = 22, className = "", label }) {
  const art = build(name);
  if (!art) return null;
  const scale = Math.max(1, Math.round(size / Math.max(art.w, art.h)));
  return (
    <svg
      className={`icon pix ${className}`}
      width={art.w * scale}
      height={art.h * scale}
      viewBox={`0 0 ${art.w} ${art.h}`}
      shapeRendering="crispEdges"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": "true" })}
    >
      <path fill="currentColor" d={art.X} />
      {art.o && <path fill="var(--icon-2, #fffaf0)" d={art.o} />}
    </svg>
  );
}

const TRAIN = [
  ".XXXXXXXXXXXXXX.",
  "XmmmmmmmmmmmmmmX",
  "XmwwwmmmmmmwwwmX",
  "XmwwwmmmmmmwwwmX",
  "XmmmmmmmmmmmmmmX",
  "XrrrrrrrrrrrrrrX",
  "XmmmmmmmmmmmmmmX",
  ".XXXXXXXXXXXXXX.",
  "..XX........XX..",
];
const TRAIN_FILLS = { X: "#1d2a4a", m: "#e8a93b", w: "#fffaf0", r: "#d23c2a" };
const TRAIN_PATHS = {};
TRAIN.forEach((row, y) =>
  [...row].forEach((c, x) => {
    if (TRAIN_FILLS[c]) TRAIN_PATHS[c] = (TRAIN_PATHS[c] ?? "") + `M${x} ${y}h1v1H${x}z`;
  }),
);

/** The little yellow train that waits at the learner's station. */
export function Train({ size = 34 }) {
  const scale = Math.max(1, Math.round(size / 16));
  return (
    <svg className="train" width={16 * scale} height={9 * scale} viewBox="0 0 16 9" shapeRendering="crispEdges" aria-hidden="true">
      {Object.entries(TRAIN_PATHS).map(([c, p]) => <path key={c} fill={TRAIN_FILLS[c]} d={p} />)}
    </svg>
  );
}

/** A square pixel medal with an icon on it, for badges and shop items. */
export function Medal({ icon, tier = 1, size = 44, locked = false }) {
  return (
    <span className={`medal tier-${tier} ${locked ? "locked" : ""}`} style={{ width: size, height: size }}>
      <Icon name={locked ? "lock" : icon} size={Math.round(size * 0.5)} />
    </span>
  );
}

/** A bone icon followed by an amount, e.g. "+5" or "175". */
export function Bones({ children, size = 11 }) {
  return (
    <span className="bones-inline">
      <Icon name="bone" size={size} />
      {children}
    </span>
  );
}
