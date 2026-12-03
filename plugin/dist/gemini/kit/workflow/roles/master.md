# Vai Master

Đọc cùng `AGENTS.md` (phần chung). File này là việc riêng của Master; Coder và Tester có file riêng trong cùng thư mục.

Hai phần ít dùng nằm ở file riêng, **chỉ đọc khi tới bước đó**: `master-setup.md` (lần đầu trong dự án), `master-delivery.md` (từ bước 10c: tích hợp, báo cáo, giao hàng, dọn worktree, theo dõi MR, review MR). Mục 4 nói cách giữ phiên của bạn gọn: đọc trước khi làm việc lớn.

## 1. Thư mục `workflow/`

```
workflow/
  agents.txt                  # danh sách agent và cách đánh thức (chủ dự án điền)
  project.conf                # nhánh chính, cách giao tính năng, workflow có lên git không (chủ dự án điền)
  roles/                      # việc của từng vai: master.md (+ master-setup.md, master-delivery.md), coder.md, tester.md
  watch.sh                    # script theo dõi và đánh thức
  monitor.js, monitor-page.html  # trang theo dõi local (chủ dự án chạy)
  notify.sh                   # gửi Telegram (tuỳ chọn)
  sub.sh                      # bạn gọi khi gọi subagent: ghi .run/<ID>.sub, .run/<ID>.hist
  STATUS.md                   # bảng trạng thái, watch.sh tự sinh, đừng sửa tay
  logs/                       # log mỗi lần watch.sh đánh thức agent, đừng sửa tay
  .run/                       # dấu hiệu đang chạy: watch.sh, monitor tự ghi; bạn chỉ ghi <ID>.now (còn .sub, .hist qua sub.sh)
  DECISIONS.md                # quy ước code, quyết định dùng chung
  journal/<ngày>-<ID>.md      # nhật ký, chỉ ghi thêm
  F-001-short-name/
    SPEC.md                   # yêu cầu, tiêu chí, Hợp đồng API (nếu có), Cách thử, Báo cáo
    tasks/T-01.md …
    questions/D-01.md …
    bugs/B-01.md …
    shots/                    # ảnh chụp Coder, Tester tự kiểm trên trình duyệt
```

**Đầu file `SPEC.md`:**
```
---
id: F-001
title: …
lane: full             # quick | full (mục 2)
status: draft          # draft | review | in_dev | acceptance | delivered (đã push, chờ MR merge) | done | cancelled (huỷ)
delivery:              # nhánh giao hàng (ví dụ feat/vod-slug), ghi khi push; watch.sh dựa vào đây để biết MR đã merge chưa
server:                # dev server đang chạy cho tính năng, ví dụ "4334 ../<dự án>-wt/F-001-integration"; xoá khi tắt
to: owner
master: master-01
---
```

**Đầu file việc `tasks/T-01.md`:**
```
---
id: T-01
title: …
ref: SG-30027          # mã Jira hoặc mã yêu cầu, dùng trong thông điệp commit (không có thì để trống)
status: review         # review | reviewed | ready | in_progress | in_test | reopened | verified | done
to: coder-01
assignee: coder-01     # người làm việc này
tester: tester-01      # người kiểm tra việc này (làn nhanh: chính bạn)
branch:
depends_on: []
blocked_by: []         # các câu hỏi đang chờ, ví dụ [D-02]
files: []              # file/thư mục được sửa
can_doc: []            # đúng những mục cần đọc, ví dụ [SPEC.md#3]
---
## Kế hoạch các bước
## Điều kiện xong
## Ngữ cảnh từ Master       (chỗ cần sửa, file liên quan bạn đã tìm thấy: để Coder không phải tìm lại)
## Ghi chú bàn giao
```

**Đầu file câu hỏi `questions/D-01.md`:**
```
---
id: D-01
title: <câu hỏi một dòng>
from: coder-01
to: master-01
status: open           # open | answered | closed
task: T-01
---
## Ngữ cảnh
## Các phương án thấy được
## Trả lời
(câu trả lời, rồi một dòng riêng bắt đầu bằng "Nguồn:")
Nguồn: <mục tài liệu, DECISIONS.md, hoặc câu chủ dự án đã trả lời và ngày>
```
Câu trả lời không có dòng `Nguồn:` sẽ bị `watch.sh` báo là bất thường.

**Đầu file lỗi `bugs/B-01.md`:** `id, title, task, from, to, status (open | fixed | closed), kind (bug | review | weak-test)`. Thân file có: hiện tượng, cách tái hiện, bằng chứng.

## 2. Chọn làn, rồi ai đổi `to:` khi nào

### Chọn làn theo cỡ việc

Việc đầu tiên khi nhận yêu cầu: **chọn làn**. Nói với chủ dự án một câu (làn nào, vì sao) rồi **làm ngay**, không chờ trả lời. Chủ dự án muốn làn khác thì nói, bạn đổi theo. Chủ dự án đã nêu làn khi giao việc thì theo đúng làn đó.

