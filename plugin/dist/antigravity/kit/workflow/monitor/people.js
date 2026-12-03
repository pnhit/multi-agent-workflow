// monitor: Nhân vật, bàn ghế, đồ trên bàn, bong bóng chữ, biển tên
// Trang nạp các file theo thứ tự trong index.html, dùng chung biến toàn cục; main.js nạp cuối và khởi động.
/* ---------- nhân vật ---------- */
const SKIN=['#f5cfa6','#e8b585','#c98d5e','#9c6b45'];
const STYLE=['short','long','bun','spiky','curly','short'];
const PANTS=['#3a3f5c','#4a3b2a','#2f4a5a','#3b3b3b'];
// Ngoại hình cố định theo ID: tóc, da, kiểu tóc, quần
function look(id){const h=hashN(id);return{hair:HAIR[h%HAIR.length],skin:SKIN[(h>>>3)%SKIN.length],style:STYLE[(h>>>5)%STYLE.length],pants:PANTS[(h>>>8)%PANTS.length]}}
// Trang phục theo vai: Master sơ mi, cà vạt và tai nghe, Coder áo hoodie, Tester áo blouse trắng
function outfit(role,color){
 if(role==='tester')return{shirt:'#f6f3ec',shade:'#cfc8bb',inner:color,dark:'#ddd6c8'};
 return{shirt:color,shade:'rgba(0,0,0,.22)',inner:'#ffffff',dark:tint(color,-.28)};
}
// Tóc nhô ra ngoài đầu (búi, dựng, xoăn): vẽ trước đầu
function hairExtra(cx,y,L){
 if(L.style==='bun')return C(cx,y-1,3.6,L.hair,K(.9))+C(cx-1,y-2,1,'rgba(255,255,255,.3)');
 if(L.style==='spiky')return P('M'+(cx-7.2)+' '+(y+5)+' l.6 -7 l3 3.5 l1.5 -6 l3 4.5 l2.5 -5 l2 5.5 l2 -3 l0 7.5z',L.hair,K(.9));
 if(L.style==='curly')return [[-6.6,1],[-4,-2.6],[0,-3.8],[4,-2.6],[6.6,1]].map(([dx,dy])=>C(cx+dx,y+dy,3,L.hair,K(.8))).join('');
 return '';
}
function headset(cx,y,front){return LN('M'+(cx-7.6)+' '+(y+7)+' Q'+cx+' '+(y-7)+' '+(cx+7.6)+' '+(y+7),'#2d2d3a',1.8)
 +RR(cx-10,y+4.5,4,7,1.8,'#2d2d3a')+RR(cx+6,y+4.5,4,7,1.8,'#2d2d3a')+(front?LN('M'+(cx+8)+' '+(y+11)+' q-1 4 -6 3.6','#2d2d3a',1)+C(cx+2,y+14.6,1,'#d64545'):'')}
// Người ngồi quay lưng lại, nhìn vào màn hình. y: đỉnh đầu.
// pose: type (gõ phím), wait (gõ ngón tay chờ), idle (gật gù), hand (giơ tay hỏi)
function sitBack(cx,y,L,role,color,pose){
 const o=outfit(role,color);let s='';
 const arm=(x,cls,up)=>'<g class="'+cls+'">'+(up
  ?RR(x,y-12,5,20,2.5,o.shirt,K(.9))+C(x+2.5,y-12.5,2.7,L.skin,K(.8))
  :RR(x,y+2,5,15,2.5,o.shirt,K(.9))+C(x+2.5,y+2.5,2.3,L.skin,K(.8)))+'</g>';
 // tay vươn tới bàn phím vẽ trước thân, thân che phần trong
 s+=arm(cx-13,'armL',false);
 if(pose!=='hand')s+=arm(cx+8,'armR',false);
 if(L.style==='long')s+=RR(cx-8,y+4,16,16,6,L.hair,K(.9));
 s+=RR(cx-10.5,y+12,21,20,7,o.shirt,K(1))+RR(cx-10.5,y+12,21,20,7,'url(#shd)');
 if(role==='coder')s+=E(cx,y+14.5,8.6,3.8,o.dark,K(.8))+E(cx,y+14,5.5,1.8,tint(o.dark,-.3));
 if(role==='tester')s+=LN('M'+cx+' '+(y+16)+' l0 15',o.shade,1)+LN('M'+(cx-9)+' '+(y+25)+' l18 0',o.shade,1);
 if(role==='master')s+=P('M'+(cx-4)+' '+(y+12.5)+' l4 3 l4 -3z','#ffffff',K(.5));
 if(L.style==='long')s+=RR(cx-7,y+10,14,9,4,L.hair);
 s+=hairExtra(cx,y,L)+E(cx-7.2,y+8,1.8,2.4,L.skin,K(.7))+E(cx+7.2,y+8,1.8,2.4,L.skin,K(.7));
 s+=C(cx,y+7,7.3,L.hair,K(1))+E(cx-2.6,y+3.4,3,1.6,'rgba(255,255,255,.22)');
 if(role==='master')s+=headset(cx,y+.5,false);
 if(HATS)s+=santa(cx,y);
 if(pose==='hand')s+=arm(cx+8,'armR',true);
 return '<g class="sit '+pose+'">'+s+'</g>';
}
// Phần tóc phía trước (nhìn thẳng): chỏm tóc và mái
function hairCap(cx,y){return 'M'+(cx-7.7)+' '+(y+7.5)+' C'+(cx-8.6)+' '+(y-4.6)+' '+(cx+8.6)+' '+(y-4.6)+' '+(cx+7.7)+' '+(y+7.5)
 +' Q'+(cx+5)+' '+(y+2.4)+' '+(cx+1)+' '+(y+3.3)+' Q'+(cx-4)+' '+(y+2.6)+' '+(cx-7.7)+' '+(y+7.5)+'Z'}
