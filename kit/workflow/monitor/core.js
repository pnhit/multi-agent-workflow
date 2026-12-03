// monitor: Phần chung: hằng số, tiện ích, nét vẽ SVG, lưu trong trình duyệt, mùa lễ, bảng tin, hiệu ứng tạm (fx), người đi bộ (trip)
// Trang nạp các file theo thứ tự trong index.html, dùng chung biến toàn cục; main.js nạp cuối và khởi động.
const COLORS=['#2f6fe0','#1f9a6e','#e07a1f','#8b4fd0','#d8457f','#0f8f9f','#a0782a'];
const HAIR=['#3b2a20','#7a4a22','#c9a24a','#2d2d3a','#a33a2a','#5a3a2a','#1f1a17','#6b3d1e'];
const $=s=>document.querySelector(s);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let S=null,openId=null;const OPEN=new Map();
const MODE_NAME={auto:'chạy ngầm tự động',window:'tự mở cửa sổ',manual:'đánh thức tay',subagent:'subagent, Master tự gọi'};
const MODE_WAIT={auto:'Có việc, chờ watch.sh đánh thức',window:'Có việc, chờ watch.sh mở cửa sổ',manual:'Có việc, cần mở phiên tay',subagent:'Có việc, chờ Master gọi'};
const ST={draft:'chờ bạn duyệt',review:'đang khảo sát',reviewed:'đã khảo sát',in_dev:'đang làm',ready:'sẵn sàng làm',in_test:'đang kiểm tra',verified:'kiểm tra đạt',reopened:'phải sửa lại',acceptance:'chờ bạn nghiệm thu',delivered:'đã giao, chờ merge',done:'xong',cancelled:'đã huỷ',open:'đang mở',answered:'đã trả lời',closed:'đã đóng',fixed:'đã sửa'};
const stVi=x=>ST[x]||x||'?';
// Vì sao dãy bàn không có Tester: ghi theo làn của tính năng
const LANE_NOTE={quick:'làn nhanh: Master tự kiểm, không có Tester'};
// Nhãn trạng thái của tính năng / file: draft chỉ là "chờ bạn duyệt" khi to: owner; còn lại Master đang làm rõ
const stOf=o=>o.merged&&o.status==='delivered'?'đã merge, chờ Master dọn':o.status==='review'&&o.to==='owner'?'chờ bạn duyệt':pushPending(o)?'chờ bạn cho push':o.status==='draft'&&o.to!=='owner'?'đang làm rõ':stVi(o.status);
// Tính năng bạn đã nghiệm thu ("đạt"), Master đang chờ bạn cho push. Quy trình chưa có trạng thái riêng cho bước này
// nên SPEC vẫn là acceptance tới khi push xong; nhận ra qua đoạn .now của Master phụ trách nói về tính năng đó
// (vd "…; F-021 chờ cho push")
function pushPending(f){
 if(!S||!f||f.status!=='acceptance'||!f.master||!f.dir)return false;
 const a=S.agents.find(x=>x.id===f.master);if(!a||!a.now||a.nowMerged)return false;
 if((a.now.match(/F-\d+/g)||[]).indexOf(f.id)<0)return false;
 const p=nowPart(a,f.dir);return /chờ (bạn )?(cho )?push/i.test(p?p.text:a.now)}
// Chủ dự án cần làm gì với một file to: owner
function ownerAction(o){
 if(o.kind==='spec'&&o.status==='acceptance'){const f=S.features.find(x=>x.id===o.feature);
  if(pushPending(f))return{act:'Đã nghiệm thu, chờ bạn cho push',how:f.master+' hỏi trong phiên chat: push nhánh nào lên remote nào. Đồng ý thì nói câu này với '+f.master+'; push xong tính năng chuyển sang "đã giao, chờ merge".',say:'đồng ý push'}}
 if(o.kind==='spec'&&o.status==='acceptance')return{act:'Đã làm xong, chờ bạn nghiệm thu',how:'Thử theo hướng dẫn bên dưới. Ổn thì nói với Master câu này; chưa ổn thì nói rõ chỗ chưa đạt.',say:'đạt'};
 if(o.kind==='spec')return{act:'Tài liệu chờ bạn duyệt',how:'Đọc file workflow/'+o.path+'. Ổn thì nói với Master câu này; chưa ổn thì nói chỗ cần sửa.',say:'duyệt'};
 if(o.kind==='questions')return{act:'Câu hỏi chờ bạn trả lời',how:'Master sẽ hỏi bạn trong phiên chat. Nếu Master chưa hỏi, nói với Master câu này.',say:'Xử lý việc đang chờ'};
 return{act:'Cần bạn xem',how:'Mở file workflow/'+o.path+' rồi trao đổi với Master.',say:''};
}
const hashN=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h};

