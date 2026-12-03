# Trang monitor

Chạy `sh workflow/watch.sh` (tự mở kèm monitor; cần Node.js 18 trở lên), rồi mở **http://localhost:4300**. Dừng bằng `sh workflow/watch.sh --stop`, khởi động lại bằng `--restart`. Muốn chạy riêng: `node workflow/monitor.js`.

**Xem thử** không cần dự án: `node workflow/monitor.js --demo --port 4321` (dữ liệu giả trong thư mục tạm, 9 giây đổi một cảnh).

**Chỉ đọc, chỉ trên máy bạn.** Trang tự làm mới 3 giây một lần, đọc đúng các file mà `watch.sh` đọc, không cần cài thư viện nào. Monitor chỉ nghe trên `127.0.0.1` và chỉ trả lời khi địa chỉ là `localhost` hay `127.0.0.1` đúng cổng, nên trang web khác không đọc trộm được dữ liệu dự án.

```
┌─ TV · PHÒNG CHỜ ─┬ BẠN ┬─ tủ sách · cây nước · cửa (mở khi có việc chờ bạn) · bảng tính năng ─┐
│ sofa: agent rảnh │ ░░░ │  ┌─ F-001 · Đặt hàng [đang làm] ─────────────┐ ┌─ F-002 · … ─────┐ │
│  (uống nước,     │ ░░░ │  │ [bàn lớn] master-01  [bàn] coder-01 …     │ │ master-02  …    │ │
│   đọc sách…)     │ ░░░ │  └───────────────────────────────────────────┘ └─────────────────┘ │
│                  │ ░░░ │  ┌─ F-003 · Thông báo [đang làm] ────────────────────────────────┐ │
│ bể cá · máy game │ ░░░ │  │ master-02  coder-01  coder-02 …  (dãy dài thì tự xuống hàng)  │ │
│ bi lắc · ổ chó   │ ░░░ │  └───────────────────────────────────────────────────────────────┘ │
└──────────────────┴─────┴─────────────────────────────────────────────────────────────────────┘
```

## 1. Phần giúp bạn làm việc

Văn phòng chiếm màn hình đầu. Ngay dưới là **bốn khối**: màn rộng xếp 2×2 (*Đang chờ bạn* · *Cần bạn* / *File của từng tính năng* · *Chi tiết*), màn hẹp xếp một cột. Mỗi khối cao tối đa gần nửa màn hình, dài hơn thì cuộn bên trong khối, tiêu đề khối đứng yên. Huy hiệu **N CHỜ BẠN** trên đầu trang: bấm để cuộn xuống bốn khối.

