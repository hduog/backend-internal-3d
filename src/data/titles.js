// Tên ngắn của từng cảnh, dùng cho thanh cảnh và mốc trên thanh thời gian
export const TITLES = {
  'chon-kieu-id': ['Trang dữ liệu', 'ID tự tăng', 'Mở trang mới', 'UUID ngẫu nhiên', 'Page split', 'Khoá 16 byte', 'Snowflake', 'Rủi ro Snowflake', 'UUIDv7 và ULID', 'Tóm lại'],
  'btree-clustered': ['Cây B-tree', 'Tìm id 250', 'Clustered index', 'Buffer pool', 'Ghi tuần tự', 'Ghi ngẫu nhiên', 'Tách trang', 'Change buffer', 'Phân mảnh'],
  'heap-vacuum': ['Heap', 'CTID', 'Index trỏ CTID', 'UPDATE tạo bản mới', 'HOT update', 'Bloat', 'VACUUM', 'Giao dịch dài', 'Visibility map', 'Index-only scan'],
  'index-mysql': ['Index ghép', 'Lọc bằng', 'Lọc khoảng', 'Filesort', 'Quay về bảng', 'Covering index', 'Index Condition Pushdown', 'Skip scan', 'Đọc EXPLAIN'],
  'index-postgres': ['Ba cách quét', 'Index scan', 'Bitmap index scan', 'Bitmap heap scan', 'INCLUDE', 'NULL ở cuối', 'DESC NULLS LAST', 'EXPLAIN ANALYZE'],
  'jwt-session': ['Session', 'Tra session', 'JWT', 'Kiểm chữ ký', 'Khó thu hồi', 'Refresh token', 'Danh sách chặn', 'Kết luận'],
  'id-tren-url': ['ID lộ ra', 'IDOR', 'Lọc theo chủ', 'Enumeration', 'Mã khó đoán', 'Cache penetration', 'Chặn penetration'],
  'sync-sang-async': ['Request nặng', 'Bảng jobs', 'SKIP LOCKED', 'Heartbeat', 'Reaper', 'Checkpoint', 'Hỏi trạng thái', 'Idempotent'],
  'export-5-trieu-dong': ['Dồn vào RAM', 'OFFSET chậm', 'Keyset', 'Stream', 'Checkpoint', 'Chạy tiếp', 'Job nền và replica'],
  'kafka-broker': ['Partition là log', 'Page cache', 'Ghi tuần tự', 'Zero-copy', 'Leader và ISR', 'acks=all', 'Tụt khỏi ISR', 'Retention'],
  'kafka-producer': ['Serializer', 'Có key', 'Không có key', 'Accumulator', 'Sender', 'In-flight', 'Idempotence', 'CDC'],
  'kafka-work-queue': ['Consumer group', 'Giới hạn song song', 'Offset', 'Poll quá lâu', 'Cooperative', 'Share group', 'Xác nhận từng tin'],
};