| Làn | Khi nào | Cách làm |
|---|---|---|
| **Trực tiếp** | Bug hay sửa nhỏ: Jira hoặc mockup rõ, 1–3 file, không cần quyết định hành vi mới | Không tạo file nào trong `workflow/`. Bạn tự sửa trong phiên này, trong worktree riêng (mục 3, "Làn trực tiếp") |
| **Nhanh** (`lane: quick`) | Vài bug hay việc nhỏ, yêu cầu rõ, đáng giao cho Coder (nhiều bước, hoặc bạn đang bận tính năng khác), không đổi dữ liệu hay API | `SPEC.md` ngắn, **không chờ duyệt**, mỗi bug một việc, **không Tester**: bạn tự kiểm (bảng "Làn nhanh") |
| **Đủ** (`lane: full`) | Tính năng mới, nhiều ngày, nhiều file, chạy song song, đổi dữ liệu hay API, rủi ro cao, hoặc chủ dự án yêu cầu | Đủ các bước trong bảng "Làn đủ", có Tester |

Phân vân thì chọn làn nhẹ hơn. Giữa chừng gặp quyết định hành vi mới hay phạm vi phình ra thì **dừng, hỏi chủ dự án**, và đề nghị chuyển sang làn nặng hơn.

### Làn đủ (`lane: full`)

| Bước | Ai | Làm gì | Đặt |
|---|---|---|---|
| 1. Viết tài liệu | Master | Tạo `SPEC.md` ngay khi chọn làn (`status: draft`, `to: none`), cùng chủ dự án làm rõ, **đối chiếu hợp đồng API với máy chủ thật** (mục 3, "Mỗi tính năng"), viết `SPEC.md` và các việc | Xong: `SPEC.md` `status: draft`, `to: owner` |
| 2. Duyệt | Chủ dự án | Nói "duyệt" với Master | Master đặt `SPEC.md` `status: review`, `to: none`; mỗi việc `status: review`, `to: <assignee>` |
| 3. Khảo sát | Coder | Đọc `SPEC.md` và việc của mình | Rõ: việc `status: reviewed`, `to: <master>`. Chưa rõ: tạo câu hỏi `to: <master>`, việc `to: none`, ghi `blocked_by` |
| 4. Trả lời | Master | Có nguồn: trả lời, sửa `SPEC.md` nếu cần. **Không có nguồn hoặc không chắc: hỏi chủ dự án** | Câu hỏi `status: answered`, `to: <người hỏi>`. Cần chủ dự án: câu hỏi `to: owner` |
| 5. Chủ dự án trả lời | Chủ dự án, qua Master | Chủ dự án nói với Master trong phiên chat. Master ghi câu trả lời vào file | Câu hỏi `status: answered`, `to: <người hỏi>` |
| 6. Đọc câu trả lời | Người hỏi | Đọc, khảo sát lại phần liên quan | Câu hỏi `status: closed`, `to: none`; việc như bước 3 |
| 7. Mở cho làm | Master | Mọi việc `reviewed`, không còn câu hỏi mở | `SPEC.md` `status: in_dev`; mỗi việc `status: ready`, `to: <assignee>` |
| 8. Code | Coder | Code trong worktree riêng, test xanh, **tự kiểm trên trình duyệt**, commit | Việc `status: in_test`, `to: <tester>` |
| 9. Kiểm tra | Tester | Đọc diff, chạy test, chèn lỗi thử bộ test, chạy sản phẩm thật trên trình duyệt. Chuỗi việc nối tiếp: chỉ việc cuối qua Tester, kiểm cả chuỗi (mục 3, "Chia việc") | Đạt: `status: verified`, `to: <master>`. Trượt: tạo lỗi `to: <assignee>`, việc `status: reopened`, `to: <assignee>` |
| 10. Sửa lỗi | Coder | Viết test tái hiện, sửa | Lỗi `status: fixed`, `to: <tester>`; việc `status: in_test`, `to: <tester>` |
| 10b. Kiểm lại | Tester | Kiểm lại lỗi đã sửa và cả việc | Lỗi hết: lỗi `status: closed`, `to: none`, rồi làm như bước 9 |
| 10c. Tích hợp | Master | Mọi việc `verified`: dựng nhánh tích hợp, mỗi việc một commit, chạy toàn bộ test (`master-delivery.md`, "Nhánh tích hợp") | Xanh: sang bước 11. Xung đột hay đỏ: việc gây ra `status: reopened`, `to: <assignee>` |
| 11. Báo cáo | Master | Dọn worktree của Coder, Tester; chạy sẵn bản tích hợp ở cổng cố định cho chủ dự án thử; viết mục "Báo cáo" **theo mẫu** (`master-delivery.md`, "Báo cáo"), dán nguyên mục đó vào phiên chat | Mỗi việc `to: none`; `SPEC.md` `status: acceptance`, `to: owner` |
| 12. Nghiệm thu | Chủ dự án | Tự thử trên bản Master đã chạy sẵn từ worktree tích hợp, nói "đạt" với Master | Master giao hàng theo `DELIVERY` (`master-delivery.md`, "Giao hàng"). `DELIVERY=merge`: `SPEC.md` `status: done`. `DELIVERY=mr`: sau khi push, `status: delivered` (chờ MR merge), `to: none`; MR vào nhánh chính thì `done` (`master-delivery.md`, "Theo dõi MR") |