- **Khối "Đang chờ bạn":** màu đỏ "ĐANG CHỜ BẠN" kèm việc cần làm và câu cần nói với Master; không chờ bạn thì màu xanh, ghi agent nào đang chạy (kể cả subagent Master đang gọi), từng Master đang mở và đang làm gì (kể cả lúc mới làm rõ yêu cầu, chưa có file nào), và đang đến lượt ai. `watch.sh` không chạy hay chết ngang thì có cảnh báo ở đây; huy hiệu ở đầu trang ghi WATCH ✓, WATCH TẮT hay WATCH ĐÃ CHẾT.
- **Dòng trạng thái của Master:** mỗi Master ghi một dòng vào `workflow/.run/<ID>.now` khi đổi giai đoạn; trang hiện dòng đó. Dòng bắt đầu bằng "Chờ bạn:" thì hiện đỏ; không đổi quá 2 giờ thì ghi "phiên có thể đã đóng".
- **Mục "Cần bạn"** (tô vàng khi có việc): ghi rõ bạn cần làm gì (duyệt, trả lời, nghiệm thu), câu cần nói với Master, và hiện sẵn mục "Cách thử" của tính năng chờ nghiệm thu. Có thêm khung **"Bất thường"** khi `watch.sh --lint` phát hiện điều gì (danh sách ở `SETUP.md`, mục "Hàng rào tự động"): việc không ai cầm, `status` và `to` lệch nhau, câu trả lời thiếu `Nguồn:`, file chờ quá lâu, file ghi nhầm trong worktree, agent bị tạm dừng vì đánh thức quá nhiều lần… Dòng nhật ký `.hist` ghi sai giờ (việc dọn dẹp, không gấp) được gộp thành một dòng thu gọn, bấm để mở.
- **Đã chờ bạn bao lâu:** Master đứng dậy giơ giấy có thêm huy hiệu ⏱ (xanh dưới 30 phút, vàng dưới 2 giờ, đỏ lâu hơn); mục "Cần bạn" ghi rõ "Đã chờ bạn 2 giờ 15 phút (từ 09:30)". Tính từ lần sửa cuối của file đang chờ bạn.
- **Bấm vào một agent:** khối "Chi tiết" hiện file đang chờ nó và log gần nhất (trang cuộn vừa đủ để thấy khối). Bấm vào một Master: thêm dòng trạng thái của Master (đã chờ bạn bao lâu), các tính năng nó phụ trách (tiến độ từng việc, câu hỏi và lỗi còn mở, subagent đang chạy) và việc đang chờ bạn kèm câu cần nói.
- **Nhân vật ngồi quay lưng nhìn màn hình, hành động theo trạng thái:** màn hình chạy code, tay gõ phím (đang làm), gõ ngón tay (có việc chờ, số trên bong bóng), giơ tay "?" (đang chờ Master trả lời câu hỏi), bọ đỏ trên bàn (có lỗi Tester báo), Master đứng dậy quay lại giơ tờ giấy "!" (chờ bạn), gật gù "z" (rảnh), bóng mờ "?" (ID chưa khai trong `agents.txt`). Master đeo tai nghe, Coder mặc hoodie, Tester mặc áo blouse và có kính lúp trên bàn. Dưới mỗi bàn có biển tên kèm trạng thái ngắn; rê chuột vào ai thì hiện đầy đủ. Chú thích các ký hiệu nằm sau nút **❔ CHÚ THÍCH** trên đầu trang (bấm để mở, Esc để đóng).
- **Nhân vật nói việc thật:** chốc chốc một người đang ngồi bàn hiện bong bóng việc mình đang làm (mã và tên việc, như "T-03: Giới hạn số lần thử", hay dòng trạng thái của Master).
- **Đồ vật có ích:** TV phòng chờ có 3 kênh, bấm để đổi: số liệu, **tin mới** (việc đổi trạng thái, Master đổi dòng trạng thái, ai bắt đầu chạy hay xong lượt, kể từ lúc mở trang) và đồng hồ. Bấm đồng hồ treo tường để xem `watch.sh` quét lần cuối lúc nào; bấm một dòng trên bảng trắng để mở danh sách file của tính năng đó.
- **Dấu hiệu trong cảnh:** cửa mở nghĩa là có việc chờ bạn; đồng hồ treo tường đứng và đèn tắt nghĩa là `watch.sh` không chạy. Agent rảnh ngồi ở phòng chờ (màn hẹp thì đứng ở cây nước), được gọi vào việc thì đi bộ về bàn, và ngược lại.

## 2. Bố cục văn phòng

- **Mỗi tính năng một dãy bàn** có thảm màu riêng. Master ngồi bàn lớn đầu dãy, Coder và Tester ở các bàn kế tiếp. Nhiều tính năng thì nhiều dãy; dãy ít người thì hẹp lại, các dãy nhỏ xếp cạnh nhau trên một tầng. Tính năng đã xong rời khỏi văn phòng, chỉ còn tên trên bảng trắng.
- **Master ra phòng chờ** chỉ khi thật sự rảnh: không có tính năng nào đang mở, và dòng trạng thái trống, bắt đầu bằng "Rảnh"/"Xong", hoặc nhánh nó nói đã vào nhánh chính (khi đó biển tên ghi "xong · đã merge"). Master còn việc dở mà không thuộc tính năng nào (làn trực tiếp, chờ bạn push hay duyệt MR…) ngồi ở dãy bàn **Làm trực tiếp**.
- **Bàn của bạn** (biển tên "BẠN") nằm giữa phòng chờ và các phòng ban, có lối đi thảm đỏ (`░` trong sơ đồ). Có việc chờ bạn thì bong bóng trên đầu bạn hiện `!` kèm số việc; bấm vào bàn để tới mục "Cần bạn".
- **Trang rộng hết màn hình:** màn càng rộng thì mỗi hàng càng nhiều bàn; cảnh cao hơn cửa sổ thì tự thu nhỏ cho vừa, tới một mức nhỏ nhất mới phải cuộn. Màn rộng có thêm cột trái: **phòng chờ** (sofa, TV) và **góc giải trí**; còn chỗ thì kê thêm sofa, góc cà phê, bàn bóng bàn, góc đọc sách.
- Hệ điều hành bật "giảm chuyển động" thì không có hoạt hình.

## 3. Trò vui (không liên quan tới dự án)

