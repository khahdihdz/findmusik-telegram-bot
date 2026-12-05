/**
 * Song ngữ Việt / Anh cho mọi tin nhắn bot gửi.
 * Mặc định tiếng Việt; nếu người dùng có language_code của Telegram
 * bắt đầu bằng "en" và chưa tự chọn ngôn ngữ thì dùng tiếng Anh.
 */
export type Lang = "vi" | "en";

export function resolveLang(
  stored: Lang | null,
  telegramLanguageCode: string | undefined,
): Lang {
  if (stored) return stored;
  if (telegramLanguageCode && telegramLanguageCode.toLowerCase().startsWith("en")) {
    return "en";
  }
  return "vi";
}

export function parseLangArg(arg: string | undefined): Lang | null {
  if (!arg) return null;
  const v = arg.trim().toLowerCase();
  if (v === "vi" || v === "vn") return "vi";
  if (v === "en") return "en";
  return null;
}

export interface Messages {
  start: (name: string) => string;
  help: string;
  listening: string;
  notConfigured: string;
  tooBig: string;
  downloadFailed: string;
  recognizeFailed: string;
  notRecognized: string;
  sendAudioHint: string;
  historyTitle: string;
  historyEmpty: string;
  historyDisabled: string;
  historyCleared: string;
  langSet: string;
  langUsage: string;
  status: (audd: boolean, kv: boolean) => string;
  yourId: (id: number) => string;
  resultTitle: string;
  labels: { title: string; artist: string; album: string; release: string; at: string };
}

