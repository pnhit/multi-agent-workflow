// monitor: Tường, sàn, phòng chờ, góc giải trí, đồ vật trong văn phòng
// Trang nạp các file theo thứ tự trong index.html, dùng chung biến toàn cục; main.js nạp cuối và khởi động.
/* ---------- tường, sàn ---------- */
function wall(){const x0=VX,w=VW;
 let s=R(x0,0,w,76,'url(#wallg)')+R(x0,0,w,76,'url(#wp)')+R(x0,0,w,8,'#7a4a2c')+R(x0,8,w,2,'#5e3820')
  +R(x0,76,w,36,'#a8bea6')+R(x0,73,w,4,'#8aa58a')+R(x0,73,w,1,'#c6d6c4');
 for(let x=x0+4;x<x0+w;x+=44)s+=RR(x,82,36,24,2,'none',' stroke="#91aa8f" stroke-width="1.2"');
 return s+R(x0,111,w,7,'#8a5a3a')+R(x0,111,w,1.5,'#a87250')+R(x0,117,w,1,'#5e3820');
}
// Tranh phong cảnh treo tường
function picture(x,y){return RR(x,y,32,26,1.5,'#c9a24a',K(.9))+R(x+3,y+3,26,20,'#a9dcf5')+C(x+22,y+9,3,'#ffe27a')
 +P('M'+(x+3)+' '+(y+23)+' l8 -10 l6 6 l5 -5 l7 9z','#5fae55')+P('M'+(x+9)+' '+(y+15)+' l2 -2 l2 2z','#fbfbf7')}
// Màn hình rộng: lấp phần tường thừa bằng cửa sổ, tranh, tủ sách
function fillWall(x0,x1){let s='',i=0;
 const items=[[118,x=>windowPane(x+19,18,80,46)],[44,x=>picture(x+6,30)],[60,x=>bookshelf(x+6,28,48,84)],[44,x=>picture(x+6,26)+sconce(x+22,64)]];
 for(;;){const [w,f]=items[i%items.length];if(x0+w>x1)break;s+=f(x0);x0+=w;i++}return s}
/* ---------- phòng chờ và góc giải trí bên trái (màn hình rộng) ---------- */
// Sofa nhìn thẳng: lưng và đệm vẽ trước người ngồi, tay vịn vẽ sau. y: đỉnh đầu người ngồi
function sofaBack(x,y,w,c){let s=RR(x,y+9,w,19,7,c,K(1))+RR(x+3,y+11,w-6,3,1.5,'rgba(255,255,255,.2)')+RR(x+2,y+24,w-4,8,3,tint(c,.15),K(.9))
  +RR(x+3,y+31,4,5,1,'#5e3820')+RR(x+w-7,y+31,4,5,1,'#5e3820');
 for(let k=1;k<w/32;k++)s+=R(x+k*32,y+12,1,12,tint(c,-.2));return s}
function sofaArms(x,y,w,c){return RR(x-6,y+17,12,17,5,c,K(1))+RR(x+w-6,y+17,12,17,5,c,K(1))+RR(x-4,y+18,8,3,1.5,'rgba(255,255,255,.22)')+RR(x+w-4,y+18,8,3,1.5,'rgba(255,255,255,.22)')}
// Tường phòng chờ: cột ngăn, TV báo số việc, biển tên
function loungeWall(run,need,done){const tx=LW>=290?L0+165:L0+88;
 let tv;
 if(TV_CH===1){tv=T(tx-38,34,5,'#ffe066','TIN MỚI','start');NEWS.slice(0,4).forEach((n,i)=>tv+=T(tx-38,42.5+i*7.6,4.6,i?'#ddd3c5':'#7de0a0',hh(n.t)+' '+cut(n.text,22),'start'))}
 else if(TV_CH===2){const d=new Date();tv=T(tx,52,15,'#7de0a0',hh(d))+T(tx,64,5.5,'#ddd3c5',['Chủ nhật','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7'][d.getDay()]+', '+d.getDate()+'/'+(d.getMonth()+1))}
 else tv=T(tx,39,7,'#7de0a0','ĐANG CHẠY '+run)+T(tx,52,7,need?'#ff9c9c':'#ddd3c5','CHỜ BẠN '+need)+T(tx,65,7,'#ffe066','XONG '+done);
 let s=clk('tv','',RR(tx-46,22,92,54,3,'#2d2d3a',K(1))+RR(tx-42,26,84,46,2,'url(#scr)')+R(tx-6,76,12,4,'#2d2d3a')+RR(tx-14,79,28,3,1.5,'#2d2d3a')+tv+T(tx+40,31,4,'#8a8aa0','CH'+(TV_CH+1),'end'),'Bấm để đổi kênh');
 s+=RR(tx-38,86,76,14,3,'#3b2a20',K(.6))+T(tx,96,7.5,'#f2c14e','PHÒNG CHỜ')+(SEASON==='tet'?blossomTree(L0+16,FLOOR_Y,'#ffd23f'):plantBig(L0+16,FLOOR_Y))+sconce(LR-40,30);
 if(LW>=290)s+=picture(L0+36,30)+sconce(L0+86,30)+plantBig(LR-22,FLOOR_Y);
 return s+R(LR-8,0,8,FLOOR_Y,'#8a5a3a')+R(LR-7,0,2,FLOOR_Y,'#a87250')}
