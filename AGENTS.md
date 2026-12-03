# Hướng dẫn cho AI sửa repo này

Repo này **phát triển** workflow multi-agent: bộ khởi đầu chép vào dự án và plugin cho các công cụ AI. Đây không phải dự án *dùng* workflow: ở đây không có Master, Coder, Tester, không có `workflow/`, không có `to:`. Luật trong `starter-kit/AGENTS.md` và `starter-kit/workflow/roles/` là sản phẩm bạn đang sửa, không phải luật cho bạn.

Người giao việc là **chủ repo**, trong phiên chat. Chỗ nào chưa rõ về hành vi (agent phải làm gì, định dạng file, luật mới) thì hỏi, đừng đoán.

## 1. Repo có gì

| Chỗ | Là gì |
|---|---|
| `starter-kit/` | **Nguồn duy nhất** của mọi file chép vào dự án: `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.claude/` (quyền, hook, subagent), `workflow/` (vai, `watch.sh`, `monitor.js`, `notify.sh`, hook git) |
| `plugin/` | `scripts/kit.mjs` (cài, cập nhật, kiểm bản ở dự án), `commands/` (lệnh `/workflow:*`), `build.mjs`, `release.mjs`, `VERSION`, `test/` |
| `plugin/dist/` | **Sinh ra** bởi `node plugin/build.mjs`, không sửa tay. Phải commit, vì marketplace của Claude Code đọc plugin thẳng từ repo |
| `README.md`, `HOW-IT-WORKS.md`, `SETUP.md`, `EXAMPLE.md`, `MONITOR.md` | Tài liệu cho người dùng. `HOW-IT-WORKS.md` là bản thiết kế hiện hành; `MONITOR.md` tả từng phần của trang monitor (sửa trang thì sửa luôn file này). `build.mjs` chép bốn file sau vào `plugin/dist/*/docs/` |
| `archive/ag/` | Thiết kế cũ của lệnh `ag`, đã dừng. Chỉ để tham khảo, **không làm theo** |

## 2. Sửa xong phải làm

1. `node plugin/build.mjs` để `plugin/dist/` khớp nguồn (`node plugin/build.mjs --check` chỉ kiểm).
2. `node --test`: phải xanh hết, **không test nào bị bỏ qua**. `plugin/test/watch.test.mjs` chạy `sh` và `git` thật trên repo tạm (khoảng một phút trên Windows); `plugin/test/sh.mjs` tự tìm `sh.exe` cạnh `git.exe` khi PATH không có `sh` (PowerShell), không tìm được thì test báo lỗi. `plugin/test/monitor.test.mjs` chạy `monitor.js` trên dự án tạm: kiểm `/api/state`, chặn `Host` lạ, JS của trang biên dịch được. `plugin/test/frontmatter.test.mjs` kiểm `fm()`, `scan()` của `watch.sh` và `frontmatter()` của `monitor.js` đọc phần đầu file giống nhau: sửa một bên thì sửa cả bên kia. Trong `watch.sh`, phần đọc nhiều file (`scan`, `lint`, `merged_scan`) là một lệnh `awk` cho mọi file, nhận thẳng mẫu glob: đừng thêm lệnh `fm` hay `set -- "$@" "$f"` cho từng file, vì trên Windows dự án vài trăm file sẽ mất cả phút.
3. Đổi hành vi của `watch.sh`, `notify.sh`, `sub.sh`, phần đọc trạng thái của `monitor.js`, `guard-root.cjs`, `pre-push`, `install.sh`, `kit.mjs` thì thêm hoặc sửa test trong `plugin/test/`. Sửa lỗi thì viết test tái hiện trước. Nên chèn lỗi thử vào code để chắc test bắt được, rồi trả lại.
4. Đổi luật cho agent (`starter-kit/AGENTS.md`, `workflow/roles/*.md`) thì sửa luôn chỗ tài liệu nói về nó (`SETUP.md`, `HOW-IT-WORKS.md`), và chỗ `watch.sh --lint` kiểm được thì thêm kiểm tra: luật có hàng rào tự động thì agent mới khó bỏ sót.

## 3. Quy ước

