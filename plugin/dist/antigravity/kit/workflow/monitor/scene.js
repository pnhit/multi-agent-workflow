// monitor: Trạng thái từng agent, dựng cảnh văn phòng (layout, build), chú thích
// Trang nạp các file theo thứ tự trong index.html, dùng chung biến toàn cục; main.js nạp cuối và khởi động.
/* ---------- trạng thái một agent trong một tính năng ---------- */
// Phần dòng .now nói về dãy bàn dir. Dòng "Đang làm: F-022 code T-01; F-021 chờ cho push" ở dãy F-021 chỉ còn
// "F-021 chờ cho push". null khi dòng không chia đoạn, dãy không phải tính năng, hay không đoạn nào có mã của dãy
// (khi đó dùng cả dòng như cũ). Chờ bạn: đoạn đầu theo cả dòng ("Chờ bạn: …"); đoạn sau thì theo chữ trong đoạn
function nowPart(a,dir){
 const code=(String(dir||'').match(/^F-\d+/)||[])[0];if(!code)return null;
 const parts=a.now.split(/\s*;\s*/).filter(Boolean);if(parts.length<2)return null;
 const mine=parts.map((t,i)=>({t,i})).filter(p=>(p.t.match(/F-\d+/g)||[]).indexOf(code)>=0);if(!mine.length)return null;
 const waitWord=/(^|[\s:])chờ (bạn|cho|duyệt|nghiệm thu|push|mr|merge)/i;
 return{text:mine.map(p=>p.t).join('; '),wait:mine.some(p=>(p.i===0&&a.nowWait)||waitWord.test(p.t))}}
function stateOf(a,dir){
 if(!a)return{kind:'bad',txt:'?',label:'Chưa khai báo trong agents.txt',on:false};
 const here=a.pending.filter(p=>p.indexOf(dir+'/')===0).length;
 // dir thuộc một trong các tính năng ids ("F-005")? ids rỗng (không biết) hay dir rỗng (cây nước) thì coi là có
 // dir bắt đầu bằng '~' (dãy Làm trực tiếp) thì mọi dòng trạng thái đều tính là ở đây
 const inF=ids=>!dir||dir[0]==='~'||!ids.length||ids.some(F=>dir.indexOf(F+'-')===0);
 // Agent đang chạy (subagent qua .sub, auto/window qua .job) chỉ hiện "…" ở dãy bàn của tính năng nó đang làm
 const runHere=a.running&&inF(a.runIn||[]),what=a.sub||a.job;
 if(runHere)return{kind:'run',txt:'…',label:a.sub?'Master đang gọi ('+a.sub+')':'Đang chạy'+(a.job?' ('+a.job+')':''),on:true};
 if(a.running&&!here)return{kind:'idle',txt:'z',label:'Đang chạy ở '+what,on:false};
 // Dòng .now của Master: có mã F-NNN thì chỉ hiện ở dãy bàn tính năng đó, không có mã thì hiện ở mọi dãy của Master.
 // Dòng nói về nhiều tính năng, chia đoạn bằng ";", thì mỗi dãy chỉ hiện các đoạn có mã của dãy đó (nowPart)
 // Dòng bắt đầu bằng "Rảnh"/"Xong" (cùng luật với masterBusy): Master không làm gì, chỉ ghi lại việc vừa xong. Ngồi "z",
 // nhãn vẫn là dòng đó; không hiện "…" như đang làm
 if(a.now&&!a.nowMerged&&!here&&/^\s*(rảnh|xong)\b/i.test(a.now))return{kind:'idle',txt:'z',label:a.now,on:false,fromNow:true};
 if(a.now&&!a.nowMerged&&inF(a.now.match(/F-\d+/g)||[])){
  const p=nowPart(a,dir),label=p?p.text:a.now,wait=p?p.wait:a.nowWait;
  return wait?{kind:'wait',txt:'!',label,on:true,fromNow:true}:{kind:'run',txt:'…',label,on:true,fromNow:true}}
 if(here)return{kind:'wait',txt:String(here),label:MODE_WAIT[a.mode]||'Có việc, cần mở phiên tay',on:true};
 return{kind:'idle',txt:'z',label:'Rảnh',on:false};
}

