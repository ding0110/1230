const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'bookings.json');
const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'change-this-password';
const MIME = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml' };

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]');
function readBookings() { try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { return []; } }
function saveBookings(items) { fs.writeFileSync(DATA_FILE, JSON.stringify(items, null, 2)); }
function send(res, status, data, type='application/json; charset=utf-8') { res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options':'nosniff' }); res.end(type.startsWith('application/json') ? JSON.stringify(data) : data); }
function body(req) { return new Promise((resolve, reject) => { let raw=''; req.on('data', c => { raw += c; if (raw.length > 1e6) reject(new Error('資料太大')); }); req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('JSON 格式錯誤')); } }); req.on('error', reject); }); }
function admin(req) { return req.headers['x-admin-password'] === ADMIN_PASSWORD && ADMIN_PASSWORD !== 'change-this-password'; }
function clean(s, max=120) { return String(s || '').trim().slice(0, max); }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (req.method === 'GET' && url.pathname === '/api/health') return send(res, 200, { ok:true, name:'BlueTime' });
    if (req.method === 'GET' && url.pathname === '/api/availability') {
      const date = clean(url.searchParams.get('date'), 10);
      const booked = readBookings().filter(b => b.date === date && b.status !== 'cancelled').map(b => b.time);
      return send(res, 200, { booked });
    }
    if (req.method === 'GET' && url.pathname === '/api/bookings') {
      if (!admin(req)) return send(res, 401, { error:'請先登入管理員' });
      return send(res, 200, readBookings());
    }
    if (req.method === 'POST' && url.pathname === '/api/bookings') {
      const input = await body(req);
      const name = clean(input.name, 60), contact = clean(input.contact, 100), service = clean(input.service, 80), date = clean(input.date, 10), time = clean(input.time, 10), note = clean(input.note, 300);
      if (!name || !contact || !service || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return send(res, 400, { error:'請完整填寫姓名、聯絡方式、服務、日期與時間' });
      const bookings = readBookings();
      const conflict = bookings.some(b => b.date === date && b.time === time && b.status !== 'cancelled');
      if (conflict) return send(res, 409, { error:'這個時段已被預約，請選擇其他時間' });
      const booking = { id: crypto.randomUUID().slice(0,8).toUpperCase(), name, contact, service, date, time, note, status:'pending', createdAt:new Date().toISOString() };
      bookings.push(booking); saveBookings(bookings);
      return send(res, 201, { message:'預約成功！請記下預約編號。', booking });
    }
    if (req.method === 'POST' && url.pathname === '/api/admin/login') {
      const input = await body(req);
      if (clean(input.password, 200) !== ADMIN_PASSWORD || ADMIN_PASSWORD === 'change-this-password') return send(res, 401, { error:'管理員密碼錯誤或尚未設定' });
      return send(res, 200, { ok:true });
    }
    if (req.method === 'PATCH' && url.pathname.startsWith('/api/bookings/')) {
      if (!admin(req)) return send(res, 401, { error:'請先登入管理員' });
      const id = url.pathname.split('/').pop(); const input = await body(req);
      const bookings = readBookings(); const item = bookings.find(b => b.id === id);
      if (!item) return send(res, 404, { error:'找不到這筆預約' });
      if (!['pending','confirmed','cancelled'].includes(input.status)) return send(res, 400, { error:'狀態不正確' });
      item.status = input.status; saveBookings(bookings); return send(res, 200, item);
    }
    if (req.method === 'POST' && url.pathname === '/api/assistant') {
      const key = process.env.GEMINI_API_KEY;
      if (!key) return send(res, 503, { error:'AI 助理尚未設定 API Key。' });
      const input = await body(req); const question = clean(input.message, 500);
      if (!question) return send(res, 400, { error:'請輸入問題' });
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ contents:[{ parts:[{ text:`你是 BlueTime 個人服務預約網站的友善客服。請用繁體中文、簡短回答。若涉及實際預約，提醒使用者以網站表單為準。\n使用者問題：${question}` }] }] }) });
      const result = await response.json();
      if (!response.ok) return send(res, 502, { error:'AI 服務暫時無法使用，請稍後再試。' });
      return send(res, 200, { answer:result.candidates?.[0]?.content?.parts?.[0]?.text || '目前沒有取得回覆。' });
    }
    const filePath = path.resolve(PUBLIC, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!filePath.startsWith(PUBLIC + path.sep) && filePath !== path.join(PUBLIC,'index.html')) return send(res, 403, 'Forbidden', 'text/plain');
    fs.readFile(filePath, (err, data) => { if (err) return send(res, 404, '找不到頁面', 'text/plain; charset=utf-8'); send(res, 200, data, MIME[path.extname(filePath)] || 'application/octet-stream'); });
  } catch (err) { send(res, 500, { error: err.message || '伺服器發生錯誤' }); }
});
server.listen(PORT, () => console.log(`BlueTime running at http://localhost:${PORT}`));