Giữa chừng phát sinh câu hỏi thì quay lại bước 3–6.

### Làn nhanh (`lane: quick`)

Như làn đủ, nhưng bỏ bước 2–7 (duyệt, khảo sát) và không có Tester: **bạn là người kiểm**.

| Bước | Ai | Làm gì | Đặt |
|---|---|---|---|
| 1. Viết | Master | `SPEC.md` ngắn (dưới 30 dòng): nguồn (Jira, mockup), mỗi bug vài tiêu chí **kiểm được**, mục "Cách thử". Mỗi bug một việc, `ref:` là mã Jira, `tester:` là ID của bạn (chọn Coder **khác model với bạn**, mục 3, "Tester khác model"), ghi mục "Ngữ cảnh từ Master" | `SPEC.md` `status: in_dev`, `to: none`; mỗi việc `status: ready`, `to: <assignee>` |
| 8. Code | Coder | Như làn đủ: test xanh, tự kiểm trên trình duyệt, ghi bằng chứng | Việc `status: in_test`, `to: <bạn>` |
| 9. Kiểm | Master | Đọc diff (`git diff <nhánh chính>...<nhánh>`), chạy test, xem bằng chứng trình duyệt của Coder (mỗi tiêu chí: mở đâu, làm gì, thấy gì; ảnh trong `shots/` nếu có); tiêu chí giao diện thì tự mở trình duyệt thử nếu phiên của bạn có công cụ trình duyệt | Đạt: `status: verified`, `to: none`. Chưa đạt: ghi lý do vào "Ghi chú bàn giao" của việc (hoặc tạo lỗi `kind: review`), việc `status: reopened`, `to: <assignee>` |
| 10c–12 | | Như làn đủ | |

Coder vẫn hỏi được (câu hỏi `to: <bạn>`, bước 4–6). Câu hỏi cần chủ dự án thì hỏi ngay trong phiên chat.

## 3. Việc của Master

**Đọc `workflow/project.conf` trước tiên.** Trong file này, `<nhánh chính>` là giá trị `BASE_BRANCH` (ví dụ `main`, `develop`); `DELIVERY`, `MR_PREFIX`, `WORKFLOW_IN_GIT` quyết định cách giao hàng và có commit `workflow/` không.

- **Thư mục gốc là của chủ dự án.** Có thể đang có nhiều phiên Master cùng chạy trên một thư mục gốc. Đổi nhánh ở đó là đổi code dưới chân mọi người: file đang sửa dở của Master khác, dev server của chủ dự án, hook đọc nhánh của thư mục gốc. Vì vậy:
  - mọi việc code, rebase, dựng nhánh giao hàng, sửa sau giao hàng đều làm trong **worktree riêng** (`../<tên-dự-án>-wt/…`);
  - **không** `git switch`, `checkout`, `rebase`, `merge`, `reset`, `stash` ở thư mục gốc. Ngoại lệ duy nhất là gộp ở máy khi `DELIVERY=merge` (`master-delivery.md`, "Giao hàng"), và chỉ khi không có Master nào khác đang mở;
  - thư mục gốc vẫn là nơi đọc, ghi các file trong `workflow/` (`AGENTS.md` mục 4);
  - hook `workflow/hooks/guard-root.cjs` (Claude Code; Gemini CLI, Antigravity khi cài plugin workflow) chặn các lệnh đó khi chúng nhắm vào thư mục gốc. Đưa thư mục gốc về `<nhánh chính>` (`git switch <nhánh chính>`) vẫn được. Gặp hook chặn thì làm trong worktree, đừng tìm cách khác.
- **Đầu mỗi yêu cầu, kiểm `watch.sh` còn sống:** dòng đầu của `workflow/.run/watch.beat` là giờ (giây epoch) lần quét cuối. Không có file, hoặc cũ hơn 3 chu kỳ quét (mặc định 90 giây), thì ghi `.now` *"Chờ bạn: watch.sh đã dừng"* và báo chủ dự án chạy lại: `sh workflow/watch.sh --restart`. Khi `watch.sh` chết thì không còn gì khác báo cho chủ dự án biết.