// Vách ngăn phòng chờ với văn phòng, chừa lối đi ở các lối ngang
function partition(x,gaps,H){let s='',a=FLOOR_Y;
 gaps.slice().sort((p,q)=>p-q).forEach(g=>{if(g-22>a)s+=RR(x-7,a,6,g-22-a,2,'#a8794c',K(.8));a=Math.max(a,g+6)});
 return s+(H>a?RR(x-7,a,6,H-a,2,'#a8794c',K(.8)):'')}
function fish(x,y,c){return P('M'+(x-4)+' '+y+' l-4 -3 l0 6z',c,K(.5))+E(x,y,4.5,2.6,c,K(.5))+C(x+2,y-.6,.6,OL)}
// Bể cá; bấm để cho cá ăn
function aquarium(x,b){return clk('fish',x+','+b,RR(x,b-20,76,20,2,'#8a5634',K(1))+R(x+3,b-13,70,1,'#6e4228')
 +RR(x+2,b-62,72,42,3,'#bfe7f7',K(1))+R(x+4,b-58,68,36,'#6fc3e6')+R(x+4,b-28,68,6,'#e8d29a')
 +LN('M'+(x+12)+' '+(b-23)+' q-3 -6 0 -12 q3 -6 0 -12','#3f8f4a',1.6)+LN('M'+(x+62)+' '+(b-23)+' q3 -5 0 -10 q-3 -5 0 -9','#4fa35a',1.6)
 +RR(x+40,b-28,10,6,2,'#9aa3b5',K(.5))
 +'<g class="fish">'+fish(x+22,b-44,'#f28c28')+'</g><g class="fish f2">'+fish(x+20,b-34,'#f2c14e')+'</g>'
 +'<g class="bubl">'+C(x+58,b-30,1.2,'#ffffff')+C(x+60,b-36,1,'#ffffff')+C(x+57,b-42,.8,'#ffffff')+'</g>'+R(x,b-64,76,4,'#3b3b3b'),'Bấm để cho cá ăn')}
function arcade(x,b){return RR(x,b-62,32,62,3,'#6a3fa0',K(1))+RR(x+3,b-60,26,8,1.5,'#f2c14e')+T(x+16,b-54,5.5,'#6a3fa0','GAME')
 +RR(x+4,b-49,24,18,2,'#15142a',K(.6))+R(x+9,b-45,3,2,'#7de0a0')+R(x+15,b-45,3,2,'#7de0a0')+R(x+21,b-45,3,2,'#7de0a0')+R(x+12,b-42,8,2,'#7de0a0')
 +'<g class="blink">'+R(x+15,b-36,2,3,'#ffe066')+'</g>'+R(x+2,b-30,28,8,'#5a2f8a')+LN('M'+(x+10)+' '+(b-26)+' l0 -4','#2b2b2b',1)+C(x+10,b-30,1.8,'#e05555',K(.4))
 +C(x+20,b-26,1.4,'#3f7ee0')+C(x+25,b-26,1.4,'#f2c14e')+RR(x+8,b-17,16,9,1,'#2d1f45')+R(x+15,b-14,2,4,'#f2c14e')}
