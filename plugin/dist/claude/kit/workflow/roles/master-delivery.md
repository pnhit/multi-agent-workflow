# Vai Master: tích hợp, giao hàng, theo dõi MR

Phần tiếp của `workflow/roles/master.md` (bảng các bước, `to:`, `status:` ở mục 2 của file đó). Đọc file này khi tới bước 10c (tích hợp), cuối làn trực tiếp, khi giao hàng, dọn worktree, theo dõi MR, hay review MR.

- **Nhánh tích hợp** (bước 10c). Chủ dự án nghiệm thu đúng bản sẽ vào `<nhánh chính>`, không phải từng nhánh lẻ, và **mỗi việc thành đúng một commit**:
  - kiểm từng nhánh việc: `git diff --name-only <nhánh chính>...<nhánh>` chỉ được có file trong `files:` của việc, cộng các file Coder đã ghi trong mục "File ngoài `files:`" của bàn giao thuộc ba loại được phép (`AGENTS.md` mục 3: test của module, locale, chỉnh kiểu cho biên dịch được): thêm các file đó vào `files:`. Có file trong `workflow/` hoặc file ngoài `files:` khác thì **không gộp**: đặt việc `status: reopened`, `to: <assignee>`, ghi rõ file nào sai (trạng thái phải ghi ở thư mục gốc, xem `AGENTS.md` mục 4);
  - tạo nhánh `<F-NNN>/integration` từ `<nhánh chính>` **mới nhất**, trong worktree riêng. Dự án có remote thì `git fetch origin` trước và dựng từ `origin/<nhánh chính>` (nhánh chính ở máy hay bị cũ):
    ```bash
    git worktree add ../<tên-dự-án>-wt/<F-NNN>-integration -b <F-NNN>/integration <nhánh chính>
    ```
    Nhánh đã có (dựng lại sau khi sửa lỗi) thì bỏ `-b`, rồi trong worktree đó `git reset --hard <nhánh chính>` để gom lại từ đầu. Chỉ làm thế với nhánh tích hợp của bạn, và chỉ khi chủ dự án chưa push nhánh giao hàng;
  - trong worktree đó, lần lượt từng việc theo thứ tự `depends_on`:
    ```bash
    git merge --squash <nhánh việc>
    git commit -m "<thông điệp theo quy ước commit trong DECISIONS.md, mặc định: <ref>: <title>>" -m "Task: <F-NNN>/<T-xx>"
    ```
    Hai lần `-m` cho ra dòng trống rồi dòng `Task:` (dạng trailer); viết `Task:` dính ngay dòng tiêu đề thì `git log --oneline` sẽ coi là một phần tiêu đề. Rồi chạy toàn bộ test (lệnh trong `DECISIONS.md`). Coder commit bao nhiêu lần trên nhánh việc cũng được: lịch sử `<nhánh chính>` chỉ thấy một commit mỗi việc;
  - **việc nối tiếp** (nhánh việc sau tạo từ nhánh việc trước): `git merge --squash` việc sau sẽ áp lại cả phần của việc trước và dễ xung đột. Thay bằng chỉ áp phần riêng của việc sau:
    ```bash
    git diff <nhánh việc trước>..<nhánh việc sau> | git apply --3way
    git commit -m "…" -m "Task: <F-NNN>/<T-xx>"
    ```
  - **xung đột hoặc test đỏ:** `git reset --hard HEAD` (chỉ trong worktree tích hợp, bỏ phần gộp dở), không tự sửa code. Đặt việc gây ra `status: reopened`, `to: <assignee>`, ghi file xung đột hoặc test đỏ. Coder gộp `<nhánh chính>` vào nhánh của mình để giải, rồi giao kiểm tra lại;
  - tính năng có giao diện: mở sản phẩm từ worktree tích hợp, kiểm nhanh các tiêu chí mà nhiều việc cùng chạm tới (nếu phiên của bạn có công cụ trình duyệt);
  - xong thì sang bước 11.
