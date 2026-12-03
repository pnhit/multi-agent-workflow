// monitor: Ăn mừng (pháo giấy, pháo hoa), bấm vào đồ vật
// Trang nạp các file theo thứ tự trong index.html, dùng chung biến toàn cục; main.js nạp cuối và khởi động.
/* ---------- ăn mừng ---------- */
const CHEERS=['Yeah!','Xong rồi!','🎉','Tuyệt!','Hú hú!','Đỉnh!','Hoan hô!'];
// Pháo giấy rơi ở (x,y) trong lớp #pets, tự xoá sau 3 giây
function burst(x,y){if(!MOTION_OK)return;const fx=$('#pets');if(!fx)return;
 const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.innerHTML=confetti(x,y,0);fx.appendChild(g);setTimeout(()=>g.remove(),3000)}
// Một việc (T-xx) vừa kiểm tra đạt hay xong: người trong tính năng đó reo, pháo giấy trên chỗ người làm
function smallParty(f,it){if(!setOn('party'))return;const ids=f.members.filter(id=>PLACES.has(id));
 ids.forEach((id,i)=>{react(id,pick(CHEERS),3200,i*160);markAg(CHEER,'cheer',id,3000)});
 const p=PLACES.get(it.assignee)||PLACES.get(ids[0]);if(p)burst(p.x,p.say-6)}
// Một tính năng vừa xong: pháo hoa toàn màn hình, cả văn phòng reo, chó mèo cũng góp vui
function bigParty(f){if(!setOn('party'))return;
 [...PLACES.keys()].forEach((id,i)=>{react(id,pick(CHEERS),4500,(i%12)*140);markAg(CHEER,'cheer',id,4200)});
 if(CRIT.dog){say(CRIT.boss,'Tuyệt vời!',60);say(CRIT.dog,'Gâu gâu!',40);say(CRIT.cat,'Meo meo!',40)}
 fireworks(f.id+' xong!',f.title)}
// Pháo hoa trên một canvas phủ toàn màn hình (không chặn chuột), chừng 6 giây; bấm bất kỳ đâu thì tắt
function fireworks(head,sub){
 const tx=el('div','fwText');tx.append(el('div',null,'🎉 '+head));if(sub)tx.append(el('div','fwSub',sub));document.body.append(tx);
 let cv=null;const kill=()=>{tx.remove();if(cv)cv.remove();document.removeEventListener('pointerdown',kill)};
 document.addEventListener('pointerdown',kill);setTimeout(()=>tx.remove(),4800);
 if(!MOTION_OK)return;
 cv=document.createElement('canvas');cv.className='fw';document.body.append(cv);
 const ctx=cv.getContext('2d'),dpr=window.devicePixelRatio||1,Wd=innerWidth,Hd=innerHeight;
 cv.width=Wd*dpr;cv.height=Hd*dpr;ctx.scale(dpr,dpr);
 const cols=['#ff5d5d','#ffd23f','#5fe08a','#5aa9ff','#c58bff','#ff9f43','#ffffff'];
 let rockets=[],parts=[],t0=0,last=0,nextR=0;
 function boom(r){const n=60+Math.floor(Math.random()*30),c2=pick(cols);
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,v=2+Math.random()*4;parts.push({x:r.x,y:r.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,c:i%3?r.c:c2})}}
 function frame(t){if(!cv.isConnected)return;if(!t0){t0=last=t}const dt=Math.min(3,(t-last)/16.7),e=t-t0;last=t;
  ctx.globalCompositeOperation='destination-out';ctx.fillStyle='rgba(0,0,0,.25)';ctx.fillRect(0,0,Wd,Hd);ctx.globalCompositeOperation='lighter';
  if(e<4300&&e>=nextR){nextR=e+220+Math.random()*260;rockets.push({x:Wd*(.12+Math.random()*.76),y:Hd,vx:(Math.random()-.5)*1.5,vy:-Math.sqrt(.5*Hd*(.45+Math.random()*.35)),c:pick(cols)})}
  rockets=rockets.filter(r=>{r.x+=r.vx*dt;r.y+=r.vy*dt;r.vy+=.25*dt;ctx.fillStyle=r.c;ctx.fillRect(r.x-1.5,r.y-1,3,7);if(r.vy>-1.2){boom(r);return false}return true});
  parts=parts.filter(p=>{p.vx*=.985;p.vy=p.vy*.985+.07*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=.0125*dt;
   if(p.life<=0)return false;ctx.globalAlpha=p.life;ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(p.x,p.y,2.2,0,6.283);ctx.fill();return true});
  ctx.globalAlpha=1;
  if(e>6500||(e>4300&&!rockets.length&&!parts.length)){kill();return}
  requestAnimationFrame(frame)}
 requestAnimationFrame(frame)}
