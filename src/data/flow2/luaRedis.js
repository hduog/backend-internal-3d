// Lua script trong Redis: vì sao GET rồi DECR vẫn bán quá tồn kho, và cách gom thành một bước nguyên tử.
// Viết lại từ kiến thức chung và tài liệu Redis, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const L = (...vs) => vs.map((v) => (typeof v === 'string' ? { v } : v));

export const luaRedis = {
  id: 'lua-redis',
  kind: 'flow',
  m: 'app',
  map: [4.2, -4.6, 1],
  title: 'Lua script trong Redis',
  sub: 'Mỗi lệnh Redis là nguyên tử, vậy mà flash sale vẫn bán quá tồn kho. Lệnh chen giữa, MULTI, WATCH, Lua script, và những bẫy khi chạy trên cluster.',
  min: 9,
  legend: ['req', 'res', 'err', 'data'],
  legendNames: { req: 'Lệnh gửi', res: 'Trả về', err: 'Sai hoặc chặn', data: 'Script' },

  groups: [],

  nodes: [
    { id: 'a1', icon: 'server', x: 110, y: 160, t: 'App 1', s: 'khách A mua' },
    { id: 'a2', icon: 'server', x: 110, y: 390, t: 'App 2', s: 'khách B mua' },
    { id: 'rd', icon: 'cache', x: 480, y: 250, t: 'Redis', s: 'stock:sku9 = 1' },
    { id: 'lg', icon: 'log', x: 820, y: 170, cap: 5, t: 'Lệnh', offs: false, arrow: true, items: [] },
    { id: 'sc', icon: 'box', g: 'code', tint: '#7c55c9', x: 820, y: 340, w: 210, h: 56, t: 'Lua script', s: 'kiểm tra rồi trừ', o: 0 },
    { id: 'ks', icon: 'table', x: 580, y: 390, cw: 110, cols: ['key', 'slot'], rows: [], t: 'Redis Cluster', o: 0 },
  ],

  links: [
    { id: 'L1', a: 'a1', b: 'rd', k: 'req' },
    { id: 'L2', a: 'a2', b: 'rd', k: 'req' },
  ],

  steps: [
    {
      name: 'Bán quá tồn kho',
      tag: 'Vấn đề',
      head: 'Còn 1 sản phẩm, bán ra 2 đơn',
      say: 'Flash sale, tồn kho để trong Redis, chỉ còn một sản phẩm. Code rất đơn giản: GET tồn kho, nếu lớn hơn không thì DECR. Hai khách bấm mua cùng lúc trên hai máy app khác nhau. Kết quả: hai đơn thành công, tồn kho thành âm một. Ai cũng nói Redis chạy một luồng, mỗi lệnh là nguyên tử. Vậy sai ở đâu?',
      set: { rd: { st: 'bad', b: 'âm 1', s: 'stock:sku9 = -1' }, a1: { st: 'ok', b: 'đã bán' }, a2: { st: 'ok', b: 'đã bán' } },
      go: [
        { a: 'a1', b: 'rd', k: 'req', t: 'GET', n: 1 },
        { a: 'a2', b: 'rd', k: 'req', t: 'GET', n: 2, d: 300 },
      ],
    },
    {
      name: 'Hai thu ngân',
      tag: 'Ví von',
      head: 'Hai người cùng nhìn kệ thấy còn 1 hộp',
      say: 'Hình dung hai thu ngân cùng ngó lên kệ, cùng thấy còn một hộp, cùng nói với khách là còn hàng, rồi mới quay ra lấy. Việc nhìn và việc lấy là hai động tác tách rời. Muốn đúng, phải có một người đứng ở kệ làm cả nhìn lẫn lấy trong một động tác, người khác xếp hàng chờ.',
      set: { rd: { st: undefined, b: undefined, s: 'stock:sku9 = 1' }, a1: { st: undefined, b: undefined }, a2: { st: undefined, b: undefined } },
    },
    {
      name: 'Lệnh chen giữa',
      tag: 'Cơ chế',
      head: 'Mỗi lệnh nguyên tử, nhưng hai lệnh thì không',
      say: 'Redis đúng là chạy lệnh lần lượt trên một luồng. Nhưng GET và DECR là hai lệnh, đi qua mạng riêng. Giữa chúng, lệnh của app khác hoàn toàn có thể chen vào. Thứ tự thật là: GET của A thấy một, GET của B cũng thấy một, DECR của A, rồi DECR của B. Từng lệnh đều đúng, chỉ có cả chuỗi là sai. Đây là lỗi đọc rồi ghi, giống lost update trong database.',
      set: { lg: { items: L({ v: 'GETa', tone: 'info' }, { v: 'GETb', tone: 'info' }, { v: 'DECa', tone: 'warn' }, { v: 'DECb', tone: 'bad' }) }, rd: { st: 'bad', b: 'âm 1', s: 'stock:sku9 = -1' } },
      go: [
        { a: 'a1', b: 'rd', k: 'req', t: 'GET', n: 1 },
        { a: 'a2', b: 'rd', k: 'req', t: 'GET', n: 2, d: 300 },
        { a: 'a1', b: 'rd', k: 'req', t: 'DECR', n: 3, d: 700 },
        { a: 'a2', b: 'rd', k: 'err', t: 'DECR', n: 4, d: 1000 },
      ],
    },
    {
      name: 'INCR rồi EXPIRE',
      tag: 'Lỗi hay gặp',
      head: 'Rate limit: app chết giữa hai lệnh, key không bao giờ hết hạn',
      say: 'Cùng một kiểu lỗi xuất hiện ở rate limit. Code gọi INCR đếm số request, nếu kết quả là một thì gọi EXPIRE sáu mươi giây. Nếu app bị deploy hay chết đúng giữa hai lệnh, key được tạo mà không có thời hạn. Từ đó bộ đếm chỉ tăng, người dùng đó bị chặn mãi. Lỗi hiếm, nhưng xảy ra trên hàng triệu người dùng thì kiểu gì cũng gặp.',
      set: merge({ lg: { items: L({ v: 'INCR', tone: 'ok' }, { v: 'chết', tone: 'bad' }) }, rd: { st: 'bad', b: 'không TTL', s: 'rl:user7 = 1' }, a1: { st: 'bad', b: 'chết' }, a2: { st: undefined } }),
      go: [{ a: 'a1', b: 'rd', k: 'req', t: 'INCR', n: 1 }],
    },
    {
      name: 'MULTI và WATCH',
      tag: 'Cơ chế',
      head: 'MULTI gom lệnh, nhưng không cho quyết định giữa chừng',
      say: 'Redis có MULTI và EXEC: các lệnh xếp hàng rồi chạy liền một mạch, không ai chen vào. Nhưng kết quả của GET chỉ có sau EXEC, nên không thể viết nếu còn hàng thì trừ bên trong transaction. Muốn có điều kiện thì dùng WATCH: theo dõi key, nếu ai đó sửa key trước EXEC thì EXEC thất bại và em thử lại. Đó là khoá lạc quan. Tranh chấp cao như flash sale thì thử lại liên tục, rất tốn.',
      set: { lg: { items: L({ v: 'WATC', tone: 'info' }, { v: 'GET', tone: 'info' }, { v: 'MULT', tone: 'info' }, { v: 'EXEC', tone: 'warn' }) }, rd: { st: 'warn', b: 'EXEC thất bại', s: 'stock:sku9 = 1' }, a1: { st: 'warn', b: 'thử lại' } },
      go: [{ a: 'a1', b: 'rd', k: 'req', t: 'EXEC', n: 1 }],
    },
    {
      name: 'Gom vào Lua script',
      tag: 'Cách sửa',
      head: 'Lua script chạy trọn vẹn như một lệnh',
      say: 'Cách gọn nhất là Lua script. Em gửi cả đoạn logic lên Redis bằng EVAL: đọc tồn kho, nếu đủ thì trừ và trả một, không đủ thì trả không. Redis chạy cả script như một lệnh duy nhất, không lệnh nào khác chen giữa. Khách A trừ về không. Script của khách B chạy sau, thấy không, trả hết hàng. Đúng một đơn.',
      set: merge(show('sc'), { sc: { st: 'ok', b: 'nguyên tử' }, lg: { items: L({ v: 'EVAa', tone: 'ok' }, { v: 'EVAb', tone: 'ok' }) }, rd: { st: 'ok', b: undefined, s: 'stock:sku9 = 0' }, a1: { st: 'ok', b: 'đã bán' }, a2: { st: 'warn', b: 'hết hàng' } }),
      go: [
        { a: 'sc', b: 'rd', k: 'data', t: 'EVAL', n: 1 },
        { a: 'a1', b: 'rd', k: 'req', t: 'EVAL A', n: 2, d: 400 },
        { a: 'a2', b: 'rd', k: 'req', t: 'EVAL B', n: 3, d: 800 },
        { a: 'rd', b: 'a2', k: 'res', t: '0', d: 1200 },
      ],
    },
    {
      name: 'EVALSHA và NOSCRIPT',
      tag: 'Cơ chế',
      head: 'Nạp một lần, gọi bằng SHA; sau failover phải nạp lại',
      say: 'Gửi nguyên đoạn script mỗi lần thì tốn băng thông. Thường em nạp script một lần bằng SCRIPT LOAD, nhận về mã SHA, rồi gọi bằng EVALSHA. Nhưng script cache chỉ nằm trong bộ nhớ. Redis khởi động lại hoặc failover sang node khác, cache trống, EVALSHA báo NOSCRIPT. Phần lớn thư viện client tự gửi lại script khi gặp lỗi này. Redis bảy có thêm FUNCTION, lưu bền và được sao chép sang replica.',
      set: { sc: { st: 'warn', b: 'NOSCRIPT', s: 'cache trống sau failover' }, a1: { st: 'warn', b: 'gửi lại' }, a2: { st: undefined, b: undefined }, lg: { items: L({ v: 'SHA', tone: 'bad' }, { v: 'EVAL', tone: 'ok' }) }, rd: { st: undefined } },
      go: [
        { a: 'a1', b: 'rd', k: 'err', t: 'EVALSHA', n: 1 },
        { a: 'a1', b: 'rd', k: 'req', t: 'EVAL', n: 2, d: 600 },
      ],
    },
    {
      name: 'Script chạy lâu',
      tag: 'Lỗi hay gặp',
      head: 'Script chạy lâu thì cả Redis đứng chờ',
      say: 'Mặt trái của nguyên tử: trong lúc script chạy, mọi client khác đều phải chờ. Một script lặp qua cả trăm nghìn key, hay gọi KEYS sao, là cả hệ thống dùng Redis đứng im. Quá ngưỡng thời gian, Redis không giết script mà bắt đầu trả lỗi BUSY cho người khác. SCRIPT KILL chỉ dừng được khi script chưa ghi gì. Giữ script ngắn, chạm ít key.',
      set: { sc: { st: 'bad', b: 'lặp 100 nghìn key', s: 'chạy 3 giây' }, rd: { st: 'bad', b: 'BUSY' }, a1: { st: 'bad', b: 'chờ' }, a2: { st: 'bad', b: 'chờ' }, lg: { items: L({ v: 'EVAL', tone: 'bad' }, { v: 'BUSY', tone: 'bad' }, { v: 'BUSY', tone: 'bad' }) } },
      go: [
        { a: 'a1', b: 'rd', k: 'err', t: 'GET', n: 1 },
        { a: 'a2', b: 'rd', k: 'err', t: 'SET', n: 2, d: 400 },
      ],
    },
    {
      name: 'Không có rollback',
      tag: 'Lỗi hay gặp',
      head: 'Lỗi giữa script: lệnh ghi trước đó vẫn còn',
      say: 'Nguyên tử ở đây nghĩa là không ai chen vào, không có nghĩa là tất cả hoặc không gì cả. Nếu script đã trừ tồn kho rồi mới lỗi ở dòng sau, ví dụ sai kiểu dữ liệu, thì phần đã trừ vẫn giữ nguyên. Redis không rollback. Cách viết an toàn: kiểm tra hết mọi điều kiện trước, các lệnh ghi để cuối cùng.',
      set: { sc: { st: 'warn', b: 'lỗi dòng 5', s: 'đã DECR ở dòng 3' }, rd: { st: 'warn', b: 'đã trừ', s: 'stock:sku9 = 0' }, a1: { st: 'bad', b: 'báo lỗi' }, a2: { st: undefined, b: undefined }, lg: { items: L({ v: 'DECR', tone: 'warn' }, { v: 'lỗi', tone: 'bad' }) } },
    },
    {
      name: 'Redis Cluster',
      tag: 'Lỗi hay gặp',
      head: 'Mọi key trong script phải cùng một slot',
      say: 'Trên Redis Cluster, mỗi key thuộc một slot, mỗi slot nằm trên một node. Script chạy trên một node duy nhất, nên mọi key nó chạm tới phải cùng slot, không thì Redis báo CROSSSLOT. Cách sửa là hash tag: đặt phần chung trong ngoặc nhọn, như stock ngoặc sku9 và sold ngoặc sku9, chỉ phần trong ngoặc được dùng để tính slot. Và luôn truyền tên key qua KEYS, đừng ghép tên key bên trong script, để cluster biết gửi script tới node nào.',
      set: merge(show('ks'), { ks: { st: 'ok', b: 'cùng slot', rows: [{ c: ['stock:sku9', '4211'], tone: 'bad' }, { c: ['stock:{sku9}', '1830'], tone: 'ok' }, { c: ['sold:{sku9}', '1830'], tone: 'ok' }] }, sc: { st: 'ok', b: 'KEYS[1], KEYS[2]', s: 'kiểm tra rồi trừ' }, rd: { st: undefined, b: undefined, s: 'stock:{sku9} = 1' }, a1: { st: undefined, b: undefined }, lg: { items: L({ v: 'CROS', tone: 'bad' }, { v: 'EVAL', tone: 'ok' }) } }),
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Đối soát số bán, xem SLOWLOG và lỗi NOSCRIPT, BUSY, CROSSSLOT',
      say: 'Lỗi chen lệnh không báo gì cả, chỉ lộ ra khi đối soát: số đơn bán ra lớn hơn tồn kho, hoặc người dùng bị rate limit chặn mãi. Hãy có job đối soát như vậy. Về hiệu năng, SLOWLOG GET cho thấy script nào chạy lâu, INFO commandstats cho thấy EVALSHA chiếm bao nhiêu thời gian. Và theo dõi ba loại lỗi trong log ứng dụng: NOSCRIPT, BUSY, CROSSSLOT.',
      set: merge(hide('ks'), { sc: { st: 'warn', b: 'SLOWLOG', s: 'kiểm tra rồi trừ' }, rd: { st: 'warn', b: 'commandstats' }, lg: { items: L({ v: 'NOSC', tone: 'warn' }, { v: 'BUSY', tone: 'warn' }, { v: 'CROS', tone: 'warn' }) } }),
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Đọc rồi ghi thì gom vào một script ngắn',
      say: 'Tóm lại. Mỗi lệnh Redis nguyên tử, nhưng chuỗi đọc rồi ghi thì không. Việc đơn giản thì dùng lệnh có sẵn như SET với NX và EX, hay dùng luôn giá trị INCR trả về. Logic có điều kiện thì gom vào Lua script: ngắn, kiểm tra trước ghi sau, key truyền qua KEYS và cùng slot. Logic dài hay cần gọi ra ngoài thì không thuộc về Redis.',
      set: { sc: { st: 'ok', b: undefined, s: 'kiểm tra rồi trừ' }, rd: { st: 'ok', b: undefined, s: 'stock:{sku9} = 0' }, a1: { st: undefined, b: undefined }, a2: { st: undefined, b: undefined }, lg: { items: L({ v: 'EVAa', tone: 'ok' }, { v: 'EVAb', tone: 'ok' }) } },
    },
  ],

  keys: [
    'Mỗi lệnh Redis là nguyên tử, nhưng GET rồi DECR là hai lệnh; lệnh của client khác có thể chen giữa.',
    'MULTI/EXEC không cho dùng kết quả đọc để quyết định giữa chừng; WATCH là khoá lạc quan, phải thử lại.',
    'Lua script chạy trọn vẹn như một lệnh, nhưng không rollback: kiểm tra trước, ghi sau cùng.',
    'Script chạy lâu chặn cả Redis; giữ ngắn, chạm ít key. EVALSHA cần xử lý NOSCRIPT sau failover.',
    'Trên Redis Cluster, mọi key của script phải cùng slot (hash tag {..}) và truyền qua KEYS.',
  ],
  code: `-- reserve.lua: trừ tồn kho nếu đủ
local stock = tonumber(redis.call('GET', KEYS[1]) or '0')
local qty = tonumber(ARGV[1])
if stock < qty then
  return 0
end
redis.call('DECRBY', KEYS[1], qty)
redis.call('HINCRBY', KEYS[2], ARGV[2], qty)   -- sold:{sku9}, theo user
return 1

# Gọi: hai key cùng hash tag để cùng slot trên cluster
EVALSHA <sha> 2 stock:{sku9} sold:{sku9} 1 user42

# Rate limit không cần script: đặt TTL ngay khi tạo
SET rl:user7:202612171200 0 NX EX 60
INCR rl:user7:202612171200`,
  quiz: [
    {
      q: 'Vì sao GET rồi DECR có thể bán quá tồn kho dù mỗi lệnh Redis là nguyên tử?',
      a: ['Vì Redis chạy nhiều luồng nên DECR bị chạy đè lên nhau', 'Vì lệnh của client khác có thể chen giữa hai lệnh', 'Vì GET luôn đọc từ bản sao cũ trên replica'],
      k: 1,
      why: 'Từng lệnh nguyên tử, còn khoảng trống giữa GET và DECR thì không ai bảo vệ.',
    },
    {
      q: 'Gọi INCR rồi EXPIRE riêng cho rate limit có rủi ro gì?',
      a: ['Key có thể không bao giờ hết hạn nếu app chết giữa chừng', 'INCR sẽ đặt bộ đếm về không mỗi lần được gọi lại', 'EXPIRE làm mất toàn bộ giá trị đã đếm trước đó'],
      k: 0,
      why: 'Hai lệnh tách rời; chết sau INCR là key không có TTL, người dùng bị chặn mãi.',
    },
    {
      q: 'Vì sao trong MULTI/EXEC không viết được "nếu còn hàng thì trừ"?',
      a: ['Vì MULTI khoá toàn bộ Redis cho tới khi gọi EXEC', 'Vì MULTI chỉ nhận lệnh ghi, không nhận lệnh đọc nào', 'Vì kết quả đọc chỉ có sau EXEC'],
      k: 2,
      why: 'Các lệnh chỉ được xếp hàng; không có bước nào dùng kết quả để rẽ nhánh.',
    },
    {
      q: 'Lua script trong Redis đảm bảo điều gì?',
      a: ['Không lệnh nào khác chen vào giữa script', 'Script tự hoàn tác mọi lệnh nếu có lỗi giữa chừng', 'Script chạy song song trên mọi node của cluster'],
      k: 0,
      why: 'Redis chạy cả script như một lệnh; ai khác cũng phải chờ.',
    },
    {
      q: 'Script đã chạy DECRBY rồi lỗi ở dòng sau. Kết quả?',
      a: ['Redis tự hoàn tác lệnh DECRBY trước đó cho em', 'Lệnh DECRBY đã chạy vẫn giữ nguyên', 'Cả script được Redis chạy lại từ đầu một lần nữa'],
      k: 1,
      why: 'Redis không rollback; vì vậy nên kiểm tra mọi điều kiện trước khi ghi.',
    },
    {
      q: 'Vì sao một script chạy lâu nguy hiểm?',
      a: ['Vì script chiếm hết bộ nhớ của Redis ngay khi chạy', 'Vì Redis tự xoá mọi script chạy quá một giây', 'Vì mọi client khác phải chờ nó'],
      k: 2,
      why: 'Redis chạy lệnh trên một luồng; script dài chặn tất cả.',
    },
    {
      q: 'Sau failover, EVALSHA báo NOSCRIPT. Vì sao?',
      a: ['Script cache chỉ nằm trong bộ nhớ', 'Mã SHA của script tự đổi sau mỗi lần Redis khởi động', 'Node mới được cấu hình không cho chạy Lua script'],
      k: 0,
      why: 'Node mới chưa nạp script; client cần gửi lại bằng EVAL hoặc SCRIPT LOAD.',
    },
    {
      q: 'Trên Redis Cluster, script dùng stock:sku9 và sold:sku9 báo CROSSSLOT. Sửa thế nào?',
      a: ['Chuyển sang MULTI/EXEC để cluster tự gom các key lại', 'Đặt tên key với hash tag {sku9}', 'Tăng số slot của cluster lên gấp đôi để đủ chỗ'],
      k: 1,
      why: 'Chỉ phần trong ngoặc nhọn được dùng để tính slot, nên hai key về cùng một node.',
    },
    {
      q: 'Vì sao nên truyền tên key qua KEYS thay vì ghép tên key trong script?',
      a: ['Để cluster biết gửi script tới node nào', 'Để script chạy nhanh hơn nhờ được Redis cache lại', 'Để Redis tự tạo index cho các key được truyền vào'],
      k: 0,
      why: 'Client và cluster chỉ nhìn thấy KEYS để định tuyến và kiểm tra slot.',
    },
    {
      q: 'Lệnh nào tạo key kèm thời hạn trong một bước?',
      a: ['SETEX rồi PERSIST ngay sau đó', 'SET key val NX EX 60', 'GETSET rồi EXPIRE cho key vừa đặt'],
      k: 1,
      why: 'SET với NX và EX tạo key và TTL cùng lúc, không có khoảng trống ở giữa.',
    },
    {
      q: 'Cách tìm script chạy chậm trong Redis?',
      a: ['Bật MONITOR trên production và để cả ngày', 'Chạy SCRIPT FLUSH rồi đo lại thời gian phản hồi', 'Xem SLOWLOG GET'],
      k: 2,
      why: 'SLOWLOG ghi các lệnh, kể cả EVAL và EVALSHA, chạy quá ngưỡng; MONITOR quá nặng cho production.',
    },
    {
      q: 'Script vượt ngưỡng thời gian chạy. Redis làm gì?',
      a: ['Tự giết script và hoàn tác mọi thay đổi', 'Chuyển script sang chạy nền ở luồng khác', 'Trả BUSY cho client khác, script vẫn chạy'],
      k: 2,
      why: 'Redis không tự giết script; SCRIPT KILL chỉ dùng được khi script chưa ghi gì.',
    },
  ],

  practice: {
    why: 'Bất cứ chỗ nào dùng Redis cho tồn kho, rate limit, khoá phân tán hay đếm lượt, đều có chuỗi đọc rồi ghi. Lỗi không hiện khi test một người dùng, chỉ lộ ra khi tải cao, đúng lúc đắt nhất.',
    scene: 'Sàn bán hàng chạy flash sale 1000 sản phẩm, 50 nghìn người bấm trong một phút. Tồn kho giữ trong Redis Cluster để chịu tải, đơn hàng ghi vào MySQL sau. Mỗi người chỉ được mua tối đa 2 sản phẩm.',
    how: [
      'Một Lua script làm trọn: kiểm tra tồn kho, kiểm tra số đã mua của người đó, trừ tồn kho, cộng số đã mua.',
      'Key đặt hash tag theo sản phẩm, ví dụ stock:{sku9} và bought:{sku9}, để cùng slot.',
      'Nạp script lúc khởi động, gọi bằng EVALSHA; thư viện client tự xử lý NOSCRIPT.',
      'Job đối soát đếm đơn trong MySQL so với số đã trừ trong Redis; lệch thì báo động.',
    ],
    code: `// Spring Data Redis
private static final RedisScript<Long> RESERVE =
    RedisScript.of(new ClassPathResource("reserve.lua"), Long.class);

long ok = redis.execute(RESERVE,
    List.of("stock:{" + sku + "}", "bought:{" + sku + "}"),
    String.valueOf(qty), userId, String.valueOf(MAX_PER_USER));
if (ok == 0) throw new SoldOutException(sku);
// Ghi đơn vào MySQL; nếu thất bại thì gọi script trả lại tồn kho`,
    mistakes: [
      'Đặt vòng lặp quét nhiều key, hay gọi KEYS, trong script và làm cả Redis đứng.',
      'Ghép tên key bên trong script, chạy trên cluster thì báo lỗi hoặc rơi nhầm node.',
      'Trừ tồn kho ở đầu script rồi mới kiểm tra giới hạn mỗi người; lỗi giữa chừng làm mất hàng mà không có đơn.',
    ],
  },
};
