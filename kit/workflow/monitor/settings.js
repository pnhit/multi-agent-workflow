// monitor: Cài đặt của người xem (nút ⚙ CÀI ĐẶT): bật, tắt con vật, trò chơi, ăn mừng, mùa lễ, hoạt hình
// Trang nạp các file theo thứ tự trong index.html, dùng chung biến toàn cục; main.js nạp cuối và khởi động.
// Lưu trong trình duyệt này (store 'settings'), không ghi gì vào dự án. Đổi thì áp dụng ngay, không cần tải lại trang.
const SET_UI=[
 ['Con vật',[['dog','Chó'],['cat','Mèo'],['mouse','Chuột']]],
 ['Trò vui',[['games','Người rảnh ra chơi bi lắc, bóng bàn'],['thief','Tên trộm'],['walk','Bạn rời bàn đi dạo'],
  ['party','Ăn mừng: pháo giấy, pháo hoa'],['season','Trang trí mùa lễ (Noel, Tết)']]],
 ['Chung',[['motion','Hoạt hình (tắt thì mọi thứ đứng yên)']]],
];
// Đổi một khoá: lưu, rồi đưa cảnh về đúng trạng thái mới
function applySetting(k){
 store.set('settings',SET);
 if(k==='dog'||k==='cat'||k==='mouse'||k==='thief')restCrit(k);
 if(k==='walk')restCrit('boss');
 if(k==='games'&&!setOn('games')&&PLAY){news('Dừng ván '+GAME_NAME[PLAY.game]+' (tắt trò chơi)');PLAY=null}
 if(k==='motion'){MOTION_OK=SYS_MOTION&&setOn('motion');document.documentElement.classList.toggle('still',!setOn('motion'))}
 if(S)keepScroll(build);drawCrit()}
function settingsBody(){const b=$('#setBody');b.replaceChildren();
 SET_UI.forEach(([title,items])=>{b.append(el('h3',null,title));
  items.forEach(([k,name])=>{const lb=el('label','set'),cb=el('input');cb.type='checkbox';cb.checked=setOn(k);
   cb.addEventListener('change',()=>{SET[k]=cb.checked;applySetting(k)});lb.append(cb,document.createTextNode(' '+name));b.append(lb)})});
 if(!SYS_MOTION)b.append(el('p','muted','Hệ điều hành đang bật "giảm chuyển động": trang không có hoạt hình dù bật ở đây.'));
 const row=el('p','setrow'),all=el('button',null,'Bật hết'),none=el('button',null,'Tắt hết trò vui');
 all.type=none.type='button';
 all.onclick=()=>{Object.keys(SET_DEF).forEach(k=>{if(!setOn(k)){SET[k]=true;applySetting(k)}});settingsBody()};
 none.onclick=()=>{Object.keys(SET_DEF).forEach(k=>{if(k!=='motion'&&setOn(k)){SET[k]=false;applySetting(k)}});settingsBody()};
 row.append(all,none);b.append(row,el('p','muted','Lưu trong trình duyệt này, không ghi gì vào dự án.'))}
// Mở, đóng bảng cài đặt (nút Đóng hay phím Esc cũng đóng); mở bảng này thì đóng bảng chú thích
function setSettings(open){$('#settings').hidden=!open;$('#bSet').setAttribute('aria-expanded',String(open));if(open){setHelp(false);settingsBody()}}
