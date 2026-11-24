import type { Rect } from "../types";

const NS = "http://www.w3.org/2000/svg";

type Attrs = Record<string, string | number>;

/** Create an SVG element with attributes and optionally append it. */
export function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, parent?: Element): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  for (const k in attrs) node.setAttribute(k, String(attrs[k]));
  parent?.appendChild(node);
  return node;
}

export const rectAttrs = (r: Rect): Attrs => ({ x: r.x, y: r.y, width: r.w, height: r.h });

/** Outline of a doorway: a rectangle with softly rounded top corners, or an arch. */
export function doorPath(x: number, y: number, w: number, h: number, shape: "rect" | "arch") {
  if (shape === "arch") return `M${x} ${y + h} V${y + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} V${y + h}Z`;
  const r = Math.min(8, w * 0.05);
  return `M${x} ${y + h} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h}Z`;
}
