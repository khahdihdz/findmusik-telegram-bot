import { describe, expect, it } from "vitest";
import { parseAuddResponse } from "../src/audd/client";

const SUCCESS = {
  status: "success",
  result: {
    artist: "Sơn Tùng M-TP",
    title: "Chạy Ngay Đi",
    album: "Chạy Ngay Đi - Single",
    release_date: "2018-05-12",
    song_link: "https://lis.tn/example",
    time_offset: "42",
    apple_music: {
      url: "https://music.apple.com/example",
      artwork: { url: "https://img.example/{w}x{h}bb.jpg" },
    },
    spotify: {
      external_urls: { spotify: "https://open.spotify.com/track/example" },
      album: { images: [{ url: "https://img.example/spotify.jpg" }] },
    },
    deezer: { link: "https://www.deezer.com/track/example" },
    youtube: "https://www.youtube.com/watch?v=example",
  },
};

describe("parseAuddResponse", () => {
  it("parse kết quả thành công đầy đủ", () => {
    const parsed = parseAuddResponse(SUCCESS);
    expect(parsed.kind).toBe("success");
    if (parsed.kind !== "success") return;
    expect(parsed.song.title).toBe("Chạy Ngay Đi");
    expect(parsed.song.artist).toBe("Sơn Tùng M-TP");
    expect(parsed.song.album).toBe("Chạy Ngay Đi - Single");
    expect(parsed.song.releaseDate).toBe("2018-05-12");
    expect(parsed.song.timeOffsetSeconds).toBe(42);
    expect(parsed.song.coverUrl).toBe("https://img.example/600x600bb.jpg");
    expect(parsed.song.links.spotify).toBe("https://open.spotify.com/track/example");
    expect(parsed.song.links.appleMusic).toBe("https://music.apple.com/example");
    expect(parsed.song.links.deezer).toBe("https://www.deezer.com/track/example");
    expect(parsed.song.links.youtube).toBe("https://www.youtube.com/watch?v=example");
  });

  it("result = null -> not_found", () => {
    expect(parseAuddResponse({ status: "success", result: null })).toEqual({ kind: "not_found" });
  });

  it("thiếu title/artist -> not_found, không bịa kết quả", () => {
    expect(parseAuddResponse({ status: "success", result: { title: "X" } }).kind).toBe("not_found");
  });

  it("AudD trả error -> error kèm message", () => {
    const parsed = parseAuddResponse({
      status: "error",
      error: { error_code: 901, error_message: "Invalid api_token" },
      result: null,
    });
    expect(parsed.kind).toBe("error");
    if (parsed.kind === "error") expect(parsed.message).toContain("Invalid api_token");
  });

  it("JSON không hợp lệ -> error", () => {
    expect(parseAuddResponse("khong phai json object").kind).toBe("error");
    expect(parseAuddResponse(null).kind).toBe("error");
  });
});
