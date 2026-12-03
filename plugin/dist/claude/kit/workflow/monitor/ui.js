// monitor: Bốn khối dưới văn phòng (Đang chờ bạn, Cần bạn, file của từng tính năng, chi tiết agent), giữ chỗ cuộn, poll
// Trang nạp các file theo thứ tự trong index.html, dùng chung biến toàn cục; main.js nạp cuối và khởi động.
/* ---------- các khu HTML ---------- */
function render(){
 $('#proj').textContent='VĂN PHÒNG AGENT · '+S.project;
 {const d=S.features.filter(f=>f.status==='done').length,g=S.features.filter(f=>f.status==='delivered').length,c=S.features.filter(f=>f.status==='cancelled').length;$('#bFeat').textContent=(S.features.length-d-g-c)+' ĐANG LÀM · '+(g?g+' CHỜ MERGE · ':'')+d+' XONG'+(c?' · '+c+' HUỶ':'')}
 $('#bRun').textContent=S.agents.filter(a=>a.running).length+'/'+S.agents.length+' ĐANG CHẠY';
 {const mw=(S.masters||[]).filter(m=>m.waitOwner&&!m.dup).length;$('#bNeed').textContent=(S.owner.length+mw)+' CHỜ BẠN'}
 {const w=S.watch||{state:'never'},bw=$('#bWatch');
  bw.textContent=w.state==='running'?'WATCH ✓':w.state==='dead'?'WATCH ĐÃ CHẾT':'WATCH TẮT';
  bw.className='badge'+(w.state==='dead'?' off':w.state==='running'?'':' warn');
  bw.title=w.state==='running'?'watch.sh đang chạy, quét lần cuối '+hm(w.at)+(w.tick?' (vòng quét '+w.tick+' giây)':''):'Chạy: sh workflow/watch.sh';
  // vòng quét chậm (máy bận, nhiều tính năng): vẫn chạy, chỉ phản hồi chậm hơn chu kỳ
  if(w.state==='running'&&w.slow){bw.textContent='WATCH CHẬM';bw.className='badge warn'}}
 {const n=S.owner.length+(S.masters||[]).filter(m=>m.waitOwner&&!m.dup).length;document.title=(n?'('+n+') Chờ bạn · ':'')+'Văn phòng agent'}
 // Dòng nhật ký .hist ghi sai giờ là việc dọn dẹp, không gấp: gộp riêng (thu gọn) để các bất thường cần xử lý nổi lên
 const all=S.anomalies||[],hist=all.filter(t=>/^\.run\/[^:]+\.hist: /.test(t)),anom=all.filter(t=>!hist.includes(t)),paused=S.agents.filter(a=>a.paused);
 $('#needBox').classList.toggle('on',S.owner.length>0||anom.length>0||paused.length>0);
 banner();
 const need=document.createElement('div');
 const histBox=()=>{const d=el('details','hist');d.open=OPEN.get('hist')===true;d.addEventListener('toggle',()=>OPEN.set('hist',d.open));
  d.append(el('summary',null,hist.length+' dòng nhật ký .hist ghi sai giờ (dọn dẹp, không gấp)'));hist.forEach(t=>d.append(el('p',null,'• '+t)));return d};
 if(anom.length||paused.length){const box=el('div','ask');
  box.append(el('p','act','Bất thường ('+(anom.length+paused.length)+')'),el('p','muted','watch.sh phát hiện. Nói với Master: "Xử lý việc đang chờ", hoặc tự xem file.'));
  paused.forEach(a=>{const p=el('p',null,a.id+' đang tạm dừng vì bị đánh thức quá nhiều lần. Xem log, rồi chạy: ');p.append(el('code',null,'sh workflow/watch.sh --resume '+a.id));box.append(p)});
  anom.forEach(t=>box.append(el('p',null,'• '+t)));if(hist.length)box.append(histBox());box.dataset.key='need:anom';need.append(box)}
 if(!S.hasWorkflow)need.append(el('p','muted','Không thấy thư mục workflow/. Hãy chạy monitor tại thư mục dự án.'));
 else if(!S.owner.length){if(!anom.length&&!paused.length){need.append(el('p','muted','Không có gì chờ bạn.'));if(hist.length)need.append(histBox())}}
 else S.owner.forEach(o=>{const a=ownerAction(o),box=el('div','ask');box.dataset.key='need:'+o.path;
  box.append(el('p','act',o.feature+' · '+a.act),el('p',null,o.title||o.file),el('p','muted',a.how));
  if(o.at){const ms=Date.now()-o.at,at=ms>864e5?new Date(o.at).toLocaleString():hm(o.at),w=el('p','muted',ms<60e3?'⏱ Vừa tới lượt bạn ('+at+')':'⏱ Đã chờ bạn '+durLong(ms)+' (từ '+at+')');w.style.color=waitCol(ms);w.style.fontWeight='700';box.append(w)}
  if(a.say){const p=el('p','say');p.append(document.createTextNode('Nói với Master: '),el('code',null,a.say));box.append(p)}
  (o.sections||[]).forEach((x,i)=>{const k=o.path+'#'+x.title,d=el('details');
   d.open=OPEN.has(k)?OPEN.get(k):/cách thử/i.test(x.title); // mặc định mở mục "Cách thử"; nhớ lựa chọn của bạn
   d.addEventListener('toggle',()=>OPEN.set(k,d.open));
   d.append(el('summary',null,x.title),el('pre',null,x.text||'(trống)'));box.append(d)});
  need.append(box)});
 swapKids($('#need'),need);
 build();
 const files=document.createElement('div');
 S.features.forEach((f,i)=>{const d=el('details');d.dataset.dir=f.dir;d.dataset.key='file:'+f.dir;const k='feat:'+f.dir;
  d.open=OPEN.get(k)===true; // trang làm mới 3 giây một lần: giữ nguyên khung bạn đang mở
  d.addEventListener('toggle',()=>OPEN.set(k,d.open));
  const sm=el('summary');const sq=el('span','sq');sq.style.background=COLORS[i%COLORS.length];sm.append(sq,f.id+' · '+f.title+' · '+stOf(f)+' ('+f.items.length+' file)');d.append(sm);
  const t=el('table');f.items.forEach(it=>{const tr=el('tr');const td=el('td');td.append(el('code',null,it.file));tr.append(td,el('td',null,it.title),el('td',null,stOf(it)),el('td',null,'→ '+(it.to==='owner'?'bạn':it.to==='none'?'không ai':it.to)));t.append(tr)});d.append(t);files.append(d)});
 if(!S.features.length)files.append(el('p','muted','Chưa có.'));
 swapKids($('#files'),files);
 if(openId)showDetail();else detailEmpty();
}
// Một dòng to nói rõ ai đang cầm lượt: chủ dự án (đỏ) hay agent nào (xanh), Master nào đang mở, watch.sh còn chạy không
const hm=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
function watchLine(active){
 const w=S.watch||{state:'never'};
 if(w.state==='dead')return '⚠ watch.sh đã dừng bất thường (nhịp tim cuối '+hm(w.at)+'): không báo Telegram, không đánh thức agent auto/window. Chạy lại: sh workflow/watch.sh --restart';
 if(w.state!=='running'&&active)return '⚠ watch.sh không chạy'+(w.state==='stopped'?' (dừng lúc '+hm(w.at)+(w.reason?', '+w.reason:'')+')':'')+': không báo Telegram, không đánh thức agent auto/window. Chạy: sh workflow/watch.sh';
 return '';
}
function masterLine(m){const old=Date.now()-m.at>2*3600e3;
 if(m.merged)return 'MASTER '+m.id+': '+m.text+' → '+m.merged+' đã merge, chờ '+m.id+' dọn (không còn chờ bạn)';
 return 'MASTER '+m.id+': '+m.text+(old?' (không đổi từ '+hm(m.at)+', phiên có thể đã đóng)':' ('+hm(m.at)+')')}
