# Vai Master: lần đầu trong dự án

Phần tiếp của `workflow/roles/master.md`. Đọc khi dự án chưa có `workflow/DECISIONS.md`, hay `DECISIONS.md` chưa có mục "Lệnh". Làm xong thì không cần đọc lại.

- **Lần đầu trong dự án:**
  - hỏi chủ dự án trước khi `git init -b <nhánh chính>` (nếu chưa là repo git);
  - tạo `DECISIONS.md` và `journal/`;
  - `<nhánh chính>` chưa có commit nào thì xin chủ dự án cho tạo commit đầu tiên (bộ khởi đầu, và `workflow/` nếu `WORKFLOW_IN_GIT=yes`), vì Coder cần ít nhất một commit mới tạo được worktree;
  - dự án đã có code thì khảo sát (cấu trúc, build, test, quy ước, **quy ước thông điệp commit**), ghi vào `DECISIONS.md`;
  - kiểm hook chặn push thẳng lên nhánh chính: `sh workflow/hooks/install.sh --check`. Chưa cài thì nhờ chủ dự án chạy `sh workflow/hooks/install.sh` (sau `git init` nếu vừa tạo repo);
  - ghi vào `DECISIONS.md` mục **"Lệnh"**: lệnh build, lệnh chạy test, **lệnh chạy sản phẩm với một cổng cố định** (ví dụ `pnpm dev --port 5173 --strictPort`, mở `http://localhost:5173`), cách chạy bản của một worktree trên đúng cổng đó (ví dụ `pnpm --dir <worktree> exec vite --port 5173 --strictPort`), và cách đăng nhập (ai đăng nhập, tài khoản thử lấy ở đâu). Cổng cố định vì phiên đăng nhập gắn với `localhost:<cổng>`: đổi cổng là mất đăng nhập. Dự án mới thì chốt cùng chủ dự án ở tính năng đầu tiên. Đối chiếu với danh sách `allow` trong `.claude/settings.json`: lệnh nào chưa có thì đưa chủ dự án đúng dòng cần thêm (ví dụ `"Bash(./gradlew test:*)"`), chủ dự án đồng ý thì mới thêm. Thiếu quyền thì Coder, Tester chạy ngầm (`auto`) không chạy được test, còn chạy dạng `subagent` thì chủ dự án bị hỏi quyền liên tục.