/* ---------- dựng cảnh ---------- */
const CW=0.6; // độ rộng một ký tự monospace so với cỡ chữ
const cut=(t,n)=>t.length>n?t.slice(0,Math.max(1,n-1))+'…':t;
// Toạ độ văn phòng bắt đầu từ x=0, rộng OW. Tường cao tới FLOOR_Y. Các dãy bàn từ LX tới BR, cách nhau GAP (lối đi cho thú cưng).
// Lối đi thảm đỏ từ AX, rộng AW, chính giữa là bàn của bạn. TOP: dãy bàn đầu tiên. Dưới cùng là góc nghỉ.
// Từ trái sang phải: phòng chờ và góc giải trí (màn rộng, rộng LW, từ L0 tới LR), cột của bạn (bàn sếp ở trên,
// lối đi thảm đỏ chạy xuống, rộng BW, từ -BW tới 0), rồi các phòng ban (từ 0 tới OW). Toạ độ phòng ban giữ như cũ.
// Khung nhìn (viewBox) từ VX, rộng VW; khung càng rộng thì mỗi hàng càng nhiều bàn, nhân vật giữ gần đúng cỡ.
const FLOOR_Y=118, LX=24, AW=48, BW=72, STEP=98, ROW_H=130, HEAD=30, TOP=192, GAP=24, HOLE_X=284;
// cỡ hiển thị mong muốn (điểm ảnh mỗi đơn vị); cỡ nhỏ nhất còn hiện phòng chờ; cỡ nhỏ nhất khi thu cảnh cho vừa chiều cao cửa sổ
const PX_PER_UNIT=1.6, MIN_WIDE_PX=1.2, MIN_PX=0.9;
let WIDE=false, LW=0, L0=-BW, LR=-BW, VX=-BW, VW=792, OW=720, AX=-60, BR=708, OWNER_X=-36, PER_ROW=5, BED_X=200, SCENE_PX=1.6;
// Chiều cao dành cho cảnh văn phòng: cả cửa sổ, trừ khung viền của khối (padding 6 và viền 3 mỗi bên)
const sceneAvail=()=>Math.max(420,innerHeight-20);
function layout(vwMin){
 const sc=$('.scene'),cw=Math.max(320,(sc&&sc.clientWidth||1212)-12),fit=w=>cw/(w+BW+720)>=MIN_WIDE_PX;
 LW=fit(300)?300:fit(192)?192:0;WIDE=LW>0; // phòng chờ rộng 300 (7 chỗ một hàng) hay 192 (4 chỗ), màn hẹp thì không có
 LR=-BW;L0=LR-LW;VX=L0;
 VW=Math.max(LW+BW+720,Math.round(cw/PX_PER_UNIT/4)*4,vwMin||0);
 OW=VW+VX;BR=OW-12;OWNER_X=-BW/2;XR=OWNER_X;AX=OWNER_X-AW/2;
 PER_ROW=Math.max(5,Math.floor((BR-LX-126)/STEP)); // một dãy đủ PER_ROW bàn rộng 126+PER_ROW*STEP, vừa khít BR-LX
 BED_X=WIDE?L0+60:200;SCENE_PX=cw/VW;
}
// Ngày, chiều tà, đêm theo giờ thật của máy (không theo chế độ tối của hệ điều hành).
// Xem thử giờ khác: thêm ?gio=21 vào địa chỉ trang
let NIGHT=false,DUSK=false;
const FORCE_H=(()=>{const v=new URLSearchParams(location.search).get('gio');return v!=null&&v!==''&&!isNaN(v)?Number(v):null})();
function timeOfDay(){const h=FORCE_H!=null?FORCE_H:new Date().getHours();NIGHT=h>=19||h<6;DUSK=!NIGHT&&(h>=17||h<7)}
// Hoạt hình: hệ điều hành không bật "giảm chuyển động" và người xem không tắt trong ⚙ CÀI ĐẶT (đổi được lúc đang xem)
const SYS_MOTION=!window.matchMedia||!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let MOTION_OK=SYS_MOTION&&setOn('motion');
// Nhớ chỗ của từng agent ở lần vẽ trước: đổi chỗ (cây nước ↔ bàn) thì cho đi bộ; tính năng vừa xong thì bắn pháo giấy
const PREV_PLACE=new Map(),PREV_STATUS=new Map(),PREV_ITEM=new Map(),PREV_NOW=new Map(),PREV_RUN=new Map(),ARRIVE=new Map();let PARTY=[];
// Chỗ của từng agent ở lần vẽ gần nhất: x, y (đỉnh đầu), say (chỗ bong bóng phản ứng), foot (chân, gần lối đi), kbY (mặt bàn cạnh bàn phím)
let PLACES=new Map();const STARTLE=new Map(),CHEER=new Map();
const WALK_MS=1400;
// Agent vừa đi bộ tới chỗ mới: ẩn ở chỗ mới cho tới khi người đi bộ tới nơi (kể cả qua các lần làm mới 3 giây)
const arriving=id=>{const t=ARRIVE.get(id);if(!t)return null;const e=Date.now()-t;return e<WALK_MS+50?e:null};
const agG=(id,label,inner)=>{const e=arriving(id),now=Date.now();
 const fx=((HIDE.get(id)||0)>now?' gone':'')+((STARTLE.get(id)||0)>now?' startle':'')+((CHEER.get(id)||0)>now?' cheer':'')+(CATDESK===id?' catted':'');
 return '<g class="ag'+(openId===id?' on':'')+fx+(e!=null?' arrive':'')+'"'+(e!=null?' style="animation-delay:-'+(e/1000).toFixed(2)+'s"':'')
  +' data-id="'+esc(id)+'" tabindex="0" role="button" aria-label="'+esc(id+': '+label)+'"><title>'+esc(id+': '+label)+'</title>'+inner+'</g>'};

/* ---------- đã chờ bạn bao lâu ---------- */
// Tính từ lần sửa cuối của file đang chờ bạn (hay dòng "Chờ bạn:" của Master), lấy cái sớm nhất trong tính năng
/* ---------- Master làm trực tiếp ---------- */
// Master chưa rảnh: dòng trạng thái (.now) còn hiệu lực, tức không trống, không bắt đầu bằng "Rảnh"/"Xong",
// và nhánh nó nói chưa vào nhánh chính. Master như vậy mà không thuộc tính năng nào đang mở (làn trực tiếp,
// chờ bạn push hay duyệt MR…) thì ngồi ở dãy bàn "Làm trực tiếp" trong văn phòng, không ra phòng chờ
const masterBusy=a=>a.role==='master'&&!!a.now&&!a.nowMerged&&!/^\s*(rảnh|xong)\b/i.test(a.now);
const DIRECT_W=116; // một bàn Master (rộng 100) và khoảng cách
function directBlock(ids,byId){
 const wait=ids.some(id=>(byId[id]||{}).nowWait),per=Math.max(1,Math.floor((BR-LX-16)/DIRECT_W)),rows=Math.ceil(ids.length/per),cols=Math.min(per,ids.length);
 const f={id:'Làm trực tiếp',title:'',dir:'~direct',status:'in_dev',to:wait?'owner':'none',lane:'',items:[],members:ids,svLabel:wait?'chờ bạn':'đang làm'};
 return{f,color:'#5b6b8a',direct:true,master:'',others:ids,rows,per,w:Math.max(240,16+cols*DIRECT_W),h:HEAD+rows*ROW_H+6}}