function foosball(x,b){GAME_POS.foos={x,b,w:72};let s=RR(x+4,b-14,4,14,1,'#5e3820')+RR(x+64,b-14,4,14,1,'#5e3820')+RR(x,b-32,72,20,3,'#8a5634',K(1))+RR(x+4,b-29,64,14,2,'#4fa35a')
  +LN('M'+(x+36)+' '+(b-29)+' l0 14','#e9f5e3',.8)+C(x+36,b-22,3,'none',' stroke="#e9f5e3" stroke-width=".8"')+'<g class="'+(PLAY&&PLAY.game==='foos'?'fball':'')+'">'+C(x+30,b-20,1.4,'#ffffff')+'</g>';
 [14,26,46,58].forEach((dx,i)=>s+=LN('M'+(x+dx)+' '+(b-35)+' l0 26','#c9cdd6',1)+RR(x+dx-2,b-25+(i%2)*3,4,5,1,i<2?'#e05555':'#3f7ee0',K(.4)));
 return clk('game','foos',s,'Bấm để rủ hai người ra chơi bi lắc')}
function vending(x,b){let s=RR(x,b-52,40,52,3,'#c94040',K(1))+RR(x+5,b-47,22,34,1.5,'#1f2a45');
 for(let r=0;r<3;r++)for(let c=0;c<3;c++)s+=RR(x+8+c*6.5,b-44+r*11,4.5,8,1.5,['#f2c14e','#4fa35a','#3f7ee0'][(r+c)%3]);
 return clk('vend',x+','+b,s+RR(x+30,b-44,6,14,1,'#e9e3d8',K(.4))+RR(x+7,b-10,18,5,1,'#2b1d16'),'Bấm để mua nước')}
function dogBed(x,b){return E(x,b+3,17,6,'#8a5a3a',K(.9))+E(x,b+2,13,3.8,'#ecd8b6')+RR(x+19,b+2,8,2,1,'#fbfbf7',K(.4))+C(x+19,b+2,1.5,'#fbfbf7',K(.4))+C(x+27,b+2,1.5,'#fbfbf7',K(.4))
 +bowl(x-26,b+2)}
// Bát ăn của chó; bấm để đổ thức ăn
function bowl(x,y){BOWL={x,y};return clk('bowl','',R(x-9,y-7,18,11,'transparent')+E(x,y,6,2.4,'#3f7ee0',K(.6))
 +(BOWL_FULL?E(x,y-1.4,4.6,1.9,'#c98d52')+C(x-2,y-2,1,'#a8703f')+C(x+2,y-1.6,1,'#a8703f'):E(x,y-.8,4,1,'#2d4f8a')),'Bấm để cho chó ăn')}
// Góc giải trí dưới phòng chờ, từ lối d0 tới lối dưới cùng laneB
// Phòng chờ rộng 300: bể cá, máy game, máy bán nước, bi lắc trên một hàng; hẹp 192: hai hàng
function playCorner(d0,laneB){let s,y0;
 if(LW>=290){s=aquarium(L0+10,d0+70)+arcade(L0+96,d0+70)+vending(L0+138,d0+70)+foosball(L0+190,d0+70);y0=d0+136}
 else{s=aquarium(L0+10,d0+66)+arcade(L0+100,d0+66)+foosball(L0+10,d0+132)+vending(L0+96,d0+132);y0=d0+200}
 s+=dogBed(BED_X,laneB-4)+plantBig(LR-44,laneB-8);
 // còn chỗ thì lần lượt: góc cà phê, bóng bàn, góc đọc sách; hết thì xen kẽ cây và kệ sách
 const mods=[cafeRow,pingRow,nookRow];
 for(let y=y0,i=0;y<=laneB-20;y+=70,i++)s+=i<mods.length?mods[i](y):i%2?bookshelf(L0+10,y-56,48,56):plantBig(L0+32,y);
 return s}
