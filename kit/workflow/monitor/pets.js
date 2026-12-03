// monitor: Chó, mèo, chuột, tên trộm, bạn đi dạo; phản ứng của người (giật mình, reo)
// Trang nạp các file theo thứ tự trong index.html, dùng chung biến toàn cục; main.js nạp cuối và khởi động.
/* ---------- chó, mèo, chuột chạy khắp văn phòng ---------- */
// Lối đi là lưới điểm cách nhau 4 đơn vị dọc các đoạn thẳng; con vật đi theo đường ngắn nhất (BFS) giữa hai điểm.
// Chó đi dạo, thỉnh thoảng ra ngồi cạnh bàn bạn hay về ổ ngủ. Chuột chui ra từ lỗ chân tường chạy một vòng rồi về,
// mèo rượt theo; chuột về lỗ thì mèo ngồi canh. Chó đi sát mèo thì mèo giật mình nhảy lên rồi bỏ chạy.
// Lớp #pets riêng, không bị thay khi trang làm mới 3 giây.
const BASE_Y=124,q4=v=>Math.round(v/4)*4;let XR=-36;
let G=null,GSIG='',HOLE='',GUARD='',BED='',SPOT='',DOOR='';const CRIT={};
// Tên trộm: lâu lâu mới xuất hiện (5–10 phút; chế độ xem thử thì chừng một phút)
const thiefGap=first=>S&&S.demo?(first?300:900+Math.random()*700):(first?3600+Math.random()*2400:6000+Math.random()*6000);
// Bạn (chủ dự án) thỉnh thoảng rời bàn đi một vòng: dừng ở vài chỗ nói một câu, chó có khi lẽo đẽo theo, rồi về bàn
const BOSS_L={hair:'#2d2d3a',skin:'#f5cfa6',style:'short',pants:'#3a3f5c'};
const BOSS_SAY=['Cố lên!','Tốt lắm!','Đẹp đấy!','Hmm…','Nghỉ tí ☕','Ổn chứ?','Nhanh nào!'];
const bossGap=()=>1200+Math.random()*1200; // 60–120 giây giữa hai vòng (nhịp 50ms)
// Chỗ dừng kế tiếp: một điểm ngẫu nhiên không quá xa chỗ đang đứng, để một vòng chỉ mất chừng nửa phút tới một phút
const nearNode=(a,max)=>{let best=null;for(let i=0;i<24;i++){const k=randNode(),e=dist(G.get(k),a);if(e>40&&e<=max)return k;if(!best||e<dist(G.get(best),a))best=k}return best};
let NEED_N=0;
// Bạn rời bàn hay về bàn: vẽ lại văn phòng ngay để bàn có (hay không có) người
const setAway=()=>{if(S)keepScroll(build)};
// Toạ độ đầu, cuối đoạn được làm tròn về bội số của 4, để các đoạn cắt nhau luôn chung điểm (nối được với nhau)
function makeGraph(segs){const g=new Map();
 segs.map(s=>s.map(q4)).forEach(([x0,y0,x1,y1])=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))/4,sx=Math.sign(x1-x0)*4,sy=Math.sign(y1-y0)*4;let prev=null;
  for(let i=0;i<=n;i++){const x=x0+sx*i,y=y0+sy*i,id=x+','+y;if(!g.has(id))g.set(id,{x,y,nb:[]});
   if(prev&&!g.get(id).nb.includes(prev)){g.get(id).nb.push(prev);g.get(prev).nb.push(id)}prev=id}});
 return g}
const nodeAt=(x,y)=>{let b=null,d=1e9;G.forEach((n,id)=>{const e=Math.abs(n.x-x)+Math.abs(n.y-y);if(e<d){d=e;b=id}});return b};
function route(from,to){if(from===to||!G.has(to))return[];const prev=new Map([[from,null]]),q=[from];
 for(let i=0;i<q.length;i++){const c=q[i];if(c===to)break;for(const n of G.get(c).nb)if(!prev.has(n)){prev.set(n,c);q.push(n)}}
 if(!prev.has(to))return[];const out=[];for(let c=to;c!==from;c=prev.get(c))out.push(c);return out.reverse()}
