/**
 * Builds the SVG street: one period of the loop in <defs>, drawn three times
 * around the camera. Layers are tiled one at a time so an image overflowing its
 * period is never painted over by the next copy's sky.
 */
import { el, rectAttrs, doorPath } from "../lib/svg";
import type { HouseScene, Placed, Rect } from "../types";
import { CONNS, HOUSES, PERIOD } from "./layout";
import { applyDoor, type DoorParts } from "./door";

const SAND = "#fce5bd";
const SKY_STOPS: [number, string][] = [
  [-1500, "#5fd2f8"], [-386, "#6ed9f9"], [-200, "#7dddfa"], [0, "#8ee3f8"],
  [168, "#9fe9f8"], [240, "#abf4f7"], [470, "#b7fcf7"], [760, "#c3fdf6"],
];
/** How far mirrored strips extend a scene above and below itself. */
const MIRROR_EXT = 320;
const EDGE_STRETCH = 40;

export interface Scene {
  world: SVGGElement;
  tiles: SVGGElement;
  doors: DoorParts[];
}

export function buildScene(svg: SVGSVGElement): Scene {
  const defs = el("defs", {}, svg);
  const world = el("g", {}, svg);
  const tiles = el("g", {}, world);
  let uid = 0;
  const id = (p: string) => `${p}${uid++}`;

  // gradients for the sky and for feathering each house into the street
  const sky = el("linearGradient", { id: "sky", x1: 0, y1: -1500, x2: 0, y2: 760, gradientUnits: "userSpaceOnUse" }, defs);
  SKY_STOPS.forEach(([y, c]) => el("stop", { offset: (y + 1500) / 2260, "stop-color": c }, sky));
  const fade = (gid: string, vertical: boolean, stops: [number, string][]) => {
    const g = el("linearGradient", { id: gid, x1: 0, y1: 0, x2: vertical ? 0 : 1, y2: vertical ? 1 : 0 }, defs);
    stops.forEach(([o, c]) => el("stop", { offset: o, "stop-color": c }, g));
  };
  fade("fadeH", false, [[0, "#000"], [0.07, "#fff"], [0.93, "#fff"], [1, "#000"]]);
  fade("fadeV", true, [[0, "#000"], [0.05, "#fff"], [0.97, "#fff"], [1, "#000"]]);
  const mask = (r: Rect, grad: string, pad = 0) => {
    const mid = id("m");
    const m = el("mask", { id: mid, maskUnits: "userSpaceOnUse", x: r.x, y: r.y - pad, width: r.w, height: r.h + 2 * pad }, defs);
    el("rect", { x: r.x, y: r.y - pad, width: r.w, height: r.h + 2 * pad, fill: `url(#${grad})` }, m);
    return `url(#${mid})`;
  };

  // An image plus strips above and below that stretch its outermost rows, so a
  // scene shorter than the frame still fills it with its own sky and ground.
  // (Flipped about the edge and stretched EDGE_STRETCH×: smooth colour, no
  // reflected fences.)
  const imageWithMirrors = (parent: Element, href: string, r: Placed) => {
    el("image", { href, ...rectAttrs(r), preserveAspectRatio: "none" }, parent);
    ([[r.y - MIRROR_EXT, r.y], [r.y + r.h, r.y + r.h + MIRROR_EXT]] as const).forEach(([y0, y1], k) => {
      const cid = id("mirror");
      el("rect", { x: r.x, y: y0, width: r.w, height: y1 - y0 }, el("clipPath", { id: cid }, defs));
      const axis = k === 0 ? r.y : r.y + r.h;
      const attrs: Record<string, string> = { "clip-path": `url(#${cid})` };
      if (k === 0) {
        // the sky strip fades out upward, so clouds cut by the edge don't leave streaks
        const gid = id("skyfade");
        const grad = el("linearGradient", { id: gid, gradientUnits: "userSpaceOnUse", x1: 0, y1: y0, x2: 0, y2: y1 }, defs);
        el("stop", { offset: 0, "stop-color": "#000" }, grad);
        el("stop", { offset: 0.75, "stop-color": "#fff" }, grad);
        el("rect", { x: r.x, y: y0, width: r.w, height: y1 - y0, fill: `url(#${gid})` }, el("mask", { id: gid + "m", maskUnits: "userSpaceOnUse", x: r.x, y: y0, width: r.w, height: y1 - y0 }, defs));
        attrs.mask = `url(#${gid}m)`;
      }
      const g = el("g", attrs, parent);
      el("image", {
        href, ...rectAttrs(r), preserveAspectRatio: "none",
        transform: `translate(0 ${axis}) scale(1 ${-EDGE_STRETCH}) translate(0 ${-axis})`,
      }, g);
    });
  };

  const layers = { sky: el("g", { id: "lSky" }, defs), back: el("g", { id: "lBack" }, defs), front: el("g", { id: "lFront" }, defs) };

  // fallback sky and ground for very tall or very wide screens
  el("rect", { x: -2, y: -3000, width: PERIOD + 4, height: 3760, fill: "url(#sky)" }, layers.sky);
  el("rect", { x: -2, y: 1100, width: PERIOD + 4, height: 3000, fill: SAND }, layers.sky);

  CONNS.forEach((c) => imageWithMirrors(layers.back, c.href, c));

  // the houses, feathered left and right into the street scenes behind them
  HOUSES.forEach((h) => {
    if (h.id === "a") {
      // A's art already spans the frame; soften its top and bottom into the sky and sand
      const g = el("g", { mask: mask(h.art, "fadeV") }, layers.front);
      el("image", { href: h.href, ...rectAttrs(h.art), mask: mask(h.art, "fadeH"), preserveAspectRatio: "none" }, g);
    } else {
      const g = el("g", { mask: mask(h.art, "fadeH", MIRROR_EXT + 80) }, layers.front);
      imageWithMirrors(g, h.href, h.art);
    }
  });

  const doors = HOUSES.map((h) => buildDoor(h, layers.front, defs, id));
  // Leaves are drawn in their open pose and characters at full height, so put
  // every door in its shut state before the first frame.
  doors.forEach((d) => applyDoor(d, 0, 0, 0));

  // three copies of the period around the camera, then the click targets
  (["lSky", "lBack", "lFront"] as const).forEach((lid) => {
    for (let t = -1; t <= 1; t++) el("use", { href: "#" + lid, x: t * PERIOD, y: 0 }, tiles);
  });
  for (let t = -1; t <= 1; t++) {
    HOUSES.forEach((h, i) => {
      el("rect", { class: "hit", ...rectAttrs({ ...h.hit, x: h.hit.x + t * PERIOD }), "data-house": i, "data-tile": t }, tiles);
    });
  }

  return { world, tiles, doors };
}

