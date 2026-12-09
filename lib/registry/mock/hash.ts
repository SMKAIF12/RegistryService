/** Canonical JSON: object keys sorted at every level, so the same content always gives the same text. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).filter((key) => record[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** 64 hex characters from eight seeded FNV-1a rounds. Looks like sha256 for the mock; the real service uses sha256. */
export function hex64(text: string): string {
  let out = "";
  for (let seed = 0; seed < 8; seed++) {
    let h = (0x811c9dc5 ^ (seed * 0x9e3779b1)) >>> 0;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12;
    out += (h >>> 0).toString(16).padStart(8, "0");
  }
  return out;
}

export const digestOf = (value: unknown) => `sha256:${hex64(canonical(value))}`;

/** Stable uuid-shaped id from a seed string (seed data) or a random one (new records). */
export function uuidFrom(seed?: string): string {
  const h = seed ? hex64(seed) : hex64(`${Date.now()}-${Math.random()}-${Math.random()}`);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const correlationId = () => hex64(`${Date.now()}${Math.random()}`).slice(0, 16);
