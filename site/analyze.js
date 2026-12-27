// Phân loại bài viết theo từ khóa. Dùng chung cho script thu thập và trang web.

// Thứ tự có ý nghĩa: khi một bài khớp nhiều chủ đề ngang nhau thì lấy chủ đề đứng trước.
// focus: true là trọng tâm của team, được xếp lên trước trong bảng.
export const TOPICS = {
  fraud: { label: "Lừa đảo, mất tiền", focus: true, kw: ["lừa đảo", "bị lừa", "scam", "mất tiền", "bị hack", "giả mạo", "tự trừ tiền", "trừ tiền"] },
  transfer: { label: "Chuyển tiền", focus: true, kw: ["chuyển tiền", "chuyển khoản", "ck", "giao dịch", "nhận tiền", "chưa nhận được tiền", "treo tiền", "napas", "qr", "chuyển nhầm"] },
  deposit: { label: "Tiền gửi, tiết kiệm", focus: true, kw: ["tiền gửi", "gửi tiền", "tiết kiệm", "gửi tiết kiệm", "sổ tiết kiệm", "gửi góp", "tích lũy", "tích luỹ", "tất toán", "đáo hạn", "rút trước hạn", "sinh lời", "kỳ hạn"] },
  ekyc: { label: "Mở tài khoản, eKYC", focus: true, kw: ["ekyc", "xác thực", "sinh trắc học", "khuôn mặt", "cccd", "nfc", "mở tài khoản"] },
  account: { label: "Tài khoản thanh toán", focus: true, kw: ["tài khoản", "tktt", "stk", "số tài khoản", "số dư", "biến động số dư", "sao kê", "rút tiền", "nạp tiền", "khóa tài khoản", "khoá tài khoản", "bị khóa", "bị khoá", "phong tỏa", "phong toả"] },
  login: { label: "Đăng nhập, OTP", focus: true, kw: ["đăng nhập", "otp", "mật khẩu", "login"] },
  loan: { label: "Vay, thu nợ", kw: ["vay", "khoản vay", "giải ngân", "nhắc nợ", "đòi nợ", "thu hồi nợ", "trả góp", "nợ xấu", "cic", "paylater"] },
  card: { label: "Thẻ", kw: ["thẻ", "thẻ tín dụng", "credit", "visa", "hạn mức", "hoàn tiền", "cashback"] },
  fee: { label: "Phí, lãi suất", focus: true, kw: ["phí", "thu phí", "lãi", "lãi suất", "phí phạt"] },
  service: { label: "CSKH", focus: true, kw: ["cskh", "tổng đài", "hotline", "chăm sóc khách hàng", "nhân viên", "hỗ trợ"] },
  app: { label: "Lỗi ứng dụng", focus: true, kw: ["app", "ứng dụng", "lag", "văng", "crash", "bảo trì", "cập nhật"] },
};
export const isFocus = (id) => id === OTHER || TOPICS[id]?.focus === true;
export const OTHER = "other";
export const topicLabel = (id) => TOPICS[id]?.label ?? "Khác";

const NEGATIVE = [
  "lỗi", "không được", "ko được", "k được", "hok được", "không vào được", "không nhận được", "chưa nhận được",
  "bực", "bực mình", "tệ", "quá tệ", "tệ hại", "chán", "thất vọng", "kém", "lừa đảo", "bị lừa", "scam", "mất tiền",
  "trừ tiền", "treo", "lag", "văng", "crash", "chậm", "bị khóa", "bị khoá", "không hỗ trợ", "không ai trả lời",
  "không phản hồi", "phốt", "bóc phốt", "khiếu nại", "tố cáo", "tẩy chay", "né", "đừng dùng", "xóa app", "xoá app", "phát điên", "gắt gao", "ngao ngán", "ngán ngẩm", "bị giam", "giam tiền", "giam lỏng", "chôn tiền", "mất lãi", "vòng vo", "không nên dùng", "ko nên xài", "không nên xài", "không hoàn", "k được hoàn", "không giải quyết", "ko giải quyết", "cẩn thận", "lố bịch", "khó chịu", "bất mãn", "cọc cằn", "😡", "🤬",
  "vô lý", "làm phiền", "khủng bố", "đòi nợ", "quấy rối", "từ chối", "bị hack", "ức chế", "rác",
];
const POSITIVE = ["tốt", "ngon", "thích", "nhanh", "tiện", "ổn", "tuyệt vời", "ok", "xịn", "mượt", "cảm ơn", "recommend"];
const URGENT = [
  "lừa đảo", "bị lừa", "scam", "mất tiền", "trừ tiền", "bị hack", "tố cáo", "công an", "báo chí", "kiện",
  "ngân hàng nhà nước", "khủng bố", "quấy rối", "tẩy chay", "giam tiền", "bị giam",
];
// Các từ phủ định đứng ngay trước làm mất nghĩa tiêu cực: "không bị lỗi", "hết lag".
const NEGATORS = ["không", "không bị", "ko", "ko bị", "k bị", "không còn", "không hề", "chưa bị", "chưa từng bị", "hết", "chẳng"];

