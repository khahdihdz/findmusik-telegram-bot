/**
 * Dựng nội dung tin nhắn kết quả nhận diện + bàn phím inline.
 * Chỉ tạo nút cho link thật sự tồn tại — không tạo nút rỗng.
 */
import type { SongResult } from "../audd/client";
import type { Messages } from "../i18n";
import type { InlineKeyboardMarkup } from "./api";

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${m}:${rest.toString().padStart(2, "0")}`;
}

/** Nội dung text/caption của tin nhắn kết quả (plain text, không parse_mode). */
export function formatResultText(song: SongResult, t: Messages): string {
  const lines: string[] = [
    `🎵 ${t.labels.title}: ${song.title}`,
    `🎤 ${t.labels.artist}: ${song.artist}`,
  ];
  if (song.album) lines.push(`💿 ${t.labels.album}: ${song.album}`);
  if (song.releaseDate) lines.push(`📅 ${t.labels.release}: ${song.releaseDate}`);
  if (song.timeOffsetSeconds !== undefined) {
    lines.push(`⏱️ ${t.labels.at}: ${formatDuration(song.timeOffsetSeconds)}`);
  }
  return lines.join("\n");
}

/** Bàn phím inline: mỗi link thật là một nút trên hàng riêng. Không có link -> undefined. */
export function buildResultKeyboard(song: SongResult): InlineKeyboardMarkup | undefined {
  const rows: { text: string; url: string }[][] = [];
  if (song.links.youtube) rows.push([{ text: "▶️ YouTube", url: song.links.youtube }]);
  if (song.links.spotify) rows.push([{ text: "🟢 Spotify", url: song.links.spotify }]);
  if (song.links.appleMusic) rows.push([{ text: "🍎 Apple Music", url: song.links.appleMusic }]);
  if (song.links.deezer) rows.push([{ text: "🎧 Deezer", url: song.links.deezer }]);
  if (rows.length === 0 && song.songLink) {
    rows.push([{ text: "🔗 AudD", url: song.songLink }]);
  }
  return rows.length > 0 ? { inline_keyboard: rows } : undefined;
}