// Góc cà phê: các bàn tròn, mỗi bàn hai ghế đôn, trên bàn có cốc cà phê, bánh
function cafeTable(cx,b,k){let s='';
 [-18,18].forEach(dx=>{s+=R(cx+dx-1,b-14,2,13,'#5e3820')+RR(cx+dx-4,b-2,8,2,1,'#5e3820')+RR(cx+dx-6,b-17,12,4,2,'#c8775a',K(.6))});
 s+=R(cx-1.5,b-24,3,22,'#5e3820')+E(cx,b-1.5,7,2,'#5e3820')+E(cx,b-25,15,4.5,'#efd2a0',K(.8))+E(cx,b-26,12,2.4,'#f7e3bd');
 return s+(k%2?cup(cx-8,b-33,true)+E(cx+5,b-28,4.5,1.4,'#ffffff',K(.4))+P('M'+(cx+2)+' '+(b-29)+' l6 0 l-3 -4z','#f2c14e',K(.4))
  :cup(cx-6,b-33,true)+cup(cx+2,b-33,false))}
function cafeRow(b){const x0=L0+16,x1=LR-36,n=Math.max(1,Math.floor((x1-x0)/80)),gap=(x1-x0)/n;let s='';
 for(let i=0;i<n;i++)s+=cafeTable(Math.round(x0+gap*(i+.5)),b,i);return s}
// Bàn bóng bàn (quả bóng nảy qua lại), vợt hai đầu, ghế lười bên cạnh
function pingRow(b){const x=L0+16;GAME_POS.ping={x,b,w:120};
 let s=RR(x+8,b-16,4,16,1,'#3b3b3b')+RR(x+108,b-16,4,16,1,'#3b3b3b')+RR(x,b-27,120,12,2,'#2f6fb3',K(1))+R(x+3,b-25.5,114,1,'#e9f0ff')+R(x+59.5,b-25.5,1,9,'#e9f0ff')
  +RR(x+57.5,b-35,5,10,1,'rgba(255,255,255,.55)',K(.4))+E(x+12,b-31,4,5,'#d64545',K(.5))+R(x+11,b-27,2,4,'#8a5634')+E(x+108,b-31,4,5,'#3f7ee0',K(.5))+R(x+107,b-27,2,4,'#8a5634')
  +'<g class="ppball">'+C(x+36,b-31,1.7,'#ffffff',K(.4))+'</g>';s=clk('game','ping',s,'Bấm để rủ hai người ra chơi bóng bàn');
 if(LR-36-(x+120)>=40)s+=E(x+150,b-8,14,9,'#3f8f4a',K(1))+E(x+146,b-11,5,3,'rgba(255,255,255,.25)');
 if(LR-36-(x+120)>=80)s+=E(x+186,b-8,14,9,'#e07a1f',K(1))+E(x+182,b-11,5,3,'rgba(255,255,255,.25)');
 return s}
// Góc đọc sách: kệ sách, ghế bành, đèn cây, chậu cây
function nookRow(b){const x=L0+16;
 let s=bookshelf(x,b-56,48,56)+sofaBack(x+62,b-36,32,'#9a5fd6')+sofaArms(x+62,b-36,32,'#9a5fd6')+RR(x+68,b-28,14,10,1,'#c94040',K(.5)+ROT(-12,x+75,b-23))
  +LN('M'+(x+112)+' '+b+' l0 -42','#3b3b3b',1.6)+E(x+112,b,6,1.6,'#3b3b3b')+P('M'+(x+104)+' '+(b-40)+' l16 0 l-4 -10 l-8 0z','#ffe9b0',K(.8));
 if(LR-36-(x+120)>=40)s+=plantBig(x+150,b);
 return s}
function bunting(x0,x1,y,sag){const c=['#e05555','#f2c14e','#4fa35a','#3f7ee0','#9a5fd6'];
 let s=LN('M'+x0+' '+y+' Q'+(x0+x1)/2+' '+(y+sag*2)+' '+x1+' '+y,'#7a3d20',.8);const n=Math.floor((x1-x0)/13);
 for(let i=1;i<n;i++){const t=i/n,x=x0+(x1-x0)*t,yy=y+4*sag*t*(1-t);s+=P('M'+(x-4)+' '+yy+' l8 0 l-4 8z',c[i%c.length],K(.5))}return s}
function plantSmall(x,b){return E(x-2.6,b-10,2,4.2,'#4f9a48',K(.5)+ROT(-28,x-2.6,b-10))+E(x+2.6,b-10,2,4.2,'#5fae55',K(.5)+ROT(28,x+2.6,b-10))+E(x,b-12,2,4.6,'#478f41',K(.5))
 +RR(x-4,b-7,8,7,1.5,'#d9774a',K(.7))+R(x-3.5,b-6.3,7,1.2,'#ee9a66')}