const randNode=()=>{const ks=[...G.keys()];return ks[Math.floor(Math.random()*ks.length)]};
const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const goTo=(a,id)=>{a.path=route(nodeAt(a.x,a.y),id)};
// Chỗ xa con vật a nhất trong vài điểm bốc ngẫu nhiên (để mèo chạy trốn)
const farNode=a=>{let b=randNode();for(let i=0;i<6;i++){const k=randNode();if(dist(G.get(k),a)>dist(G.get(b),a))b=k}return b};
function setGraph(g,bed){
 G=g;HOLE=HOLE_X+','+BASE_Y;GUARD=(HOLE_X+16)+','+BASE_Y;BED=bed;SPOT=XR+','+BASE_Y;DOOR=q4(323)+','+BASE_Y;
 const at=id=>G.get(id);
 if(!CRIT.dog){
  const c=at(randNode());
  CRIT.dog={x:at(BED).x,y:at(BED).y,dir:1,path:[],mode:'sleep',pose:'sleep',wait:120,spd:1.5,odo:0,say:'',sayT:0,jump:0};
  CRIT.cat={x:c.x,y:c.y,dir:-1,path:[],mode:'roam',pose:'sit',wait:40,spd:1.3,odo:0,say:'',sayT:0,jump:0,re:0};
  CRIT.mouse={x:at(HOLE).x,y:at(HOLE).y,dir:-1,path:[],mode:'hide',pose:'walk',wait:90,spd:2.6,odo:0,say:'',sayT:0,jump:0,hidden:true,trips:0};
  CRIT.boss={x:at(SPOT).x,y:at(SPOT).y,dir:1,path:[],mode:'desk',pose:'stand',wait:300,spd:1.8,odo:0,say:'',sayT:0,jump:0,stops:0,pause:0};
  CRIT.thief={x:at(DOOR).x,y:at(DOOR).y,dir:1,path:[],mode:'away',pose:'stand',wait:thiefGap(true),spd:1,odo:0,say:'',sayT:0,jump:0,loot:false};
  return}
 // bố cục đổi (thêm, bớt dãy bàn): đặt từng con vào điểm gần nhất trên lối đi mới, đang ngủ thì ngủ tiếp
 const b=CRIT.boss,th=CRIT.thief;
 if(CATDESK)catDesk('');
 Object.values(CRIT).forEach(a=>{const n=at(nodeAt(a.x,a.y));a.x=n.x;a.y=n.y;a.path=[];a.hop=null;if(a!==b&&a!==th&&a.mode!=='sleep'&&a.mode!=='nap'&&a.mode!=='hide'&&a.mode!=='follow')a.mode='roam';a.wait=a===b||a===th?a.wait:10});
 if(CRIT.dog.mode==='sleep'){const n=at(BED);CRIT.dog.x=n.x;CRIT.dog.y=n.y}
 if(CRIT.mouse.hidden){const n=at(HOLE);CRIT.mouse.x=n.x;CRIT.mouse.y=n.y}
 // bạn đang đi vòng thì đi tiếp tới một chỗ mới (hay về bàn), đang đứng xem thì đứng xem tiếp
 if(b.mode==='desk'){const n=at(SPOT);b.x=n.x;b.y=n.y}else if(!b.pause)goTo(b,b.mode==='back'?SPOT:nearNode(b,300))
 // tên trộm đang trong văn phòng thì chuồn ra cửa luôn
 if(th.mode!=='away'&&th.mode!=='peek'){th.mode='run';goTo(th,DOOR)}
 // bát còn đầy thì chó vẫn chạy về ăn (bát có thể đã dời chỗ theo bố cục mới)
 if(BOWL_FULL&&BOWL&&CRIT.dog.mode!=='sleep'){CRIT.dog.mode='toeat';goTo(CRIT.dog,nodeAt(BOWL.x+12,BOWL.y))}
}
// Đi theo đường đã tính; k: số nhịp 50ms đã trôi qua. Trả về true khi tới nơi
function move(a,k){let left=a.spd*k*(a.boost?(a.flee?2.2:1.6):1);const sx=a.x,sy=a.y;
 while(left>1e-6&&a.path.length){const n=G.get(a.path[0]);if(!n){a.path=[];break}
  const dx=n.x-a.x,dy=n.y-a.y;
  if(dx){a.dir=Math.sign(dx);if(Math.abs(dx)<=left){left-=Math.abs(dx);a.x=n.x}else{a.x+=a.dir*left;left=0}}
  else if(dy){if(Math.abs(dy)<=left){left-=Math.abs(dy);a.y=n.y}else{a.y+=Math.sign(dy)*left;left=0}}
  if(a.x===n.x&&a.y===n.y)a.path.shift()}
 a.odo+=Math.abs(a.x-sx)+Math.abs(a.y-sy);return !a.path.length}
const say=(a,t,n)=>{a.say=t;a.sayT=n||14};
// restCrit: đưa một con về chỗ nghỉ (bật, tắt trong ⚙): chó ngủ ở ổ, mèo ngủ tại chỗ, chuột trốn trong hang, trộm đi
// vắng, bạn về bàn. Tắt thì nó đứng yên ở đó; bật lại thì từ đó sống tiếp như thường
function restCrit(n){const a=CRIT[n];if(!a||!G)return;const at=id=>G.get(id);
 a.path=[];a.hop=null;a.say='';a.sayT=0;a.jump=0;a.flee=false;a.boost=false;
 if(n==='dog'){const p=at(BED);a.x=p.x;a.y=p.y;a.mode='sleep';a.pose='sleep';a.wait=200}
 else if(n==='cat'){if(CATDESK)catDesk('');const p=at(nodeAt(a.x,a.desk&&a.mode==='ondesk'?a.desk.foot:a.y));a.x=p.x;a.y=p.y;a.mode='nap';a.pose='sleep';a.wait=200}
 else if(n==='mouse'){const p=at(HOLE);a.x=p.x;a.y=p.y;a.mode='hide';a.hidden=true;a.wait=160;CHEESE=null}
 else if(n==='thief'){a.mode='away';a.loot=false;a.scared=false;a.wait=thiefGap(true)}
 else if(n==='boss'){const p=at(SPOT);a.x=p.x;a.y=p.y;a.mode='desk';a.pose='stand';a.wait=bossGap();a.stops=0;a.pause=0;setAway()}
 // con khác đang đuổi, đang theo con vừa tắt thì thôi
 const d=CRIT.dog,c=CRIT.cat;
 if(n==='thief'&&d.mode==='chaseThief'){d.mode='roam';d.wait=20;d.path=[]}
 if(n==='boss'&&d.mode==='follow'){d.mode='roam';d.wait=20;d.path=[]}
 if(n==='mouse'&&(c.mode==='chase'||c.mode==='guard')){c.mode='roam';c.wait=20;c.path=[]}
 if(n==='dog'&&c.mode==='flee'){c.mode='roam';c.wait=20}}
