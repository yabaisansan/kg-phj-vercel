/** The IP screen reached through the doorway. */
import type { IpContent } from "../types";

/** The art is nudged right by this much (matches --shift in the CSS). */
const ART_SHIFT = 100;
const ART_ASPECT = 2560 / 1440;

export class InfoScreen {
  private current: IpContent | null = null;
  private exitBtn: HTMLButtonElement;

  constructor(private root: HTMLElement, onExit: () => void) {
    this.exitBtn = root.querySelector<HTMLButtonElement>(".exit")!;
    this.exitBtn.addEventListener("click", onExit);
    addEventListener("resize", () => this.updateWash());
  }

  fill(ip: IpContent | undefined) {
    const q = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;
    if (!ip) {
      this.current = null;
      q("h2").replaceChildren(document.createTextNode("정보를 불러오지 못했어요"));
      q(".tagline").textContent = "잠시 후 다시 시도해 주세요.";
      q(".desc").textContent = "";
      q(".links").replaceChildren();
      return;
    }
    this.current = ip;
    const s = this.root.style;
    s.setProperty("--bg", ip.theme.background);
    s.setProperty("--scrim", ip.theme.wash);
    s.setProperty("--art", `url("${pickSource(ip)}")`);
    s.setProperty("--px", ip.backdrop.anchorX);
    s.setProperty("--logo-scale", String(ip.logoScale));
    this.root.classList.toggle("light", ip.theme.light);
    this.updateWash();

    const logo = new Image();
    logo.className = "logo";
    logo.src = ip.logo;
    logo.alt = ip.name;
    q("h2").replaceChildren(logo);
    q(".tagline").textContent = ip.tagline;
    q(".desc").textContent = ip.description;
    q(".links").replaceChildren(...ip.links.map(linkBox));
  }

  /** 0 … 1 while fading; interactive only when fully shown. */
  setOpacity(v: number) {
    this.root.style.opacity = String(v);
  }

  setLive(live: boolean) {
    this.root.classList.toggle("live", live);
    this.root.setAttribute("aria-hidden", String(!live));
    if (live) this.exitBtn.focus({ preventScroll: true });
  }

  /**
   * Where the left wash turns solid and where it clears. For art with a hard
   * left edge (Cocobi) that depends on the viewport, so it is set in pixels.
   */
  private updateWash() {
    const b = this.current?.backdrop;
    let solid = "22%";
    let end = "58%";
    if (b && b.artEdge != null && b.charsAt != null) {
      const vw = innerWidth;
      const imgW = Math.max(vw, innerHeight * ART_ASPECT);
      const left = (b.anchorX === "100%" ? vw - imgW : (vw - imgW) / 2) + ART_SHIFT;
      const edge = left + imgW * b.artEdge;
      const chars = left + imgW * b.charsAt;
      solid = `${Math.round(edge + 12)}px`;
      end = `${Math.round(Math.max(edge + 40, chars - 10))}px`;
    }
    this.root.style.setProperty("--wash-solid", solid);
    this.root.style.setProperty("--wash-end", end);
  }
}

/** Smallest backdrop at least as wide as the screen's device pixels. */
export function pickSource(ip: IpContent, px = Math.max(innerWidth, innerHeight * ART_ASPECT) * (devicePixelRatio || 1)) {
  const sorted = [...ip.backdrop.sources].sort((a, b) => a.width - b.width);
  return (sorted.find((s) => s.width >= px) ?? sorted[sorted.length - 1]).src;
}

function linkBox(l: IpContent["links"][number]) {
  const box = document.createElement(l.href ? "a" : "span");
  box.className = "link" + (l.href ? "" : " off");
  if (box instanceof HTMLAnchorElement && l.href) {
    box.href = l.href;
    box.target = "_blank";
    box.rel = "noopener";
  } else {
    box.setAttribute("aria-disabled", "true");
  }
  const part = (cls: string, text: string) => {
    const s = document.createElement("span");
    s.className = cls;
    s.textContent = text;
    return s;
  };
  box.append(part("kicker", l.kicker), part("title", l.href ? `${l.title} ↗` : l.title));
  if (!l.href) box.append(part("soon", "준비 중"));
  return box;
}
