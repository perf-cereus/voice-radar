import { TOPICS, OTHER, topicLabel } from "./analyze.js";
import { decrypt } from "./crypto.js";

const $ = (id) => document.getElementById(id);
const KINDS = { complaint: "Phàn nàn", neutral: "Trung lập", praise: "Khen" };
const SOURCES = { threads: "Threads", appstore: "App Store", voz: "Voz", otofun: "OtoFun", tinhte: "Tinh tế", webtretho: "Webtretho", reddit: "Reddit" };
const PRESETS = [[7, "7 ngày"], [30, "30 ngày"], [90, "90 ngày"], [365, "1 năm"]];
const DAY = 864e5, PAGE = 30;
let data, range = { days: 90 }, shown = PAGE;

function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }
function svg(tag, attrs = {}, ...kids) { const n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...kids); return n; }
const when = (i) => Date.parse(i.postedAt ?? i.foundAt);
const dmy = (t) => new Date(t).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
const dm = (t) => new Date(t).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "0%");
const midnight = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const tally = (rows, f) => { const m = new Map(); for (const r of rows) m.set(f(r), (m.get(f(r)) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };

function bounds() {
  if (range.days) { const to = addDays(midnight(Date.now()), 1); return [addDays(to, -range.days), to]; }
  return [range.from, addDays(range.to, 1)];
}
function pick(from, to, skip = "") {
  const q = $("q").value.trim().normalize("NFC").toLowerCase();
  const f = { source: $("f-source").value, topic: $("f-topic").value, kind: $("f-kind").value };
  return data.items.filter((i) => when(i) >= from && when(i) < to
    && (!f.source || skip === "source" || i.source === f.source)
    && (!f.topic || skip === "topic" || (f.topic === "focus" ? i.topics.some((t) => t === OTHER || TOPICS[t]?.focus) : i.topics.includes(f.topic)))
    && (!f.kind || skip === "kind" || i.kind === f.kind)
    && (!q || `${i.text} ${i.context}`.toLowerCase().includes(q)));
}

function render() {
  const [from, to] = bounds();
  const rows = pick(from, to), all = pick(from, to, "kind");
  const before = pick(from - (to - from), from, "kind");
  const complaints = all.filter((i) => i.kind === "complaint");
  const [presets] = [$("presets")];
  for (const b of presets.children) b.setAttribute("aria-pressed", String(range.days === Number(b.value)));
  const iso = (t) => new Date(t).toLocaleDateString("sv-SE");
  $("from").value = iso(from); $("to").value = iso(addDays(to, -1));

  $("kpis").replaceChildren(...[
    ["Tổng số bài", all.length], ["Phàn nàn", complaints.length], ["Tỷ lệ phàn nàn", pct(complaints.length, all.length)], ["Khẩn", complaints.filter((i) => i.urgent).length],
  ].map(([k, v]) => el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: v }))));

  summarize(all, complaints, before, from);
  trend(rows, from, to);
  bars("topics", tally(complaintsFor("topic", from, to).flatMap((i) => i.topics), (t) => t), topicLabel, "f-topic", complaintsFor("topic", from, to).length);
  bars("sources", tally(complaintsFor("source", from, to), (i) => i.source), (s) => SOURCES[s] ?? s, "f-source", complaintsFor("source", from, to).length);
  feed(rows);
}
const complaintsFor = (skip, from, to) => pick(from, to, skip).filter((i) => i.kind === "complaint");