function think(k){
 const d=CRIT.dog,c=CRIT.cat,m=CRIT.mouse,b=CRIT.boss,th=CRIT.thief;
 [d,c,m,b,th].forEach(a=>{if(a.sayT>0)a.sayT-=k;if(a.jump>0)a.jump-=k});
 // bạn: ngồi bàn một lúc, rồi đi qua vài chỗ ngẫu nhiên, mỗi chỗ đứng nhìn và nói một câu, xong về bàn
 // Tắt trong ⚙ (walk, dog, cat, mouse, thief): con đó đứng yên ở chỗ nghỉ (restCrit), bỏ qua phần của nó và
 // phần các con khác phản ứng với nó (chó đuổi mèo, mèo rượt chuột, chó đuổi trộm)
 if(!setOn('walk')){}
 else if(b.mode==='desk'){if((b.wait-=k)<=0){b.mode='tour';b.stops=2+Math.floor(Math.random()*3);b.pause=0;goTo(b,nearNode(b,360));setAway();
  if(setOn('dog')&&d.mode==='roam'&&Math.random()<.6){d.mode='follow';d.re=0}}}
 else if(b.pause>0){if((b.pause-=k)<=0){if(b.stops>0)goTo(b,nearNode(b,300));else{b.mode='back';goTo(b,SPOT)}}}
 else if(move(b,k)){
  if(b.mode==='back'){b.mode='desk';b.wait=bossGap();if(d.mode==='follow'){d.mode='roam';d.wait=20}setAway()}
  else{b.stops--;b.pause=50+Math.random()*50;say(b,BOSS_SAY[Math.floor(Math.random()*BOSS_SAY.length)],40)}}
 b.pose=b.path.length?'walk':'stand';
 // chuột: trốn trong lỗ, chui ra chạy một hai vòng rồi về
 if(!setOn('mouse')){}
 else if(m.mode==='hide'){if(CHEESE&&m.wait>30)m.wait=30;if((m.wait-=k)<=0){m.hidden=false;
  if(CHEESE){m.mode='cheese';goTo(m,nodeAt(CHEESE.x,CHEESE.y))}else{m.mode='out';m.trips=1+Math.floor(Math.random()*2);goTo(m,randNode())}}}
 else if(move(m,k)){
  if(m.mode==='home'){m.mode='hide';m.hidden=true;m.flee=false;m.wait=160+Math.random()*260;if(c.mode==='chase'){c.mode='guard';c.wait=90+Math.random()*90;goTo(c,GUARD)}}
  else if(m.mode==='cheese'){CHEESE=null;say(m,'Chít! 🧀',30);m.mode='home';m.flee=true;goTo(m,HOLE);if(c.mode==='guard'){c.jump=12;say(c,'!',12)}}
  else if(CHEESE){m.mode='cheese';goTo(m,nodeAt(CHEESE.x,CHEESE.y))}
  else if(m.trips-->0)goTo(m,randNode());else{m.mode='home';goTo(m,HOLE)}}
 // bị bấm (flee) hay mèo sát gót thì chạy nhanh hơn
 m.boost=!m.hidden&&(m.flee||c.mode==='chase'&&dist(m,c)<16);
 if(m.boost&&m.sayT<=0)say(m,'Chít!',12);
 // mèo: đang nhảy lên, xuống bàn thì bay theo đường cong; đang nằm trên bàn thì kệ chuột
 const onDesk=c.hop||c.mode==='todesk'||c.mode==='ondesk';
 if(!setOn('cat')){}
 else if(c.hop){const h=c.hop;h.t=Math.min(1,h.t+k/10);c.x=h.x0+(h.x1-h.x0)*h.t;c.y=h.y0+(h.y1-h.y0)*h.t-Math.sin(h.t*Math.PI)*16;if(h.t>=1){c.hop=null;c.x=h.x1;c.y=h.y1}}
 else if(c.mode==='todesk'){c.spd=2.4;if(move(c,k)){const p=c.desk;c.dir=p.x+14>c.x?1:-1;c.hop={x0:c.x,y0:c.y,x1:p.x+14,y1:p.kbY,t:0};c.mode='ondesk';c.wait=170+Math.random()*90;catDesk(p.id)}}
 else if(c.mode==='purr'){if((c.wait-=k)<=0){c.mode='roam';c.wait=20}}
 else if(c.mode==='ondesk'){if((c.wait-=k)<=0){const n=G.get(nodeAt(c.x,c.desk.foot));c.hop={x0:c.x,y0:c.y,x1:n.x,y1:n.y,t:0};c.mode='roam';c.wait=30;catDesk('')}}
 // mèo: thấy chuột thì rượt (đang ngủ thì thỉnh thoảng mới tỉnh)
 else if(!m.hidden&&c.mode!=='chase'&&c.mode!=='flee'&&(c.mode!=='nap'||Math.random()<.008*k)){c.mode='chase';c.re=0;say(c,'Meo!')}
 if(!setOn('cat')||onDesk||c.mode==='purr'){}
 else if(c.mode==='chase'){c.spd=2.1;if((c.re-=k)<=0){c.re=6;goTo(c,nodeAt(m.x,m.y))}move(c,k)}
 else if(c.mode==='guard'){c.spd=1.5;if(move(c,k)){c.dir=HOLE_X<c.x?-1:1;if((c.wait-=k)<=0){c.mode='roam';c.wait=10}}}
 else if(c.mode==='flee'){c.spd=3;if(move(c,k)){c.mode='roam';c.wait=30}}
 else if(c.mode==='nap'){if((c.wait-=k)<=0){c.mode='roam';c.wait=0}}
 else{c.spd=1.3;if(c.path.length){c.yarn=0;move(c,k)}
  else if(c.yarn>0){c.yarn-=k;if(Math.random()<.03*k)c.dir=-c.dir}
  else if(Math.random()<.003*k)c.yarn=110;
  else if((c.wait-=k)<=0){if(Math.random()<.3){c.mode='nap';c.wait=220+Math.random()*260}else{goTo(c,randNode());c.wait=25+Math.random()*90}}}
 c.pose=c.hop?'walk':c.mode==='nap'||c.mode==='ondesk'?'sleep':c.path.length?'walk':'sit';
 // chó: đi dạo, ra ngồi cạnh bàn bạn, hay về ổ ngủ
 if(d.mode!=='follow')d.spd=1.5;
 if(!setOn('dog')){}
 else if(d.mode==='follow'){if(b.mode==='desk'){d.mode='roam';d.wait=20}
  else{d.spd=1.9;if((d.re-=k)<=0){d.re=8;if(dist(d,b)>16)goTo(d,nodeAt(b.x,b.y));else d.path=[]}move(d,k)}}
 else if(d.mode==='sleep'){if((d.wait-=k)<=0){d.mode='roam';d.wait=0}}
 else if(d.mode==='bed'){if(move(d,k)){d.mode='sleep';d.wait=260+Math.random()*320}}
 // bị bấm: chạy tới người gần nhất rồi sủa vòng quanh, người đó giật mình; không có ai gần thì chạy nhanh ra chỗ xa
 else if(d.mode==='hunt'){d.spd=2.8;if(move(d,k)){d.mode='bark';d.wait=70;say(d,'Gâu gâu!',40);startle(d.tgt);
  // chạy qua lại giữa chỗ đứng và một điểm cách vài bước, vừa chạy vừa sủa
  d.home=nodeAt(d.x,d.y);let n=d.home;for(let i=0;i<4;i++){const nb=G.get(n).nb;n=nb[Math.floor(Math.random()*nb.length)]}d.alt=n}}
 else if(d.mode==='bark'){d.spd=2.2;if(!d.path.length)goTo(d,nodeAt(d.x,d.y)===d.home?d.alt:d.home);move(d,k);
  if(d.sayT<=0)say(d,'Gâu gâu!',20);if((d.wait-=k)<=0){d.mode='roam';d.wait=30;d.path=[]}}
 else if(d.mode==='zoom'){d.spd=3.6;if(move(d,k)){d.mode='roam';d.wait=20}}
 // bát đầy: chạy về ăn rồi vẫy đuôi; bấm liền 3 lần: lăn một vòng
 else if(d.mode==='toeat'){d.spd=2.6;if(move(d,k)){d.mode='eat';d.wait=80;if(BOWL)d.dir=BOWL.x<d.x?-1:1;say(d,'Măm măm…',60)}}
 else if(d.mode==='eat'){if((d.wait-=k)<=0){BOWL_FULL=false;setAway();d.mode='roam';d.wait=40;say(d,'Gâu! 😋',30)}}
 else if(d.mode==='trick'){if((d.wait-=k)<=0){d.mode='roam';d.wait=30}}
 // thấy trộm: đuổi theo sủa ầm ĩ tới khi nó ra khỏi cửa
 else if(d.mode==='chaseThief'){d.spd=3;if((d.re-=k)<=0){d.re=6;if(th.mode==='away'||th.mode==='peek'){d.mode='roam';d.wait=20}else goTo(d,nodeAt(th.x,th.y))}move(d,k);if(d.sayT<=0)say(d,'Gâu!',12)}
 else if(d.path.length)move(d,k);
 else if((d.wait-=k)<=0){const r=Math.random();
  if(r<.15){d.mode='bed';goTo(d,BED)}else if(r<.3){goTo(d,SPOT);d.wait=60+Math.random()*80}else{goTo(d,randNode());d.wait=20+Math.random()*70}}
 d.pose=d.mode==='sleep'?'sleep':d.path.length?'walk':'sit';
 // chó đi sát mèo: mèo giật mình nhảy lên rồi chạy đi; chó thấy chuột thì sủa
 if(setOn('dog')&&setOn('cat')&&d.pose==='walk'&&!onDesk&&!c.hop&&c.mode!=='flee'&&c.jump<=0&&dist(d,c)<14){c.jump=12;say(c,'!',12);say(d,'Gâu!');c.mode='flee';goTo(c,farNode(c))}
 if(setOn('dog')&&!m.hidden&&d.pose!=='sleep'&&d.sayT<=0&&dist(d,m)<18)say(d,'Gâu!');
 // tên trộm: thỉnh thoảng thò đầu nhìn qua cửa sổ; có lúc lẻn qua cửa vào lấy bánh trên một bàn rồi chuồn.
 // Chó đang thức mà thấy (trong tầm 220) thì đuổi, trộm bỏ chạy
 if(!setOn('thief')){}
 else if(th.mode==='away'){th.counted=false;if((th.wait-=k)<=0){th.mode='peek';th.wait=110}}
 else if(th.mode==='peek'){if(th.wait>=80&&th.wait-k<80)say(th,pick(['Hehe…','Có ai không?','👀']),40);
  if((th.wait-=k)<=0){const desks=[...PLACES].filter(([,p])=>p.zone==='desk');
   if(desks.length&&!th.scared&&Math.random()<.55){const [id,p]=pick(desks),n=G.get(DOOR);th.x=n.x;th.y=n.y;th.tgt={id,...p};th.mode='sneak';goTo(th,nodeAt(p.x,p.foot));say(th,'Suỵt…',40)}
   else{th.mode='away';th.scared=false;th.wait=thiefGap()}}}
 else if(th.mode==='sneak'){th.spd=1.3;if(move(th,k)){th.mode='grab';th.wait=50;say(th,'Hehe 🍩',40);react(th.tgt.id,'Ơ, bánh của tôi!',2600,700)}}
 else if(th.mode==='grab'){if((th.wait-=k)<=0){th.loot=true;th.mode='leave';goTo(th,DOOR)}}
 else if(th.mode==='leave'||th.mode==='run'){th.spd=th.mode==='run'?3.2:1.5;if(move(th,k)){th.mode='away';th.loot=false;th.wait=thiefGap();if(d.mode==='chaseThief'){d.mode='roam';d.wait=20}}}
 th.pose=th.path.length?'walk':'stand';
 if(setOn('dog')&&(th.mode==='sneak'||th.mode==='grab'||th.mode==='leave')&&d.mode!=='sleep'&&d.mode!=='bed'&&dist(d,th)<180){
  d.mode='chaseThief';d.re=0;say(d,'Gâu gâu!',40);th.mode='run';say(th,'Chuồn thôi!',40);goTo(th,DOOR)}
}
/* hình con vật: gốc toạ độ ở giữa chân, mặt quay sang phải */
function dogArt(pose,fr,wag){const c='#c98d52',d='#8a5a30',l='#f3dcb8';
 const head=(x,y)=>C(x,y,5,c,K(.9))+E(x+4,y+1.5,3.2,2.3,l,K(.6))+C(x+6.8,y+.7,1,OL)+C(x+1.2,y-1.4,.9,OL)+P('M'+(x-3)+' '+(y-4)+' q-3.5 2 -2 8 q2.5 -1 3 -6z',d,K(.6));
 if(pose==='sleep')return LN('M-10 -3 q-4 3 1 4',c,2.4)+E(0,-4.6,11,4.8,c,K(.9))+E(-2,-2.6,6,1.6,l)+C(8,-4.6,4.6,c,K(.9))+P('M5.5 -8 q-3 1 -2 6 q2 -1 3 -4z',d,K(.6))
  +E(11.4,-3.3,2.6,1.9,l,K(.6))+C(13.7,-3.7,.9,OL)+LN('M7.6 -5.4 q1 .9 2 0',OL,.7)+T(6,-13,7,'#8a7a6a','z','middle').replace('<text','<text class="zzz"');
 if(pose==='sit')return LN('M-6 -2 q-5 '+(wag?-3:1)+' -8 '+(wag?-6:-3),c,2.4)+E(-2,-3,6,3,c,K(.8))+E(0,-9,6,7,c,K(.9))+E(2,-8,3,4,l)
  +RR(2,-6,3,6,1.4,c,K(.6))+RR(5,-6,3,6,1.4,c,K(.6))+head(4,-17)+RR(1,-12.5,6,2,1,'#d64545')+C(4,-10.2,1,'#f2c14e');
 const o=fr?1.6:-1.6;
 return LN('M-9 -9 q-5 '+(wag?-4:-2)+' -4 -9',c,2.4)+RR(-8-o,-6,3,6,1.4,d,K(.6))+RR(4+o,-6,3,6,1.4,d,K(.6))
  +E(0,-9,10,5,c,K(.9))+E(1,-6.6,7,1.8,l)+RR(-6+o,-6,3,6,1.4,c,K(.6))+RR(6-o,-6,3,6,1.4,c,K(.6))+head(10,-14)+RR(6,-10.6,5,2,1,'#d64545')+C(8.5,-8.4,1,'#f2c14e')}
