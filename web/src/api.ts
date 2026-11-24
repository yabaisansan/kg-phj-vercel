import type { IpContent } from "./types";

/** IP content from the Python API. */
export async function fetchIps(signal?: AbortSignal): Promise<IpContent[]> {
  const res = await fetch("/api/ips", { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`GET /api/ips → ${res.status}`);
  return res.json();
}
