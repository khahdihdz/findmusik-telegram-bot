import { describe, expect, it } from "vitest";
import {
  extractAudioFile,
  isValidUpdate,
  parseCommand,
  type TelegramMessage,
} from "../src/telegram/types";

function msg(partial: Partial<TelegramMessage>): TelegramMessage {
  return { message_id: 1, chat: { id: 42, type: "private" }, from: { id: 7 }, ...partial };
}

describe("extractAudioFile", () => {
  it("nhận voice message", () => {
    const ref = extractAudioFile(msg({ voice: { file_id: "v1", file_size: 1000, mime_type: "audio/ogg" } }));
    expect(ref).toMatchObject({ kind: "voice", fileId: "v1", fileName: "voice.ogg" });
  });

  it("nhận audio file và giữ tên file", () => {
    const ref = extractAudioFile(
      msg({ audio: { file_id: "a1", file_name: "bai-hat.mp3", mime_type: "audio/mpeg" } }),
    );
    expect(ref).toMatchObject({ kind: "audio", fileId: "a1", fileName: "bai-hat.mp3" });
  });

  it("nhận video và video_note", () => {
    expect(extractAudioFile(msg({ video: { file_id: "vd1", mime_type: "video/mp4" } })))
      .toMatchObject({ kind: "video", fileName: "video.mp4" });
    expect(extractAudioFile(msg({ video_note: { file_id: "vn1" } })))
      .toMatchObject({ kind: "video_note", fileName: "video_note.mp4" });
  });

  it("nhận document có đuôi audio, từ chối document khác", () => {
    expect(
      extractAudioFile(msg({ document: { file_id: "d1", file_name: "rec.flac" } })),
    ).toMatchObject({ kind: "document", fileName: "rec.flac" });
    expect(
      extractAudioFile(msg({ document: { file_id: "d2", file_name: "tailieu.pdf", mime_type: "application/pdf" } })),
    ).toBeNull();
  });

  it("message text thuần -> null", () => {
    expect(extractAudioFile(msg({ text: "xin chào" }))).toBeNull();
  });
});

describe("parseCommand", () => {
  it("parse lệnh kèm tham số", () => {
    expect(parseCommand("/lang en")).toEqual({ command: "lang", args: ["en"] });
  });
  it("parse lệnh có @BotName", () => {
    expect(parseCommand("/start@FindMusikBot"))?.toEqual({ command: "start", args: [] });
  });
  it("text thường không phải lệnh", () => {
    expect(parseCommand("bài này tên gì")).toBeNull();
    expect(parseCommand(undefined)).toBeNull();
  });
});

describe("isValidUpdate", () => {
  it("chấp nhận update có update_id số", () => {
    expect(isValidUpdate({ update_id: 1 })).toBe(true);
    expect(isValidUpdate({ update_id: "1" })).toBe(false);
    expect(isValidUpdate(null)).toBe(false);
  });
});