// Người đứng nhìn thẳng. hold: cup (cốc nước), paper (giơ tờ giấy), lens (kính lúp) hoặc rỗng
// seated: ngồi trên sofa ở phòng chờ (đầu gối nhô ra, chân ngắn lại); hold thêm book (sách trên đùi),
// phone (giơ điện thoại), nap (ngủ gật, nhắm mắt)
function standFront(cx,y,L,role,color,hold,seated){
 const o=outfit(role,color);let s='';
 if(L.style==='long')s+=RR(cx-8.6,y+1,17.2,17,6,L.hair,K(.9));
 const leg=seated
  ?(x,cls)=>'<g class="'+cls+'">'+RR(x,y+26,5.5,9,2,L.pants,K(.9))+E(x+2.75,y+26.5,3.3,2.6,L.pants,K(.8))+E(x+2.75,y+35.4,3.5,1.8,'#2b2118')+'</g>'
  :(x,cls)=>'<g class="'+cls+'">'+RR(x,y+24,5.5,12,2,L.pants,K(.9))+E(x+2.75,y+36.4,3.7,1.9,'#2b2118')+'</g>';
 s+=leg(cx-6,'legL')+leg(cx+.5,'legR');
 s+=RR(cx-12.5,y+14,5,12,2.5,o.shirt,K(.9))+C(cx-10,y+26,2.2,L.skin,K(.7));
 s+=RR(cx-9.5,y+12,19,15,6,o.shirt,K(1))+RR(cx-9.5,y+12,19,15,6,'url(#shd)');
 if(role==='tester')s+=P('M'+(cx-3.6)+' '+(y+12.5)+' l3.6 6 l3.6 -6z',o.inner,K(.6))+LN('M'+cx+' '+(y+18.5)+' l0 8',o.shade,.9)
  +RR(cx-7,y+19,4,4,.8,'none',' stroke="'+o.shade+'" stroke-width=".8"')+LN('M'+(cx-6)+' '+(y+19.5)+' l0 -2.5','#3f7ee0',.9);
 else if(role==='master'||role==='boss')s+=P('M'+(cx-3.8)+' '+(y+12.5)+' l3.8 4 l3.8 -4z','#ffffff',K(.6))+P('M'+cx+' '+(y+15.6)+' l-1.7 2 l1.7 7.4 l1.7 -7.4z','#d64545',K(.5));
 else s+=E(cx,y+13.6,6.2,2.3,o.dark,K(.6))+LN('M'+(cx-2.4)+' '+(y+15.2)+' l0 4','#f4efe6',.9)+LN('M'+(cx+2.4)+' '+(y+15.2)+' l0 4','#f4efe6',.9)+RR(cx-5,y+20,10,5,2,'rgba(0,0,0,.14)');
 s+=RR(cx-2.5,y+10,5,4,1.5,L.skin)+hairExtra(cx,y,L)+C(cx,y+6.5,7.4,L.skin,K(1))+P(hairCap(cx,y),L.hair,K(.9))+E(cx-3,y+1.5,2.6,1.2,'rgba(255,255,255,.25)');
 const dy=hold==='book'||hold==='phone'?.7:0; // nhìn xuống sách, điện thoại
 s+=(hold==='nap'?LN('M'+(cx-4)+' '+(y+7.6)+' q1.2 1 2.4 0 M'+(cx+1.6)+' '+(y+7.6)+' q1.2 1 2.4 0','#2b2b2b',.8)
  :'<g class="eyes">'+E(cx-2.8,y+7.6+dy,1.05,1.4,'#2b2b2b')+E(cx+2.8,y+7.6+dy,1.05,1.4,'#2b2b2b')+C(cx-2.5,y+7.1+dy,.4,'#fff')+C(cx+3.1,y+7.1+dy,.4,'#fff')+'</g>')
  +E(cx-4.7,y+9.9,1.5,.8,'#f19a9a',' opacity=".75"')+E(cx+4.7,y+9.9,1.5,.8,'#f19a9a',' opacity=".75"')+LN('M'+(cx-1.4)+' '+(y+10.4)+' q1.4 1.3 2.8 0','#7a3b2a',.8);
 if(role==='master')s+=headset(cx,y,true);
 if(HATS)s+=santa(cx,y);
 if(hold==='paper')s+='<g class="wave">'+RR(cx+7.5,y+3,5,13,2.5,o.shirt,K(.9))+RR(cx+6,y-10,14,12,1.2,'#ffffff',K(.8))
  +LN('M'+(cx+8.5)+' '+(y-7)+' l8 0 M'+(cx+8.5)+' '+(y-4.5)+' l8 0 M'+(cx+8.5)+' '+(y-2)+' l5 0','#9aa3b5',.8)+LN('M'+(cx+8.5)+' '+(y+.5)+' l6 0','#d64545',.8)+C(cx+10,y+3,2.3,L.skin,K(.7))+'</g>';
 else if(hold==='phone')s+=RR(cx+6.5,y+13,5,9,2.5,o.shirt,K(.9))+RR(cx+3.5,y+12,5,8,1.2,'#2d2d3a',K(.6))+R(cx+4.3,y+13,3.4,5.6,'#8fd3f4')+C(cx+7.5,y+19.5,2.2,L.skin,K(.7));
 else if(hold==='book')s+=RR(cx+7.5,y+14,5,12,2.5,o.shirt,K(.9))+'<g'+ROT(-8,cx+4,y+25)+'>'+RR(cx-3,y+21,14,9,1.2,'#c94040',K(.7))+R(cx-2,y+21.8,5.8,7,'#fbfbf4')+R(cx+4.2,y+21.8,5.8,7,'#fbfbf4')
  +LN('M'+(cx-.8)+' '+(y+24)+' l4 0 M'+(cx-.8)+' '+(y+26)+' l3.5 0 M'+(cx+5.4)+' '+(y+24)+' l4 0','#b9b0a3',.6)+'</g>'+C(cx+10,y+26,2.2,L.skin,K(.7));
 else s+='<g class="'+(hold==='cup'?'sip':'')+'">'+RR(cx+7.5,y+14,5,12,2.5,o.shirt,K(.9))
  +(hold==='cup'?RR(cx+9,y+20,6.5,7.5,1.3,'#ffffff',K(.7))+R(cx+9.8,y+20.8,4.9,2,'#bfe3f5'):'')
  +(hold==='lens'?LN('M'+(cx+10)+' '+(y+26)+' l4 -5','#7a4a22',1.8)+C(cx+15.5,y+18,4,'#bfe3f5',K(.8))+C(cx+14.4,y+16.9,1,'#fff'):'')
  +C(cx+10,y+26,2.2,L.skin,K(.7))+'</g>';
 return s;
}
/* ---------- bàn ghế, đồ trên bàn ---------- */
function desk(x,y,w,front){let s='';
 if(front)s+=RR(x+3,y+8,w-6,24,2,'#b9824e',K(1))+R(x+7,y+12,w-14,1,'#a06a3c');
 else s+=RR(x+4,y+8,3.4,22,1,'#9a6a3e',K(.6))+RR(x+w-7.4,y+8,3.4,22,1,'#9a6a3e',K(.6));
 return s+RR(x,y,w,10,2.5,'#efd2a0',K(1))+R(x+2,y+1.6,w-4,1.5,'rgba(255,255,255,.55)')+R(x+1.5,y+7,w-3,2,'rgba(160,100,50,.25)')}
