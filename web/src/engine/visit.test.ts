import { describe, expect, it } from "vitest";
import { springEase } from "../lib/math";
import { FRAME1, HOUSES } from "../scene/layout";
import type { Cam } from "../types";
import { enterPlan, exitPlan, framesFor, TIMING, visitState, zoomCam } from "./visit";

const expectCam = (got: Cam, want: Cam) => {
  expect(got.x).toBeCloseTo(want.x, 6);
  expect(got.y).toBeCloseTo(want.y, 6);
  expect(got.w).toBeCloseTo(want.w, 6);
};

describe("springEase", () => {
  it("starts at rest, ends exactly at 1 and never goes backwards", () => {
    expect(springEase(0)).toBe(0);
    expect(springEase(1)).toBe(1);
    let prev = 0;
    for (let t = 0.01; t <= 1; t += 0.01) {
      const v = springEase(t);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    // speeds up first: the opening step covers less ground than a later one
    expect(springEase(0.05)).toBeLessThan(springEase(0.15) - springEase(0.1));
  });
});

describe("zoomCam", () => {
  const a = { x: 0, y: 0, w: 2000 };
  const b = { x: 500, y: 300, w: 200 };
  it("hits both ends", () => {
    expectCam(zoomCam(a, b, 0), a);
    expectCam(zoomCam(a, b, 1), b);
  });
});

describe("visit timeline", () => {
  const F = framesFor(HOUSES[1], 0, FRAME1, TIMING);
  const from = F.f1;

  it("orders the beats of the way in", () => {
    const p = enterPlan(TIMING);
    expect(p.zEnd).toBeLessThan(p.dStart);
    expect(p.dStart).toBeLessThan(p.pStart);
    expect(p.hEnd).toBeLessThan(p.pushEnd);
    expect(p.total).toBeGreaterThanOrEqual(p.iEnd);
  });

  it("enters from frame ① to frame ③ with the door open and the screen shown", () => {
    const start = visitState("enter", 0, F, from, TIMING);
    expectCam(start.cam, from);
    expect(start.door).toBe(0);
    expect(start.info).toBe(0);
    const end = visitState("enter", enterPlan(TIMING).total, F, from, TIMING);
    expect(end.done).toBe(true);
    expect(end.door).toBe(1);
    expect(end.pop).toBe(1);
    expect(end.info).toBe(1);
    expectCam(end.cam, F.f3);
  });

  it("leaves back to frame ① with the door shut", () => {
    const end = visitState("exit", exitPlan(TIMING).total, F, from, TIMING);
    expect(end.done).toBe(true);
    expect(end.door).toBe(0);
    expect(end.pop).toBe(0);
    expect(end.info).toBe(0);
    expectCam(end.cam, F.f1);
  });
});
