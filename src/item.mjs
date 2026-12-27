import { createHash } from "node:crypto";
import { analyze, maskPII, isAboutCakeBank, looksLikeReceipt } from "../site/analyze.js";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const LABELS = { "voz.vn": "voz", "otofun.net": "otofun", "tinhte.vn": "tinhte", "webtretho.com": "webtretho", "reddit.com": "reddit" };

// Mã bài Threads chứa sẵn thời điểm đăng (tính bằng mili giây từ một mốc cố định).
export function threadsDate(code) {
  let n = 0n;
  for (const c of code) {
    const v = ALPHABET.indexOf(c);
    if (v < 0) return null;
    n = n * 64n + BigInt(v);
  }
  const ms = Number(n >> 23n) + 1314220021721;
  return ms > Date.parse("2023-07-01") && ms < Date.now() + 864e5 ? new Date(ms).toISOString() : null;
}

export function parseUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^(www|m|old)\./, "");
  if (host === "threads.com" || host === "threads.net") {
    const m = u.pathname.match(/^\/@([\w.]+)\/post\/([\w-]+)/);
    return m && { source: "threads", key: m[2], account: m[1].toLowerCase(), url: `https://www.threads.com/@${m[1]}/post/${m[2]}`, postedAt: threadsDate(m[2]) };
  }
  const domain = Object.keys(LABELS).find((d) => host === d || host.endsWith("." + d));
  if (!domain) return null;
  const path = u.pathname.replace(/\/page-\d+\/?$/, "/");
  return { source: LABELS[domain], key: path, url: `https://${u.hostname}${path}`, postedAt: null };
}

export const hashId = (source, key) => createHash("sha256").update(`${source}|${key}`).digest("hex").slice(0, 20);
const tidy = (s, max) => maskPII(String(s ?? "").normalize("NFC").replace(/\*\*|^#+\s*/gm, "").replace(/\s+/g, " ").trim()).slice(0, max);

// Trả về null nếu bài không liên quan. Nội dung chính là tiêu đề, phần còn lại của trang chỉ là ngữ cảnh
// vì có thể chứa bình luận hoặc bài của người khác.
export function fromPage({ url, title, content }, { ignoreAccounts = [] } = {}) {
  const link = parseUrl(url);
  if (!link || ignoreAccounts.includes(link.account)) return null;
  const generic = /\bon Threads$|^Threads$/i.test(String(title ?? "").trim());
  const main = tidy(generic ? "" : title, 1500), context = tidy(content, 1500);
  const all = `${main} ${context}`.trim();
  if (!all || looksLikeReceipt(all) || !isAboutCakeBank(all)) return null;
  const useMain = main.length >= 20 && /cake/i.test(main);
  let verdict = analyze(useMain ? main : all);
  // Tiêu đề diễn đàn thường quá ngắn để biết khen hay chê.
  if (useMain && verdict.kind === "neutral" && link.source !== "threads") verdict = analyze(all);
  const { account, key, ...rest } = link;
  return { id: hashId(link.source, key), ...rest, text: main || context, context: main ? context : "", ...verdict };
}