/* ---------- vẽ: hình vector bo tròn, có viền và đổ bóng nhẹ ---------- */
const OL='#2b1d16'; // viền
const NOHIT=' pointer-events="none"'; // lớp phủ chỉ để tô màu, không nhận cú bấm
const R=(x,y,w,h,c,ex)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"'+(ex||'')+'/>';
const RR=(x,y,w,h,r,c,ex)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"'+(ex||'')+'/>';
const E=(cx,cy,rx,ry,c,ex)=>'<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" fill="'+c+'"'+(ex||'')+'/>';
const C=(cx,cy,r,c,ex)=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+c+'"'+(ex||'')+'/>';
const P=(d,c,ex)=>'<path d="'+d+'" fill="'+c+'"'+(ex||'')+'/>';
const LN=(d,c,w)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+(w||1)+'" stroke-linecap="round" stroke-linejoin="round"/>';
const K=w=>' stroke="'+OL+'" stroke-width="'+(w||1)+'" stroke-linejoin="round"';
const T=(x,y,s,c,t,a)=>'<text x="'+x+'" y="'+y+'" font-size="'+s+'" fill="'+c+'" text-anchor="'+(a||'middle')+'">'+esc(t)+'</text>';
const ROT=(a,x,y)=>' transform="rotate('+a+' '+x+' '+y+')"';
// Làm tối (k<0) hay sáng (k>0) một màu #rrggbb
const tint=(h,k)=>{const n=parseInt(h.slice(1),16),f=v=>Math.round(k<0?v*(1+k):v+(255-v)*k);return '#'+[n>>16,(n>>8)&255,n&255].map(v=>f(v).toString(16).padStart(2,'0')).join('')};
function defs(){return '<defs>'
 +'<linearGradient id="shd" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>'
 +'<linearGradient id="scr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#302c5c"/><stop offset="1" stop-color="#15142a"/></linearGradient>'
 +'<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+(NIGHT?'#0d1636':DUSK?'#e9835a':'#68b8ef')+'"/><stop offset="1" stop-color="'+(NIGHT?'#2b3d70':DUSK?'#ffd49a':'#d6f1ff')+'"/></linearGradient>'
 +'<linearGradient id="wallg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4ebd9"/><stop offset="1" stop-color="#e7d9bf"/></linearGradient>'
 +'<radialGradient id="glow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>'
 +'<pattern id="wp" width="22" height="22" patternUnits="userSpaceOnUse">'+P('M11 6 l2.4 5 l-2.4 5 l-2.4 -5z','#e6d7ba')+C(0,0,1.3,'#e6d7ba')+C(22,0,1.3,'#e6d7ba')+C(0,22,1.3,'#e6d7ba')+C(22,22,1.3,'#e6d7ba')+'</pattern>'
 +'<pattern id="fl" width="80" height="20" patternUnits="userSpaceOnUse">'+R(0,0,80,10,'#dcaa74')+R(0,10,80,10,'#d5a06a')+R(0,0,80,.8,'#b88250')+R(0,10,80,.8,'#b88250')+R(52,0,.8,10,'#b88250')+R(18,10,.8,10,'#b88250')
  +LN('M4 4 q12 -1.6 24 0 t22 0','#e8bb88',.6)+LN('M57 6 q9 1 18 0','#e8bb88',.6)+LN('M24 15 q14 -1.6 28 0','#c8915c',.6)+LN('M60 16 q6 -1 14 0','#c8915c',.6)+'</pattern>'
 // thảm phòng chờ
 +'<pattern id="lf" width="18" height="18" patternUnits="userSpaceOnUse">'+R(0,0,18,18,'#b9c7b2')+C(4.5,4.5,1.1,'#a8b9a0')+C(13.5,13.5,1.1,'#a8b9a0')+'</pattern>'
 +'</defs>'}
