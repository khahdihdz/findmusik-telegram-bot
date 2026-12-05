import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index";
import { timingSafeEqual, verifyWebhookSecret } from "../src/security/auth";
import type { Env } from "../src/env";

const ENV: Env = {
  TELEGRAM_BOT_TOKEN: "test-bot-token",
  TELEGRAM_WEBHOOK_SECRET: "test-webhook-secret",
  AUDD_API_TOKEN: "test-audd-token",
};

function telegramOkFetch() {
  return vi.fn(async () =>
    new Response(JSON.stringify({ ok: true, result: {} }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );
}

describe("verifyWebhookSecret", () => {
  it("đúng secret -> true", () => {
    expect(verifyWebhookSecret("s3cret", "s3cret")).toBe(true);
  });
  it("sai secret / thiếu header / chưa cấu hình -> false", () => {
    expect(verifyWebhookSecret("sai", "s3cret")).toBe(false);
    expect(verifyWebhookSecret(null, "s3cret")).toBe(false);
    expect(verifyWebhookSecret("s3cret", undefined)).toBe(false);
    expect(verifyWebhookSecret("s3cret", "")).toBe(false);
  });
  it("timingSafeEqual so sánh đúng", () => {
    expect(timingSafeEqual("abc", "abc")).toBe(true);
    expect(timingSafeEqual("abc", "abd")).toBe(false);
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });
});

describe("Worker endpoints", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("GET / và /health trả 200", async () => {
    const root = await worker.fetch(new Request("https://bot.example/"), ENV);
    expect(root.status).toBe(200);
    const health = await worker.fetch(new Request("https://bot.example/health"), ENV);
    expect(health.status).toBe(200);
    const body = (await health.json()) as { auddConfigured: boolean; historyEnabled: boolean };
    expect(body.auddConfigured).toBe(true);
    expect(body.historyEnabled).toBe(false);
  });

  it("POST /webhook sai secret -> 401, không xử lý update", async () => {
    const fetchMock = telegramOkFetch();
    vi.stubGlobal("fetch", fetchMock);
    const res = await worker.fetch(
      new Request("https://bot.example/webhook", {
        method: "POST",
        headers: { "X-Telegram-Bot-Api-Secret-Token": "sai-secret" },
        body: JSON.stringify({ update_id: 1 }),
      }),
      ENV,
    );
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("POST /webhook đúng secret -> 200 và gọi Telegram API", async () => {
    const fetchMock = telegramOkFetch();
    vi.stubGlobal("fetch", fetchMock);
    const res = await worker.fetch(
      new Request("https://bot.example/webhook", {
        method: "POST",
        headers: { "X-Telegram-Bot-Api-Secret-Token": "test-webhook-secret" },
        body: JSON.stringify({
          update_id: 1,
          message: {
            message_id: 1,
            chat: { id: 42, type: "private" },
            from: { id: 7, first_name: "An" },
            text: "/id",
          },
        }),
      }),
      ENV,
    );
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalled();
    const firstUrl = String(fetchMock.mock.calls[0]?.[0]);
    expect(firstUrl).toContain("/sendMessage");
  });

  it("đường dẫn lạ -> 404", async () => {
    const res = await worker.fetch(new Request("https://bot.example/khong-co"), ENV);
    expect(res.status).toBe(404);
  });
});
