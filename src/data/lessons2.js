// Nhóm bài Bảo mật & API, Xử lý nền, Kafka (7 bài)
const B = (id, p, d, c, t, o = 1) => ({ id, s: 'box', p, d, c, t, o });
const Y = (id, p, d, c, t, o = 1) => ({ id, s: 'cyl', p, d, c, t, o });

export const moreLessons = [
  {
    id: 'jwt-session',
    m: 'sec',
    title: 'JWT hay session',
    sub: 'Lưu trạng thái ở đâu, thu hồi đăng nhập thế nào, và Redis giúp gì.',
    min: 8,
    map: [-1, -2.6, 1.1],
    ext: [16, 9],
    objs: [
      B('br', [-5.5, 0, 0], [2.2, 1.4, 1.6], 'paper', 'trình duyệt'),
      B('sv', [0, 0, 0], [2.4, 1.6, 2], 'ink', 'API server'),
      Y('rd', [5, 0, -2], [1.8, 1, 1.8], 'red', 'Redis'),
      Y('db', [5, 0, 2], [1.8, 1.2, 1.8], 'blue', 'database'),
      B('ck', [-5.5, 1.4, 0], [1.4, 0.15, 0.9], 'sand', 'cookie: sid=8f3a…', 0),
      B('jw', [-5.5, 1.4, 0], [1.6, 0.15, 1], 'mag', 'JWT: user 42 · hạn 15 phút', 0),
    ],
    steps: [
      {
        say: 'Session: đăng nhập xong, server tạo một mã session ngẫu nhiên, lưu thông tin vào kho phía server, rồi gửi mã đó cho trình duyệt qua cookie.',
        set: { ck: { o: 1 } },
        go: [['br', 'sv', 'mag', 'đăng nhập'], ['sv', 'rd', 'red', 'lưu session'], ['sv', 'br', 'sand', 'sid']],
      },
      {
        say: 'Mỗi request, server tra mã session trong kho. Muốn đăng xuất hay khoá tài khoản thì xoá session đi, có hiệu lực ngay lập tức.',
        go: [['br', 'sv', 'sand', 'sid'], ['sv', 'rd', 'red', 'tra sid']],
      },
      {
        say: 'JWT: server ký một token chứa sẵn user id và hạn dùng. Server chỉ cần kiểm chữ ký, không cần tra kho.',
        set: { ck: { o: 0 }, jw: { o: 1 } },
        go: [['sv', 'br', 'mag', 'JWT đã ký']],
      },
      {
        say: 'Mỗi request gửi kèm token. Server kiểm chữ ký và hạn dùng là xong, không gọi Redis hay database.',
        set: { sv: { t: 'API: chỉ kiểm chữ ký' } },
        go: [['br', 'sv', 'mag', 'Bearer JWT']],
      },
      {
        say: 'Cái giá phải trả: token đã phát thì vẫn dùng được tới khi hết hạn. Người dùng đổi mật khẩu, hay token bị lộ, server không thu hồi được nếu không lưu gì cả.',
        set: { jw: { c: 'red', t: 'JWT bị lộ · vẫn còn hạn' } },
        fx: 'err',
      },
      {
        say: 'Cách hay dùng: access token sống ngắn, khoảng 5 đến 15 phút, kèm refresh token lưu phía server để cấp token mới và thu hồi được.',
        set: { jw: { c: 'mag', t: 'access token · 10 phút' }, db: { t: 'database: refresh token' } },
        go: [['sv', 'db', 'blue', 'lưu refresh token']],
      },
      {
        say: 'Hoặc giữ danh sách chặn trong Redis: lưu mã jti của token bị thu hồi, với thời hạn đúng bằng thời gian còn lại của token. Nhưng như thế mỗi request lại phải tra kho, gần giống session.',
        set: { rd: { t: 'Redis: jti bị thu hồi (có TTL)' } },
        go: [['br', 'sv', 'mag', 'JWT'], ['sv', 'rd', 'red', 'jti bị chặn?']],
      },
      {
        say: 'Kết luận: một ứng dụng web thông thường thì session đơn giản và dễ thu hồi hơn. JWT hợp khi nhiều dịch vụ cần tự kiểm tra danh tính mà không phải gọi về một chỗ.',
        fx: 'ding',
      },
    ],
    keys: [
      'Session: trạng thái ở server, thu hồi tức thì.',
      'JWT: tự kiểm được, nhưng khó thu hồi trước khi hết hạn.',
      'Access token ngắn hạn + refresh token lưu server là cách phổ biến.',
      'Blocklist trong Redis dùng TTL bằng thời gian còn lại của token.',
    ],
    code: `// Thu hồi JWT: TTL bằng thời gian còn lại của token
await redis.set(\`revoked:\${jti}\`, '1', { EX: exp - nowSeconds });

// Mỗi request
if (await redis.exists(\`revoked:\${jti}\`)) {
  return res.status(401).end();
}`,
    quiz: [
      {
        q: 'Điểm yếu lớn nhất của JWT không lưu trạng thái là gì?',
        a: ['Khó thu hồi trước khi hết hạn', 'Không ký được', 'Không chứa được user id'],
        k: 0,
        why: 'Server không lưu gì nên không có chỗ để đánh dấu token bị huỷ.',
      },
      {
        q: 'Vì sao TTL của khoá thu hồi trong Redis nên bằng thời gian còn lại của token?',
        a: ['Để Redis tự dọn khi token đằng nào cũng hết hạn', 'Để token sống lâu hơn', 'Để mã hoá mật khẩu'],
        k: 0,
        why: 'Sau khi token hết hạn thì không cần nhớ nó nữa.',
      },
    ],
  },

  {
    id: 'id-tren-url',
    m: 'sec',
    title: 'ID trên URL: IDOR, enumeration, cache penetration',
    sub: 'Ba lỗi hay gặp khi lộ ID trong đường dẫn, và cách chặn từng lỗi.',
    min: 8,
    map: [1, -1.6, 0.9],
    ext: [16, 9],
    objs: [
      B('us', [-5.6, 0, -1.6], [2, 1.2, 1.4], 'paper', 'người dùng A'),
      B('at', [-5.6, 0, 1.9], [2, 1.2, 1.4], 'red', 'kẻ dò ID', 0),
      B('api', [-0.6, 0, 0], [2.4, 1.6, 2], 'ink', 'API /orders/:id'),
      Y('ca', [4.4, 0, -2], [1.8, 0.8, 1.8], 'teal', 'cache'),
      Y('db', [4.4, 0, 1.8], [1.8, 1.2, 1.8], 'blue', 'database'),
      B('bf', [1.9, 0, -3.5], [1.8, 0.6, 1], 'mag', 'Bloom filter', 0),
    ],
    steps: [
      {
        say: 'Đường dẫn orders 1001 để lộ ID tự tăng. Người dùng A xem đơn của mình, và thấy ngay con số.',
        go: [['us', 'api', 'mag', '/orders/1001'], ['api', 'us', 'teal', 'đơn của A']],
      },
      {
        say: 'Thử đổi thành 1002. Nếu API chỉ kiểm tra đã đăng nhập, mà quên kiểm tra đơn đó có thuộc về A không, A sẽ xem được đơn của người khác. Đó là lỗi IDOR.',
        set: { api: { t: 'API: chỉ kiểm đăng nhập' } },
        go: [['us', 'api', 'mag', '/orders/1002'], ['api', 'db', 'blue'], ['db', 'us', 'red', 'đơn của B!']],
        fx: 'err',
      },
      {
        say: 'Sửa đúng chỗ: mọi truy vấn phải lọc theo chủ sở hữu, kiểu id bằng tham số và user_id bằng người đang đăng nhập. Không khớp thì trả 404. Lỗi nằm ở phân quyền, không phải ở kiểu ID.',
        set: { api: { c: 'teal', t: 'API: id = ? AND user_id = ?' } },
        go: [['us', 'api', 'mag', '/orders/1002'], ['api', 'us', 'gray', '404']],
        fx: 'ding',
      },
      {
        say: 'Enumeration: ID tuần tự cho người ngoài đếm được bạn có bao nhiêu đơn mỗi ngày, hoặc cào lần lượt mọi dữ liệu công khai.',
        set: { at: { o: 1 } },
        go: [['at', 'api', 'red', '/users/1'], ['at', 'api', 'red', '/users/2'], ['at', 'api', 'red', '/users/3']],
      },
      {
        say: 'Đưa ra ngoài một mã khó đoán, như UUID hay chuỗi ngẫu nhiên, còn bên trong vẫn dùng BIGINT. Kèm thêm giới hạn tốc độ request.',
        set: { api: { t: 'ID ngoài: mã ngẫu nhiên · có rate limit' } },
      },
      {
        say: 'Cache penetration: gửi hàng loạt ID không tồn tại. Cache không có, nên request nào cũng đâm thẳng xuống database.',
        set: { db: { c: 'red', t: 'database quá tải' } },
        go: [['at', 'api', 'red', 'id lạ'], ['api', 'ca', 'red', 'miss'], ['api', 'db', 'red'], ['at', 'api', 'red', 'id lạ'], ['api', 'ca', 'red', 'miss'], ['api', 'db', 'red']],
        fx: 'err',
      },
      {
        say: 'Cách chặn: cache luôn cả kết quả không có, với thời hạn ngắn. Hoặc dùng Bloom filter để loại ngay những ID chắc chắn không tồn tại, trước khi hỏi database.',
        set: { bf: { o: 1 }, db: { c: 'blue', t: 'database' } },
        go: [['at', 'api', 'red', 'id lạ'], ['api', 'bf', 'mag', 'có không?'], ['bf', 'at', 'gray', 'chắc chắn không']],
        fx: 'ding',
      },
    ],
    keys: [
      'IDOR là lỗi phân quyền: luôn lọc theo chủ sở hữu.',
      'ID tuần tự lộ quy mô và dễ bị cào: dùng mã ngoài khó đoán + rate limit.',
      'Cache penetration: cache kết quả rỗng có TTL ngắn, hoặc Bloom filter.',
    ],
    code: `SELECT * FROM orders
WHERE public_id = $1 AND user_id = $2;   -- không khớp: trả 404

-- Redis: cache cả kết quả rỗng, sống 60 giây
SET order:9f2c41 "NULL" EX 60`,
    quiz: [
      {
        q: 'Đổi ID tự tăng sang UUID có sửa được lỗi IDOR không?',
        a: ['Có, hoàn toàn', 'Không, phải kiểm tra quyền sở hữu ở mọi truy vấn', 'Chỉ khi dùng HTTPS'],
        k: 1,
        why: 'UUID chỉ khó đoán hơn. Nếu ai đó có được UUID, API vẫn trả dữ liệu.',
      },
      {
        q: 'Cache penetration là gì?',
        a: ['Request cho dữ liệu không tồn tại nên luôn trượt cache và đâm xuống database', 'Cache bị đầy', 'Cache trả dữ liệu cũ'],
        k: 0,
        why: 'Không có gì để cache nên cache không bao giờ chặn được những request đó.',
      },
    ],
  },

  {
    id: 'sync-sang-async',
    m: 'job',
    title: 'Từ sync sang async',
    sub: 'Bảng jobs, worker, heartbeat, reaper, checkpoint và API trạng thái.',
    min: 9,
    map: [-1, 1.4, 1.2],
    ext: [17, 9],
    objs: [
      B('cl', [-6.2, 0, 0], [1.8, 1.2, 1.4], 'paper', 'client'),
      B('api', [-2.6, 0, 0], [2, 1.4, 1.6], 'ink', 'API'),
      B('jt', [1.4, 0, 0], [2.6, 1, 2.4], 'sand', 'bảng jobs'),
      B('w1', [5.6, 0, -2], [1.6, 1, 1.2], 'blue', 'worker 1'),
      B('w2', [5.6, 0, 1.4], [1.6, 1, 1.2], 'blue', 'worker 2'),
      Y('rp', [1.4, 0, -3.4], [1.4, 0.8, 1.4], 'mag', 'reaper', 0),
      B('ckp', [1.4, 1, 0.6], [1.4, 0.15, 0.8], 'teal', 'checkpoint: dòng 40.000', 0),
    ],
    steps: [
      {
        say: 'Một request làm việc nặng, như xuất báo cáo hay gửi mail hàng loạt, mà chạy đồng bộ thì client phải chờ lâu, dễ hết thời gian chờ, và server giữ kết nối suốt thời gian đó.',
        set: { cl: { t: 'client: chờ… 60 giây' }, api: { c: 'red', t: 'API: giữ kết nối' } },
        go: [['cl', 'api', 'mag', 'xuất báo cáo']],
        fx: 'err',
      },
      {
        say: 'Chuyển sang bất đồng bộ: API chỉ ghi một dòng vào bảng jobs với trạng thái pending, rồi trả về mã job ngay lập tức.',
        set: { cl: { t: 'client' }, api: { c: 'ink', t: 'API' }, jt: { t: 'jobs: #77 pending' } },
        go: [['cl', 'api', 'mag', 'xuất báo cáo'], ['api', 'jt', 'brown', 'INSERT pending'], ['api', 'cl', 'teal', 'job_id = 77']],
      },
      {
        say: 'Worker chạy riêng, nhận việc bằng SELECT FOR UPDATE SKIP LOCKED, để hai worker không bao giờ lấy trùng một job.',
        set: { jt: { t: 'jobs: #77, #78 running' } },
        go: [['jt', 'w1', 'blue', '#77'], ['jt', 'w2', 'blue', '#78']],
      },
      {
        say: 'Trong lúc chạy, worker cập nhật heartbeat định kỳ để báo rằng nó vẫn còn sống.',
        go: [['w1', 'jt', 'teal', 'heartbeat'], ['w2', 'jt', 'teal', 'heartbeat']],
      },
      {
        say: 'Worker chết giữa chừng thì job kẹt ở trạng thái running. Reaper định kỳ tìm job có heartbeat quá cũ, và trả nó về pending để làm lại.',
        set: { w1: { c: 'red', o: 0.4, t: 'worker 1 · chết' }, rp: { o: 1 }, jt: { t: 'jobs: #77 về pending' } },
        go: [['rp', 'jt', 'mag', 'heartbeat cũ?']],
        fx: 'err',
      },
      {
        say: 'Việc dài nên lưu checkpoint, tức là đã làm xong tới đâu. Worker mới đọc checkpoint và làm tiếp, không phải làm lại từ đầu.',
        set: { ckp: { o: 1 }, w1: { c: 'blue', o: 1, t: 'worker 1 (mới)' }, jt: { t: 'jobs: #77 running' } },
        go: [['jt', 'w1', 'teal', 'tiếp từ 40.000']],
      },
      {
        say: 'Client hỏi trạng thái qua một API riêng: pending, running kèm phần trăm, done kèm link kết quả, hoặc failed kèm lý do.',
        go: [['cl', 'api', 'mag', 'GET /jobs/77'], ['api', 'jt', 'brown'], ['api', 'cl', 'teal', 'running 65%']],
      },
      {
        say: 'Vì job có thể bị chạy lại, mỗi bước phải idempotent: chạy hai lần vẫn cho cùng một kết quả, không gửi trùng mail hay ghi trùng dữ liệu.',
        set: { jt: { t: 'jobs: #77 done' } },
        fx: 'ding',
      },
    ],
    keys: [
      'API ghi job rồi trả job_id ngay; worker làm phần nặng.',
      'SKIP LOCKED để nhiều worker không tranh nhau.',
      'Heartbeat + reaper cứu job của worker đã chết.',
      'Checkpoint để làm tiếp; mọi bước phải idempotent.',
    ],
    code: `-- Worker nhận việc, không tranh nhau
UPDATE jobs
SET status = 'running', locked_by = $1, heartbeat_at = now()
WHERE id = (
  SELECT id FROM jobs WHERE status = 'pending'
  ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1
)
RETURNING *;

-- Reaper
UPDATE jobs SET status = 'pending'
WHERE status = 'running'
  AND heartbeat_at < now() - interval '2 minutes';`,
    quiz: [
      {
        q: 'FOR UPDATE SKIP LOCKED giúp gì?',
        a: ['Hai worker không lấy trùng một job', 'Ghi nhanh hơn', 'Tự xoá job cũ'],
        k: 0,
        why: 'Dòng đang bị worker khác khoá sẽ bị bỏ qua thay vì phải chờ.',
      },
      {
        q: 'Reaper dựa vào gì để biết worker đã chết?',
        a: ['Heartbeat quá cũ', 'Số dòng trong bảng', 'CPU của worker'],
        k: 0,
        why: 'Worker còn sống thì heartbeat luôn được cập nhật đều đặn.',
      },
    ],
  },

  {
    id: 'export-5-trieu-dong',
    m: 'job',
    title: 'Export 5 triệu dòng',
    sub: 'OFFSET hay keyset, stream, checkpoint và chạy tiếp khi lỗi.',
    min: 8,
    map: [1.2, 2.7, 1],
    ext: [17, 9],
    objs: [
      Y('db', [-5.8, 0, 0], [2.4, 1.6, 2.4], 'blue', 'database · 5 triệu dòng'),
      B('app', [-0.6, 0, 0], [2.2, 1.2, 1.8], 'ink', 'export worker'),
      B('mem', [-0.6, 0, -3.2], [2.2, 0.3, 1.2], 'teal', 'RAM'),
      B('fl', [4.8, 0, 0], [1.8, 0.6, 2.4], 'paper', 'orders.csv'),
      B('o1', [-3.6, 0, 3.3], [0.8, 0.3, 0.8], 'red', 'trang 1', 0),
      B('o2', [-2.4, 0, 3.3], [0.8, 1.4, 0.8], 'red', 'trang 2.000', 0),
      B('o3', [-1.2, 0, 3.3], [0.8, 3, 0.8], 'red', 'trang 5.000', 0),
      B('ck', [4.8, 0, -3.2], [1.8, 0.3, 1], 'mag', 'checkpoint', 0),
    ],
    steps: [
      {
        say: 'Export 5 triệu dòng bằng một câu SELECT rồi dồn tất cả vào bộ nhớ là cách nhanh nhất để hết RAM.',
        set: { mem: { d: [2.2, 2.6, 1.2], c: 'red', t: 'RAM đầy · OOM' } },
        go: [['db', 'app', 'red', '5 triệu dòng']],
        fx: 'err',
      },
      {
        say: 'Chia trang bằng LIMIT và OFFSET thì trang càng về sau càng chậm, vì database vẫn phải đọc rồi bỏ qua toàn bộ các dòng phía trước. Cột đỏ là số dòng phải đọc thừa.',
        set: { mem: { d: [2.2, 0.3, 1.2], c: 'teal', t: 'RAM' }, o1: { o: 1 }, o2: { o: 1 }, o3: { o: 1 } },
      },
      {
        say: 'Keyset pagination: nhớ id cuối cùng đã lấy. Lần sau lấy id lớn hơn id đó, sắp theo id, giới hạn một lô. Lô nào cũng nhảy thẳng tới đúng chỗ nhờ index.',
        set: { o1: { o: 0 }, o2: { o: 0 }, o3: { o: 0 }, app: { t: 'keyset: id > last_id' } },
        go: [['db', 'app', 'teal', 'id > 41.000']],
        fx: 'ding',
      },
      {
        say: 'Stream: đọc lô nào ghi ra file lô đó. Bộ nhớ chỉ cần giữ một lô tại một thời điểm.',
        set: { fl: { d: [1.8, 1.2, 2.4], t: 'orders.csv · đang ghi' }, mem: { t: 'RAM: chỉ một lô' } },
        go: [['db', 'app', 'teal', 'lô 5.000'], ['app', 'fl', 'teal', 'ghi'], ['db', 'app', 'teal', 'lô 5.000'], ['app', 'fl', 'teal', 'ghi']],
      },
      {
        say: 'Sau mỗi lô, lưu checkpoint là id cuối cùng đã ghi.',
        set: { ck: { o: 1, t: 'checkpoint: last_id = 2.400.000' } },
        go: [['app', 'ck', 'mag', 'lưu']],
      },
      {
        say: 'Worker lỗi giữa chừng thì worker mới đọc checkpoint và đi tiếp, không phải chạy lại cả 5 triệu dòng.',
        set: { app: { t: 'worker mới' } },
        go: [['ck', 'app', 'mag', 'last_id'], ['db', 'app', 'teal', 'id > 2.400.000']],
      },
      {
        say: 'Đặt việc export vào job nền như bài trước, và đọc từ replica để không đè nặng database chính.',
        set: { db: { t: 'replica · 5 triệu dòng' }, fl: { d: [1.8, 2, 2.4], c: 'teal', t: 'orders.csv · xong' }, app: { t: 'export worker' } },
        fx: 'ding',
      },
    ],
    keys: [
      'Đừng dồn cả kết quả vào RAM: stream theo lô.',
      'OFFSET lớn chậm vì phải đọc rồi bỏ qua.',
      'Keyset: WHERE id > last_id ORDER BY id LIMIT n.',
      'Checkpoint sau mỗi lô để chạy tiếp khi lỗi.',
    ],
    code: `-- Keyset: mỗi lô nhảy thẳng tới đúng chỗ qua index
SELECT id, user_id, total
FROM orders
WHERE id > :last_id
ORDER BY id
LIMIT 5000;

-- Ghi lô ra file xong mới lưu checkpoint
UPDATE export_jobs SET last_id = :max_id_cua_lo
WHERE id = :job_id;`,
    quiz: [
      {
        q: 'Vì sao OFFSET 4.000.000 chậm?',
        a: ['Database vẫn phải đọc và bỏ qua 4 triệu dòng trước đó', 'Vì thiếu RAM', 'Vì LIMIT quá nhỏ'],
        k: 0,
        why: 'OFFSET không nhảy được; nó đếm từng dòng.',
      },
      {
        q: 'Keyset pagination cần điều kiện gì?',
        a: ['Sắp theo cột có index và giá trị duy nhất', 'Bảng nhỏ hơn 1 triệu dòng', 'Bảng không có index'],
        k: 0,
        why: 'Cột không duy nhất có thể làm sót hoặc lặp dòng ở ranh giới giữa hai lô.',
      },
    ],
  },

  {
    id: 'kafka-broker',
    m: 'kafka',
    title: 'Kafka broker',
    sub: 'Log, page cache, zero-copy, batch, ISR, acks và retention.',
    min: 10,
    map: [4, -1.8, 1.5],
    ext: [17, 9],
    objs: [
      B('pr', [-6.4, 0, 0], [1.8, 1.2, 1.4], 'paper', 'producer'),
      B('ld', [-1.4, 0, 0], [3.2, 0.5, 1.6], 'ink', 'leader · partition 0'),
      B('s0', [-2.5, 0.5, 0], [0.9, 0.5, 1.2], 'sand', 'offset 0–999'),
      B('s1', [-1.4, 0.5, 0], [0.9, 0.5, 1.2], 'sand', ''),
      B('s2', [-0.3, 0.5, 0], [0.9, 0.5, 1.2], 'mag', 'đang ghi'),
      B('pc', [-1.4, 0, -3.2], [3.2, 0.25, 1.2], 'teal', 'page cache (RAM của OS)'),
      Y('dk', [-1.4, 0, 3.3], [1.6, 0.8, 1.6], 'gray', 'đĩa'),
      B('cs', [4.4, 0, -3.2], [1.8, 1.2, 1.2], 'paper', 'consumer'),
      B('f1', [4.6, 0, 0], [2.2, 0.5, 1.4], 'blue', 'follower · broker 2'),
      B('f2', [4.6, 0, 2.6], [2.2, 0.5, 1.4], 'blue', 'follower · broker 3'),
    ],
    steps: [
      { say: 'Kafka broker lưu mỗi partition thành một log: chỉ ghi nối vào cuối, mỗi bản ghi có offset tăng dần. Log được chia thành nhiều segment.' },
      {
        say: 'Producer gửi theo lô. Broker ghi lô vào page cache của hệ điều hành, rồi để hệ điều hành tự xả xuống đĩa.',
        go: [['pr', 'pc', 'mag', 'batch 500 bản ghi'], ['pc', 'dk', 'gray', 'xả dần']],
      },
      {
        say: 'Ghi nối đuôi là ghi tuần tự, nên ngay cả ổ đĩa thường cũng đủ nhanh.',
        set: { s2: { t: '2000–2500 · nối đuôi' } },
      },
      {
        say: 'Consumer đọc dữ liệu vừa ghi thường lấy thẳng từ page cache. Zero-copy, tức sendfile, đưa dữ liệu từ page cache ra mạng mà không chép qua bộ nhớ của ứng dụng.',
        go: [['pc', 'cs', 'teal', 'sendfile']],
      },
      {
        say: 'Mỗi partition có một leader và các follower sao chép theo. Những bản sao bắt kịp leader tạo thành ISR, tức nhóm in-sync replicas.',
        set: { f1: { t: 'broker 2 · trong ISR' }, f2: { t: 'broker 3 · trong ISR' } },
        go: [['ld', 'f1', 'blue', 'fetch'], ['ld', 'f2', 'blue', 'fetch']],
      },
      {
        say: 'Với acks bằng all, leader chỉ báo thành công khi mọi bản sao trong ISR đã nhận. Kết hợp min.insync.replicas bằng 2 để không mất dữ liệu khi một máy chết.',
        go: [['pr', 'ld', 'mag', 'acks=all'], ['ld', 'f1', 'blue'], ['ld', 'f2', 'blue'], ['ld', 'pr', 'teal', 'ok']],
        fx: 'ding',
      },
      {
        say: 'Follower tụt lại lâu hơn replica.lag.time.max.ms thì bị loại khỏi ISR. Nếu ISR còn ít hơn min.insync.replicas, producer dùng acks all sẽ nhận lỗi thay vì ghi.',
        set: { f2: { c: 'red', t: 'broker 3 · chậm, ra khỏi ISR' } },
        fx: 'err',
      },
      {
        say: 'Retention: Kafka không xoá dữ liệu khi đã đọc. Segment cũ bị xoá theo thời gian hoặc dung lượng. Hoặc bật compaction để chỉ giữ bản mới nhất của mỗi key.',
        set: { s0: { o: 0 }, f2: { c: 'blue', t: 'broker 3 · bắt kịp, vào lại ISR' } },
      },
    ],
    keys: [
      'Partition là log ghi nối đuôi, chia thành segment.',
      'Page cache + ghi tuần tự + zero-copy làm Kafka nhanh.',
      'acks=all + min.insync.replicas=2 để không mất dữ liệu.',
      'Retention theo thời gian, dung lượng, hoặc compaction.',
    ],
    code: `# Topic / broker
min.insync.replicas=2
replica.lag.time.max.ms=30000
retention.ms=604800000       # 7 ngày
cleanup.policy=delete        # hoặc compact

# Producer
acks=all`,
    quiz: [
      {
        q: 'Vì sao Kafka nhanh dù ghi xuống đĩa?',
        a: ['Ghi nối đuôi tuần tự và dựa vào page cache của hệ điều hành', 'Không bao giờ ghi đĩa', 'Bắt buộc dùng SSD'],
        k: 0,
        why: 'Ghi tuần tự rẻ, và dữ liệu mới đọc thường đã có sẵn trong RAM.',
      },
      {
        q: 'Replication factor 3, min.insync.replicas=2, acks=all. ISR chỉ còn 1 thì sao?',
        a: ['Producer nhận lỗi không đủ bản sao, không ghi', 'Vẫn ghi bình thường', 'Kafka tự thêm broker'],
        k: 0,
        why: 'Kafka từ chối ghi để giữ cam kết không mất dữ liệu.',
      },
    ],
  },

  {
    id: 'kafka-producer',
    m: 'kafka',
    title: 'Kafka producer',
    sub: 'Partitioner, accumulator, sender, request đang bay, acks và CDC.',
    min: 9,
    map: [5.9, 0.2, 1.1],
    ext: [17, 9],
    objs: [
      B('app', [-6.4, 0, 0], [1.8, 1.2, 1.4], 'paper', 'app: send()'),
      B('se', [-3.4, 0, 0], [1.8, 0.8, 1.4], 'brown', 'serializer + partitioner'),
      B('q0', [0, 0, -2.2], [2.6, 0.3, 1], 'sand', 'lô · partition 0'),
      B('q1', [0, 0, 0], [2.6, 0.3, 1], 'sand', 'lô · partition 1'),
      B('q2', [0, 0, 2.2], [2.6, 0.3, 1], 'sand', 'lô · partition 2'),
      B('sd', [3.4, 0, 0], [1.6, 1, 1.4], 'blue', 'luồng Sender'),
      B('bk', [6.3, 0, 0], [1.8, 1.4, 2], 'ink', 'broker'),
      Y('db', [-6.4, 0, 3.2], [1.6, 0.9, 1.6], 'teal', 'database', 0),
      B('dz', [-3.4, 0, 3.2], [1.8, 0.7, 1.2], 'mag', 'Debezium (CDC)', 0),
    ],
    steps: [
      {
        say: 'Gọi send không gửi ngay. Bản ghi đi qua serializer để thành byte, rồi qua partitioner để chọn partition.',
        go: [['app', 'se', 'mag', 'key = user42']],
      },
      {
        say: 'Có key thì băm key để chọn partition. Cùng một key luôn vào cùng partition, nhờ vậy giữ được thứ tự theo key.',
        set: { q1: { d: [2.6, 0.6, 1] } },
        go: [['se', 'q1', 'mag', 'hash(key)']],
      },
      {
        say: 'Không có key: producer đời mới dồn bản ghi vào một partition cho tới khi đầy lô rồi mới đổi sang partition khác, để lô to hơn.',
        set: { q0: { d: [2.6, 0.7, 1] } },
        go: [['se', 'q0', 'gray', 'không key'], ['se', 'q0', 'gray'], ['se', 'q0', 'gray']],
      },
      {
        say: 'Record accumulator giữ một hàng đợi lô cho mỗi partition. Lô được gửi khi đầy batch.size, hoặc khi đã chờ đủ linger.ms.',
        set: { q0: { d: [2.6, 0.95, 1], c: 'teal', t: 'đầy batch.size → gửi' }, q2: { t: 'chờ linger.ms' } },
      },
      {
        say: 'Luồng Sender gom các lô đi cùng một broker vào một request.',
        set: { q0: { d: [2.6, 0.3, 1], c: 'sand', t: 'lô · partition 0' }, q1: { d: [2.6, 0.3, 1] } },
        go: [['q0', 'sd', 'teal'], ['q1', 'sd', 'mag'], ['sd', 'bk', 'blue', 'ProduceRequest']],
      },
      {
        say: 'max.in.flight.requests.per.connection là số request đã gửi mà chưa nhận phản hồi. Nhiều thì nhanh hơn, nhưng khi có retry thì dễ đảo thứ tự, trừ khi bật idempotence.',
        set: { sd: { t: 'Sender · 3 request đang bay' } },
        go: [['sd', 'bk', 'blue', '#1'], ['sd', 'bk', 'blue', '#2'], ['sd', 'bk', 'blue', '#3']],
      },
      {
        say: 'Bật enable.idempotence: broker dùng mã producer và số thứ tự để loại bản ghi trùng khi retry, và giữ đúng thứ tự với tối đa 5 request đang bay.',
        set: { bk: { t: 'broker: kiểm mã producer + số thứ tự' } },
        go: [['sd', 'bk', 'red', 'retry #2'], ['bk', 'sd', 'teal', 'trùng → bỏ qua']],
        fx: 'ding',
      },
      {
        say: 'CDC: công cụ như Debezium đọc binlog hoặc WAL của database, rồi đóng vai producer, đẩy mỗi thay đổi thành một sự kiện Kafka.',
        set: { db: { o: 1 }, dz: { o: 1 } },
        go: [['db', 'dz', 'teal', 'binlog / WAL'], ['dz', 'se', 'mag', 'sự kiện']],
      },
    ],
    keys: [
      'Cùng key → cùng partition → giữ thứ tự.',
      'Lô gửi khi đầy batch.size hoặc hết linger.ms.',
      'Idempotence chống trùng khi retry và giữ thứ tự.',
      'CDC biến thay đổi trong database thành sự kiện.',
    ],
    code: `acks=all
enable.idempotence=true
max.in.flight.requests.per.connection=5
batch.size=65536
linger.ms=10
compression.type=lz4`,
    quiz: [
      {
        q: 'Muốn mọi sự kiện của cùng một đơn hàng giữ đúng thứ tự, làm gì?',
        a: ['Dùng order_id làm key', 'Tăng linger.ms', 'Tắt batch'],
        k: 0,
        why: 'Cùng key thì vào cùng partition, mà thứ tự chỉ được bảo đảm trong một partition.',
      },
      {
        q: 'Tăng linger.ms thì sao?',
        a: ['Lô to hơn, throughput tốt hơn, độ trễ tăng một chút', 'Mất dữ liệu', 'Không ảnh hưởng gì'],
        k: 0,
        why: 'Producer chờ lâu hơn để gom thêm bản ghi vào một lô.',
      },
    ],
  },

  {
    id: 'kafka-work-queue',
    m: 'kafka',
    title: 'Kafka làm work queue',
    sub: 'Consumer group, rebalance, và share group trong Kafka 4.x.',
    min: 8,
    map: [4.2, 2.1, 1.2],
    ext: [17, 9],
    objs: [
      B('p0', [-4.6, 0, -2.6], [3.4, 0.4, 1], 'sand', 'partition 0'),
      B('p1', [-4.6, 0, 0], [3.4, 0.4, 1], 'sand', 'partition 1'),
      B('p2', [-4.6, 0, 2.6], [3.4, 0.4, 1], 'sand', 'partition 2'),
      B('c1', [3, 0, -2.6], [1.8, 1, 1.2], 'blue', 'consumer 1'),
      B('c2', [3, 0, 0], [1.8, 1, 1.2], 'blue', 'consumer 2'),
      B('c3', [3, 0, 2.6], [1.8, 1, 1.2], 'blue', 'consumer 3'),
      B('c4', [6.2, 0, 0], [1.8, 1, 1.2], 'gray', 'consumer 4 · không có việc', 0),
      B('m', [-3.4, 0.4, -2.6], [0.7, 0.5, 0.8], 'red', 'job 30 phút', 0),
    ],
    steps: [
      {
        say: 'Consumer group chia partition cho các consumer. Mỗi partition chỉ thuộc về đúng một consumer trong nhóm.',
        go: [['p0', 'c1', 'blue'], ['p1', 'c2', 'blue'], ['p2', 'c3', 'blue']],
      },
      {
        say: 'Vì vậy số consumer chạy song song tối đa bằng số partition. Thêm consumer thứ tư vào topic ba partition thì nó không có việc gì làm.',
        set: { c4: { o: 1 } },
      },
      {
        say: 'Kafka theo dõi tiến độ bằng offset đã commit cho mỗi partition, chứ không xác nhận từng message. Một message xử lý chậm sẽ chặn mọi message phía sau trong partition đó.',
        set: { m: { o: 1 }, p0: { t: 'partition 0 · kẹt sau job chậm' } },
        go: [['p0', 'c1', 'red', 'job chậm']],
      },
      {
        say: 'Xử lý quá max.poll.interval.ms thì consumer bị coi là đã chết. Nhóm rebalance, chia lại partition, và message đang làm dở có thể bị xử lý lại.',
        set: { c1: { c: 'red', o: 0.5, t: 'consumer 1 · quá hạn poll' }, c4: { c: 'blue', t: 'consumer 4 · nhận partition 0' } },
        go: [['p0', 'c4', 'blue', 'rebalance']],
        fx: 'err',
      },
      {
        say: 'Rebalance kiểu cũ dừng cả nhóm trong lúc chia lại. Cooperative rebalance chỉ dời những partition cần dời, phần còn lại vẫn chạy.',
        set: { c1: { o: 0.25, t: 'rời nhóm' } },
      },
      {
        say: 'Kafka 4 có share group, theo đề xuất KIP 932. Nhiều consumer cùng đọc một partition, và xác nhận hoặc từ chối từng message, giống một hàng đợi thật. Hãy kiểm tra tài liệu của đúng phiên bản bạn dùng xem tính năng đã chính thức chưa.',
        set: {
          m: { o: 0 },
          p0: { t: 'partition 0 · chia cho cả nhóm' },
          c1: { c: 'teal', o: 1, t: 'share consumer 1' },
          c2: { c: 'teal', t: 'share consumer 2' },
          c3: { c: 'teal', t: 'share consumer 3' },
          c4: { c: 'teal', t: 'share consumer 4' },
        },
        go: [['p0', 'c1', 'teal'], ['p0', 'c2', 'teal'], ['p0', 'c3', 'teal'], ['p0', 'c4', 'teal']],
      },
      {
        say: 'Message được xác nhận thì xong. Message bị từ chối hoặc hết thời gian khoá thì được giao lại cho consumer khác. Quá số lần giao cho phép thì bị loại bỏ.',
        go: [['c2', 'p0', 'teal', 'ack'], ['c3', 'p0', 'red', 'reject → giao lại']],
        fx: 'ding',
      },
    ],
    keys: [
      'Song song tối đa = số partition.',
      'Một message chậm chặn cả partition.',
      'Quá max.poll.interval.ms → rebalance, có thể xử lý lại.',
      'Share group: nhiều consumer trên một partition, ack từng message.',
    ],
    code: `# Consumer group thường
max.poll.interval.ms=300000
max.poll.records=50
partition.assignment.strategy=\\
  org.apache.kafka.clients.consumer.CooperativeStickyAssignor

# Share group (KIP-932): dùng KafkaShareConsumer,
# xác nhận từng bản ghi bằng acknowledge()`,
    quiz: [
      {
        q: 'Topic 3 partition, group có 5 consumer. Bao nhiêu consumer có việc?',
        a: ['3', '5', '1'],
        k: 0,
        why: 'Mỗi partition chỉ giao cho một consumer trong nhóm.',
      },
      {
        q: 'Share group khác consumer group ở đâu?',
        a: ['Nhiều consumer cùng đọc một partition và xác nhận từng message', 'Không cần broker', 'Message chỉ đọc được một lần trong đời'],
        k: 0,
        why: 'Share group cho phép chia việc mịn hơn số partition.',
      },
    ],
  },
];