function catArt(pose,fr,jump){const c='#8d96a8',d='#5d6576',w='#eef1f6';
 const head=(x,y)=>P('M'+(x-3)+' '+(y-2.5)+' l.6 -5 l3.2 3z',c,K(.6))+P('M'+(x+1.6)+' '+(y-3.6)+' l2.4 -3.8 l1 4.6z',c,K(.6))+C(x,y,4.3,c,K(.8))
  +E(x+2.8,y+1.2,1.9,1.3,w)+C(x+1.6,y-.6,jump?1.2:.9,jump?'#ffffff':'#2b2b2b',jump?K(.5):'')+C(x+4.3,y+.6,.6,'#f3a3a3')+LN('M'+(x+3)+' '+(y+1.2)+' l3.2 -.6 M'+(x+3)+' '+(y+1.8)+' l3.2 .7',d,.4);
 if(pose==='sleep')return LN('M-7 -1.5 q2 3 10 2',d,1.8)+E(0,-3.6,7.5,3.6,c,K(.8))+LN('M-3 -6.6 l.8 2 M0 -7 l.4 2 M3 -6.8 l0 2',d,.7)+C(5,-4,3.3,c,K(.7))
  +P('M3 -6 l.6 -3 l2 2z',c,K(.5))+P('M6 -6.6 l1.8 -2.4 l.6 3z',c,K(.5))+LN('M5 -4 q.8 .7 1.6 0',OL,.6)+'<text class="zzz" x="2" y="-11" font-size="6" fill="#8a7a6a" text-anchor="middle">z</text>';
 if(pose==='sit')return LN('M-3 -1 q-7 0 -5 -7',c,2)+E(0,-6,5,6,c,K(.8))+E(2,-5,2.4,4,w)+RR(1,-4,2.2,4,1,c,K(.5))+RR(3.6,-4,2.2,4,1,c,K(.5))+head(2,-13.5);
 const o=fr?1.2:-1.2;
 return LN('M-7 -7 q-6 -1 -6 '+(fr?-9:-8),c,2)+RR(-6-o,-4,2,4,1,d)+RR(4+o,-4,2,4,1,d)+E(0,-6.5,8,3.6,c,K(.8))
  +LN('M-3 -9.6 l1 2.4 M0 -10 l.5 2.4 M3 -9.8 l0 2.3',d,.8)+RR(-5+o,-4,2,4,1,c,K(.5))+RR(5-o,-4,2,4,1,c,K(.5))+head(8,-10)}