// Chậu cây to; bấm thì lắc lư, có khi nở hoa (key: tên riêng của chậu, mặc định theo toạ độ)
function plantBig(x,b,key){let s='';const k=key||x+','+b;
 [[-8,-30,-32],[8,-30,32],[-5,-40,-12],[5,-40,12],[0,-46,0],[-11,-21,-55],[11,-21,55]].forEach(([dx,dy,a],i)=>s+=E(x+dx,b+dy,4.2,10.5,i%2?'#5fae55':'#478f41',K(.6)+ROT(a,x+dx,b+dy)));
 s+=P('M'+(x-9)+' '+(b-16)+' l18 0 l-3 16 l-12 0z','#c96a3a',K(.9))+RR(x-10.5,b-19,21,4.5,1.5,'#b2582c',K(.8));
 if(BLOOM.has(k))[[0,-3],[3,-1],[2,2.4],[-2,2.4],[-3,-1]].forEach(([dx,dy])=>s+=C(x+dx,b-50+dy,2.3,'#f48fb1',K(.3)));if(BLOOM.has(k))s+=C(x,b-50,1.6,'#ffd23f');
 return clk('plant',k,s,'Bấm vào cây')}
function bookshelf(x,y,w,h){const cols=['#d64545','#3f7ee0','#4fa35a','#f2c14e','#9a5fd6','#e07a1f','#2fa3a3'];
 let s=RR(x,y,w,h,2,'#8a5634',K(1))+R(x+3,y+3,w-6,h-6,'#5a3420');const n=3,sh=(h-6)/n;
 for(let r=0;r<n;r++){const base=y+3+(r+1)*sh-3;let bx=x+5,i=0;
  while(bx<x+w-10){const bw=3+((r*5+i*3)%3),bh=sh-6-((i*7+r*3)%4),c=cols[(i+r*2)%cols.length];
   if((i+r)%5===4){s+=P('M'+bx+' '+base+' l'+bw+' 0 l4 '+(1-bh)+' l'+(-bw)+' 0z',c,K(.4));bx+=bw+5}
   else{s+=RR(bx,base-bh,bw,bh,.6,c,K(.4))+R(bx+.6,base-bh+2,bw-1.2,1,'rgba(255,255,255,.4)');bx+=bw+.8}i++}
  s+=R(x+3,base,w-6,3,'#a06a42')}
 return s+plantSmall(x+w-11,y)+RR(x+6,y-6,12,6,1,'#3f7ee0',K(.5))+RR(x+7,y-10,10,4,1,'#e05555',K(.5))}
function cooler(x){return RR(x+4,38,18,24,7,'#8fd3f4',K(1))+RR(x+7,41,4,16,2,'rgba(255,255,255,.55)')+R(x+9,61,8,3,'#6fb6dc')
 +RR(x,62,26,50,3,'#e4e9f0',K(1))+R(x+2,64,22,3,'rgba(255,255,255,.7)')+RR(x+4,70,18,12,2,'#c9d1dd',K(.6))+C(x+9,76,1.7,'#e05555')+C(x+17,76,1.7,'#3f7ee0')+RR(x+5,86,16,3,1,'#9aa3b5')
 +P('M'+(x+28)+' '+80+' l6 0 l-1 8 l-4 0z','#ffffff',K(.5))+P('M'+(x+28)+' '+86+' l6 0 l-1 8 l-4 0z','#ffffff',K(.5))}
function pantry(x){return RR(x,84,38,28,2,'#c88f5a',K(1))+R(x+19,86,1,24,'#8a5a30')+C(x+16,97,1,'#5e3820')+C(x+22,97,1,'#5e3820')+RR(x-2,80,42,5,1.5,'#8a5a3a',K(.8))
 +clk('coffee',String(x),RR(x+3,54,20,26,3,'#3a3d4a',K(1))+RR(x+6,57,14,6,1.5,'#7de0a0')+R(x+11,66,4,3,'#222')+RR(x+9,71,8,8,1.2,'#ffffff',K(.6)),'Bấm để pha cà phê')
 +RR(x+26,72,6,8,1.5,'#e05555',K(.6))+RR(x+32,74,5,6,1.5,'#3f7ee0',K(.6))}
