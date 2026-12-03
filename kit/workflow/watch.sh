#!/usr/bin/env sh
# watch.sh: theo dõi các file trao đổi trong workflow/, đánh thức agent có việc, sinh STATUS.md.
#
# Dùng:
#   sh workflow/watch.sh                 chạy liên tục, quét 30 giây một lần, mở kèm trang monitor (Ctrl+C để dừng)
#   sh workflow/watch.sh --stop          dừng watch.sh và monitor đang chạy (ở terminal nào cũng được)
#   sh workflow/watch.sh --restart       dừng bản đang chạy rồi chạy lại ở terminal này
#   sh workflow/watch.sh --interval 60   đổi chu kỳ quét
#   sh workflow/watch.sh --once          quét một lần rồi thoát
#   sh workflow/watch.sh --lint          chỉ in các trạng thái bất thường (mã 1 nếu có), không đánh thức ai
#   sh workflow/watch.sh --resume <ID>   cho agent đang bị tạm dừng (vì đánh thức quá nhiều lần) chạy lại
# Tuỳ chọn thêm:
#   --max-wakes 6    số lần đánh thức tối đa cho MỘT agent trong 1 giờ (auto, window); vượt thì tạm dừng
#                    agent đó và báo bạn, để agent bị kẹt không đốt token mãi. 0 = không giới hạn
#   --timeout 60     số phút tối đa cho một lần chạy agent auto; quá thì dừng nó và báo. 0 = không giới hạn
#   --stale 24       số giờ một file chờ agent mà không đổi thì báo là bất thường. 0 = không kiểm
#   --keep-logs 50   số log giữ lại cho MỖI agent trong workflow/logs/ (xoá log cũ hơn lúc đánh thức). 0 = giữ hết
#   --retry 2        agent auto kết thúc với lỗi (không tính quá giờ) mà file chờ không đổi: thử lại tối đa bấy nhiêu
#                    lần (vẫn tính vào --max-wakes). 0 = không thử lại
#   --retry-wait 5   số phút chờ trước mỗi lần thử lại
#   --port 4300      cổng của trang monitor
#   --no-monitor     không mở kèm monitor
#   --fetch 10       cứ bao nhiêu phút thì `git fetch` một lần (để biết MR nào đã merge). 0 = không fetch.
#                    Chỉ watch.sh fetch theo lịch: nhiều phiên cùng fetch trên Windows dễ va nhau
#
# Chạy liên tục thì watch.sh:
#   - chỉ cho một bản chạy cùng lúc (ghi .run/watch.pid);
#   - ghi nhịp tim vào .run/watch.beat mỗi vòng quét; monitor báo đỏ khi nhịp tim cũ (watch.sh chết ngang);
#   - chạy từ bản sao .run/watch.run.sh, nên chép đè workflow/watch.sh lúc đang chạy không làm hỏng nó;
#     thấy watch.sh hay monitor.js đổi thì tự nạp lại bản mới, không cần khởi động lại.
#
# Quy tắc: file nào có dòng `to: <ID>` ở đầu là đang chờ agent đó.
#   - Agent "auto" trong agents.txt: chạy lệnh đánh thức (một phiên mới, không tương tác, chạy ngầm).
#   - Agent "window": mở một cửa sổ terminal mới, chạy công cụ ở dạng tương tác với lời nhắn gửi sẵn.
#     Cửa sổ còn mở mà có việc mới thì không mở thêm, chỉ báo.
#   - Agent "manual": báo ra màn hình và qua Telegram (nếu đã cấu hình), chép sẵn lời nhắn vào clipboard.
#   - Agent "subagent": không làm gì; Master tự gọi subagent đó trong phiên chat của nó.
#   - `to: owner`: báo chủ dự án.
# Script không tốn token khi không có việc: chỉ đọc file và so sánh.
# Một agent chỉ được đánh thức lại khi các file chờ nó THAY ĐỔI, để tránh vòng lặp.

set -u
ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
# Chạy từ một worktree: workflow/ thật nằm ở thư mục gốc (worktree đầu tiên của `git worktree list`), bản trong worktree
# là bản cũ không ai ghi vào. Chuyển sang chạy bản ở thư mục gốc. Cùng cách với monitor.js.
# WATCH_SH_MAIN chặn vòng lặp khi hai đường dẫn cùng một chỗ mà git in khác nhau
MAIN=$(git worktree list --porcelain 2>/dev/null | awk 'NR == 1 && /^worktree / { p = substr($0, 10) } /^bare$/ { p = "" } /^$/ { exit } END { print p }')
if [ "${WATCH_SH_MAIN:-}" != 1 ] && [ -n "$MAIN" ] && [ "$MAIN" != "$ROOT" ] && [ -f "$MAIN/workflow/watch.sh" ]; then
  echo "Đang ở worktree $ROOT: chạy watch.sh ở thư mục gốc $MAIN."
  export WATCH_SH_MAIN=1
  cd "$MAIN" && exec sh "$MAIN/workflow/watch.sh" "$@"
  exit 1
fi
unset WATCH_SH_MAIN
W="$ROOT/workflow"
RUN="$W/.run"
LOGS="$W/logs"
AGENTS="$W/agents.txt"
INTERVAL=30
ONCE=0
LINT=0
RESUME=""
MAXWAKES=6
TIMEOUT=60
STALE=24
KEEPLOGS=50
RETRY=2
RETRYWAIT=5
PORT=4300
FETCH=10
NOMON=0
STOP=0
RESTART=0
PASS_ARGS=""   # tham số để tự chạy lại (giá trị không có khoảng trắng), bỏ --restart, --stop

need_num() { case "${2:-}" in ''|*[!0-9]*) echo "$1 cần một số nguyên"; exit 1 ;; esac; }
while [ $# -gt 0 ]; do
  case "$1" in
    --once) ONCE=1 ;;
    --lint) LINT=1 ;;
    --interval) need_num "$1" "${2:-}"; shift; INTERVAL="$1" ;;
    --max-wakes) need_num "$1" "${2:-}"; shift; MAXWAKES="$1" ;;
    --timeout) need_num "$1" "${2:-}"; shift; TIMEOUT="$1" ;;
    --stale) need_num "$1" "${2:-}"; shift; STALE="$1" ;;
    --keep-logs) need_num "$1" "${2:-}"; shift; KEEPLOGS="$1" ;;
    --retry) need_num "$1" "${2:-}"; shift; RETRY="$1" ;;
    --retry-wait) need_num "$1" "${2:-}"; shift; RETRYWAIT="$1" ;;
    --resume) [ -n "${2:-}" ] || { echo "--resume cần ID agent"; exit 1; }; shift; RESUME="$1" ;;
    --port) need_num "$1" "${2:-}"; shift; PORT="$1" ;;
    --fetch) need_num "$1" "${2:-}"; shift; FETCH="$1" ;;
    --no-monitor) NOMON=1 ;;
    --stop) STOP=1 ;;
    --restart) RESTART=1 ;;
    *) echo "Tham số không hiểu: $1"; exit 1 ;;
  esac
  shift
done
PASS_ARGS="--interval $INTERVAL --max-wakes $MAXWAKES --timeout $TIMEOUT --stale $STALE --keep-logs $KEEPLOGS --retry $RETRY --retry-wait $RETRYWAIT --port $PORT --fetch $FETCH"
[ "$NOMON" = 1 ] && PASS_ARGS="$PASS_ARGS --no-monitor"

[ -f "$AGENTS" ] || { echo "Thiếu $AGENTS. Xem SETUP.md."; exit 1; }
mkdir -p "$RUN" "$LOGS"

if [ -n "$RESUME" ]; then
  rm -f "$RUN/$RESUME.paused" "$RUN/$RESUME.wakes" "$RUN/$RESUME.sig" "$RUN/$RESUME.retry"
  echo "Đã cho $RESUME chạy lại. watch.sh sẽ đánh thức nó ở lần quét tới nếu còn việc chờ."
  exit 0
fi

# Lệnh timeout kiểu GNU (Git Bash, Linux có sẵn; macOS cần coreutils). Trên Windows, timeout.exe của
# hệ thống có cú pháp khác nên thử chạy một lần để chắc đúng loại.
HAS_TIMEOUT=0
timeout 5 true >/dev/null 2>&1 && HAS_TIMEOUT=1

say() { echo "[$(date '+%H:%M:%S')] $*"; }

# running <id>: agent đang chạy thật (tiến trình ghi trong file .pid còn sống)
running() { [ -f "$RUN/$1.pid" ] && kill -0 "$(cat "$RUN/$1.pid" 2>/dev/null)" 2>/dev/null; }

# Tin Telegram (notify.sh --html): dòng đầu "<biểu tượng> <b>dự án · tiêu đề</b>", rồi nội dung. Telegram hiểu vài thẻ
# HTML (<b>, <i>, <code>), nên chữ lấy từ file phải thoát & < > trước (esc_html), kẻo Telegram từ chối cả tin.
PROJECT=$(basename "$ROOT")
esc_html() { sed 's/&/\&amp;/g; s/</\&lt;/g; s/>/\&gt;/g'; }
# notify_html <biểu tượng> <tiêu đề> [nội dung HTML, đã thoát]
notify_html() {
  msg="$1 <b>$(printf '%s · %s' "$PROJECT" "$2" | esc_html)</b>"
  [ -n "${3:-}" ] && msg="$msg

$3"
  if [ -f "$W/notify.sh" ]; then sh "$W/notify.sh" --html "$msg" >/dev/null 2>&1; fi
  say "THÔNG BÁO: $2"
}
# notify <biểu tượng> <tiêu đề> [nội dung chữ thường]: như notify_html, nội dung được thoát HTML
notify() { notify_html "$1" "$2" "$(printf '%s' "${3:-}" | esc_html)"; }
# short_files <danh sách file>: "F-041-x/tasks/T-01.md" thành "F-041 T-01", nối bằng dấu phẩy
short_files() {
  printf '%s\n' "$1" | sed -n 's#^\(F-[0-9]*\)[^/]*/SPEC\.md$#\1#p; s#^\(F-[0-9]*\)[^/]*/[a-z]*/\([^/]*\)\.md$#\1 \2#p' \
    | awk 'NF { printf "%s%s", (n++ ? ", " : ""), $0 }'
}