function summarize(all, complaints, before, from) {
  const lines = [];
  if (!all.length) lines.push("Không có bài nào khớp bộ lọc.");
  else {
    const top = tally(complaints.flatMap((i) => i.topics), (t) => t).slice(0, 3);
    if (top.length) lines.push(`Bị phàn nàn nhiều nhất: ${top.map(([t, n]) => `${topicLabel(t)} (${n})`).join(", ")}.`);
    // Chỉ so với kỳ trước khi dữ liệu có đủ dài, nếu không sẽ thành so với khoảng trống.
    const oldest = Math.min(...data.items.map(when));
    const prev = before.filter((i) => i.kind === "complaint");
    if (oldest <= from - (bounds()[1] - from) && prev.length >= 5) {
      const d = complaints.length - prev.length;
      lines.push(d === 0 ? "Số phàn nàn không đổi so với kỳ trước." : `Phàn nàn ${d > 0 ? "tăng" : "giảm"} ${Math.abs(d)} bài (${pct(Math.abs(d), prev.length)}) so với kỳ trước cùng độ dài.`);
    }
    const n = new Map(tally(complaints.flatMap((i) => i.topics), (t) => t)), p = new Map(tally(prev.flatMap((i) => i.topics), (t) => t));
    const spike = [...n].filter(([t, c]) => (p.get(t) ?? 0) >= 3 && c >= 2 * p.get(t)).map(([t, c]) => `${topicLabel(t)} (${p.get(t)} lên ${c})`);
    if (spike.length) lines.push(`Tăng đột biến: ${spike.join(", ")}.`);
    const urgent = complaints.filter((i) => i.urgent).sort((a, b) => when(b) - when(a))[0];
    if (urgent) lines.push(`Bài khẩn gần nhất: “${urgent.text.slice(0, 140)}${urgent.text.length > 140 ? "…" : ""}”`);
    if (!complaints.length) lines.push("Không có phàn nàn nào trong khoảng này.");
  }
  $("summary").replaceChildren(...lines.map((t) => el("li", { textContent: t })));
}

function trend(rows, from, to) {
  const dated = rows.filter((i) => i.postedAt), missing = rows.length - dated.length;
  const span = Math.round((to - from) / DAY), unit = span <= 31 ? "ngày" : span <= 190 ? "tuần" : "tháng";
  const starts = [];
  if (unit === "tháng") { const d = new Date(from); d.setDate(1); while (d.getTime() < to) { starts.push(d.getTime()); d.setMonth(d.getMonth() + 1); } }
  else { const step = unit === "ngày" ? 1 : 7; for (let t = from; t < to; t = addDays(t, step)) starts.push(t); }
  const buckets = starts.map((s, n) => ({ s, e: starts[n + 1] ?? to, complaint: 0, neutral: 0, praise: 0 }));
  for (const i of dated) { const t = when(i); for (let n = buckets.length - 1; n >= 0; n--) if (t >= buckets[n].s) { buckets[n][i.kind]++; break; } }
  const total = (b) => b.complaint + b.neutral + b.praise;
  const name = (b) => (unit === "ngày" ? dmy(b.s) : unit === "tuần" ? `${dm(b.s)} - ${dm(addDays(b.e, -1))}` : new Date(b.s).toLocaleDateString("vi-VN", { month: "2-digit", year: "numeric" }));
  $("trend-title").textContent = `Số bài theo ${unit}`;
  $("legend").replaceChildren(...Object.entries(KINDS).map(([k, v]) => el("span", { className: "k-" + k, textContent: v })));

  const W = 1072, H = 240, L = 32, B = 24, max = Math.max(1, ...buckets.map(total));
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000].find((s) => max / s <= 5) ?? max, top = Math.ceil(max / step) * step;
  const y = (v) => (H - B) * (1 - v / top) + 6 * (v / top), bw = (W - L) / buckets.length;
  const g = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": "Biểu đồ số bài theo thời gian" });
  for (let v = 0; v <= top; v += step) g.append(svg("line", { class: "grid", x1: L, x2: W, y1: y(v), y2: y(v) }), svg("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, String(v)));
  const every = Math.ceil(buckets.length / 12);
  buckets.forEach((b, n) => {
    const x = L + n * bw, w = Math.min(24, bw * 0.7), x0 = x + (bw - w) / 2;
    let acc = 0;
    for (const k of ["complaint", "neutral", "praise"]) {
      if (!b[k]) continue;
      const lo = y(acc), hi = y(acc + b[k]); acc += b[k];
      g.append(svg("rect", { class: `seg k-${k}`, x: x0, y: hi, width: w, height: Math.max(1, lo - hi - 2), rx: acc === total(b) ? 3 : 0 }));
    }
    if (n % every === 0) g.append(svg("text", { x: x + bw / 2, y: H - 4, "text-anchor": "middle" }, unit === "tháng" ? name(b) : dm(b.s)));
    const label = `${name(b)}\n${Object.entries(KINDS).map(([k, v]) => `${b[k]} ${v.toLowerCase()}`).join("\n")}`;
    const hit = svg("rect", { class: "hit", x, y: 0, width: bw, height: H - B, tabindex: 0, role: "button", "aria-label": label.replace(/\n/g, ", ") });
    const zoom = () => { hideTip(); range = { from: Math.max(from, b.s), to: addDays(Math.min(to, b.e), -1) }; shown = PAGE; render(); };
    hit.onpointermove = (e) => tip(label, e.clientX, e.clientY);
    hit.onfocus = () => { const r = hit.getBoundingClientRect(); tip(label, r.right, r.top + 20); };
    hit.onpointerleave = hit.onblur = hideTip; hit.onclick = zoom; hit.onkeydown = (e) => { if (e.key === "Enter") zoom(); };
    g.append(hit);
  });
  $("trend").replaceChildren(g);
  $("trend-note").textContent = `Bấm vào một cột để xem riêng khoảng đó.${missing ? ` ${missing} bài diễn đàn không rõ ngày đăng nên không có trên biểu đồ, nhưng vẫn nằm trong danh sách theo ngày tìm thấy.` : ""}`;
  $("table").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ...["Thời gian", ...Object.values(KINDS), "Tổng"].map((t) => el("th", { textContent: t })))),
    el("tbody", {}, ...buckets.filter(total).map((b) => el("tr", {}, ...[name(b), b.complaint, b.neutral, b.praise, total(b)].map((t) => el("td", { textContent: t })))))));
}

