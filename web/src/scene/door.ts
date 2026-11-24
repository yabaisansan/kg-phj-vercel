/** Door, close-up and character animation for one house, driven by the visit timeline. */
import { clamp, easeOutBack, lerp, range, smooth } from "../lib/math";
import type { Rect } from "../types";

export interface CharacterParts {
  g: SVGGElement;
  r: Rect;
  pivot: number;
  /** When the greeting started, or null while hidden. */
  t0: number | null;
}

interface Common {
  chars: CharacterParts[];
  patch: SVGImageElement | null;
  closedPatch: SVGImageElement | null;
}

/** Single leaf drawn open; the shut door is its mirror image about the hinge. */
interface MirrorDoor extends Common {
  kind: "mirror";
  leaf: SVGGElement;
  shade: SVGPathElement;
  hinge: number;
}

/** Shut face folds to edge-on, then the open leaf (in perspective) unfolds. */
interface DualDoor extends Common {
  kind: "dual";
  closedImg: SVGImageElement;
  openImg: SVGImageElement;
  hingeClosed: number;
  hingeOpen: number;
}

export type DoorParts = MirrorDoor | DualDoor;

/** Greeting tilt either side, in degrees. */
const SWAY_DEG = 2.5;
const SWAY_HZ = 1.2;

const scaleAbout = (x: number, k: number) => `translate(${x} 0) scale(${k} 1) translate(${-x} 0)`;

/**
 * @param open  0 shut … 1 fully open
 * @param pop   0 hidden … 1 characters fully up
 * @param now   ms clock, for the greeting
 */
export function applyDoor(dp: DoorParts, open: number, pop: number, now: number, calm = false) {
  const s = lerp(-1, 1, open);
  if (dp.kind === "dual") {
    const shut = s < 0;
    const k = Math.max(0.02, Math.abs(s));
    dp.closedImg.setAttribute("display", shut ? "inline" : "none");
    dp.openImg.setAttribute("display", shut ? "none" : "inline");
    (shut ? dp.closedImg : dp.openImg).setAttribute("transform", scaleAbout(shut ? dp.hingeClosed : dp.hingeOpen, k));
  } else {
    const sx = Math.abs(s) < 0.02 ? 0.02 * Math.sign(s || 1) : s;
    dp.leaf.setAttribute("transform", scaleAbout(dp.hinge, sx));
    dp.shade.setAttribute("opacity", String((1 - Math.abs(s)) * 0.35));
  }
  dp.patch?.setAttribute("opacity", String(smooth(range(open, 0.6, 1))));

  const n = dp.chars.length;
  dp.chars.forEach((c, k) => {
    // staggered pop-up; the +1e-6 keeps the last one from stalling at .9999…
    const local = clamp(pop * (1 + 0.15 * (n - 1)) - k * 0.15 + 1e-6, 0, 1);
    const up = local <= 0 ? 0 : easeOutBack(local);
    // Once fully up, each character sways from the feet with a small hop on every
    // swing. The clock starts at zero so the motion eases in.
    if (local >= 1 && c.t0 === null) c.t0 = now;
    if (local <= 0) c.t0 = null;
    const amp = c.t0 === null || calm ? 0 : local;
    const w = c.t0 === null ? 0 : ((now - c.t0) / 1000) * Math.PI * 2 * SWAY_HZ;
    const sway = Math.sin(w) * amp * (k % 2 ? -1 : 1);
    const hop = Math.abs(Math.sin(w)) * amp;
    const dy = (1 - up) * c.r.h * 1.05 - hop * c.r.h * 0.015;
    const px = c.r.x + c.r.w * c.pivot;
    const py = c.r.y + c.r.h;
    c.g.setAttribute("transform", `translate(0 ${dy}) rotate(${sway * SWAY_DEG} ${px} ${py})`);
  });
}

/** The shut-door close-up sharpens the picture once the camera has zoomed in enough. */
export function setClosedPatch(dp: DoorParts, zoom: number | null) {
  dp.closedPatch?.setAttribute("opacity", String(zoom === null ? 0 : smooth(range(zoom, 1.6, 2.8))));
}