// Cửa sổ; bấm vào để đổi thời tiết (mưa, tuyết, quang)
function windowPane(x,y,w,h){let s=RR(x,y,w,h,2,'#f4efe6',K(1))+R(x+3,y+3,w-6,h-6,'url(#sky)');const wth=effWeather();
 if(NIGHT){s+=C(x+w-18,y+13,5,'#f4e9b8')+C(x+w-16,y+12,4.4,'#1b2a52');[[8,9],[22,18],[35,8],[48,22],[15,30],[58,12]].forEach(([a,b])=>s+=C(x+a,y+b,.8,'#fff'))}
 else if(DUSK)s+=C(x+w-22,y+h-12,6,'#ff7a35')+E(x+20,y+14,8,3,'#ffc0a0')+E(x+48,y+20,7,2.6,'#ffb48f');
 else s+=C(x+w-18,y+12,5,'#ffe27a')+E(x+20,y+14,8,3.5,'#fff')+E(x+26,y+12,6,4,'#fff')+E(x+50,y+24,7,3,'#fff');
 s+=P('M'+(x+3)+' '+(y+h-3)+' q'+(w*.25)+' -14 '+(w*.5)+' -6 q'+(w*.25)+' -10 '+(w*.5-6)+' -2 l0 8z',NIGHT?'#1f3a3a':wth==='snow'?'#e8eef5':'#7cc47a');
 if(wth==='rain'){s+=R(x+3,y+3,w-6,h-6,'rgba(70,80,100,.35)');for(let i=0;i<10;i++)s+='<g class="rain"'+sync(.9,i*.13)+'>'+LN('M'+(x+8+i*7)+' '+(y+5)+' l-2 6','#d6e6ff',.8)+'</g>'}
 if(wth==='snow')for(let i=0;i<12;i++)s+='<g class="snow"'+sync(4,i*.41)+'>'+C(x+6+i*6,y+5+(i%3)*3,1.1,'#ffffff')+'</g>';
 s+=R(x+w/2-1.5,y+2,3,h-4,'#f4efe6')+R(x+2,y+h/2-1.5,w-4,3,'#f4efe6');
 const cur=(cx,f)=>P('M'+cx+' '+(y-4)+' l'+(f*14)+' 0 q'+(f*-4)+' '+(h*.5)+' '+(f*-2)+' '+(h+4)+' l'+(f*-12)+' 0z','#e07a6a',K(.8))
  +LN('M'+(cx+f*5)+' '+y+' l'+(-f)+' '+h,'#c25a4a',.8)+LN('M'+(cx+f*9)+' '+y+' l'+(-f*2)+' '+(h-2),'#c25a4a',.8);
 return clk('window','',s+LN('M'+(x-8)+' '+(y-4)+' l'+(w+16)+' 0','#7a4a2c',2.2)+cur(x-6,1)+cur(x+w+6,-1)+RR(x-4,y+h,w+8,4,1.5,'#d9cbb2',K(.8)),'Bấm để đổi thời tiết')}
// Đồng hồ treo tường: kim chạy khi watch.sh đang chạy, đứng yên khi nó tắt
function clock(cx,cy,run){let s=C(cx,cy,12,'#7a4a2c',K(1))+C(cx,cy,10,'#ffffff');
 for(let i=0;i<12;i++){const a=i*Math.PI/6;s+=C(cx+Math.sin(a)*8,cy-Math.cos(a)*8,i%3?.6:1,'#5b4a40')}
 const o=' style="transform-origin:'+cx+'px '+cy+'px"';
 return s+'<g class="'+(run?'hhand':'')+'"'+o+'>'+LN('M'+cx+' '+cy+' l5 0','#3b2a20',1.6)+'</g><g class="'+(run?'mhand':'')+'"'+o+'>'+LN('M'+cx+' '+cy+' l0 -8','#c23b3b',1.1)+'</g>'+C(cx,cy,1.3,OL)}