function bars(id, pairs, label, filter, base) {
  const max = pairs[0]?.[1] ?? 1;
  $(id).replaceChildren(...(pairs.length ? pairs.map(([k, n]) => {
    const on = $(filter).value === k;
    const b = el("button", { type: "button", className: "bar", title: on ? "Bỏ lọc" : "Lọc theo mục này" }, el("span", { textContent: label(k) }),
      svg("svg", { viewBox: "0 0 100 14", preserveAspectRatio: "none", "aria-hidden": "true" }, svg("rect", { width: (n / max) * 100, height: 14, opacity: $(filter).value && !on ? 0.35 : 1 })), el("span", { textContent: `${n} (${pct(n, base)})` }));
    b.onclick = () => { $(filter).value = on ? "" : k; shown = PAGE; render(); };
    return b;
  }) : [el("p", { className: "note", textContent: "Không có phàn nàn nào." })]));
}

function sorted(rows) {
  const by = $("sort").value;
  return [...rows].sort((a, b) => (by === "urgent" ? b.urgent - a.urgent || (b.kind === "complaint") - (a.kind === "complaint") : 0) || (by === "old" ? when(a) - when(b) : when(b) - when(a)));
}
function feed(rows) {
  $("count").textContent = `${rows.length} bài`;
  $("list").replaceChildren(...sorted(rows).slice(0, shown).map((i) => {
    const meta = el("div", { className: "meta" });
    if (i.urgent) meta.append(el("b", { textContent: "Khẩn" }));
    meta.append(el("span", { className: `kind k-${i.kind}`, textContent: KINDS[i.kind] }), el("span", { textContent: SOURCES[i.source] ?? i.source }),
      el("span", { textContent: i.postedAt ? dmy(i.postedAt) : `Tìm thấy ${dmy(i.foundAt)}` }), el("span", { textContent: i.topics.map(topicLabel).join(", ") }));
    if (i.stars) meta.append(el("span", { textContent: `${i.stars} sao${i.version ? `, bản ${i.version}` : ""}` }));
    if (/^https:\/\//.test(i.url)) meta.append(el("a", { href: i.url, target: "_blank", rel: "noopener noreferrer", textContent: i.source === "appstore" ? "Mở App Store" : "Mở bài gốc" }));
    const li = el("li", {}, meta, el("p", { textContent: i.text }));
    if (i.context) li.append(el("details", {}, el("summary", { textContent: "Đoạn trích của trang" }), el("p", { textContent: i.context })));
    return li;
  }));
  $("more").hidden = rows.length <= shown;
}

function tip(text, x, y) { const t = $("tip"); t.textContent = text; t.hidden = false; t.style.left = Math.min(x + 14, innerWidth - t.offsetWidth - 8) + "px"; t.style.top = y + 14 + "px"; }
function hideTip() { $("tip").hidden = true; }

function csv() {
  const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const rows = sorted(pick(...bounds())).map((i) => [i.postedAt?.slice(0, 10), i.foundAt.slice(0, 10), SOURCES[i.source] ?? i.source, KINDS[i.kind], i.topics.map(topicLabel).join("; "), i.urgent ? "Có" : "", i.stars, i.text, i.url]);
  const body = "\uFEFF" + [["Ngày đăng", "Ngày tìm thấy", "Nguồn", "Loại", "Chủ đề", "Khẩn", "Số sao", "Nội dung", "Link"], ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/csv" }));
  el("a", { href: url, download: "voice-radar.csv" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function start() {
  const fill = (id, map) => $(id).append(...Object.entries(map).map(([value, textContent]) => el("option", { value, textContent })));
  fill("f-source", { "": "Mọi nguồn", ...SOURCES });
  $("f-topic").append(el("option", { value: "", textContent: "Mọi chủ đề" }), el("option", { value: "focus", textContent: "Trọng tâm (trừ vay, thẻ)" }));
  fill("f-topic", { ...Object.fromEntries(Object.entries(TOPICS).map(([k, t]) => [k, t.label])), [OTHER]: "Khác" });
  fill("f-kind", { "": "Mọi loại", ...KINDS });
  $("presets").append(...PRESETS.map(([d, t]) => { const b = el("button", { type: "button", value: d, textContent: t }); b.onclick = () => { range = { days: d }; shown = PAGE; render(); }; return b; }));
  const custom = () => {
    const a = $("from").value, b = $("to").value;
    if (!a || !b) return;
    const [x, y] = [new Date(a + "T00:00").getTime(), new Date(b + "T00:00").getTime()];
    range = { from: Math.min(x, y), to: Math.max(x, y) }; shown = PAGE; render();
  };
  $("from").onchange = $("to").onchange = custom;
  for (const id of ["f-source", "f-topic", "f-kind", "q", "sort"]) $(id).oninput = () => { shown = PAGE; render(); };
  $("reset").onclick = () => { for (const id of ["f-source", "f-topic", "f-kind", "q"]) $(id).value = ""; range = { days: 90 }; shown = PAGE; render(); };
  $("more").onclick = () => { shown += PAGE; render(); };
  $("csv").onclick = csv;
  $("updated").textContent = `${data.demo ? "DỮ LIỆU GIẢ ĐỂ XEM THỬ. " : ""}Cập nhật ${new Date(data.updatedAt).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}, thêm ${data.added} bài mới`;
  const state = { ok: "Tốt", warn: "Thiếu một phần", error: "Lỗi", off: "Đang tắt" };
  $("status").replaceChildren(...data.sources.map((s) => el("li", { textContent: `${s.name}: ${state[s.state]}${s.kept === undefined ? "" : `, đọc ${s.read}, giữ ${s.kept}`}${s.note ? `. ${s.note}` : ""}` })));
  $("health").open = data.sources.some((s) => s.state === "error" || s.state === "warn");
  $("login").hidden = true; $("app").hidden = false;
  render();
}

async function open(password) {
  const res = await fetch("data.enc.json", { cache: "no-store" });
  if (!res.ok) throw new Error("Chưa có dữ liệu. Hãy chạy workflow lần đầu.");
  const text = await res.text();
  try { data = await decrypt(text, password); } catch { throw new Error("Mật khẩu không đúng."); }
  start();
}
$("login").onsubmit = async (e) => {
  e.preventDefault();
  $("login-msg").textContent = "Đang mở…";
  try { await open($("password").value); $("password").value = ""; } catch (err) { $("login-msg").textContent = err.message; }
};
