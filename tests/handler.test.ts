import { describe, expect, it, vi } from "vitest";
import type { Env } from "../src/env";
import { createDeps, handleUpdate } from "../src/telegram/handler";
import type { TelegramUpdate } from "../src/telegram/types";

interface SentCall {
  method: string;
  body: Record<string, unknown>;
}

/**
 * Mock fetch phân luồng theo URL:
 * - api.telegram.org/bot.../sendMessage|sendPhoto -> ghi lại body
 * - api.telegram.org/bot.../getFile -> trả file_path giả
 * - api.telegram.org/file/... -> trả bytes audio giả
 * - api.audd.io -> trả auddJson được truyền vào
 */
function makeMockFetch(auddJson: unknown) {
  const sent: SentCall[] = [];
  const fetchFn = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("api.audd.io")) {
      // Kiểm tra form gửi sang AudD có đủ trường bắt buộc.
      const form = init?.body as FormData;
      expect(form.get("return")).toBe("apple_music,spotify,deezer,youtube");
      expect(typeof form.get("api_token")).toBe("string");
      expect(form.get("file")).toBeInstanceOf(Blob);
      return new Response(JSON.stringify(auddJson), { status: 200 });
    }
    if (url.includes("/file/bot")) {
      return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 });
    }
    if (url.includes("api.telegram.org")) {
      const method = url.split("/").pop() ?? "";
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      sent.push({ method, body });
      if (method === "getFile") {
        return new Response(
          JSON.stringify({ ok: true, result: { file_path: "voice/file_1.oga", file_size: 4 } }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 });
    }
    throw new Error(`Unexpected URL in mock: ${url}`);
  });
  return { sent, fetchFn: fetchFn as unknown as typeof fetch };
}

function voiceUpdate(): TelegramUpdate {
  return {
    update_id: 1,
    message: {
      message_id: 1,
      chat: { id: 42, type: "private" },
      from: { id: 7, first_name: "An" },
      voice: { file_id: "voice-1", file_size: 4, mime_type: "audio/ogg" },
    },
  };
}

const BASE_ENV: Env = {
  TELEGRAM_BOT_TOKEN: "test-bot-token",
  TELEGRAM_WEBHOOK_SECRET: "test-webhook-secret",
};

describe("handleUpdate - luồng nhận diện", () => {
  it("chưa có AUDD_API_TOKEN -> báo chưa cấu hình, không gọi AudD", async () => {
    const { sent, fetchFn } = makeMockFetch({});
    await handleUpdate(createDeps(BASE_ENV, fetchFn), BASE_ENV, voiceUpdate());
    const texts = sent.filter((c) => c.method === "sendMessage").map((c) => String(c.body.text));
    expect(texts.some((t) => t.includes("chưa được cấu hình"))).toBe(true);
    expect(fetchFn.mock.calls.some((c) => String(c[0]).includes("audd.io"))).toBe(false);
  });

  it("AudD có kết quả -> gửi text kết quả kèm nút Spotify", async () => {
    const env: Env = { ...BASE_ENV, AUDD_API_TOKEN: "test-audd-token" };
    const { sent, fetchFn } = makeMockFetch({
      status: "success",
      result: {
        title: "Bài X",
        artist: "Ca Sĩ Y",
        song_link: "https://lis.tn/x",
        spotify: { external_urls: { spotify: "https://open.spotify.com/track/x" } },
      },
    });
    await handleUpdate(createDeps(env, fetchFn), env, voiceUpdate());
    const messages = sent.filter((c) => c.method === "sendMessage");
    expect(messages.some((c) => String(c.body.text).includes("Đang nghe"))).toBe(true);
    const result = messages.find((c) => String(c.body.text).includes("Bài X"));
    expect(result).toBeDefined();
    const markup = result?.body.reply_markup as { inline_keyboard: { url: string }[][] };
    expect(markup.inline_keyboard.flat().map((b) => b.url)).toContain(
      "https://open.spotify.com/track/x",
    );
  });

  it("AudD result=null -> báo không nhận diện được", async () => {
    const env: Env = { ...BASE_ENV, AUDD_API_TOKEN: "test-audd-token" };
    const { sent, fetchFn } = makeMockFetch({ status: "success", result: null });
    await handleUpdate(createDeps(env, fetchFn), env, voiceUpdate());
    const texts = sent.filter((c) => c.method === "sendMessage").map((c) => String(c.body.text));
    expect(texts.some((t) => t.includes("chưa nhận diện được"))).toBe(true);
  });

  it("file quá 20 MB (Telegram báo trước) -> từ chối, không tải file", async () => {
    const env: Env = { ...BASE_ENV, AUDD_API_TOKEN: "test-audd-token" };
    const { sent, fetchFn } = makeMockFetch({});
    const update = voiceUpdate();
    update.message!.voice = {
      file_id: "big",
      file_size: 21 * 1024 * 1024,
      mime_type: "audio/ogg",
    };
    await handleUpdate(createDeps(env, fetchFn), env, update);
    const texts = sent.filter((c) => c.method === "sendMessage").map((c) => String(c.body.text));
    expect(texts.some((t) => t.includes("20 MB"))).toBe(true);
    expect(sent.some((c) => c.method === "getFile")).toBe(false);
  });
});