// Màn hình trước mặt; đang làm thì có dòng code chạy. notes: giấy nhớ dán ở góc
function screen(x,y,on,run,c,notes){
 let s=R(x+14,y+21,4,5,'#4a4e5c')+RR(x+8,y+25,16,3,1.5,'#4a4e5c',K(.6))+RR(x,y,32,23,3,'#3a3d4a',K(1))+RR(x+2.5,y+2.5,27,17,1.5,on?'url(#scr)':'#15171d');
 if(on&&!run)s+=RR(x+5,y+6,9,2,1,c,' opacity=".55"')+RR(x+5,y+10,14,2,1,'#55d27a',' opacity=".4"');
 if(run)s+='<g class="code">'+RR(x+5,y+5,10,2,1,c)+RR(x+5,y+9,17,2,1,'#55d27a')+RR(x+5,y+13,7,2,1,'#e05a5a')+RR(x+14,y+13,10,2,1,c)+'</g>';
 s+=P('M'+(x+20)+' '+(y+2.5)+' l7 0 l-10 17 l-7 0z','rgba(255,255,255,.07)');
 if(notes)s+=RR(x+25,y-2,6,6,.8,'#ffe066',K(.4)+ROT(8,x+28,y+1))+RR(x+26.5,y+4.5,5,5,.8,'#9fe0ff',K(.4)+ROT(-6,x+29,y+7));
 return s}