// Cửa: mở khi có việc chờ bạn
function door(x,open){const y=24,w=50,h=88;let s=RR(x-4,y-4,w+8,h+4,2,'#7a4a2c',K(1));
 if(open)s+=R(x,y,w,h,'#2c201a')+P('M'+x+' '+(y+h)+' l0 '+(-h)+' l'+(w*.35)+' -6 l0 '+(h+10)+'z','#c88050',K(.8))+C(x+w*.3,y+h*.55,1.5,'#f0d07a');
 else s+=RR(x,y,w,h,1,'#c88050')+RR(x+6,y+8,w-12,30,2,'#d99a68',K(.6))+RR(x+6,y+46,w-12,34,2,'#d99a68',K(.6))+C(x+w-8,y+h*.55,2,'#f0d07a',K(.5));
 return s}
function whiteboard(){return RR(362,12,148,96,3,'#c9ced8',K(1))+RR(366,16,140,88,1.5,'#fbfbf8')+RR(380,107,112,4,1.5,'#9aa3b5',K(.6))+RR(390,104.5,10,3,1,'#e05555')+RR(402,104.5,10,3,1,'#3f7ee0')+RR(472,104,12,4,1,'#3b3b3b')}
function calendar(x,y){let s=RR(x,y,30,32,2,'#fbfbf7',K(.8))+RR(x,y,30,9,2,'#d64545')+R(x,y+5,30,4,'#d64545')+C(x+7,y,1.5,'#3b2a20')+C(x+23,y,1.5,'#3b2a20');
 for(let r=0;r<4;r++)for(let c=0;c<5;c++)s+=RR(x+3+c*5.2,y+12+r*5,3.6,3,.6,r===2&&c===3?'#d64545':'#d6d0c4');return s}
function poster(x,y){let s=RR(x,y,34,44,1.5,'#2f3d6b',K(1));const wrap=v=>clk('rocket','',v,'Bấm thử xem');
 [[5,6],[28,10],[8,30],[27,33],[18,5]].forEach(([a,b])=>s+=C(x+a,y+b,.7,'#fff'));
 s+=P('M'+(x+17)+' '+(y+7)+' q6 6 4 18 l-8 0 q-2 -12 4 -18z','#f4f1ea',K(.6))+C(x+17,y+17,2,'#8fd3f4',K(.4))
  +P('M'+(x+13)+' '+(y+21)+' l-4 6 l4 -1z','#e05555',K(.4))+P('M'+(x+21)+' '+(y+21)+' l4 6 l-4 -1z','#e05555',K(.4))+P('M'+(x+15)+' '+(y+26)+' l2 6 l2 -6z','#f2a03b')
  +T(x+17,y+40,6,'#ffe066','SHIP IT');s=wrap(s);return s}
// Đèn tường; bấm để bật, tắt (ban đêm đèn bật thì toả sáng)
function sconce(x,y){const k=x+','+y,on=!LAMP_OFF.has(k);if(on&&NIGHT)GLOWS.push([x,y+4]);
 return clk('lamp',k,RR(x-1.5,y,3,8,1,'#7a4a2c')+P('M'+(x-6)+' '+(y+1)+' l12 0 l-3 -9 l-6 0z',on?'#ffe9b0':'#9a9488',K(.8)),on?'Bấm để tắt đèn':'Bấm để bật đèn')}
// Lối đi thảm đỏ từ bàn của bạn chạy thẳng xuống
function aisle(x,y,w,h){let s=R(x,y,w,h,'#a3373a')+R(x+3,y,2,h,'#e0b65a')+R(x+w-5,y,2,h,'#e0b65a');for(let yy=y+10;yy<y+h-8;yy+=18)s+=P('M'+(x+w/2)+' '+yy+' l4 4 l-4 4 l-4 -4z','#c9585a');return s}
// Thảm dưới mỗi dãy bàn, viền màu của tính năng
function rugBlock(x,y,w,h,c){return RR(x,y,w,h,8,c,' fill-opacity=".13" stroke="'+c+'" stroke-width="2"')+RR(x+5,y+5,w-10,h-10,5,'none',' stroke="'+c+'" stroke-opacity=".45" stroke-width="1" stroke-dasharray="5 4"')}
// Đồ đặt giữa hai bàn: cây, tủ hồ sơ, thùng rác (b: chân đồ vật)
function gapDeco(kind,x,b){
 if(kind===0)return '<g transform="translate('+x+','+b+') scale(.72)">'+plantBig(0,0,'g'+x+','+b)+'</g>';
 if(kind===1)return RR(x-7,b-28,14,28,1.5,'#9aa3b5',K(.9))+R(x-6,b-19,12,1,'#7d879b')+R(x-6,b-10,12,1,'#7d879b')+RR(x-2.5,b-25,5,1.8,.9,'#e4e9f0')+RR(x-2.5,b-16,5,1.8,.9,'#e4e9f0')+RR(x-2.5,b-7,5,1.8,.9,'#e4e9f0')+plantSmall(x,b-28);
 if(kind===2)return P('M'+(x-5)+' '+(b-11)+' l10 0 l-1.5 11 l-7 0z','#6c7488',K(.8))+C(x-1,b-12,2,'#fbfbf7',K(.4))+C(x+2,b-11.5,1.6,'#fbfbf7',K(.4));
 return ''}