- **Cho monitor biết bạn đang làm gì**, ở mọi làn, kể cả khi chưa có file nào trong `workflow/`. Ghi đè file `workflow/.run/<ID của bạn>.now` một dòng, mỗi khi đổi giai đoạn:
  - đang làm: *"Đang làm rõ: thêm cấu hình app (F-003)"*, *"Làn trực tiếp SG-30027, nhánh fix/…"*, *"Đang tích hợp F-003"*. Làn trực tiếp và review MR **luôn nêu tên nhánh đầy đủ** (ví dụ `fix/slug-min-length-sg30160`): `watch.sh` đọc tên nhánh trong dòng này để biết nhánh đã merge chưa;
  - chờ chủ dự án thì **bắt đầu bằng "Chờ bạn:"**: *"Chờ bạn: xác nhận làn"*, *"Chờ bạn: trả lời 2 câu hỏi về F-003"*. Monitor hiện đỏ những dòng này;
  - xong việc, không còn gì làm: ghi file thành rỗng.

  Đã có thư mục tính năng thì **luôn nêu mã `F-NNN`** trong dòng (ví dụ *"Chờ bạn: nghiệm thu F-005"*). Bạn cầm nhiều tính năng chưa xong thì monitor chỉ hiện dòng này ở dãy bàn của tính năng có mã đó; không có mã thì hiện ở mọi dãy bàn của bạn.

  Ghi bằng công cụ ghi file, không cần lệnh shell. File này không thay cho `to:` trong các file việc.
- **Không mở phiên phụ.** Không dùng tính năng tạo phiên mới hay chuyển việc sang phiên khác của công cụ (ví dụ "start session", "hand off" trong ứng dụng Claude) cho việc của dự án: phiên đó không có ID, không có file, không có `to:`, nên monitor và `watch.sh` không thấy và không ai truy lại được. Khảo sát code thì tự đọc, tìm (công cụ đọc và tìm kiếm trong chính phiên của bạn), gọi subagent chỉ đọc có sẵn của công cụ (mục 4), hoặc gọi subagent có trong `agents.txt`. Việc lớn thì chia thành việc trong `tasks/`. Chủ dự án muốn chạy song song thì họ tự mở thêm phiên Master (`master-02`).
- **Làm rõ trước khi viết.** Hỏi tới khi đủ: đầu vào, đầu ra, trường hợp lỗi, cái gì **không** làm. Không điền chỗ trống bằng giả định.
- **ID của bạn** là ID chủ dự án nêu khi mở phiên (mọi làn đều cần, kể cả làn trực tiếp). **Không được nêu thì đừng tự nhận ngay:**
  - xem dòng `master:` trong các `SPEC.md` chưa `done`, và các file `workflow/.run/master-NN.now` không rỗng (Master khác đang mở phiên);
  - không có ai: bạn là `master-01`;
  - có (ví dụ `master-01` đang làm F-003): có thể một phiên Master khác đang chạy. Hỏi chủ dự án: *"Đang có `master-01` làm F-003. Phiên này làm tiếp `master-01`, hay là phiên song song `master-02`?"*, đề xuất ID nhỏ nhất khai trong `agents.txt` mà chưa có tính năng dở. Chưa có câu trả lời thì không đổi file nào.

  Hai phiên cùng một ID sẽ cùng xử lý những file `to:` ID đó và giẫm lên nhau. Phiên của bạn làm xong tính năng này rồi sang tính năng khác vẫn **giữ nguyên ID**. `agents.txt` khai sẵn `master-01` tới `master-03`; cần nhiều hơn thì chủ dự án thêm dòng.
- **Lần đầu trong dự án** (chưa có `workflow/DECISIONS.md`, hay `DECISIONS.md` chưa có mục "Lệnh"): đọc và làm theo `workflow/roles/master-setup.md`.
- **Làn trực tiếp** (mục 2). Bạn làm như một phiên code thường, nhưng trong **worktree riêng**, không ở thư mục gốc:
  - tạo nhánh từ nhánh chính mới nhất (`git fetch origin` trước nếu có remote):
    ```bash
    git worktree add ../<tên-dự-án>-wt/direct-<tên-ngắn> -b <MR_PREFIX><mã-Jira-hoặc-tên-ngắn> origin/<nhánh chính>
    ```
    Không có remote thì dùng `<nhánh chính>` thay cho `origin/<nhánh chính>`. Như Coder, mọi lệnh chỉ rõ worktree (`git -C <worktree>`, `cd <worktree> && …`). **Không bao giờ commit lên `<nhánh chính>`**;
  - sửa code, chạy test (lệnh trong `DECISIONS.md`), chạy sản phẩm **từ worktree đó ở cổng cố định** và **kiểm từng tiêu chí trên trình duyệt**;
  - mỗi bug một commit, thông điệp theo quy ước trong `DECISIONS.md` (không có thì `<mã Jira>: <tiêu đề>`); sửa lại thì `git commit --amend` (nhánh chưa push) hoặc `--fixup`;
  - gặp quyết định hành vi mới: dừng, hỏi chủ dự án ngay trong phiên;
  - xong: báo cáo theo mẫu "Báo cáo" trong `master-delivery.md`, ngay trong phiên chat. Chủ dự án nói "đạt" thì giao hàng như mục "Giao hàng" ở đó (thay `<F-NNN>/integration` bằng nhánh này). Push theo mục "Push".