/* ---------- bấm vào đồ vật ---------- */
function objAct(act,k,g){const pt=svgPt(g),[kx,ky]=String(k||'').split(',').map(Number);
 switch(act){
  case 'fish':feedFish(kx,ky);break;
  case 'coffee':brew(kx);break;
  case 'vend':vend(kx,ky);break;
  case 'rocket':rocket();break;
  case 'window':WEATHER=WEATHERS[(WEATHERS.indexOf(WEATHER)+1)%WEATHERS.length];store.set('weather',WEATHER);keepScroll(build);fxSay(pt.x,Math.max(4,pt.y-14),WEATHER_NAME[WEATHER]);break;
  case 'lamp':if(LAMP_OFF.has(k))LAMP_OFF.delete(k);else LAMP_OFF.add(k);keepScroll(build);break;
  case 'plant':g.classList.remove('sway');void g.getBoundingClientRect();g.classList.add('sway');
   if(!BLOOM.has(k)&&Math.random()<.4){BLOOM.add(k);setTimeout(()=>keepScroll(build),700);fxSay(pt.x,pt.y-14,'🌸 Nở hoa!')}break;
  case 'tv':TV_CH=(TV_CH+1)%3;keepScroll(build);break;
  case 'clock':{const w=S.watch||{state:'never'},sec=Math.round((Date.now()-(w.at||0))/1000);
   fxSay(pt.x,Math.max(4,pt.y-14),w.state==='running'?'watch.sh quét '+(sec<60?sec+' giây':Math.round(sec/60)+' phút')+' trước':w.state==='dead'?'watch.sh dừng từ '+hh(w.at):'watch.sh không chạy',3000);break}
  case 'board':openFeature(k);break;
  case 'bowl':if(setOn('dog'))fillBowl(pt);else fxSay(pt.x,pt.y-16,'Chó đang tắt (⚙ CÀI ĐẶT)');break;
  case 'cheese':if(setOn('mouse'))putCheese(pt);else fxSay(pt.x,pt.y-16,'Chuột đang tắt (⚙ CÀI ĐẶT)');break;
  case 'game':if(!startGame(k))fxSay(pt.x,pt.y-16,!setOn('games')?'Trò chơi đang tắt (⚙ CÀI ĐẶT)':PLAY?'Đang có người chơi rồi':'Cần ít nhất 2 người rảnh');break;
 }}
// Bể cá: rắc thức ăn, hai con cá bơi lên đớp
function feedFish(x,b){if(isNaN(x))return;let s='';
 for(let i=0;i<9;i++)s+='<g class="flake" style="animation-delay:'+(i*.12).toFixed(2)+'s">'+R(Math.round(x+10+Math.random()*56),b-57,1.8,1.8,'#c98d52')+'</g>';
 fx(s+'<g class="fishup">'+fish(x+30,b-32,'#f28c28')+'</g><g class="fishup f2">'+fish(x+50,b-28,'#9a5fd6')+'</g>',3400);fxSay(x+38,b-80,'Măm măm! 🐟')}
