/**
 * Scene geometry: where every image sits in world units.
 *
 * World units are the pixels of the first house-A art (2000 × 1125), kept so
 * every measurement taken on it still holds. All other numbers below were
 * found by template matching the supplied images against each other
 * (scores .97–.99), so the pieces line up without visible seams.
 */
import type { CharacterDef, HouseId, HouseScene, ImageRef, Placed, Rect } from "../types";

const IMG = "/img/";

/** The camera frame is 16:9. */
export const ASPECT = 1125 / 2000;

const ART_PX: Record<HouseId, [number, number]> = { a: [2000, 1560], b: [2000, 1440], c: [2000, 1544] };
const CONN_PX: [number, number] = [2000, 1116];

interface ConnFit {
  id: string;
  href: string;
  from: HouseId;
  /** connector px → house px scale, and the connector's origin in the left house's px */
  k: number;
  o: [number, number];
  to: HouseId;
  /** the same, measured against the right house */
  kTo: number;
  oTo: [number, number];
}

// The three street scenes that join the houses. Each one shows the edges of the
// two houses it sits between, which fixes the next house's scale and position.
const CONN_FIT: ConnFit[] = [
  { id: "ab", href: IMG + "conn-ab.webp", from: "a", k: 1.25, o: [1028.0, 99.5], to: "b", kTo: 1.28, oTo: [-1745.2, 4.0] },
  { id: "bc", href: IMG + "conn-bc.webp", from: "b", k: 1.285, o: [1174.0, 0.2], to: "c", kTo: 1.285, oTo: [-1726.8, 52.8] },
  { id: "ca", href: IMG + "conn-ca.webp", from: "c", k: 1.28, o: [1236.0, 56.4], to: "a", kTo: 1.26, oTo: [-1694.0, 92.0] },
];

const sized = (r: { x: number; y: number; s: number }, px: [number, number]): Placed => ({ ...r, w: px[0] * r.s, h: px[1] * r.s });

function placeStreet() {
  // House A's taller canvas is the first art at .975 scale, offset (23, 376).
  const arts: Partial<Record<HouseId, Placed>> = { a: sized({ x: 263 - 23 / 0.975, y: -376 / 0.975, s: 1 / 0.975 }, ART_PX.a) };
  const conns: (Placed & { id: string; href: string })[] = [];
  let nextA: Placed | null = null;
  for (const f of CONN_FIT) {
    const left = arts[f.from]!;
    const cs = f.k * left.s;
    const c = sized({ x: left.x + f.o[0] * left.s, y: left.y + f.o[1] * left.s, s: cs }, CONN_PX);
    conns.push({ ...c, id: f.id, href: f.href });
    const placed = sized({ x: c.x - (f.oTo[0] / f.kTo) * cs, y: c.y - (f.oTo[1] / f.kTo) * cs, s: cs / f.kTo }, ART_PX[f.to]);
    if (f.to === "a") nextA = placed;
    else arts[f.to] = placed;
  }
  return { arts: arts as Record<HouseId, Placed>, conns, nextA: nextA! };
}

const street = placeStreet();
export const ARTS = street.arts;
export const CONNS = street.conns;
/** Loop length: the C→A scene lands on the next copy of house A. */
export const PERIOD = street.nextA.x - ARTS.a.x;
/**
 * The band of y that every house and street scene covers. Above and below it
 * only the stretched edge strips would show, so the camera never looks there.
 */
const SAFE_MARGIN = 4;
const pieces = [...Object.values(ARTS), ...CONNS];
export const SAFE_TOP = Math.max(...pieces.map((r) => r.y)) + SAFE_MARGIN;
export const SAFE_BOTTOM = Math.min(...pieces.map((r) => r.y + r.h)) - SAFE_MARGIN;
export const SAFE_H = SAFE_BOTTOM - SAFE_TOP;
/** Frame ①: the whole safe band, centred on whichever house the scroll rests at. */
export const FRAME1 = { y: (SAFE_TOP + SAFE_BOTTOM) / 2, w: SAFE_H / ASPECT };

const inArt = (r: Placed, px: number, py: number, pw: number, ph: number): Rect => ({
  x: r.x + px * r.s,
  y: r.y + py * r.s,
  w: pw * r.s,
  h: ph * r.s,
});
/** Map a rectangle in a close-up image that sits on `art` at `scale` from (ox, oy). */
const closeUp = (art: Placed, ox: number, oy: number, scale: number) => (x: number, y: number, w: number, h: number) =>
  inArt(art, ox + x * scale, oy + y * scale, w * scale, h * scale);

// ---------- house A: flat illustration ----------
// Its close-up sits on the first art at .227 from (784, 651).
const K5 = 0.227;
const a5 = (x: number, y: number, w: number, h: number): Rect => ({ x: 263 + 784 + x * K5, y: 651 + y * K5, w: w * K5, h: h * K5 });