function waitSince(f,id){let t=0;
 S.owner.forEach(o=>{if(o.path.indexOf(f.dir+'/')===0&&o.at&&(!t||o.at<t))t=o.at});
 const m=(S.masters||[]).find(m=>m.id===id&&m.waitOwner);if(m&&m.at&&(!t||m.at<t))t=m.at;return t}
const durShort=ms=>{const m=Math.floor(ms/60000);if(m<1)return 'mới';if(m<60)return m+' phút';const h=Math.floor(m/60);if(h<24)return h+'g'+(m%60?String(m%60).padStart(2,'0'):'');return Math.floor(h/24)+' ngày'};
const durLong=ms=>{const m=Math.floor(ms/60000);if(m<1)return 'vừa xong';if(m<60)return m+' phút';const h=Math.floor(m/60);if(h<24)return h+' giờ'+(m%60?' '+(m%60)+' phút':'');return Math.floor(h/24)+' ngày'+(h%24?' '+(h%24)+' giờ':'')};
// dưới 30 phút xanh, dưới 2 giờ vàng, lâu hơn thì đỏ
const waitCol=ms=>ms<30*60e3?'#3f8f4a':ms<2*3600e3?'#c98a12':'#c23b3b';
function waitBadge(x,y,ms){const t='⏱ '+durShort(ms),w=t.length*4.4+10;
 return '<g class="lbl">'+RR(x,y,w,12,3,waitCol(ms),K(.6))+T(x+w/2,y+8.6,7,'#ffffff',t)+'</g>'}
// Một chỗ ngồi: màn hình, bàn, đồ trên bàn, người quay lưng, ghế, bong bóng, biển tên
// Y: mép trên mặt bàn; đầu người ngồi ở Y+6, người đứng ở Y-2
function station(f,id,a,x,w,top,isMaster,color){
 const Y=top+50,cx=x+w/2,role=a?a.role:(id.split('-')[0]||'coder');
 let st=stateOf(a,f.dir);
 // Master không còn file chờ nhưng tính năng đang chờ chủ dự án: hiện "!" thay vì "z" (như trước)
 if(isMaster&&st.kind==='idle'&&S.owner.some(o=>o.path.indexOf(f.dir+'/')===0))st={kind:'wait',txt:'!',label:'Chờ bạn (xem mục Cần bạn)',on:true};
 // Câu hỏi của agent này trong tính năng còn mở, chưa tới lượt nó: giơ tay
 const asking=!!a&&!isMaster&&st.kind!=='run'&&st.txt!=='!'&&f.items.some(it=>it.kind==='questions'&&it.from===id&&it.status==='open'&&it.to!==id);
 const bugs=f.items.some(it=>it.kind==='bugs'&&it.to===id&&it.status==='open');
 const L=look(id),run=st.kind==='run',standUp=isMaster&&st.txt==='!',notes=hashN(id)%3===0;
 const pose=run?'type':asking?'hand':st.kind==='wait'?'wait':'idle';
 const bubbleTxt=asking?'?':st.txt,bubbleKind=asking?'wait':st.kind;
 let s=selBox(x-4,top+2,w+8,ROW_H-6);
 if(isMaster)s+=screen(x+12,Y-27,true,run,color,notes)+screen(x+w-44,Y-27,true,run,'#55d27a',false);
 else s+=screen(cx-16,Y-27,!!(a&&st.on),run,color,notes);
 s+=desk(x,Y,w)+keyboard(cx,Y+2.5)+cup(x+w-13,Y-3,run);
 if(isMaster)s+=papers(x+4,Y-2);else s+=deskDeco(id,x+10,Y+6);
 if(role==='tester')s+=lensProp(cx+13,Y);
 if(bugs)s+=bug(x+4,Y+12);
 // Master chờ bạn: đứng dậy quay lại, giơ tờ giấy; còn lại ngồi quay lưng nhìn màn hình
 if(standUp){const since=waitSince(f,id);s+=chair(cx+20,Y+27)+standFront(cx-8,Y-2,L,role,color,'paper')+(since?waitBadge(cx+14,Y-17,Date.now()-since):'')}
 else s+=(a?sitBack(cx,Y+6,L,role,color,pose):'<g opacity=".45">'+sitBack(cx,Y+6,L,role,'#8f9bb0','idle')+'</g>')+chair(cx,Y+27);
 s+=bubble(cx,top+4,bubbleTxt,bubbleKind)+label(cx,Y+56,id,shortOf(a,st,asking),asking?'wait':st.kind,w+18);
 return agG(id,st.label+(asking?' · đang chờ Master trả lời câu hỏi':'')+(bugs?' · có lỗi Tester báo':''),s);
}

