/**
 * The door visit as a pure function of time:
 *   enter: ① → ② zoom, door opens, characters pop up and greet, push through
 *          the doorway to ③ while the IP screen fades in
 *   exit:  the same, run backwards
 */
import { easeInOut, lerp, range, smooth, springEase } from "../lib/math";
import type { Cam, HouseScene } from "../types";

/** Seconds, except frame2 (door widths) and travel (seconds per house). */
export interface Timing {
  travel: number;
  zoomIn: number;
  frame2: number;
  doorOpen: number;
  charPop: number;
  hold: number;
  pushIn: number;
  infoFade: number;
  zoomOut: number;
}

export const TIMING: Timing = {
  travel: 1.3,
  zoomIn: 1.1,
  frame2: 3.3,
  doorOpen: 0.8,
  charPop: 0.55,
  hold: 2.0,
  pushIn: 0.9,
  infoFade: 0.5,
  zoomOut: 1.0,
};

export interface Frames {
  /** ① the whole house */
  f1: Cam;
  /** ② the door and its surroundings */
  f2: Cam;
  /** ③ inside the doorway */
  f3: Cam;
}

export function framesFor(house: HouseScene, offset: number, frame1: { y: number; w: number }, T: Timing): Frames {
  const d = house.door;
  const cx = d.x + d.w / 2 + offset;
  return {
    f1: { x: house.cx + offset, y: frame1.y, w: frame1.w },
    f2: { x: cx, y: d.y + d.h * 0.45, w: d.w * T.frame2 },
    f3: { x: cx, y: d.y + d.h * 0.4, w: d.w * 1.02 },
  };
}

export function enterPlan(T: Timing) {
  const zEnd = T.zoomIn;
  const dStart = zEnd + 0.1;
  const dEnd = dStart + T.doorOpen;
  const pStart = dStart + T.doorOpen * 0.45;
  const pEnd = pStart + T.charPop;
  const hEnd = Math.max(pEnd + 0.12, dEnd) + T.hold;
  const pushEnd = hEnd + T.pushIn;
  const iStart = hEnd + T.pushIn * 0.55;
  const iEnd = iStart + T.infoFade;
  return { zEnd, dStart, dEnd, pStart, pEnd, hEnd, pushEnd, iStart, iEnd, total: Math.max(pushEnd, iEnd) };
}

export function exitPlan(T: Timing) {
  const oEnd = T.infoFade * 0.7;
  const pbStart = T.infoFade * 0.3;
  const pbEnd = pbStart + T.pushIn;
  const cStart = pbEnd;
  const cEnd = cStart + T.charPop * 0.7;
  const dStart = pbEnd + T.charPop * 0.35;
  const dEnd = dStart + T.doorOpen * 0.8;
  const zEnd = dEnd + T.zoomOut;
  return { oEnd, pbStart, pbEnd, cStart, cEnd, dStart, dEnd, zEnd, total: zEnd };
}

/** Zoom toward a point: log-space width, with the target point gliding to the centre. */
export function zoomCam(a: Cam, b: Cam, e: number): Cam {
  const w = Math.exp(lerp(Math.log(a.w), Math.log(b.w), e));
  const ox = (b.x - a.x) / a.w;
  const oy = (b.y - a.y) / a.w;
  return { x: b.x - ox * (1 - e) * w, y: b.y - oy * (1 - e) * w, w };
}

export interface VisitState {
  cam: Cam;
  /** 0 shut … 1 open */
  door: number;
  /** 0 hidden … 1 characters up */
  pop: number;
  /** IP screen opacity */
  info: number;
  done: boolean;
}

/** State `t` seconds into entering (from camera `from`) or leaving. */
export function visitState(dir: "enter" | "exit", t: number, F: Frames, from: Cam, T: Timing): VisitState {
  if (dir === "enter") {
    const p = enterPlan(T);
    const cam =
      t < p.zEnd ? zoomCam(from, F.f2, springEase(range(t, 0, p.zEnd)))
      : t < p.hEnd ? F.f2
      : zoomCam(F.f2, F.f3, springEase(range(t, p.hEnd, p.pushEnd)));
    return {
      cam,
      door: easeInOut(range(t, p.dStart, p.dEnd)),
      pop: range(t, p.pStart, p.pEnd),
      info: smooth(range(t, p.iStart, p.iEnd)),
      done: t >= p.total,
    };
  }
  const p = exitPlan(T);
  const cam =
    t < p.pbStart ? F.f3
    : t < p.dEnd ? zoomCam(F.f3, F.f2, springEase(range(t, p.pbStart, p.pbEnd)))
    : zoomCam(F.f2, F.f1, springEase(range(t, p.dEnd, p.zEnd)));
  return {
    cam,
    door: 1 - easeInOut(range(t, p.dStart, p.dEnd)),
    pop: 1 - range(t, p.cStart, p.cEnd),
    info: 1 - smooth(range(t, 0, p.oEnd)),
    done: t >= p.total,
  };
}