// Máy pha cà phê: bốc hơi, rồi một người rảnh đi tới lấy cốc
function brew(x){if(isNaN(x))return;fx('<g class="steam">'+RR(x+11,60,1.4,5,.7,'rgba(255,255,255,.9)')+RR(x+14,58,1.4,5,.7,'rgba(255,255,255,.8)')+'</g>',3200);
 fxSay(x+13,34,'Đang pha… ☕',1600);setTimeout(()=>fxSay(x+13,34,'Xong! ☕',1800),1700);
 const idle=[...PLACES].filter(([id,p])=>p.zone==='cooler'&&!((HIDE.get(id)||0)>Date.now()));
 if(idle.length){const id=pick(idle)[0];trip(id,x+14,80,1800,()=>fxSay(x+14,46,pick(['Thơm quá ☕','Cà phê đây rồi!','Cảm ơn nhé!']),1800))}}
// Máy bán nước: một lon rơi xuống khay
function vend(x,b){if(isNaN(x))return;fx('<g class="candrop">'+RR(x+14,b-34,5,8,1.5,pick(['#f2c14e','#4fa35a','#3f7ee0','#e05555']),K(.4))+'</g>',1600);fxSay(x+20,b-68,'Cạch! 🥤',1800)}
// Poster SHIP IT: tên lửa phóng vụt ra khỏi màn hình, để lại khói
function rocket(){fxSay(577,2,'🚀 Ship it!',2200);if(!MOTION_OK)return;
 const r=fx('<g class="rk">'+P('M0 -9 q5 5 3.5 14 l-7 0 q-1.5 -9 3.5 -14z','#f4f1ea',K(.6))+C(0,-2,1.8,'#8fd3f4',K(.4))+P('M-3.5 3 l-3 5 l3 -1z','#e05555',K(.4))+P('M3.5 3 l3 5 l-3 -1z','#e05555',K(.4))
  +'<g class="flame">'+P('M-2 5 l2 6 l2 -6z','#f2a03b')+'</g></g>',2400);if(!r)return;
 const x0=577,y0=34,x1=OW+80,y1=-140,dur=1700;
 r.animate([{transform:'translate('+x0+'px,'+y0+'px) rotate(0deg)'},{transform:'translate('+(x0+40)+'px,'+(y0-40)+'px) rotate(30deg)'},{transform:'translate('+x1+'px,'+y1+'px) rotate(55deg)'}],{duration:dur,easing:'ease-in',fill:'forwards'});
 for(let i=1;i<9;i++)setTimeout(()=>{const t=i/9,x=x0+(x1-x0)*t*t,y=y0+(y1-y0)*t*t;fx('<g class="puff">'+C(Math.round(x),Math.round(y+8),3,'rgba(230,230,230,.8)')+'</g>',1100)},i*dur/10)}
// Bảng trắng: bấm vào một tính năng thì mở danh sách file của nó
function openFeature(dir){if(dir)OPEN.set('feat:'+dir,true);render();
 const d=dir&&[...document.querySelectorAll('#files details')].find(x=>x.dataset.dir===dir);
 (d||$('#filesBox')).scrollIntoView({behavior:MOTION_OK?'smooth':'auto',block:'center'});if(d){d.classList.add('flash');setTimeout(()=>d.classList.remove('flash'),1600)}}
// Bát ăn: đổ thức ăn, chó chạy về ăn
function fillBowl(pt){if(!BOWL||BOWL_FULL)return;BOWL_FULL=true;keepScroll(build);fxSay(pt.x,pt.y-18,'Chó ơi, ăn cơm! 🦴');
 const d=CRIT.dog;if(d&&MOTION_OK&&G){d.mode='toeat';d.hop=null;goTo(d,nodeAt(BOWL.x+12,BOWL.y))}else setTimeout(()=>{BOWL_FULL=false;keepScroll(build)},8000)}
// Phô mai trước hang chuột: chuột thò ra lấy rồi chạy, mèo đứng rình
function putCheese(pt){if(CHEESE)return;CHEESE={x:HOLE_X+28,y:BASE_Y};fxSay(pt.x,pt.y-16,'🧀 Mồi đây…');
 const m=CRIT.mouse,c=CRIT.cat;if(m&&m.hidden)m.wait=Math.min(m.wait,30);
 if(c&&MOTION_OK&&!c.hop&&c.mode!=='ondesk'&&c.mode!=='todesk'&&c.mode!=='chase'){c.mode='guard';c.wait=220;goTo(c,GUARD);say(c,'Rình… 👀',40)}}
