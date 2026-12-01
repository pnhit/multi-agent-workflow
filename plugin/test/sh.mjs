// Tìm sh để test chạy watch.sh, notify.sh, hook git. Không có sh thì các test đó KHÔNG được lặng lẽ bỏ qua (node --test
// vẫn "xanh" mà chẳng kiểm gì): watch.test.mjs có một test báo lỗi khi thiếu sh.
// Windows: PowerShell (hay công cụ AI chạy lệnh bằng PowerShell) thường không có sh trong PATH dù đã cài Git. Lấy sh.exe
// đi kèm Git (<Git>/usr/bin/sh.exe, tìm từ chỗ của git.exe) và thêm thư mục đó vào PATH: watch.sh cần awk, sed… ở cùng chỗ.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ok = (sh, env) => spawnSync(sh, ['-c', 'exit 0'], { env }).status === 0;

// Bản sao process.env với PATH mới. Windows lưu khoá là "Path": bỏ mọi khoá trùng tên (không phân biệt hoa thường)
// trước khi đặt PATH, kẻo tiến trình con nhận hai biến PATH.
function withPath(dirs, extra = {}) {
  const env = {};
  let cur = '';
  for (const [k, v] of Object.entries(process.env)) { if (k.toUpperCase() === 'PATH') cur = v; else env[k] = v; }
  env.PATH = [...dirs, cur].filter(Boolean).join(path.delimiter);
  return Object.assign(env, extra);
}

function findSh() {
  if (ok('sh')) return { sh: 'sh', dir: '' };
  if (process.platform !== 'win32') return null;
  const gits = (spawnSync('where', ['git'], { encoding: 'utf8' }).stdout || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const roots = gits.map(g => path.resolve(path.dirname(g), '..'))
    .concat(['C:\\Program Files\\Git', 'C:\\Program Files (x86)\\Git']);
  for (const r of roots) {
    const dir = path.join(r, 'usr', 'bin'), sh = path.join(dir, 'sh.exe');
    if (fs.existsSync(sh) && ok(sh, withPath([dir]))) return { sh, dir };
  }
  return null;
}

const found = findSh();
export const SH = found ? found.sh : 'sh';
export const NO_SH = found ? false
  : 'không tìm thấy sh: cài Git (Windows: Git for Windows, có sẵn Git Bash), hoặc thêm thư mục chứa sh vào PATH';
// env cho tiến trình sh: PATH có thư mục của sh (nếu phải tự tìm), cộng các biến thêm. extraDirs: thư mục đặt trước PATH
export const shEnv = (extra = {}, extraDirs = []) => withPath([...extraDirs, ...(found && found.dir ? [found.dir] : [])], extra);
// sh(args, { cwd, input, env, dirs }): chạy sh với env đã có PATH đúng
export const sh = (args, { env = {}, dirs = [], ...opts } = {}) => spawnSync(SH, args, { encoding: 'utf8', ...opts, env: shEnv(env, dirs) });