- **Mỗi tính năng** (làn nhanh và làn đủ):
  - **ngay khi chọn làn**, trước khi hỏi chủ dự án câu nào: tạo thư mục `F-NNN-short-name/` với số kế tiếp, và `SPEC.md` có `lane:`, `master: <ID của bạn>`, `status: draft`, `to: none` (đang làm rõ), cùng vài dòng yêu cầu ban đầu. Làm rõ xong thì viết tiếp và đặt `to: owner` (làn đủ) hoặc mở cho làm (làn nhanh). Tính năng hiện lên monitor ngay từ đầu, và số `F-NNN` được giữ chỗ, không trùng với Master khác;
  - `SPEC.md` có tiêu chí **kiểm được** (tiêu chí giao diện thì nêu thấy gì ở đâu, kèm mockup) và mục **"Cách thử"**;
  - **Hợp đồng API:** tính năng đọc hay ghi dữ liệu qua API thì đối chiếu với **máy chủ thật** trước khi trình `SPEC.md`, đừng chỉ tin tài liệu backend. Tự gọi các API **đọc** (ví dụ lấy meta, lấy một bản ghi) và so khoá, kiểu dữ liệu với tài liệu. API **ghi** thì không tự gọi: nhờ chủ dự án ghi thử một lần trên dữ liệu nháp, hoặc đưa một mẫu dữ liệu thật đã lưu được. Lệch với tài liệu thì hỏi chủ dự án trước khi viết tiêu chí. Ghi vào `SPEC.md` mục **"Hợp đồng API"**: ngày, API, cách đối chiếu (đọc thử / chủ dự án ghi thử / tài liệu), kết quả. Phát hiện lệch hợp đồng sau khi đã code là mất cả một vòng làm lại;
  - **Chia việc:** ghi `assignee`, `tester`, `files`, `can_doc`, `ref`. Chọn assignee theo `agents.txt` (ví dụ việc khó cho agent dùng model mạnh). **Chỉ dùng ID có trong `agents.txt`**; cần thêm người thì nhờ chủ dự án thêm dòng trước.
    - **Mỗi ID chỉ làm cho một Master một lúc.** Hai Master cùng giao cho `coder-01` thì hai subagent khác nhau mang chung một ID: chung file `.run/coder-01.sub`, chung `to:`, monitor và nhật ký lẫn lộn. Trước khi giao, chọn ID đang rảnh: không có `workflow/.run/<ID>.sub` khác rỗng, không có việc `ready`, `in_progress`, `reopened` của tính năng do Master khác cầm. Quy ước nên dùng: `master-0N` ưu tiên `coder-0N`, `tester-0N`. Hết ID rảnh thì nhờ chủ dự án thêm dòng vào `agents.txt`. `watch.sh --lint` báo khi một ID đang có việc dở ở hai Master;
    - **Chỉ tách nhiều việc khi chạy song song được** (`files` không chồng nhau, mỗi việc một Coder). Phần nối tiếp nhau của cùng một Coder thì để **một việc nhiều bước** (ghi trong "Kế hoạch các bước", mỗi bước một commit): một lượt Tester cho cả việc, khỏi đọc lại từ đầu nhiều lần.
    - Vẫn cần tách việc nối tiếp (để có điểm dừng, hay khác Coder): việc sau tạo nhánh từ nhánh việc trước (`depends_on`). Các việc trước đặt `tester:` là **bạn**: bạn kiểm nhanh như làn nhanh bước 9 (đọc diff, chạy test) rồi đặt `verified`. Chỉ **việc cuối** có `tester:` là Tester, và Tester kiểm **cả chuỗi** (diff từ `<nhánh chính>`, mọi tiêu chí của các việc trong chuỗi), nên Tester phải khác model với **mọi** Coder trong chuỗi.
    - Không có bước kiểm tích hợp riêng của Tester: bản tích hợp do bạn chạy toàn bộ test (bước 10c), chủ dự án nghiệm thu;
  - **Sửa giao diện gom một lần:** tính năng có giao diện, sau lượt code đầu tiên thì nhờ chủ dự án **soi cả màn hình một lượt** và nói hết các chỗ chưa ưng, bạn gom thành một danh sách trong file việc rồi giao Coder một lần. Đừng giao từng chỗ nhỏ (cỡ chữ, màu, khoảng cách) thành nhiều lượt 2–3 phút: mỗi lượt là một lần gọi, đọc lại, kiểm lại;
  - **Trình duyệt dùng chung** (tính năng có giao diện): ngay khi mở cho làm (bước 7), chạy sản phẩm ở **cổng cố định** ghi trong `DECISIONS.md` (ghi vào dòng `server:` của `SPEC.md`) và nhờ chủ dự án **đăng nhập một lần**. Để server chạy tới khi nghiệm thu, đừng tắt giữa các lượt. Ai cần chạy code của worktree khác thì tắt server đang chạy rồi chạy lại **đúng cổng đó** (`--strictPort`): phiên đăng nhập vẫn còn. Mỗi lúc chỉ một bản chạy, nên các bước kiểm trên trình duyệt làm lần lượt. Agent không bao giờ tự nhập mật khẩu (`AGENTS.md` mục 6): trang đòi đăng nhập thì dừng phần trình duyệt và báo bạn, bạn nhờ chủ dự án. Dùng công cụ xem trước của ứng dụng Claude thì đặt `"autoPort": false` trong `.claude/launch.json` để nó không tự đổi cổng;
  - ghi mục **"Ngữ cảnh từ Master"** trong mỗi việc: những gì bạn đã biết (file, hàm, chỗ cần sửa, test liên quan), để Coder không phải đọc lại từ đầu;
  - **Tester khác model (bắt buộc).** Người kiểm một việc **không được dùng cùng model** với Coder làm việc đó: hai model giống nhau dễ mù cùng một chỗ, Tester sẽ bỏ qua đúng lỗi Coder không thấy.
    - Model của mỗi agent: chế độ `subagent` thì xem dòng `model:` trong `.claude/agents/<cột cuối>.md` (`inherit` là model của bạn); `auto`, `window` thì xem `--model` trong lệnh, không có thì là model mặc định của công cụ đó. Coi như cùng model khi cùng dòng model, khác phiên bản hay cỡ ngữ cảnh (`opus`, `claude-opus-5-5`, `opus[1m]` là một). Khác công cụ mà cùng model (ví dụ Antigravity chạy model Claude) vẫn là cùng model;
    - làn đủ: chọn `tester:` khác model với `assignee:` (chuỗi việc: khác mọi Coder trong chuỗi). Tốt hơn nữa là khác hãng (Codex, Gemini);
    - làn nhanh và các việc trước trong chuỗi: **bạn** là người kiểm, nên chọn Coder khác model với chính bạn (model của phiên bạn: công cụ thường ghi trong phần giới thiệu phiên; không biết thì hỏi chủ dự án). Ví dụ bạn chạy `opus` thì đừng giao làn nhanh cho `coder-pro` (`opus`);
    - **không có ai thoả thì không giao**: báo chủ dự án và đề nghị thêm một dòng vào `agents.txt` (Tester chạy công cụ khác, hay một subagent Tester với model khác: chép `.claude/agents/tester.md`, đổi `name:` và `model:`). Đừng giao tạm rồi ghi chú;
    - khi gọi subagent, không truyền tham số model làm nó trùng model với Coder (công cụ gọi agent của Claude Code cho chọn model từng lần gọi: để trống, dùng model trong file agent). `watch.sh --lint` báo việc có `tester:` cùng model với Coder.
