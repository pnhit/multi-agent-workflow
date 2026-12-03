# Cách hoạt động

## 1. Bài toán

Tôi là developer. Tôi muốn giao việc cho nhiều AI agent, nhưng:
- tôi **chỉ nói chuyện với một agent: Master**;
- Master cùng tôi làm rõ yêu cầu, rồi giao cho các agent khác (Coder, Tester). Các agent này có thể dùng **bất kỳ AI nào**;
- không agent nào tự đoán khi chưa rõ;
- tôi là người quyết định cuối: tính năng xong hay chưa, có push hay không.

## 2. Các vai và cách chúng trao đổi

```
                 ┌─────────────┐
                 │     BẠN     │   chỉ chat với Master · nghiệm thu · push
                 └──────┬──────┘
                        │ chat
                 ┌──────▼──────┐
                 │   MASTER    │   làm rõ, viết tài liệu, chia việc,
                 └──────┬──────┘   trả lời câu hỏi, gộp code
                        │ đọc / ghi file
  ┌─────────────────────▼──────────────────────┐
  │  "Bảng tin" chung: workflow/F-001-…/       │
  │  SPEC.md · tasks/ · questions/ · bugs/     │
  │  mỗi file có dòng  to: <ai đang phải làm>  │
  └─────────▲──────────────────────────▲───────┘
            │ đọc / ghi file           │ đọc / ghi file
      ┌─────┴─────┐              ┌─────┴─────┐
      │   CODER   │              │  TESTER   │   AI bất kỳ: Claude, Codex,
      └─────▲─────┘              └─────▲─────┘   Gemini, Antigravity…
            │ đánh thức                │ đánh thức (hoặc báo bạn)
  ┌─────────┴──────────────────────────┴───────┐
  │  watch.sh: quét file, ai có việc thì gọi   │   không tốn token khi rảnh
  └────────────────────────────────────────────┘
```

**Quy tắc cốt lõi:** mỗi file cần ai đó làm gì đều có dòng **`to:`** ghi tên người đang phải làm. Làm xong phần của mình thì **đổi `to:` sang người kế tiếp**.

**Script `watch.sh`** quét các file đó vài chục giây một lần:
- **Không tốn token**, vì chỉ là script đọc file.
- File chờ một agent chế độ **`subagent`**: script không làm gì, vì **Master tự gọi** agent đó ngay trong phiên chat. Đây là chế độ mặc định, chỉ cần ứng dụng Claude desktop.
- File chờ một agent chế độ **`auto`** (Claude Code, Antigravity, Codex, Gemini dòng lệnh): script mở cho agent đó một phiên mới **chạy ngầm**, kèm danh sách file cần xử lý.
- File chờ một agent chế độ **`window`**: script **mở một cửa sổ terminal mới**, chạy công cụ ở dạng tương tác với lời nhắn gửi sẵn. Bạn thấy agent làm gì và xen vào được.
- File chờ một agent **đánh thức tay** (`manual`, ví dụ ứng dụng Antigravity) hoặc chờ **bạn**: script báo lên màn hình và qua Telegram, chép sẵn lời nhắn vào clipboard.
- Sinh **`STATUS.md`**: bảng ai đang làm gì, ai đang chờ gì.

## 3. Một tính năng đi từ đầu đến cuối

**Trước hết Master chọn làn theo cỡ việc**, nói với bạn một câu rồi làm ngay. Bạn muốn làn khác thì nói.

| Làn | Khi nào | Đi thế nào |
|---|---|---|
| **Trực tiếp** | Bug nhỏ, Jira hoặc mockup rõ, 1–3 file | Master tự sửa trên nhánh riêng, tự kiểm trên trình duyệt, báo cáo nhánh, file, lệnh xem diff. Không tạo file trong `workflow/` |
| **Nhanh** | Vài bug hay việc nhỏ, rõ yêu cầu, nên giao cho Coder | `SPEC.md` ngắn, không chờ duyệt, mỗi bug một việc. Coder code và tự kiểm trên trình duyệt; **Master kiểm thay Tester** |
| **Đủ** | Tính năng mới, nhiều file, chạy song song, rủi ro cao | Đủ các bước dưới đây, có Tester |