function buildDoor(h: HouseScene, parent: Element, defs: SVGDefsElement, id: (p: string) => string): DoorParts {
  const d = h.door;
  const clip = id("doorway");
  el("path", { d: doorPath(d.x, d.y, d.w, d.h + 0.5, h.doorShape) }, el("clipPath", { id: clip }, defs));
  const g = el("g", {}, parent);
  const image = (r: { href: string; r: Rect }, extra: Record<string, string | number> = {}, into: Element = g) =>
    el("image", { href: r.href, ...rectAttrs(r.r), preserveAspectRatio: "none", ...extra }, into);

  // under the doorway: the shut-door close-up, faded in as the camera zooms
  const closedPatch = h.closedPatch ? image(h.closedPatch, { opacity: 0 }) : null;

  // the doorway: room colour, room image, characters
  const inner = el("g", { "clip-path": `url(#${clip})` }, g);
  el("rect", { x: d.x - 2, y: d.y - 2, width: d.w + 4, height: d.h + 4, fill: h.interior }, inner);
  if (h.room) image(h.room, { preserveAspectRatio: "xMidYMid slice" }, inner);
  const chars = h.chars.map((c) => {
    const cg = el("g", {}, inner);
    el("image", { href: c.href, ...rectAttrs(c.r) }, cg);
    return { g: cg, r: c.r, pivot: c.pivot, t0: null as number | null };
  });

  // over the doorway: the open-door close-up, then the leaf itself
  const patch = h.patch ? image(h.patch, { opacity: 0 }) : null;
  if (h.leafClosed && h.leafOpen) {
    return {
      kind: "dual",
      closedImg: image(h.leafClosed),
      openImg: image(h.leafOpen, { display: "none" }),
      hingeClosed: h.leafClosed.r.x,
      hingeOpen: h.leafOpen.r.x + h.leafOpen.r.w,
      chars, patch, closedPatch,
    };
  }
  const leaf = el("g", {}, g);
  image(h.leaf!, {}, leaf);
  const lr = h.leaf!.r;
  const shade = el("path", { d: doorPath(lr.x, lr.y, lr.w, lr.h, h.doorShape), fill: "#000", opacity: 0 }, leaf);
  return { kind: "mirror", leaf, shade, hinge: d.x, chars, patch, closedPatch };
}
