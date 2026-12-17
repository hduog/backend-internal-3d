# Backend Internal, xem tận mắt

Trang tự học các chủ đề backend "bên dưới" (cơ sở dữ liệu, bảo mật API, xử lý nền, Kafka). Mỗi bài là một cảnh 3D động có thuyết minh tiếng Việt, hiệu ứng âm thanh, phần ghi nhớ, đoạn code để thử và câu hỏi kiểm tra.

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

## Thuyết minh

Giọng đọc dùng Web Speech API của trình duyệt, chỉ chọn giọng tiếng Việt. Nếu máy chưa có giọng tiếng Việt, bài vẫn chạy với phụ đề tự chuyển cảnh. Microsoft Edge thường có sẵn giọng tiếng Việt; trên Windows, macOS, Android có thể cài thêm trong phần cài đặt ngôn ngữ và giọng nói.

Phím tắt: Space hoặc K để phát hoặc dừng, mũi tên trái phải để chuyển cảnh.

## Cấu trúc

- `src/engine/`: bộ vẽ 3D (three.js), âm thanh (Web Audio), thuyết minh
- `src/data/`: nội dung bài học, lộ trình, danh sách sắp có
- `src/components/`: trang chủ, trang bài học, khung 3D
