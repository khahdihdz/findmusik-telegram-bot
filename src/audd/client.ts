/**
 * Parse kết quả AudD và client gọi https://api.audd.io/.
 * Tài liệu AudD: POST multipart/form-data với `file`, `api_token`,
 * `return=apple_music,spotify,deezer,youtube`.
 * Kết quả thành công nằm ở trường `result`; `result = null` nghĩa là
 * không nhận diện được. Lỗi nằm ở `error.error_message` / status != success.
 */
import { AUDD_API_URL, AUDD_TIMEOUT_MS } from "../env";

export interface SongLinks {
  youtube?: string;
  spotify?: string;
  appleMusic?: string;
  deezer?: string;
}

export interface SongResult {
  title: string;
  artist: string;
  album?: string;
  releaseDate?: string;
  songLink?: string;
  /** Vị trí đoạn nhạc khớp trong bài, tính bằng giây (AudD trả chuỗi hoặc số). */
  timeOffsetSeconds?: number;
  coverUrl?: string;
  links: SongLinks;
}

export type AuddParseResult =
  | { kind: "success"; song: SongResult }
  | { kind: "not_found" }
  | { kind: "error"; message: string };

function asRecord(v: unknown): Record<string, unknown> | null {
  return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : null;
}
function asString(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}
function nestedString(obj: Record<string, unknown> | null, path: string[]): string | undefined {
  let cur: unknown = obj;
  for (const key of path) {
    const rec = asRecord(cur);
    if (!rec) return undefined;
    cur = rec[key];
  }
  return asString(cur);
}

function extractCover(result: Record<string, unknown>): string | undefined {
  // Apple Music artwork: url có dạng .../{w}x{h}bb.jpg
  const artwork = nestedString(asRecord(result.apple_music), ["artwork", "url"]);
  if (artwork) return artwork.replace("{w}", "600").replace("{h}", "600");
  // Spotify album images: mảng {url, height, width}
  const spotify = asRecord(result.spotify);
  const album = spotify ? asRecord(spotify.album) : null;
  const images = album?.images;
  if (Array.isArray(images)) {
    for (const img of images) {
      const url = asString(asRecord(img)?.url);
      if (url) return url;
    }
  }
  return undefined;
}

function extractLinks(result: Record<string, unknown>): SongLinks {
  const links: SongLinks = {};
  const spotify = nestedString(asRecord(result.spotify), ["external_urls", "spotify"]);
  if (spotify) links.spotify = spotify;
  const apple =
    asString(asRecord(result.apple_music)?.url) ??
    nestedString(asRecord(result.apple_music), ["attributes", "url"]);
  if (apple) links.appleMusic = apple;
  const deezer = asString(asRecord(result.deezer)?.link);
  if (deezer) links.deezer = deezer;
  const youtube =
    asString(result.youtube) ??
    asString(asRecord(result.youtube)?.url) ??
    asString(asRecord(result.youtube)?.link);
  if (youtube) links.youtube = youtube;
  return links;
}

function parseTimeOffset(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number.parseFloat(v);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

/** Parse JSON AudD trả về. Hàm thuần, không gọi mạng. */
export function parseAuddResponse(json: unknown): AuddParseResult {
  const root = asRecord(json);
  if (!root) return { kind: "error", message: "Invalid AudD response" };

  const error = asRecord(root.error);
  if (error) {
    return {
      kind: "error",
      message: asString(error.error_message) ?? "AudD error",
    };
  }
  if (root.status !== undefined && root.status !== "success") {
    return { kind: "error", message: `AudD status: ${String(root.status)}` };
  }

  const result = asRecord(root.result);
  if (!result) return { kind: "not_found" };

  const title = asString(result.title);
  const artist = asString(result.artist);
  if (!title || !artist) return { kind: "not_found" };

  return {
    kind: "success",
    song: {
      title,
      artist,
      album: asString(result.album),
      releaseDate: asString(result.release_date),
      songLink: asString(result.song_link),
      timeOffsetSeconds: parseTimeOffset(result.time_offset),
      coverUrl: extractCover(result),
      links: extractLinks(result),
    },
  };
}

export type FetchFn = typeof fetch;

/**
 * Gửi file audio sang AudD để nhận diện.
 * Token chỉ nằm trong body request gửi tới api.audd.io — không bao giờ log.
 */
export async function recognizeWithAudd(
  apiToken: string,
  fileBytes: ArrayBuffer,
  fileName: string,
  fetchFn: FetchFn = fetch,
): Promise<AuddParseResult> {
  const form = new FormData();
  form.append("file", new Blob([fileBytes]), fileName);
  form.append("api_token", apiToken);
  form.append("return", "apple_music,spotify,deezer,youtube");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AUDD_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetchFn(AUDD_API_URL, { method: "POST", body: form, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    return { kind: "error", message: `AudD HTTP ${res.status}` };
  }
  const json: unknown = await res.json();
  return parseAuddResponse(json);
}
