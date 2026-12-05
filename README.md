# FindMusik Telegram Bot

Bot Telegram nhận diện bài hát giống FindMusik: gửi tin nhắn thoại, file nhạc hoặc video ngắn -> bot nghe và trả về tên bài, ca sĩ, album và link nghe nhạc. Bot chạy hoàn toàn trên **Cloudflare Workers** (TypeScript, webhook, không dùng polling) và deploy qua **GitHub Actions**.

## Cách dùng bot

- Gửi **tin nhắn thoại**, **file nhạc** (mp3, m4a, wav, ogg, flac...), **video / video note** hoặc **document** có đuôi audio/video cho bot.
- Bot trả lời "Đang nghe và nhận diện...", tải file từ Telegram, gửi sang [AudD](https://audd.io) để nhận diện, rồi trả kết quả kèm ảnh bìa (nếu có) và nút bấm YouTube / Spotify / Apple Music / Deezer (chỉ hiện nút nào có link thật).
- Không nhận diện được thì bot nói rõ và gợi ý gửi đoạn rõ hơn — bot không bao giờ bịa tên bài hát.

### Lệnh

| Lệnh | Chức năng |
|---|---|
| `/start` | Chào mừng + hướng dẫn nhanh |
| `/help` | Hướng dẫn chi tiết |
| `/history` | 10 bài đã nhận diện gần nhất (cần bind KV) |
| `/clear` | Xóa lịch sử nhận diện |
| `/lang vi` / `/lang en` | Đổi ngôn ngữ (mặc định tiếng Việt, hoặc theo `language_code` của Telegram) |
| `/status` | Trạng thái bot: AudD đã cấu hình chưa, KV đã bật chưa (không in token) |
| `/id` | Xem Telegram ID của bạn |

## Chuẩn bị

### 1. Tạo bot bằng BotFather

1. Mở Telegram, tìm **@BotFather** -> `/newbot`, đặt tên và username cho bot.
2. BotFather trả về một token dạng `123456:ABC...` — đây là `TELEGRAM_BOT_TOKEN`. Giữ bí mật, không gửi cho ai, không ghi vào code.

### 2. Lấy AudD API token

1. Đăng ký tài khoản tại [audd.io](https://audd.io), vào trang API để lấy API token.
2. Đây là `AUDD_API_TOKEN`. Bot chưa có token này vẫn chạy nhưng sẽ trả lời "chưa được cấu hình" khi có người gửi nhạc, không trả kết quả giả.

### 3. Đặt webhook secret

Tự nghĩ một chuỗi bí mật bất kỳ (ví dụ dùng trình tạo mật khẩu) làm `TELEGRAM_WEBHOOK_SECRET`. Chuỗi này phải giống nhau ở 3 nơi: secret của Worker, lúc chạy `scripts/set-webhook.sh`, và header Telegram gửi kèm mỗi update (bot tự kiểm tra, sai secret trả 401).

## Chạy local

```bash
npm install
cp .dev.vars.example .dev.vars   # rồi điền giá trị thật vào .dev.vars (file này đã được .gitignore)
npm run dev                      # wrangler dev
npm run typecheck
npm test
```

## Deploy lên Cloudflare

### Cách 1: deploy tay bằng Wrangler

```bash
npx wrangler login
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put AUDD_API_TOKEN
npm run deploy
```

### Cách 2: GitHub Actions (tự động khi push lên `main`)

1. Tạo repo GitHub trống tên gợi ý: **findmusik-telegram-bot** (không tick README/.gitignore/license), rồi push code lên nhánh `main`.
2. Vào repo -> **Settings -> Secrets and variables -> Actions**, thêm các secret:
   - `CLOUDFLARE_API_TOKEN` (token có quyền Workers: Edit, tạo tại dash.cloudflare.com -> My Profile -> API Tokens)
   - `CLOUDFLARE_ACCOUNT_ID`
   - `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `AUDD_API_TOKEN`
3. Push lên `main`: workflow `.github/workflows/deploy.yml` sẽ chạy `npm ci` -> typecheck -> test -> deploy bằng Wrangler, sau đó tự đặt 3 Worker secrets và deploy lại một lần.

> **Lưu ý về file workflow:** nếu GitHub App / công cụ đẩy code không có quyền ghi file `.github/workflows/` (lỗi 403 "Workflows permission"), hãy tạo file `.github/workflows/deploy.yml` thủ công qua giao diện web GitHub (Add file -> Create new file) bằng đúng nội dung trong repo này.

### Bật lịch sử bằng Cloudflare KV (tùy chọn)

Không bind KV thì bot vẫn nhận diện bình thường, chỉ tắt `/history` và lưu ngôn ngữ (`/status` sẽ báo "Lịch sử (KV): chưa bật").

```bash
npx wrangler kv namespace create HISTORY
```

Lệnh trả về một `id` — mở `wrangler.toml`, bỏ comment khối `[[kv_namespaces]]` và điền id thật vào, rồi deploy lại.

### Đăng ký webhook sau khi deploy

```bash
TELEGRAM_BOT_TOKEN=... \
WORKER_URL=https://findmusik-telegram-bot.<subdomain>.workers.dev \
TELEGRAM_WEBHOOK_SECRET=... \
bash scripts/set-webhook.sh
```

Script gọi `setWebhook` tới `<WORKER_URL>/webhook` kèm `secret_token`, rồi kiểm tra bằng `getWebhookInfo`. Sau đó nhắn thử `/status` cho bot để kiểm tra thực tế. Kiểm tra nhanh không cần Telegram: mở `https://<worker>/health` sẽ thấy JSON trạng thái.

## Giới hạn đã biết

- **File tối đa 20 MB** — đây là giới hạn tải file của Telegram Bot API; file lớn hơn sẽ bị bot từ chối kèm thông báo rõ ràng.
- Đoạn nhạc **quá ngắn, quá ồn hoặc nhạc nền quá nhỏ** có thể không nhận diện được (giới hạn của AudD, không phải lỗi bot). Đoạn 5-15 giây rõ tiếng cho kết quả tốt nhất.
- File chỉ được xử lý trong bộ nhớ của Worker lúc nhận diện, **không lưu trữ lâu dài**.
- AudD có quota theo gói tài khoản audd.io của bạn; hết quota thì bot báo lỗi thân thiện thay vì kết quả giả.

## AcoustID — chưa hỗ trợ trên Workers

FindMusik bản web dùng AcoustID làm phương án dự phòng: trình duyệt chạy **Chromaprint WASM** để tạo fingerprint của file nhạc rồi mới gọi `api.acoustid.org/v2/lookup`.

Bản bot này **chưa hỗ trợ AcoustID**: trong Cloudflare Workers hiện chưa tạo được fingerprint Chromaprint (bản build này không tích hợp thư viện fingerprint chạy được trên Workers), nên bot chỉ dùng AudD làm API nhận diện duy nhất. Biến secret `ACOUSTID_API_KEY` được khai báo sẵn trong `src/env.ts` để dành cho tương lai, nhưng **hiện không được dùng ở bất kỳ đâu trong code** — khi nào tạo được fingerprint thật trong Workers thì mới bổ sung luồng gọi AcoustID, không làm stub giả vờ hoạt động.

## Cấu trúc project

```
src/
  index.ts            Entry point: GET /, GET /health, POST /webhook
  env.ts              Kiểu Env + hằng số giới hạn
  i18n.ts             Song ngữ Việt / Anh
  security/auth.ts    Kiểm tra webhook secret (constant-time)
  telegram/
    types.ts          Kiểu Telegram + parse update / lệnh / file âm thanh
    api.ts            Client Telegram Bot API (sendMessage, sendPhoto, getFile, tải file)
    format.ts         Dựng text kết quả + nút inline theo link thật
    handler.ts        Xử lý lệnh và luồng nhận diện
  audd/client.ts      Parse kết quả AudD + gọi api.audd.io
  storage/history.ts  Lịch sử + ngôn ngữ trong KV (tùy chọn)
tests/                Vitest, mock fetch/KV, không gọi mạng thật
scripts/set-webhook.sh
.github/workflows/deploy.yml
```

## Bảo mật

- Mọi token/secret chỉ đặt qua `wrangler secret put` hoặc GitHub Secrets — không ghi vào code, `wrangler.toml` hay README.
- Log phía server không bao giờ in token của Telegram hay AudD.
- Webhook chỉ xử lý khi header `X-Telegram-Bot-Api-Secret-Token` khớp `TELEGRAM_WEBHOOK_SECRET`.
