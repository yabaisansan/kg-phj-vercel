import "./styles.css";
import { fetchIps } from "./api";
import { mod } from "./lib/math";
import { ScrollTrack } from "./engine/scroll";
import { framesFor, TIMING, visitState, type Frames } from "./engine/visit";
import { buildScene } from "./scene/build";
import { applyDoor, setClosedPatch } from "./scene/door";
import { ASPECT, FRAME1, HOUSES, PERIOD, SAFE_H, STREET_IMAGES, VISIT_IMAGES } from "./scene/layout";
import { InfoScreen, pickSource } from "./ui/info";
import { preload, preloadAll } from "./ui/loader";
import type { Cam, IpContent } from "./types";

type Mode = "scroll" | "enter" | "inside" | "exit";

interface Visit {
  house: number;
  from: Cam;
  frames: Frames;
  start: number;
}

const byId = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

async function main() {
  const scene = buildScene(byId<SVGSVGElement>("stage"));
  const track = new ScrollTrack(byId("space"), HOUSES.map((h) => h.cx), PERIOD, () => TIMING.travel);
  const houseFromHash = () => HOUSES.findIndex((h) => location.hash === `#house-${h.id}`);
  track.start(Math.max(0, houseFromHash()));
  // a typed or linked #house-b jumps straight there (replaceState below fires no event)
  addEventListener("hashchange", () => {
    const i = houseFromHash();
    if (i >= 0 && mode === "scroll") track.start(i);
  });

  let ips: IpContent[] = [];
  const content = fetchIps()
    .then((list) => (ips = list))
    .catch((err) => console.error("IP content unavailable:", err));

  const info = new InfoScreen(byId("info"), exitVisit);
  const hudTop = byId("hudTop");

  let mode: Mode = "scroll";
  let visit: Visit | null = null;
  let lastCam: Cam = { x: HOUSES[0].cx, y: FRAME1.y, w: FRAME1.w };
  let tileBase = 0;

  function startVisit(house: number, worldOffset: number) {
    if (mode !== "scroll") return;
    // Park the scroll on that house so the zoom-out lands where scrolling resumes.
    track.enabled = false;
    track.jumpTo(track.stationAt(house, worldOffset));
    const offset = Math.round(worldOffset / PERIOD) * PERIOD;
    visit = { house, from: { ...lastCam }, frames: framesFor(HOUSES[house], offset, FRAME1, TIMING), start: performance.now() };
    info.fill(ips.find((ip) => ip.house === HOUSES[house].id));
    document.body.classList.add("locked");
    mode = "enter";
  }

  function exitVisit() {
    if (mode !== "inside" || !visit) return;
    info.setLive(false);
    visit.start = performance.now();
    mode = "exit";
  }

  scene.tiles.addEventListener("click", (e) => {
    const hit = (e.target as Element).closest<SVGElement>(".hit");
    if (!hit) return;
    startVisit(Number(hit.dataset.house), Number(hit.dataset.tile) * PERIOD + tileBase);
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") exitVisit();
    // keyboard users can enter the house the street has stopped at
    if ((e.key === "Enter" || e.key === " ") && mode === "scroll" && track.settled && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      const k = Math.round(track.position);
      startVisit(mod(k, HOUSES.length), Math.floor(k / HOUSES.length) * PERIOD);
    }
  });

  // ---------- render loop ----------
  let last = performance.now();
  let lastHash = "";
  let wasTravelling = false;

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let cam: Cam;

    if (mode === "scroll" || !visit) {
      track.update(dt);
      cam = { x: track.worldX(track.position), y: FRAME1.y, w: FRAME1.w };
    } else {
      // "inside" holds the last frame of the way in
      const t = mode === "inside" ? Infinity : (now - visit.start) / 1000;
      const s = visitState(mode === "exit" ? "exit" : "enter", t, visit.frames, visit.from, TIMING);
      cam = s.cam;
      applyDoor(scene.doors[visit.house], s.door, s.pop, now, calm.matches);
      info.setOpacity(s.info);
      if (s.done && mode === "enter") {
        mode = "inside";
        info.setLive(true);
      } else if (s.done && mode === "exit") {
        mode = "scroll";
        visit = null;
        document.body.classList.remove("locked");
        track.sync();
        track.enabled = true;
      }
    }
    lastCam = cam;
    scene.doors.forEach((d, i) => setClosedPatch(d, visit && visit.house === i ? FRAME1.w / cam.w : null));

    const vw = innerWidth;
    const vh = innerHeight;
    // Fit the 16:9 frame, but never show more height than every image covers
    // (taller screens crop the sides instead of revealing the stretched edges).
    const scale = Math.max(Math.min(vw / cam.w, vh / (cam.w * ASPECT)), vh / SAFE_H);
    tileBase = Math.floor(cam.x / PERIOD) * PERIOD;
    scene.tiles.setAttribute("transform", `translate(${tileBase} 0)`);
    scene.world.setAttribute("transform", `translate(${vw / 2} ${vh / 2}) scale(${scale}) translate(${-cam.x} ${-cam.y})`);

    // the hint hides while travelling between houses
    const p = track.position - Math.floor(track.position);
    const travelling = mode === "scroll" && p > 0.18 && p < 0.82;
    if (travelling !== wasTravelling) {
      hudTop.classList.toggle("away", travelling);
      wasTravelling = travelling;
    }
    const hash = `#house-${HOUSES[track.nearest].id}`;
    if (mode === "scroll" && hash !== lastHash && track.settled) {
      history.replaceState(null, "", hash);
      lastHash = hash;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- loading: the street first, then everything a visit needs ----------
  const loader = byId("loader");
  const bar = loader.querySelector<HTMLElement>(".bar span")!;
  await preloadAll(STREET_IMAGES, (p) => (bar.style.width = `${Math.round(p * 100)}%`));
  loader.classList.add("done");
  loader.setAttribute("aria-hidden", "true");
  await preloadAll(VISIT_IMAGES);
  await content;
  await Promise.all(ips.flatMap((ip) => [preload(ip.logo), preload(pickSource(ip))]));
}

main();