function mouseArt(fr){const c='#a5978a';
 return LN('M-4 -2 q-4 -2.4 -7 0',' #d8b4a8',.8)+C(-2+(fr?1:0),-.4,.8,c)+C(2-(fr?1:0),-.4,.8,c)+E(0,-2.6,4.2,2.6,c,K(.6))+C(2.4,-4.6,1.6,'#f3b3b3',K(.4))
  +E(4.2,-2.4,1.9,1.6,c)+C(6.1,-2.6,.55,'#f3a3a3')+C(4.4,-3,.45,OL)}
// Tên trộm kiểu hoạt hình: mũ len, mặt nạ đen, áo sọc, túi bị sau lưng; loot: cầm bánh donut
const THIEF_L={hair:'#1f1a17',skin:'#e8b585',style:'short',pants:'#2d2d3a'};
function thiefBody(cx,y,loot){
 const hat=HATS;HATS=false; // tên trộm đội mũ len, không đội mũ Noel
 let s=C(cx-12,y+19,6,'#c9a46a',K(.8))+LN('M'+(cx-15)+' '+(y+14)+' l5 0','#8a6a3a',1.2)+standFront(cx,y,THIEF_L,'thief','#3b3b4a','');HATS=hat;
 s+=R(cx-9,y+16.5,18,1.8,'rgba(255,255,255,.6)')+R(cx-9,y+21,18,1.8,'rgba(255,255,255,.6)');
 s+=P('M'+(cx-7.9)+' '+(y+5)+' C'+(cx-8.6)+' '+(y-6)+' '+(cx+8.6)+' '+(y-6)+' '+(cx+7.9)+' '+(y+5)+'Z','#22222c',K(.8))+RR(cx-8.3,y+2.6,16.6,3,1.5,'#3b3b4a',K(.6))+C(cx,y-4,1.8,'#3b3b4a',K(.5));
 s+=RR(cx-7.2,y+5.8,14.4,3.8,1.9,'#111111')+C(cx-2.8,y+7.7,1.15,'#ffffff')+C(cx+2.8,y+7.7,1.15,'#ffffff')+C(cx-2.6,y+7.8,.5,'#111')+C(cx+3,y+7.8,.5,'#111');
 if(loot)s+=C(cx+12.5,y+23.5,3.6,'#d9935a',K(.6))+C(cx+12.5,y+23,2.7,'#f08fb0')+C(cx+12.5,y+23.5,1.2,'#f5e7d6');
 return s}