/* ---------- đồ vật bấm được, thời tiết, mùa lễ, bảng tin ---------- */
// clk: bọc một món đồ cho bấm được; build() gắn sự kiện theo data-act, objAct() xử lý
const clk=(act,key,inner,title)=>'<g class="obj" data-act="'+act+'" data-k="'+esc(key)+'"><title>'+esc(title||'')+'</title>'+inner+'</g>';
// Ghi nhớ trong trình duyệt của người xem (thời tiết chọn tay, số lần đuổi trộm); không ghi được thì thôi
const store={get(k,d){try{const v=localStorage.getItem('ag-mon-'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('ag-mon-'+k,JSON.stringify(v))}catch(e){}}};
let WEATHER=store.get('weather','auto'),TV_CH=0,BOWL_FULL=false,BOWL=null,CHEESE=null,GAME_POS={},GLOWS=[];
// Cài đặt của người xem (nút ⚙ CÀI ĐẶT): bật, tắt từng trò vui. Lưu trong trình duyệt này, không ghi gì vào dự án.
// Thiếu khoá (bản cũ chưa có) thì coi là bật
const SET_DEF={dog:true,cat:true,mouse:true,thief:true,walk:true,games:true,party:true,season:true,motion:true};
let SET=Object.assign({},SET_DEF,store.get('settings',{}));
const setOn=k=>SET[k]!==false;
const LAMP_OFF=new Set(),BLOOM=new Set(),HIDE=new Map(),WOKE=new Map();
const WEATHERS=['auto','rain','snow','clear'],WEATHER_NAME={auto:'Thời tiết tự động',rain:'Trời mưa ☔',snow:'Tuyết rơi ❄',clear:'Trời quang ☀'};
// Mùa lễ: Noel cả tháng 12 (mũ ông già Noel từ ngày 20); Tết từ 10 ngày trước tới 7 ngày sau mùng 1.
// Xem thử: thêm ?mua=noel, ?mua=tet hay ?mua=khong vào địa chỉ trang
const TET={2026:'2026-02-17',2027:'2027-02-06',2028:'2028-01-26',2029:'2029-02-13',2030:'2030-02-03',2031:'2031-01-23',2032:'2032-02-11'};
const FORCE_SEASON=(()=>{try{return new URLSearchParams(location.search).get('mua')}catch(e){return null}})();
let SEASON='',HATS=false;
function seasonOf(){
 if(FORCE_SEASON)return{s:FORCE_SEASON==='khong'?'':FORCE_SEASON,hats:FORCE_SEASON==='noel'};
 if(!setOn('season'))return{s:'',hats:false};
 const d=new Date(),y=d.getFullYear();
 for(const yy of [y,y+1]){const t=TET[yy];if(!t)continue;const diff=(d-new Date(t+'T00:00'))/864e5;if(diff>=-10&&diff<=7)return{s:'tet',hats:false}}
 return d.getMonth()===11?{s:'noel',hats:d.getDate()>=20}:{s:'',hats:false}}
const effWeather=()=>WEATHER!=='auto'?WEATHER:SEASON==='noel'?'snow':'clear';
// Hoạt hình lặp chạy liền mạch qua các lần vẽ lại 3 giây: lùi animation-delay theo đồng hồ
const sync=(dur,off)=>' style="animation-delay:-'+(((Date.now()/1000)+(off||0))%dur).toFixed(2)+'s"';
const hh=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
const localDate=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
// Bảng tin cho TV: các thay đổi giữa hai lần làm mới (việc đổi trạng thái, Master đổi dòng trạng thái, ai bắt đầu, xong lượt…)
const NEWS=[{t:Date.now(),text:'Mở monitor'}];
function news(text){NEWS.unshift({t:Date.now(),text});if(NEWS.length>30)NEWS.length=30}
// Số lần bạn đuổi tên trộm hôm nay (đếm riêng trong trình duyệt này)
function thiefCount(inc){let v=store.get('thief',{d:'',n:0});const t=localDate();if(v.d!==t)v={d:t,n:0};if(inc){v.n++;store.set('thief',v)}return v.n}
/* trang trí theo mùa */
function santa(cx,y){return P('M'+(cx-8)+' '+(y+1.5)+' Q'+(cx-2)+' '+(y-11)+' '+(cx+10)+' '+(y-5)+' L'+(cx+7.5)+' '+(y+1.5)+'Z','#d64545',K(.7))
 +RR(cx-8.8,y-.2,17.6,3.6,1.8,'#ffffff',K(.5))+C(cx+10.2,y-5,2.1,'#ffffff',K(.4))}
function xmasTree(x,b){let s=RR(x-4,b-10,8,10,1,'#7a4a2c',K(.6))
  +P('M'+x+' '+(b-62)+' L'+(x-14)+' '+(b-42)+' L'+(x-8)+' '+(b-42)+' L'+(x-20)+' '+(b-26)+' L'+(x-13)+' '+(b-26)+' L'+(x-27)+' '+(b-10)
   +' L'+(x+27)+' '+(b-10)+' L'+(x+13)+' '+(b-26)+' L'+(x+20)+' '+(b-26)+' L'+(x+8)+' '+(b-42)+' L'+(x+14)+' '+(b-42)+'Z','#2f7d3a',K(.9));
 [[-6,-40,'#e05555'],[6,-34,'#f2c14e'],[-10,-24,'#3f7ee0'],[9,-20,'#e05555'],[0,-28,'#9a5fd6'],[-3,-16,'#f2c14e'],[14,-14,'#3f7ee0'],[-15,-14,'#e05555']]
  .forEach(([dx,dy,c],i)=>s+='<g class="twinkle"'+sync(1.4,i*.35)+'>'+C(x+dx,b+dy,2,c,K(.4))+'</g>');
 s+=P('M'+x+' '+(b-69)+' l2 4.5 l5 .5 l-3.8 3.2 l1.2 5 l-4.4 -2.7 l-4.4 2.7 l1.2 -5 l-3.8 -3.2 l5 -.5z','#ffd23f',K(.5))
  +RR(x-24,b-9,10,9,1,'#d64545',K(.6))+R(x-20,b-9,2,9,'#f2c14e')+RR(x+13,b-8,11,8,1,'#3f7ee0',K(.6))+R(x+17.5,b-8,2,8,'#ffffff');
 return clk('plant',x+','+b,s,'Cây thông Noel')}
// Cây đào (hồng) hay cây mai (vàng) ngày Tết
function blossomTree(x,b,col){let s=P('M'+(x-9)+' '+(b-16)+' l18 0 l-3 16 l-12 0z','#c96a3a',K(.9))+RR(x-10.5,b-19,21,4.5,1.5,'#b2582c',K(.8))
  +LN('M'+x+' '+(b-19)+' q-2 -14 -10 -26 M'+x+' '+(b-24)+' q6 -12 12 -22 M'+(x-3)+' '+(b-34)+' q-8 -4 -12 -2 M'+(x+5)+' '+(b-36)+' q6 -2 10 2','#6e4228',1.8);
 [[-10,-46],[-14,-36],[-6,-40],[12,-46],[16,-38],[8,-42],[-2,-30],[4,-34],[-12,-28],[14,-30]].forEach(([dx,dy],i)=>s+=C(x+dx,b+dy,2.4,col,K(.3))+C(x+dx,b+dy,.8,i%2?'#ffffff':'#c94040'));
 return clk('plant',x+','+b,s,col==='#ffd23f'?'Cây mai ngày Tết':'Cây đào ngày Tết')}
// Dây đèn nháy (Noel) thay cho dây cờ
function fairyLights(x0,x1,y,sag){const c=['#ff5d5d','#ffd23f','#5fe08a','#5aa9ff','#c58bff'];
 let s=LN('M'+x0+' '+y+' Q'+(x0+x1)/2+' '+(y+sag*2)+' '+x1+' '+y,'#2f4a2f',.8);const n=Math.floor((x1-x0)/12);
 for(let i=1;i<n;i++){const t=i/n,x=x0+(x1-x0)*t,yy=y+4*sag*t*(1-t);s+='<g class="twinkle"'+sync(1.2,i*.27)+'>'+E(x,yy+3,1.8,2.6,c[i%c.length],K(.3))+'</g>'}return s}
function lantern(x,y){return '<g class="lantern" style="transform-origin:'+x+'px 8px">'+LN('M'+x+' 8 L'+x+' '+(y-6),'#7a3d20',.8)+RR(x-4,y-7,8,2,1,'#f2c14e')
 +E(x,y,7,6,'#d62828',K(.7))+LN('M'+(x-3)+' '+(y-5)+' q-2 5 0 10 M'+(x+3)+' '+(y-5)+' q2 5 0 10','#ffb300',.6)+RR(x-4,y+5,8,2,1,'#f2c14e')+LN('M'+x+' '+(y+7)+' l0 5','#ffb300',1.2)+'</g>'}
function tetBanner(x0,x1){const w=x1-x0;return RR(x0,9,w,13,3,'#c62828',K(.7))+RR(x0+2,11,w-4,9,2,'none',' stroke="#ffd54f" stroke-width=".7"')+T(x0+w/2,18.2,7,'#ffd54f','CHÚC MỪNG NĂM MỚI')}
/* hiệu ứng khi bấm: vẽ ở lớp #pets (không bị vẽ lại 3 giây một lần), tự gỡ sau ms */
function fx(html,ms){const svg=$('#pets');if(!svg)return null;const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.innerHTML=html;svg.appendChild(g);setTimeout(()=>g.remove(),ms||2500);return g}
const fxSay=(x,y,t,ms)=>fx('<g transform="translate('+Math.round(x)+','+Math.round(y)+')">'+critSay(0,t)+'</g>',ms||2600);
// Toạ độ (trong khung văn phòng) của mép trên, giữa một phần tử đang hiện
function svgPt(el){const svg=$('#office'),r=el.getBoundingClientRect(),m=svg.getScreenCTM();if(!m)return{x:0,y:0};const p=svg.createSVGPoint();p.x=r.left+r.width/2;p.y=r.top;const q=p.matrixTransform(m.inverse());return{x:q.x,y:q.y}}
// Một người ở phòng chờ (hay cây nước) đi tới (tx,ty), đứng stay ms, rồi đi về; chỗ ngồi để trống trong lúc đó
function trip(id,tx,ty,stay,onArrive){const p=PLACES.get(id),a=S.agents.find(x=>x.id===id),wk=$('#walk');if(!p||!a||!wk||!MOTION_OK)return false;
 markAg(HIDE,'gone',id,WALK_MS*2+stay+300);
 const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.setAttribute('class','walker');g.innerHTML=standFront(0,0,look(id),a.role,'#8f9bb0','');wk.appendChild(g);
 const go=[{transform:'translate('+p.x+'px,'+p.y+'px)'},{transform:'translate('+tx+'px,'+ty+'px)'}];
 g.animate(go,{duration:WALK_MS,easing:'ease-in-out',fill:'forwards'}).onfinish=()=>{g.setAttribute('class','');if(onArrive)onArrive();
  setTimeout(()=>{g.setAttribute('class','walker');g.innerHTML=standFront(0,0,look(id),a.role,'#8f9bb0','cup');g.animate(go.slice().reverse(),{duration:WALK_MS,easing:'ease-in-out',fill:'forwards'}).onfinish=()=>g.remove()},stay)};
 setTimeout(()=>g.remove(),WALK_MS*2+stay+2000);return true}
