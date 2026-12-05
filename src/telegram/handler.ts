/**
 * Xử lý một Telegram Update: lệnh text và nhận diện nhạc từ file âm thanh.
 * Mọi lỗi đều được bắt ở đây hoặc ở index.ts, log ngắn gọn phía server
 * (không log token / nội dung file) và trả tin nhắn thân thiện cho người dùng.
 */
import { MAX_FILE_BYTES, type Env } from "../env";
import { MESSAGES, parseLangArg, resolveLang, type Lang, type Messages } from "../i18n";
import { recognizeWithAudd, type FetchFn } from "../audd/client";
import { TelegramApi } from "./api";
import { buildResultKeyboard, formatResultText } from "./format";
import { extractAudioFile, parseCommand, type TelegramMessage, type TelegramUpdate } from "./types";
import {
  addHistory,
  clearHistory,
  getHistory,
  getStoredLang,
  setStoredLang,
} from "../storage/history";

export interface HandlerDeps {
  telegram: TelegramApi;
  fetchFn: FetchFn;
}

export function createDeps(env: Env, fetchFn: FetchFn = fetch): HandlerDeps {
  return { telegram: new TelegramApi(env.TELEGRAM_BOT_TOKEN ?? "", fetchFn), fetchFn };
}

async function handleCommand(
  deps: HandlerDeps,
  env: Env,
  message: TelegramMessage,
  command: string,
  args: string[],
  lang: Lang,
  t: Messages,
): Promise<void> {
  const chatId = message.chat.id;
  const userId = message.from?.id ?? message.chat.id;
  const tg = deps.telegram;

  switch (command) {
    case "start":
      await tg.sendMessage(chatId, t.start(message.from?.first_name ?? ""));
      return;
    case "help":
      await tg.sendMessage(chatId, t.help);
      return;
    case "id":
      await tg.sendMessage(chatId, t.yourId(userId));
      return;
    case "status":
      await tg.sendMessage(
        chatId,
        t.status(Boolean(env.AUDD_API_TOKEN), Boolean(env.HISTORY)),
      );
      return;
    case "lang": {
      const chosen = parseLangArg(args[0]);
      if (!chosen) {
        await tg.sendMessage(chatId, t.langUsage);
        return;
      }
      await setStoredLang(env.HISTORY, userId, chosen);
      await tg.sendMessage(chatId, MESSAGES[chosen].langSet);
      return;
    }
    case "history": {
      if (!env.HISTORY) {
        await tg.sendMessage(chatId, t.historyDisabled);
        return;
      }
      const entries = await getHistory(env.HISTORY, userId);
      if (entries.length === 0) {
        await tg.sendMessage(chatId, t.historyEmpty);
        return;
      }
      const lines = entries.map(
        (e, i) => `${i + 1}. ${e.title} — ${e.artist}${e.album ? ` (${e.album})` : ""}`,
      );
      await tg.sendMessage(chatId, `${t.historyTitle}\n${lines.join("\n")}`);
      return;
    }
    case "clear":
      if (!env.HISTORY) {
        await tg.sendMessage(chatId, t.historyDisabled);
        return;
      }
      await clearHistory(env.HISTORY, userId);
      await tg.sendMessage(chatId, t.historyCleared);
      return;
    default:
      await tg.sendMessage(chatId, t.sendAudioHint);
      return;
  }
}

async function handleAudio(
  deps: HandlerDeps,
  env: Env,
  message: TelegramMessage,
  t: Messages,
): Promise<void> {
  const chatId = message.chat.id;
  const userId = message.from?.id ?? message.chat.id;
  const tg = deps.telegram;
  const fileRef = extractAudioFile(message);
  if (!fileRef) return;

  if (!env.AUDD_API_TOKEN) {
    await tg.sendMessage(chatId, t.notConfigured);
    return;
  }
  // Từ chối sớm nếu Telegram đã báo kích thước file.
  if (fileRef.fileSize !== undefined && fileRef.fileSize > MAX_FILE_BYTES) {
    await tg.sendMessage(chatId, t.tooBig);
    return;
  }

  await tg.sendMessage(chatId, t.listening);

  let bytes: ArrayBuffer;
  try {
    const info = await tg.getFile(fileRef.fileId);
    if (info.file_size !== undefined && info.file_size > MAX_FILE_BYTES) {
      await tg.sendMessage(chatId, t.tooBig);
      return;
    }
    bytes = await tg.downloadFile(info.file_path);
  } catch (error) {
    console.error("Telegram file download failed:", error instanceof Error ? error.message : "unknown");
    await tg.sendMessage(chatId, t.downloadFailed);
    return;
  }
  // Kiểm tra lại sau khi tải (file_size có thể vắng mặt ở các bước trên).
  if (bytes.byteLength > MAX_FILE_BYTES) {
    await tg.sendMessage(chatId, t.tooBig);
    return;
  }

  let parsed;
  try {
    parsed = await recognizeWithAudd(env.AUDD_API_TOKEN, bytes, fileRef.fileName, deps.fetchFn);
  } catch (error) {
    // Không log token — chỉ log loại lỗi (timeout / mạng).
    console.error("AudD request failed:", error instanceof Error ? error.name : "unknown");
    await tg.sendMessage(chatId, t.recognizeFailed);
    return;
  }

  if (parsed.kind === "error") {
    console.error("AudD returned error:", parsed.message);
    await tg.sendMessage(chatId, t.recognizeFailed);
    return;
  }
  if (parsed.kind === "not_found") {
    await tg.sendMessage(chatId, t.notRecognized);
    return;
  }

  const song = parsed.song;
  const text = formatResultText(song, t);
  const keyboard = buildResultKeyboard(song);
  try {
    if (song.coverUrl) {
      await tg.sendPhoto(chatId, song.coverUrl, text, keyboard);
    } else {
      await tg.sendMessage(chatId, text, keyboard);
    }
  } catch {
    // Gửi ảnh bìa lỗi (link hết hạn...) -> thử lại bằng text thuần.
    await tg.sendMessage(chatId, text, keyboard);
  }

  await addHistory(env.HISTORY, userId, {
    title: song.title,
    artist: song.artist,
    album: song.album,
    songLink: song.songLink,
    recognizedAt: new Date().toISOString(),
  });
}

export async function handleUpdate(
  deps: HandlerDeps,
  env: Env,
  update: TelegramUpdate,
): Promise<void> {
  const message = update.message;
  if (!message) return;

  const userId = message.from?.id ?? message.chat.id;
  const storedLang = await getStoredLang(env.HISTORY, userId);
  const lang = resolveLang(storedLang, message.from?.language_code);
  const t = MESSAGES[lang];

  const parsed = parseCommand(message.text);
  if (parsed) {
    await handleCommand(deps, env, message, parsed.command, parsed.args, lang, t);
    return;
  }
  if (extractAudioFile(message)) {
    await handleAudio(deps, env, message, t);
    return;
  }
  if (message.text) {
    await deps.telegram.sendMessage(message.chat.id, t.sendAudioHint);
  }
}
