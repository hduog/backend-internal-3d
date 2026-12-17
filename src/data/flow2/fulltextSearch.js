// Tìm kiếm toàn văn: LIKE '%x%', FULLTEXT và GIN trong database, Elasticsearch, đồng bộ dữ liệu, tiếng Việt có dấu.
// Viết lại từ kiến thức chung, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const IX = {
  vi: [{ c: ['ao', '12, 40, 77'] }, { c: ['khoac', '12, 77'] }, { c: ['nam', '12, 40'] }],
  fold: [{ c: ['ao', '12, 40, 77'], tone: 'ok' }, { c: ['khoac', '12, 77'], tone: 'ok' }, { c: ['nam', '12, 40'] }],
  stale: [{ c: ['ao', '12, 40, 77'] }, { c: ['khoac', '12, 77'] }, { c: ['nam', '12, 40'], tone: 'warn' }],
};

export const fulltextSearch = {
  id: 'fulltext-elasticsearch',
  kind: 'flow',
  m: 'app',
  map: [7, -4.4, 1],
  title: 'Fulltext và Elasticsearch',
  sub: 'Ô tìm kiếm chạy LIKE "%áo khoác%" trên 5 triệu sản phẩm. Index đảo ngược, tìm toàn văn ngay trong database, khi nào cần Elasticsearch, giữ hai bên đồng bộ, và xử lý tiếng Việt có dấu.',
  min: 11,
  legend: ['req', 'res', 'data', 'err'],
  legendNames: { req: 'Tìm kiếm', res: 'Kết quả', data: 'Đồng bộ', err: 'Chậm hoặc lệch' },

  groups: [],

  nodes: [
    { id: 'ap', icon: 'server', x: 110, y: 160, t: 'API tìm kiếm', s: 'ô tìm trên trang chủ' },
    { id: 'db', icon: 'db', x: 480, y: 160, t: 'MySQL', s: 'products, 5 triệu dòng' },
    { id: 'ix', icon: 'table', x: 470, y: 370, cw: 100, cols: ['tu', 'san pham'], rows: IX.vi, t: 'Index đảo ngược', o: 0 },
    { id: 'es', icon: 'server', x: 820, y: 160, t: 'Elasticsearch', s: '3 node', o: 0 },
    { id: 'sy', icon: 'box', g: 'send', tint: '#d98a12', x: 820, y: 390, w: 210, h: 56, t: 'Đồng bộ', s: 'database sang ES', o: 0 },
  ],

  links: [
    { id: 'L1', a: 'ap', b: 'db', k: 'req' },
  ],

  steps: [
    {
      name: 'LIKE %áo khoác%',
      tag: 'Vấn đề',
      head: 'Mỗi lần gõ phím là một lần quét 5 triệu dòng',
      say: 'Ô tìm kiếm của shop chạy một câu WHERE tên LIKE phần trăm áo khoác phần trăm. Với vài nghìn sản phẩm thì ổn. Với năm triệu, mỗi lần tìm là quét toàn bộ bảng, vì index B tree chỉ giúp khi biết phần đầu của chuỗi. Kết quả còn tệ: gõ áo khoác nam không ra áo khoác cho nam giới, gõ không dấu thì không ra gì, và không có thứ tự liên quan nào cả.',
      set: { ap: { st: 'bad', b: '3,2 giây' }, db: { st: 'bad', b: 'quét toàn bảng' } },
      go: [{ a: 'ap', b: 'db', k: 'err', t: "LIKE '%áo khoác%'", n: 1 }],
    },
    {
      name: 'Mục lục cuối sách',
      tag: 'Ví von',
      head: 'Tra từ ra số trang, không đọc lại cả cuốn sách',
      say: 'Cuối mỗi cuốn sách giáo khoa có phần mục lục từ khoá: từ quang hợp, trang 12, 40, 77. Muốn tìm thì tra từ, ra ngay số trang, không ai đọc lại cả cuốn. Tìm kiếm toàn văn làm đúng như thế: tách văn bản thành từng từ, và với mỗi từ ghi lại danh sách tài liệu chứa nó. Cấu trúc này gọi là index đảo ngược.',
      set: merge(show('ix'), { ap: { st: undefined, b: undefined }, db: { st: undefined, b: undefined }, ix: { st: 'info', b: 'từ ra mã sản phẩm' } }),
    },
    {
      name: 'Phân tích văn bản',
      tag: 'Cơ chế',
      head: 'Tách từ, chữ thường, bỏ dấu: cả lúc lưu lẫn lúc tìm',
      say: 'Trước khi vào index, văn bản đi qua bộ phân tích: tách thành từ, đổi chữ thường, có khi bỏ dấu, bỏ từ quá phổ biến, đưa từ về gốc. Câu tìm kiếm cũng đi qua đúng bộ phân tích đó. Hai bên phải giống nhau, không thì lưu là ao nhưng tìm là áo, không bao giờ khớp. Với tiếng Việt, bỏ dấu giúp người gõ không dấu tìm được, nhưng làm bàn với bán thành một.',
      set: { ix: { st: 'ok', b: 'áo Khoác sang ao khoac', rows: IX.fold }, ap: { st: 'info', b: 'gõ: ao khoac' } },
      go: [{ a: 'ap', b: 'ix', k: 'req', t: 'ao khoac', n: 1 }],
    },
    {
      name: 'Ngay trong database',
      tag: 'Cách sửa',
      head: 'FULLTEXT của MySQL, tsvector và GIN của PostgreSQL',
      say: 'Trước khi dựng thêm hệ thống mới, hãy xem database đã có gì. MySQL có index FULLTEXT với MATCH AGAINST, có bộ tách từ ngram. PostgreSQL có kiểu tsvector, index GIN, và tiện ích unaccent để bỏ dấu, pg trgm để tìm gần đúng. Vài triệu dòng, truy vấn đơn giản, thì như vậy là đủ, và dữ liệu luôn đúng vì không có bản sao nào phải đồng bộ.',
      set: { db: { st: 'ok', b: 'GIN index, 40 ms', s: 'PostgreSQL, tsvector' }, ap: { st: 'ok', b: '40 ms' }, ix: { st: 'ok', b: 'nằm trong database' } },
      go: [
        { a: 'ap', b: 'db', k: 'req', t: '@@ to_tsquery', n: 1 },
        { a: 'db', b: 'ap', k: 'res', t: 'kết quả', d: 600 },
      ],
    },
    {
      name: 'Khi nào cần Elasticsearch',
      tag: 'Cơ chế',
      head: 'Xếp hạng liên quan, bộ lọc đếm theo nhóm, gõ sai chính tả, tải lớn',
      say: 'Elasticsearch, hay OpenSearch, đáng dùng khi bạn cần nhiều hơn tìm thấy: xếp hạng độ liên quan theo BM25 và tăng điểm theo độ bán chạy, bộ lọc bên trái có đếm số sản phẩm theo hãng và giá, gợi ý khi gõ, chịu lỗi chính tả, và hàng nghìn lượt tìm mỗi giây mà không đè lên database chính. Cái giá là thêm một hệ thống phải vận hành và một bản sao dữ liệu phải giữ đồng bộ.',
      set: merge(show('es'), { es: { st: 'ok', b: 'BM25, bộ lọc' }, ap: { st: 'ok', b: '25 ms' }, db: { st: undefined, b: undefined, s: 'products, 5 triệu dòng', t: 'MySQL' }, ix: { st: undefined, b: undefined } }),
      go: [
        { a: 'ap', b: 'es', k: 'req', t: 'match: áo khoác', n: 1 },
        { a: 'es', b: 'ap', k: 'res', t: 'xếp theo điểm', d: 600 },
      ],
    },
    {
      name: 'Ghi hai nơi',
      tag: 'Lỗi hay gặp',
      head: 'Lưu database xong, gửi ES thất bại: hai bên lệch nhau',
      say: 'Cách đồng bộ đầu tiên ai cũng làm: lưu sản phẩm vào database, rồi gọi ES để cập nhật. Database commit thành công, lời gọi ES bị timeout, sản phẩm đã đổi giá nhưng tìm kiếm vẫn hiện giá cũ. Hoặc ngược lại, ES cập nhật rồi nhưng database rollback. Ghi hai hệ thống không có giao dịch chung thì chắc chắn có ngày lệch.',
      set: merge(show('sy'), { sy: { st: 'bad', b: 'ES timeout', t: 'Code ghi hai nơi', s: 'sau khi commit' }, db: { st: 'ok', b: 'giá mới' }, es: { st: 'bad', b: 'giá cũ' }, ap: { st: undefined, b: undefined } }),
      go: [
        { a: 'sy', b: 'db', k: 'data', t: 'UPDATE giá', n: 1 },
        { a: 'sy', b: 'es', k: 'err', t: 'index lỗi', n: 2, d: 600 },
      ],
    },
    {
      name: 'Đồng bộ từ nhật ký thay đổi',
      tag: 'Cách sửa',
      head: 'Outbox hoặc CDC đọc binlog, ES chỉ là bản sao dựng lại được',
      say: 'Cách bền hơn: ứng dụng chỉ ghi database. Mọi thay đổi đi ra từ nhật ký của database, qua Debezium đọc binlog, hoặc qua bảng outbox ghi trong cùng giao dịch, đẩy vào Kafka, rồi một consumer cập nhật ES. Lỗi thì consumer thử lại, không mất gì. Coi ES là bản sao có thể dựng lại bất cứ lúc nào từ database, không bao giờ là nơi lưu sự thật.',
      set: { sy: { st: 'ok', b: 'đọc binlog', t: 'CDC sang Kafka', s: 'consumer thử lại' }, db: { st: 'ok', b: 'nguồn sự thật' }, es: { st: 'ok', b: 'bản sao' } },
      go: [
        { a: 'db', b: 'sy', k: 'data', t: 'binlog', n: 1 },
        { a: 'sy', b: 'es', k: 'data', t: 'cập nhật', n: 2, d: 600 },
      ],
    },
    {
      name: 'Vừa lưu mà tìm không thấy',
      tag: 'Lỗi hay gặp',
      head: 'ES chỉ gần thời gian thực: tài liệu hiện ra sau lần refresh',
      say: 'Người bán thêm sản phẩm, quay lại trang danh sách của mình, không thấy đâu. ES ghi tài liệu vào bộ nhớ đệm, mặc định mỗi giây mới refresh một lần để tài liệu tìm được. Cộng thêm độ trễ của CDC, có thể vài giây. Đừng chữa bằng cách refresh sau mỗi lần ghi, sẽ làm ES quá tải. Trang của chính người vừa ghi thì đọc từ database, còn tìm kiếm công khai chấp nhận trễ vài giây.',
      set: { ap: { st: 'warn', b: 'chưa thấy sản phẩm mới' }, es: { st: 'warn', b: 'refresh mỗi 1 s' }, sy: { st: 'info', b: 'trễ 2 giây' }, ix: { st: 'warn', rows: IX.stale } },
      go: [{ a: 'ap', b: 'es', k: 'err', t: 'tìm ngay', n: 1 }],
    },
    {
      name: 'Đổi mapping',
      tag: 'Lỗi hay gặp',
      head: 'Kiểu của một trường đã tạo thì không đổi được; phải dựng index mới',
      say: 'Ba tháng sau bạn muốn đổi bộ phân tích cho trường tên, hoặc đổi giá từ chuỗi sang số. ES không cho đổi kiểu của trường đã có. Phải tạo index mới với mapping mới, đổ lại toàn bộ dữ liệu, rồi chuyển. Hãy để ứng dụng luôn gọi qua một alias, ví dụ products, trỏ tới products v1. Dựng xong products v2 thì đổi alias trong một lệnh, người dùng không thấy gì.',
      set: { es: { st: 'info', b: 'alias sang v2' }, sy: { st: 'info', b: 'reindex 5 triệu', t: 'Dựng index mới', s: 'products_v2' }, ap: { st: 'ok', b: 'gọi alias' }, ix: { st: undefined, rows: IX.fold } },
      go: [{ a: 'sy', b: 'es', k: 'data', t: 'reindex', n: 1 }],
    },
    {
      name: 'Phân trang sâu',
      tag: 'Lỗi hay gặp',
      head: 'from 9990, size 10: mỗi shard phải xếp hạng 10 nghìn kết quả',
      say: 'Bot thu thập dữ liệu lật tới trang một nghìn. Với from và size, mỗi shard phải tìm và xếp hạng from cộng size kết quả rồi gửi về để gộp, nên trang càng sâu càng đắt. ES mặc định chặn ở mười nghìn. Trang kết quả cho người dùng thì giới hạn số trang. Cần duyệt sâu thì dùng search after với một trường phân định duy nhất, bài phân trang sẽ nói kỹ.',
      set: { ap: { st: 'warn', b: 'trang 1000' }, es: { st: 'bad', b: 'from + size > 10k' }, sy: { st: undefined, b: undefined, t: 'Đồng bộ', s: 'database sang ES' } },
      go: [{ a: 'ap', b: 'es', k: 'err', t: 'from 9990', n: 1 }],
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Đo độ lệch giữa database và ES, và tỉ lệ tìm không ra',
      say: 'Ba thứ nên đo. Độ trễ đồng bộ: thời điểm ES nhận thay đổi trừ thời điểm commit trong database. Độ lệch: một job đếm và so ngẫu nhiên một mẫu sản phẩm giữa hai bên mỗi giờ. Và chất lượng tìm kiếm: tỉ lệ lượt tìm ra không kết quả, những từ khoá hay rơi vào đó cho biết bộ phân tích đang thiếu gì, ví dụ không dấu hay từ đồng nghĩa.',
      set: { ap: { st: 'info', b: 'tìm ra 0 kết quả' }, es: { st: 'info', b: 'so mẫu mỗi giờ' }, db: { st: 'info', b: 'đếm sản phẩm' }, sy: { st: 'info', b: 'độ trễ đồng bộ' } },
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Index đảo ngược; thử database trước; ES là bản sao dựng lại được',
      say: 'Tóm lại. LIKE có phần trăm ở đầu luôn quét toàn bảng. Tìm toàn văn dùng index đảo ngược và bộ phân tích giống nhau khi lưu và khi tìm. Với nhu cầu vừa phải, FULLTEXT hoặc GIN trong database là đủ. Khi cần xếp hạng, bộ lọc và tải lớn thì dùng ES, đồng bộ qua CDC hoặc outbox, gọi qua alias, và chấp nhận trễ vài giây.',
      set: { ap: { st: 'ok', b: undefined }, es: { st: 'ok', b: undefined }, db: { st: 'ok', b: undefined }, sy: { st: 'ok', b: undefined }, ix: { st: 'ok', b: undefined } },
    },
  ],

  keys: [
    'LIKE \'%x%\' không dùng được index B-tree, luôn quét toàn bảng.',
    'Index đảo ngược: từ trỏ tới danh sách tài liệu; bộ phân tích phải giống nhau lúc lưu và lúc tìm.',
    'Vài triệu dòng, truy vấn đơn giản: MySQL FULLTEXT hoặc PostgreSQL tsvector + GIN + unaccent là đủ.',
    'Elasticsearch cho xếp hạng, bộ lọc đếm theo nhóm, chịu lỗi chính tả, tải lớn; đồng bộ qua CDC hoặc outbox, không ghi hai nơi.',
    'ES gần thời gian thực (refresh 1 s); đổi mapping bằng index mới và alias; phân trang sâu dùng search_after.',
  ],
  code: `-- PostgreSQL: tìm toàn văn, bỏ dấu tiếng Việt
CREATE EXTENSION IF NOT EXISTS unaccent;
-- unaccent không IMMUTABLE nên bọc lại để dùng trong cột sinh tự động
CREATE FUNCTION f_unaccent(text) RETURNS text LANGUAGE sql IMMUTABLE
  AS $$ SELECT public.unaccent('public.unaccent', $1) $$;
ALTER TABLE products ADD COLUMN search tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', f_unaccent(coalesce(name, '')))) STORED;
CREATE INDEX idx_products_search ON products USING gin (search);

SELECT id, name FROM products
WHERE search @@ plainto_tsquery('simple', f_unaccent('áo khoác nam'))
LIMIT 20;

// Elasticsearch: ứng dụng luôn gọi alias
POST /_aliases
{ "actions": [
  { "remove": { "index": "products_v1", "alias": "products" } },
  { "add":    { "index": "products_v2", "alias": "products" } } ] }`,
  quiz: [
    {
      q: "Vì sao WHERE name LIKE '%khoác%' không dùng được index B-tree?",
      a: ['Vì không biết phần đầu của chuỗi để tìm trong cây', 'Vì index B-tree chỉ áp dụng cho các cột kiểu số', 'Vì MySQL tự tắt index khi chuỗi có dấu tiếng Việt'],
      k: 0,
      why: 'B-tree xếp theo thứ tự từ đầu chuỗi.',
    },
    {
      q: 'Index đảo ngược lưu gì?',
      a: ['Toàn bộ văn bản của tài liệu theo thứ tự ngược lại', 'Mỗi từ và danh sách tài liệu chứa từ đó', 'Mỗi tài liệu và vị trí của nó trên đĩa'],
      k: 1,
      why: 'Giống mục lục từ khoá cuối sách.',
    },
    {
      q: 'Lưu thì bỏ dấu, tìm thì không bỏ dấu. Hậu quả?',
      a: ['Tìm kiếm chạy chậm hơn nhưng kết quả vẫn đúng', 'ES tự sửa cho hai bên khớp nhau khi tìm', 'Gõ có dấu không khớp với từ đã lưu'],
      k: 2,
      why: 'Bộ phân tích phải giống nhau lúc lưu và lúc tìm.',
    },
    {
      q: 'Vài triệu sản phẩm, chỉ cần tìm theo tên. Lựa chọn hợp lý trước tiên?',
      a: ['FULLTEXT hoặc GIN ngay trong database', 'Dựng cụm Elasticsearch ba node ngay từ đầu', 'Giữ LIKE và thêm cache Redis phía trước'],
      k: 0,
      why: 'Không có bản sao nào phải đồng bộ, dữ liệu luôn đúng.',
    },
    {
      q: 'Ghi database rồi gọi ES cập nhật trong cùng request có vấn đề gì?',
      a: ['ES không cho phép ghi trực tiếp từ ứng dụng web của mình', 'Một bên thành công, bên kia thất bại thì hai bên lệch', 'Database bị khoá toàn bộ cho tới khi ES ghi xong dữ liệu'],
      k: 1,
      why: 'Không có giao dịch chung giữa hai hệ thống.',
    },
    {
      q: 'Cách đồng bộ database sang ES bền hơn?',
      a: ['Gọi ES trước, database sau, để ES luôn mới hơn database', 'Mỗi đêm xoá hẳn ES và dựng lại toàn bộ index từ đầu', 'CDC hoặc outbox qua Kafka, consumer thử lại khi lỗi'],
      k: 2,
      why: 'Ứng dụng chỉ ghi database; ES là bản sao.',
    },
    {
      q: 'Vừa thêm sản phẩm, tìm ngay không thấy. Vì sao?',
      a: ['ES chỉ hiện tài liệu sau lần refresh, cộng độ trễ đồng bộ', 'ES làm mất tài liệu mới ghi vào khi tải của cả cụm đang cao', 'Database chưa commit được vì ES đang giữ khoá trên bảng'],
      k: 0,
      why: 'Mặc định refresh mỗi giây.',
    },
    {
      q: 'Cách xử lý "vừa lưu không thấy" cho trang của chính người bán?',
      a: ['Gọi refresh ES sau mỗi lần ghi để thấy ngay', 'Đọc trang của chính họ từ database', 'Tăng số shard của index lên gấp đôi'],
      k: 1,
      why: 'Refresh sau mỗi lần ghi làm ES quá tải.',
    },
    {
      q: 'Muốn đổi kiểu của một trường trong ES. Cách làm đúng?',
      a: ['Sửa trực tiếp mapping của index đang chạy', 'Xoá trường đó rồi thêm lại với kiểu mới', 'Tạo index mới, đổ dữ liệu, chuyển alias'],
      k: 2,
      why: 'ES không cho đổi kiểu của trường đã có.',
    },
    {
      q: 'Vì sao from + size sâu tốn kém trong ES?',
      a: ['Mỗi shard phải xếp hạng from + size kết quả', 'ES phải đọc lại toàn bộ index từ đĩa mỗi lần', 'Kết quả bị nén lại trước khi trả về cho client'],
      k: 0,
      why: 'Mặc định chặn ở 10 nghìn; duyệt sâu dùng search_after.',
    },
    {
      q: 'Tỉ lệ "tìm ra 0 kết quả" giúp phát hiện gì?',
      a: ['ES đang thiếu RAM trên một vài node nên bỏ bớt kết quả', 'Bộ phân tích thiếu cách xử lý như không dấu hay đồng nghĩa', 'Database nguồn đang bị khoá bởi một giao dịch chạy rất dài'],
      k: 1,
      why: 'Xem từ khoá nào hay rơi vào đó.',
    },
    {
      q: 'Vì sao bỏ dấu tiếng Việt khi phân tích là một đánh đổi?',
      a: ['Vì index sẽ lớn gấp đôi khi lưu thêm bản bỏ dấu', 'Vì ES không hỗ trợ tìm chữ tiếng Việt có dấu', 'Vì "bàn" và "bán" thành cùng một từ'],
      k: 2,
      why: 'Người gõ không dấu tìm được, đổi lại độ chính xác giảm.',
    },
  ],

  practice: {
    why: 'Gần như mọi sản phẩm có ô tìm kiếm. Làm bằng LIKE thì chậm và kết quả kém; dựng ES mà đồng bộ sai thì khách thấy giá cũ, sản phẩm đã ẩn vẫn hiện, và đội vận hành phải dựng lại index giữa đêm.',
    scene: 'Sàn thương mại có 5 triệu sản phẩm trên MySQL. Trang tìm kiếm cần xếp theo độ liên quan và độ bán chạy, bộ lọc theo hãng và khoảng giá, và tìm được khi người dùng gõ không dấu.',
    how: [
      'Dùng Elasticsearch với analyzer icu_folding cho trường tên, giữ thêm một trường có dấu để tăng điểm khi gõ đúng dấu.',
      'Đồng bộ bằng Debezium đọc binlog vào Kafka, consumer cập nhật ES theo id, thử lại khi lỗi.',
      'Ứng dụng gọi alias products; đổi mapping bằng products_v2 và chuyển alias.',
      'Job mỗi giờ so 1000 sản phẩm ngẫu nhiên giữa MySQL và ES; dashboard độ trễ đồng bộ và tỉ lệ tìm ra 0 kết quả.',
    ],
    code: `PUT /products_v2
{
  "settings": { "analysis": { "analyzer": {
    "vi_fold": { "tokenizer": "icu_tokenizer", "filter": ["lowercase", "icu_folding"] } } } },
  "mappings": { "properties": {
    "name":  { "type": "text", "analyzer": "vi_fold",
               "fields": { "exact": { "type": "text", "analyzer": "standard" } } },
    "brand": { "type": "keyword" },
    "price": { "type": "scaled_float", "scaling_factor": 100 },
    "sold":  { "type": "integer" } } }
}`,
    mistakes: [
      'Ghi database rồi gọi ES trong cùng request, không có cơ chế thử lại.',
      'Gọi thẳng tên index thay vì alias, nên đổi mapping phải sửa và deploy lại code.',
      'Coi ES là nơi lưu chính và không còn cách dựng lại từ database.',
    ],
  },
};
