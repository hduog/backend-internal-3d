// Chặn spam bằng Redis Cluster: cửa sổ cố định, cửa sổ trượt, token bucket bằng Lua, hash tag, hot key, khi Redis sập.
// Viết lại từ kiến thức chung, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const C = (...vs) => vs.map((v) => (typeof v === 'string' ? { v, tone: 'info' } : v));
const bad = (v) => ({ v, tone: 'bad' });
const ok = (v) => ({ v, tone: 'ok' });

const SH = {
  base: [{ c: ['A', 'rl:{u42}', '3'] }, { c: ['B', 'rl:{u77}', '1'] }, { c: ['C', 'rl:{u90}', '2'] }],
  hot: [{ c: ['A', 'rl:{u42}', '3'] }, { c: ['B', 'otp:all', '9k'], tone: 'bad' }, { c: ['C', 'rl:{u90}', '2'] }],
  split: [{ c: ['A', 'otp:all:0', '3k'], tone: 'ok' }, { c: ['B', 'otp:all:1', '3k'], tone: 'ok' }, { c: ['C', 'otp:all:2', '3k'], tone: 'ok' }],
};

export const rateLimitRedis = {
  id: 'chan-spam-redis',
  kind: 'flow',
  m: 'app',
  map: [5.6, -5.2, 1],
  title: 'Chặn spam trên Redis Cluster',
  sub: 'Bot gửi 5000 yêu cầu OTP mỗi phút, mỗi tin tốn tiền thật. Cửa sổ cố định, cửa sổ trượt, token bucket, giữ khoá đúng shard trên Redis Cluster, và làm gì khi chính Redis chậm.',
  min: 10,
  legend: ['req', 'res', 'err', 'read'],
  legendNames: { req: 'Request', res: 'Cho qua', err: 'Chặn 429', read: 'Đếm' },

  groups: [],

  nodes: [
    { id: 'bt', icon: 'client', x: 110, y: 160, t: 'Bot', s: '5000 OTP mỗi phút' },
    { id: 'us', icon: 'client', x: 110, y: 390, t: 'Người dùng thật', s: '1 OTP mỗi lần đăng nhập' },
    { id: 'gw', icon: 'server', x: 480, y: 160, t: 'API gửi OTP', s: 'mỗi tin SMS tốn tiền' },
    { id: 'wn', icon: 'log', x: 480, y: 390, cap: 8, t: 'Đếm', offs: false, arrow: false, items: [] },
    { id: 'rd', icon: 'cache', x: 820, y: 160, t: 'Redis Cluster', s: '3 shard' },
    { id: 'sh', icon: 'table', x: 800, y: 370, cw: 84, cols: ['shard', 'key', 'dem'], rows: SH.base, t: 'Ai đang ở đâu', o: 0 },
  ],

  links: [
    { id: 'L1', a: 'bt', b: 'gw', k: 'req' },
    { id: 'L2', a: 'us', b: 'gw', k: 'req' },
    { id: 'L3', a: 'gw', b: 'rd', k: 'read' },
  ],

  steps: [
    {
      name: 'Hoá đơn SMS',
      tag: 'Vấn đề',
      head: 'Bot gọi API gửi OTP 5000 lần mỗi phút',
      say: 'API gửi mã OTP qua SMS, mỗi tin tốn vài trăm đồng. Một đêm có bot gọi API này năm nghìn lần mỗi phút, tới những số điện thoại ngẫu nhiên. Sáng ra hoá đơn SMS bằng cả tháng. Trang đăng nhập cũng bị dò mật khẩu cùng kiểu. Cần một cái van: mỗi người chỉ được gọi bao nhiêu lần trong bao lâu. Vì có nhiều pod, cái van đó phải nằm ở chỗ dùng chung, thường là Redis.',
      set: { bt: { st: 'bad', b: '5000 / phút' }, gw: { st: 'bad', b: 'gửi hết' }, wn: { st: 'bad', items: C(bad('otp'), bad('otp'), bad('otp'), bad('otp'), bad('otp'), bad('otp'), bad('otp'), bad('otp')) } },
      go: [
        { a: 'bt', b: 'gw', k: 'err', t: 'gửi OTP', n: 1 },
        { a: 'bt', b: 'gw', k: 'err', t: 'gửi OTP', d: 200 },
        { a: 'bt', b: 'gw', k: 'err', t: 'gửi OTP', d: 400 },
      ],
    },
    {
      name: 'Xô nước nhỏ giọt',
      tag: 'Ví von',
      head: 'Mỗi người một xô token, rót thêm đều đặn',
      say: 'Hình dung mỗi người dùng có một cái xô chứa tối đa năm đồng xu. Mỗi lần gửi OTP thì lấy ra một đồng. Cứ mỗi phút, xô được bỏ thêm một đồng, đầy thì thôi. Người thật dùng thoải mái vì xô hiếm khi cạn. Bot rút sạch năm đồng trong một giây, sau đó chỉ còn được một lần mỗi phút. Đó là token bucket, một trong vài cách đếm mà bài này đi qua.',
      set: { bt: { st: undefined, b: undefined }, gw: { st: undefined, b: undefined }, wn: { st: undefined, items: C(ok('xu'), ok('xu'), ok('xu'), ok('xu'), ok('xu')) } },
    },
    {
      name: 'Cửa sổ cố định',
      tag: 'Cơ chế',
      head: 'INCR một key theo phút, quá ngưỡng thì chặn',
      say: 'Cách đơn giản nhất: key gồm người dùng và phút hiện tại, ví dụ rl u42 phút 1205. Mỗi request gọi INCR, lần đầu thì đặt hạn sống sáu mươi giây. Kết quả lớn hơn năm thì trả 429 Too Many Requests kèm Retry After. Một lệnh Redis, rất rẻ. Nhớ bài Lua: INCR và EXPIRE phải đi cùng nhau trong một script, không thì có ngày key sống mãi.',
      set: { gw: { st: 'ok', b: 'INCR rl:u42:1205' }, rd: { st: 'ok', b: '6 > 5: chặn' }, bt: { st: 'bad', b: '429' }, wn: { st: 'info', b: 'phút 12:05', items: C('1', '2', '3', '4', '5', bad('6')) } },
      go: [
        { a: 'gw', b: 'rd', k: 'read', t: 'INCR', n: 1 },
        { a: 'gw', b: 'bt', k: 'err', t: '429', n: 2, d: 600 },
      ],
    },
    {
      name: 'Biên cửa sổ',
      tag: 'Lỗi hay gặp',
      head: '5 request cuối phút trước, 5 request đầu phút sau',
      say: 'Cửa sổ cố định có một lỗ: bot gửi năm request ở giây năm mươi chín của phút trước và năm request ở giây đầu của phút sau. Mỗi phút đều chỉ năm, nhưng trong hai giây nó gửi được mười, gấp đôi giới hạn. Với OTP thì có thể chấp nhận. Với những giới hạn chặt hơn, cần cách đếm trượt theo thời gian thật.',
      set: { gw: { st: 'warn', b: '10 trong 2 giây' }, rd: { st: 'warn', b: 'hai key khác nhau' }, bt: { st: 'warn', b: 'lách biên' }, wn: { st: 'warn', b: '12:05:59 | 12:06:00', items: C(bad('59'), bad('59'), bad('59'), bad('59'), bad('59'), bad('00'), bad('00'), bad('00')) } },
      go: [
        { a: 'bt', b: 'gw', k: 'err', t: '5 lúc :59', n: 1 },
        { a: 'bt', b: 'gw', k: 'err', t: '5 lúc :00', n: 2, d: 500 },
      ],
    },
    {
      name: 'Cửa sổ trượt',
      tag: 'Cơ chế',
      head: 'Sorted set lưu từng mốc thời gian, xoá mốc quá 60 giây',
      say: 'Cửa sổ trượt chính xác dùng sorted set: mỗi request thêm một phần tử có điểm là thời điểm hiện tại, xoá các phần tử cũ hơn sáu mươi giây, rồi đếm. Bao giờ cũng là đúng sáu mươi giây vừa qua, không có biên. Đổi lại, mỗi request là một phần tử trong bộ nhớ: giới hạn một nghìn request mỗi phút cho một triệu người là một tỉ phần tử. Có biến thể nhẹ hơn là ước lượng từ hai cửa sổ cố định liền nhau.',
      set: { gw: { st: 'ok', b: 'ZADD + ZREMRANGE' }, rd: { st: 'info', b: '1 phần tử / request' }, bt: { st: 'ok', b: 'không lách được' }, wn: { st: 'ok', b: '60 giây vừa qua', items: C('t-55', 't-40', 't-31', 't-12', 't-3') } },
      go: [{ a: 'gw', b: 'rd', k: 'read', t: 'ZADD, ZCARD', n: 1 }],
    },
    {
      name: 'Token bucket bằng Lua',
      tag: 'Cách sửa',
      head: 'Một hash lưu số token và lần rót cuối; một script tính tất cả',
      say: 'Token bucket chỉ cần hai giá trị mỗi người: số token còn lại và thời điểm rót gần nhất. Mỗi request, một script Lua tính số token được rót thêm từ lần trước, cộng vào, rồi trừ một nếu còn. Tất cả trong một script nên nguyên tử, dù có hai trăm pod cùng gọi. Bộ nhớ nhỏ, cho phép dồn nhanh vài lần rồi giữ tốc độ đều, đúng hành vi của người dùng thật.',
      set: { gw: { st: 'ok', b: 'EVALSHA bucket' }, rd: { st: 'ok', b: 'HSET tokens, ts' }, us: { st: 'ok', b: 'dùng thoải mái' }, bt: { st: 'bad', b: '1 / phút' }, wn: { st: 'ok', b: 'còn 3 / 5', items: C(ok('xu'), ok('xu'), ok('xu')) } },
      go: [
        { a: 'us', b: 'gw', k: 'req', t: 'gửi OTP', n: 1 },
        { a: 'gw', b: 'rd', k: 'read', t: 'script', n: 2, d: 400 },
        { a: 'gw', b: 'us', k: 'res', t: 'đã gửi', d: 800 },
      ],
    },
    {
      name: 'Khoá phải cùng shard',
      tag: 'Cơ chế',
      head: 'Script dùng nhiều key thì mọi key phải nằm cùng một slot',
      say: 'Redis Cluster chia key ra mười sáu nghìn ba trăm tám mươi tư slot trên nhiều shard. Một script đụng tới hai key ở hai slot khác nhau sẽ bị từ chối với lỗi CROSSSLOT. Nếu giới hạn của bạn dùng hai key cho một người, ví dụ theo phút và theo giờ, đặt phần chung trong ngoặc nhọn, như rl ngoặc u42. Redis chỉ băm phần trong ngoặc, nên mọi key của u42 rơi vào cùng một slot.',
      set: merge(show('sh'), { sh: { st: 'ok', b: 'hash tag {u42}', rows: SH.base }, rd: { st: 'info', b: '16384 slot' }, wn: { st: undefined, b: undefined }, bt: { st: undefined, b: undefined }, us: { st: undefined, b: undefined } }),
      go: [{ a: 'rd', b: 'sh', k: 'read', t: 'slot của {u42}', n: 1 }],
    },
    {
      name: 'Hot key',
      tag: 'Lỗi hay gặp',
      head: 'Một key đếm chung dồn mọi request vào một shard',
      say: 'Bạn thêm một giới hạn toàn cục: cả hệ thống không gửi quá mười nghìn OTP mỗi phút. Một key otp all, và mọi request trên mọi pod đều gọi vào nó. Key đó nằm trên một shard duy nhất. Shard B chạy trăm phần trăm CPU trong khi A và C rảnh. Cách sửa: chia thành nhiều key con, mỗi request chọn ngẫu nhiên một key, giới hạn mỗi key bằng tổng chia số key. Hoặc mỗi pod đếm sơ bộ trong bộ nhớ rồi mới hỏi Redis.',
      set: { sh: { st: 'bad', b: 'shard B 100% CPU', rows: SH.hot }, rd: { st: 'bad', b: 'một shard nóng' }, gw: { st: 'warn', b: 'INCR otp:all' } },
      go: [
        { a: 'gw', b: 'rd', k: 'err', t: 'otp:all', n: 1 },
        { a: 'rd', b: 'sh', k: 'err', t: 'tất cả vào B', n: 2, d: 500 },
      ],
    },
    {
      name: 'Chia nhỏ key',
      tag: 'Cách sửa',
      head: 'N key con trên N shard, mỗi key giữ một phần giới hạn',
      say: 'Sau khi chia thành ba key con, otp all 0, 1, 2, mỗi key giữ một phần ba giới hạn và rơi vào các slot khác nhau. Tải chia đều ba shard. Độ chính xác giảm đi một chút vì mỗi key đếm riêng, nhưng với giới hạn toàn cục thì sai số vài phần trăm hoàn toàn chấp nhận được. Cùng ý đó áp dụng cho một IP rất nhiều người dùng chung.',
      set: { sh: { st: 'ok', b: 'chia đều', rows: SH.split }, rd: { st: 'ok', b: '3 shard đều tải' }, gw: { st: 'ok', b: 'otp:all:{0..2}' } },
      go: [{ a: 'rd', b: 'sh', k: 'read', t: 'rải đều', n: 1 }],
    },
    {
      name: 'Khi Redis chậm',
      tag: 'Lỗi hay gặp',
      head: 'Cho qua hết hay chặn hết? Quyết định trước, đừng để mặc định',
      say: 'Rồi một hôm Redis chậm hoặc mất kết nối. Code mặc định có thể treo chờ, kéo theo cả API. Hãy đặt timeout ngắn, vài chục mili giây, và quyết định trước khi lỗi thì làm gì. Với API thông thường, cho qua thì người dùng không bị ảnh hưởng. Với API tốn tiền như OTP hay nhạy cảm như đăng nhập, dùng một giới hạn dự phòng trong bộ nhớ của từng pod, chặt hơn, thay vì mở toang.',
      set: merge(hide('sh'), { rd: { st: 'bad', b: 'timeout' }, gw: { st: 'warn', b: 'giới hạn dự phòng' }, bt: { st: 'warn', b: 'vẫn bị chặn' }, us: { st: 'ok', b: 'vẫn nhận OTP' }, wn: { st: 'warn', b: 'đếm trong pod', items: C('1', '2', bad('3')) } }),
      go: [
        { a: 'gw', b: 'rd', k: 'err', t: 'timeout 30 ms', n: 1 },
        { a: 'gw', b: 'bt', k: 'err', t: '429', n: 2, d: 600 },
      ],
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Tỉ lệ 429 theo route, key bị chặn nhiều nhất, tải từng shard',
      say: 'Theo dõi số request bị chặn theo từng API và từng loại khoá: người dùng, IP, số điện thoại. Xem danh sách khoá bị chặn nhiều nhất, để thấy bot và cả những trường hợp chặn nhầm, như cả một toà văn phòng dùng chung IP. Theo dõi số lệnh mỗi giây và CPU của từng shard Redis, chênh lệch lớn là có hot key. Và đặt cảnh báo trên chính chi phí SMS mỗi giờ.',
      set: { rd: { st: 'info', b: 'ops theo shard' }, gw: { st: 'info', b: '429 theo route' }, bt: { st: 'info', b: 'top key bị chặn' }, us: { st: undefined, b: undefined }, wn: { st: 'info', b: 'chi phí SMS / giờ', items: [] } },
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Đếm nguyên tử, khoá đúng shard, không dồn vào một key',
      say: 'Tóm lại. Cửa sổ cố định đơn giản nhưng lách được ở biên. Cửa sổ trượt chính xác nhưng tốn bộ nhớ. Token bucket bằng một script Lua vừa rẻ vừa chịu được người dùng dồn nhanh. Trên Redis Cluster, dùng hash tag để key của một người cùng slot, và chia nhỏ những key đếm chung. Quyết định trước hành vi khi Redis lỗi, và luôn trả 429 kèm thời gian thử lại.',
      set: { rd: { st: 'ok', b: undefined }, gw: { st: 'ok', b: undefined }, bt: { st: 'bad', b: '429' }, us: { st: 'ok', b: undefined }, wn: { st: 'ok', b: undefined, items: C(ok('xu'), ok('xu'), ok('xu')) } },
    },
  ],

  keys: [
    'Cửa sổ cố định (INCR + EXPIRE trong một script): rẻ, nhưng có thể gấp đôi ở biên cửa sổ.',
    'Cửa sổ trượt bằng sorted set: chính xác, tốn một phần tử cho mỗi request.',
    'Token bucket bằng Lua: hai giá trị mỗi người, nguyên tử, cho phép dồn nhanh có giới hạn.',
    'Redis Cluster: hash tag {u42} để mọi key của một người cùng slot; chia nhỏ key đếm chung để tránh hot key.',
    'Đặt timeout ngắn và quyết định trước khi Redis lỗi; trả 429 kèm Retry-After.',
  ],
  code: `-- token_bucket.lua  KEYS[1] = rl:{u42}   ARGV: capacity, rate/giây, now (ms)
local cap, rate, now = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3])
local b = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(b[1]) or cap
local ts = tonumber(b[2]) or now
tokens = math.min(cap, tokens + (now - ts) / 1000 * rate)
local allowed = tokens >= 1
if allowed then tokens = tokens - 1 end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(cap / rate * 1000))
return allowed and 1 or 0`,
  quiz: [
    {
      q: 'Vì sao bộ đếm giới hạn thường nằm trong Redis thay vì trong bộ nhớ từng pod?',
      a: ['Vì Redis tự chặn bot mà không cần viết thêm code nào', 'Vì có nhiều pod, cần một chỗ đếm dùng chung', 'Vì bộ nhớ của pod không cho phép lưu số nguyên'],
      k: 1,
      why: 'Đếm riêng từng pod thì bot chỉ cần rải request ra nhiều pod.',
    },
    {
      q: 'Lỗ hổng của cửa sổ cố định theo phút là gì?',
      a: ['Gửi dồn ở cuối phút trước và đầu phút sau được gấp đôi giới hạn', 'Không thể đặt thời hạn sống cho key đếm khi Redis chạy dạng Cluster nhiều shard', 'Mỗi request tốn một phần tử bộ nhớ trong Redis nên RAM tăng rất nhanh theo tải'],
      k: 0,
      why: 'Hai key khác nhau, mỗi key đều chưa vượt ngưỡng.',
    },
    {
      q: 'Cửa sổ trượt bằng sorted set có nhược điểm gì?',
      a: ['Không chính xác ở biên giữa hai phút liền nhau', 'Không chạy được trên Redis Cluster có nhiều shard', 'Tốn một phần tử bộ nhớ cho mỗi request'],
      k: 2,
      why: 'Giới hạn lớn nhân với nhiều người dùng là rất nhiều phần tử.',
    },
    {
      q: 'Token bucket cần lưu gì cho mỗi người dùng?',
      a: ['Danh sách thời điểm của mọi request trong một giờ qua', 'Số token còn lại và thời điểm rót gần nhất', 'Một bộ đếm riêng cho mỗi phút trong ngày hôm đó'],
      k: 1,
      why: 'Hai giá trị là đủ để tính số token được rót thêm.',
    },
    {
      q: 'Vì sao tính token bucket bằng một script Lua?',
      a: ['Để đọc, tính và ghi là một bước nguyên tử', 'Để Redis lưu dữ liệu xuống đĩa nhanh hơn', 'Để script tự chia key ra nhiều shard khác nhau'],
      k: 0,
      why: 'Nhiều pod cùng gọi không chen vào giữa được.',
    },
    {
      q: 'Script dùng hai key rl:u42:min và rl:u42:hour bị lỗi CROSSSLOT. Sửa thế nào?',
      a: ['Tắt chế độ cluster trên Redis để chạy script', 'Gọi hai script riêng rồi cộng kết quả ở ứng dụng', 'Đặt tên rl:{u42}:min và rl:{u42}:hour'],
      k: 2,
      why: 'Hash tag làm Redis chỉ băm phần trong ngoặc nhọn.',
    },
    {
      q: 'Một key đếm toàn cục làm một shard Redis chạy 100% CPU. Cách sửa?',
      a: ['Chia thành nhiều key con, mỗi key giữ một phần giới hạn', 'Thêm RAM cho shard đang nóng để nó chạy nhanh hơn hẳn các shard khác', 'Chuyển key đó sang một database Redis khác số trên cùng shard đó'],
      k: 0,
      why: 'Các key con rơi vào slot khác nhau nên tải được chia đều.',
    },
    {
      q: 'Redis mất kết nối. Với API gửi OTP tốn tiền, nên làm gì?',
      a: ['Treo request chờ Redis cho tới khi kết nối lại được hoàn toàn', 'Dùng giới hạn dự phòng chặt hơn trong bộ nhớ từng pod', 'Cho qua mọi request để người dùng thật không bị ảnh hưởng gì'],
      k: 1,
      why: 'Mở toang thì bot gửi bao nhiêu cũng được.',
    },
    {
      q: 'Response khi bị chặn nên có gì?',
      a: ['Mã 500 để bên gọi biết server đang có lỗi', 'Mã 200 với nội dung rỗng để bot không biết bị chặn', 'Mã 429 kèm header Retry-After'],
      k: 2,
      why: 'Bên gọi hợp lệ biết chờ bao lâu rồi thử lại.',
    },
    {
      q: 'Chặn theo IP có rủi ro gì?',
      a: ['Chặn nhầm nhiều người dùng chung một IP', 'Địa chỉ IP không thể dùng làm key trong Redis', 'Bot không bao giờ tự đổi được địa chỉ IP của mình'],
      k: 0,
      why: 'Văn phòng, trường học, mạng di động dùng chung IP qua NAT.',
    },
    {
      q: 'Chỉ số nào gợi ý có hot key trong Redis Cluster?',
      a: ['Tổng bộ nhớ của cả cụm tăng chậm và đều đặn mỗi ngày', 'Số lệnh mỗi giây chênh lệch lớn giữa các shard', 'Số key hết hạn mỗi phút tăng mạnh vào ban đêm'],
      k: 1,
      why: 'Một shard gánh phần lớn tải trong khi các shard khác rảnh.',
    },
    {
      q: 'INCR rồi mới EXPIRE bằng hai lệnh riêng có rủi ro gì?',
      a: ['INCR sẽ trả về số âm khi key đếm chưa tồn tại trong Redis', 'Redis Cluster từ chối mọi lệnh EXPIRE gửi ngay sau INCR', 'Pod chết giữa hai lệnh để lại key không bao giờ hết hạn'],
      k: 2,
      why: 'Người dùng đó bị chặn mãi; gộp hai lệnh vào một script.',
    },
  ],

  practice: {
    why: 'API gửi OTP, đăng nhập, quên mật khẩu, đăng ký, gửi email mời là những mục tiêu đầu tiên của bot. Thiếu giới hạn thì mất tiền SMS, bị dò mật khẩu, hoặc bị dùng để spam người khác bằng tên miền của bạn.',
    scene: 'Ví điện tử có API gửi OTP, chạy 40 pod, Redis Cluster 6 shard. Cần: mỗi số điện thoại tối đa 5 OTP mỗi giờ, mỗi IP 30 mỗi giờ, và cả hệ thống không quá 20 nghìn OTP mỗi phút.',
    how: [
      'Token bucket theo số điện thoại và theo IP, key dạng otp:{phone}, chạy bằng EVALSHA.',
      'Giới hạn toàn cục chia thành 12 key con otp:all:0..11, mỗi request chọn ngẫu nhiên một key.',
      'Timeout Redis 30 ms; lỗi thì dùng giới hạn dự phòng trong bộ nhớ pod, chặt gấp đôi.',
      'Dashboard: 429 theo loại khoá, top số điện thoại và IP bị chặn, ops mỗi shard, chi phí SMS mỗi giờ.',
    ],
    code: `public boolean allowOtp(String phone, String ip) {
  try {
    return bucket("otp:{" + phone + "}", 5, 5.0 / 3600)
        && bucket("ip:{" + ip + "}", 30, 30.0 / 3600)
        && bucket("otp:all:" + ThreadLocalRandom.current().nextInt(12), 1700, 1700.0 / 60);
  } catch (RedisCommandTimeoutException e) {
    return localFallback.tryAcquire(phone);   // chặt hơn, đếm trong pod
  }
}

private boolean bucket(String key, int cap, double ratePerSec) {
  Long ok = redis.evalsha(sha, ScriptOutputType.INTEGER, new String[] { key },
      String.valueOf(cap), String.valueOf(ratePerSec), String.valueOf(System.currentTimeMillis()));
  return ok == 1L;
}`,
    mistakes: [
      'Đếm trong bộ nhớ từng pod nên bot chỉ cần rải request ra nhiều pod.',
      'Một key đếm toàn cục duy nhất, dồn mọi request vào một shard.',
      'Không đặt timeout cho Redis, để Redis chậm kéo theo cả API.',
    ],
  },
};