function keyboard(cx,y){let s=RR(cx-11,y,22,5.5,1.5,'#d5d9e1',K(.7));for(let i=0;i<6;i++)s+=R(cx-9+i*3.2,y+1.4,2,1,'#9aa3b5')+R(cx-8+i*3,y+3.2,2,1,'#9aa3b5');return s}
function laptopBack(cx,y){return RR(cx-12,y-1.5,24,3,1.2,'#9aa3b5',K(.6))+RR(cx-10.5,y-15,21,14,1.5,'#c9cdd6',K(.8))+C(cx,y-8,1.6,'#ffffff')}
function cup(x,y,hot){return LN('M'+(x+7)+' '+(y+2)+' q3.2 0 3.2 2.6 q0 2.6 -3.2 2.6',OL,1)+RR(x,y,7,8,1.5,'#ffffff',K(.8))+E(x+3.5,y+1.2,2.8,.9,'#7a4a22')
 +(hot?'<g class="steam">'+RR(x+2,y-5,1.1,4,.55,'rgba(255,255,255,.8)')+RR(x+4.5,y-8,1.1,4,.55,'rgba(255,255,255,.65)')+'</g>':'')}
function lensProp(x,y){return LN('M'+(x+5)+' '+(y+4)+' l3.5 2.5','#7a4a22',1.6)+C(x+3,y+2,3,'#bfe3f5',K(.8))+C(x+2,y+1,.8,'#fff')}
function papers(x,y){return RR(x+1,y+1,13,8,1,'#d9d4c8',K(.6)+ROT(-7,x+7,y+5))+RR(x,y,13,8,1,'#ffffff',K(.6))+LN('M'+(x+3)+' '+(y+3)+' l7 0 M'+(x+3)+' '+(y+5.5)+' l5 0','#9aa3b5',.8)}
function bug(x,y){return '<g class="bug">'+LN('M'+(x+2)+' '+(y+1)+' l-2 -2 M'+(x+5)+' '+(y+1)+' l0 -2.5 M'+(x+8)+' '+(y+1)+' l2 -2 M'+(x+2)+' '+(y+7)+' l-2 2 M'+(x+5)+' '+(y+7)+' l0 2.5 M'+(x+8)+' '+(y+7)+' l2 2',OL,.8)
 +E(x+5,y+4,5,3.6,'#d64545',K(.8))+LN('M'+(x+5)+' '+(y+.6)+' l0 6.8',OL,.7)+C(x+3,y+3,.9,OL)+C(x+7,y+5,.9,OL)+C(x+10.5,y+4,2,OL)+'</g>'}
// Đồ riêng trên bàn, cố định theo ID: chậu cây, vịt cao su, đèn bàn, chồng sách, khung ảnh
function deskDeco(id,x,b){switch(hashN(id+'#')%5){
 case 0:return plantSmall(x,b);
 case 1:return E(x,b-3,4.6,3,'#ffd23f',K(.7))+C(x+2.6,b-7,2.7,'#ffd23f',K(.7))+P('M'+(x+5)+' '+(b-7.2)+' l2.6 .6 l-2.6 1z','#f08a24',K(.4))+C(x+3.2,b-7.8,.5,OL);
 case 2:return E(x,b-.8,4,1.2,'#3b3b3b')+LN('M'+x+' '+(b-1)+' l2 -10 l5 -2','#3b3b3b',1.2)+P('M'+(x+4)+' '+(b-15)+' l7 2 l-2 5 l-7 -2z','#e05555',K(.6));
 case 3:return RR(x-6,b-3,12,3,.6,'#3f7ee0',K(.4))+RR(x-5,b-6,11,3,.6,'#e05555',K(.4))+RR(x-6,b-9,10,3,.6,'#4fa35a',K(.4));
 default:return RR(x-4,b-10,8,10,1,'#c9a24a',K(.6))+R(x-2.6,b-8.6,5.2,7.2,'#9fd0f0')+E(x,b-3.6,2,1.4,'#4f9a48')+C(x,b-6,1.2,'#f5cfa6');
}}
// Ghế văn phòng nhìn từ sau lưng; y: đỉnh lưng ghế
function chair(cx,y){return R(cx-1.5,y+18,3,6,'#2f333d')+RR(cx-11,y+23.5,22,2.5,1.2,'#2f333d')+C(cx-10,y+27,1.7,'#1f2229')+C(cx+10,y+27,1.7,'#1f2229')+C(cx,y+27,1.7,'#1f2229')
 +RR(cx-12,y+13,24,5.5,2.7,'#3d4250',K(.8))+RR(cx-10,y,20,16,5,'#4f5669',K(1))+RR(cx-8,y+2,16,3,1.5,'rgba(255,255,255,.18)')}