function banner(){
 const b=document.createElement('section');bannerBuild(b);
 const r=$('#banner');r.className=b.className;r.hidden=b.hidden;r.onclick=b.onclick;swapKids(r,b);
}
// bp: một dòng banner có mốc (data-key) để giữ chỗ cuộn khi banner thêm, bớt dòng
const bp=(key,cls,txt)=>{const p=el('p',cls,txt);p.dataset.key='ban:'+key;return p};
function bannerBuild(b){
 b.className='pix banner';
 const ms=S.masters||[],mw=ms.filter(m=>m.waitOwner&&!m.dup),act=S.features.filter(f=>f.status!=='done'&&f.status!=='delivered'&&f.status!=='cancelled');
 const wl=watchLine(act.length>0||ms.length>0);
 const turns=[];act.forEach(f=>f.items.forEach(it=>{if(it.to&&it.to!=='none'&&it.to!=='owner')turns.push({f,it})}));
 const run=S.agents.filter(a=>a.running);
 const need=S.owner.length+mw.length;
 if(need){
  b.classList.add('owner');b.append(bp('head',null,'ĐANG CHỜ BẠN ('+need+')'));
  S.owner.forEach(o=>{const a=ownerAction(o);b.append(bp('o:'+o.path,'small','▶ '+o.feature+' · '+a.act+(a.say?' → nói với Master: "'+a.say+'"':'')))});
  mw.forEach(m=>b.append(bp('m:'+m.id,'small','▶ '+m.id+': '+m.text+' (trả lời trong phiên chat của '+m.id+')')));
  ms.filter(m=>!m.waitOwner).forEach(m=>b.append(bp('m:'+m.id,'small',masterLine(m))));
  if(wl)b.append(bp('watch','small alert',wl));
  b.hidden=false;b.onclick=()=>$('#needBox').scrollIntoView({behavior:MOTION_OK?'smooth':'auto',block:'start'});return}
 // Không ai chạy, không chờ ai: vẫn giữ ô trong lưới 2×2 (ẩn đi thì các khối kia xô lệch)
 if(!turns.length&&!run.length&&!ms.length&&!wl){b.classList.add('idle');b.append(bp('head',null,'Không ai đang chạy, không có gì chờ bạn.'));return}
 b.classList.add('flow');
 b.append(bp('head',null,run.length?'ĐANG CHẠY: '+run.map(a=>a.id+(a.sub?' ('+a.sub+', Master gọi)':'')).join(' · '):ms.length?'MASTER ĐANG LÀM':'KHÔNG AI ĐANG CHẠY'));
 ms.forEach(m=>b.append(bp('m:'+m.id,'small',masterLine(m))));
 const by={};turns.forEach(x=>{(by[x.it.to]=by[x.it.to]||[]).push(x.f.id+' '+x.it.file)});
 Object.keys(by).forEach(id=>{const a=S.agents.find(z=>z.id===id);
  const how=!a?'không có trong agents.txt, không ai đánh thức được':a.running?'đang làm':a.mode==='subagent'?'chờ Master gọi':(MODE_WAIT[a.mode]||'chờ đánh thức').toLowerCase();
  b.append(bp('t:'+id,'small','Lượt của '+id+' ('+how+'): '+by[id].join(', ')))});
 if(wl)b.append(bp('watch','small alert',wl));
 b.hidden=false;b.onclick=null;
}
// Master: đang làm gì (dòng .now), các tính năng mình phụ trách (tiến độ từng việc, câu hỏi và lỗi còn mở,
// subagent đang chạy), những việc đang chờ bạn và câu cần nói
function masterDetail(d,a){
 const m=(S.masters||[]).find(x=>x.id===a.id),now=Date.now();
 d.append(el('h2',null,'Đang làm'));
 if(m){d.append(el('p',m.waitOwner?'mwait':'mnow',m.text),
  el('p','muted',(m.waitOwner?(now-m.at<60e3?'⏱ Vừa tới lượt bạn':'⏱ Đã chờ bạn '+durLong(now-m.at)):'Cập nhật '+durLong(now-m.at)+(now-m.at<60e3?'':' trước'))+' (lúc '+hm(m.at)+')'+(m.merged?' · nhánh '+m.merged+' đã vào nhánh chính':'')))}
 else d.append(el('p','muted','Không ghi trạng thái: phiên đang rảnh, hay đã xong việc.'));
 const mine=S.features.filter(f=>f.master===a.id&&f.status!=='done'&&f.status!=='cancelled'),doneN=S.features.filter(f=>f.master===a.id&&f.status==='done').length;
 d.append(el('h2',null,'Tính năng phụ trách ('+mine.length+' đang mở'+(doneN?', '+doneN+' đã xong':'')+')'));
 if(!mine.length)d.append(el('p','muted','Không có tính năng nào đang mở.'));
 mine.forEach(f=>{const box=el('div','mfeat');
  box.append(el('p','mtitle',f.id+' · '+f.title),el('p','muted',stOf(f)+(LANE_NOTE[f.lane]?' · '+LANE_NOTE[f.lane]:'')+(f.to==='owner'?' · đang chờ bạn':'')));
  const tasks=f.items.filter(i=>i.kind==='tasks');
  if(tasks.length){const cnt={};tasks.forEach(t=>cnt[t.status]=(cnt[t.status]||0)+1);
   box.append(el('p',null,tasks.length+' việc: '+Object.entries(cnt).map(([k,v])=>v+' '+stVi(k)).join(' · ')));
   const ul=el('ul');tasks.forEach(t=>ul.append(el('li',null,t.id+' '+t.title+' · '+stVi(t.status)+(t.assignee?' · '+t.assignee:'')+(t.to&&t.to!=='none'?' → '+(t.to==='owner'?'bạn':t.to):''))));box.append(ul)}
  const open=f.items.filter(i=>(i.kind==='questions'||i.kind==='bugs')&&i.status==='open');
  if(open.length){const ul=el('ul');open.forEach(i=>ul.append(el('li',null,(i.kind==='bugs'?'🐞 ':'❓ ')+i.id+' '+i.title+(i.from?' · từ '+i.from:'')+(i.to&&i.to!=='none'?' → '+(i.to==='owner'?'bạn':i.to):''))));
   box.append(el('p','muted','Câu hỏi, lỗi còn mở:'),ul)}
  const runs=S.agents.filter(x=>x.running&&(x.runIn||[]).includes(f.id));
  if(runs.length)box.append(el('p',null,'Đang chạy: '+runs.map(x=>x.id+(x.sub||x.job?' ('+(x.sub||x.job)+')':'')).join(', ')));
  d.append(box)});
 const own=S.owner.filter(o=>mine.some(f=>f.id===o.feature));
 if(own.length){d.append(el('h2',null,'Đang chờ bạn'));const ul=el('ul');
  own.forEach(o=>{const ac=ownerAction(o);ul.append(el('li',null,o.feature+' · '+ac.act+(o.at?(now-o.at<60e3?' (vừa tới lượt bạn)':' (đã chờ '+durLong(now-o.at)+')'):'')+(ac.say?' → nói với '+a.id+': "'+ac.say+'"':'')))});d.append(ul)}
}
// Bảng chi tiết làm mới 3 giây một lần: giữ chỗ đang cuộn đọc, chỉ về đầu khi mở người khác
let DETAIL_ID=null;
// Khối chi tiết là một ô của lưới dưới văn phòng: mở người mới thì cuộn trang vừa đủ để thấy khối (không cuộn khi
// khối đã nằm trong màn hình); chưa chọn ai thì ghi cách mở
function showDetail(){const d=$('#detail'),fresh=DETAIL_ID!==openId,keep=fresh?0:d.scrollTop;DETAIL_ID=openId;showDetailBody();d.scrollTop=keep;
 if(fresh)d.scrollIntoView({behavior:MOTION_OK?'smooth':'auto',block:'nearest'})}
