// Ba chỗ đọc phần đầu file (frontmatter) phải cho cùng kết quả: fm() và scan() trong watch.sh, frontmatter() trong
// monitor.js. Lệch nhau thì watch.sh đánh thức (hay báo) một đằng, monitor hiện một nẻo. Test lấy đúng mã của ba hàm
// từ bộ khởi đầu và chạy chúng trên cùng các dòng khó: "#" trong giá trị, chú thích, ngoặc, khoá lặp, CRLF.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NO_SH, sh } from './sh.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WF = path.join(REPO, 'starter-kit', 'workflow');

// frontmatter() lấy từ monitor.js (không chạy cả monitor: nó mở máy chủ)
const monSrc = fs.readFileSync(path.join(WF, 'monitor.js'), 'utf8');
const fnSrc = monSrc.match(/^function frontmatter\(text\) \{[\s\S]*?\n\}/m);
const frontmatter = new Function(fnSrc[0] + '\nreturn frontmatter;')();

// Các dòng khó; khoá "dup" lặp hai lần (lấy dòng đầu, như fm và scan)
const LINES = {
  hash: 'Sửa lỗi #123',
  cmt: 'review  # review | reviewed',
  colon: '"a: b"',
  single: "'x y'",
  endhash: 'x #',
  hashword: 'x #b',
  spaced: '   spaced   ',
  unclosed: '"unclosed',
  emptyq: '""',
  empty: '',
  tabcmt: 'x\t# chú thích sau tab',
};
const KEYS = [...Object.keys(LINES), 'dup', 'missing'];
const body = eol => ['---', ...Object.entries(LINES).map(([k, v]) => `${k}: ${v}`), 'dup: first', 'dup: second', '---', 'thân', ''].join(eol);

// Lệnh sh nạp các hàm awk dùng chung (AWK_VAL, AWK_FILES) của watch.sh, rồi tới hàm cần thử
const load = fn => `eval "$(sed -n "/^AWK_VAL='/,/^}'/p" watch.sh)"; eval "$(sed -n "/^AWK_FILES='/,/}'$/p" watch.sh)"; `
  + `eval "$(sed -n '/^${fn}() {/,/^}/p' watch.sh)"; `;

function tmp() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-'));
  fs.copyFileSync(path.join(WF, 'watch.sh'), path.join(d, 'watch.sh'));
  return d;
}

test('frontmatter: fm() trong watch.sh và frontmatter() trong monitor.js đọc giống nhau (LF và CRLF)', { skip: NO_SH }, () => {
  const d = tmp();
  try {
    for (const [name, eol] of [['lf.md', '\n'], ['crlf.md', '\r\n']]) {
      const text = body(eol);
      fs.writeFileSync(path.join(d, name), text);
      const script = load('fm') + 'f=$1; shift; for k in "$@"; do printf \'%s=%s\\n\' "$k" "$(fm "$f" "$k")"; done';
      const r = sh(['-c', script, 'sh', name, ...KEYS], { cwd: d });
      assert.equal(r.status, 0, r.stderr);
      const fromSh = Object.fromEntries(r.stdout.split('\n').filter(Boolean).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
      const js = frontmatter(text);
      const fromJs = Object.fromEntries(KEYS.map(k => [k, js[k] ?? '']));
      assert.deepEqual(fromSh, fromJs, name);
    }
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('frontmatter: scan() trong watch.sh đọc to, status, title giống monitor.js', { skip: NO_SH }, () => {
  const d = tmp();
  try {
    const files = {
      'F-001-a/SPEC.md': ['---', 'title: Sửa lỗi #123', 'status: review  # review | x', 'to: "owner"', '---', ''].join('\n'),
      'F-001-a/tasks/T-01.md': ['---', 'title: x #', 'title: thứ hai', "status: 'ready'", 'to: coder-01\t# chú thích', '---', ''].join('\r\n'),
      'F-001-a/tasks/T-02.md': ['---', 'title: "a: b"', 'status: ready', 'to:', '---', ''].join('\r\n'),
    };
    for (const [rel, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(d, 'w', rel)), { recursive: true });
      fs.writeFileSync(path.join(d, 'w', rel), text);
    }
    const script = load('scan') + 'W="$(pwd)/w"; scan';
    const r = sh(['-c', script], { cwd: d });
    assert.equal(r.status, 0, r.stderr);
    const fromSh = r.stdout.split('\n').filter(Boolean).sort();
    const fromJs = Object.entries(files).map(([rel, text]) => {
      const m = frontmatter(text);
      return [m.to || 'none', m.status || '', rel, m.title || ''].join('|');
    }).sort();
    assert.deepEqual(fromSh, fromJs);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