Làn đủ:

```
① Bạn + Master làm rõ yêu cầu → Master đối chiếu API với máy chủ thật (nếu có), viết SPEC.md,
   chia việc (chỉ tách việc khi chạy song song được) → bạn nói "duyệt"
② Master giao việc (to: coder-01) → Master gọi Coder (hoặc watch.sh đánh thức) → Coder KHẢO SÁT
③ Chưa rõ → Coder ghi câu hỏi (to: master-01) → Master trả lời nếu có nguồn;
   KHÔNG chắc → câu hỏi chuyển sang to: owner → watch.sh báo bạn → bạn bàn với Master, chốt
④ Rõ hết → Master mở cho làm, chạy sản phẩm ở cổng cố định, bạn đăng nhập một lần
   → Coder code, test cả module, tự chèn lỗi, tự kiểm trên trình duyệt
   → to: tester-01 → Tester kiểm tra: đọc diff, chạy test, chèn lỗi thử bộ test (tối đa ~5 ca),
   chạy sản phẩm trên trình duyệt   ⇄ có lỗi thì to: coder-01 để sửa (Master gửi tiếp cho đúng agent đó)
⑤ Mọi việc đạt → Master gom mỗi việc thành MỘT commit trên nhánh tích hợp F-001/integration,
   chạy toàn bộ test → viết báo cáo: nhánh, file đã đổi, lệnh xem diff, lệnh chạy test, cách thử
   → to: owner → watch.sh báo bạn
⑥ Bạn thử trên bản Master chạy sẵn từ worktree tích hợp → "đạt": Master đưa vào nhánh chính
   (hoặc tạo nhánh feat/… để bạn mở MR, tuỳ workflow/project.conf) → push: bạn tự push, hoặc cho phép Master push
   → MR: tính năng "đã giao, chờ merge" tới khi MR vào nhánh chính thì "xong"   /   "chưa đạt": quay lại ④
```

**Bạn chỉ phải quyết định 3 lần cho mỗi tính năng:**
1. bàn yêu cầu và nói "duyệt";
2. trả lời những câu Master không chắc;
3. nghiệm thu và push.

Ngoài ra, khi `watch.sh` báo có việc chờ Master (trên monitor và qua Telegram), bạn nói với Master một câu *"Xử lý việc đang chờ"*. Lý do: Master là phiên bạn đang chat, nên không ai khác đánh thức nó được. Coder, Tester thì chạy được khi bạn vắng mặt (chế độ `auto`, xem `SETUP.md` bước 4).

## 4. Mười bốn yêu cầu và cách đáp ứng

