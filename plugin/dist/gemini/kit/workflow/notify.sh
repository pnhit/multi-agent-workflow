#!/usr/bin/env sh
# Gửi một tin Telegram cho chủ dự án. Chỉ gửi đi, không nhận lệnh.
# Dùng:   sh workflow/notify.sh "[F-001] Cần bạn trả lời 2 câu hỏi"
#         sh workflow/notify.sh --html "<b>F-001</b> · Cần bạn trả lời 2 câu hỏi"
# --html: nội dung dùng vài thẻ HTML của Telegram (<b>, <i>, <code>); chữ thường trong đó phải thoát & < > thành
#         &amp; &lt; &gt; (watch.sh tự làm). Telegram từ chối tin (HTML hỏng) thì tự gửi lại dạng chữ thuần.
# Cấu hình trong workflow/.env (ưu tiên; workflow/.gitignore đã bỏ qua file này), hoặc .env ở gốc dự án:
#   TELEGRAM_BOT_TOKEN=...
#   TELEGRAM_CHAT_ID=...
# Dự án mà .env ở gốc đang được commit lên repo thì PHẢI dùng workflow/.env, kẻo token bị đẩy lên.
# Không cấu hình thì chỉ in ra màn hình rồi thoát, không báo lỗi.
# Không bao giờ in token ra màn hình.
# Thử mà không gửi: NOTIFY_FILE=<file> thì ghi tin vào cuối file đó (test tự động dùng), không cần .env.

html=0
[ "${1:-}" = "--html" ] && { html=1; shift; }
msg="${1:-}"
[ -n "$msg" ] || { echo "Cách dùng: sh workflow/notify.sh [--html] \"nội dung\""; exit 1; }

if [ -n "${NOTIFY_FILE:-}" ]; then
  if [ "$html" = 1 ]; then kind=html; else kind=text; fi
  printf -- '--- %s\n%s\n' "$kind" "$msg" >> "$NOTIFY_FILE"
  echo "Đã ghi tin vào $NOTIFY_FILE, không gửi Telegram."
  exit 0
fi

root=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
env_file="$root/workflow/.env"
[ -f "$env_file" ] || env_file="$root/.env"
if [ ! -f "$env_file" ]; then
  echo "Chưa có workflow/.env hay .env, không gửi Telegram. Nội dung: $msg"
  exit 0
fi

token=$(grep -E '^TELEGRAM_BOT_TOKEN=' "$env_file" | head -n 1 | cut -d= -f2- | tr -d '\r"')
chat=$(grep -E '^TELEGRAM_CHAT_ID=' "$env_file" | head -n 1 | cut -d= -f2- | tr -d '\r"')
if [ -z "$token" ] || [ -z "$chat" ]; then
  echo "Thiếu TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID trong .env, không gửi. Nội dung: $msg"
  exit 0
fi
case "$token$chat" in
  *"<"*|*">"*|*" "*)
    echo "File .env vẫn còn chữ mẫu (dấu < >) hoặc khoảng trắng. Thay bằng token và chat ID thật rồi thử lại."
    exit 0 ;;
esac
case "$token" in
  *:*) ;;
  *) echo "TELEGRAM_BOT_TOKEN không đúng dạng (phải là số:chuỗi, ví dụ 123456789:AAH...). Kiểm tra lại token BotFather gửi."; exit 0 ;;
esac

# send <nội dung> <1 nếu là HTML>: in mã HTTP. Nội dung đi qua stdin, không qua tham số dòng lệnh: trên Windows, tham số
# truyền cho curl.exe bị đổi bảng mã, làm hỏng chữ tiếng Việt (Telegram trả 400).
send() {
  if [ "$2" = 1 ]; then
    printf '%s' "$1" | curl -s -o /dev/null -w '%{http_code}' -X POST "https://api.telegram.org/bot${token}/sendMessage" \
      --data-urlencode "chat_id=${chat}" --data-urlencode "parse_mode=HTML" \
      --data-urlencode "disable_web_page_preview=true" --data-urlencode "text@-"
  else
    printf '%s' "$1" | curl -s -o /dev/null -w '%{http_code}' -X POST "https://api.telegram.org/bot${token}/sendMessage" \
      --data-urlencode "chat_id=${chat}" --data-urlencode "disable_web_page_preview=true" --data-urlencode "text@-"
  fi
}

code=$(send "$msg" "$html")
if [ "$html" = 1 ] && [ "$code" = 400 ]; then
  # HTML hỏng (thẻ lạ, ký tự chưa thoát): bỏ thẻ, trả các ký tự đã thoát về như cũ, gửi lại dạng chữ thuần
  plain=$(printf '%s' "$msg" | sed 's/<[^>]*>//g; s/&lt;/</g; s/&gt;/>/g; s/&amp;/\&/g')
  code=$(send "$plain" 0)
fi

if [ "$code" = "200" ]; then
  echo "Đã gửi thông báo Telegram."
else
  echo "Gửi Telegram thất bại (mã HTTP $code). Kiểm tra token và chat ID trong .env."
fi