function critSay(y,t){const w=t.length*4.4+8;return RR(-w/2,y,w,11,3,'#ffffff',K(.9))+P('M-2 '+(y+10.4)+' l2 3 l2 -3z','#ffffff')+T(0,y+8,7,'#3b2a20',t)}
function drawCrit(){
 const svg=$('#pets');if(!svg||!CRIT.dog)return;
 const t=performance.now();
 ['dog','cat','mouse','boss','thief'].forEach(n=>{const a=CRIT[n];let g=svg.querySelector('[data-c="'+n+'"]');
  if(!g){g=document.createElementNS('http://www.w3.org/2000/svg','g');g.setAttribute('data-c',n);g.setAttribute('class','crit');svg.appendChild(g);g.addEventListener('pointerdown',()=>poke(n))}
  // tắt trong ⚙: không vẽ (bạn, n==='boss', vẫn ngồi bàn khi tắt đi dạo: không ẩn)
  if(n!=='boss'&&!setOn(n)){if(g._k!=='off'){g._k='off';g.innerHTML='';g.removeAttribute('transform')}return}
  if(n==='thief'){
   const talk=a.sayT>0?a.say:'';
   if(a.mode==='away'){if(g._k!=='away'){g._k='away';g.innerHTML='';g.removeAttribute('transform')}return}
   if(a.mode==='peek'){
    // thò đầu sau ô kính cửa sổ (cắt theo khung kính), nhô lên, ngó qua lại rồi thụt xuống; song cửa vẽ đè lên
    const up=Math.max(0,Math.min(1,(110-a.wait)/12,a.wait/12)),px=Math.round(192+Math.sin(t/650)*18),py=Math.round(34+(1-up)*26);
    const key='peek'+px+'|'+py+'|'+talk;if(g._k===key)return;g._k=key;g.removeAttribute('transform');
    g.innerHTML='<defs><clipPath id="winclip"><rect x="155" y="21" width="74" height="40"/></clipPath></defs>'
     +'<g clip-path="url(#winclip)"><g transform="translate('+px+','+py+')">'+R(-10,-2,20,30,'transparent')+thiefBody(0,0,false)+'</g></g>'
     +R(190.5,20,3,44,'#f4efe6')+R(154,39.5,76,3,'#f4efe6')+(talk&&up>.8?'<g transform="translate('+px+','+(py-16)+')">'+critSay(0,talk)+'</g>':'');
    return}
   const key=[a.mode,a.pose,talk,a.loot].join('|');
   g.setAttribute('transform','translate('+a.x.toFixed(1)+','+a.y.toFixed(1)+')');
   if(g._k===key)return;g._k=key;
   g.innerHTML=R(-13,-40,26,41,'transparent')+'<g class="'+(a.pose==='walk'?'walker':'')+'">'+thiefBody(0,-38,a.loot)+'</g>'+(talk?critSay(-54,talk):'');
   return}
  if(n==='boss'){
   // bạn đi một vòng: người đứng thẳng (chân bước khi đi), bong bóng việc chờ bạn đi theo trên đầu
   const out=a.mode!=='desk',talk=a.sayT>0?a.say:'',key=[out,a.pose,talk,NEED_N].join('|');
   g.setAttribute('transform','translate('+a.x.toFixed(1)+','+a.y.toFixed(1)+')');
   if(g._k===key)return;g._k=key;
   if(!out){g.innerHTML='';return}
   g.innerHTML=R(-13,-40,26,41,'transparent')+'<g class="'+(a.pose==='walk'?'walker':'')+'">'+standFront(0,-38,BOSS_L,'boss','#2f6fe0','')+'</g>'
    +(NEED_N?bubble(0,-57,'!'+NEED_N,'bad'):'')+(talk?critSay(NEED_N?-71:-53,talk):'');
   return}
  const hide=n==='mouse'&&a.hidden,fr=Math.floor(a.odo/5)%2,wag=a.pose==='sit'&&n==='dog'?Math.floor(t/180)%2:0;
  const roll=n==='dog'&&a.mode==='trick'?Math.round((1-a.wait/40)*24)*15:0,yarn=n==='cat'&&a.yarn>0&&a.pose==='sit'?Math.floor(t/120):-1;
  const talk=a.sayT>0?a.say:'',key=[a.pose,fr,a.dir,talk,a.jump>0,hide,wag,roll,yarn].join('|');
  const lift=a.jump>0?-Math.sin(Math.max(0,Math.min(1,(12-a.jump)/12))*Math.PI)*9:0;
  g.setAttribute('transform','translate('+a.x.toFixed(1)+','+(a.y+lift).toFixed(1)+')');
  if(g._k===key)return;g._k=key;
  if(hide){g.innerHTML='';return}
  let art=n==='dog'?dogArt(a.pose,fr,wag):n==='cat'?catArt(a.pose,fr,a.jump>0):mouseArt(fr);
  if(roll)art='<g transform="rotate('+roll+' 0 -8)">'+art+'</g>';
  if(yarn>=0){const yx=11+Math.sin(t/180)*4;art+=LN('M5 -3 Q'+(yx-3)+' 0 '+yx+' -3','#e0457b',.6)+C(yx,-3.4,3.4,'#e0457b',K(.5))+LN('M'+(yx-2.4)+' -5 q2.4 1.6 4.8 0 M'+(yx-2.6)+' -2.6 q2.6 1.4 5.2 0','#b8325f',.5)}
  const top=n==='dog'?(a.pose==='sit'?-36:a.pose==='sleep'?-24:-32):n==='cat'?(a.pose==='sit'?-32:-27):-20;
  g.innerHTML=R(-12,n==='mouse'?-8:-20,24,n==='mouse'?9:21,'transparent')+'<g transform="scale('+a.dir+',1)">'+art+'</g>'+(talk?critSay(top,talk):'');
 });
 // miếng phô mai trước hang chuột
 let ch=svg.querySelector('#cheese');if(!ch){ch=document.createElementNS('http://www.w3.org/2000/svg','g');ch.id='cheese';svg.insertBefore(ch,svg.firstChild)}
 const chk=CHEESE?CHEESE.x+','+CHEESE.y:'';if(ch._k!==chk){ch._k=chk;ch.innerHTML=CHEESE?P('M'+(CHEESE.x-6)+' '+CHEESE.y+' l12 0 l-2 -7z','#ffd23f',K(.6))+C(CHEESE.x-2,CHEESE.y-2,.9,'#e0a12b')+C(CHEESE.x+2.5,CHEESE.y-1.5,.8,'#e0a12b'):''}
 // bong bóng phản ứng của người (giật mình, reo hò, bị mèo chiếm bàn), vẽ trên cùng
 const now=Date.now();REACT=REACT.filter(r=>r.until>now);
 const vis=REACT.filter(r=>r.from<=now&&PLACES.has(r.id)),rk=vis.map(r=>r.id+r.txt+r.from).join('|');
 let rg=svg.querySelector('#react');if(!rg){rg=document.createElementNS('http://www.w3.org/2000/svg','g');rg.id='react';svg.appendChild(rg)}
 if(rg._k!==rk){rg._k=rk;rg.innerHTML=vis.map(r=>{const p=PLACES.get(r.id);return '<g transform="translate('+p.x+','+p.say+')">'+critSay(0,r.txt)+'</g>'}).join('')}
}
/* ---------- phản ứng của người: bong bóng chữ, giật mình, reo hò ---------- */
// REACT: bong bóng chữ hiện trên đầu một agent (theo chỗ của họ ở lần vẽ gần nhất) từ lúc from tới until.
// STARTLE, CHEER: agent đang giật mình (nảy lên một cái), đang reo (nhún liên tục); CATDESK: agent đang bị mèo nằm cạnh bàn phím
let REACT=[],CATDESK='';
const pick=a=>a[Math.floor(Math.random()*a.length)];
function react(id,txt,ms,delay){const now=Date.now(),from=now+(delay||0);REACT.push({id,txt,from,until:from+(ms||2000)})}
// Thêm lớp CSS cho mọi chỗ ngồi của agent ngay (không chờ lần vẽ 3 giây), và ghi nhớ cho các lần vẽ sau tới khi hết hạn
function markAg(map,cls,id,ms){const until=Date.now()+ms;map.set(id,until);
 document.querySelectorAll('#office .ag').forEach(g=>{if(g.dataset.id===id){g.classList.remove(cls);void g.getBoundingClientRect();g.classList.add(cls)}});
 setTimeout(()=>{if((map.get(id)||0)<=Date.now())document.querySelectorAll('#office .ag.'+cls).forEach(g=>{if(g.dataset.id===id)g.classList.remove(cls)})},ms+50)}