| # | Yêu cầu | Cách đáp ứng |
|---|---|---|
| 1 | Master cùng tôi làm rõ, viết tài liệu, chia việc cho cấp 2 | Master hỏi tới khi đủ, viết `SPEC.md` (tiêu chí kiểm được, mục "Cách thử") và các file việc nhỏ |
| 2 | Cấp 2 khảo sát, hỏi chỗ chưa rõ; Master giải quyết; không chắc thì hỏi tôi | Bước ② ③. Mỗi câu hỏi là một file `questions/D-NN.md`, chuyển qua lại bằng `to:` |
| 3 | Rõ mới code; test lỗi thì Coder sửa; đạt thì báo Master, Master báo tôi; tôi quyết và push | Bước ④ ⑤ ⑥. Chỉ Master được push, và chỉ khi bạn bảo trong phiên chat. Coder, Tester không bao giờ push. Khi team gộp code qua MR (`DELIVERY=mr`), hook git `pre-push` chặn mọi người push thẳng lên nhánh chính, với mọi công cụ AI. Push nhánh khác thì dùng `git push` bình thường |
| 4, 11 | Theo dõi mọi agent: trạng thái, việc đang làm | **Trang monitor local** (`sh workflow/watch.sh` mở kèm): văn phòng pixel, mỗi tính năng một dãy bàn (mục 6, chi tiết ở `MONITOR.md`). Thêm `workflow/STATUS.md` dạng bảng |
| 5, 12 | Thông báo qua Telegram, chỉ một chiều | `watch.sh` gọi `notify.sh` khi có việc chờ bạn (kể cả khi Master ghi "Chờ bạn" trong phiên chat) hoặc chờ một agent đánh thức tay. Tin ngắn, có tên dự án, mỗi việc chỉ báo một lần. Bot chỉ gửi, không nhận lệnh |
| 6 | Không tự quyết theo phán đoán | Mọi câu trả lời phải kèm **nguồn**. Không có nguồn thì chuyển `to: owner` |
| 7 | Mỗi vai có skill riêng | Luật riêng cho từng vai trong `AGENTS.md`. Với Claude Code có thêm file vai trong `.claude/agents/`; skill dùng chung có thể đặt thêm trong `.claude/skills/` |
| 8 | Lưu phiên, agent lỗi thì agent khác làm tiếp | Mọi trạng thái nằm trong file (`to:`, `status:`, bàn giao) và trong commit. Mỗi lần đánh thức là một phiên mới, đọc file là làm tiếp được |
| 9 | Tối ưu context và token | Mục 5 |
| 10 | Tôi chỉ làm việc với Master | Đúng. Các agent khác do Master gọi (chế độ `subagent`) hoặc do `watch.sh` đánh thức (chế độ `auto`); bạn không chat với họ |
| 13 | Chọn AI và model cho từng agent | Mỗi agent một dòng trong `workflow/agents.txt`: chế độ (`subagent`, `auto`, `window`, `manual`), công cụ, model, tài khoản tuỳ bạn. Master chọn agent phù hợp cho từng việc |
| 14 | Nhiều tính năng cùng lúc, không phải chờ | Mỗi tính năng một thư mục. Mỗi phiên chat là một Master (`master-01`); làm song song thì mở thêm phiên `master-02`. Một `watch.sh` đánh thức agent cho mọi tính năng |

## 5. Tối ưu context và token (yêu cầu 9)