const strip = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D");
const clean = (s) => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Bài có dấu thì so có dấu (để "lời" không thành "lỗi", "vậy" không thành "vay").
// Bài viết không dấu thì so không dấu.
function matcher(text) {
  const t = clean(text);
  const accented = strip(t) !== t;
  const conv = (s) => (accented ? clean(s) : strip(clean(s)));
  const hay = accented ? t : strip(t);
  const find = (kw) => [...hay.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${esc(conv(kw))}(?![\\p{L}\\p{N}])`, "gu"))];
  const negators = NEGATORS.map(conv);
  return {
    has: (kw) => find(kw).length > 0,
    hasReal: (kw) => find(kw).some((m) => {
      const before = hay.slice(0, m.index).trimEnd();
      return !negators.some((n) => before === n || before.endsWith(" " + n));
    }),
  };
}

export function analyze(text) {
  const m = matcher(text);
  const topics = Object.entries(TOPICS)
    .map(([id, t]) => [id, t.kw.filter(m.has).length])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
  const neg = NEGATIVE.filter(m.hasReal).length;
  const pos = POSITIVE.filter(m.hasReal).length;
  const urgent = URGENT.some(m.hasReal);
  const kind = neg > 0 ? "complaint" : pos > 0 ? "praise" : "neutral";
  return { topic: topics[0] ?? OTHER, topics: topics.length ? topics : [OTHER], kind, urgent: urgent && kind === "complaint" };
}

// "Cake" còn là bánh, nên kết quả tìm kiếm tự động phải có ngữ cảnh ngân hàng.
export function isAboutCakeBank(text) {
  const m = matcher(text);
  if (!m.has("cake")) return false;
  if (["vpbank", "ngân hàng", "bank", "ngân hàng số"].some(m.has)) return true;
  if (["bánh", "tiệm bánh", "sinh nhật", "bakery", "cupcake"].some(m.has)) return false;
  return ["app", "thẻ", "vay", "tài khoản", "chuyển khoản", "chuyển tiền", "stk", "otp", "lãi suất", "cskh", "giải ngân", "ekyc", "cic",
    "ứng dụng", "tiền gửi", "gửi tiền", "sinh lời", "tất toán", "sao kê", "nhận tiền", "mật khẩu",
    "trừ tiền", "mất tiền", "rút tiền", "nạp tiền", "hoàn tiền", "số dư", "lừa đảo", "bị lừa", "scam", "đăng nhập", "tín dụng", "tiết kiệm",
    "nhắc nợ", "đòi nợ", "nợ xấu", "tổng đài", "hotline", "napas", "sinh trắc học", "bị khóa", "bị khoá"].some(m.has);
}

export function maskPII(text) {
  return text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]")
    .replace(/(?<!\d)(?:\+?84|0)(?:[ .-]?\d){9}(?!\d)/g, "[sđt]")
    .replace(/(?<!\d)\d{4}(?:[ -]\d{4}){2,3}(?!\d)/g, "[số thẻ/tk]")
    .replace(/(?<!\d)\d{9,19}(?!\d)(?!\s*(?:đ|vnd|vnđ|đồng))/gi, "[số giấy tờ/tk]");
}

// Ảnh chụp biên lai chuyển khoản chứa tên và số tài khoản của người khác, không phải phản hồi.
export const looksLikeReceipt = (text) => /(tên người nhận|tài khoản nhận|người thụ hưởng)/i.test(text) && /(mã giao dịch|mã tham chiếu)/i.test(text);