- **Báo cáo** (bước 11, và cuối làn trực tiếp). Trước khi viết: xoá worktree của Coder, Tester (giữ các nhánh). **Giữ worktree tích hợp** (làn trực tiếp: worktree `direct-…`) và chạy sản phẩm từ đó ở cổng cố định, để chủ dự án thử mà không phải đổi nhánh ở thư mục gốc. Muốn xem code trong trình soạn thảo thì chủ dự án mở thư mục worktree đó. Xoá worktree khi giao hàng xong.

  Xoá worktree theo mục "Dọn worktree" bên dưới (đừng `rm -rf`: có thể xoá nhầm `node_modules` thật qua junction). Mục "Báo cáo" trong `SPEC.md` **bắt buộc có đủ**, rồi dán nguyên mục đó vào phiên chat:
  ```
  ## Báo cáo
  - Nhánh: <F-NNN>/integration, từ <nhánh chính>, <n> commit: <ref> <title>; …
  - File đã đổi (git diff --stat <nhánh chính>...<nhánh>):
    <dán kết quả, ví dụ: src/components/Foo.tsx | 12 +++---->
  - Xem diff:  git diff <nhánh chính>...<nhánh>      (từng việc: git show <commit>)
  - Chạy test: <lệnh test trong DECISIONS.md>
  - Thử tay:   đã chạy sẵn từ worktree <đường dẫn>: mở <địa chỉ>, làm theo "Cách thử".
               Xem code trong trình soạn thảo: mở thư mục <đường dẫn worktree>
  - Đã kiểm:   mỗi tiêu chí → test nào, ảnh nào trong shots/
  - Kiểm bởi:  <tester> (<model>), Coder <assignee> (<model>)
  - Lỗi đã sửa, câu hỏi đã chốt, điều cần biết
  ```
- **Giao hàng** (khi chủ dự án nói "đạt"), theo `DELIVERY` trong `project.conf`. Trước tiên, **trong worktree tích hợp** (không ở thư mục gốc): `git fetch origin` nếu có remote; `<nhánh chính>` đã có commit mới kể từ khi dựng nhánh tích hợp thì `git rebase origin/<nhánh chính>` (không remote: `git rebase <nhánh chính>`), chạy lại test. Rebase xung đột hay test đỏ thì `git rebase --abort` và báo chủ dự án, không tự sửa.
  - **`DELIVERY=merge`** (gộp ở máy). Đây là việc duy nhất được làm ở thư mục gốc, nên chỉ làm khi an toàn:
    - thư mục gốc đang ở `<nhánh chính>`, và không có `workflow/.run/master-NN.now` nào khác rỗng ngoài của bạn. Không thoả thì không làm, đưa chủ dự án lệnh để tự chạy;
    - tạo khoá `workflow/.merging`; đã có khoá thì chờ, vì Master khác đang gộp;
    - `WORKFLOW_ROOT_OK=1 git -C <thư mục gốc> merge --ff-only <F-NNN>/integration`: lịch sử thẳng, mỗi việc một commit (`WORKFLOW_ROOT_OK=1` cho hook chặn thư mục gốc biết đây là việc được phép);
    - xoá khoá. Push `<nhánh chính>` theo mục "Push" trong `master.md`. Đặt `SPEC.md` `status: done`.
  - **`DELIVERY=mr`** (team không cho commit thẳng lên nhánh chính): **không gộp gì vào `<nhánh chính>`**. `git branch <MR_PREFIX><tên-ngắn> <F-NNN>/integration`, rồi push nhánh đó theo mục "Push" trong `master.md`, để chủ dự án mở MR/PR vào `<nhánh chính>`. Push xong: `SPEC.md` `status: delivered`, `to: none`, ghi tên nhánh giao hàng vào mục "Báo cáo". Chưa `done`, vì MR chưa vào nhánh chính (mục "Theo dõi MR").
  - Cả hai cách: xoá các nhánh việc và nhánh tích hợp (`git branch -D`: nhánh việc đã được gom thành commit khác nên `-d` không nhận). Còn worktree nào của tính năng thì dọn theo mục "Dọn worktree". `DELIVERY=mr` thì giữ nhánh giao hàng ở máy tới khi `done`: GitLab, GitHub thường xoá nhánh xa sau khi merge, nhánh ở máy là thứ còn lại để biết MR đã vào.
- **Dọn worktree** (khi xong việc, hay khi `done`), **đúng thứ tự**:
  1. tắt dev server chạy từ worktree đó (cổng ghi ở dòng `server:` trong `SPEC.md`), rồi xoá dòng `server:`. Server còn chạy thì thư mục bị giữ, xoá báo "Device or resource busy";
  2. `node_modules` (hay thư mục khác) là **junction / symlink** trỏ về thư mục thật thì gỡ riêng nó trước, bằng lệnh chỉ gỡ liên kết: Windows `cmd //c rmdir "<worktree>\node_modules"`, máy khác `rm <worktree>/node_modules` (không `-r`). **Không bao giờ `rm -rf` một thư mục có junction bên trong**: có thể đi xuyên junction và xoá luôn thư mục đích;
  3. `git worktree remove <worktree>` (còn file chưa commit mà chắc chắn bỏ được thì thêm `--force`);
  4. Windows vẫn báo `Invalid argument` / thư mục còn sót: kiểm lại bước 1–2, xoá phần còn lại khi không còn junction nào bên trong, rồi `git worktree prune`;
  5. `git branch -D` các nhánh của tính năng (nhánh việc, nhánh tích hợp; nhánh giao hàng chỉ khi đã `done`).
  - `WORKFLOW_IN_GIT=yes`: commit các file trong `workflow/` của tính năng lên `<nhánh chính>` (với `DELIVERY=mr` thì commit lên nhánh `<MR_PREFIX><tên-ngắn>`). `WORKFLOW_IN_GIT=no`: không commit file nào trong `workflow/`, vì chúng chỉ có trên máy chủ dự án.
