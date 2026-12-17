// Phần "Ứng dụng thực tế" cho mỗi bài: cách làm phổ biến trong dự án, không nói về công ty cụ thể nào.
// why: vì sao quan trọng; scene: một tình huống dự án; how: các bước đội thường làm;
// code: đoạn code hay cấu hình ngắn; mistakes: lỗi hay gặp.
export const PRACTICE = {
  'chon-kieu-id': {
    why: 'Kiểu ID được chọn một lần ở ngày đầu và rất khó đổi về sau, vì nó nằm trong khoá ngoại, URL, log, dữ liệu đã gửi cho đối tác. Chọn sai thì vài năm sau bảng lớn mới lộ ra, đúng lúc khó sửa nhất.',
    scene: 'Một hệ thống đơn hàng tách thành nhiều dịch vụ. Dịch vụ thanh toán và dịch vụ đơn hàng đều cần tự tạo ID trước khi ghi database, để gửi sự kiện đi ngay. Bảng orders dự kiến vài trăm triệu dòng.',
    how: [
      'Bảng nội bộ chỉ một database ghi: dùng BIGINT tự tăng làm khoá chính.',
      'Cần sinh ID ở ứng dụng hoặc nhiều nơi: dùng UUIDv7 hoặc ULID, lưu dạng nhị phân 16 byte chứ không lưu chuỗi 36 ký tự.',
      'Cần ID 8 byte và sinh ở nhiều máy: Snowflake, cấp mã máy qua cấu hình hoặc dịch vụ điều phối, không tự đặt tay.',
      'Mã đưa ra ngoài URL tách riêng khỏi khoá chính nếu không muốn lộ quy mô.',
    ],
    code: `-- PostgreSQL 18
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- MySQL: lưu UUID 16 byte, không lưu chuỗi
id BINARY(16) PRIMARY KEY`,
    mistakes: [
      'Lưu UUID dạng VARCHAR(36): mỗi khoá tốn 36 byte thay vì 16, mọi index phụ phình theo.',
      'Dùng UUIDv4 cho bảng ghi nhiều chỉ vì "UUID nào cũng như nhau".',
      'Tự viết Snowflake mà không xử lý đồng hồ lùi và không quản lý mã máy.',
    ],
  },
  'btree-clustered': {
    why: 'Gần như mọi câu hỏi về hiệu năng database đều quay về chuyện bao nhiêu trang phải đọc và trang đó có trong RAM không. Hiểu B-tree và buffer pool giúp bạn đoán được query nào sẽ chậm trước khi nó chậm.',
    scene: 'Bảng events ghi 2 nghìn dòng mỗi giây, đã 300 GB trong khi máy có 64 GB RAM. Đội thấy độ trễ ghi tăng dần mỗi tuần và ổ đĩa đọc nhiều dù hệ thống chủ yếu ghi.',
    how: [
      'Kiểm tra tỷ lệ đọc trượt buffer pool và cột data_free trước khi đổi gì.',
      'Đảm bảo khoá chính tăng dần để ghi dồn về trang cuối.',
      'Đặt innodb_buffer_pool_size khoảng 70 đến 80 phần trăm RAM trên máy chỉ chạy MySQL.',
      'Bảng log, sự kiện cũ: chia partition theo thời gian để xoá cả partition thay vì DELETE từng dòng.',
    ],
    code: `-- Tỷ lệ đọc trượt buffer pool
SHOW GLOBAL STATUS LIKE 'Innodb_buffer_pool_read%';

-- Bảng đang giữ bao nhiêu chỗ trống
SELECT table_name, data_free/1024/1024 AS free_mb
FROM information_schema.tables
WHERE table_schema = 'app' ORDER BY data_free DESC LIMIT 10;`,
    mistakes: [
      'Thêm RAM mà không sửa khoá ngẫu nhiên: chỉ đẩy vấn đề ra xa thêm vài tháng.',
      'Chạy OPTIMIZE TABLE giữa giờ cao điểm trên bảng lớn.',
      'Nhìn CPU để đoán database chậm, trong khi điểm nghẽn là I/O đĩa.',
    ],
  },
  'heap-vacuum': {
    why: 'Với PostgreSQL, bảng phình và VACUUM là nguyên nhân rất hay gặp của chuyện "database tự nhiên chậm" sau vài tháng chạy production. Nhiều sự cố kéo dài vì không ai nhìn vào giao dịch mở lâu.',
    scene: 'Bảng sessions cập nhật last_seen mỗi request, chỉ 2 triệu dòng mà chiếm 40 GB. Truy vấn tăng dần từ 5 mili giây lên 200 mili giây. Trong pg_stat_activity có một kết nối từ công cụ báo cáo ở trạng thái idle in transaction từ hôm qua.',
    how: [
      'Đặt idle_in_transaction_session_timeout ở cấp database để cắt kết nối treo.',
      'Bảng cập nhật nhiều: giảm autovacuum_vacuum_scale_factor riêng cho bảng đó.',
      'Đặt fillfactor khoảng 90 và tránh đánh index cột hay đổi như last_seen để được HOT update.',
      'Bảng đã phình nặng: dùng pg_repack ngoài giờ cao điểm thay vì VACUUM FULL.',
    ],
    code: `ALTER DATABASE app SET idle_in_transaction_session_timeout = '5min';

ALTER TABLE sessions SET (
  fillfactor = 90,
  autovacuum_vacuum_scale_factor = 0.02
);

-- Giao dịch mở lâu nhất
SELECT pid, state, now() - xact_start AS age, query
FROM pg_stat_activity
WHERE xact_start IS NOT NULL ORDER BY xact_start LIMIT 5;`,
    mistakes: [
      'Tắt autovacuum vì "nó làm chậm", để rồi bảng phình gấp nhiều lần.',
      'Chạy VACUUM FULL trên bảng production đang có người dùng.',
      'Đánh index cột cập nhật liên tục, làm mất HOT update.',
    ],
  },
  'index-mysql': {
    why: 'Phần lớn query chậm trong ứng dụng web là do index không khớp cách query lọc và sắp xếp. Đây là kỹ năng dùng hằng tuần, và cũng là câu hỏi phỏng vấn backend rất phổ biến.',
    scene: 'Trang "đơn hàng của tôi" chạy 30 mili giây với khách thường nhưng 2 giây với khách doanh nghiệp có hàng trăm nghìn đơn. Slow query log báo cùng một câu query, EXPLAIN có Using filesort.',
    how: [
      'Bật slow query log, lấy top query theo tổng thời gian chứ không chỉ theo lần chậm nhất.',
      'Chạy EXPLAIN với tham số của khách lớn nhất, không phải khách nhỏ.',
      'Xếp cột index: so sánh bằng trước, khoảng hoặc ORDER BY sau, thêm cột cần lấy nếu muốn covering.',
      'Tạo index online ngoài giờ cao điểm, rồi xoá index cũ đã thừa.',
    ],
    code: `-- Trước: index (user_id) -> filesort với khách lớn
ALTER TABLE orders
  ADD INDEX idx_user_created (user_id, created_at, status),
  ALGORITHM=INPLACE, LOCK=NONE;

EXPLAIN SELECT id, status, created_at FROM orders
WHERE user_id = 42 ORDER BY created_at DESC LIMIT 20;`,
    mistakes: [
      'Tạo index riêng cho từng cột rồi hy vọng MySQL tự ghép.',
      'Thử EXPLAIN với dữ liệu dev nhỏ rồi kết luận query đã ổn.',
      'Thêm index mãi không xoá, làm mỗi lần ghi tốn thêm.',
    ],
  },
  'index-postgres': {
    why: 'PostgreSQL có nhiều cách dùng index hơn MySQL, và planner tự chọn dựa trên thống kê. Biết đọc EXPLAIN (ANALYZE, BUFFERS) là cách duy nhất để biết vì sao một query lúc nhanh lúc chậm.',
    scene: 'Bảng xếp hạng game lấy top 10 người điểm cao nhất, người chưa có điểm xuống cuối. Query chạy 800 mili giây dù đã có index trên score, EXPLAIN có một nút Sort đọc hết 3 triệu dòng.',
    how: [
      'Chạy EXPLAIN (ANALYZE, BUFFERS) trên dữ liệu thật hoặc bản sao.',
      'So rows ước lượng với thực tế; lệch nhiều thì ANALYZE bảng hoặc tăng statistics cho cột.',
      'Tạo index đúng chiều sắp xếp và vị trí NULL của ORDER BY.',
      'Dùng CREATE INDEX CONCURRENTLY trên production để không khoá ghi.',
    ],
    code: `CREATE INDEX CONCURRENTLY idx_score_rank
  ON players (score DESC NULLS LAST);

-- Index-only scan cho query chỉ lấy status
CREATE INDEX CONCURRENTLY idx_orders_user
  ON orders (user_id) INCLUDE (status);

EXPLAIN (ANALYZE, BUFFERS)
SELECT id, score FROM players
ORDER BY score DESC NULLS LAST LIMIT 10;`,
    mistakes: [
      'CREATE INDEX không có CONCURRENTLY trên bảng lớn đang chạy, chặn ghi suốt lúc tạo.',
      'Chỉ dùng EXPLAIN mà không ANALYZE, nên chỉ thấy ước lượng chứ không thấy thực tế.',
      'Quên rằng CONCURRENTLY lỗi giữa chừng sẽ để lại index INVALID cần xoá đi tạo lại.',
    ],
  },
  'jwt-session': {
    why: 'Cách giữ đăng nhập quyết định bạn có khoá được tài khoản bị chiếm ngay lập tức hay không. Đây là chỗ đội bảo mật hay hỏi đầu tiên khi review hệ thống.',
    scene: 'Một khách báo tài khoản bị đăng nhập lạ. Đội hỗ trợ bấm khoá tài khoản, nhưng kẻ xấu vẫn gọi API được thêm 24 giờ vì access token JWT sống 24 giờ và không có cách thu hồi.',
    how: [
      'Web app một backend: dùng session trong Redis, cookie HttpOnly, Secure, SameSite=Lax.',
      'Nhiều dịch vụ cần tự kiểm danh tính: JWT ký bằng khoá bất đối xứng, access token 5 đến 15 phút.',
      'Refresh token lưu ở server, xoay vòng mỗi lần dùng, thu hồi khi đổi mật khẩu hay khoá tài khoản.',
      'Viết test tự động: đăng xuất rồi gửi lại token cũ phải bị từ chối.',
    ],
    code: `// Session cookie
res.cookie('sid', sessionId, {
  httpOnly: true, secure: true, sameSite: 'lax', maxAge: 7 * 24 * 3600e3,
});

// Kiểm JWT: cố định thuật toán và hạn
jwt.verify(token, PUBLIC_KEY, { algorithms: ['RS256'], maxAge: '15m' });`,
    mistakes: [
      'Lưu JWT trong localStorage, mã độc XSS đọc được ngay.',
      'Để email, quyền admin hay dữ liệu nhạy cảm trong phần nội dung token.',
      'Access token sống nhiều ngày "cho người dùng đỡ phải đăng nhập lại".',
    ],
  },
  'id-tren-url': {
    why: 'IDOR là lỗi rất phổ biến trong các đợt kiểm thử bảo mật API, vì chỉ cần sửa một con số trên URL. Một lỗi như vậy có thể làm lộ dữ liệu của toàn bộ khách hàng.',
    scene: 'App giao hàng có API GET /orders/:id. Một khách đổi ID trong app và xem được địa chỉ, số điện thoại của khách khác. Cùng tuần đó, có người chạy script gọi các ID không tồn tại làm database chính quá tải.',
    how: [
      'Mọi truy vấn dữ liệu của người dùng đi qua một hàm hoặc lớp truy cập luôn lọc theo chủ sở hữu.',
      'Sai chủ hay không tồn tại đều trả 404.',
      'URL công khai dùng mã ngoài khó đoán; khoá chính bên trong vẫn là BIGINT.',
      'Giới hạn tốc độ theo người dùng và IP; endpoint tra cứu công khai có thể thêm Bloom filter.',
    ],
    code: `// Một hàm dùng chung, không endpoint nào tự viết query riêng
async function findOrderForUser(orderId, userId) {
  const row = await db.one(
    'SELECT * FROM orders WHERE id = $1 AND user_id = $2', [orderId, userId]);
  if (!row) throw new NotFound(); // 404 cho cả hai trường hợp
  return row;
}

// Test bắt buộc
test('A không xem được đơn của B', async () => {
  expect((await as(userA).get('/orders/' + orderOfB)).status).toBe(404);
});`,
    mistakes: [
      'Kiểm quyền ở giao diện, còn API trả mọi thứ cho ai đã đăng nhập.',
      'Đổi sang UUID rồi coi như đã sửa xong IDOR.',
      'Trả 403 cho đơn của người khác và 404 cho đơn không tồn tại, vô tình xác nhận đơn có thật.',
    ],
  },
  'sync-sang-async': {
    why: 'Mọi hệ thống lớn dần đều có việc dài: xuất báo cáo, gửi email hàng loạt, xử lý ảnh, gọi đối tác chậm. Làm đúng job nền ngay từ đầu tránh được cả loạt sự cố timeout và chạy trùng.',
    scene: 'Tính năng xuất báo cáo doanh thu chạy trong request. Cuối tháng kế toán cả công ty cùng bấm xuất, load balancer cắt kết nối, mọi người bấm lại, pool kết nối database cạn và cả trang admin sập.',
    how: [
      'API ghi job và trả 202 kèm job_id; giao diện hỏi trạng thái vài giây một lần.',
      'Dùng thư viện hàng đợi có sẵn nếu đã có trong stack, hoặc bảng jobs với SKIP LOCKED nếu muốn đơn giản.',
      'Worker gửi heartbeat, lưu checkpoint; reaper trả việc mất chủ về hàng đợi.',
      'Giới hạn số lần thử, chờ lâu dần, quá giới hạn thì failed và báo người dùng.',
    ],
    code: `-- Lấy một việc, không trùng giữa các worker
UPDATE jobs SET status = 'running', heartbeat = now()
WHERE id = (
  SELECT id FROM jobs WHERE status = 'pending'
  ORDER BY created_at
  FOR UPDATE SKIP LOCKED LIMIT 1
)
RETURNING *;

-- Reaper chạy mỗi phút
UPDATE jobs SET status = 'pending', attempts = attempts + 1
WHERE status = 'running' AND heartbeat < now() - interval '2 minutes';`,
    mistakes: [
      'Chỉ tăng timeout của load balancer lên 10 phút thay vì đưa việc ra job nền.',
      'Không có reaper, việc kẹt ở running sau mỗi lần deploy.',
      'Gửi email hay trừ tiền trong job mà không idempotent.',
    ],
  },
  'export-5-trieu-dong': {
    why: 'Xuất dữ liệu lớn là yêu cầu gần như chắc chắn sẽ đến: kế toán, đối soát, gửi đối tác, chuyển hệ thống. Làm sai thì hoặc worker hết RAM, hoặc file thiếu dòng mà không ai phát hiện.',
    scene: 'Đối tác cần file giao dịch cả năm, khoảng 5 triệu dòng. Bản đầu dùng OFFSET chạy 3 tiếng và lệch tổng tiền so với hệ thống vì có giao dịch bị huỷ trong lúc chạy.',
    how: [
      'Chạy trong job nền, đọc từ replica.',
      'Phân trang keyset trên cột duy nhất có index, hoặc cặp (created_at, id).',
      'Stream: đọc lô nào ghi lô đó, upload lên kho lưu trữ theo từng phần.',
      'Ghi xong lô mới lưu checkpoint; cuối cùng đối chiếu số dòng và tổng tiền với database.',
    ],
    code: `-- Lô tiếp theo theo cặp cột
SELECT id, created_at, amount FROM payments
WHERE (created_at, id) > (:last_created, :last_id)
ORDER BY created_at, id
LIMIT 5000;

-- Đối chiếu sau khi xuất
SELECT count(*), sum(amount) FROM payments
WHERE created_at >= '2026-01-01' AND created_at < '2027-01-01';`,
    mistakes: [
      'Dùng ORM lấy cả danh sách rồi mới ghi file.',
      'Phân trang OFFSET cho dữ liệu đang thay đổi.',
      'Không đối chiếu số dòng và tổng tiền, file thiếu mà không ai biết.',
    ],
  },
  'kafka-broker': {
    why: 'Kafka thường nằm giữa nhiều dịch vụ quan trọng. Cấu hình bản sao sai thì có thể mất dữ liệu mà không có lỗi nào, và chỉ phát hiện khi đối soát.',
    scene: 'Topic payments để replication factor 3 nhưng min.insync.replicas mặc định 1. Trong một đợt bảo trì, hai broker tạm rời ISR, rồi đúng lúc đó leader hỏng ổ đĩa. Vài phút giao dịch đã báo thành công cho producer nhưng biến mất.',
    how: [
      'Topic quan trọng: replication factor 3, min.insync.replicas 2, producer acks=all.',
      'Giữ unclean.leader.election.enable=false.',
      'Đặt cảnh báo UnderReplicatedPartitions và UnderMinIsrPartitionCount lớn hơn 0.',
      'Đặt retention theo thời gian consumer chậm nhất có thể dừng, cộng thêm khoảng dự phòng.',
    ],
    code: `kafka-topics.sh --create --topic payments \\
  --partitions 12 --replication-factor 3 \\
  --config min.insync.replicas=2 \\
  --config retention.ms=1209600000   # 14 ngày

# Topic trạng thái, giữ bản mới nhất của mỗi key
kafka-topics.sh --create --topic order-state \\
  --config cleanup.policy=compact`,
    mistakes: [
      'acks=all nhưng quên min.insync.replicas, an toàn chỉ trên giấy.',
      'Coi lỗi NotEnoughReplicas là Kafka hỏng rồi hạ cấu hình xuống cho "chạy được".',
      'Retention ngắn hơn thời gian một consumer có thể dừng khi bảo trì.',
    ],
  },
  'kafka-producer': {
    why: 'Producer cấu hình sai sinh ra sự kiện trùng, sai thứ tự hoặc mất sự kiện, và lỗi chỉ lộ ra ở dịch vụ phía sau, rất khó truy ngược.',
    scene: 'Dịch vụ đơn hàng ghi đơn vào database rồi gửi sự kiện order_paid. Một lần deploy giữa giờ cao điểm làm ứng dụng tắt đúng giữa hai bước, vài chục đơn đã trả tiền nhưng kho không bao giờ nhận được sự kiện để xuất hàng.',
    how: [
      'Dùng mã đối tượng làm key khi các sự kiện của nó cần đúng thứ tự.',
      'Giữ acks=all và enable.idempotence=true, kiểm tra cấu hình thật khi chạy.',
      'Tránh ghi hai nơi: outbox table cùng transaction với dữ liệu, hoặc CDC như Debezium.',
      'Phía consumer vẫn xử lý trùng được, vì đảm bảo ở producer không phủ hết mọi đường lỗi.',
    ],
    code: `acks=all
enable.idempotence=true
linger.ms=10
batch.size=65536
compression.type=lz4

-- Outbox: ghi cùng transaction với đơn hàng
BEGIN;
UPDATE orders SET status = 'paid' WHERE id = 42;
INSERT INTO outbox (aggregate_id, type, payload)
VALUES (42, 'order_paid', '{...}');
COMMIT;`,
    mistakes: [
      'Gọi send rồi không kiểm kết quả, cũng không flush trước khi tắt ứng dụng.',
      'Không đặt key, rồi ngạc nhiên vì sự kiện của cùng một đơn bị đảo thứ tự.',
      'Ghi đè acks=1 để "nhanh hơn" cho dữ liệu tiền bạc.',
    ],
  },
  'kafka-work-queue': {
    why: 'Nhiều đội dùng Kafka làm hàng đợi việc vì đã có sẵn. Không hiểu cách chia partition và rebalance thì sẽ gặp việc bị kẹt, xử lý trùng và nhóm worker dừng liên tục.',
    scene: 'Topic send-email có 6 partition. Nhà cung cấp email chậm, mỗi lần poll lấy 500 việc, worker vượt quá 5 phút, bị rebalance liên tục. Khách nhận email trùng, còn lag một partition tăng lên hàng trăm nghìn.',
    how: [
      'Tạo topic với số partition đủ cho số worker tối đa dự kiến.',
      'Giảm max.poll.records, đặt timeout cho lời gọi ra ngoài, commit sau khi xử lý xong.',
      'Dùng cooperative-sticky để rebalance không dừng cả nhóm.',
      'Việc không cần thứ tự và cần co giãn nhiều: cân nhắc share group từ Kafka 4.2, hoặc một hàng đợi chuyên dụng.',
    ],
    code: `max.poll.records=20
max.poll.interval.ms=300000
enable.auto.commit=false
partition.assignment.strategy=\\
  org.apache.kafka.clients.consumer.CooperativeStickyAssignor

-- Chống gửi trùng: ghi mã việc trước khi gửi
INSERT INTO sent_emails (job_id) VALUES (:id)
ON CONFLICT DO NOTHING;  -- 0 dòng thì bỏ qua`,
    mistakes: [
      'Bật thêm worker mà không thêm partition, worker mới chỉ ngồi chơi.',
      'Tăng max.poll.interval.ms lên hàng giờ để che việc treo.',
      'Không xử lý trùng vì nghĩ Kafka giao mỗi việc đúng một lần.',
    ],
  },
};