function startle(p){if(!p)return;
 if(p.id==='boss'){say(CRIT.boss,pick(['Á!','Ơ kìa!','Hú hồn!']),30);return}
 react(p.id,pick(['Á!','Ơ!','Hú hồn!','Gì thế?']),1800);markAg(STARTLE,'startle',p.id,950)}
function catDesk(id){const old=CATDESK;CATDESK=id;
 document.querySelectorAll('#office .ag').forEach(g=>{if(g.dataset.id===old)g.classList.remove('catted');if(id&&g.dataset.id===id)g.classList.add('catted')});
 if(id)react(id,pick(['Ơ kìa mèo!','Mèo ơi…','Gõ sao giờ?']),2600,500)}
// Người gần con vật a nhất (tính tới chỗ chân họ trên lối đi), trong phạm vi max; bạn đang đi vòng cũng tính
// min: bỏ qua người đứng quá sát (để con vật phải chạy một đoạn mới tới)
function nearestPerson(a,max,deskOnly,min){let best=null,bd=max;min=min||0;
 PLACES.forEach((p,id)=>{if(deskOnly&&p.zone!=='desk')return;const e=Math.abs(p.x-a.x)+Math.abs(p.foot-a.y);if(e>=min&&e<bd){bd=e;best={id,...p}}});
 const b=CRIT.boss;if(!deskOnly&&b&&b.mode!=='desk'){const e=dist(a,b);if(e>=min&&e<bd)best={id:'boss',x:b.x,y:b.y,foot:b.y}}
 return best}