function build(){
 timeOfDay();{const ss=seasonOf();SEASON=ss.s;HATS=ss.hats}GLOWS=[];GAME_POS={};
 const byId=Object.fromEntries(S.agents.map(a=>[a.id,a]));
 const now=Date.now();
 // tính năng vừa chuyển sang "xong" ở lần làm mới này: pháo giấy 6 giây
 // tính năng vừa xong (done, hay delivered: đã giao chờ merge) ở lần làm mới này: pháo hoa toàn màn hình, cả văn phòng reo.
 // Một việc (T-xx) vừa kiểm tra đạt hay xong: pháo giấy và reo ở dãy bàn đó. Lần tải trang đầu tiên không tính (chưa có trạng thái cũ)
 const FIN=x=>x==='done'||x==='delivered',TFIN=x=>x==='verified'||x==='done',celeb=[];
 S.features.forEach(f=>{const p=PREV_STATUS.get(f.dir);
  if(p&&p!==f.status)news(f.id+' → '+stOf(f));
  if(p&&!FIN(p)&&FIN(f.status)){if(f.status==='done'&&setOn('party'))PARTY.push({id:f.id,at:now});celeb.push({big:true,f})}
  PREV_STATUS.set(f.dir,f.status);
  f.items.forEach(it=>{if(it.kind!=='tasks')return;const q=PREV_ITEM.get(it.path);
   if(q&&q!==it.status)news(f.id+' '+it.id+' → '+stVi(it.status));
   if(q&&!TFIN(q)&&TFIN(it.status)&&!FIN(f.status)&&f.status!=='cancelled')celeb.push({f,it});PREV_ITEM.set(it.path,it.status)})});
 PARTY=PARTY.filter(p=>now-p.at<6000);
 // bảng tin: Master đổi dòng trạng thái, agent bắt đầu chạy hay xong lượt
 S.agents.forEach(a=>{const pn=PREV_NOW.get(a.id),pr=PREV_RUN.get(a.id);
  if(pn!==undefined&&a.now&&pn!==a.now)news(a.id+': '+a.now);
  if(pr!==undefined&&pr!==!!a.running)news(a.id+(a.running?' bắt đầu chạy'+(a.sub||a.job?' '+(a.sub||a.job):''):' xong lượt chạy'));
  PREV_NOW.set(a.id,a.now||'');PREV_RUN.set(a.id,!!a.running)});
 // Xếp chỗ. Cảnh cao hơn cửa sổ thì nới khung rộng ra (cảnh thu nhỏ lại, mỗi hàng nhiều bàn hơn nên cũng thấp đi)
 // tới khi vừa, nhưng không nhỏ hơn MIN_PX điểm ảnh mỗi đơn vị
 let blocks,busy,free,lanes,laneL,PERR=4,RROWS=0,CAP=5,d0=0,H=0,laneB=0,vwMin=0;
 for(let pass=0;pass<24;pass++){
  layout(vwMin);
  // tính năng đã xong rời văn phòng (chỉ còn trên bảng trắng); màu giữ theo thứ tự gốc
  blocks=S.features.map((f,i)=>[f,i]).filter(([f])=>f.status!=='done'&&f.status!=='delivered'&&f.status!=='cancelled').map(([f,i])=>{
   const ms=f.members.filter(m=>m===f.master);
   const others=f.members.filter(m=>m!==f.master).sort((a,b)=>{const ra=(byId[a]||{}).role||'',rb=(byId[b]||{}).role||'';return ra===rb?a.localeCompare(b):(ra==='coder'?-1:rb==='coder'?1:ra.localeCompare(rb))});
   const rows=Math.max(1,Math.ceil(others.length/PER_ROW)),cols=Math.max(1,Math.min(PER_ROW,others.length));
   return{f,color:COLORS[i%COLORS.length],master:ms[0]||f.master||'',others,rows,w:126+cols*STEP,h:HEAD+rows*ROW_H+6};
  });
  {const inF=new Set(blocks.flatMap(b=>[b.master,...b.others])),dm=S.agents.filter(a=>masterBusy(a)&&!inF.has(a.id)).map(a=>a.id);
   if(dm.length)blocks.push(directBlock(dm,byId))}
  busy=new Set(blocks.flatMap(b=>[b.master,...b.others]));
  free=S.agents.filter(a=>!busy.has(a.id));
  // các dãy bàn rộng vừa đủ số bàn; dãy nhỏ xếp cạnh nhau trên một tầng nếu đủ chỗ; giữa các tầng là lối đi cho thú cưng
  lanes=[q4(TOP-12)];let y=TOP,shelf=null;const shelves=[];
  blocks.forEach(b=>{if(!shelf||shelf.x+b.w>BR){shelf={x:LX,h:0,items:[]};shelves.push(shelf)}b.x=shelf.x;shelf.x+=b.w+16;shelf.items.push(b);shelf.h=Math.max(shelf.h,b.h)});
  shelves.forEach(sh=>{sh.items.forEach(b=>{b.y=y;b.hh=sh.h});lanes.push(q4(y+sh.h+GAP/2));y+=sh.h+GAP});
  if(!blocks.length)lanes.push(q4(TOP+80));
  laneL=lanes[lanes.length-1];
  // phòng chờ (màn rộng): mỗi hàng 7 chỗ (2 sofa 3 chỗ, 1 ghế bành) hay 4 chỗ, 1–3 hàng; góc giải trí bên dưới, từ lối d0.
  // Khung cao bằng phần cao hơn giữa phòng ban và phòng chờ; lối laneB dưới cùng chạy suốt bề ngang (bội số của 4 để nối được)
  PERR=LW>=290?7:4;RROWS=WIDE?Math.min(3,Math.max(1,Math.ceil(free.length/PERR))):0;CAP=WIDE?RROWS*PERR:5;
  d0=WIDE?q4(140+(RROWS-1)*104+86):0;
  laneB=q4(Math.max(laneL+60,WIDE?d0+(LW>=290?112:192):0));H=laneB+14;
  const avail=sceneAvail(),cw=SCENE_PX*VW;
  if(H*SCENE_PX<=avail+1||SCENE_PX<=MIN_PX+.001)break;
  // nới dần 5% một lần: khung rộng ra thì cảnh cũng thấp đi, nên nới từ từ để giữ nhân vật to nhất mà vẫn vừa
  vwMin=Math.min(Math.ceil(cw/MIN_PX/4)*4,Math.ceil(VW*1.05/4)*4);
 }
 // cảnh thấp hơn cửa sổ (màn máy tính) thì kéo dài sàn xuống cho văn phòng chiếm hết chiều cao màn hình;
 // màn điện thoại (cảnh đã nhỏ hơn MIN_PX) thì thôi, kẻo sàn trống dài
 if(SCENE_PX>=MIN_PX&&H*SCENE_PX<sceneAvail()){laneB=Math.max(laneB,Math.floor((sceneAvail()/SCENE_PX-14)/4)*4);H=laneB+14}
 // phòng chờ còn chỗ (cột trái cao hơn mức cần) thì kê thêm hàng sofa, tối đa 3 hàng; chỗ trống còn lại do góc giải trí lấp
 if(WIDE)while(RROWS<3){const d2=q4(140+RROWS*104+86);if(d2+(LW>=290?112:192)>laneB)break;RROWS++;d0=d2;CAP=RROWS*PERR}
 const done=S.features.filter(f=>f.status==='done'),delivered=S.features.filter(f=>f.status==='delivered'),cancelled=S.features.filter(f=>f.status==='cancelled');
 // agent đổi khu (cây nước ↔ bàn) so với lần vẽ trước: ghi mốc để ẩn ở chỗ mới tới khi người đi bộ tới nơi
 if(PLAY&&(!WIDE||PLAY.ids.some(id=>busy.has(id)||!byId[id])))PLAY=null;
 if(MOTION_OK)S.agents.forEach(a=>{const q=PREV_PLACE.get(a.id),z=busy.has(a.id)?'desk':PLAY&&PLAY.ids.includes(a.id)?'play':'cooler';if(q&&q.zone!==z)ARRIVE.set(a.id,now)});
 const need=S.owner.length+(S.masters||[]).filter(m=>m.waitOwner&&!m.dup).length;
 const watch=(S.watch||{state:'never'}).state;
 // chỗ của từng agent ở lần vẽ này: để so với lần trước và cho đi bộ
 const place=new Map();
 // ---- tường, sàn, đồ trang trí
 let s=defs()+wall()+R(VX,FLOOR_Y,VW,H-FLOOR_Y,'url(#fl)')+(WIDE?R(L0,FLOOR_Y,LW,H-FLOOR_Y,'url(#lf)'):'')+R(VX,FLOOR_Y,VW,5,'rgba(60,30,10,.12)');
 if(need)s+=P('M298 118 l50 0 l16 28 l-82 0z','rgba(255,214,140,.25)');
 s+=aisle(AX,FLOOR_Y,AW,H-FLOOR_Y)+(SEASON==='noel'?fairyLights(64,290,11,4)+fairyLights(514,OW-6,11,3):SEASON==='tet'?bunting(514,OW-6,11,3):bunting(64,290,11,4)+bunting(514,OW-6,11,3));
 s+=bookshelf(10,28,48,84)+cooler(66)+pantry(102)+sconce(134,30)+windowPane(152,18,80,46)+clk('clock','',clock(266,40,watch==='running'),'Bấm để xem watch.sh quét lúc nào')+door(298,need>0)
  +clk('cheese','',R(HOLE_X-12,104,24,16,'transparent')+P('M'+(HOLE_X-5)+' 117.5 l0 -4 q5 -7 10 0 l0 4z','#2b1d16'),'Bấm để đặt phô mai trước hang chuột')+whiteboard()+calendar(520,20)+poster(560,16)+fillWall(600,OW-52)+sconce(OW-40,30)+(SEASON==='noel'?xmasTree(OW-28,FLOOR_Y):SEASON==='tet'?blossomTree(OW-28,FLOOR_Y,'#f7a8c4'):plantBig(OW-28,FLOOR_Y));
 // Tết: băng rôn vẽ sau cửa sổ cho khỏi bị che; đèn lồng treo chỗ trống trên tường
 if(SEASON==='tet')s+=tetBanner(70,284)+lantern(88,20)+lantern(356,20)+lantern(OW-60,20)+(WIDE?lantern(L0+Math.round(LW*.3),20):'');
 // biển đếm số lần bạn đuổi trộm hôm nay, dưới đồng hồ
 if(setOn('thief'))s+=RR(242,56,48,11,2,'#3b2a20',K(.5))+T(266,63.6,5.6,'#ffe9b0','Đuổi trộm: '+thiefCount());
 s+=lounge(laneB-4,!WIDE);
 if(WIDE)s+=loungeWall(S.agents.filter(a=>a.running).length,need,done.length)+partition(LR,lanes.concat(laneB),H)
  +RR(L0+6,128,LW-20,RROWS*104-10,10,'#c96f5a',' fill-opacity=".18" stroke="#c96f5a" stroke-opacity=".5" stroke-width="1.5"')+playCorner(d0,laneB);
 // Lớp phủ chiều tà, đêm (và watch.sh chết bên dưới) chỉ để tô màu: không nhận cú bấm, để vẫn bấm được đồ vật, người bên dưới
 if(DUSK)s+=R(VX,0,VW,H,'rgba(255,140,60,.08)',NOHIT);
 if(NIGHT)s+=R(VX,0,VW,H,'rgba(20,30,70,.18)',NOHIT)+GLOWS.map(([x,y])=>E(x,y,26,20,'url(#glow)',NOHIT)).join('')+E(22,laneB-52,30,26,'url(#glow)',NOHIT)+(WIDE?E(LW>=290?L0+165:L0+88,49,56,36,'url(#glow)',NOHIT):'');
 if(need)s+=bubble(323,6,'!'+need,'bad');
 // ---- bảng trắng: các tính năng đang làm, rồi các tính năng đã xong
 s+=T(436,26,8.5,'#3b2a20','CÁC TÍNH NĂNG');
 const board=blocks.filter(b=>!b.direct).map(b=>({f:b.f,color:b.color})).concat(delivered.map(f=>({f,color:'#7f9cc2'})),cancelled.slice().reverse().map(f=>({f,color:'#d9a9a0'})),done.slice().reverse().map(f=>({f,color:'#b9b0a3'})));
 board.slice(0,4).forEach((b,i)=>{const y=31+i*16.5;
  s+=clk('board',b.f.dir,R(368,y,136,16,'transparent')+RR(371,y+1,6,6,1.5,b.color)+T(381,y+7.5,7.5,'#3b2a20',cut(b.f.id+' '+b.f.title,Math.floor(122/(CW*7.5))),'start')+T(381,y+15,6.6,b.f.to==='owner'?'#b23030':'#6b5c4e',stOf(b.f),'start'),'Bấm để xem file của '+b.f.id)});
 if(board.length>4)s+=clk('board','',T(502,99,6.5,'#6b5c4e','+'+(board.length-4)+' nữa','end'),'Bấm để xem tất cả');
 if(!board.length)s+=T(436,60,7.5,'#6b5c4e','(chưa có)');
 PARTY.forEach(p=>{s+=confetti(436,14,now-p.at)+T(436,124,8.5,'#b23030','🎉 '+p.id+' xong!')});
 // ---- phòng chờ (màn rộng): agent rảnh ngồi sofa, mỗi người một việc (uống nước, đọc sách, xem điện thoại, ngủ gật);
 // có việc chờ thì không ngủ. Biển tên so le hai hàng để không đè nhau
 // mỗi hàng: sofa 3 chỗ (96), [sofa 3 chỗ], ghế bành 1 chỗ (32), cách nhau 10
 const FURN=LW>=290?[[L0+14,96,'#c8775a'],[L0+120,96,'#c8775a'],[L0+226,32,'#5b7fbf']]:[[L0+14,96,'#c8775a'],[L0+120,32,'#5b7fbf']];
 const SX=FURN.flatMap(([x,w])=>w===96?[x+16,x+48,x+80]:[x+16]);
 if(WIDE)for(let r=0;r<RROWS;r++){const y=140+r*104;
  FURN.forEach(([x,w,c])=>s+=sofaBack(x,y,w,c));
  free.slice(r*PERR,(r+1)*PERR).forEach((a,j)=>{if(PLAY&&PLAY.ids.includes(a.id))return;const k=r*PERR+j,cx=SX[j],st=stateOf(a,'');
   const act=actOf(a,st);
   place.set(a.id,{x:cx,y,zone:'cooler',say:y-34,foot:y+44});
   s+=agG(a.id,st.label,selBox(cx-14,y-21,28,80)+standFront(cx,y,look(a.id),a.role,'#8f9bb0',act,true).replace('class="sip"','class="sip" style="animation-delay:-'+(k*0.9)+'s"')
    +bubble(cx,y-18,act==='nap'&&st.txt==='z'?'zz':st.txt,st.kind)+label(cx,y+40+(j%2)*18,a.id,shortOf(a,st,false),st.kind,56))});
  FURN.forEach(([x,w,c])=>s+=sofaArms(x,y,w,c))}
 // hai người đang chơi: đứng hai đầu bàn, bảng tỉ số ở trên
 if(PLAY&&GAME_POS[PLAY.game]){const g=GAME_POS[PLAY.game],y=g.b-40;
  PLAY.ids.forEach((id,i)=>{const a=byId[id];if(!a)return;const x=i?Math.min(LR-20,g.x+g.w+9):Math.max(L0+12,g.x-9);
   place.set(id,{x,y,zone:'play',say:y-30,foot:g.b+4});s+=agG(id,'Đang chơi '+GAME_NAME[PLAY.game],standFront(x,y,look(id),a.role,'#8f9bb0',''))});
  s+=RR(g.x+g.w/2-17,g.b-52,34,11,3,'#3b2a20',K(.5))+T(g.x+g.w/2,g.b-44,7,'#ffe066',PLAY.score[0]+' - '+PLAY.score[1])}
 if(WIDE&&free.length>CAP)s+=T(L0+LW/2,140+RROWS*104-8,7,'#3b2a20','… và '+(free.length-CAP)+' người nữa (xem chú thích)');
 if(!WIDE&&free.length>5)s+=T(232,166,7,'#3b2a20','+'+(free.length-5)+' người nữa');
 // ---- cây nước (màn hẹp): agent rảnh đứng uống nước
 if(!WIDE)free.slice(0,5).forEach((a,k)=>{const cx=162+k*28,y=80,st=stateOf(a,'');
  place.set(a.id,{x:cx,y,zone:'cooler',say:y-34,foot:y+44});
  s+=agG(a.id,st.label,selBox(cx-13,y-22,26,66)+standFront(cx,y,look(a.id),a.role,'#8f9bb0','cup').replace('class="sip"','class="sip" style="animation-delay:-'+(k*0.9)+'s"')
   +bubble(cx,y-18,st.txt,st.kind)+label(cx,y+40+(k%2)*20,a.id,shortOf(a,st,false),st.kind,62))});
 // ---- bàn của bạn, lối đi thảm đỏ chạy thẳng xuống
 // Bạn đang đi một vòng văn phòng (lớp #pets): bàn để ghế trống, bong bóng đi theo người
 NEED_N=need;
 {const cx=OWNER_X,away=!!(CRIT.boss&&CRIT.boss.mode!=='desk');
  let o=RR(cx-17,46,34,38,4,'#4a3b6b',K(1))+RR(cx-15,48,30,3,1.5,'#6a5a95');
  o+=(away?chair(cx,62):standFront(cx,58,BOSS_L,'boss','#2f6fe0',''))+desk(cx-36,86,72,true)+laptopBack(cx,89)+cup(cx+20,80,!away)+plantSmall(cx-25,92);
  o+=RR(cx-15,100,30,11,2,'#3b2a20',K(.6))+T(cx,108.5,8,'#f2c14e','BẠN')+(away?'':bubble(cx,28,need?'!'+need:'z',need?'bad':'idle'));
  s+='<g id="owner" tabindex="0" role="button" aria-label="'+esc(need?'Bàn của bạn: '+need+' việc chờ bạn':'Bàn của bạn: không có việc chờ')+'" style="cursor:pointer"><title>'+(need?need+' việc chờ bạn: bấm để xem':'Không có việc chờ bạn')+'</title>'+o+'</g>'}
 // ---- các dãy bàn
 blocks.forEach(b=>{
  const f=b.f,y=b.y,X=b.x,R2=b.x+b.w,C0=X+124;
  s+=rugBlock(X,y,b.w,b.hh,b.color);
  const sv=f.svLabel||stOf(f),svw=sv.length*CW*7.5+12,lbl=cut(f.title?f.id+' · '+f.title:f.id,Math.floor((b.w-22-svw)/(CW*8.5))),lw=lbl.length*CW*8.5;
  s+=RR(X+4,y+6,Math.min(lw+svw+24,b.w-12),18,4,b.color)+T(X+10,y+18.5,8.5,'#ffffff',lbl,'start')
   +'<rect x="'+(X+16+lw)+'" y="'+(y+9)+'" width="'+svw+'" height="12" rx="3" fill="'+(f.to==='owner'?'#ffe066':'rgba(255,255,255,.88)')+'"/>'+T(X+16+lw+svw/2,y+17.8,7.5,f.to==='owner'?'#7a2a00':'#3b2a20',sv)
   +(LANE_NOTE[f.lane]&&X+28+lw+svw+LANE_NOTE[f.lane].length*CW*7<R2-8?T(X+24+lw+svw,y+18,7,'#3b2a20',LANE_NOTE[f.lane],'start'):'');
  const rowTop=r=>y+HEAD+r*ROW_H;
  // đồ giữa các bàn (cây, tủ hồ sơ, thùng rác) và cây ở cuối dãy
  if(!b.direct)for(let r=0;r<b.rows;r++){const n=Math.min(PER_ROW,b.others.length-r*PER_ROW);
   for(let c=0;c<n;c++){const gx=C0+c*STEP+72+13;if(c===n-1&&gx>R2-14)break;
    s+=gapDeco(c===n-1?0:hashN(f.dir+r+'/'+c)%4,c===n-1?Math.min(gx+12,R2-18):gx,rowTop(r)+80)}}
  const seat=(id,x,w,top,isM)=>{
   if(!place.has(id))place.set(id,{x:x+w/2,y:top+48,zone:'desk',say:top+34,foot:top+112,kbY:top+57});
   s+=station(f,id,byId[id],x,w,top,isM,b.color);
  };
  // dãy "Làm trực tiếp": toàn bàn Master (hai màn hình), mỗi người một bàn
  if(b.direct)b.others.forEach((id,k)=>{const r=Math.floor(k/b.per),c=k%b.per;seat(id,X+8+c*DIRECT_W,100,rowTop(r),true)});
  else{
   if(b.master)seat(b.master,X+8,100,rowTop(0),true);
   b.others.forEach((id,k)=>{const r=Math.floor(k/PER_ROW),c=k%PER_ROW;seat(id,C0+c*STEP,72,rowTop(r),false)})}
 });
 if(!blocks.length)s+=T((LX+BR)/2,TOP+44,9,'#3b2a20',done.length?'Không có tính năng nào đang làm':'Chưa có tính năng nào (workflow/F-*)');
 // ---- người đi bộ: agent vừa đổi chỗ (cây nước → bàn, bàn → cây nước). Vẽ ở lớp riêng #walk,
 // lần làm mới 3 giây (thay toàn bộ #office) không cắt ngang người đang đi
 const walkers=[];
 if(MOTION_OK)place.forEach((p,id)=>{const q=PREV_PLACE.get(id);if(!q||q.zone===p.zone)return;
  const a=byId[id];if(!a)return;
  walkers.push({x0:q.x,y0:q.y,x1:p.x,y1:p.y,svg:standFront(0,0,look(id),a.role,'#8f9bb0','')})});
 PREV_PLACE.clear();place.forEach((p,id)=>PREV_PLACE.set(id,p));PLACES=place;
 ARRIVE.forEach((t,id)=>{if(now-t>WALK_MS+100)ARRIVE.delete(id)});
 // ---- watch.sh chết: tắt đèn
 if(watch==='dead')s+=R(VX,0,VW,H,'rgba(10,10,30,.38)',NOHIT)+'<g class="bub bob" pointer-events="none">'+'<rect x="219" y="62" width="94" height="16" rx="4" fill="#ffe6e3" stroke="'+OL+'" stroke-width="1.5"/>'+T(266,74,8.5,'#b23030','watch.sh đã dừng')+'</g>';
 const vb=VX+' 0 '+VW+' '+H,svg=$('#office');svg.setAttribute('viewBox',vb);svg.innerHTML=s;
 const wk=$('#walk');wk.setAttribute('viewBox',vb);
 $('#pets').setAttribute('viewBox',vb);
 walkers.forEach(w=>{const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.setAttribute('class','walker');g.innerHTML=w.svg;wk.appendChild(g);
  const an=g.animate([{transform:'translate('+w.x0+'px,'+w.y0+'px)'},{transform:'translate('+w.x1+'px,'+w.y1+'px)'}],{duration:WALK_MS,easing:'ease-in-out',fill:'forwards'});
  an.onfinish=()=>g.remove();setTimeout(()=>g.remove(),WALK_MS+800)}); // dự phòng: tab chạy nền thì hoạt hình có thể dừng
 // ---- lối đi cho chó, mèo, chuột: dải sàn sát chân tường, lối giữa các dãy bàn, hai lối dọc hai bên, lối trước góc nghỉ.
 // Màn rộng: các lối ngang đi xuyên vách sang phòng chờ, thêm lối dọc trong phòng chờ và lối quanh góc giải trí
 // Lối dọc: theo thảm đỏ (XR) và mép phải phòng ban (XO); màn rộng thêm lối dọc sát vách phòng chờ (LV) và mép trái (LL)
 const LV=LR-20,LL=L0+16,XO=q4(OW-16),XW=WIDE?LV:XR;
 const segs=[[XR,BASE_Y,XO,BASE_Y],[XR,BASE_Y,XR,laneB],[XO,BASE_Y,XO,laneB],[WIDE?LL:XR,laneB,XO,laneB]].concat(lanes.map(v=>[XW,v,XO,v]),
  WIDE?[[LV,lanes[0],LV,laneB],[LL,d0,LV,d0],[LL,d0,LL,laneB]]:[]);
 const sig=JSON.stringify(segs);if(sig!==GSIG){GSIG=sig;setGraph(makeGraph(segs),BED_X+','+laneB)}
 svg.querySelectorAll('.obj').forEach(g=>g.addEventListener('click',e=>{e.stopPropagation();objAct(g.dataset.act,g.dataset.k,g)}));
 svg.querySelectorAll('.ag').forEach(g=>{const go=()=>{const id=g.dataset.id,p=PLACES.get(id),a=byId[id];
   if(p&&p.zone==='cooler'&&WIDE&&a&&actOf(a,stateOf(a,''))==='nap'){WOKE.set(id,Date.now()+20000);react(id,pick(['Hả? Tôi đâu có ngủ!','Ơ… đang nghĩ thôi mà','Dậy rồi, dậy rồi!']),2600)}
   openId=id;build();showDetail()};g.addEventListener('click',go);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}})});
 const ow=svg.querySelector('#owner'),toNeed=()=>$('#needBox').scrollIntoView({behavior:MOTION_OK?'smooth':'auto',block:'start'});
 ow.addEventListener('click',toNeed);ow.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toNeed()}});
 // ăn mừng (sau khi đã có chỗ của mọi người ở lần vẽ này)
 celeb.forEach(c=>c.big?bigParty(c.f):smallParty(c.f,c.it));
 // chú thích (bảng #help): chỉ vẽ lại khi đang mở, hoặc khi danh sách người rảnh không hiện hết đổi
 const over=free.length>CAP?free.slice(CAP).map(a=>a.id).join(', '):'';
 if(!$('#help').hidden||LEGEND_OVER!==over){LEGEND_OVER=over;legend(over)}
}
let LEGEND_OVER=null;
const LEGEND=[
 ['Nhân vật',['Màn hình chạy code, tay gõ phím: đang làm','Gõ ngón tay: có việc chờ (số trên bong bóng)','Giơ tay "?": đang chờ Master trả lời câu hỏi','Bọ đỏ trên bàn: có lỗi Tester báo',
  'Master đứng dậy quay lại giơ giấy "!": chờ bạn; ⏱ bên cạnh là đã chờ bao lâu (xanh dưới 30 phút, vàng dưới 2 giờ, đỏ lâu hơn)','Gật gù "z": rảnh; ở phòng chờ thì ngồi sofa','Bóng mờ "?": ID chưa khai trong agents.txt',
  'Thỉnh thoảng một người hiện bong bóng việc mình đang làm']],
 ['Văn phòng',['Cửa mở: có việc chờ bạn','Đồng hồ đứng, đèn tắt: watch.sh không chạy','Trời ngoài cửa sổ theo giờ thật (xem thử giờ khác: thêm ?gio=21 vào địa chỉ trang)',
  'Một việc kiểm tra đạt: cả dãy reo, có pháo giấy','Một tính năng xong: pháo hoa toàn màn hình (bấm bất kỳ đâu để tắt)','Thỉnh thoảng bạn rời bàn đi một vòng văn phòng']],
 ['Bấm vào đồ vật',['Bể cá: cho cá ăn · máy cà phê: pha cà phê, có người ra lấy · máy bán nước: rơi một lon','Poster SHIP IT: phóng tên lửa · cửa sổ: đổi thời tiết (mưa, tuyết, quang) · đèn tường: bật, tắt · chậu cây: lắc lư, có khi nở hoa',
  'TV phòng chờ: đổi kênh (số liệu, tin mới, đồng hồ) · đồng hồ: watch.sh quét lúc nào · một dòng trên bảng trắng: mở danh sách file của tính năng đó',
  'Bát ăn: cho chó ăn · hang chuột: đặt phô mai · bàn bi lắc, bóng bàn: rủ hai người rảnh ra chơi (lâu lâu họ cũng tự rủ nhau)']],
 ['Mùa lễ',['Tháng 12: cây thông, dây đèn nháy, tuyết ngoài cửa sổ (từ ngày 20 ai cũng đội mũ Noel); dịp Tết: cây đào, cây mai, đèn lồng, băng rôn','Xem thử: thêm ?mua=noel hay ?mua=tet vào địa chỉ trang']],
 ['Bấm thử',['Rê chuột vào một người để xem trạng thái, bấm để mở chi tiết (file đang chờ, log)','Bấm bàn "BẠN": tới mục Cần bạn','Bấm chó: nó đuổi người gần nhất; bấm liền 3 lần: nó lăn một vòng',
  'Bấm mèo: nó nhảy lên bàn nằm cạnh bàn phím; bấm liền 3 lần: nó kêu grừ grừ ❤','Bấm chuột: nó chạy về hang','Bấm người đang ngủ gật ở phòng chờ: họ giật mình tỉnh','Biển dưới đồng hồ đếm số lần bạn đuổi tên trộm hôm nay','Lâu lâu có tên trộm ghé (chỉ là trò vui): bấm vào để đuổi']]];
function legend(over){const lg=$('#legend');lg.replaceChildren();
 LEGEND.forEach(([h,items])=>{const ul=el('ul');items.forEach(t=>ul.append(el('li',null,t)));lg.append(el('h3',null,h),ul)});
 if(over)lg.append(el('h3',null,'Rảnh, không hiện hết'),el('p',null,over))}