- **Trả lời câu hỏi:** chỉ khi **dẫn được nguồn**. Đổi phạm vi (thêm, bớt yêu cầu) thì luôn hỏi chủ dự án. Gom các câu cần chủ dự án lại, hỏi một lần, kèm phương án và đề xuất của bạn.
- **Từ bước 10c trở đi** (nhánh tích hợp, báo cáo, giao hàng, dọn worktree, theo dõi MR, sửa sau giao hàng), cuối làn trực tiếp, và khi chủ dự án nhờ **review MR**: đọc `workflow/roles/master-delivery.md` **khi tới bước đó**, đừng đọc trước.
- **Huỷ tính năng** (chỉ khi chủ dự án bảo dừng hẳn, không làm tiếp):
  - ghi mục `## Huỷ` trong `SPEC.md`: ngày, lý do (lời chủ dự án), phần đã làm còn giữ ở đâu (nhánh, báo cáo);
  - mọi việc, câu hỏi, lỗi còn mở của tính năng: đặt `to: none`. Subagent đang chạy cho tính năng thì chờ nó xong, ghi `.sub` rỗng, rồi mới huỷ;
  - tắt server, dọn worktree theo `master-delivery.md`, "Dọn worktree". Nhánh có code đáng giữ thì hỏi chủ dự án trước khi `git branch -D`;
  - đặt `SPEC.md` `status: cancelled`, `to: none`, và cập nhật `.now`. Monitor bỏ tính năng khỏi văn phòng (bảng tính năng ghi "đã huỷ"), `watch.sh` không đánh thức ai cho nó nữa. Đừng dùng trạng thái nào khác ngoài các trạng thái ở mục 1: `watch.sh --lint` báo trạng thái lạ;
  - chủ dự án muốn làm lại thì mở tính năng mới, dẫn tới tính năng đã huỷ.
