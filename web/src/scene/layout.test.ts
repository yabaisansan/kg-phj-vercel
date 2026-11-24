import { describe, expect, it } from "vitest";
import { ARTS, ASPECT, CONNS, FRAME1, HOUSES, PERIOD, SAFE_H, STREET_IMAGES, VISIT_IMAGES } from "./layout";

describe("street layout", () => {
  it("places the houses left to right within one loop", () => {
    const xs = HOUSES.map((h) => h.cx);
    expect(xs[0]).toBeLessThan(xs[1]);
    expect(xs[1]).toBeLessThan(xs[2]);
    expect(xs[2]).toBeLessThan(xs[0] + PERIOD);
  });

  it("overlaps every street scene with the houses on both sides", () => {
    const order = ["a", "b", "c"] as const;
    CONNS.forEach((c, i) => {
      const left = ARTS[order[i]];
      const rightX = i === 2 ? ARTS.a.x + PERIOD : ARTS[order[i + 1]].x;
      expect(c.x).toBeLessThan(left.x + left.w); // starts inside the left house
      expect(c.x + c.w).toBeGreaterThan(rightX); // ends inside the right house
    });
  });

  it("keeps every door inside its house art", () => {
    for (const h of HOUSES) {
      expect(h.door.x).toBeGreaterThan(h.art.x);
      expect(h.door.x + h.door.w).toBeLessThan(h.art.x + h.art.w);
      expect(h.door.y + h.door.h).toBeLessThan(h.art.y + h.art.h);
    }
  });

  it("lists only optimized image paths", () => {
    for (const src of [...STREET_IMAGES, ...VISIT_IMAGES]) expect(src).toMatch(/^\/img\/[a-z0-9-]+\.webp$/);
  });
});

describe("frame ①", () => {
  it("stays inside the band that every image covers", () => {
    const top = FRAME1.y - (FRAME1.w * ASPECT) / 2;
    const bottom = FRAME1.y + (FRAME1.w * ASPECT) / 2;
    for (const r of [...Object.values(ARTS), ...CONNS]) {
      expect(top).toBeGreaterThanOrEqual(r.y);
      expect(bottom).toBeLessThanOrEqual(r.y + r.h);
    }
    expect(bottom - top).toBeCloseTo(SAFE_H);
  });
});