// Góc nghỉ dưới cùng: thảm, đèn cây, sofa, ổ chó, ghế lười, kệ sách, máy in, máy bán nước. b: chân đồ vật
function lounge(b,bed){let s=E(112,b-2,72,9,'#7b9ac9',' fill-opacity=".55" stroke="#5a78a8" stroke-width="1.5"')+E(112,b-2,60,6,'none',' stroke="#e7eefc" stroke-opacity=".6" stroke-dasharray="4 3"');
 s+=LN('M22 '+b+' l0 -42','#3b3b3b',1.6)+E(22,b,6,1.6,'#3b3b3b')+P('M14 '+(b-40)+' l16 0 l-4 -10 l-8 0z','#ffe9b0',K(.8));
 const x=50;
 s+=RR(x,b-36,96,24,7,'#5b7fbf',K(1))+R(x+48,b-34,1,20,'#4f6fa8')+RR(x+4,b-17,88,12,3,'#6f93d3',K(1))+R(x+48,b-17,1,12,'#4f6fa8')
  +RR(x-5,b-25,13,22,5,'#5b7fbf',K(1))+RR(x+88,b-25,13,22,5,'#5b7fbf',K(1))+RR(x+12,b-31,18,13,4,'#f2c14e',K(.8)+ROT(-8,x+21,b-24))+RR(x+66,b-31,18,13,4,'#e07a6a',K(.8)+ROT(8,x+75,b-24))
  +RR(x+2,b-4,4,4,1,'#5e3820')+RR(x+90,b-4,4,4,1,'#5e3820');
 s+=RR(156,b-14,14,14,1.5,'#b9824e',K(.8))+E(163,b-15,7,1.5,'#d9a46c',K(.6))+RR(160,b-21,6,6,1.5,'#ffffff',K(.5));
 if(bed)s+=dogBed(BED_X,b);
 s+=plantBig(246,b);
 s+=E(290,b-8,14,9,'#e07a1f',K(1))+E(285,b-11,5,3,'rgba(255,255,255,.25)');
 s+=RR(322,b-30,70,30,2,'#8a5634',K(1))+R(325,b-27,64,24,'#5a3420')+R(325,b-16,64,2,'#a06a42');
 for(let i=0;i<12;i++){const c=['#d64545','#3f7ee0','#4fa35a','#f2c14e','#9a5fd6'][i%5];s+=RR(327+i*5,(i<6?b-25:b-13)+(i%3),4,(i<6?9:10)-(i%3),.6,c,K(.3))}
 s+=plantSmall(334,b-30)+RR(372,b-36,12,6,1,'#e05555',K(.5));
 s+=RR(444,b-22,44,22,2,'#9aa3b5',K(1))+R(447,b-14,38,1,'#7d879b')+RR(448,b-36,36,14,2,'#e4e9f0',K(.8))+RR(452,b-40,28,5,1,'#ffffff',K(.5))+C(478,b-30,1.3,'#55d27a')+R(452,b-27,20,2,'#3a3d4a');
 s+=P('M500 '+(b-12)+' l12 0 l-2 12 l-8 0z','#6c7488',K(.8))+C(504,b-13,2.2,'#fbfbf7',K(.4));
 s+=vending(538,b);
 s+=plantBig(610,b);
 return s}
