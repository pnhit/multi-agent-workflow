// monitor: khởi động: vòng hoạt hình, hỏi /api/state 3 giây một lần, sự kiện của trang. Nạp cuối cùng
// Trang nạp các file theo thứ tự trong index.html, dùng chung biến toàn cục; main.js nạp cuối và khởi động.
requestAnimationFrame(critLoop);
poll();setInterval(poll,3000);
// Đổi cỡ cửa sổ: xếp lại văn phòng (số bàn mỗi hàng, có hay không cột phòng chờ)
let resizeT=0;window.addEventListener('resize',()=>{clearTimeout(resizeT);resizeT=setTimeout(()=>{if(S)keepScroll(build)},200)});
$('#bHelp').addEventListener('click',()=>setHelp($('#help').hidden));$('#helpClose').addEventListener('click',()=>setHelp(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#help').hidden)setHelp(false)});
// Huy hiệu "N CHỜ BẠN" trên đầu trang: bấm để cuộn xuống khối "Đang chờ bạn" (bốn khối nằm dưới văn phòng)
$('#bNeed').addEventListener('click',()=>$('#banner').scrollIntoView({behavior:MOTION_OK?'smooth':'auto',block:'start'}));
// Nút ⚙ CÀI ĐẶT: mở, đóng bảng cài đặt; tắt hoạt hình từ lần trước thì áp dụng ngay khi mở trang
document.documentElement.classList.toggle('still',!setOn('motion'));
$('#bSet').addEventListener('click',()=>setSettings($('#settings').hidden));$('#setClose').addEventListener('click',()=>setSettings(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#settings').hidden)setSettings(false)});