| Cách | Tiết kiệm thế nào |
|---|---|
| **Script quét thay cho AI** | Lúc chờ không tốn token. AI chỉ chạy khi thật sự có việc |
| **Mỗi lần đánh thức là một phiên mới, ngắn** | Không phiên nào phình to vì giữ lịch sử dài. Trạng thái được đọc từ file |
| **`AGENTS.md` ngắn, việc từng vai tách riêng** | `AGENTS.md` (công cụ nào cũng tự nạp, có công cụ nạp lại mỗi lượt) chỉ giữ phần chung. Việc riêng nằm trong `workflow/roles/master.md`, `coder.md`, `tester.md`: Coder, Tester chỉ đọc file vai của mình, không đọc phần của Master. Áp dụng cho mọi công cụ, không riêng Claude |
| **Chỉ đọc file có `to:` là mình, cộng những gì `can_doc:` chỉ tới** | Agent không đọc cả dự án |
| **Phiên Master bỏ được, file là bộ nhớ** | Mỗi lượt, công cụ gửi lại cả phiên cho model, nên phiên dài thì mọi lượt sau đều đắt. Đo ở một dự án thật: phiên Master tốn gấp 2,5 lần mọi subagent cộng lại. Master ghi mọi điều đã chốt vào file (mục "Hiện trạng (Master)" trong `SPEC.md`), rồi đề nghị bạn mở phiên mới cùng ID sau mỗi lần giao hàng hay trước khi chờ lâu (`master.md` mục 4) |
| **Master giao việc đọc nhiều cho subagent** | Khảo sát code nhiều file, đọc diff lớn, review MR, đọc log dài: subagent chỉ đọc làm rồi trả bản tóm tắt, phần nó đọc không nằm lại trong phiên Master. Log test ghi ra file, Master chỉ xem phần cuối |
| **Phần ít dùng của Master tách riêng** | `master-setup.md` (lần đầu trong dự án) và `master-delivery.md` (tích hợp, giao hàng, theo dõi MR) chỉ đọc khi tới bước đó |
| **Tự nén phiên sớm** | `.claude/settings.json` đặt `"autoCompactWindow": 300000`: Claude Code tự nén khi phiên tới 300 nghìn token, thay vì gần 1 triệu với model có ngữ cảnh 1M. Muốn khác thì đổi số (tối thiểu 100000), hoặc gõ `/autocompact <số>` trong phiên |
| **Model theo việc** | Việc thường giao cho agent dùng model nhanh, rẻ; việc khó giao cho agent dùng model mạnh (khai trong `agents.txt`) |
| **`AGENTS.md` và `workflow/roles/` ổn định** | Ít sửa thì công cụ dùng lại được bộ nhớ đệm prompt, rẻ hơn |
| **Tính năng có sẵn của công cụ** | Claude Code: `/compact`, `/clear`, tắt các máy chủ MCP không dùng (`/mcp`), xem mức dùng bằng `/cost` hoặc `/usage` (tuỳ phiên bản). Antigravity: `--effort low` cho việc nhẹ. Codex: mức suy luận `model_reasoning_effort` |

## 6. Trang monitor

`sh workflow/watch.sh` mở kèm trang **http://localhost:4300**: văn phòng hoạt hình, mỗi tính năng một dãy bàn, mỗi agent một nhân vật hành động theo trạng thái (đang làm, chờ việc, chờ Master trả lời, có lỗi, chờ bạn). Ngay dưới văn phòng, khối "Đang chờ bạn" nói rõ việc gì và câu cần nói với Master; khối "Cần bạn" và "Bất thường" liệt kê đủ. Trang chỉ đọc, chỉ mở trên máy bạn. Các trò vui (chó mèo, trò chơi, ăn mừng…) tắt được ở nút ⚙ CÀI ĐẶT.

Chi tiết từng phần, cách xem thử không cần dự án (`--demo`) và các trò vui: [MONITOR.md](MONITOR.md).

## 7. Chia tài khoản: 2 tài khoản Claude và 1 tài khoản Antigravity

**Bắt đầu (chỉ cần ứng dụng Claude desktop):**

| Agent | Chạy ở đâu | Đánh thức |
|---|---|---|
| Master | Ứng dụng Claude desktop, tài khoản 1 | Bạn chat trực tiếp |
| Coder, Tester | Subagent trong phiên của Master, cùng tài khoản 1 | **Master tự gọi** |
| Tester độc lập (tuỳ chọn) | Antigravity CLI (`agy`), tài khoản Antigravity | **Tự mở cửa sổ** (`window`). Dùng ứng dụng Antigravity thì để `manual`: `watch.sh` chép sẵn lời nhắn, bạn dán |

Ở cách này, Coder và Tester **dùng chung hạn mức** với Master.

**Khi cần tách hạn mức:** cài Claude Code dòng lệnh, đăng nhập tài khoản 2 vào thư mục cấu hình riêng (biến `CLAUDE_CONFIG_DIR`), rồi chuyển Coder sang chế độ `auto`. Coder khi đó chạy bằng tài khoản 2, không ăn vào hạn mức của Master. Cách làm từng bước ở `SETUP.md`, bước 3 và 4.

Tính năng thứ hai làm song song: mở thêm một phiên Master `master-02` (tài khoản 1 hoặc 2). Làm lần lượt thì cứ giao tiếp trong phiên cũ.

---

**Triển khai từng bước:** [SETUP.md](SETUP.md).
