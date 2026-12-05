/**
 * Kiểu dữ liệu môi trường (bindings) của Cloudflare Worker.
 *
 * Secrets KHÔNG được ghi trong file này hay wrangler.toml — cấu hình bằng
 * `wrangler secret put` hoặc GitHub Secrets (xem README.md).
 */
export interface Env {
  /** Token của Telegram Bot (secret, lấy từ @BotFather). */
  TELEGRAM_BOT_TOKEN?: string;
  /** Secret xác thực webhook Telegram (secret tự đặt, phải khớp khi setWebhook). */
  TELEGRAM_WEBHOOK_SECRET?: string;
  /** API token của AudD (secret, lấy tại https://audd.io). */
  AUDD_API_TOKEN?: string;
  /**
   * API key AcoustID (secret, KHÔNG bắt buộc).
   * Hiện CHƯA được dùng: bản bot này chưa tạo được fingerprint Chromaprint
   * trong Cloudflare Workers nên chưa gọi AcoustID — xem README mục AcoustID.
   * Biến được khai báo sẵn để tương lai bổ sung mà không đổi cấu trúc Env.
   */
  ACOUSTID_API_KEY?: string;
  /**
   * (Tùy chọn) Cloudflare KV lưu lịch sử nhận diện và ngôn ngữ mỗi người dùng.
   * Nếu không bind, bot vẫn nhận diện được; /history bị tắt và /status báo rõ.
   */
  HISTORY?: KVNamespace;
}

/** Giới hạn tải file từ Telegram Bot API: 20 MB. */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
/** Giới hạn kích thước body của webhook request (1 MB). */
export const MAX_BODY_BYTES = 1_048_576;
/** Số mục lịch sử tối đa giữ cho mỗi người dùng. */
export const MAX_HISTORY_ENTRIES = 10;
/** Timeout khi gọi AudD (giây nhận diện thường mất vài giây). */
export const AUDD_TIMEOUT_MS = 25_000;
/** Timeout khi tải file từ Telegram / gửi tin nhắn. */
export const TELEGRAM_TIMEOUT_MS = 20_000;

export const AUDD_API_URL = "https://api.audd.io/";
export const TELEGRAM_API_BASE = "https://api.telegram.org";