# fm <file> <khoá>: đọc một khoá trong phần đầu file (giữa hai dòng ---).
# "#" chỉ là chú thích khi có khoảng trắng ở cả hai bên ("status: review  # review | …"), nên "Sửa lỗi #123" giữ nguyên;
# bỏ một cặp ngoặc "…" hay '…' bao quanh giá trị; khoá lặp thì lấy dòng đầu. Bỏ \r cuối dòng TRƯỚC khi bỏ chú thích
# (awk của Git Bash tự bỏ \r, của Linux, macOS thì không). Cùng quy tắc với frontmatter() trong monitor.js
# (plugin/test/frontmatter.test.mjs kiểm hai bên khớp nhau).
# AWK_VAL: hàm awk val(<dòng>, <khoá>) theo đúng quy tắc đó, dùng chung cho fm, scan, lint, merged_scan.
AWK_VAL='
function val(s, k,   v) {
  v = substr(s, length(k)+2); sub(/\r$/, "", v); sub(/[ \t]#([ \t].*)?$/, "", v); gsub(/^[ \t]+|[ \t]+$/, "", v)
  if (length(v) >= 2 && (v ~ /^".*"$/ || v ~ /^\047.*\047$/)) v = substr(v, 2, length(v) - 2)
  return v
}'
# AWK_FILES: hàm awk files_only() bỏ các mẫu glob không khớp file nào (sh để nguyên chữ "…/F-*/tasks/*.md"), trả về
# số file còn lại. Đưa thẳng mẫu glob cho awk thay vì dựng danh sách bằng `set -- "$@" "$f"`: cách đó chép lại cả
# danh sách mỗi lần thêm một file, vài nghìn file là vài giây trên Windows
AWK_FILES='
function files_only(   i, n) { for (i = 1; i < ARGC; i++) if (index(ARGV[i], "*")) ARGV[i] = ""; else n++; return n }'
fm() {
  awk -v k="$2" "$AWK_VAL"'
    NR==1 && $0 !~ /^---/ { exit }
    /^---/ { c++; if (c==2) exit; next }
    c==1 && index($0, k ":")==1 { print val($0, k); exit }' "$1"
}

# job_of <danh sách file>: "F-001 T-01, F-001 B-02" để monitor biết agent đang chạy cho tính năng nào
job_of() {
  echo "$1" | sed -n 's#^\(F-[0-9][0-9]*\)[^/]*/[a-z]*/\([^/]*\)\.md$#\1 \2#p' | awk 'NF { printf "%s%s", (n++ ? ", " : ""), $0 }'
}

# owner_lines <dòng scan có to: owner>: mỗi dòng nói rõ chủ dự án cần làm gì
owner_lines() {
  echo "$1" | awk -F'|' '{
    f = $3; if (match(f, /^F-[0-9]+/)) f = substr(f, 1, RLENGTH)
    if ($3 ~ /\/SPEC\.md$/ && $2 == "acceptance") a = "Xong, chờ bạn nghiệm thu (thử rồi nói \"đạt\" với Master)"
    else if ($3 ~ /\/SPEC\.md$/) a = "Tài liệu chờ bạn duyệt (đọc rồi nói \"duyệt\" với Master)"
    else if ($3 ~ /\/questions\//) a = "Câu hỏi chờ bạn trả lời (Master sẽ hỏi trong phiên chat)"
    else a = "Cần bạn xem"
    printf "- [%s] %s: %s (`%s`)\n", f, a, $4, $3
  }'
}

# Liệt kê mọi file trao đổi: <to>|<status>|<đường dẫn tương đối>|<tiêu đề>
# Một lệnh awk đọc phần đầu của mọi file (cùng quy tắc với fm), thay vì 3 lệnh fm mỗi file: trên Git Bash/Windows
# mỗi lần mở tiến trình mất vài chục ms, mấy trăm file là thêm hàng chục giây cho một vòng quét
scan() {
  awk -v pre="$W/" "$AWK_VAL$AWK_FILES"'
    BEGIN { if (!files_only()) exit }
    # SPEC.md đứng trước mọi file khác trong danh sách, nên lúc gặp việc, câu hỏi, lỗi đã biết trạng thái tính năng.
    # Tính năng đã huỷ: các file trong nó coi như to: none (không đánh thức ai, không báo chờ)
    function out(   p, d, t) {
      if (cur == "") return
      p = cur; if (index(p, pre) == 1) p = substr(p, length(pre) + 1)
      d = p; sub(/\/.*/, "", d); t = (to == "" ? "none" : to)
      if (p ~ /\/SPEC\.md$/) fst[d] = st
      else if (fst[d] == "cancelled") t = "none"
      print t "|" st "|" p "|" ti
    }
    FNR == 1 { out(); cur = FILENAME; to = st = ti = ""; c = 0; gt = gs = gi = 0; if ($0 !~ /^---/) nextfile }
    /^---/ { c++; if (c == 2) nextfile; next }
    c == 1 && !gt && index($0, "to:") == 1 { to = val($0, "to"); gt = 1 }
    c == 1 && !gs && index($0, "status:") == 1 { st = val($0, "status"); gs = 1 }
    c == 1 && !gi && index($0, "title:") == 1 { ti = val($0, "title"); gi = 1 }
    END { out() }' "$W"/F-*/SPEC.md "$W"/F-*/tasks/*.md "$W"/F-*/questions/*.md "$W"/F-*/bugs/*.md
}

# wake_count <id>: số lần agent được đánh thức trong 1 giờ qua (bỏ các mốc cũ hơn)
wake_count() {
  f="$RUN/$1.wakes"
  [ -f "$f" ] || { echo 0; return; }
  awk -v n="$(date +%s)" '$1 > n - 3600' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
  grep -c . "$f"
}

BASE=$(sed -n 's/^BASE_BRANCH=//p' "$W/project.conf" 2>/dev/null | tail -n 1 | tr -d '\r" ')
[ -n "$BASE" ] || BASE=main

# is_merged <nhánh>: in "yes" khi nhánh đã vào nhánh chính, "no" khi chưa, không in gì khi không tìm thấy nhánh.
# Xét nhánh ở máy trước rồi tới nhánh xa: GitLab, GitHub thường xoá nhánh xa sau khi merge, nhánh ở máy còn lại.
#   - gộp bằng merge commit: đầu nhánh nằm trong nhánh chính, nhưng không nằm trên dòng cha thứ nhất của nó
#     (nhánh vừa tạo, chưa có commit nào, cũng "nằm trong" nhánh chính nhưng là chưa merge);
#   - gộp kiểu squash: nhánh có commit riêng, nhưng gộp thử (ảo) nhánh vào nhánh chính thì nhánh chính không đổi gì:
#     mọi thay đổi của nhánh đã có trong đó. `git merge-tree --write-tree` (git 2.38+); git cũ hơn thì dùng
#     `git cherry` (chỉ nhận ra khi squash từ đúng một commit).
is_merged() {
  for r in "refs/heads/$1" "refs/remotes/origin/$1"; do
    git -C "$ROOT" rev-parse -q --verify "$r" >/dev/null 2>&1 || continue
    for t in "refs/remotes/origin/$BASE" "refs/heads/$BASE"; do
      git -C "$ROOT" rev-parse -q --verify "$t" >/dev/null 2>&1 || continue
      tip=$(git -C "$ROOT" rev-parse "$r")
      if git -C "$ROOT" merge-base --is-ancestor "$r" "$t" 2>/dev/null; then
        if git -C "$ROOT" rev-list --first-parent --max-count=20000 "$t" | grep -qx "$tip"; then echo no; else echo yes; fi
        return
      fi
      if [ "$(git -C "$ROOT" rev-list --count "$t..$r" 2>/dev/null)" -gt 0 ]; then
        mt=$(git -C "$ROOT" merge-tree --write-tree "$t" "$r" 2>/dev/null | head -n 1)
        if [ -n "$mt" ]; then
          [ "$mt" = "$(git -C "$ROOT" rev-parse "$t^{tree}")" ] && { echo yes; return; }
        elif ! git -C "$ROOT" cherry "$t" "$r" 2>/dev/null | grep -q '^+'; then echo yes; return
        fi
      fi
      echo no; return
    done
    echo no; return
  done
}

# is_merged_c <nhánh>: như is_merged, nhưng nhớ kết quả trong .run/ismerged.cache cho tới khi tick xoá file
# (merged_scan và lint cùng hỏi những nhánh đó; mỗi lần hỏi là năm, sáu lệnh git)
is_merged_c() {
  r=$(awk -v b="$1" '$1 == b { print $2; exit }' "$RUN/ismerged.cache" 2>/dev/null)
  if [ -z "$r" ]; then
    r=$(is_merged "$1"); [ -n "$r" ] || r=none
    echo "$1 $r" >> "$RUN/ismerged.cache"
  fi
  [ "$r" = none ] || echo "$r"
}

# branches_in <văn bản>: các tên nhánh có thật (ở máy hay nhánh xa) xuất hiện trong văn bản, mỗi dòng một tên
branches_in() {
  printf '%s\n' "$1" | grep -oE '[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)+' | sort -u | while read -r b; do
    b=${b%.}
    git -C "$ROOT" rev-parse -q --verify "refs/heads/$b" >/dev/null 2>&1 || \
      git -C "$ROOT" rev-parse -q --verify "refs/remotes/origin/$b" >/dev/null 2>&1 || continue
    echo "$b"
  done
}

# merged_scan: nhánh giao hàng (dòng delivery: của SPEC.md đang delivered) và nhánh nêu trong dòng .now của Master
# đã vào nhánh chính. Ghi .run/merged.txt cho monitor: "spec <F-NNN> <nhánh> <master>" hay "now <master> <nhánh>"
merged_scan() {
  # Một lệnh awk tìm các SPEC.md đang delivered có dòng delivery: (thay vì vài lệnh fm cho mỗi tính năng);
  # in "<nhánh><TAB>spec <F-NNN> <nhánh> <master>"
  T=$(printf '\t')
  awk "$AWK_VAL$AWK_FILES"'
    BEGIN { if (!files_only()) exit }
    function out() { if (c >= 1 && kv["status"] == "delivered" && kv["delivery"] != "") print kv["delivery"] "\tspec " kv["id"] " " kv["delivery"] " " kv["master"] }
    FNR == 1 { out(); c = 0; split("", kv); if ($0 !~ /^---/) nextfile }
    /^---/ { c++; if (c == 2) { out(); c = 0; nextfile } next }
    c == 1 && match($0, /^[A-Za-z_]+:/) { k = substr($0, 1, RLENGTH - 1); if (!(k in kv)) kv[k] = val($0, k) }
    END { out() }' "$W"/F-*/SPEC.md | while IFS= read -r line; do
    [ "$(is_merged_c "${line%%"$T"*}")" = yes ] && printf '%s\n' "${line#*"$T"}"
  done
  for nf in "$RUN"/*.now; do
    [ -f "$nf" ] || continue
    id=$(basename "$nf" .now); txt=$(head -n 1 "$nf" | tr -d '\r'); [ -n "$txt" ] || continue
    branches_in "$txt" | while read -r b; do
      [ "$(is_merged_c "$b")" = yes ] && echo "now $id $b"
    done
  done
}

# agent_models: mỗi dòng "<ID> <model>" cho các agent không phải Master trong agents.txt, để lint so model của Tester
# với Coder (hai bên không được cùng model). subagent: dòng model: trong .claude/agents/<cột cuối>.md; auto, window:
# --model trong lệnh, không có thì "<công cụ>:mặc-định". Không biết được (manual, inherit, model để mẫu "<model>")
# thì bỏ, không so. Chuẩn hoá để "opus", "claude-opus-5-5", "opus[1m]" là một.
agent_models() {
  grep -v '^[[:space:]]*#' "$AGENTS" | awk 'NF >= 4 && $2 != "master"' | while read -r id role mode rest; do
    m=""
    case "$mode" in
      subagent) af="$ROOT/.claude/agents/${rest%% *}.md"; [ -f "$af" ] && m=$(fm "$af" model) ;;
      auto|window)
        m=$(printf '%s\n' "$rest" | awk '{ for (i = 1; i < NF; i++) if ($i == "--model" || $i == "-m") { print $(i + 1); exit }
          for (i = 1; i <= NF; i++) if ($i ~ /^--model=/) { print substr($i, 9); exit } }')
        [ -n "$m" ] || m=$(printf '%s\n' "$rest" | awk '{ for (i = 1; i <= NF; i++) if ($i != "env" && $i !~ /=/) { n = $i; sub(/.*\//, "", n); print n ":mặc-định"; exit } }') ;;
    esac
    case "$m" in ''|inherit|*'<'*) continue ;; esac
    printf '%s %s\n' "$id" "$m"
  done | awk '{ m = tolower($2); sub(/\[[^]]*\]$/, "", m)
    if (match(m, /(opus|sonnet|haiku|fable)/)) m = substr(m, RSTART, RLENGTH)
    print $1, m }'
}

# lint: in các trạng thái bất thường, mỗi dòng một chỗ (không in gì là ổn).
# Cách chuyền lượt bằng to: hỏng nhất ở chỗ một việc không còn ai cầm; hàm này tìm những chỗ đó.
lint() {
  ids=" owner none $(grep -v '^[[:space:]]*#' "$AGENTS" | awk 'NF {printf "%s ", $1}')"
  masters=" $(grep -v '^[[:space:]]*#' "$AGENTS" | awk '$2 == "master" {printf "%s ", $1}')"
  base=$BASE
  # Thứ tự tính năng để in câu báo (mỗi dòng một thư mục "…/F-001-x/"); file đưa thẳng cho awk bằng mẫu glob, mọi
  # SPEC.md đứng trước (awk biết trạng thái tính năng trước khi đọc việc của nó)
  dirs=$(printf '%s\n' "$W"/F-*/)
  stale=""
  [ "$STALE" -gt 0 ] && stale=$(find "$W"/F-* -name '*.md' -mmin +$((STALE * 60)) 2>/dev/null)
  T=$(printf '\t')
  # Một lệnh awk kiểm mọi tính năng, thay vì vài lệnh fm cho mỗi file: trên Git Bash/Windows mỗi lần mở tiến trình mất
  # vài chục ms, dự án vài trăm file thì lint mất cả phút. Dòng "<TAB>?merged<TAB><nhánh><TAB><câu báo>" là câu chỉ in
  # khi nhánh đã vào nhánh chính: phần đó cần git, shell kiểm bằng is_merged_c
  rm -f "$RUN/lint.awk"
  LINT_IDS="$ids" LINT_MODELS="$(agent_models)" LINT_STALE="$stale" LINT_STALEH="$STALE" LINT_BASE="$BASE" LINT_DIRS="$dirs" \
  awk -v pre="$W/" "$AWK_VAL$AWK_FILES"'
    function has(list, x) { return index(" " list " ", " " x " ") > 0 }
    function g(f, k) { return ((f, k) in kv) ? kv[f, k] : "" }
    # còn câu hỏi nào (trong blocked_by) chưa closed: questions/<mã>.md hay questions/<mã>-*.md
    function openq(d, bb,   n, t, i, j, q) {
      gsub(/\[/, " ", bb); gsub(/\]/, " ", bb); gsub(/[",]/, " ", bb); n = split(bb, t, " ")
      for (i = 1; i <= n; i++) for (j = 1; j <= nq[d]; j++) {
        q = qname[d, j]
        if ((q == t[i] || index(q, t[i] "-") == 1) && g(qfile[d, j], "status") != "closed") return 1
      }
      return 0
    }
    BEGIN {
      ids = ENVIRON["LINT_IDS"]; base = ENVIRON["LINT_BASE"]; staleh = ENVIRON["LINT_STALEH"] + 0
      n = split(ENVIRON["LINT_MODELS"], ln, "\n"); for (i = 1; i <= n; i++) { split(ln[i], pr, " "); if (pr[1] != "") model[pr[1]] = pr[2] }
      n = split(ENVIRON["LINT_STALE"], ln, "\n"); for (i = 1; i <= n; i++) if (ln[i] != "") old[ln[i]] = 1
      if (!files_only()) exit
    }
    FNR == 1 {
      p = FILENAME; if (index(p, pre) == 1) p = substr(p, length(pre) + 1)
      d = p; sub(/\/.*/, "", d)
      # SPEC.md trước đó không có dòng --- đóng: cả file là phần đầu (như fm), giờ mới biết trạng thái
      if (infm && kind == "spec" && (g(nf, "status") == "done" || g(nf, "status") == "cancelled")) skip[dir[nf]] = 1
      # Tính năng đã xong, đã huỷ: không còn gì để kiểm
      if (skip[d]) nextfile
      nf++; path[nf] = p; full[nf] = FILENAME; dir[nf] = d
      fl[d, ++fc[d]] = nf
      kind = (p ~ /\/SPEC\.md$/) ? "spec" : (p ~ /\/tasks\//) ? "task" : (p ~ /\/questions\//) ? "q" : "bug"
      typ[nf] = kind
      b = p; sub(/.*\//, "", b); sub(/\.md$/, "", b)
      if (kind == "spec") spec[d] = nf
      else if (kind == "task") task[d, b] = nf
      else if (kind == "q") { nq[d]++; qname[d, nq[d]] = b; qfile[d, nq[d]] = nf }
      infm = ($0 ~ /^---/); treo = 0
      if (infm) next
      if (kind != "spec" && kind != "q") nextfile
    }
    # câu hỏi: có dòng "Nguồn:" ở đâu đó trong file
    kind == "q" && /^[-*> ]*[*_]*(Nguồn|NGUỒN|nguồn)[*_]*[[:space:]]*:/ { src[nf] = 1 }
    infm && /^---/ {
      infm = 0
      if (kind == "spec" && (g(nf, "status") == "done" || g(nf, "status") == "cancelled")) { skip[d] = 1; nextfile }
      if (kind != "spec" && kind != "q") nextfile
      next
    }
    infm { if (match($0, /^[A-Za-z_]+:/)) { k = substr($0, 1, RLENGTH - 1); if (!((nf, k) in kv)) kv[nf, k] = val($0, k) } next }
    # Việc treo: "- chờ <nhánh>: <việc>" trong mục "## Việc treo" của SPEC.md
    kind == "spec" {
      if ($0 ~ /^## +Việc treo/) { treo = 1; next }
      if ($0 ~ /^## /) treo = 0
      if (treo && $0 ~ /^[-*] *chờ +[^ :]+ *:/) { nt[nf]++; tl[nf, nt[nf]] = $0 }
    }
    END {
      if (infm && kind == "spec" && (g(nf, "status") == "done" || g(nf, "status") == "cancelled")) skip[dir[nf]] = 1
      nd = split(ENVIRON["LINT_DIRS"], dirs, "\n")
      for (i = 1; i <= nd; i++) {
        d = dirs[i]; if (index(d, pre) == 1) d = substr(d, length(pre) + 1); sub(/\/$/, "", d)
        if (skip[d] || !fc[d]) continue
        s = (d in spec) ? spec[d] : 0
        sst = s ? g(s, "status") : ""; fmaster = s ? g(s, "master") : ""
        if (s) {
          # Tính năng đã giao: nhánh giao hàng đã merge thì Master đặt done và dọn
          if (sst == "delivered") {
            b = g(s, "delivery")
            if (b == "") print "`" d "/SPEC.md`: delivered mà chưa có dòng delivery: <nhánh giao hàng>, không dò được MR đã merge chưa"
            else print "\t?merged\t" b "\t`" d "/SPEC.md`: " b " đã merge vào " base ": " (fmaster != "" ? fmaster : "Master") " đặt status: done và dọn worktree, nhánh"
          }
          # Việc treo: nhánh đã vào nhánh chính thì tới lúc làm
          for (j = 1; j <= nt[s]; j++) {
            l = tl[s, j]; b = l; sub(/^[-*] *chờ */, "", b); sub(/[ :].*/, "", b)
            t = l; sub(/^[-*] */, "", t); gsub(/\r/, "", t)
            print "\t?merged\t" b "\t`" d "/SPEC.md`: việc treo tới lúc làm, " b " đã vào " base ": " t
          }
        }
        for (fi = 1; fi <= fc[d]; fi++) {
          f = fl[d, fi]
          rel = path[f]; k = typ[f]; st = g(f, "status"); to = g(f, "to"); if (to == "") to = "none"
          # Trạng thái phải nằm trong quy ước (master.md mục 1): trạng thái tự đặt thì monitor, watch.sh không hiểu
          ok = (k == "spec") ? "draft review in_dev acceptance delivered done cancelled" \
             : (k == "task") ? "review reviewed ready in_progress in_test reopened verified done" \
             : (k == "q") ? "open answered closed" : "open fixed closed"
          if (st != "" && !has(ok, st)) { o = ok; gsub(/ /, ", ", o); print "`" rel "`: status: " st " không có trong quy ước (" o ")" }
          # Người được giao (assignee, tester, master) phải có trong agents.txt, kể cả khi chưa đến lượt họ:
          # bắt lỗi ngay lúc Master viết file việc, trước khi to: chuyển tới một ID không ai đánh thức được
          split("assignee tester master", ks, " ")
          for (j = 1; j <= 3; j++) { v = g(f, ks[j]); if (v != "" && !has(ids, v)) print "`" rel "`: " ks[j] ": " v " không có trong agents.txt" }
          # Tester không được cùng model với Coder của việc, và của các việc nó nối tiếp (depends_on): Tester kiểm cả chuỗi.
          # Kiểm cả lúc tính năng còn draft, để bắt ngay khi Master chia việc. Tester là Master thì không biết model: bỏ qua
          if (k == "task" && st != "done" && st != "verified") {
            tv = g(f, "tester"); tm = (tv in model) ? model[tv] : ""
            if (tm != "") {
              b = rel; sub(/.*\//, "", b); sub(/\.md$/, "", b)
              qn = 1; qq[1] = b; qh = 1; sn = " "; coders = ""
              while (qh <= qn) {
                t1 = qq[qh++]
                if (index(sn, " " t1 " ")) continue
                sn = sn t1 " "
                if (!((d, t1) in task)) continue
                tf = task[d, t1]; a = g(tf, "assignee")
                if (a != "" && !has(coders, a)) coders = coders " " a
                dep = g(tf, "depends_on"); gsub(/\[/, " ", dep); gsub(/\]/, " ", dep); gsub(/[",\047]/, " ", dep)
                m = split(dep, dd, " "); for (x = 1; x <= m; x++) qq[++qn] = dd[x]
              }
              m = split(coders, cc, " ")
              for (x = 1; x <= m; x++) if ((cc[x] in model) && model[cc[x]] == tm)
                print "`" rel "`: tester: " tv " cùng model (" tm ") với Coder " cc[x] ". Tester không được cùng model với Coder: chọn Tester khác, hay nhờ chủ dự án thêm một agent khác model vào agents.txt"
            }
          }
          if (!has(ids, to)) { print "`" rel "`: to: " to " không có trong agents.txt"; continue }
          # Tính năng đang viết tài liệu, đã giao (chờ MR merge) hay đã xong: chỉ kiểm ID
          if (sst == "draft" || sst == "done" || sst == "delivered") continue
          if (k == "task") {
            if ((st == "ready" || st == "in_progress" || st == "reopened") && to != "none") busy[++nb] = to SUBSEP (fmaster != "" ? fmaster : "?") SUBSEP d
            if (to == "none") {
              if (has("review reviewed ready in_progress in_test reopened", st)) {
                # Việc "Kế hoạch kiểm thử" (kind: test-plan) của tính năng tạo trước khi bỏ loại việc này: bình thường
                if (st == "reviewed" && g(f, "kind") == "test-plan") {}
                else if (!openq(d, g(f, "blocked_by"))) print "`" rel "`: không ai cầm (status: " st ", to: none, không còn câu hỏi nào đang mở)"
              }
            } else {
              want = (st == "in_test") ? g(f, "tester") : has("ready in_progress reopened", st) ? g(f, "assignee") : ""
              if (want != "" && to != want) print "`" rel "`: status: " st " nhưng to: " to " (lẽ ra là " want ")"
            }
          } else if (k == "q") {
            if ((st == "open" || st == "answered") && to == "none") print "`" rel "`: câu hỏi " st " mà to: none, không ai cầm"
            if ((st == "answered" || st == "closed") && !src[f]) print "`" rel "`: câu trả lời chưa có dòng \"Nguồn:\""
          } else if (k == "bug") {
            if ((st == "open" || st == "fixed") && to == "none") print "`" rel "`: lỗi " st " mà to: none, không ai cầm"
          }
          if (staleh > 0 && to != "none" && to != "owner" && (full[f] in old)) print "`" rel "`: chờ " to " đã hơn " staleh " giờ mà không đổi"
        }
      }
      # Một ID có việc dở ở tính năng của hai Master khác nhau: hai phiên sẽ cùng gọi một ID, giẫm lên nhau
      for (i = 1; i <= nb; i++) {
        split(busy[i], bx, SUBSEP)
        if (!((bx[1], bx[2]) in bm)) { bm[bx[1], bx[2]] = 1; bn[bx[1]]++; ms[bx[1]] = ms[bx[1]] (ms[bx[1]] == "" ? "" : ",") bx[2] }
        fs[bx[1]] = fs[bx[1]] (fs[bx[1]] == "" ? "" : ",") bx[3]
      }
      for (id in bn) if (bn[id] > 1)
        print "`agents.txt`: " id " đang có việc dở ở nhiều Master (" ms[id] ": " fs[id] "). Mỗi ID chỉ làm cho một Master một lúc: giao cho ID khác"
    }' "$W"/F-*/SPEC.md "$W"/F-*/tasks/*.md "$W"/F-*/questions/*.md "$W"/F-*/bugs/*.md > "$RUN/lint.awk"
  rc=$?
  # awk lỗi thì phải hiện ra, không được lặng lẽ thành "không có gì bất thường"
  [ "$rc" = 0 ] || echo "\`watch.sh\`: lint lỗi (awk mã $rc), các bất thường của tính năng chưa được kiểm. Chạy sh workflow/watch.sh --lint để xem lỗi"
  [ -f "$RUN/lint.awk" ] && while IFS= read -r line; do
    case "$line" in
      "$T?merged$T"*)
        rest=${line#"$T?merged$T"}; b=${rest%%"$T"*}
        [ "$(is_merged_c "$b")" = yes ] && printf '%s\n' "${rest#*"$T"}" ;;
      *) printf '%s\n' "$line" ;;
    esac
  done < "$RUN/lint.awk"
  rm -f "$RUN/lint.awk"
  # Dòng .now: chỉ Master ghi; dòng của Master nói về nhánh đã merge thì đã cũ
  for nf in "$RUN"/*.now; do
    [ -f "$nf" ] || continue
    id=$(basename "$nf" .now); txt=$(head -n 1 "$nf" | tr -d '\r'); [ -n "$txt" ] || continue
    case "$masters" in
      *" $id "*)
        branches_in "$txt" | while read -r b; do
          [ "$(is_merged_c "$b")" = yes ] && echo "\`.run/$id.now\`: nói về $b, nhánh này đã merge vào $base: dòng trạng thái đã cũ, $id dọn và cập nhật"
        done ;;
      *) echo "\`.run/$id.now\`: chỉ Master ghi .now ($id không phải Master trong agents.txt); việc đang chờ ghi vào file việc và to:" ;;
    esac
  done
  # .hist: giờ xong trước giờ bắt đầu (ghi theo trí nhớ thay vì lấy giờ thật)
  for hf in "$RUN"/*.hist; do
    [ -f "$hf" ] || continue
    awk -v f="$(basename "$hf")" 'NF >= 2 && $2 < $1 { printf "`.run/%s`: dòng %d có giờ xong (%s) trước giờ bắt đầu (%s); lấy giờ thật bằng date khi ghi\n", f, NR, $2, $1 }' "$hf" | head -n 3
  done
  # Subagent của Claude Code: giá trị trong phần đầu file có ": " hay " #" mà không đặt trong ngoặc kép thì YAML
  # hỏng, Claude Code lặng lẽ bỏ qua cả agent đó và Master không gọi được
  for af in "$ROOT"/.claude/agents/*.md; do
    [ -f "$af" ] || continue
    if awk 'NR==1 { next } /^---/ { exit } { v = $0; sub(/^[A-Za-z_]+:[ \t]*/, "", v); sub(/\r$/, "", v)
          if (v !~ /^".*"$/ && (v ~ /: / || v ~ / #/)) { bad = 1; exit } } END { exit !bad }' "$af"; then
      echo "\`.claude/agents/$(basename "$af")\`: phần đầu file có \": \" trong một giá trị mà không đặt trong ngoặc kép, Claude Code sẽ bỏ qua subagent này"
    fi
  done
  # Lệnh của agent auto, window có dấu nháy chưa đóng: watch.sh không chạy được lệnh đó
  grep -v '^[[:space:]]*#' "$AGENTS" | while read -r id role mode cmd; do
    case "$mode" in auto|window) split_cmd "$cmd" >/dev/null || echo "\`agents.txt\`: lệnh của $id có dấu nháy chưa đóng" ;; esac
  done
  # File trao đổi ghi nhầm trong worktree (AGENTS.md mục 4): watch.sh và Master không đọc ở đó, nên không ai được đánh
  # thức. WORKFLOW_IN_GIT=no: worktree không có workflow/ nào, có thư mục F-* là ghi nhầm. yes: worktree có bản sao đã
  # commit, file trong đó khác bản commit là ghi nhầm
  wig=$(sed -n 's/^WORKFLOW_IN_GIT=//p' "$W/project.conf" 2>/dev/null | tail -n 1 | tr -d '\r" ')
  git -C "$ROOT" worktree list --porcelain 2>/dev/null | awk '/^worktree / { if (n++) print substr($0, 10) }' | while IFS= read -r wt; do
    [ -d "$wt/workflow" ] || continue
    if [ "$wig" = yes ]; then
      ch=$(git -C "$wt" status --porcelain -- workflow 2>/dev/null | awk '{ sub(/^.../, ""); printf "%s%s", (n++ ? ", " : ""), $0 } n == 3 { exit }')
    else
      ch=$(cd "$wt/workflow" && for d in F-*/; do [ -d "$d" ] && printf '%s ' "workflow/${d%/}"; done)
    fi
    # Chỉ tên thư mục worktree, không đường dẫn đầy đủ: dòng này có thể đi qua Telegram (đường dẫn có tên người dùng)
    [ -n "$ch" ] && echo "\`worktree ${wt##*/}\`: có file trao đổi ghi trong worktree ($(echo $ch)). File trong workflow/ chỉ sửa ở thư mục gốc dự án: chép phần sửa về đó, rồi xoá hay trả lại bản trong worktree"
  done
}

# Chữ ký nội dung của một danh sách file (để biết có gì thay đổi)
sig_of() {
  [ -n "$1" ] || { echo "empty"; return; }
  # shellcheck disable=SC2086
  (cd "$W" && echo "$1" && cat $1) | cksum | awk '{print $1}'
}

# make_prompt <id> <vai> <danh sách file>: lời nhắn cho agent, chỉ trỏ tới đúng file cần đọc
make_prompt() {
  list=$(echo $3)   # gộp các dòng thành một dòng, cách nhau một khoảng trắng
  if [ "$2" = "master" ]; then
    echo "Xử lý việc đang chờ (to: $1): $list"
  else
    echo "Đọc AGENTS.md và workflow/roles/$2.md rồi làm theo. ID của bạn: $1. Vai: $2. Các file đang chờ bạn (to: $1): $list. Chỉ xử lý những file đó. File trong workflow/ luôn sửa ở thư mục bạn đang được mở (thư mục gốc dự án), không sửa bản trong worktree. Xong phần của mình thì đổi to: sang người kế tiếp. Trả lời ngắn."
  fi
}

# to_clipboard: chép stdin vào clipboard nếu máy có công cụ phù hợp (Windows, macOS, Linux)
to_clipboard() {
  if command -v clip.exe >/dev/null 2>&1 && command -v iconv >/dev/null 2>&1; then
    # clip.exe chỉ hiểu đúng tiếng Việt khi nhận UTF-16LE
    # clip.exe in "ERROR: Access is denied." khi ứng dụng khác đang giữ clipboard: ẩn đi, nơi gọi báo câu dễ hiểu
    iconv -f UTF-8 -t UTF-16LE | clip.exe 2>/dev/null
  elif command -v pbcopy >/dev/null 2>&1; then pbcopy
  elif command -v wl-copy >/dev/null 2>&1; then wl-copy
  elif command -v xclip >/dev/null 2>&1; then xclip -selection clipboard
  else cat >/dev/null; return 1
  fi
}

# prune_logs <id>: trước khi tạo log mới cho agent, xoá log cũ của nó, chỉ để lại KEEPLOGS - 1 log mới nhất (tên log
# bắt đầu bằng ngày giờ nên thứ tự tên là thứ tự thời gian). Không dọn thì logs/ phình mãi, monitor liệt kê chậm dần
prune_logs() {
  [ "$KEEPLOGS" -gt 0 ] || return 0
  ls "$LOGS" 2>/dev/null | awk -v id="$1" -v k="$((KEEPLOGS - 1))" '
    /^[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9]-/ && substr($0, 17) == id ".log" { a[++n] = $0 }
    END { for (i = 1; i <= n - k; i++) print a[i] }' | while IFS= read -r n; do rm -f "$LOGS/$n"; done
}

# split_cmd <lệnh>: tách lệnh trong agents.txt thành từng tham số, mỗi dòng một tham số. Chỉ hiểu dấu nháy "…" và '…'
# (giữ khoảng trắng bên trong, "" là tham số rỗng); \, $, ;, | là chữ thường, không chạy gì: đường dẫn Windows C:\…
# vẫn dùng được, và một dòng agents.txt sai không chạy lệnh ngoài ý muốn. Dấu nháy chưa đóng: mã 1, không in gì.
split_cmd() {
  printf '%s\n' "$1" | awk '{
    s = $0; sub(/\r$/, "", s); n = length(s); a = ""; w = 0; q = ""; out = ""
    for (i = 1; i <= n; i++) {
      c = substr(s, i, 1)
      if (q != "") { if (c == q) q = ""; else a = a c; continue }
      if (c == "\"" || c == "\047") { q = c; w = 1; continue }
      if (c == " " || c == "\t") { if (w) { out = out a "\n"; a = ""; w = 0 } continue }
      a = a c; w = 1
    }
    if (q != "") exit 1
    if (w) out = out a "\n"
    printf "%s", out
  }'
}
# shq <chuỗi>: đặt trong dấu nháy đơn để ghép vào một script sh
shq() { printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"; }

# open_window <id> <vai> <lệnh> <danh sách file>: mở cửa sổ terminal mới chạy công cụ ở dạng tương tác
open_window() {
  id="$1"; role="$2"; cmd="$3"; files="$4"
  args=$(split_cmd "$cmd") || { notify "❌" "Lệnh của $id có dấu nháy chưa đóng" "Sửa dòng $id trong workflow/agents.txt"; return; }
  # Lệnh ghép vào script của cửa sổ: từng tham số trong dấu nháy đơn, để script chỉ chạy đúng lệnh đó
  cmdq=$(printf '%s\n' "$args" | while IFS= read -r a; do printf '%s ' "$(shq "$a")"; done)
  make_prompt "$id" "$role" "$files" > "$RUN/$id.prompt"
  prune_logs "$id"
  log="$LOGS/$(date '+%Y%m%d-%H%M%S')-$id.log"
  printf '[mở cửa sổ %s, lệnh: %s]\n' "$(date '+%H:%M:%S')" "$cmd" > "$log"
  launcher="$RUN/$id.window.sh"
  cat > "$launcher" <<EOF
#!/usr/bin/env sh
# Do watch.sh sinh để mở cửa sổ cho $id. Đừng sửa tay.
cd "$ROOT" || exit 1
echo \$\$ > "$RUN/$id.pid"
printf '\033]0;%s\007' "$id ($role)"
echo "== $id ($role) == Cửa sổ do watch.sh mở. Lời nhắn đã gửi sẵn cho công cụ."
$cmdq"\$(cat "$RUN/$id.prompt")"
code=\$?
echo "[kết thúc, mã \$code]" >> "$log"
rm -f "$RUN/$id.pid"
echo
echo "Công cụ đã thoát (mã \$code). Bấm Enter để đóng cửa sổ."
read -r _
EOF
  if command -v wt.exe >/dev/null 2>&1 && command -v cygpath >/dev/null 2>&1; then
    # Windows Terminal: chạy Git Bash trong một cửa sổ mới
    wt.exe -w new nt --title "$id" "$(cygpath -w /)\\bin\\bash.exe" --login "$(cygpath -w "$launcher")" >/dev/null 2>&1 &
  elif command -v mintty >/dev/null 2>&1; then
    mintty -t "$id" /bin/sh "$launcher" >/dev/null 2>&1 &
  elif command -v osascript >/dev/null 2>&1; then
    osascript -e "tell application \"Terminal\" to do script \"sh '$launcher'\"" >/dev/null 2>&1
  elif command -v x-terminal-emulator >/dev/null 2>&1; then
    x-terminal-emulator -e sh "$launcher" >/dev/null 2>&1 &
  else
    notify "❌" "Không mở được cửa sổ cho $id" "Máy không có Windows Terminal, mintty, Terminal (macOS) hay x-terminal-emulator. Chạy tay ở thư mục gốc dự án: sh ${launcher#$ROOT/}"
    return
  fi
  say "Mở cửa sổ cho $id ($role)."
}

wake() { # wake <id> <vai> <lệnh> <danh sách file>
  id="$1"; role="$2"; cmd="$3"; files="$4"
  args=$(split_cmd "$cmd") || { notify "❌" "Lệnh của $id có dấu nháy chưa đóng" "Sửa dòng $id trong workflow/agents.txt"; return; }
  prompt=$(make_prompt "$id" "$role" "$files")
  prune_logs "$id"
  log="$LOGS/$(date '+%Y%m%d-%H%M%S')-$id.log"
  tmo=0
  [ "$TIMEOUT" -gt 0 ] && [ "$HAS_TIMEOUT" = 1 ] && tmo=1
  (
    cd "$ROOT" || exit 1
    set --
    while IFS= read -r a; do set -- "$@" "$a"; done <<EOF
$args
EOF
    if [ "$tmo" = 1 ]; then timeout "${TIMEOUT}m" "$@" "$prompt"; else "$@" "$prompt"; fi > "$log" 2>&1 < /dev/null
    code=$?
    echo "[kết thúc, mã $code]" >> "$log"
    if [ "$tmo" = 1 ] && [ "$code" = 124 ]; then
      echo "[hết giờ: chạy quá $TIMEOUT phút nên bị dừng]" >> "$log"
      rm -f "$RUN/$id.retry"
      notify "❌" "$id chạy quá $TIMEOUT phút, đã bị dừng" "Vai $role. Xem log ${log#$ROOT/}"
    elif [ "$code" != 0 ]; then
      # Lỗi mà file chờ không đổi thì chữ ký như cũ, agent sẽ không bao giờ được đánh thức lại. Lỗi thường là tạm thời
      # (hết hạn mức, mạng): hẹn thử lại sau RETRYWAIT phút, tối đa RETRY lần. .retry: "<giờ được thử> <số lần đã hẹn>"
      n=$(awk '{ print $2 + 0; exit }' "$RUN/$id.retry" 2>/dev/null); n=${n:-0}
      if [ "$n" -lt "$RETRY" ]; then
        echo "$(( $(date +%s) + RETRYWAIT * 60 )) $((n + 1))" > "$RUN/$id.retry"
        notify "❌" "$id kết thúc với lỗi (mã $code)" "Vai $role. Sẽ thử lại sau $RETRYWAIT phút (lần $((n + 1))/$RETRY). Xem log ${log#$ROOT/}"
      else
        rm -f "$RUN/$id.retry"
        more=""; [ "$RETRY" -gt 0 ] && more=" Đã thử lại $RETRY lần, không thử nữa: sửa xong thì chạy sh workflow/watch.sh --resume $id."
        notify "❌" "$id kết thúc với lỗi (mã $code)" "Vai $role.$more Xem log ${log#$ROOT/}"
      fi
    else
      rm -f "$RUN/$id.retry"
    fi
  ) &
  echo $! > "$RUN/$id.pid"
  say "Đánh thức $id ($role). Log: ${log#$ROOT/}"
}

write_status() { # write_status <kết quả scan>
  data="$1"; out="$W/STATUS.md"; tmp="$RUN/STATUS.tmp"
  {
    echo "# Trạng thái"
    echo
    echo "_Do watch.sh tự sinh lúc $(date '+%d/%m/%Y %H:%M'). Đừng sửa tay._"
    echo
    echo "## Chờ bạn"
    echo
    owner=$(echo "$data" | awk -F'|' '$1=="owner"')
    if [ -n "$owner" ]; then owner_lines "$owner"; else echo "Không có."; fi
    echo
    echo "## Bất thường"
    echo
    if [ -s "$RUN/lint.txt" ]; then sed 's/^/- /' "$RUN/lint.txt"; else echo "Không có."; fi
    echo
    echo "## Agent"
    echo
    echo "| Agent | Vai | Đánh thức | Đang chạy | File đang chờ |"
    echo "|---|---|---|---|---|"
    grep -v '^[[:space:]]*#' "$AGENTS" | grep -v '^[[:space:]]*$' | while read -r id role mode rest; do
      n=$(echo "$data" | awk -F'|' -v a="$id" '$1==a' | grep -c . )
      running="không"; running "$id" && running="**đang chạy**"
      [ -f "$RUN/$id.paused" ] && running="⏸ **tạm dừng** từ $(cat "$RUN/$id.paused"), chạy lại: \`sh workflow/watch.sh --resume $id\`"
      list=$(echo "$data" | awk -F'|' -v a="$id" '$1==a {printf "%s ", $3}')
      warn=""
      if [ "$n" -gt 0 ] && ! running "$id" && [ -f "$RUN/$id.sig" ] && [ "$mode" = "auto" ]; then
        files=$(echo "$data" | awk -F'|' -v a="$id" '$1==a {print $3}')
        [ "$(sig_of "$files")" = "$(cat "$RUN/$id.sig")" ] && warn=" ⚠ đã đánh thức nhưng chưa xử lý xong, xem log"
      fi
      echo "| $id | $role | $mode | $running | ${list:-–}$warn |"
    done
    echo
    echo "## Tính năng"
    # Một lệnh awk cho mọi tính năng (không phải một lệnh mỗi thư mục: vài trăm tính năng cũ là vài chục giây mỗi vòng
    # quét trên Windows). Thứ tự tính năng theo glob, cả thư mục chưa có file nào
    printf '%s\n' "$data" | WS_DIRS="$(printf '%s\n' "$W"/F-*/)" awk -F'|' -v pre="$W/" '
      { i = index($3, "/"); if (i) { d = substr($3, 1, i - 1); rows[d] = rows[d] sprintf("| `%s` | %s | %s | %s |\n", substr($3, i + 1), $4, $2, $1) } }
      END {
        n = split(ENVIRON["WS_DIRS"], ds, "\n")
        for (j = 1; j <= n; j++) {
          d = ds[j]; if (index(d, pre) == 1) d = substr(d, length(pre) + 1); sub(/\/$/, "", d)
          if (d == "" || index(d, "*")) continue
          printf "\n### %s\n\n| File | Tiêu đề | Trạng thái | Đang chờ |\n|---|---|---|---|\n%s", d, rows[d]
        }
      }'
  } > "$tmp"
  # Chỉ ghi khi nội dung (bỏ dòng giờ) thay đổi, để file không đổi liên tục
  if [ ! -f "$out" ] || [ "$(grep -v '^_Do watch.sh' "$tmp")" != "$(grep -v '^_Do watch.sh' "$out")" ]; then
    mv "$tmp" "$out"
  else
    rm -f "$tmp"
  fi
}

# lint_sig: dấu của mọi thứ merged_scan và lint đọc (nội dung file trao đổi, .now, .hist, agents.txt, các nhánh git).
# Một lệnh cat và một lệnh git, rẻ hơn nhiều so với chạy lại hai bước đó mỗi 30 giây. Lấy theo nội dung chứ không theo
# giờ sửa: chạy được cả trên macOS (ls --time-style chỉ có ở bản GNU), và không bỏ sót hai lần sửa trong cùng một giây
LAST_LINT=0; LAST_LINT_SIG=""; LINT_EVERY=300
lint_sig() {
  {
    for f in "$W"/F-*/*.md "$W"/F-*/*/*.md "$RUN"/*.now "$RUN"/*.hist "$AGENTS" "$W/project.conf" "$ROOT"/.claude/agents/*.md; do
      [ -f "$f" ] && printf '%s\n' "$f"
    done
    cat "$W"/F-*/*.md "$W"/F-*/*/*.md "$RUN"/*.now "$RUN"/*.hist "$AGENTS" "$W/project.conf" "$ROOT"/.claude/agents/*.md 2>/dev/null
    git -C "$ROOT" for-each-ref --format='%(refname) %(objectname)' refs/heads refs/remotes/origin 2>/dev/null
  } | cksum
}

# owner_items <scan>: ghi $RUN/owner.items, mỗi việc đang chờ chủ dự án một dòng "<khoá>\t<dòng đầu>\t<dòng sau>" (HTML):
#   - file có to: owner: tài liệu chờ duyệt, chờ nghiệm thu (kèm server đang chạy), câu hỏi;
#   - dòng "Chờ bạn: …" trong .now của Master: Master chờ bạn trong phiên chat mà không có file nào. Dòng nói về tính
#     năng đã có file chờ bạn thì bỏ, khỏi báo hai lần.
owner_items() {
  T=$(printf '\t')
  echo "$1" | awk -F'|' '$1 == "owner"' | while IFS='|' read -r _ st p ti; do
    d=${p%%/*}; code=$(printf '%s' "$d" | sed 's/^\(F-[0-9]*\).*/\1/')
    ft=$(echo "$1" | awk -F'|' -v s="$d/SPEC.md" '$3 == s { print $4; exit }')
    m=""; [ -f "$W/$d/SPEC.md" ] && m=$(fm "$W/$d/SPEC.md" master); m=${m:-Master}
    case "$p" in
      */SPEC.md)
        if [ "$st" = acceptance ]; then
          sv=$(fm "$W/$p" server | awk '{ print $1 }')
          a="Nghiệm thu: thử theo mục \"Cách thử\"${sv:+ ở $sv}, ổn thì nói \"đạt\" với $m"
        else
          a="Duyệt tài liệu: đọc SPEC.md rồi nói \"duyệt\" với $m"
        fi ;;
      */questions/*) a="Câu hỏi: $ti (trả lời trong phiên chat của $m)" ;;
      *) a="Cần bạn xem $(short_files "$p"): $ti" ;;
    esac
    printf 'f:%s:%s%s<b>%s</b> · %s%s%s\n' "$p" "$st" "$T" "$code" "$(printf '%s' "$ft" | esc_html)" "$T" "$(printf '%s' "$a" | esc_html)"
  done > "$RUN/owner.items"
  grep -v '^[[:space:]]*#' "$AGENTS" | awk '$2 == "master" { print $1 }' | while read -r id; do
    txt=$(head -n 1 "$RUN/$id.now" 2>/dev/null | tr -d '\r')
    case "$txt" in "Chờ bạn:"*) ;; *) continue ;; esac
    rest=$(printf '%s' "${txt#Chờ bạn:}" | sed 's/^[[:space:]]*//')
    # Tính năng đầu tiên dòng này nhắc tới mà chưa có file chờ bạn. Mọi tính năng nhắc tới đều đã có file thì là trùng:
    # bỏ. Còn một tính năng chưa có ("nghiệm thu F-001 và duyệt F-002", chỉ F-001 có file) thì vẫn báo
    codes=$(printf '%s' "$txt" | grep -oE 'F-[0-9]+' | awk '!s[$0]++')
    code=""
    for c in $codes; do grep -q "^f:$c-" "$RUN/owner.items" || { code=$c; break; }; done
    [ -n "$codes" ] && [ -z "$code" ] && continue
    if [ -n "$code" ]; then
      ft=$(echo "$1" | awk -F'|' -v c="$code-" 'index($3, c) == 1 && $3 ~ /\/SPEC\.md$/ { print $4; exit }')
      h="<b>$code</b>${ft:+ · $(printf '%s' "$ft" | esc_html)}"
    else
      h="<b>$id</b>"
    fi
    printf 'n:%s:%s%s%s%s%s\n' "$id" "$txt" "$T" "$h" "$T" "$(printf '%s: %s' "$id" "$rest" | esc_html)"
  done >> "$RUN/owner.items"
}

# notify_owner <scan>: báo Telegram các việc MỚI chờ chủ dự án (chưa có ở lượt trước). Việc đã báo mà vẫn còn thì thôi;
# việc đã xong rồi lại xuất hiện thì báo lại. Tối đa 6 việc một tin.
notify_owner() {
  owner_items "$1"
  [ -f "$RUN/owner.seen" ] || : > "$RUN/owner.seen"
  new=$(awk -F'\t' 'FILENAME == ARGV[1] { seen[$1] = 1; next } !($1 in seen)' "$RUN/owner.seen" "$RUN/owner.items")
  cut -f1 "$RUN/owner.items" > "$RUN/owner.seen"
  [ -n "$new" ] || return 0
  n=$(printf '%s\n' "$new" | grep -c .); total=$(grep -c . "$RUN/owner.items")
  body=$(printf '%s\n' "$new" | awk -F'\t' -v n="$n" 'NR <= 6 { printf "%s%s\n   %s\n", (NR > 1 ? "\n" : ""), $2, $3 } NR == 7 { printf "\n… và %d việc nữa\n", n - 6 }')
  [ "$total" -gt "$n" ] && body="$body

Tổng cộng $total việc đang chờ bạn (xem monitor)."
  notify_html "🔴" "CẦN BẠN ($n)" "$body"
}

# notify_lint: báo Telegram các dòng bất thường MỚI (chưa có ở lượt trước), tối đa 6 dòng, đường dẫn rút gọn thành mã
# (F-041 T-01). Dòng nhật ký .hist ghi sai giờ là việc dọn dẹp: chỉ đếm, và riêng chúng thì không gửi tin.
# Dòng báo nhánh đã merge, việc treo tới lúc làm có dấu ✅: việc cần làm, không phải lỗi.
notify_lint() {
  [ -f "$RUN/lint.seen" ] || : > "$RUN/lint.seen"
  [ -f "$RUN/lint.txt" ] || : > "$RUN/lint.txt"
  new=$(awk 'FILENAME == ARGV[1] { seen[$0] = 1; next } !($0 in seen)' "$RUN/lint.seen" "$RUN/lint.txt")
  cp "$RUN/lint.txt" "$RUN/lint.seen"
  [ -n "$new" ] || return 0
  minor=$(printf '%s\n' "$new" | grep -c '^`\.run/[^`]*\.hist`')
  main=$(printf '%s\n' "$new" | grep -v '^`\.run/[^`]*\.hist`')
  [ -n "$main" ] || return 0
  n=$(printf '%s\n' "$main" | grep -c .)
  body=$(printf '%s\n' "$main" | sed 's#`\(F-[0-9]*\)[^/`]*/SPEC\.md`#\1#g; s#`\(F-[0-9]*\)[^/`]*/[a-z]*/\([^/`]*\)\.md`#\1 \2#g; s#`##g' \
    | esc_html | awk -v n="$n" 'NR <= 6 { print ((/đã merge|tới lúc làm/) ? "✅ " : "• ") $0 } NR == 7 { print "… và " (n - 6) " dòng nữa" }')
  [ "$minor" -gt 0 ] && body="$body
+ $minor dòng nhật ký .hist ghi sai giờ (dọn dẹp, xem monitor)"
  notify_html "⚠️" "BẤT THƯỜNG MỚI ($n)" "$body

Nói với Master: \"Xử lý việc đang chờ\"."
}

tick() {
  data=$(scan)
  beat
  # Agent trong agents.txt
  grep -v '^[[:space:]]*#' "$AGENTS" | grep -v '^[[:space:]]*$' | while read -r id role mode cmd; do
    # subagent: Master tự gọi trong phiên chat của nó, watch.sh không đánh thức và không báo
    [ "$mode" = "subagent" ] && continue
    # Dọn dấu "đang chạy" của tiến trình đã chết (ví dụ cửa sổ bị đóng bằng nút X)
    [ -f "$RUN/$id.pid" ] && ! running "$id" && rm -f "$RUN/$id.pid"
    files=$(echo "$data" | awk -F'|' -v a="$id" '$1==a {print $3}')
    [ -n "$files" ] || { rm -f "$RUN/$id.sig" "$RUN/$id.retry"; continue; }
    [ "$mode" = "auto" ] && running "$id" && continue
    if [ "$mode" = "window" ] && running "$id"; then
      # Cửa sổ đang mở: agent tự sửa file của nó là bình thường; chỉ báo khi có FILE MỚI chờ nó
      new=$(echo "$files" | while read -r f; do grep -qxF "$f" "$RUN/$id.list" 2>/dev/null || echo "$f"; done)
      if [ -n "$new" ]; then
        echo "$files" > "$RUN/$id.list"; job_of "$files" > "$RUN/$id.job"
        notify "🔔" "Có việc mới cho $id" "Cửa sổ của $id ($role) đang mở: gõ vào đó \"Xử lý việc đang chờ\". Việc mới: $(short_files "$new")"
      fi
      continue
    fi
    s=$(sig_of "$files")
    if [ -f "$RUN/$id.sig" ] && [ "$s" = "$(cat "$RUN/$id.sig")" ]; then
      # File chờ không đổi: chỉ đánh thức lại khi lần chạy trước lỗi và đã tới giờ thử lại (wake ghi .retry)
      [ "$mode" = auto ] && [ -f "$RUN/$id.retry" ] && [ "$(awk '{ print $1 + 0; exit }' "$RUN/$id.retry")" -le "$(date +%s)" ] || continue
    else
      rm -f "$RUN/$id.retry"   # file đã đổi: việc mới, đếm lại từ đầu
    fi
    if [ "$mode" = "auto" ] || [ "$mode" = "window" ]; then
      # Đang tạm dừng: chờ chủ dự án xem rồi chạy --resume
      [ -f "$RUN/$id.paused" ] && continue
      if [ "$MAXWAKES" -gt 0 ] && [ "$(wake_count "$id")" -ge "$MAXWAKES" ]; then
        date '+%d/%m %H:%M' > "$RUN/$id.paused"
        notify "⏸" "Tạm dừng $id" "Đã đánh thức $id ($role) $MAXWAKES lần trong 1 giờ mà vẫn còn việc chờ nó, có thể đang lặp. Việc: $(short_files "$files"). Xem log trong workflow/logs/. Xong thì chạy: sh workflow/watch.sh --resume $id"
        continue
      fi
      date +%s >> "$RUN/$id.wakes"
    fi
    echo "$s" > "$RUN/$id.sig"
    case "$mode" in auto|window) job_of "$files" > "$RUN/$id.job" ;; esac
    case "$mode" in
      auto) wake "$id" "$role" "$cmd" "$files" ;;
      window) echo "$files" > "$RUN/$id.list"; open_window "$id" "$role" "$cmd" "$files" ;;
      *)
        make_prompt "$id" "$role" "$files" > "$RUN/$id.prompt"
        if to_clipboard < "$RUN/$id.prompt"; then where="đã chép vào clipboard, mở công cụ rồi dán"; else where="không chép được vào clipboard (ứng dụng khác đang giữ hoặc máy đang khoá), lời nhắn ở workflow/.run/$id.prompt"; fi
        notify "🔔" "Có việc cho $id ($role)" "Việc: $(short_files "$files"). Lời nhắn $where." ;;
    esac
  done
  # Việc chờ chủ dự án (file to: owner, dòng "Chờ bạn:" trong .now của Master): chỉ báo việc mới
  notify_owner "$data"
  beat
  # Nhánh đã merge và trạng thái bất thường: hai bước nặng nhất (nhiều lệnh git, fm). Chỉ chạy lại khi file trao đổi,
  # dòng .now hay nhánh git có thay đổi, hoặc đã quá LINT_EVERY giây (lint có kiểm "chờ quá STALE giờ", theo đồng hồ)
  sig=$(lint_sig); now=$(date +%s)
  if [ "$sig" != "$LAST_LINT_SIG" ] || [ $((now - LAST_LINT)) -ge "$LINT_EVERY" ] || [ ! -f "$RUN/lint.txt" ]; then
    LAST_LINT_SIG=$sig; LAST_LINT=$now
    rm -f "$RUN/ismerged.cache"
    # Nhánh đã merge (cho monitor: dòng "Chờ bạn" cũ thành "đã merge, chờ Master dọn")
    merged_scan > "$RUN/merged.tmp" 2>/dev/null && mv "$RUN/merged.tmp" "$RUN/merged.txt"
    beat
    # Trạng thái bất thường: ghi cho STATUS.md và monitor, báo khi danh sách thay đổi
    lint > "$RUN/lint.tmp" && mv "$RUN/lint.tmp" "$RUN/lint.txt"
    beat
  fi
  notify_lint
  write_status "$data"
}

# ---------- Chạy liên tục: một bản duy nhất, nhịp tim, kèm monitor ----------

watch_alive() { [ -f "$RUN/watch.pid" ] && kill -0 "$(cat "$RUN/watch.pid" 2>/dev/null)" 2>/dev/null; }

# monitor_stop: dừng monitor đang chạy (do watch.sh mở hay bạn tự mở) bằng lệnh dừng của chính nó.
# Không cần tìm PID: monitor ghi cổng và mã bí mật vào .run/, chỉ ai đọc được thư mục này mới dừng được.
monitor_stop() {
  [ -f "$RUN/monitor.token" ] && [ -f "$RUN/monitor.port" ] || return 1
  command -v node >/dev/null 2>&1 || return 1
  node -e '
    const fs = require("fs"), http = require("http");
    let token = "", port = 0;
    try { token = fs.readFileSync(process.argv[1], "utf8").trim(); port = +fs.readFileSync(process.argv[2], "utf8").trim(); } catch { process.exit(1); }
    const r = http.request({ host: "127.0.0.1", port, path: "/api/stop", method: "POST", headers: { "X-Token": token }, timeout: 3000 },
      res => process.exit(res.statusCode === 200 ? 0 : 1));
    r.on("error", () => process.exit(1)); r.on("timeout", () => { r.destroy(); process.exit(1); }); r.end();
  ' "$RUN/monitor.token" "$RUN/monitor.port"
}

MON_STARTED=0; MON_SIG=""
# monitor_up: monitor trên cổng $PORT có trả lời không (không dựa vào PID: monitor chạy tách khỏi terminal)
monitor_up() {
  node -e '
    const r = require("http").get({ host: "127.0.0.1", port: +process.argv[1], path: "/api/state", timeout: 3000 },
      res => { res.resume(); process.exit(res.statusCode === 200 ? 0 : 1); });
    r.on("error", () => process.exit(1)); r.on("timeout", () => { r.destroy(); process.exit(1); });
  ' "$PORT" 2>/dev/null
}
# monitor_start: mở monitor TÁCH khỏi terminal, để terminal của watch.sh bị đóng (hay watch.sh chết) thì monitor vẫn
# sống và hiện đỏ "watch.sh đã chết". Windows: Start-Process (tiến trình riêng); máy khác: nohup (và setsid nếu có).
monitor_start() {
  [ "$NOMON" = 1 ] && return
  command -v node >/dev/null 2>&1 || { say "Không có node (cần Node.js 18+), không mở monitor."; NOMON=1; return; }
  [ -f "$W/monitor.js" ] || { NOMON=1; return; }
  MON_SIG=$(cksum < "$W/monitor.js")
  case "$(uname -s 2>/dev/null)" in
    MINGW*|MSYS*|CYGWIN*)
      powershell.exe -NoProfile -Command "Start-Process -WindowStyle Hidden -FilePath node -ArgumentList '\"$W/monitor.js\"','--port','$PORT' -RedirectStandardOutput '$RUN/monitor.log' -RedirectStandardError '$RUN/monitor.err'" >/dev/null 2>&1 \
        || node "$W/monitor.js" --port "$PORT" > "$RUN/monitor.log" 2>&1 & ;;
    *)
      if command -v setsid >/dev/null 2>&1; then setsid nohup node "$W/monitor.js" --port "$PORT" > "$RUN/monitor.log" 2>&1 < /dev/null &
      else nohup node "$W/monitor.js" --port "$PORT" > "$RUN/monitor.log" 2>&1 < /dev/null &
      fi ;;
  esac
  i=0; while [ $i -lt 8 ] && ! monitor_up; do sleep 1; i=$((i + 1)); done
  if monitor_up; then
    MON_STARTED=1; say "Monitor: http://localhost:$PORT"
  else
    say "Không mở được monitor:"; cat "$RUN/monitor.log" "$RUN/monitor.err" 2>/dev/null | sed 's/^/    /'
    say "watch.sh vẫn chạy, không có monitor. Sửa xong thì: sh workflow/watch.sh --restart"
    NOMON=1
  fi
}

# monitor_check: mỗi vòng quét, monitor chết thì mở lại, monitor.js đổi thì nạp bản mới
monitor_check() {
  [ "$NOMON" = 1 ] && return
  if [ "$(cksum < "$W/monitor.js" 2>/dev/null)" != "$MON_SIG" ]; then
    say "monitor.js đã đổi, mở lại monitor."
    monitor_stop; sleep 1; monitor_start; return
  fi
  monitor_up || { say "Monitor đã dừng, mở lại."; monitor_start; }
}

# beat: nhịp tim "<giây> <chu kỳ> <pid> <số giây vòng quét trước>". Ghi cả giữa các bước của tick (vòng quét có thể
# lâu hơn ngưỡng 3 chu kỳ của monitor); số giây vòng trước để monitor nới ngưỡng thay vì báo nhầm "đã dừng".
# Chỉ vòng lặp chính ghi (IN_LOOP), để --once / --lint không giả làm watch.sh đang chạy.
TICK_SECS=0; IN_LOOP=0
beat() { [ "$IN_LOOP" = 1 ] || return 0; echo "$(date +%s) $INTERVAL $$ $TICK_SECS" > "$RUN/watch.beat"; }

# fetch_if_due: cứ FETCH phút thì `git fetch --prune origin` một lần (có remote origin), để dò MR đã merge.
# Chỉ watch.sh fetch theo lịch; Master dùng ref nó lấy về. Lỗi thì chỉ báo một dòng, không dừng.
LAST_FETCH=0
fetch_if_due() {
  [ "$FETCH" -gt 0 ] || return 0
  now=$(date +%s); [ $((now - LAST_FETCH)) -ge $((FETCH * 60)) ] || return 0
  LAST_FETCH=$now
  git -C "$ROOT" remote get-url origin >/dev/null 2>&1 || return 0
  if [ "$HAS_TIMEOUT" = 1 ]; then out=$(timeout 120 git -C "$ROOT" fetch --quiet --prune origin 2>&1)
  else out=$(git -C "$ROOT" fetch --quiet --prune origin 2>&1); fi
  [ $? -eq 0 ] || say "git fetch lỗi (sẽ thử lại sau $FETCH phút): $(printf '%s' "$out" | head -n 1)"
}

STOP_REASON=""; KEEP_MON=0
on_exit() {
  # Dừng chủ ý (Ctrl+C, --stop) thì dừng cả monitor. Terminal bị đóng thì để monitor sống, hiện đỏ cho chủ dự án thấy
  # (giữ nguyên nhịp tim cũ để monitor báo "watch.sh đã chết" thay vì "đang tắt")
  rm -f "$RUN/watch.pid"
  if [ "$KEEP_MON" = 1 ]; then return; fi
  [ "$MON_STARTED" = 1 ] && monitor_stop
  rm -f "$RUN/watch.beat"
  echo "$(date +%s) ${STOP_REASON:-thoát}" > "$RUN/watch.stopped"
}

do_stop() {
  any=0
  if watch_alive; then
    p=$(cat "$RUN/watch.pid"); kill "$p" 2>/dev/null
    i=0; while kill -0 "$p" 2>/dev/null && [ $i -lt 20 ]; do sleep 0.5; i=$((i + 1)); done
    if kill -0 "$p" 2>/dev/null; then
      kill -9 "$p" 2>/dev/null; rm -f "$RUN/watch.pid" "$RUN/watch.beat"
      echo "$(date +%s) lệnh --stop" > "$RUN/watch.stopped"
    fi
    echo "Đã dừng watch.sh (pid $p)."; any=1
  fi
  if monitor_stop; then echo "Đã dừng monitor."; any=1; fi
  [ "$any" = 1 ] || echo "Không có watch.sh hay monitor nào đang chạy (monitor bản cũ, nếu có, phải đóng terminal của nó)."
}

# Khi khởi động: chỉ dọn dấu "đang chạy" của tiến trình đã chết
for p in "$RUN"/*.pid; do
  [ -f "$p" ] || continue
  a=$(basename "$p" .pid)
  [ "$a" = monitor ] && continue   # PID của node trên Windows, kill -0 trong Git Bash không nhận; monitor tự dọn
  running "$a" || rm -f "$p"
done

if [ "$STOP" = 1 ]; then do_stop; exit 0; fi
if [ "$LINT" = "1" ]; then
  out=$(lint)
  if [ -n "$out" ]; then echo "Bất thường:"; echo "$out" | sed 's/^/- /'; exit 1; fi
  echo "Không có gì bất thường."; exit 0
fi
if [ "$ONCE" = "1" ]; then tick; exit 0; fi

[ "$RESTART" = 1 ] && do_stop
if watch_alive; then
  echo "watch.sh đang chạy rồi (pid $(cat "$RUN/watch.pid")). Dừng: sh workflow/watch.sh --stop. Chạy lại ở đây: sh workflow/watch.sh --restart"
  exit 1
fi
# Chạy từ bản sao trong .run/: sh đọc script dần dần trong lúc chạy, chép đè file đang chạy sẽ làm hỏng nó
if [ "${WATCH_SH_COPY:-}" != 1 ]; then
  cp "$W/watch.sh" "$RUN/watch.run.sh" || exit 1
  export WATCH_SH_COPY=1
  # shellcheck disable=SC2086
  exec sh "$RUN/watch.run.sh" $PASS_ARGS
fi
unset WATCH_SH_COPY

echo $$ > "$RUN/watch.pid"
rm -f "$RUN/watch.stopped"
trap on_exit EXIT
trap 'STOP_REASON="Ctrl+C"; exit 130' INT
trap 'STOP_REASON="lệnh --stop"; exit 143' TERM
trap 'STOP_REASON="terminal bị đóng"; KEEP_MON=1; exit 129' HUP
SRC_SIG=$(cksum < "$W/watch.sh")
IN_LOOP=1
beat
say "Bắt đầu theo dõi $W, quét mỗi $INTERVAL giây. Dừng: Ctrl+C, hoặc sh workflow/watch.sh --stop ở terminal khác."
monitor_start
while true; do
  t0=$(date +%s)
  fetch_if_due
  beat
  tick
  TICK_SECS=$(( $(date +%s) - t0 ))
  beat
  monitor_check
  # watch.sh vừa được cập nhật (ví dụ chép bộ khởi đầu mới): nạp lại bản mới, nếu file đã chép xong và đúng cú pháp
  s=$(cksum < "$W/watch.sh" 2>/dev/null)
  if [ -n "$s" ] && [ "$s" != "$SRC_SIG" ]; then
    sleep 1
    if [ "$(cksum < "$W/watch.sh" 2>/dev/null)" = "$s" ] && sh -n "$W/watch.sh" 2>/dev/null; then
      say "watch.sh đã được cập nhật, nạp lại bản mới."
      trap - EXIT INT TERM HUP
      [ "$MON_STARTED" = 1 ] && { monitor_stop; sleep 1; }
      rm -f "$RUN/watch.pid"
      # shellcheck disable=SC2086
      exec sh "$W/watch.sh" $PASS_ARGS
    fi
  fi
  # sleep chạy nền rồi wait: Ctrl+C hay --stop được xử lý ngay, không phải chờ hết chu kỳ
  sleep "$INTERVAL" & wait $!
done