function detailEmpty(){const d=$('#detail');DETAIL_ID=null;if(d.dataset.empty)return;d.dataset.empty='1';
 d.replaceChildren(el('h2',null,'Chi tiết'),el('p','empty','Bấm vào một người trong văn phòng để xem file đang chờ họ, lần chạy gần đây và log.'))}
function showDetailBody(){
 const d=$('#detail');const a=S.agents.find(x=>x.id===openId);d.replaceChildren();delete d.dataset.empty;
 // nút Đóng nằm trong tiêu đề: tiêu đề dính ở đầu khối khi cuộn, nút luôn bấm được
 const close=el('button',null,'Đóng');close.onclick=()=>{openId=null;detailEmpty();build()};const h=el('h2',null,openId);h.append(close);d.append(h);
 if(!a){d.append(el('p',null,'Agent này được nhắc trong file nhưng chưa có trong workflow/agents.txt, nên watch.sh không đánh thức được.'));return}
 const isM=a.role==='master';
 d.append(el('p',null,a.role+' · '+(MODE_NAME[a.mode]||'đánh thức tay')+(a.note?' · '+a.note:'')));
 if(isM)masterDetail(d,a);
 else d.append(el('p',null,a.paused?'Tạm dừng (đánh thức quá nhiều lần): sh workflow/watch.sh --resume '+a.id:a.running?(a.sub?'Đang chạy: Master gọi subagent ('+a.sub+')':'Đang chạy'):'Không chạy'));
 d.append(el('h2',null,'File đang chờ'));
 if(a.pending.length){const ul=el('ul');a.pending.forEach(p=>{const li=el('li');li.append(el('code',null,p));ul.append(li)});d.append(ul)}else d.append(el('p','muted','Không có.'));
 if(a.hist&&a.hist.length){d.append(el('h2',null,'Các lần chạy gần đây'));const ul=el('ul');
  a.hist.forEach(h=>{const li=el('li');li.append(el('code',null,(h.start||'').replace('T',' ')+' → '+((h.end||'').split('T')[1]||h.end)),document.createTextNode(' '+h.what));ul.append(li)});d.append(ul)}
 if(isM&&!a.lastLog)return; // Master là phiên chat, thường không có log của watch.sh
 d.append(el('h2',null,'Log gần nhất'));
 if(a.lastLog)d.append(el('p','muted',a.lastLog.name+(a.lastLog.mtime?' · '+new Date(a.lastLog.mtime).toLocaleString():'')),el('pre',null,a.lastLog.tail||'(trống)'));
 else d.append(el('p','muted','Chưa có log (agent subagent hoặc đánh thức tay, hoặc chưa được đánh thức lần nào).'));
}
// Giữ nguyên chỗ đang xem khi trang vẽ lại (3 giây một lần) mà các phần khác cao lên hay thấp đi (việc mới chờ bạn,
// dòng banner thêm bớt, văn phòng đổi chiều cao). Mốc là các phần tử có data-key: từng dòng banner, từng việc trong
// "Cần bạn", từng tính năng trong danh sách file, khối văn phòng. Thứ tự ưu tiên:
//   1. khối lá (không chứa mốc con nào) chiếm nhiều chỗ nhất trên màn hình: thứ bạn nhiều khả năng đang nhìn.
//      Không lấy theo mép trên: mép trên hay nằm trong khối "Cần bạn" rất cao, trong khi bạn nhìn văn phòng bên dưới;
//   2. khối lá chứa đường giữa màn hình;
//   3. dự phòng: vài phần tử đầu tiên nằm trọn trong màn hình (khi mốc trên biến mất, ví dụ việc vừa xong).
// Vẽ xong, tìm lại mốc đầu tiên còn tồn tại và cuộn bù đúng phần nó bị dịch. Khi có thứ chen vào giữa hai khối
// đang cùng hiện thì một trong hai phải dịch: giữ khối lớn hơn trên màn hình.
// Đang ở đầu trang thì để yên. Cơ chế giữ chỗ tự động của trình duyệt tắt đi (overflow-anchor) để không bù hai lần.
function scrollAnchors(){
 // Bên trong bốn khối có thanh cuộn riêng: dòng trong đó dịch đi không làm trang dịch, nên chỉ lấy chính các khối làm mốc
 const vh=window.innerHeight,mid=vh/2,all=[...document.querySelectorAll('main [data-key]')].filter(e=>!e.parentElement.closest('.cell')),out=[];
 const vis=all.map(e=>({e,r:e.getBoundingClientRect()})).filter(x=>x.r.height>0&&x.r.bottom>0&&x.r.top<vh);
 const leaf=vis.filter(x=>!vis.some(y=>y!==x&&x.e.contains(y.e)));
 const seen=new Set(),add=x=>{if(x&&!seen.has(x.e.dataset.key)){seen.add(x.e.dataset.key);out.push({k:x.e.dataset.key,top:x.r.top})}};
 add(leaf.slice().sort((p,q)=>(Math.min(q.r.bottom,vh)-Math.max(q.r.top,0))-(Math.min(p.r.bottom,vh)-Math.max(p.r.top,0)))[0]);
 add(leaf.find(x=>x.r.top<=mid&&x.r.bottom>mid));
 for(const x of vis){if(out.length>=8)break;if(x.r.top>=0)add(x)}
 return out}