- **Không thư viện ngoài.** Chỉ Node có sẵn (18 trở lên), POSIX `sh`, `awk`, `git`. Không `package.json`, không `npm install`.
- **Script shell chạy được trên Git Bash (Windows), macOS, Linux.** Không dùng tuỳ chọn chỉ GNU có (`ls --time-style`, `sed -i` không đuôi, `grep -P`…). Tạo tiến trình trên Windows chậm: trong vòng lặp, gom việc vào một lệnh `awk` thay vì gọi nhiều lệnh nhỏ.
- **Xuống dòng:** `*.sh` và hook git luôn LF (`.gitattributes`). File khác giữ nguyên kiểu xuống dòng đang có của file đó. Sửa bằng script thì đọc, đổi CRLF thành LF, sửa, rồi trả lại đúng kiểu cũ.
- **Tài liệu và luật viết tiếng Việt,** câu ngắn, nói rõ ai làm gì. Luật cho agent phải nêu lý do ngắn gọn, để agent hiểu mà áp dụng cho trường hợp lạ.
- Monitor không phụ thuộc gì: `monitor.js` (máy chủ, đọc trạng thái, `/api/state`) và thư mục `monitor/` (trang): `index.html`, `style.css`, các file JS theo phần (`core.js` chung, `props.js` đồ vật, `people.js` nhân vật, `scene.js` dựng cảnh, `pets.js` thú cưng, `fx.js` ăn mừng, `games.js` trò chơi, `settings.js` cài đặt bật/tắt trò vui (lưu trong trình duyệt, `setOn(<khoá>)`), `ui.js` các khu HTML, `main.js` khởi động). Các file JS là script thường, nạp theo thứ tự trong `index.html`, dùng chung biến toàn cục: không có `import`. Câu lệnh chạy ngay lúc nạp (gọi hàm, gắn sự kiện) chỉ đặt trong `main.js`, nạp cuối, vì hàm ở file nạp sau chưa có lúc file trước chạy. `monitor.js` đọc lại trang khi một file trong `monitor/` đổi; tab đang mở tự tải lại.
- Thử trang thật (bắt lỗi chạy mà test không bắt được, như thứ tự nạp): chạy `node starter-kit/workflow/monitor.js --demo --port <cổng>` rồi mở bằng Chrome chạy ngầm, đọc lỗi console và chụp màn hình: `chrome --headless=new --user-data-dir=<thư mục tạm> --enable-logging=stderr --v=0 --virtual-time-budget=8000 --screenshot=<file.png> http://localhost:<cổng>/` (dòng `CONSOLE` có `Uncaught` là lỗi).
- Luật cho agent là thứ mọi phiên đều nạp: thêm chữ là thêm token cho mọi lượt. Viết gọn; phần ít dùng thì để file riêng, chỉ đọc khi tới bước đó (như `master-setup.md`, `master-delivery.md`).

## 4. Đưa bản mới sang dự án thật

Chủ repo bảo chép sang dự án nào thì:
1. Kiểm các file sắp bị ghi đè có bị sửa tại chỗ ở dự án không (so với bản của commit trước trong repo này). Có thì báo chủ repo, đưa phần sửa đó về `starter-kit/` trước.
2. `cd <dự án> && node <repo>/plugin/scripts/kit.mjs upgrade --dry-run`, xem danh sách, rồi chạy không có `--dry-run`. Bản cũ được lưu ở `workflow/.upgrade-backup/<giờ>`.
3. File "cần gộp tay" (`.claude/settings.json`, `CLAUDE.md`…) thì gộp đúng phần thay đổi. Dự án có thể dùng `.claude/settings.local.json`, `CLAUDE.local.md` thay cho file của team.
4. Chạy `sh workflow/watch.sh --lint` ở dự án để chắc không hỏng gì.

Thử `monitor.js` mới trên dữ liệu thật: **chép `workflow/` ra thư mục tạm** (repo git tạm) rồi chạy ở đó, hoặc dùng `--demo`. Chạy `monitor.js` ngay trong dự án, dù ở cổng khác, sẽ ghi đè `workflow/.run/monitor.port`, `monitor.pid`, `monitor.token` của monitor thật: `watch.sh` mất dấu monitor đang chạy và không mở lại được bản mới.

Ở dự án thật, chỉ đụng vào phần của workflow. Không đọc, không sửa, không commit `.env` hay file khác của dự án. `WORKFLOW_IN_GIT=no` thì không commit gì trong `workflow/` vào repo của dự án.

## 5. Git

- **Commit khi chủ repo bảo. Push chỉ khi chủ repo bảo rõ việc push**: "commit" không có nghĩa là push.
- Thông điệp commit tiếng Việt: dòng tiêu đề ngắn, dòng trống, rồi các ý đã đổi và vì sao, kèm cách đã kiểm.
- Không `--no-verify`, không `--force`, không viết lại lịch sử đã push.
- Phát hành: tăng `plugin/VERSION`, rồi `node plugin/release.mjs` (chỉ tạo tag ở máy, in lệnh push để chủ repo tự chạy).