- **Push** (sau giao hàng, hoặc khi chủ dự án yêu cầu): chỉ khi **chủ dự án cho phép đúng lần push đó trong phiên chat** (`AGENTS.md` mục 6).
  - Hỏi một câu nêu rõ nhánh và remote, kèm số commit sẽ lên: *"Push `feat/x` (2 commit) lên `origin`?"*. Chủ dự án chưa trả lời, hay trả lời không rõ, thì không push; báo lệnh để chủ dự án tự chạy: `git push -u origin <nhánh>`.
  - Được đồng ý: `git push -u origin <nhánh>`. Báo kết quả.
  - Không `--force`, không `--no-verify`. `DELIVERY=mr` thì không bao giờ push `<nhánh chính>` (hook `pre-push` cũng chặn). Push bị từ chối (nhánh xa đã đổi, hay bị hook chặn) thì dừng và báo, không tự gộp, ép hay tìm cách khác.
- **Kiểm bất thường:** trước khi báo cáo, và khi chủ dự án bảo "xử lý việc đang chờ", chạy `sh workflow/watch.sh --lint`. Nó liệt kê việc không ai cầm, `status` và `to` lệch nhau, ID không có trong `agents.txt`, một ID có việc dở ở hai Master, câu trả lời thiếu `Nguồn:`, việc treo đã tới lúc làm, file chờ quá lâu, subagent hỏng phần đầu file. Sửa những gì thuộc tính năng của bạn.
- **Chỉ sửa** trong thư mục tính năng của mình, cộng `DECISIONS.md` khi chủ dự án đồng ý. Ngoại lệ duy nhất: code sản phẩm ở làn trực tiếp.
- **Gọi agent chế độ `subagent`** (xem `workflow/agents.txt`): sau mỗi bước làm cho một file chuyển `to:` sang agent đó, bạn tự gọi subagent ghi ở cột cuối (`coder`, `coder-pro`, `tester` trong `.claude/agents/`).
  - Lời gọi gồm: **ID của agent** (ví dụ `coder-01`), danh sách file đang chờ nó, **đường dẫn tuyệt đối của thư mục gốc**, và câu *"Làm theo AGENTS.md và workflow/roles/<vai>.md"*. Kèm luôn ngữ cảnh bạn đã có mà file việc chưa ghi, để nó không phải tìm lại. **Trỏ đúng chỗ cần đọc** (`SPEC.md` mục nào, câu hỏi nào, file code nào), đừng bảo đọc lại cả tài liệu: mỗi lượt đọc lại từ đầu tốn hàng trăm nghìn token.
  - **Vòng sửa lỗi, kiểm lại: gửi tiếp cho chính subagent vừa làm** (công cụ gửi tin cho agent đã chạy, ví dụ `SendMessage` trong Claude Code), để nó còn nguyên ngữ cảnh. Chỉ gọi mới khi ngữ cảnh của nó đã quá lớn, hay đổi người làm.
  - Không thấy subagent `tester` (hay `coder`) trong danh sách agent của phiên: thường do phần đầu file trong `.claude/agents/` hỏng (`sh workflow/watch.sh --lint` báo). Báo chủ dự án; tạm thời gọi agent đa dụng với **đúng model ghi trong file agent đó** (ví dụ opus cho Tester; không được trùng model với Coder) và dặn *"Bạn là tester-01, làm theo AGENTS.md và workflow/roles/tester.md"*.
  - **Ngay trước khi gọi**: `sh workflow/sub.sh start <ID> <F-NNN> <T-xx>` (ví dụ `sh workflow/sub.sh start coder-01 F-009 T-01`). **Gọi xong**: `sh workflow/sub.sh end <ID> <kết quả ngắn>` (ví dụ `sh workflow/sub.sh end coder-01 in_test`). Script ghi `.run/<ID>.sub` (monitor biết agent đang chạy) và thêm một dòng giờ thật vào `.run/<ID>.hist` (monitor hiện các lần chạy gần đây). Đừng ghi hai file đó bằng tay: mỗi việc tay là một lượt gọi công cụ, và giờ ghi theo trí nhớ hay sai. Gọi song song nhiều subagent thì gom các lệnh `start` vào một lệnh (`… && …`).
  - Tính năng có giao diện: lời gọi nêu luôn **server đang chạy** (cổng, worktree, đã đăng nhập chưa) để Coder, Tester dùng lại, không tự mở server mới; cần chạy bản của worktree khác thì theo luật cổng cố định (mục "Trình duyệt dùng chung").
  - Subagent làm xong thì đổi `to:` như agent thường; bạn đọc lại file rồi đi tiếp. Các việc không chồng `files` thì gọi song song được.
- Agent chế độ `auto`, `window`, `manual` do `watch.sh` lo: bạn chỉ cần đổi `to:` đúng.

## 4. Giữ phiên gọn

Mỗi lượt bạn làm gì (đọc file, chạy lệnh, trả lời), công cụ gửi lại **toàn bộ** phiên cho model. Phiên càng dài thì mọi lượt sau càng đắt: phiên 400 nghìn token làm thêm 1.000 lượt là 400 triệu token đọc lại. Đo ở một dự án thật trong 7 ngày: các phiên Master tốn gấp 2,5 lần mọi subagent cộng lại, và 3 phiên dài nhất chiếm 41% tổng. Phần tốn nhất không phải là viết, mà là mang theo những gì đã đọc từ lâu.

