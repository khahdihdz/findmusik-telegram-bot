import { describe, expect, it } from "vitest";
import { addHistory, clearHistory, getHistory, type HistoryEntry } from "../src/storage/history";

class FakeKV {
  private store = new Map<string, string>();
  async get(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }
  async put(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }
  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }
}

function entry(n: number): HistoryEntry {
  return { title: `Bài ${n}`, artist: `Ca sĩ ${n}`, recognizedAt: "2026-12-05T00:00:00.000Z" };
}

function asKV(fake: FakeKV): KVNamespace {
  return fake as unknown as KVNamespace;
}

describe("history trong KV", () => {
  it("thêm và đọc lại, mới nhất đứng đầu", async () => {
    const kv = asKV(new FakeKV());
    await addHistory(kv, 7, entry(1));
    await addHistory(kv, 7, entry(2));
    const list = await getHistory(kv, 7);
    expect(list.map((e) => e.title)).toEqual(["Bài 2", "Bài 1"]);
  });

  it("giới hạn tối đa 10 mục", async () => {
    const kv = asKV(new FakeKV());
    for (let i = 1; i <= 13; i++) await addHistory(kv, 7, entry(i));
    const list = await getHistory(kv, 7);
    expect(list).toHaveLength(10);
    expect(list[0]?.title).toBe("Bài 13");
    expect(list[9]?.title).toBe("Bài 4");
  });

  it("lịch sử tách riêng theo user", async () => {
    const kv = asKV(new FakeKV());
    await addHistory(kv, 1, entry(1));
    expect(await getHistory(kv, 2)).toEqual([]);
  });

  it("xóa lịch sử", async () => {
    const kv = asKV(new FakeKV());
    await addHistory(kv, 7, entry(1));
    await clearHistory(kv, 7);
    expect(await getHistory(kv, 7)).toEqual([]);
  });

  it("chưa bind KV (undefined) -> không lỗi, lịch sử rỗng", async () => {
    await expect(addHistory(undefined, 7, entry(1))).resolves.toBeUndefined();
    await expect(clearHistory(undefined, 7)).resolves.toBeUndefined();
    expect(await getHistory(undefined, 7)).toEqual([]);
  });
});