/* ---------- bong bóng, biển tên ---------- */
function bubble(cx,y,txt,kind){
 const col={run:['#ffffff','#1f7a4d'],wait:['#fff6dc','#9a5a00'],idle:['#efe9df','#8a8278'],bad:['#ffe6e3','#b23030']}[kind];
 const w=Math.max(15,txt.length*5.4+9),x=cx-w/2;
 const cls=kind==='wait'||kind==='bad'?'bob':txt==='z'?'zz':'';
 return '<g class="bub '+cls+'">'
  +'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="13" rx="3.5" fill="'+col[0]+'" stroke="'+OL+'" stroke-width="1.3"/>'
  +'<path d="M'+(cx-2.5)+' '+(y+12.3)+' l2.5 4 l2.5 -4" fill="'+col[0]+'" stroke="'+OL+'" stroke-width="1.3" stroke-linejoin="round"/>'
  +T(cx,y+9.6,8.5,col[1],txt)+'</g>'}
// Biển tên: tên và trạng thái ngắn, cắt chữ cho vừa maxW để không đè lên biển bên cạnh
function label(cx,y,name,short,kind,maxW){
 const c={run:'#8ff0b8',wait:'#ffd27a',idle:'#ddd3c5',bad:'#ff9c9c'}[kind];maxW=maxW||90;
 const n=cut(name,Math.floor((maxW-8)/(7*CW))),sh=cut(short,Math.floor((maxW-8)/(6*CW)));
 const w=Math.min(maxW,Math.max(n.length*7*CW,sh.length*6*CW)+10);
 return '<g class="lbl"><rect x="'+(cx-w/2)+'" y="'+y+'" width="'+w+'" height="18" rx="3.5" fill="rgba(43,33,27,.84)"/>'+T(cx,y+8,7,'#fff6e6',n)+T(cx,y+15.5,6,c,sh)+'</g>'}
function selBox(x,y,w,h){return '<rect class="sel" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="6" fill="rgba(255,224,102,.12)" stroke="#ffe066" stroke-width="2"/>'}
// Trạng thái ngắn ghi dưới bàn
function shortOf(a,st,asking){
 if(st.kind==='bad')return 'chưa khai báo';
 if(a&&a.nowMerged&&st.kind==='idle')return 'xong · đã merge';
 if(asking)return 'đang hỏi Master';
 if(a&&a.now&&(st.fromNow||st.label===a.now))return cut(st.label,26);
 if(st.txt==='!')return 'chờ bạn';
 if(st.kind==='run')return st.label.indexOf('Master đang gọi')===0?'đang làm (Master gọi)':'đang làm';
 if(st.kind==='wait')return 'có '+st.txt+' việc chờ';
 if(/^Đang chạy ở/.test(st.label))return 'đang ở '+((st.label.match(/F-\d+/)||[''])[0]);
 if(a&&a.hist&&a.hist.length){const h=a.hist[0],m=(h.end||'').match(/T(\d\d:\d\d)/);if(m)return 'rảnh · lần cuối '+m[1]}
 return 'rảnh';
}
function confetti(cx,y,elapsed){let s='<g class="conf">';const c=['#d64545','#f2c14e','#3f8f4a','#2f6fe0','#8b4fd0'];
 for(let i=0;i<26;i++){const x=cx-70+((i*37)%140),d=-((elapsed/1000)+(i%7)*.4);
  s+='<rect x="'+x+'" y="'+y+'" width="3" height="5" rx="1" fill="'+c[i%c.length]+'" style="animation-delay:'+d.toFixed(2)+'s"/>'}
 return s+'</g>'}
