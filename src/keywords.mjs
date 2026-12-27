// Sinh từ khóa: tên thương hiệu x vấn đề x cách viết (thường, HOA, Viết Hoa, có dấu, không dấu).
// Nhóm đứng trước được ưu tiên: app, chuyển tiền, tài khoản, tiền gửi rồi mới tới vay và thẻ.
export const BRANDS = [
  "cake", "app cake", "cake vpbank", "cake by vpbank", "cakebyvpbank", "ngân hàng cake", "ngân hàng số cake",
  "cake bank", "cake digital bank", "bank cake", "cskh cake", "ứng dụng cake",
];
export const ISSUES = [
  // App
  "lỗi", "lỗi app", "bị lỗi", "lag", "văng app", "không vào được", "không mở được", "bảo trì", "cập nhật", "sập", "treo", "đăng nhập", "không đăng nhập được",
  "otp", "không nhận được otp", "quên mật khẩu", "đổi điện thoại", "đổi số điện thoại", "sinh trắc học", "xác thực khuôn mặt", "nfc", "ekyc",
  // Chuyển tiền
  "chuyển tiền", "chuyển khoản", "ck", "chuyển tiền lỗi", "chuyển khoản lỗi", "không nhận được tiền", "chưa nhận được tiền", "treo tiền", "giam tiền",
  "trừ tiền", "tự trừ tiền", "mất tiền", "chuyển nhầm", "hạn mức chuyển tiền", "qr", "quét mã", "napas", "giao dịch lỗi", "hoàn tiền",
  // Tài khoản thanh toán
  "tài khoản", "mở tài khoản", "khóa tài khoản", "bị khóa", "phong tỏa", "số dư", "sao kê", "rút tiền", "nạp tiền", "xóa tài khoản", "biến động số dư",
  // Tiền gửi
  "tiền gửi", "gửi tiền", "tiết kiệm", "gửi tiết kiệm", "lãi suất", "tất toán", "đáo hạn", "rút trước hạn", "mất lãi", "gửi góp", "tích lũy", "có an toàn không", "có uy tín không",
  // Trải nghiệm chung
  "lừa đảo", "phốt", "bóc phốt", "tệ", "chán", "thất vọng", "khiếu nại", "cskh", "tổng đài", "hotline", "không hỗ trợ", "phí", "thu phí", "review", "có nên dùng", "ai dùng", "cẩn thận",
  // Vay và thẻ (ưu tiên sau)
  "vay", "vay tiền", "nhắc nợ", "đòi nợ", "nợ xấu", "giải ngân", "thẻ", "thẻ tín dụng", "mở thẻ", "hạn mức thẻ", "phí thường niên",
];

const strip = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D");
const title = (s) => s.replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

export function baseKeywords() {
  return [...new Set([...BRANDS, ...ISSUES.map((i) => `cake ${i}`), ...ISSUES.map((i) => `${i} cake`), ...ISSUES.map((i) => `cake vpbank ${i}`)])];
}

// Mọi cách viết, xếp để cách viết phổ biến của tất cả từ khóa được chạy trước.
export function allVariants(limit = Infinity) {
  const base = baseKeywords();
  const forms = [(s) => s, strip, (s) => s.toUpperCase(), title, (s) => strip(s).toUpperCase(), (s) => title(strip(s))];
  return [...new Set(forms.flatMap((f) => base.map(f)))].slice(0, limit);
}

// Máy tìm kiếm không phân biệt hoa thường, nên chỉ xoay vòng từ khóa khác nghĩa.
// Từ khóa thương hiệu chạy mỗi ngày, phần còn lại chia đều cho các ngày.
export function dailyRotation(count, dayIndex, daily = BRANDS.slice(1, 7)) {
  const always = daily.slice(0, count);
  const pool = ISSUES.map((i) => `cake vpbank ${i}`);
  const n = Math.min(count - always.length, pool.length);
  return [...always, ...Array.from({ length: n }, (_, k) => pool[(dayIndex * n + k) % pool.length])];
}
