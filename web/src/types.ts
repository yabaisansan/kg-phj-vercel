export type HouseId = "a" | "b" | "c";

/** Axis-aligned rectangle in world units. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A placed image: its rectangle plus world units per source pixel. */
export interface Placed extends Rect {
  s: number;
}

/** Camera: centre point and visible width in world units (height follows the 16:9 frame). */
export interface Cam {
  x: number;
  y: number;
  w: number;
}

export interface ImageRef {
  href: string;
  r: Rect;
}

export interface CharacterDef extends ImageRef {
  /** Where the feet sit across the sprite (share of its width); the greeting sways about it. */
  pivot: number;
}

/** Everything the scene needs to draw one house and its door visit. */
export interface HouseScene {
  id: HouseId;
  href: string;
  art: Placed;
  /** Centre x of the art: the scroll stops here. */
  cx: number;
  door: Rect;
  doorShape: "rect" | "arch";
  /** Clickable area around the house. */
  hit: Rect;
  /** Colour behind the room, visible while images load. */
  interior: string;
  /** Sharp close-up around the open door; fades in as the door opens. */
  patch?: ImageRef;
  /** Sharp close-up of the shut door; fades in as the camera zooms. */
  closedPatch?: ImageRef;
  /** Single leaf drawn in its open pose; the shut door is its mirror image. */
  leaf?: ImageRef;
  /** Two-image leaf: the shut face, then the swung-open door in perspective. */
  leafClosed?: ImageRef;
  leafOpen?: ImageRef;
  /** Room seen through the doorway. */
  room?: ImageRef;
  chars: CharacterDef[];
}

// ---------- IP content, as served by the Python API ----------

export interface IpLink {
  kicker: string;
  title: string;
  /** Missing: the box is shown greyed out. */
  href: string | null;
}

export interface BackdropSource {
  width: number;
  src: string;
}

export interface IpContent {
  house: HouseId;
  name: string;
  logo: string;
  logoScale: number;
  tagline: string;
  description: string;
  links: IpLink[];
  theme: { background: string; wash: string; light: boolean };
  backdrop: {
    sources: BackdropSource[];
    anchorX: string;
    artEdge: number | null;
    charsAt: number | null;
  };
}
