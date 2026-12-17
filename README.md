# Backend Internal, xem tận mắt

Trang tự học các chủ đề backend "bên dưới" (cơ sở dữ liệu, bảo mật API, xử lý nền, Kafka). Mỗi bài là một mô hình isometric động chạy như một đoạn video, có trình phát riêng, có thuyết minh tiếng Việt, hiệu ứng âm thanh, phần ghi nhớ, đoạn code để thử và câu hỏi kiểm tra.

Danh sách chủ đề lấy theo dàn ý bài viết [Backend Internal: kiến thức phỏng vấn và production mà 2 năm đi làm chưa chắc dạy bạn](https://zemit.substack.com/p/backend-internal-kien-thuc-phong) của ZemIT. Nội dung bài học được viết lại bằng lời riêng từ kiến thức chung và tài liệu chính thức, không chép từ bài viết trả phí.

## Chạy trên máy

```bash
npm install
npm run dev      # mở http://localhost:5173
npm run build    # bản build nằm trong dist/
npm run preview  # xem thử bản build
```

Cần Node 18 trở lên.

## Các bài đã có (12 bài, 99 cảnh)

**Cơ sở dữ liệu:** chọn kiểu ID, B-tree và clustered index, heap và VACUUM, index trong MySQL, index trong PostgreSQL.
**Bảo mật và API:** JWT hay session, để ID trên URL có sao không.
**Xử lý nền:** chuyển từ đồng bộ sang bất đồng bộ, export 5 triệu dòng.
**Kafka:** broker và partition, producer, Kafka làm work queue.

Trang có 3 lộ trình gợi ý: Mới ra trường, Đi làm 1–2 năm, Muốn hiểu bên dưới. Tiến độ lưu trong trình duyệt (localStorage).

## Trình phát bài học

Mỗi bài có thanh thời gian chia theo cảnh (rê chuột để xem tên cảnh, kéo để tua), phát/dừng, cảnh trước/sau, âm lượng, tốc độ 0,75×–2×, phụ đề, toàn màn hình. Địa chỉ dạng `#/jwt-session/3` mở thẳng cảnh 3 của bài.

Phím tắt: Space/K phát hoặc dừng, ← → đổi cảnh, J/L lùi hoặc tới 5 giây, 1–9 nhảy tới cảnh, M tắt tiếng, C phụ đề, F toàn màn hình, < > đổi tốc độ, ? xem bảng phím, Ctrl K tìm bài.

## Giọng đọc ElevenLabs

Trang ưu tiên file thuyết minh tạo sẵn bằng ElevenLabs (giọng nam tiếng Việt, mặc định "Huy Le", mô hình `eleven_flash_v2_5`). Cảnh nào chưa có file thì trang dùng giọng tiếng Việt của trình duyệt, không có thì chỉ chạy phụ đề.

Khoá API **không** nằm trong code hay trên trình duyệt; script đọc nó từ biến môi trường `ELEVENLABS_API_KEY` (trên GitHub là secret cùng tên).

**Tự động:** `voice.config.json` liệt kê các bài đã chốt lời trong `ready`. Mỗi lần đẩy lên `main` có đổi lời trong `src/data/`, đổi file này hoặc script, workflow "Tạo giọng đọc" chạy, chỉ tạo lại những cảnh của bài trong `ready` mà lời đã đổi (so bằng mã băm), rồi lưu `public/audio` vào repo để Vercel deploy lại. Bài chưa có trong `ready` thì không tốn credit.

```bash
npm run voice:dry                                   # đếm ký tự, không cần khoá
node scripts/voice.mjs --from-config --dry          # đếm riêng các bài trong ready
ELEVENLABS_API_KEY=... node scripts/voice.mjs --from-config   # tạo trên máy
ELEVENLABS_API_KEY=... npm run voice -- --list-voices        # xem giọng nam tiếng Việt khác
```

Muốn chạy tay trên GitHub: tab Actions → "Tạo giọng đọc" → Run workflow (có thể nhập mô hình và danh sách bài).

Giọng trình duyệt: Microsoft Edge thường có sẵn giọng tiếng Việt; trên Windows, macOS, Android có thể cài thêm trong phần cài đặt ngôn ngữ và giọng nói.

## Cấu trúc

- `src/engine/`: bộ vẽ isometric bằng SVG (chạy cả trên máy không có WebGL), âm thanh (Web Audio), giọng đọc
- `src/data/`: nội dung bài học, tên từng cảnh, lộ trình, danh sách sắp có
- `src/components/`: khung trang, thanh bên, ô tìm kiếm, trang chủ, trang bài học và trình phát
- `scripts/voice.mjs`: tạo giọng đọc ElevenLabs