export const MESSAGES: Record<Lang, Messages> = {
  vi: {
    start: (name: string) =>
      `Xin chào ${name}! Mình là bot nhận diện bài hát của FindMusik.\n\n` +
      `Cứ gửi cho mình một tin nhắn thoại, file nhạc hoặc video ngắn có tiếng nhạc, ` +
      `mình sẽ nghe và cho bạn biết đó là bài gì.\n\nGõ /help để xem hướng dẫn.`,
    help:
      `Cách dùng:\n` +
      `1. Gửi tin nhắn thoại, file nhạc (mp3, m4a, wav, ogg, flac...) hoặc video ngắn có đoạn nhạc bạn muốn tìm.\n` +
      `2. Chờ vài giây để bot nghe và nhận diện.\n` +
      `3. Bot trả về tên bài, ca sĩ, album và link nghe trên YouTube / Spotify / Apple Music / Deezer (nếu có).\n\n` +
      `Mẹo: đoạn nhạc dài 5-15 giây, rõ tiếng, ít tạp âm sẽ dễ nhận diện nhất. File tối đa 20 MB.\n\n` +
      `Lệnh khác:\n/history - 10 bài đã nhận diện gần nhất\n` +
      `/clear - Xóa lịch sử\n/lang en - Đổi sang tiếng Anh\n/status - Trạng thái bot\n/id - Xem Telegram ID của bạn`,
    listening: "Đang nghe và nhận diện...",
    notConfigured:
      "Bot chưa được cấu hình API nhận diện nhạc (AUDD_API_TOKEN). " +
      "Chủ bot cần đặt secret này trên Cloudflare rồi thử lại. Bot không thể đoán tên bài hát khi chưa có API.",
    tooBig: "File lớn hơn 20 MB nên Telegram không cho bot tải về. Bạn gửi file nhỏ hơn giúp mình nhé.",
    downloadFailed: "Mình không tải được file từ Telegram. Bạn thử gửi lại giúp mình nhé.",
    recognizeFailed:
      "Đã có lỗi khi gọi dịch vụ nhận diện nhạc. Bạn thử lại sau ít phút giúp mình nhé.",
    notRecognized:
      "Mình chưa nhận diện được đoạn nhạc này. Bạn thử gửi đoạn khác rõ hơn, dài 5-15 giây và ít tạp âm hơn nhé.",
    sendAudioHint:
      "Bạn gửi cho mình một đoạn nhạc, tin nhắn thoại hoặc video ngắn có tiếng nhạc, mình sẽ nhận diện giúp.",
    historyTitle: "10 bài bạn đã nhận diện gần nhất:",
    historyEmpty: "Bạn chưa nhận diện bài nào. Gửi một đoạn nhạc cho mình nghe thử nhé.",
    historyDisabled:
      "Tính năng lịch sử chưa được bật (chủ bot chưa bind Cloudflare KV). Nhận diện nhạc vẫn hoạt động bình thường.",
    historyCleared: "Đã xóa lịch sử nhận diện của bạn.",
    langSet: "Đã đổi ngôn ngữ sang tiếng Việt.",
    langUsage: "Dùng: /lang vi hoặc /lang en",
    status: (audd: boolean, kv: boolean) =>
      `Trạng thái bot:\n- Bot: đang hoạt động\n` +
      `- AudD API: ${audd ? "đã cấu hình" : "chưa cấu hình"}\n` +
      `- Lịch sử (KV): ${kv ? "đã bật" : "chưa bật"}\n` +
      `- AcoustID: chưa hỗ trợ trên Workers (xem README)`,
    yourId: (id: number) => `Telegram ID của bạn: ${id}`,
    resultTitle: "Kết quả nhận diện",
    labels: { title: "Bài hát", artist: "Ca sĩ", album: "Album", release: "Phát hành", at: "Đoạn khớp ở" },
  },
  en: {
    start: (name: string) =>
      `Hi ${name}! I'm the FindMusik song-recognition bot.\n\n` +
      `Send me a voice message, an audio file or a short video with music ` +
      `and I'll tell you what song it is.\n\nType /help for details.`,
    help:
      `How to use:\n` +
      `1. Send a voice message, an audio file (mp3, m4a, wav, ogg, flac...) or a short video containing the music you want to identify.\n` +
      `2. Wait a few seconds while the bot listens.\n` +
      `3. The bot replies with the title, artist, album and links for YouTube / Spotify / Apple Music / Deezer (when available).\n\n` +
      `Tip: a clear 5-15 second clip with little background noise works best. Max file size 20 MB.\n\n` +
      `Other commands:\n/history - Your 10 most recent matches\n` +
      `/clear - Clear your history\n/lang vi - Switch to Vietnamese\n/status - Bot status\n/id - Show your Telegram ID`,
    listening: "Listening and recognizing...",
    notConfigured:
      "This bot has not been configured with a music-recognition API (AUDD_API_TOKEN). " +
      "The bot owner needs to set that secret on Cloudflare first. The bot cannot guess song names without the API.",
    tooBig: "That file is larger than 20 MB, so Telegram won't let the bot download it. Please send a smaller file.",
    downloadFailed: "I couldn't download the file from Telegram. Please try sending it again.",
    recognizeFailed: "Something went wrong while calling the recognition service. Please try again in a few minutes.",
    notRecognized:
      "I couldn't recognize this clip yet. Try a clearer clip, 5-15 seconds long with less background noise.",
    sendAudioHint: "Send me a music clip, a voice message or a short video with music and I'll identify it for you.",
    historyTitle: "Your 10 most recent matches:",
    historyEmpty: "You haven't recognized any song yet. Send me a clip to try.",
    historyDisabled:
      "History is not enabled (the bot owner hasn't bound Cloudflare KV). Song recognition still works normally.",
    historyCleared: "Your recognition history has been cleared.",
    langSet: "Language set to English.",
    langUsage: "Usage: /lang vi or /lang en",
    status: (audd: boolean, kv: boolean) =>
      `Bot status:\n- Bot: running\n` +
      `- AudD API: ${audd ? "configured" : "not configured"}\n` +
      `- History (KV): ${kv ? "enabled" : "not enabled"}\n` +
      `- AcoustID: not supported on Workers yet (see README)`,
    yourId: (id: number) => `Your Telegram ID: ${id}`,
    resultTitle: "Recognition result",
    labels: { title: "Title", artist: "Artist", album: "Album", release: "Released", at: "Match at" },
  },
};
