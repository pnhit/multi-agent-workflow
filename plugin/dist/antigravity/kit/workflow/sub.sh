#!/usr/bin/env sh
# Master ghi dấu khi gọi một subagent (chế độ subagent trong agents.txt): monitor nhờ .run/<ID>.sub biết agent đang
# chạy, nhờ .run/<ID>.hist hiện các lần chạy gần đây. Thay cho tự lấy giờ, ghi .sub, ghi .hist bằng tay: mỗi việc tay
# là một lượt gọi công cụ (mỗi lượt gửi lại cả phiên Master), và giờ ghi theo trí nhớ hay sai.
#
#   sh workflow/sub.sh start <ID> <F-NNN> <T-xx> [ghi chú]   ngay trước khi gọi subagent
#   sh workflow/sub.sh end <ID> <kết quả ngắn>               gọi xong (kết quả: in_test, verified, reopened, hỏi D-02…)
#
# end ghi .sub rỗng và thêm vào .hist một dòng "<giờ bắt đầu> <giờ xong> <F-NNN> <T-xx> <kết quả>", giờ dạng
# 2026-12-01T09:40 do máy lấy.

RUN="$(cd "$(dirname "$0")" && pwd)/.run"
use() { echo "Cách dùng: sh workflow/sub.sh start <ID> <F-NNN> <T-xx> [ghi chú]  |  sh workflow/sub.sh end <ID> <kết quả ngắn>"; exit 1; }
now() { date '+%Y-%m-%dT%H:%M'; }

cmd=${1:-}; id=${2:-}
[ -n "$cmd" ] && [ -n "$id" ] || use
case "$id" in *[!A-Za-z0-9_-]*) echo "ID không hợp lệ: $id"; exit 1 ;; esac
mkdir -p "$RUN"

case "$cmd" in
  start)
    [ $# -ge 4 ] || use
    shift 2
    case "$1" in F-[0-9]*) ;; *) echo "Thiếu mã tính năng (F-NNN): $1"; exit 1 ;; esac
    printf '%s\n' "$*" > "$RUN/$id.sub"
    printf '%s %s\n' "$(now)" "$*" > "$RUN/$id.substart"
    echo "Đã ghi: $id đang chạy cho $*" ;;
  end)
    [ $# -ge 3 ] || use
    shift 2
    res="$*"
    : > "$RUN/$id.sub"
    if [ ! -s "$RUN/$id.substart" ]; then
      echo "Chưa có \"sub.sh start $id …\" nào: đã ghi .sub rỗng, không thêm dòng vào .hist"
      exit 1
    fi
    st=$(head -n 1 "$RUN/$id.substart" | tr -d '\r')
    start=${st%% *}
    set -- ${st#* }
    printf '%s %s %s %s %s\n' "$start" "$(now)" "$1" "${2:-}" "$res" >> "$RUN/$id.hist"
    rm -f "$RUN/$id.substart"
    echo "Đã ghi: $id xong $1 ${2:-} ($res)" ;;
  *) use ;;
esac
