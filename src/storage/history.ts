/**
 * Lưu lịch sử nhận diện và ngôn ngữ người dùng vào Cloudflare KV.
 * Mọi hàm đều nhận `kv: KVNamespace | undefined` — nếu chưa bind KV
 * thì trả về giá trị rỗng / không làm gì, bot vẫn chạy bình thường.
 *
 * Key:
 *  - history:<user_id> -> JSON mảng HistoryEntry, mới nhất trước, tối đa 10
 *  - lang:<user_id>    -> "vi" | "en"
 */
import { MAX_HISTORY_ENTRIES } from "../env";
import type { Lang } from "../i18n";

export interface HistoryEntry {
  title: string;
  artist: string;
  album?: string;
  songLink?: string;
  /** ISO timestamp lúc nhận diện. */
  recognizedAt: string;
}

function historyKey(userId: number): string {
  return `history:${userId}`;
}
function langKey(userId: number): string {
  return `lang:${userId}`;
}

export async function getHistory(
  kv: KVNamespace | undefined,
  userId: number,
): Promise<HistoryEntry[]> {
  if (!kv) return [];
  const raw = await kv.get(historyKey(userId));
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is HistoryEntry =>
        typeof e === "object" && e !== null &&
        typeof (e as HistoryEntry).title === "string" &&
        typeof (e as HistoryEntry).artist === "string",
    );
  } catch {
    return [];
  }
}

/** Thêm một mục vào đầu lịch sử, cắt còn tối đa MAX_HISTORY_ENTRIES mục. */
export async function addHistory(
  kv: KVNamespace | undefined,
  userId: number,
  entry: HistoryEntry,
): Promise<void> {
  if (!kv) return;
  const current = await getHistory(kv, userId);
  const next = [entry, ...current].slice(0, MAX_HISTORY_ENTRIES);
  await kv.put(historyKey(userId), JSON.stringify(next));
}

export async function clearHistory(
  kv: KVNamespace | undefined,
  userId: number,
): Promise<void> {
  if (!kv) return;
  await kv.delete(historyKey(userId));
}

export async function getStoredLang(
  kv: KVNamespace | undefined,
  userId: number,
): Promise<Lang | null> {
  if (!kv) return null;
  const raw = await kv.get(langKey(userId));
  return raw === "vi" || raw === "en" ? raw : null;
}

export async function setStoredLang(
  kv: KVNamespace | undefined,
  userId: number,
  lang: Lang,
): Promise<void> {
  if (!kv) return;
  await kv.put(langKey(userId), lang);
}
