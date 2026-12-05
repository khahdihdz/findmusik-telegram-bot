import { describe, expect, it } from "vitest";
import type { SongResult } from "../src/audd/client";
import { MESSAGES } from "../src/i18n";
import { buildResultKeyboard, formatDuration, formatResultText } from "../src/telegram/format";

const FULL: SongResult = {
  title: "Bài Hát A",
  artist: "Ca Sĩ B",
  album: "Album C",
  releaseDate: "2024-01-01",
  timeOffsetSeconds: 75,
  links: {
    youtube: "https://youtube.com/watch?v=1",
    spotify: "https://open.spotify.com/track/1",
    appleMusic: "https://music.apple.com/1",
    deezer: "https://deezer.com/track/1",
  },
};

describe("formatResultText", () => {
  it("hiện đủ trường khi có dữ liệu", () => {
    const text = formatResultText(FULL, MESSAGES.vi);
    expect(text).toContain("Bài Hát A");
    expect(text).toContain("Ca Sĩ B");
    expect(text).toContain("Album C");
    expect(text).toContain("2024-01-01");
    expect(text).toContain("1:15");
  });

  it("bỏ qua trường thiếu, không in undefined", () => {
    const text = formatResultText({ title: "T", artist: "A", links: {} }, MESSAGES.en);
    expect(text).toContain("T");
    expect(text).not.toContain("undefined");
  });
});

describe("formatDuration", () => {
  it("định dạng m:ss", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(9)).toBe("0:09");
    expect(formatDuration(125)).toBe("2:05");
  });
});

describe("buildResultKeyboard", () => {
  it("tạo đủ 4 nút khi có đủ 4 link", () => {
    const kb = buildResultKeyboard(FULL);
    const urls = kb?.inline_keyboard.flat().map((b) => b.url) ?? [];
    expect(urls).toHaveLength(4);
    expect(urls).toContain("https://open.spotify.com/track/1");
  });

  it("chỉ tạo nút cho link thật sự có", () => {
    const kb = buildResultKeyboard({
      title: "T",
      artist: "A",
      links: { spotify: "https://open.spotify.com/track/9" },
    });
    expect(kb?.inline_keyboard).toHaveLength(1);
    expect(kb?.inline_keyboard[0]?.[0]?.url).toBe("https://open.spotify.com/track/9");
  });

  it("không có link nào và không có songLink -> không có bàn phím", () => {
    expect(buildResultKeyboard({ title: "T", artist: "A", links: {} })).toBeUndefined();
  });

  it("dùng songLink làm nút dự phòng khi thiếu mọi link", () => {
    const kb = buildResultKeyboard({
      title: "T",
      artist: "A",
      songLink: "https://lis.tn/x",
      links: {},
    });
    expect(kb?.inline_keyboard[0]?.[0]?.url).toBe("https://lis.tn/x");
  });
});