// ---------- house B: 3D, close-ups at .37 (door shut) and .268 (door open) ----------
const b26 = closeUp(ARTS.b, 682, 897, 0.37);
const b29 = closeUp(ARTS.b, 860.3, 897, 0.268);
const DOOR_B = b29(558, 323, 444, 749);
/** Character close-up framing: doorway x 484–930, threshold at y 670. */
const b11 = (x: number, y: number, w: number, h: number): Rect => {
  const k = DOOR_B.w / 446;
  return { x: DOOR_B.x + (x - 484) * k, y: DOOR_B.y + DOOR_B.h + (y - 670) * k, w: w * k, h: h * k };
};

// ---------- house C: 3D, close-ups at .346 (door shut) and .25 (door open) ----------
// The leaf is the rectangle under a fixed fanlight, so the doorway is a rectangle.
const c30 = closeUp(ARTS.c, 608, 962, 0.346);
const c33 = closeUp(ARTS.c, 837.5, 1018, 0.25);
const DOOR_C = c33(285, 336, 406, 643);
/** The arched opening the character close-up was framed on. */
const ARCH_C = inArt(ARTS.c, 894, 1045, 126, 218);
/** Characters at 84% of their close-up size, feet placed by share of the doorway width. */
const cSize = (w: number, h: number) => {
  const k = (ARCH_C.w / 413) * 0.84;
  return { w: w * k, h: h * k };
};
const footAt = (d: Rect, frac: number, sz: { w: number; h: number }, pivot: number): Rect => ({
  x: d.x + d.w * frac - sz.w * pivot,
  y: d.y + d.h - 2 - sz.h,
  w: sz.w,
  h: sz.h,
});

const char = (file: string, r: Rect, pivot: number): CharacterDef => ({ href: IMG + file, r, pivot });
const img = (file: string, r: Rect): ImageRef => ({ href: IMG + file, r });

export const HOUSES: HouseScene[] = [
  {
    id: "a",
    href: IMG + "house-a.webp",
    art: ARTS.a,
    cx: ARTS.a.x + ARTS.a.w / 2,
    door: a5(728, 185, 534, 710),
    doorShape: "rect",
    hit: inArt(ARTS.a, 650, 500, 720, 780),
    interior: "#9e8068",
    leaf: img("door-leaf-a.webp", a5(191, 185, 537, 710)),
    patch: img("a-open-patch.webp", a5(0, 0, 2000, 988)),
    chars: [
      char("a-yellow.webp", a5(605.8, 495.6, 406.1, 405.5), 0.45),
      char("a-pink.webp", a5(998.6, 330.3, 347.5, 570.6), 0.58),
    ],
  },
  {
    id: "b",
    href: IMG + "house-b.webp",
    art: ARTS.b,
    cx: ARTS.b.x + ARTS.b.w / 2,
    door: DOOR_B,
    doorShape: "rect",
    hit: inArt(ARTS.b, 70, 380, 1560, 870),
    interior: "#e2b07d",
    closedPatch: img("b-closed-patch.webp", b26(0, 0, 2000, 1116)),
    patch: img("b-open-patch.webp", b29(0, 0, 1536, 1536)),
    leafClosed: img("b-leaf-closed.webp", b26(866, 233, 344, 549)),
    leafOpen: img("b-leaf-open.webp", b29(280, 300, 275, 840)),
    room: img("b-room.webp", DOOR_B),
    // girl left, boy right, baby in front
    chars: [
      char("b-girl.webp", b11(408, 157, 303.2, 495), 0.5),
      char("b-boy.webp", b11(690, 132, 288.4, 525), 0.45),
      char("b-baby.webp", b11(593, 308, 215.5, 354), 0.5),
    ],
  },
  {
    id: "c",
    href: IMG + "house-c.webp",
    art: ARTS.c,
    cx: ARTS.c.x + ARTS.c.w / 2,
    door: DOOR_C,
    doorShape: "rect",
    hit: inArt(ARTS.c, 420, 430, 1480, 900),
    interior: "#f6ad62",
    closedPatch: img("c-closed-patch.webp", c30(0, 0, 2000, 1116)),
    patch: img("c-open-patch.webp", c33(0, 0, 976, 1039)),
    leafClosed: img("c-leaf-closed.webp", c30(866, 404, 300, 466)),
    leafOpen: img("c-leaf-open.webp", c33(87, 336, 198, 690)),
    room: img("c-room.webp", DOOR_C),
    chars: [
      char("c-girl.webp", footAt(DOOR_C, 0.24, cSize(307.3, 500.5), 0.5), 0.5),
      char("c-boy.webp", footAt(DOOR_C, 0.8, cSize(303.8, 499.8), 0.49), 0.49),
    ],
  },
];

/** Images needed before the street can be shown. */
export const STREET_IMAGES = [...HOUSES.map((h) => h.href), ...CONNS.map((c) => c.href)];

/** Images only needed once a door opens. */
export const VISIT_IMAGES = HOUSES.flatMap((h) =>
  [h.patch, h.closedPatch, h.leaf, h.leafClosed, h.leafOpen, h.room, ...h.chars].filter((x): x is ImageRef => !!x).map((x) => x.href),
);
