// Chạy mỗi ngày: thu thập, gộp với dữ liệu cũ, mã hóa rồi ghi ra site/data.enc.json.
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { encrypt, decrypt } from "../site/crypto.js";
import { appStore, webSearch, threadsApi } from "./sources.mjs";

export function merge(old, fresh, retentionDays, now = Date.now()) {
  const map = new Map(old.map((i) => [i.id, i]));
  let added = 0;
  for (const i of fresh) {
    const before = map.get(i.id);
    if (!before) added++;
    map.set(i.id, { ...i, postedAt: i.postedAt ?? before?.postedAt ?? null, foundAt: before?.foundAt ?? new Date(now).toISOString() });
  }
  const cutoff = now - retentionDays * 864e5;
  return { added, items: [...map.values()].filter((i) => Date.parse(i.postedAt ?? i.foundAt) >= cutoff) };
}

async function main() {
  const cfg = JSON.parse(await readFile(new URL("../config.json", import.meta.url), "utf8"));
  const file = new URL("../site/data.enc.json", import.meta.url);
  const { SITE_PASSWORD: password = "", TAVILY_API_KEY: tavily, THREADS_TOKEN: threads } = process.env;
  if (password.length < 16) throw new Error("Secret SITE_PASSWORD phải có ít nhất 16 ký tự, vì file dữ liệu đã mã hóa nằm trên trang công khai.");

  let old = { items: [] };
  if (existsSync(file)) {
    try { old = await decrypt(await readFile(file, "utf8"), password); }
    catch { throw new Error("Không mở được dữ liệu cũ. Nếu vừa đổi SITE_PASSWORD, hãy đổi lại, hoặc xóa nhánh data để làm lại từ đầu."); }
  }

  const opts = { ignoreAccounts: cfg.ignoreAccounts };
  const plan = [
    ["App Store", cfg.appStore.enabled, true, () => appStore(cfg.appStore)],
    ["Tìm kiếm web (Threads, diễn đàn)", cfg.search.enabled, tavily, () => webSearch(cfg.search, tavily, opts)],
    ["Threads API", cfg.threadsApi.enabled, threads, () => threadsApi(cfg.threadsApi, threads, opts)],
  ];
  const fresh = [], sources = [];
  for (const [name, enabled, ready, run] of plan) {
    if (!enabled) continue;
    if (!ready) { sources.push({ name, state: "off", note: "Chưa có khóa" }); continue; }
    try {
      const r = await run();
      fresh.push(...r.items);
      sources.push({ name, state: r.note ? "warn" : "ok", read: r.read, kept: r.items.length, note: r.note ?? "" });
    } catch (e) { sources.push({ name, state: "error", note: e.message }); }
  }
  // Log của repo công khai ai cũng đọc được, nên chỉ in số đếm.
  for (const s of sources) console.log(`${s.name}: ${s.state}${s.kept === undefined ? "" : `, đọc ${s.read}, giữ ${s.kept}`}${s.note ? ` (${s.note})` : ""}`);
  if (!sources.some((s) => s.state === "ok" || s.state === "warn")) throw new Error("Tất cả các nguồn đều lỗi, giữ nguyên dữ liệu cũ.");

  const { items, added } = merge(old.items, fresh, cfg.retentionDays);
  await writeFile(file, await encrypt({ updatedAt: new Date().toISOString(), added, sources, items }, password));
  console.log(`Thêm ${added} bài mới, tổng ${items.length} bài.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exitCode = 1; });
}
