# Lưu trữ: thiết kế lệnh `ag` (16–17/11/2026)

**Không làm theo các tài liệu trong thư mục này.** Đây là thiết kế ban đầu của bộ công cụ dòng lệnh `ag`, dừng ở giai đoạn đặc tả: 45 việc trong `specs/tasks/`, chưa việc nào làm, chưa có dòng code nào.

Hướng đi thực tế đã khác: bộ khởi đầu làm tay (`starter-kit/`) dùng thật trên dự án, rồi thêm plugin (`plugin/`) cho Claude Code, Gemini CLI, Antigravity. Nhiều thứ đã khác hẳn thiết kế `ag`: ba làn việc, Coder và Tester chạy dạng subagent, Master theo phiên chat (`master-NN`), `DELIVERY=mr`, hook `guard-root.cjs`, kiểm trên trình duyệt. Thiết kế hiện hành nằm ở [HOW-IT-WORKS.md](../../HOW-IT-WORKS.md).

Giữ lại để tham khảo ý tưởng khi cần (trạng thái trên nhánh riêng, lệnh ghi trạng thái thay cho ghi tay, Phòng họp trên monitor…). Liên kết bên trong các file này trỏ theo vị trí cũ, có thể gãy.

| | Nội dung |
|---|---|
| `internal/DESIGN.md` | Thiết kế `ag` và các quyết định đã chốt tới 17/11/2026 (mục 9) |
| `internal/BUILD-GUIDE.md`, `OWNER-GUIDE.md`, `WORKFLOW-GUIDE.md` | Cách xây và dùng `ag` |
| `internal/EXAMPLE-STOCK-APP.md`, `trial-project/` | Dự án thử nghiệm đầu tiên |
| `internal/FEEDBACK.md` | Phản hồi đầu tiên (16/11) khi dùng bản làm tay |
| `internal/mockups/` | Bản phác văn phòng pixel của monitor |
| `specs/` | Đặc tả giai đoạn 1, 1b, 2, 3, đề xuất, 45 việc |
| `templates/` | Tài liệu mà `ag init` định chép vào dự án |
