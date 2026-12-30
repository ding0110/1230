const cfg = window.BOOKING_CONFIG;
const $ = id => document.getElementById(id);
const money = n => `NT$ ${Number(n).toLocaleString("zh-TW")}`;
$("brandName").textContent = cfg.brand; $("footerBrand").textContent = cfg.brand;
$("tagline").textContent = cfg.tagline; $("year").textContent = new Date().getFullYear();
const serviceGrid = $("serviceGrid"), serviceSelect = $("service");
cfg.services.forEach((s,i)=>{
  const card=document.createElement("article"); card.className="service-card";
  card.innerHTML=`<div class="service-icon">${["✧","⌘","◈","✦"][i%4]}</div><h3></h3><p></p><div class="service-meta"><span>${s.duration} 分鐘</span><strong>${money(s.price)}</strong></div>`;
  card.querySelector("h3").textContent=s.name; card.querySelector("p").textContent=s.description;
  serviceGrid.append(card);
  const opt=document.createElement("option"); opt.value=s.id; opt.textContent=`${s.name}｜${money(s.price)}｜${s.duration} 分鐘`; serviceSelect.append(opt);
});
const selectedService=()=>cfg.services.find(s=>s.id===serviceSelect.value);
const dateInput=$("date"); const today=new Date(); dateInput.min=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
async function loadSlots(){
  const date=dateInput.value, service=selectedService(), timeSelect=$("time");
  timeSelect.innerHTML='<option value="">載入時段中…</option>';
  if(!date){timeSelect.innerHTML='<option value="">請先選擇日期</option>';return;}
  try{
    const r=await fetch(`/api/slots?date=${encodeURIComponent(date)}&service=${encodeURIComponent(service.id)}`);
    const data=await r.json(); timeSelect.innerHTML="";
    const available=data.slots||[];
    if(!available.length){timeSelect.innerHTML='<option value="">當日沒有可預約時段</option>';return;}
    timeSelect.innerHTML='<option value="">請選擇時間</option>';
    available.forEach(t=>{const o=document.createElement("option");o.value=t;o.textContent=t;timeSelect.append(o)});
  }catch{timeSelect.innerHTML='<option value="">無法載入時段，請稍後再試</option>'}
}
dateInput.addEventListener("change",loadSlots); serviceSelect.addEventListener("change",loadSlots);
$("bookingForm").addEventListener("submit",async e=>{
  e.preventDefault(); const btn=$("submitBooking"), msg=$("bookingMessage"); btn.disabled=true;msg.className="message";msg.textContent="正在送出預約…";
  const payload={serviceId:serviceSelect.value,date:dateInput.value,time:$("time").value,name:$("name").value.trim(),contact:$("contact").value.trim(),note:$("note").value.trim()};
  try{
    const r=await fetch("/api/bookings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const data=await r.json(); if(!r.ok)throw new Error(data.error||"預約失敗");
    msg.textContent=`預約已送出！你的預約編號：${data.booking.id}。請記下編號，等待服務提供者確認。`;
    $("bookingForm").reset();dateInput.min=new Date().toISOString().slice(0,10);await loadSlots();
  }catch(err){msg.className="message error";msg.textContent=err.message}
  finally{btn.disabled=false}
});
const chatPanel=$("chatPanel");function toggleChat(show){chatPanel.classList.toggle("hidden",!show)}
$("chatBubble").onclick=()=>toggleChat(chatPanel.classList.contains("hidden"));$("chatOpen").onclick=()=>toggleChat(true);$("chatClose").onclick=()=>toggleChat(false);
function addMessage(text,who){const el=document.createElement("div");el.className=who==="user"?"user-msg":"bot-msg";el.textContent=text;$("chatMessages").append(el);$("chatMessages").scrollTop=$("chatMessages").scrollHeight}
$("chatForm").addEventListener("submit",async e=>{
  e.preventDefault();const input=$("chatText"),q=input.value.trim();if(!q)return;input.value="";addMessage(q,"user");
  const wait=document.createElement("div");wait.className="bot-msg";wait.textContent="正在思考…";$("chatMessages").append(wait);
  try{const r=await fetch("/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:q})});const d=await r.json();if(!r.ok)throw new Error(d.error||"AI 暫時無法回覆");wait.textContent=d.reply}
  catch(err){wait.textContent=err.message}
});
$("adminOpen").onclick=()=>{$("adminModal").classList.remove("hidden");$("adminError").textContent=""};
$("adminClose").onclick=()=>$("adminModal").classList.add("hidden");
$("adminModal").addEventListener("click",e=>{if(e.target===$("adminModal"))$("adminModal").classList.add("hidden")});
let adminPassword="";
$("adminLoginBtn").onclick=async()=>{
  adminPassword=$("adminPassword").value; await loadAdmin();
};
async function loadAdmin(){
  $("adminError").textContent="";try{
    const r=await fetch("/api/admin/bookings",{headers:{"x-admin-password":adminPassword}});const d=await r.json();if(!r.ok)throw new Error(d.error||"登入失敗");
    $("adminLogin").classList.add("hidden");$("adminContent").classList.remove("hidden");
    const list=d.bookings;const pending=list.filter(x=>x.status==="待確認").length;
    $("adminStats").innerHTML=`<div class="stat"><strong>${list.length}</strong><small>全部預約</small></div><div class="stat"><strong>${pending}</strong><small>待確認</small></div><div class="stat"><strong>${list.filter(x=>x.status==="已確認").length}</strong><small>已確認</small></div>`;
    const root=$("adminList");root.innerHTML="";
    if(!list.length)root.textContent="目前還沒有預約資料。";
    list.forEach(b=>{
      const item=document.createElement("div");item.className="admin-item";
      const title=document.createElement("strong");title.textContent=`${b.date} ${b.time}｜${b.serviceName}`;item.append(title);
      const info=document.createElement("div");info.textContent=`${b.name}｜${b.contact}｜${b.status}｜編號 ${b.id}`;item.append(info);
      if(b.note){const note=document.createElement("div");note.textContent=`備註：${b.note}`;item.append(note)}
      const actions=document.createElement("div");actions.className="admin-actions";
      if(b.status==="待確認"){const ok=document.createElement("button");ok.className="confirm";ok.textContent="確認預約";ok.onclick=()=>updateBooking(b.id,"已確認");actions.append(ok)}
      if(b.status!=="已取消"){const no=document.createElement("button");no.className="cancel";no.textContent="取消預約";no.onclick=()=>updateBooking(b.id,"已取消");actions.append(no)}
      item.append(actions);root.append(item);
    });
  }catch(err){$("adminError").className="message error";$("adminError").textContent=err.message}
}
async function updateBooking(id,status){const r=await fetch(`/api/admin/bookings/${encodeURIComponent(id)}`,{method:"PATCH",headers:{"Content-Type":"application/json","x-admin-password":adminPassword},body:JSON.stringify({status})});const d=await r.json();if(!r.ok){$("adminError").textContent=d.error||"更新失敗";return}await loadAdmin()}
$("adminLogout").onclick=()=>{adminPassword="";$("adminContent").classList.add("hidden");$("adminLogin").classList.remove("hidden");$("adminPassword").value=""};