function restoreAnchors(list){
 for(const a of list){const e=document.querySelector('main [data-key="'+CSS.escape(a.k)+'"]');if(!e)continue;
  const r=e.getBoundingClientRect();if(r.height<=0)continue;const d=r.top-a.top;if(Math.abs(d)>.5)window.scrollBy(0,d);return true}
 return false}
function keepScroll(fn){const list=window.scrollY>0?scrollAnchors():[];fn();if(list.length)restoreAnchors(list)}
// swapKids: chỉ thay nội dung khi bản mới khác bản đang hiện. Phần lớn các lần làm mới 3 giây không đổi gì: không
// dựng lại thì không nháy, không giật, và giữ được chữ đang chọn, khung đang mở
function swapKids(target,fresh){if(target.innerHTML!==fresh.innerHTML)target.replaceChildren(...fresh.childNodes)}
// Giữ chỗ cuộn qua lần tải lại trang (monitor.js vừa đổi): ghi chỗ đang xem trước khi tải lại, vẽ xong lần đầu thì
// cuộn về đó. Trình duyệt không tự khôi phục (trang còn ngắn lúc chưa có dữ liệu nên hay bị kéo về đầu)
if('scrollRestoration' in history)history.scrollRestoration='manual';
const SCROLL_KEY='monitor-scroll';
function saveScroll(){try{sessionStorage.setItem(SCROLL_KEY,JSON.stringify({y:window.scrollY,a:window.scrollY>0?scrollAnchors():[]}))}catch{}}
let SCROLL_BACK=(()=>{try{const s=sessionStorage.getItem(SCROLL_KEY);sessionStorage.removeItem(SCROLL_KEY);return s?JSON.parse(s):null}catch{return null}})();
function scrollBackOnce(){const s=SCROLL_BACK;SCROLL_BACK=null;if(!s||!(s.y>0))return;window.scrollTo(0,s.y);if(s.a&&s.a.length)restoreAnchors(s.a)}
let PAGE_V0='';
async function poll(){
 try{const r=await fetch('/api/state',{cache:'no-store'}),st=await r.json();
  // monitor vừa được nạp bản mới (giao diện khác bản đang mở): tải lại trang để dùng giao diện mới
  if(st.v){if(!PAGE_V0)PAGE_V0=st.v;else if(st.v!==PAGE_V0){saveScroll();location.reload();return}}
  S=st;const c=$('#bConn');c.textContent='CẬP NHẬT '+new Date().toLocaleTimeString();c.className='badge';keepScroll(render);if(SCROLL_BACK)scrollBackOnce()}
 catch(e){const c=$('#bConn');c.textContent='MẤT KẾT NỐI';c.className='badge off'}
}
// Nút ❔ CHÚ THÍCH trên đầu trang: mở, đóng bảng chú thích (nút Đóng hay phím Esc cũng đóng)
function setHelp(open){$('#help').hidden=!open;$('#bHelp').setAttribute('aria-expanded',String(open));if(open){legend(LEGEND_OVER||'');setSettings(false)}}
