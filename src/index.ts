/**
 * Entry point của Cloudflare Worker — Telegram webhook, không dùng polling.
 *
 * - GET  /        -> thông tin bot đang hoạt động (JSON)
 * - GET  /health  -> kiểm tra trạng thái (JSON, không lộ secret)
 * - POST /webhook -> nhận update từ Telegram, xác thực bằng header
 *   X-Telegram-Bot-Api-Secret-Token; sai secret trả 401.
 * Luôn trả 200 cho /webhook sau khi xử lý (kể cả khi handler lỗi) để
 * Telegram không gửi lại update liên tục; lỗi chỉ ghi log phía server.
 */
import { MAX_BODY_BYTES, type Env } from "./env";
import { verifyWebhookSecret } from "./security/auth";
import { createDeps, handleUpdate } from "./telegram/handler";
import { isValidUpdate } from "./telegram/types";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return json({ ok: true, service: "findmusik-telegram-bot", webhook: "/webhook" });
    }
    if (request.method === "GET" && url.pathname === "/health") {
      return json({
        ok: true,
        auddConfigured: Boolean(env.AUDD_API_TOKEN),
        historyEnabled: Boolean(env.HISTORY),
      });
    }
    if (url.pathname !== "/webhook") {
      return json({ ok: false, error: "Not Found" }, 404);
    }
    if (request.method !== "POST") {
      return json({ ok: false, error: "Method Not Allowed" }, 405);
    }

    const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (!verifyWebhookSecret(secret, env.TELEGRAM_WEBHOOK_SECRET)) {
      return new Response("Unauthorized", { status: 401 });
    }

    const bodyText = await request.text();
    if (new TextEncoder().encode(bodyText).length > MAX_BODY_BYTES) {
      return new Response("Payload Too Large", { status: 413 });
    }

    let update: unknown;
    try {
      update = JSON.parse(bodyText);
    } catch {
      return new Response("Bad Request", { status: 400 });
    }
    if (!isValidUpdate(update)) {
      return new Response("Bad Request", { status: 400 });
    }

    try {
      await handleUpdate(createDeps(env), env, update);
    } catch (error) {
      console.error(
        "handleUpdate failed:",
        error instanceof Error ? error.message : "unknown error",
      );
    }
    return new Response("OK", { status: 200 });
  },
};
