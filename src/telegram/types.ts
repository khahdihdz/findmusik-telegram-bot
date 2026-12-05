/**
 * Kiểu dữ liệu Telegram Bot API (chỉ phần bot này dùng) và hàm parse Update.
 * Các hàm ở đây là hàm thuần, test được mà không cần mạng.
 */

export interface TelegramUser {
  id: number;
  first_name?: string;
  username?: string;
  language_code?: string;
}

export interface TelegramChat {
  id: number;
  type: string;
}

export interface TelegramFilePart {
  file_id: string;
  file_unique_id?: string;
  file_size?: number;
  file_name?: string;
  mime_type?: string;
  duration?: number;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  text?: string;
  voice?: TelegramFilePart;
  audio?: TelegramFilePart;
  video?: TelegramFilePart;
  video_note?: TelegramFilePart;
  document?: TelegramFilePart;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

export function isValidUpdate(value: unknown): value is TelegramUpdate {
  if (typeof value !== "object" || value === null) return false;
  const u = value as Record<string, unknown>;
  return typeof u.update_id === "number";
}

/** Loại nội dung mang âm thanh mà bot nhận diện được. */
export type AudioKind = "voice" | "audio" | "video" | "video_note" | "document";

export interface AudioFileRef {
  kind: AudioKind;
  fileId: string;
  fileSize?: number;
  /** Tên file dùng khi gửi sang AudD (AudD dựa vào đuôi file để hiểu định dạng). */
  fileName: string;
  mimeType?: string;
}

/** Các đuôi file document được coi là có âm thanh. */
export const AUDIO_DOCUMENT_EXTENSIONS = new Set([
  "mp3", "m4a", "wav", "ogg", "oga", "opus", "flac", "aac", "wma",
  "mp4", "m4v", "mov", "webm", "mkv",
]);

export function fileExtension(fileName: string | undefined): string {
  if (!fileName) return "";
  const idx = fileName.lastIndexOf(".");
  if (idx < 0) return "";
  return fileName.slice(idx + 1).toLowerCase();
}

function isAudioDocument(doc: TelegramFilePart): boolean {
  const ext = fileExtension(doc.file_name);
  if (AUDIO_DOCUMENT_EXTENSIONS.has(ext)) return true;
  if (doc.mime_type && (doc.mime_type.startsWith("audio/") || doc.mime_type.startsWith("video/"))) {
    return true;
  }
  return false;
}

function fallbackName(part: TelegramFilePart, base: string): string {
  if (part.file_name && part.file_name.length > 0) return part.file_name;
  if (part.mime_type?.includes("mp4")) return `${base}.mp4`;
  if (part.mime_type?.includes("mpeg")) return `${base}.mp3`;
  if (part.mime_type?.includes("wav")) return `${base}.wav`;
  if (part.mime_type?.includes("flac")) return `${base}.flac`;
  return `${base}.ogg`;
}

/**
 * Trích xuất file có âm thanh từ một message.
 * Trả về null nếu message không chứa nội dung nghe được.
 */
export function extractAudioFile(message: TelegramMessage): AudioFileRef | null {
  if (message.voice) {
    return {
      kind: "voice",
      fileId: message.voice.file_id,
      fileSize: message.voice.file_size,
      fileName: fallbackName(message.voice, "voice"),
      mimeType: message.voice.mime_type,
    };
  }
  if (message.audio) {
    return {
      kind: "audio",
      fileId: message.audio.file_id,
      fileSize: message.audio.file_size,
      fileName: fallbackName(message.audio, "audio"),
      mimeType: message.audio.mime_type,
    };
  }
  if (message.video) {
    return {
      kind: "video",
      fileId: message.video.file_id,
      fileSize: message.video.file_size,
      fileName: fallbackName(message.video, "video"),
      mimeType: message.video.mime_type,
    };
  }
  if (message.video_note) {
    return {
      kind: "video_note",
      fileId: message.video_note.file_id,
      fileSize: message.video_note.file_size,
      fileName: "video_note.mp4",
      mimeType: message.video_note.mime_type,
    };
  }
  if (message.document && isAudioDocument(message.document)) {
    return {
      kind: "document",
      fileId: message.document.file_id,
      fileSize: message.document.file_size,
      fileName: message.document.file_name ?? fallbackName(message.document, "document"),
      mimeType: message.document.mime_type,
    };
  }
  return null;
}

export interface ParsedCommand {
  command: string;
  args: string[];
}

/** Parse "/lang en", "/start@BotName" -> { command, args }. Không phải lệnh -> null. */
export function parseCommand(text: string | undefined): ParsedCommand | null {
  if (!text || !text.startsWith("/")) return null;
  const parts = text.trim().split(/\s+/);
  const head = parts[0] ?? "";
  const command = head.slice(1).split("@")[0]?.toLowerCase();
  if (!command) return null;
  return { command, args: parts.slice(1) };
}
