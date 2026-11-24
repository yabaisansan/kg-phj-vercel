/** Fetches and decodes images ahead of time so nothing pops in mid-animation. */

const cache = new Map<string, Promise<void>>();

export function preload(src: string): Promise<void> {
  let p = cache.get(src);
  if (!p) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    // a failed image should not block the page; the scene still works without it
    p = img.decode().catch(() => undefined);
    cache.set(src, p);
  }
  return p;
}

/** Preload a batch, reporting progress 0 … 1. */
export async function preloadAll(srcs: string[], onProgress?: (done: number) => void) {
  let n = 0;
  await Promise.all(
    srcs.map((s) =>
      preload(s).then(() => {
        n += 1;
        onProgress?.(n / srcs.length);
      }),
    ),
  );
}