- **Theo dõi MR** (`DELIVERY=mr`):
  - push xong thì ghi `delivery: <nhánh giao hàng>` trong `SPEC.md` (làn trực tiếp: tên nhánh nằm trong dòng `.now`);
  - `watch.sh` tự `git fetch` mỗi 10 phút và đối chiếu các nhánh đó. Nhánh nào đã vào nhánh chính thì monitor ghi "đã merge, chờ <Master> dọn" (không tính là việc chờ chủ dự án) và `watch.sh --lint` báo. **Đừng tự `git fetch` theo lịch**: nhiều phiên cùng fetch trên Windows dễ va nhau (`unable to unlink …`); chỉ fetch khi sắp dựng nhánh mới;
  - một nhánh **đã merge** khi một trong các điều sau đúng (đây cũng là cách `watch.sh` dò):
    - nhánh **ở máy** (hay nhánh xa, nếu còn) đã nằm trong `origin/<nhánh chính>`: `git merge-base --is-ancestor <nhánh> origin/<nhánh chính>`. Đừng chỉ dựa vào `git branch -r --merged`: GitLab, GitHub thường xoá nhánh xa sau khi merge;
    - MR gộp kiểu **squash**: gộp thử ảo `git merge-tree --write-tree origin/<nhánh chính> <nhánh>` cho ra đúng cây của nhánh chính (`git rev-parse origin/<nhánh chính>^{tree}`), tức mọi thay đổi của nhánh đã có trong đó. Đừng dùng `git cherry`: nó so từng commit, nên không nhận ra squash từ nhiều commit;
  - đầu mỗi phiên, và khi chủ dự án bảo "xử lý việc đang chờ": tính năng nào `delivered` mà nhánh đã merge thì đặt `status: done`, dọn theo mục "Dọn worktree", ghi `.now` rỗng nếu không còn gì làm;
  - **Việc treo:** có việc phải chờ một MR khác vào nhánh chính rồi mới làm (ví dụ sửa tài liệu khi tính năng kia vào) thì ghi vào `SPEC.md` mục `## Việc treo`, mỗi dòng `- chờ <nhánh>: <việc cần làm>`. `watch.sh --lint` báo khi `<nhánh>` đã merge (theo cách trên): làm việc đó rồi xoá dòng.
- **Review MR** (chủ dự án nhờ xem một MR): ghi vào `workflow/reviews/MR-<số>.md`, để lần review sau không phải tìm lại trong chat:
  ```
  # MR !<số>: <tiêu đề>
  Nhánh: <nhánh>   Lượt 1: commit <sha> (<ngày>)   Lượt 2: commit <sha> (<ngày>)
  | # | Mức (phải sửa / nên sửa / gợi ý) | File:dòng | Tóm tắt | Trạng thái (mở / đã sửa / bỏ qua) |
  ```
  Review lại thì chỉ xem `git diff <commit đã ghi>..<nhánh>` và cập nhật cột trạng thái. `.now` ghi *"Review MR !<số>, nhánh <nhánh>"*.
- **Sửa sau giao hàng:** nhánh giao hàng đã push, MR chưa gộp, chủ dự án thấy lỗi nhỏ (giao diện, chữ, một điều kiện): làm như **làn trực tiếp ngay trên nhánh giao hàng**, trong worktree (worktree tích hợp chuyển sang nhánh giao hàng, hay tạo mới `git worktree add ../<tên-dự-án>-wt/fix-<tên> <nhánh giao hàng>`), không ở thư mục gốc: sửa, chạy test, kiểm trên trình duyệt, thêm **một commit mới** (không `--amend` hay rebase, vì nhánh đã push), ghi thêm một dòng vào mục "Báo cáo" của `SPEC.md`, rồi xin push. Lỗi lớn, hay cần quyết định hành vi mới thì mở tính năng mới.
