const SERVICES = [
  {name:'個人諮詢',price:800,desc:'一對一需求討論與建議',icon:'✦'},
  {name:'專業服務',price:1200,desc:'依照需求安排專屬服務',icon:'◇'},
  {name:'後續追蹤',price:500,desc:'服務後的問題整理與追蹤',icon:'○'}
];
const TIMES = ['09:00','10:00','11:00','13:00','14:00','15:00','16:00','17:00'];
const $ = s => document.querySelector(s);
let adminPassword = '';
$('#year').textContent = new Date().getFullYear();
$('#services').innerHTML = SERVICES.map(s=>`<article class="service"><div class="symbol">${s.icon}</div><h3>${s.name}</h3><p>${s.desc}</p><div class="price">NT$ ${s.price.toLocaleString()}</div></article>`).join('');
$('#serviceSelect').innerHTML = '<option value="">請選擇服務</option>' + SERVICES.map(s=>`<option>${s.name}</option>`).join('');
const today = new Date(); $('#date').min = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
$('#date').addEventListener('change', async () => {
  const date = $('#date').value; $('#time').innerHTML = '<option value="">載入時段中…</option>';
  try { const res = await fetch('/api/availability?date='+encodeURIComponent(date)); const data = await res.json(); const taken = data.booked || []; $('#time').innerHTML = '<option value="">請選擇時間</option>' + TIMES.filter(t=>!taken.includes(t)).map(t=>`<option>${t}</option>`).join(''); if (TIMES.every(t=>taken.includes(t))) $('#time').innerHTML='<option value="">當日已額滿</option>'; }
  catch { $('#time').innerHTML = '<option value="">請重新選擇日期</option>'; }
});
$('#bookingForm').addEventListener('submit', async e => {
  e.preventDefault(); const data = Object.fromEntries(new FormData(e.currentTarget)); const out = $('#bookingMessage'); out.textContent='送出中…';
  try { const r=await fetch('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}); const result=await r.json(); if(!r.ok) throw new Error(result.error); out.textContent=`${result.message} 預約編號：${result.booking.id}`; e.currentTarget.reset(); $('#time').innerHTML='<option value="">請先選擇日期</option>'; }
  catch(err){out.textContent=err.message;}
});
$('#chatForm').addEventListener('submit', async e=>{e.preventDefault();const message=$('#chatInput').value.trim();if(!message)return;$('#chatAnswer').textContent='思考中…';try{const r=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message})});const d=await r.json();$('#chatAnswer').textContent=d.answer||d.error;}catch{$('#chatAnswer').textContent='目前無法連線，請稍後再試。';}});
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();const password=$('#adminPassword').value;const r=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});const d=await r.json();$('#adminMessage').textContent=d.ok?'登入成功':'登入失敗：'+(d.error||'請再試一次');if(d.ok){adminPassword=password;loadAdmin();}});
async function loadAdmin(){const r=await fetch('/api/bookings',{headers:{'x-admin-password':adminPassword}});const items=await r.json();if(!r.ok){$('#adminBookings').textContent=items.error||'讀取失敗';return;}$('#adminBookings').innerHTML=items.length?items.map(b=>`<div class="booking-row"><b>${escapeHtml(b.name)}</b>｜${escapeHtml(b.service)}<br>${escapeHtml(b.date)} ${escapeHtml(b.time)}｜${escapeHtml(b.contact)}<br>編號：${b.id}｜狀態：${b.status}<br><button data-id="${b.id}" data-status="confirmed">確認</button><button data-id="${b.id}" data-status="cancelled">取消</button></div>`).join(''):'目前沒有預約紀錄';}
$('#adminBookings').addEventListener('click',async e=>{const b=e.target.closest('button[data-id]');if(!b)return;await fetch('/api/bookings/'+b.dataset.id,{method:'PATCH',headers:{'Content-Type':'application/json','x-admin-password':adminPassword},body:JSON.stringify({status:b.dataset.status})});loadAdmin();});
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
