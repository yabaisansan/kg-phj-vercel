/**
 * Scroll engine (after the reference site): the page is a tall empty space whose
 * scroll position is only a progress value. A critically damped spring follows
 * it, so the camera speeds up and then eases into each house. When input stops,
 * the target snaps to the next house in the direction of travel, and the scroll
 * position is quietly moved back to the middle lap so the loop never ends.
 */
import { lerp, mod } from "../lib/math";

const LAPS = 12;
const MID_LAP = Math.floor(LAPS / 2);
const IDLE_MS = 140;

export class ScrollTrack {
  /** Scroll px per house. */
  private segLen = 0;
  private lapLen = 0;
  private target = 0;
  private current = 0;
  private velocity = 0;
  private dir = 1;
  private snapping = false;
  private idleTimer = 0;
  /** Off while a door visit owns the camera. */
  enabled = true;

  constructor(
    private space: HTMLElement,
    /** World x of each house, in loop order. */
    private stations: number[],
    private period: number,
    /** Seconds to settle one house. */
    private travelTime: () => number,
  ) {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    this.measure();
    addEventListener("scroll", () => this.onScroll(), { passive: true });
    for (const t of ["wheel", "touchstart", "keydown"]) addEventListener(t, () => (this.snapping = false), { passive: true });
    addEventListener("resize", () => {
      const u = this.current / this.segLen;
      this.measure();
      this.jumpTo(u);
    });
  }

  get count() {
    return this.stations.length;
  }

  /** Continuous position in houses (1.0 = arrived at the next one). */
  get position() {
    return this.current / this.segLen;
  }

  get settled() {
    return Math.abs(this.target - this.current) < 1;
  }

  /** Index of the nearest house. */
  get nearest() {
    return mod(Math.round(this.position), this.count);
  }

  /** Start at house i on the middle lap. */
  start(i: number) {
    this.jumpTo(MID_LAP * this.count + i);
  }

  /** Move instantly to station k (any integer) with no travel. */
  jumpTo(u: number) {
    window.scrollTo(0, u * this.segLen);
    this.target = this.current = scrollY;
    this.velocity = 0;
    clearTimeout(this.idleTimer);
  }

  /** Resume from wherever the page is scrolled, with no travel. */
  sync() {
    this.target = this.current = scrollY;
    this.velocity = 0;
  }

  /** Station index whose house sits at world x (any loop copy). */
  stationAt(i: number, worldOffset: number) {
    return Math.round(worldOffset / this.period) * this.count + i;
  }

  /** Camera x for continuous position u: linear between houses, the spring does the easing. */
  worldX(u: number) {
    const k = Math.floor(u);
    return lerp(this.stationX(k), this.stationX(k + 1), u - k);
  }

  /** Advance the spring by dt seconds. */
  update(dt: number) {
    if (!this.enabled) return;
    const w = 5.8 / this.travelTime();
    const steps = Math.max(1, Math.ceil(dt * 240));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.velocity += (w * w * (this.target - this.current) - 2 * w * this.velocity) * h;
      this.current += this.velocity * h;
    }
    if (Math.abs(this.target - this.current) < 0.05 && Math.abs(this.velocity) < 1) {
      this.current = this.target;
      this.velocity = 0;
    }
  }

  private stationX(k: number) {
    return this.stations[mod(k, this.count)] + Math.floor(k / this.count) * this.period;
  }

  private measure() {
    this.segLen = Math.max(1200, innerHeight * 1.8);
    this.lapLen = this.segLen * this.count;
    this.space.style.height = `${LAPS * this.lapLen + innerHeight}px`;
  }

  private shift(delta: number) {
    window.scrollTo(0, scrollY + delta);
    this.target += delta;
    this.current += delta;
  }

  private onScroll() {
    if (!this.enabled) return;
    if (!this.snapping && scrollY !== this.target) this.dir = Math.sign(scrollY - this.target);
    this.target = scrollY;
    const lap = Math.floor(scrollY / this.lapLen);
    if (lap < 1 || lap > LAPS - 2) {
      this.shift((MID_LAP - lap) * this.lapLen);
      return;
    }
    clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => this.onIdle(), IDLE_MS);
  }

  private onIdle() {
    if (!this.enabled) return;
    // Snap as soon as input stops (not when the camera arrives), so the spring
    // carries straight on to the house in one accelerate–decelerate glide.
    const u = scrollY / this.segLen;
    const k = Math.floor(u);
    const p = u - k;
    const next = this.dir > 0 ? (p > 0.12 ? k + 1 : k) : p < 0.88 ? k : k + 1;
    if (Math.abs(u - next) > 0.002) {
      this.snapping = true;
      window.scrollTo(0, next * this.segLen);
      return;
    }
    this.snapping = false;
    const lap = Math.floor(scrollY / this.lapLen);
    if (lap !== MID_LAP) this.shift((MID_LAP - lap) * this.lapLen);
  }
}