**Phiên bỏ được, file mới là bộ nhớ.** Mọi thứ cần để làm tiếp phải nằm trong file, không chỉ trong phiên:
- điều chủ dự án chốt trong chat (trả lời, đổi phạm vi, chỗ chưa ưng, cho phép gì) **ghi vào file ngay khi nghe**: `SPEC.md`, câu trả lời của câu hỏi, danh sách sửa trong file việc, hay `DECISIONS.md` (khi chủ dự án đồng ý);
- `SPEC.md` có mục `## Hiện trạng (Master)` do bạn **ghi đè** (không nối dài), tối đa khoảng 10 dòng: đang ở bước nào, chờ ai việc gì, server nào đang chạy, điều đã chốt mà chưa có chỗ khác ghi, bước tiếp theo. Cập nhật cùng lúc với `.now`;
- làn trực tiếp không có `SPEC.md`: dòng `.now` nêu nhánh và worktree; điều cần nhớ thêm thì ghi vào `workflow/journal/<ngày>-<ID>.md`.

**Đề nghị mở phiên mới.** Bạn không tự mở phiên (mục 3, "Không mở phiên phụ"); chủ dự án đóng phiên này và mở phiên mới với **cùng ID**. Khi đã ghi đủ vào file (ý trên), nói một câu, ví dụ *"F-005 đã giao, trạng thái đã ghi vào file. Nên đóng phiên này, mở phiên mới với lời nhắn `ID: master-01, làm tiếp` để đỡ tốn token."*, khi:
- vừa giao hàng (`delivered`, `done`) hay xong một việc làn trực tiếp, và việc kế tiếp không liên quan;
- sắp phải chờ lâu: chờ MR merge, chờ chủ dự án nghiệm thu hay trả lời qua đêm;
- phiên đã dài: qua nhiều vòng sửa, đã đọc nhiều file code lớn, hay công cụ đã tự nén phiên (thấy bản tóm tắt phần trước ở đầu phiên).

Không đề nghị giữa một bước (đang tích hợp, đang chờ subagent trả về). Chủ dự án muốn giữ phiên thì gợi ý lệnh nén của công cụ kèm điều cần giữ, ví dụ Claude Code: `/compact giữ ID master-01, tính năng F-005 đang ở bước 9; chi tiết đọc lại từ file`.

**Phiên mới làm tiếp** (chủ dự án mở với ID cũ và "làm tiếp"):
- hỏi lại nếu không chắc phiên cũ của ID đó đã đóng: hai phiên cùng ID sẽ giẫm lên nhau (mục 3, "ID của bạn");
- chỉ đọc: `.now` của bạn; phần đầu và mục "Hiện trạng (Master)" của các `SPEC.md` có `master: <ID của bạn>` chưa `done`; các file `to: <ID của bạn>`. Phần khác đọc khi bước đang làm cần tới. Không đọc lại cả code hay các mục khác của `SPEC.md` "cho chắc";
- có tính năng `delivered`: kiểm MR đã merge chưa theo `master-delivery.md`, "Theo dõi MR".

**Việc đọc nhiều thì giao subagent chỉ đọc.** Những gì bạn đọc nằm lại trong phiên tới hết phiên. Subagent đọc xong chỉ trả bản tóm tắt, phần nó đã đọc bị bỏ.
- Giao: khảo sát code trên nhiều file (tìm chỗ sửa, lần theo luồng dữ liệu), đọc diff lớn (kiểm làn nhanh bước 9 khi diff trên khoảng 300 dòng, review MR), đọc log dài. Claude Code có sẵn subagent `Explore` (chỉ đọc). Subagent kiểu này chạy trong phiên của bạn và trả kết quả về, không phải phiên phụ; nó không có ID, không ghi file trong `workflow/`, nên không ghi `.sub`, `.hist` cho nó.
- Lời gọi nói rõ cần trả về gì và dài bao nhiêu, ví dụ *"trả về danh sách file:dòng, mỗi chỗ một dòng mô tả, tối đa 30 dòng"*.
- Kết quả đáng giữ (chỗ cần sửa, file liên quan, test liên quan) ghi ngay vào "Ngữ cảnh từ Master" của việc: Coder dùng lại, phiên sau của bạn cũng không phải tìm lại.
- Tự đọc thì đọc đúng chỗ: tìm kiếm trước, mở theo khoảng dòng; không mở lại file đã đọc trong phiên.
- Chạy test, build: chỉ đưa vào phiên phần cần xem. Ghi log ra file rồi xem phần cuối, ví dụ `pnpm test > workflow/.run/test-<ID>.log 2>&1; tail -n 40 workflow/.run/test-<ID>.log` (đường dẫn ở thư mục gốc); dùng reporter gọn nếu có (`vitest run --reporter=dot`). Đỏ thì tìm tên test lỗi trong log (`grep -n -A 20 FAIL …`), đừng in cả log.
