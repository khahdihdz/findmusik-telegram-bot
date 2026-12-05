/**
 * Client gọi Telegram Bot API qua fetch. `fetchFn` tiêm được để test.
 */
import { TELEGRAM_API_BASE, TELEGRAM_TIMEOUT_MS } from "../env";

export type FetchFn = typeof fetch;

export interface InlineKeyboardButton {
  text: string;
  url: string;
}
export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export interface TelegramFileInfo {
  file_path: string;
  file_size?: number;
}

async function fetchWithTimeout(
  fetchFn: FetchFn,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export class TelegramApi {
  constructor(
    private readonly token: string,
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  private async call<T>(method: string, body: Record<string, unknown>): Promise<T> {
    const res = await fetchWithTimeout(
      this.fetchFn,
      `${TELEGRAM_API_BASE}/bot${this.token}/${method}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      },
      TELEGRAM_TIMEOUT_MS,
    );
    const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (!json.ok) {
      throw new Error(`Telegram ${method} failed: ${json.description ?? res.status}`);
    }
    return json.result as T;
  }

  sendMessage(
    chatId: number,
    text: string,
    replyMarkup?: InlineKeyboardMarkup,
  ): Promise<unknown> {
    const body: Record<string, unknown> = { chat_id: chatId, text };
    if (replyMarkup) body.reply_markup = replyMarkup;
    return this.call("sendMessage", body);
  }

  sendPhoto(
    chatId: number,
    photoUrl: string,
    caption: string,
    replyMarkup?: InlineKeyboardMarkup,
  ): Promise<unknown> {
    const body: Record<string, unknown> = { chat_id: chatId, photo: photoUrl, caption };
    if (replyMarkup) body.reply_markup = replyMarkup;
    return this.call("sendPhoto", body);
  }

  getFile(fileId: string): Promise<TelegramFileInfo> {
    return this.call<TelegramFileInfo>("getFile", { file_id: fileId });
  }

  /** Tải nội dung file từ Telegram file server. */
  async downloadFile(filePath: string): Promise<ArrayBuffer> {
    const res = await fetchWithTimeout(
      this.fetchFn,
      `${TELEGRAM_API_BASE}/file/bot${this.token}/${filePath}`,
      { method: "GET" },
      TELEGRAM_TIMEOUT_MS,
    );
    if (!res.ok) throw new Error(`Telegram file download failed: ${res.status}`);
    return res.arrayBuffer();
  }
}
