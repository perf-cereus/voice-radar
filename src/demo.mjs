// Tạo dữ liệu GIẢ để xem thử giao diện trên máy: npm run demo, mật khẩu demo-demo-demo-demo
import { writeFile } from "node:fs/promises";
import { analyze } from "../site/analyze.js";
import { encrypt } from "../site/crypto.js";
const lines = [
  "App Cake lỗi, đăng nhập không được từ sáng", "Cake chuyển khoản bị treo, bên kia chưa nhận được tiền", "Gửi tiết kiệm Cake mà tất toán không được, bực mình",
  "Cake khóa tài khoản của mình không báo trước, gọi tổng đài không ai trả lời", "Cake tự trừ tiền của mình, mất tiền oan", "Dùng Cake mượt, chuyển tiền nhanh",
  "Lãi suất tiết kiệm Cake ổn, app tiện", "Cake có mở tài khoản online được không mọi người", "Sinh trắc học Cake quét mãi không được", "Vay Cake bị nhắc nợ suốt, làm phiền quá",
  "Thẻ tín dụng Cake thu phí vô lý", "App Cake cập nhật xong lag kinh khủng",
];
const src = ["threads", "threads", "appstore", "appstore", "voz", "tinhte"];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const items = Array.from({ length: 260 }, (_, n) => {
  const text = lines[Math.floor(rnd() * lines.length)], source = src[Math.floor(rnd() * src.length)];
  const at = new Date(Date.now() - Math.pow(rnd(), 1.6) * 200 * 864e5).toISOString();
  const undated = source === "voz" || source === "tinhte";
  return { id: "demo" + n, source, url: { threads: "https://www.threads.com/", appstore: "https://apps.apple.com/", voz: "https://voz.vn/", tinhte: "https://tinhte.vn/" }[source], postedAt: undated ? null : at, foundAt: at, text, context: "", ...analyze(text) };
});
await writeFile(new URL("../site/data.enc.json", import.meta.url), await encrypt({ demo: true, updatedAt: new Date().toISOString(), added: 12, sources: [{ name: "Dữ liệu giả", state: "ok", read: 260, kept: 260, note: "" }], items }, "demo-demo-demo-demo"));
