import { analyze, maskPII } from "../site/analyze.js";
import { allVariants, dailyRotation } from "./keywords.mjs";
import { fromPage, hashId } from "./item.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);

async function call(url, options, { fetchFn, wait, tries = 3 }) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetchFn(url, { ...options, signal: AbortSignal.timeout(30_000) });
      const body = await res.json().catch(() => null);
      if (res.ok && body) return body;
      last = Object.assign(new Error(`HTTP ${res.status}`), { status: res.status, body });
      if (res.status < 500 && res.status !== 429) throw Object.assign(last, { final: true });
    } catch (e) {
      if (e.final) throw e;
      last = e.status ? e : new Error(`lỗi mạng (${e.name})`);
    }
    if (i < tries) await wait(i * 3000);
  }
  throw last;
}

// 1. Đánh giá App Store, từ RSS công khai của Apple. Không cần khóa.
export async function appStore(cfg, { fetchFn = fetch, wait = sleep } = {}) {
  const items = [];
  for (let page = 1; page <= 10; page++) {
    let entries;
    try {
      const body = await call(`https://itunes.apple.com/${cfg.country}/rss/customerreviews/page=${page}/id=${cfg.appId}/sortby=mostrecent/json`, {}, { fetchFn, wait });
      entries = list(body.feed?.entry).filter((e) => e["im:rating"]);
    } catch (e) {
      if (page === 1) throw e;
      break;
    }
    if (!entries.length && page === 1) throw new Error("Apple trả về danh sách rỗng");
    if (!entries.length) break;
    for (const e of entries) {
      const stars = Number(e["im:rating"].label);
      const text = maskPII([e.title?.label, e.content?.label].filter(Boolean).join(". ").normalize("NFC")).slice(0, 3000);
      const v = analyze(text);
      if (stars <= 2) v.kind = "complaint";
      if (stars >= 4) { v.kind = "praise"; v.urgent = false; }
      const at = Date.parse(e.updated?.label);
      items.push({
        id: hashId("appstore", e.id?.label ?? text), source: "appstore", url: `https://apps.apple.com/${cfg.country}/app/id${cfg.appId}?see-all=reviews`,
        postedAt: at ? new Date(at).toISOString() : null, text, context: "", stars, version: e["im:version"]?.label ?? "", ...v,
      });
    }
  }
  return { items, read: items.length };
}

// 2. Bài Threads và diễn đàn công khai mà máy tìm kiếm đã index, qua Tavily Search API.
export async function webSearch(cfg, key, { fetchFn = fetch, wait = sleep, day = Math.floor(Date.now() / 864e5), ignoreAccounts = [] } = {}) {
  const forThreads = Math.round(cfg.creditsPerDay * cfg.threadsShare);
  const jobs = [
    ...dailyRotation(forThreads, day).map((q) => [q, ["threads.com"]]),
    ...dailyRotation(cfg.creditsPerDay - forThreads, day, ["cake by vpbank", "ngân hàng số cake"]).map((q) => [q, cfg.forumDomains]),
  ];
  const items = new Map();
  let read = 0, failed = 0, note = "";
  for (const [query, include_domains] of jobs) {
    try {
      const body = await call("https://api.tavily.com/search", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ query, include_domains, max_results: 20, search_depth: "basic" }),
      }, { fetchFn, wait });
      for (const r of body.results ?? []) {
        read++;
        const item = fromPage(r, { ignoreAccounts });
        if (item && !items.has(item.id)) items.set(item.id, item);
      }
    } catch (e) {
      if (e.status === 401) throw new Error("TAVILY_API_KEY không đúng");
      if (e.status === 432 || e.status === 433) {
        if (!read) throw new Error("Hết lượt Tavily của tháng này");
        note = "Hết lượt Tavily giữa chừng"; break;
      }
      failed++;
      if (failed === jobs.length) throw e;
    }
  }
  if (failed) note = `${failed}/${jobs.length} lượt tìm bị lỗi`;
  return { items: [...items.values()], read, note };
}

// 3. Threads API chính thức của Meta (tùy chọn), lấy theo kết quả TOP và chạy mọi cách viết của từ khóa.
export async function threadsApi(cfg, token, { fetchFn = fetch, wait = sleep, ignoreAccounts = [], keywords = allVariants(cfg.maxQueriesPerDay) } = {}) {
  const items = new Map();
  const since = Math.floor(Date.now() / 1000 - cfg.lookbackDays * 86400);
  let read = 0, failed = 0, next = 0, stop = null;
  const worker = async () => {
    while (next < keywords.length && !stop) {
      const q = keywords[next++];
      const params = new URLSearchParams({ q, search_type: cfg.searchType, since, limit: 100, fields: "id,text,permalink,timestamp", access_token: token });
      try {
        const body = await call(`https://graph.threads.com/v1.0/keyword_search?${params}`, {}, { fetchFn, wait });
        for (const p of body.data ?? []) {
          read++;
          const item = fromPage({ url: p.permalink, title: p.text, content: "" }, { ignoreAccounts });
          if (!item) continue;
          if (p.timestamp) item.postedAt = new Date(p.timestamp).toISOString();
          if (!items.has(item.id)) items.set(item.id, item);
        }
      } catch (e) {
        failed++;
        const code = e.body?.error?.code;
        // Token hỏng, thiếu quyền hoặc hết lượt thì dừng, không gọi tiếp. Không ghi url vì url chứa token.
        if ([10, 190, 200].includes(code) || e.status === 401 || e.status === 403) stop = `token hết hạn hoặc thiếu quyền (mã ${code ?? e.status})`;
        else if ([4, 17, 32, 613].includes(code) || e.status === 429) stop = "hết lượt gọi trong 24 giờ";
        else if (failed >= 20 && !read) stop = `lỗi liên tục (${e.message})`;
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  if (stop && !items.size) throw new Error(`Threads API: ${stop}`);
  return { items: [...items.values()], read, note: stop ?? (failed ? `${failed}/${keywords.length} từ khóa bị lỗi` : "") };
}