Bật, tắt từng thứ ở nút **⚙ CÀI ĐẶT** trên đầu trang: chó, mèo, chuột; người rảnh ra chơi; tên trộm; bạn đi dạo; ăn mừng; trang trí mùa lễ; và cả hoạt hình (tắt thì mọi thứ đứng yên). Có nút "Bật hết" và "Tắt hết trò vui". Tắt một con thì nó biến mất và các con khác thôi phản ứng với nó (mèo không rượt chuột đã tắt, chó không đuổi trộm đã tắt). Tắt trò chơi thì bàn bi lắc, bóng bàn vẫn ở đó, chỉ không ai ra chơi. Lựa chọn lưu trong trình duyệt bạn đang dùng, không ghi gì vào dự án; trình duyệt khác có lựa chọn riêng.

- **Ăn mừng:** một việc vừa kiểm tra đạt (hay xong) thì cả dãy bàn reo, có pháo giấy; một tính năng vừa xong (hay đã giao) thì pháo hoa phủ màn hình vài giây (bấm bất kỳ đâu để tắt) và cả văn phòng đứng dậy reo. Không có âm thanh. Lần mở trang đầu không ăn mừng những gì đã xong từ trước.
- **Bạn đi dạo:** thỉnh thoảng bạn rời bàn đi một vòng văn phòng, dừng xem vài chỗ và nói một câu; bong bóng việc chờ bạn đi theo trên đầu.
- **Con vật:** chó, mèo, chuột chạy theo các lối đi. Chó đi dạo, ngồi cạnh bàn bạn hay về ổ ngủ; chuột chạy một vòng, mèo rượt theo; chó đi sát thì mèo bỏ chạy. Bấm vào chó: nó chạy tới người gần nhất sủa; bấm liền 3 lần: lăn một vòng. Bấm vào mèo: nó nhảy lên bàn gần nhất nằm cạnh bàn phím; bấm liền 3 lần: kêu grừ grừ. Bấm vào chuột: nó chạy về hang. Bấm bát ăn: chó chạy về ăn. Bấm hang chuột: đặt phô mai.
- **Tên trộm:** lâu lâu có tên trộm thò đầu qua cửa sổ, có lúc lẻn vào lấy bánh donut. Chó thấy thì đuổi; bấm vào trộm để đuổi nó đi, biển dưới đồng hồ đếm số lần bạn đuổi được trong ngày.
- **Bấm vào đồ vật** (sáng lên khi rê chuột): bể cá (rắc thức ăn), máy cà phê (một người rảnh đi lấy cốc), máy bán nước, poster SHIP IT (tên lửa), cửa sổ (đổi thời tiết, trình duyệt nhớ lựa chọn), đèn tường (bật, tắt), chậu cây.
- **Phòng chờ:** lâu lâu hai người rảnh ra chơi bi lắc hay bóng bàn (có bảng tỉ số); bấm vào bàn để gọi người ra chơi. Bấm vào người đang ngủ gật thì họ tỉnh.
- **Trời theo giờ thật của máy:** ngày nắng, chiều tà màu cam, đêm có trăng sao và đèn tường sáng. Xem thử giờ khác: thêm `?gio=21` vào địa chỉ trang.
- **Mùa lễ** (tự đổi theo ngày): tháng 12 có cây thông, dây đèn, tuyết, cuối tháng ai cũng đội mũ Noel; dịp Tết có cây đào, cây mai, đèn lồng, băng rôn. Xem thử: `?mua=noel` hay `?mua=tet`.

## 4. Các file của monitor

- `workflow/monitor.js`: máy chủ. Đọc `workflow/` (cùng các file `watch.sh` đọc), trả `/api/state`, phục vụ trang.
- `workflow/monitor/`: trang. `index.html` và `style.css`; JS chia theo phần: `core.js` (phần chung), `props.js` (đồ vật, phòng chờ), `people.js` (nhân vật, bàn ghế), `scene.js` (dựng văn phòng), `pets.js` (chó, mèo, chuột, tên trộm), `fx.js` (ăn mừng, bấm đồ vật), `games.js` (bi lắc, bóng bàn), `settings.js` (⚙ CÀI ĐẶT), `ui.js` (các khu chữ: Cần bạn, file, chi tiết), `main.js` (khởi động, nạp cuối).
- Sửa một file trong `monitor/` thì tab đang mở tự tải lại, không cần khởi động lại monitor. Thiếu thư mục này thì trang báo lỗi và chỉ cách chép lại bộ khởi đầu; `/api/state` vẫn chạy.

**Sau này:** chat với Master và bấm duyệt ngay trên trang (ý tưởng ban đầu trong `archive/ag/specs/phase-3.md`, bản phác trong `archive/ag/internal/mockups/`).
