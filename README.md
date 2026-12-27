# Voice Radar

Dự án cá nhân: mỗi sáng tự gom bài viết công khai của khách hàng về một ngân hàng số, phân loại, rồi hiển thị trên một trang web có mật khẩu.

Không cần cài gì lên máy. Mọi thứ chạy trên GitHub.

## Cài đặt (làm một lần, khoảng 15 phút)

### 1. Tạo repo

1. Đăng nhập GitHub cá nhân, bấm **New repository**.
2. Đặt tên `voice-radar`, chọn **Public**, bấm **Create repository**. GitHub Pages miễn phí chỉ chạy với repo public. Bài viết thu thập được đã mã hóa bằng mật khẩu nên người khác không đọc được.
3. Bấm **uploading an existing file**, kéo toàn bộ nội dung **bên trong** thư mục này vào, gồm cả thư mục `.github`, rồi bấm **Commit changes**.

Trên Mac, bấm `Cmd + Shift + .` để hiện thư mục `.github`. Nếu không tải thư mục này lên được: bấm **Add file > Create new file**, đặt tên `.github/workflows/daily.yml` rồi dán nội dung file vào.

### 2. Lấy khóa tìm kiếm miễn phí

Đăng ký tại [app.tavily.com](https://app.tavily.com), chép API key. Gói miễn phí có 1.000 lượt mỗi tháng, không cần thẻ. Công cụ dùng 30 lượt mỗi lần chạy, nên mỗi tháng chỉ dư cho khoảng 2 lần chạy tay.

### 3. Thêm secret

Trong repo, vào **Settings > Secrets and variables > Actions > New repository secret**, thêm:

| Tên | Giá trị |
|---|---|
| `SITE_PASSWORD` | Mật khẩu mở trang, ít nhất 16 ký tự. Nên dùng một câu dài, ngẫu nhiên, không dùng lại ở nơi khác |
| `TAVILY_API_KEY` | Khóa ở bước 2 |

### 4. Bật trang web

Vào **Settings > Pages**, mục **Source** chọn **GitHub Actions**.

### 5. Chạy lần đầu

Vào **Actions > Thu thập hằng ngày > Run workflow**. Khi hiện dấu xanh, mở `https://TEN-GITHUB.github.io/voice-radar/` và nhập mật khẩu.

Từ đó công cụ tự chạy lúc 07:40 giờ Việt Nam mỗi ngày. GitHub đôi khi khởi động trễ, nên lịch được đặt sớm hơn 8:00 một chút.

## Dữ liệu lấy từ đâu

| Nguồn | Cách lấy | Cần gì |
|---|---|---|
| App Store | RSS đánh giá công khai của Apple | Không |
| Threads và diễn đàn (Voz, OtoFun, Tinh tế, Webtretho, Reddit) | Bài đã được máy tìm kiếm index, qua Tavily | `TAVILY_API_KEY` |
| Threads đầy đủ hơn (tùy chọn) | API chính thức của Meta, kết quả TOP | `THREADS_TOKEN` |

Công cụ không tự truy cập hay cào trang Threads. Vì vậy phần Threads **không đầy đủ và có thể đến trễ** so với lúc đăng. Group Facebook và Google Play không nằm trong phạm vi.

### Từ khóa

`src/keywords.mjs` ghép 12 cách gọi thương hiệu với 93 vấn đề, thành 290 từ khóa. Mỗi từ khóa có tối đa 6 cách viết (thường, HOA, Viết Hoa, có dấu, không dấu), tổng cộng 1.608.

- Threads API chạy cả 1.608 cách viết mỗi ngày.
- Máy tìm kiếm không phân biệt hoa thường, nên chỉ chạy từ khóa khác nghĩa. Từ khóa thương hiệu chạy mỗi ngày, 93 vấn đề xoay vòng trong khoảng 6 ngày.

### Thêm Threads API (tùy chọn)

Tạo app tại [developers.facebook.com](https://developers.facebook.com) với use case Threads API, xin quyền `threads_keyword_search`, rồi lưu token dài hạn vào secret `THREADS_TOKEN`. Khi chưa qua App Review, API chỉ tìm trong bài của chính bạn. Token có hạn 60 ngày.

Khi nộp App Review, khai đúng bạn là ai, làm việc ở đâu và dùng dữ liệu để làm gì.

## Trang web có gì

- Số bài, số và tỷ lệ phàn nàn, số bài khẩn
- Tóm tắt tự động: chủ đề bị phàn nàn nhiều nhất, thay đổi so với kỳ trước, chủ đề tăng đột biến
- Biểu đồ theo ngày, tuần hoặc tháng. Bấm vào cột để xem riêng khoảng đó
- Phân bổ theo chủ đề và theo nguồn. Bấm để lọc
- Lọc theo thời gian, nguồn, chủ đề, loại, chữ trong bài
- Nội dung từng bài kèm link về bài gốc, tải CSV

Một bài có thể thuộc nhiều chủ đề, nên tổng phần trăm theo chủ đề có thể vượt 100%.

## Chỉnh sửa

| Muốn đổi | Sửa ở |
|---|---|
| Giờ chạy | `cron` trong `.github/workflows/daily.yml`, tính theo giờ UTC (giờ Việt Nam trừ 7) |
| Từ khóa tìm kiếm | `src/keywords.mjs` |
| Cách phân loại, chủ đề | `site/analyze.js` |
| Bật tắt nguồn, số lượt mỗi ngày, thời gian giữ dữ liệu | `config.json` |

Phân loại dựa trên từ khóa nên sẽ sai với câu mỉa mai hay tiếng lóng. Hãy đọc lại bài gốc trước khi kết luận.

Xem thử với dữ liệu giả trên máy có Node 22: `npm run demo`, `npm run serve`, mật khẩu `demo-demo-demo-demo`.

## Khi có lỗi

- **Workflow đỏ:** bấm vào lần chạy, mở bước **Thu thập** để xem lý do.
- **Trang báo thiếu dữ liệu:** mở mục **Tình trạng nguồn dữ liệu** ở cuối trang.
- **Quên hoặc đổi mật khẩu:** xóa nhánh `data` trong repo rồi chạy lại. Dữ liệu cũ sẽ mất.
- **GitHub báo đã tắt lịch chạy vì repo không hoạt động:** vào **Actions** và bấm bật lại.

## Dữ liệu cá nhân

- Số điện thoại, email, số thẻ và số giấy tờ được che. Ảnh chụp biên lai chuyển khoản bị bỏ qua.
- Tên trong nội dung bài và username trong link Threads vẫn còn, nên đây vẫn có thể là dữ liệu cá nhân. Không chia sẻ mật khẩu rộng rãi, không đăng lại bài của người khác.
- Bài quá 365 ngày tự bị xóa.
- Chỉ dùng dữ liệu công khai. Không đưa dữ liệu nội bộ của bất kỳ công ty nào vào repo này.
