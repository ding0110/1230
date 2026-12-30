const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const ROOT=__dirname, PUBLIC=path.join(ROOT,"public"), DATA=path.join(ROOT,"data"), DB=path.join(DATA,"bookings.json");
const PORT=Number(process.env.PORT||3000);
fs.mkdirSync(DATA,{recursive:true}); if(!fs.existsSync(DB))fs.writeFileSync(DB,"[]");
function readBookings(){try{return JSON.parse(fs.readFileSync(DB,"utf8"))}catch{return []}}
function writeBookings(rows){fs.writeFileSync(DB,JSON.stringify(rows,null,2))}
function getConfig(){
  const src=fs.readFileSync(path.join(PUBLIC,"config.js"),"utf8");
  const match=src.match(/window\\.BOOKING_CONFIG\\s*=\\s*(\\{[\\s\\S]*\\});?/);
  if(!match)throw new Error("無法讀取 public/config.js");
  return Function('"use strict";return ('+match[1]+')')();
}
const config=getConfig();
const mime={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml"};
function send(res,status,data,type="application/json; charset=utf-8"){res.writeHead(status,{"Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin"});res.end(type.startsWith("application/json")?JSON.stringify(data):data)}
function body(req){return new Promise((resolve,reject)=>{let s="";req.on("data",c=>{s+=c;if(s.length>20000){reject(new Error("資料太大"));req.destroy()}});req.on("end",()=>{try{resolve(JSON.parse(s||"{}"))}catch{reject(new Error("資料格式錯誤"))}});req.on("error",reject)})}
function admin(req){const expected=process.env.ADMIN_PASSWORD;if(!expected)return false;const got=req.headers["x-admin-password"]||"";const a=Buffer.from(got),b=Buffer.from(expected);return a.length===b.length&&crypto.timingSafeEqual(a,b)}
function overlap(aStart,aDur,bStart,bDur){const m=s=>Number(s.slice(0,2))*60+Number(s.slice(3));return m(aStart)<m(bStart)+bDur&&m(bStart)<m(aStart)+aDur}
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,"http://localhost");
  try{
    if(req.method==="GET"&&url.pathname==="/api/slots"){
      const date=url.searchParams.get("date"), service=config.services.find(s=>s.id===url.searchParams.get("service"));
      if(!date||!service)return send(res,400,{error:"請選擇有效日期與服務"});
      const day=new Date(date+"T00:00:00");if(Number.isNaN(day.getTime())||date<new Date().toLocaleDateString("en-CA"))return send(res,400,{error:"日期無效"});
      const rows=readBookings().filter(b=>b.date===date&&b.status!=="已取消");
      const now=new Date(), today=date===new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
      const slots=config.times.filter(t=>{
        if(today){const [h,m]=t.split(":").map(Number);if(h*60+m<=now.getHours()*60+now.getMinutes())return false}
        return !rows.some(b=>{const other=config.services.find(s=>s.id===b.serviceId);return overlap(t,service.duration,b.time,other?.duration||60)});
      });
      return send(res,200,{slots});
    }
    if(req.method==="POST"&&url.pathname==="/api/bookings"){
      const d=await body(req), service=config.services.find(s=>s.id===d.serviceId);
      if(!service||!d.date||!d.time||!d.name?.trim()||!d.contact?.trim())return send(res,400,{error:"請完整填寫必填欄位"});
      if(d.name.length>60||d.contact.length>100||String(d.note||"").length>500)return send(res,400,{error:"輸入內容超過限制"});
      if(!config.times.includes(d.time))return send(res,400,{error:"此時段不開放預約"});
      const dateObj=new Date(d.date+"T00:00:00");if(Number.isNaN(dateObj.getTime())||d.date<new Date().toLocaleDateString("en-CA"))return send(res,400,{error:"請選擇有效日期"});
      const rows=readBookings().filter(b=>b.date===d.date&&b.status!=="已取消");
      const conflict=rows.some(b=>{const other=config.services.find(s=>s.id===b.serviceId);return overlap(d.time,service.duration,b.time,other?.duration||60)});
      if(conflict)return send(res,409,{error:"這個時段剛剛已被預約，請重新選擇"});
      const booking={id:"BK"+Date.now().toString(36).toUpperCase()+crypto.randomBytes(2).toString("hex").toUpperCase(),serviceId:service.id,serviceName:service.name,price:service.price,duration:service.duration,date:d.date,time:d.time,name:d.name.trim(),contact:d.contact.trim(),note:String(d.note||"").trim(),status:"待確認",createdAt:new Date().toISOString()};
      rows.push(booking);const all=readBookings();all.push(booking);writeBookings(all);return send(res,201,{booking});
    }
    if(req.method==="GET"&&url.pathname==="/api/admin/bookings"){
      if(!admin(req))return send(res,401,{error:"管理員密碼錯誤或尚未設定 ADMIN_PASSWORD"});
      return send(res,200,{bookings:readBookings().sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))});
    }
    const patch=url.pathname.match(/^\/api\/admin\/bookings\/([A-Za-z0-9]+)$/);
    if(req.method==="PATCH"&&patch){
      if(!admin(req))return send(res,401,{error:"未授權"});
      const d=await body(req);if(!["已確認","已取消"].includes(d.status))return send(res,400,{error:"狀態無效"});
      const rows=readBookings(),item=rows.find(b=>b.id===patch[1]);if(!item)return send(res,404,{error:"找不到預約"});
      item.status=d.status;writeBookings(rows);return send(res,200,{booking:item});
    }
    if(req.method==="POST"&&url.pathname==="/api/ai"){
      const d=await body(req),message=String(d.message||"").trim();
      if(!message||message.length>1000)return send(res,400,{error:"請輸入 1 到 1000 字的問題"});
      if(!process.env.GEMINI_API_KEY)return send(res,503,{error:"尚未設定 Gemini API Key。請在伺服器 .env 設定 GEMINI_API_KEY。"});
      const prompt=`你是${config.owner}的預約客服助理。網站名稱：${config.brand}。網站說明：${config.description}。服務清單：${config.services.map(s=>`${s.name}，${s.duration}分鐘，NT$${s.price}，${s.description}`).join("；")}。可預約時間：${config.times.join("、")}。請使用繁體中文，回答簡潔友善。只根據上述資料回答；不知道的事請說明需聯絡管理員確認。不要聲稱已替使用者完成預約，也不要索取密碼、API Key、身分證字號或付款資料。使用者問題：${message}`;
      const model=process.env.GEMINI_MODEL||"gemini-2.5-flash";
      const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":process.env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})});
      const result=await response.json();if(!response.ok)return send(res,502,{error:result.error?.message||"Gemini API 呼叫失敗"});
      const reply=result.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("").trim()||"目前無法產生回答，請稍後再試。";
      return send(res,200,{reply});
    }
    if(req.method==="GET"){
      let pathname=decodeURIComponent(url.pathname);if(pathname==="/")pathname="/index.html";
      const file=path.resolve(PUBLIC,"."+pathname);if(!file.startsWith(PUBLIC+path.sep)&&file!==path.join(PUBLIC,"index.html"))return send(res,403,{error:"禁止存取"});
      fs.readFile(file,(err,data)=>{if(err)return send(res,404,"Not found","text/plain; charset=utf-8");send(res,200,data,mime[path.extname(file)]||"application/octet-stream")});return;
    }
    send(res,404,{error:"Not found"});
  }catch(err){console.error(err);send(res,500,{error:"伺服器發生錯誤，請稍後再試"})}
});
server.listen(PORT,()=>console.log(`Booking site running at http://localhost:${PORT}`));