// Bấm vào con vật. Chó: sủa rồi đuổi người gần nhất (không có ai gần thì chạy nhanh ra chỗ xa).
// Mèo: kêu rồi nhảy lên bàn gần nhất, nằm cạnh bàn phím một lúc (người ngồi đó ngừng gõ). Chuột: chạy thục mạng về hang.
function poke(n){const a=CRIT[n];if(!a||(n!=='boss'&&!setOn(n)))return;
 const combo=()=>{a.clicks=(a.clicks||[]).filter(x=>Date.now()-x<1500);a.clicks.push(Date.now());if(a.clicks.length<3||!MOTION_OK)return false;a.clicks=[];return true};
 if(n==='dog'&&combo()){a.mode='trick';a.wait=40;a.path=[];say(a,pick(['🐾 Lăn nè!','Gâu! Xem nè!','Đưa chân nè 🐾']),36);drawCrit();return}
 if(n==='cat'&&combo()){if(a.mode==='ondesk'||a.mode==='todesk')catDesk('');a.hop=null;a.mode='purr';a.wait=70;a.path=[];say(a,'Grừ grừ ❤',50);
  fx([0,1,2,3,4].map(i=>'<g class="heart" style="animation-delay:'+(i*.18).toFixed(2)+'s">'+T(Math.round(a.x-8+i*4),Math.round(a.y-16),8,'#e0457b','❤')+'</g>').join(''),2200);drawCrit();return}
 if(n==='dog'){say(a,'Gâu!',16);
  if(MOTION_OK){const tg=nearestPerson(a,640,false,60);if(tg){a.tgt=tg;a.mode='hunt';goTo(a,nodeAt(tg.x,tg.foot))}
   if(!tg||!a.path.length){a.mode='zoom';goTo(a,nearNode(a,260))}}
  else if(a.mode==='sleep'){a.mode='roam';a.wait=12}}
 else if(n==='cat'){say(a,'Meo!',16);
  if(MOTION_OK&&!a.hop&&a.mode!=='ondesk'&&a.mode!=='todesk'){const p=nearestPerson(a,480,true);
   if(p){a.desk=p;a.mode='todesk';goTo(a,nodeAt(p.x,p.foot))}else{a.mode='flee';goTo(a,farNode(a))}}
  else if(a.mode==='nap'){a.mode='roam';a.wait=12}}
 else if(n==='thief'){if(a.mode==='peek'){say(a,'Ối!',16);a.wait=Math.min(a.wait,12);a.scared=true}
  else if(a.mode!=='away'&&a.mode!=='run'){say(a,'Á! Bị lộ rồi!',40);a.loot=false;a.mode='run';goTo(a,DOOR)}
  if(a.mode!=='away'&&!a.counted){a.counted=true;const nn=thiefCount(true);news('Bạn đuổi tên trộm (lần '+nn+' hôm nay)');keepScroll(build)}}
 else if(n==='boss'){if(NEED_N)$('#needBox').scrollIntoView({behavior:MOTION_OK?'smooth':'auto',block:'start'});else say(a,'Chào!',20)}
 else if(!a.hidden){say(a,'Chít!',16);if(MOTION_OK){a.mode='home';a.flee=true;goTo(a,HOLE)}}
 drawCrit()}
