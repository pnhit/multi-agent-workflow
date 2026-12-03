#!/usr/bin/env node
// monitor.js: trang theo dõi local dạng văn phòng hoạt hình (mỗi tính năng một dãy bàn). Chỉ đọc.
//
// Chạy:   node workflow/monitor.js              rồi mở http://localhost:4300
//         node workflow/monitor.js --port 5000
//         (thường không cần chạy riêng: sh workflow/watch.sh tự mở kèm monitor)
//         node workflow/monitor.js --demo --port 4321   xem thử giao diện với dữ liệu giả (không đụng dự án)
// Cần:    Node.js 18 trở lên. Không cần cài thư viện nào. Trang nằm ở thư mục monitor/ cạnh file này.
//
// Trang đọc đúng các file mà watch.sh đọc: workflow/agents.txt, workflow/F-*/SPEC.md,
// tasks/, questions/, bugs/, và log trong workflow/logs/. Không bao giờ đọc .env.
// Chỉ lắng nghe trên 127.0.0.1: máy khác trong mạng không truy cập được.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const crypto = require('crypto');

let port = 4300, DEMO = false;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--port') port = Number(argv[++i]);
  else if (argv[i] === '--demo') DEMO = true;
  else { console.error('Tham số không hiểu: ' + argv[i]); process.exit(1); }
}

let ROOT;
try { ROOT = cp.execSync('git rev-parse --show-toplevel', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
catch { ROOT = process.cwd(); }
// Mở từ một worktree: workflow/ thật nằm ở thư mục gốc (worktree đầu tiên của `git worktree list`), bản trong worktree
// là bản cũ không ai ghi vào. Cùng cách với watch.sh
try {
  const first = cp.execFileSync('git', ['worktree', 'list', '--porcelain'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
    .toString().split(/\r?\n\r?\n/)[0].split(/\r?\n/);
  const main = (first.find(l => l.startsWith('worktree ')) || '').slice(9);
  if (main && !first.includes('bare') && path.resolve(main) !== path.resolve(ROOT) && fs.existsSync(path.join(main, 'workflow'))) {
    console.log(`Đang ở worktree ${ROOT}: đọc workflow/ ở thư mục gốc ${main}.`);
    ROOT = main;
  }
} catch {}
let W = path.join(ROOT, 'workflow');
let RUNDIR = path.join(W, '.run');

// ---------- Đọc dữ liệu ----------
function frontmatter(text) {
  const lines = text.split(/\r?\n/);
  if (!/^---/.test(lines[0] || '')) return {};
  const o = {};
  for (let i = 1; i < lines.length; i++) {
    if (/^---/.test(lines[i])) break;
    const m = lines[i].match(/^([A-Za-z_]+):(.*)$/);
    // "#" chỉ là chú thích khi có khoảng trắng ở cả hai bên ("review  # review | …"), nên "Sửa lỗi #123" giữ nguyên;
    // bỏ một cặp ngoặc bao quanh giá trị; khoá lặp thì lấy dòng đầu. Cùng quy tắc với fm() trong watch.sh.
    if (m && !(m[1] in o)) o[m[1]] =m[2].replace(/\s#(\s.*)?$/, '').trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  return o;
}
// Lấy các mục có tiêu đề khớp re (ví dụ "Cách thử", "Báo cáo") trong phần thân Markdown
function sections(text, re) {
  const lines = text.split(/\r?\n/), out = [];
  let i = 0;
  if (/^---/.test(lines[0] || '')) { i = 1; while (i < lines.length && !/^---/.test(lines[i])) i++; i++; }
  for (; i < lines.length; i++) {
    const h = lines[i].match(/^(#{1,6})\s+(.*)$/);
    if (!h || !re.test(h[2])) continue;
    const body = [];
    let j = i + 1;
    for (; j < lines.length; j++) { const n = lines[j].match(/^(#{1,6})\s/); if (n && n[1].length <= h[1].length) break; body.push(lines[j]); }
    out.push({ title: h[2].trim(), text: body.join('\n').trim().slice(0, 3000) });
    i = j - 1;
  }
  return out;
}
// Phần thân (bỏ frontmatter), dùng cho câu hỏi chờ chủ dự án
const bodyOf = text => text.replace(/^---[\s\S]*?\n---[^\n]*\n?/, '').trim().slice(0, 2000);
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const isDir = d => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };
// File trao đổi nhớ theo (giờ sửa, cỡ): trang hỏi 3 giây một lần mà phần lớn file không đổi, nhất là của tính năng đã
// xong. Chỉ còn một lần stat mỗi file thay vì đọc và phân tích lại. GEN: lượt đọc; file không gặp lại thì bỏ khỏi bộ nhớ
const CACHE = new Map();
let GEN = 0;
function readC(f) {
  let st; try { st = fs.statSync(f); } catch { return { text: '', mtimeMs: 0, fm: {} }; }
  const c = CACHE.get(f);
  if (c && c.mtimeMs === st.mtimeMs && c.size === st.size) { c.gen = GEN; return c; }
  const text = read(f), e = { text, mtimeMs: st.mtimeMs, size: st.size, gen: GEN, fm: frontmatter(text) };
  CACHE.set(f, e);
  return e;
}
function cacheSweep() { for (const [k, v] of CACHE) if (v.gen !== GEN) CACHE.delete(k); }
// Phần cuối file (tối đa n byte), bỏ dòng đầu bị cắt dở: log có thể vài MB mà chỉ cần vài dòng cuối
function tail(f, n) {
  let fd;
  try {
    fd = fs.openSync(f, 'r');
    const size = fs.fstatSync(fd).size, len = Math.min(n, size), buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len);
    let s = buf.toString('utf8');
    if (len < size) s = s.slice(s.indexOf('\n') + 1);
    return s;
  } catch { return ''; } finally { if (fd !== undefined) fs.closeSync(fd); }
}

// ---------- Xem thử (--demo): dữ liệu giả trong một thư mục tạm, không đọc hay ghi gì của dự án ----------
// Đi qua đủ các trạng thái, mỗi 9 giây một cảnh: agent được gọi đi từ cây nước vào bàn, tính năng xong
// bắn pháo giấy, watch.sh chết thì tắt đèn, rồi quay lại từ đầu. Dữ liệu đi qua đúng các hàm đọc file thật.
function demoSetup() {
  const base = fs.mkdtempSync(path.join(require('os').tmpdir(), 'monitor-demo-'));
  const w = path.join(base, 'workflow');
  const put = (rel, text) => { const p = path.join(w, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
  const doc = (o, body) => '---\n' + Object.entries(o).map(([k, v]) => k + ': ' + v).join('\n') + '\n---\n' + (body || '');
  const task = (f, id, title, status, to, assignee, tester) => put(f + '/tasks/' + id + '.md', doc({ id, title, status, to, assignee, tester }));
  // Dọn cảnh trước: giữ .run/monitor.* (cổng, mã dừng) để dừng được bản xem thử bằng lệnh dừng như bản thật
  const rm = p => fs.rmSync(p, { recursive: true, force: true });
  const clear = () => { for (const n of fs.existsSync(w) ? fs.readdirSync(w) : []) {
    if (/^F-|^logs$/.test(n)) rm(path.join(w, n));
    else if (n === '.run') for (const r of fs.readdirSync(path.join(w, n))) if (!/^monitor\./.test(r)) rm(path.join(w, n, r));
  } };
  const scene = step => {
    clear();
    put('agents.txt', [
      'master-01 master manual phiên chat chính', 'master-02 master manual phiên chat song song',
      'master-03 master manual phiên chat thứ ba', 'master-04 master manual phiên chat thứ tư',
      'coder-01 coder subagent coder', 'coder-02 coder subagent coder', 'coder-03 coder auto claude -p --model sonnet',
      'coder-04 coder subagent coder-pro', 'coder-05 coder subagent coder',
      'tester-01 tester subagent tester', 'tester-02 tester window agy -i', 'tester-03 tester manual Antigravity'].join('\n') + '\n');
    const t = Math.floor(Date.now() / 1000);
    put('.run/watch.beat', (step === 3 ? t - 900 : t) + ' 30 1\n');
    // F-100: đã xong (chỉ còn trên bảng trắng)
    put('F-100-dang-nhap/SPEC.md', doc({ id: 'F-100', title: 'Trang đăng nhập mới', lane: 'full', status: 'done', to: 'none', master: 'master-01' }));
    put('F-099-slug/SPEC.md', doc({ id: 'F-099', title: 'Slug cho media', lane: 'quick', status: 'delivered', to: 'none', master: 'master-02' }, '## Việc treo\n- chờ feat/media-slug: cập nhật tài liệu API\n'));
    put('.run/coder-04.hist', '2026-11-21T08:10 2026-11-21T08:31 F-099 T-01 in_test\n2026-11-21T09:02 2026-11-21T09:15 F-102 T-01 in_test\n');
    put('.run/tester-03.hist', '2026-11-21T07:40 2026-11-21T08:05 F-100 T-02 verified\n');
    // F-101: đang làm; coder-01 Master gọi, coder-02 có việc chờ, coder-03 (auto) đang chạy, tester-01 có việc kiểm
    const f1 = 'F-101-otp';
    put(f1 + '/SPEC.md', doc({ id: 'F-101', title: 'Đăng nhập bằng mã OTP', lane: 'full', status: 'in_dev', to: 'none', master: 'master-01' }));
    task(f1, 'T-01', 'Gửi mã OTP', 'in_progress', 'coder-01', 'coder-01', 'tester-01');
    task(f1, 'T-02', 'Màn hình nhập mã', 'ready', 'coder-02', 'coder-02', 'tester-01');
    task(f1, 'T-03', 'Giới hạn số lần thử', 'ready', 'coder-03', 'coder-03', 'tester-01');
    // cảnh 2: T-04 kiểm tra đạt (dãy F-101 reo, pháo giấy); F-102 xong (pháo hoa toàn màn hình)
    task(f1, 'T-04', 'Hết hạn mã', step === 2 ? 'verified' : 'in_test', step === 2 ? 'none' : 'tester-01', 'coder-01', 'tester-01');
    put('.run/coder-01.sub', 'F-101 T-01\n');
    put('logs/20261117-090000-coder-03.log', '[đang chạy]\n'); put('.run/coder-03.pid', '1\n'); put('.run/coder-03.job', 'F-101 T-03\n');
    // F-102: làn nhanh, chờ bạn nghiệm thu; cảnh 2: xong (pháo giấy)
    const f2 = 'F-102-vod';
    put(f2 + '/SPEC.md', doc({ id: 'F-102', title: 'Sửa lỗi bảng VOD #42', lane: 'quick', status: step === 2 ? 'done' : 'acceptance', to: step === 2 ? 'none' : 'owner', master: 'master-02' },
      '## Cách thử\n1. Mở trang VOD, lọc theo năm.\n2. Bảng phải hiện đúng 20 dòng mỗi trang.\n'));
    task(f2, 'T-01', 'Sửa phân trang', step === 2 ? 'done' : 'verified', 'none', 'coder-04', 'master-02');
    // F-103: master-01 đang làm rõ (draft, to: none)
    put('F-103-csv/SPEC.md', doc({ id: 'F-103', title: 'Xuất báo cáo CSV', lane: 'full', status: 'draft', to: 'none', master: 'master-01' }));
    put('.run/master-01.now', 'Đang làm rõ: F-103 xuất báo cáo CSV\n');
    // F-104: coder-02 đang hỏi Master, tester-01 đang kiểm (Master gọi), coder-04 có lỗi phải sửa, coder-09 chưa khai báo
    const f4 = 'F-104-push';
    put(f4 + '/SPEC.md', doc({ id: 'F-104', title: 'Thông báo đẩy', lane: 'full', status: 'in_dev', to: 'none', master: 'master-02' }));
    task(f4, 'T-01', 'Đăng ký thiết bị', 'ready', 'coder-09', 'coder-09', 'tester-02');
    task(f4, 'T-02', 'Gửi thông báo', 'in_test', 'tester-01', 'coder-02', 'tester-01');
    task(f4, 'T-03', 'Mẫu nội dung', 'reopened', 'coder-04', 'coder-04', 'tester-02');
    put(f4 + '/questions/D-01.md', doc({ id: 'D-01', title: 'Gửi lại khi thiết bị offline?', from: 'coder-02', to: 'master-02', status: 'open', task: 'T-02' }));
    put(f4 + '/bugs/B-01.md', doc({ id: 'B-01', title: 'Thiếu tiêu đề', task: 'T-03', from: 'tester-02', to: 'coder-04', status: 'open', kind: 'bug' }));
    put('.run/tester-01.sub', 'F-104 T-02\n');
    // master-03 làm trực tiếp (không có thư mục tính năng), đang chờ bạn duyệt MR: ngồi dãy "Làm trực tiếp";
    // master-04 ghi "Chờ bạn" nhưng nhánh đã vào nhánh chính: coi là xong, ngồi phòng chờ
    put('.run/master-03.now', 'Chờ bạn: duyệt MR fix/vod-paging (làn trực tiếp)\n');
    put('.run/master-04.now', 'Chờ bạn: feat/media-thumb đã push, chờ MR\n');
    put('.run/merged.txt', 'now master-04 feat/media-thumb\n');
    // Bất thường do watch.sh ghi: một việc cần làm và vài dòng nhật ký .hist ghi sai giờ (trang gộp, thu gọn)
    put('.run/lint.txt', ['`F-099-slug/SPEC.md`: việc treo tới lúc làm, feat/media-slug đã vào main: chờ feat/media-slug: cập nhật tài liệu API',
      '`.run/coder-04.hist`: dòng 3 có giờ xong (09:26) trước giờ bắt đầu (2026-12-01); lấy giờ thật bằng date khi ghi',
      '`.run/tester-03.hist`: dòng 11 có giờ xong (16:14) trước giờ bắt đầu (2026-12-01); lấy giờ thật bằng date khi ghi'].join('\n') + '\n');
    put('.run/master-02.now', step === 2 ? 'Đang trả lời câu hỏi D-01 (F-104)\n' : 'Chờ bạn: nghiệm thu F-102\n');
    // cảnh 1: coder-05 được giao việc ở F-101, đi từ cây nước vào bàn
    if (step === 1 || step === 2) { task(f1, 'T-05', 'Ghi log đăng nhập', 'in_progress', 'coder-05', 'coder-05', 'tester-01'); put('.run/coder-05.sub', 'F-101 T-05\n'); }
  };
  let step = 0;
  const next = () => { try { scene(step % 5); } catch (e) { console.error(e.message); } step++; };
  next(); setInterval(next, 9000);
  process.on('exit', () => { try { fs.rmSync(base, { recursive: true, force: true }); } catch {} });
  return w;
}
if (DEMO) { W = demoSetup(); RUNDIR = path.join(W, '.run'); }


function readAgents() {
  return read(path.join(W, 'agents.txt')).split(/\r?\n/).map(l => l.trim())
    .filter(l => l && !l.startsWith('#'))
    .map(l => { const p = l.split(/\s+/); return { id: p[0], role: p[1] || '', mode: p[2] || '', note: p.slice(3).join(' ') }; });
}

// Log mới nhất của mỗi agent: tên "<ngày>-<giờ>-<ID>.log", tên lớn nhất là mới nhất. Liệt kê logs/ một lần cho mọi agent
function latestLogs(ids) {
  const out = new Map();
  let names = [];
  try { names = fs.readdirSync(path.join(W, 'logs')); } catch { return out; }
  const known = new Set(ids), ends = ids.map(id => [id, '-' + id + '.log']);
  const keep = (id, n) => { if (!out.has(id) || n > out.get(id)) out.set(id, n); };
  for (const n of names) {
    // tên do watch.sh đặt: ID là đúng phần sau giờ ("…-x-coder-01.log" là của x-coder-01, không phải coder-01)
    const m = n.match(/^\d{8}-\d{6}-(.+)\.log$/);
    if (m) { if (known.has(m[1])) keep(m[1], n); continue; }
    for (const [id, e] of ends) if (n.endsWith(e)) keep(id, n);
  }
  return out;
}
function lastLog(name) {
  if (!name) return null;
  const f = path.join(W, 'logs', name);
  // "[kết thúc, mã …]" luôn là dòng cuối do watch.sh ghi thêm: đọc phần cuối là đủ
  const text = tail(f, 16384);
  const finished = /\[kết thúc/.test(text);
  const lines = text.trimEnd().split(/\r?\n/);
  let mtime = null; try { mtime = fs.statSync(f).mtime.toISOString(); } catch {}
  return { name, finished, mtime, tail: lines.slice(-15).join('\n') };
}

function readFeatures() {
  let ents;
  try { ents = fs.readdirSync(W, { withFileTypes: true }); } catch { return []; }
  return ents.filter(e => /^F-\d+/.test(e.name) && (e.isDirectory() || (e.isSymbolicLink() && isDir(path.join(W, e.name)))))
    .map(e => e.name).sort().map(dir => {
    const fd = path.join(W, dir);
    const sp = readC(path.join(fd, 'SPEC.md'));
    const s = sp.fm;
    const items = [];
    // at: lần sửa file cuối (ms), để monitor tính "chờ bạn đã bao lâu"
    const add = (rel, e, kind) => { const m = e.fm; items.push({
      path: dir + '/' + rel, file: rel, kind, id: m.id || rel, title: m.title || '', status: m.status || '',
      to: m.to || 'none', assignee: m.assignee || '', tester: m.tester || '', from: m.from || '', at: e.mtimeMs,
      // Chỉ kèm nội dung khi file đang chờ chủ dự án
      sections: m.to !== 'owner' ? [] : kind === 'spec' ? sections(e.text, /cách thử|báo cáo/i) : [{ title: 'Nội dung', text: bodyOf(e.text) }],
    }); };
    if (sp.text) add('SPEC.md', sp, 'spec');
    for (const sub of ['tasks', 'questions', 'bugs']) {
      let names;
      try { names = fs.readdirSync(path.join(fd, sub)); } catch { continue; }
      for (const n of names.filter(n => n.endsWith('.md')).sort()) add(sub + '/' + n, readC(path.join(fd, sub, n)), sub);
    }
    return { dir, id: s.id || dir.split('-').slice(0, 2).join('-'), title: s.title || dir, status: s.status || '', to: s.to || 'none', master: s.master || '', lane: s.lane || '', items };
  });
}

// Master ghi .run/<ID>.now một dòng: đang làm gì, hoặc "Chờ bạn: …". Rỗng là phiên rảnh hay đã xong.
function readMasters() {
  const out = [];
  let names = [];
  try { names = fs.readdirSync(RUNDIR).filter(n => n.endsWith('.now')); } catch { return out; }
  for (const n of names) {
    const fp = path.join(RUNDIR, n), text = read(fp).trim().split(/\r?\n/)[0] || '';
    if (!text) continue;
    let at = 0; try { at = fs.statSync(fp).mtimeMs; } catch {}
    out.push({ id: n.slice(0, -4), text: text.slice(0, 300), at, waitOwner: /^chờ bạn/i.test(text) });
  }
  return out;
}

// watch.sh ghi .run/watch.beat "<giây> <chu kỳ> <pid>" mỗi vòng quét; dừng đàng hoàng thì ghi .run/watch.stopped
function readWatch() {
  const b = read(path.join(RUNDIR, 'watch.beat')).trim().split(/\s+/);
  if (b[0]) {
    // b[3]: số giây vòng quét trước (watch.sh bản mới). Vòng quét chậm thì nới ngưỡng theo đó, kẻo báo nhầm "đã chết"
    // trong khi watch.sh vẫn đang quét dở
    const at = Number(b[0]) * 1000, iv = Number(b[1]) || 30, tick = Number(b[3]) || 0;
    const limit = Math.max(iv * 3, tick * 2) + 30;
    return { state: Date.now() - at < limit * 1000 ? 'running' : 'dead', at, tick, slow: tick > iv * 2 };
  }
  const s = read(path.join(RUNDIR, 'watch.stopped')).trim();
  if (s) { const i = s.indexOf(' '); return { state: 'stopped', at: Number(i > 0 ? s.slice(0, i) : s) * 1000, reason: i > 0 ? s.slice(i + 1) : '' }; }
  return { state: 'never' };
}

// Nhiều tab (hay nhiều máy khách) cùng hỏi trong 1 giây thì dùng chung một kết quả, khỏi đọc lại cả thư mục
let LAST = { at: 0, body: '' };
function stateJson() {
  const now = Date.now();
  if (now - LAST.at < 1000 && LAST.body) return LAST.body;
  GEN++;
  const body = JSON.stringify(state());
  cacheSweep();
  LAST = { at: Date.now(), body };
  return body;
}

function state() {
  const agents = readAgents();
  // Chỉ Master ghi .now. Coder, Tester (subagent cũng nạp CLAUDE.md) lỡ ghi thì bỏ qua, kẻo "Chờ bạn:" của họ
  // (thật ra là chờ Master) hiện thành việc chờ chủ dự án
  const isMaster = new Set(agents.filter(a => a.role === 'master').map(a => a.id));
  const masters = readMasters().filter(m => isMaster.has(m.id));
  // watch.sh ghi .run/merged.txt: "spec <F-NNN> <nhánh> <master>" / "now <master> <nhánh>" cho nhánh đã vào nhánh chính.
  // Dòng "Chờ bạn" của Master nói về nhánh đã merge là dòng cũ: không tính là việc chờ chủ dự án nữa
  const merged = read(path.join(W, '.run', 'merged.txt')).split(/\r?\n/).map(l => l.trim().split(/\s+/)).filter(p => p.length >= 3);
  for (const m of masters) {
    const hit = merged.find(p => p[0] === 'now' && p[1] === m.id);
    if (hit) { m.merged = hit[2]; m.waitOwner = false; }
  }
  const byId = Object.fromEntries(agents.map(a => [a.id, a]));
  const logs = latestLogs(agents.map(a => a.id));
  for (const a of agents) {
    const lg = lastLog(logs.get(a.id));
    a.running = !!(lg && !lg.finished && fs.existsSync(path.join(W, '.run', a.id + '.pid')));
    a.lastLog = lg; a.pending = []; a.features = [];
    a.paused = fs.existsSync(path.join(W, '.run', a.id + '.paused'));
    // Subagent do Master gọi không có pid hay log của watch.sh: Master ghi .run/<id>.sub ("F-001 T-01") lúc gọi,
    // ghi rỗng khi xong. File cũ hơn 90 phút coi như Master quên xoá.
    a.sub = '';
    try {
      const sf = path.join(W, '.run', a.id + '.sub');
      if (Date.now() - fs.statSync(sf).mtimeMs < 90 * 60 * 1000) a.sub = read(sf).trim();
    } catch {}
    if (a.sub) a.running = true;
    // Agent auto/window đang chạy: watch.sh ghi .run/<id>.job các việc nó được đánh thức cho ("F-001 T-01, F-001 B-02")
    a.job = a.running && !a.sub ? read(path.join(W, '.run', a.id + '.job')).trim() : '';
    // Các tính năng agent đang chạy cho; rỗng là không biết (hiện "đang chạy" ở mọi dãy bàn như cũ)
    a.runIn = [...new Set(((a.sub || a.job).match(/F-\d+/g) || []))];
    const m = masters.find(x => x.id === a.id);
    a.now = m ? m.text : ''; a.nowWait = !!(m && m.waitOwner);
    // dòng .now nói về nhánh đã vào nhánh chính: việc đó xong rồi, dòng chỉ còn là dòng cũ
    a.nowMerged = !!(m && m.merged);
    // Lịch sử các lần Master gọi subagent: .run/<id>.hist, mỗi dòng "<bắt đầu> <xong> <F-NNN> <T-xx> <kết quả>"
    a.hist = read(path.join(W, '.run', a.id + '.hist')).split(/\r?\n/).filter(l => l.trim()).slice(-6).reverse()
      .map(l => { const p = l.trim().split(/\s+/); return { start: p[0] || '', end: p[1] || '', what: p.slice(2).join(' ') }; });
  }
  const features = readFeatures();
  for (const f of features) { const hit = merged.find(p => p[0] === 'spec' && p[1] === f.id); if (hit) f.merged = hit[2]; }
  const owner = [];
  const unknown = new Set();
  for (const f of features) {
    const members = new Set();
    if (f.master) members.add(f.master);
    for (const it of f.items) {
      for (const x of [it.assignee, it.tester]) if (x) members.add(x);
      // tính năng đã huỷ: không còn ai phải làm gì (watch.sh cũng coi như to: none)
      if (f.status === 'cancelled') continue;
      if (it.to === 'owner') owner.push({ feature: f.id, featureTitle: f.title, ...it });
      else if (it.to && it.to !== 'none') {
        members.add(it.to);
        if (byId[it.to]) byId[it.to].pending.push(it.path); else unknown.add(it.to);
      }
    }
    f.members = [...members];
    for (const m of f.members) if (byId[m]) byId[m].features.push(f.id); else unknown.add(m);
  }
  // Dòng "Chờ bạn" của Master chỉ nói về tính năng đã có file chờ chủ dự án (to: owner) là cùng một việc: không đếm hai
  // lần (Master vẫn đứng chờ ở bàn, chỉ bỏ khỏi số "CHỜ BẠN" và banner). Dòng còn nhắc một tính năng chưa có file thì
  // vẫn đếm. watch.sh cũng bỏ trùng như vậy khi báo Telegram
  const ownF = new Set(owner.map(o => o.feature));
  for (const m of masters) {
    const codes = m.text.match(/F-\d+/g) || [];
    if (m.waitOwner && codes.length && codes.every(c => ownF.has(c))) m.dup = true;
  }
  return {
    project: DEMO ? 'XEM THỬ (dữ liệu giả)' : path.basename(ROOT), now: new Date().toISOString(), demo: DEMO, v: page().v,
    hasWorkflow: isDir(W), agents, features, owner, unknown: [...unknown], masters, watch: readWatch(),
    // Do watch.sh ghi mỗi lần quét (việc không ai cầm, status/to lệch, thiếu Nguồn:, chờ quá lâu)
    anomalies: read(path.join(W, '.run', 'lint.txt')).split(/\r?\n/).filter(Boolean).map(s => s.replace(/`/g, '')),
  };
}

// ---------- Máy chủ ----------
// Mã bí mật cho lệnh dừng (sh workflow/watch.sh --stop): ghi vào .run/, chỉ ai đọc được thư mục dự án mới dừng được
const TOKEN = crypto.randomBytes(16).toString('hex');
const runFile = n => path.join(RUNDIR, n);
function writeRun() {
  if (!isDir(W)) return;
  try {
    fs.mkdirSync(RUNDIR, { recursive: true });
    fs.writeFileSync(runFile('monitor.token'), TOKEN, { mode: 0o600 });
    fs.writeFileSync(runFile('monitor.port'), String(port));
    fs.writeFileSync(runFile('monitor.pid'), String(process.pid));
  } catch {}
}
function quit() {
  if (read(runFile('monitor.token')).trim() === TOKEN) for (const n of ['monitor.token', 'monitor.port', 'monitor.pid']) { try { fs.unlinkSync(runFile(n)); } catch {} }
  process.exit(0);
}
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, quit);

// Chỉ nhận Host là localhost hay 127.0.0.1 đúng cổng. Chỉ nghe trên 127.0.0.1 chưa đủ: trang web lạ trỏ tên miền của nó
// về 127.0.0.1 (DNS rebinding) thì trình duyệt gửi Host là tên miền đó, và trang đó đọc được /api/state (SPEC, câu hỏi, log)
const hostOk = h => { h = String(h || '').toLowerCase(); return h === 'localhost:' + port || h === '127.0.0.1:' + port; };
const server = http.createServer((req, res) => {
  if (!hostOk(req.headers.host)) { res.writeHead(403); return res.end(); }
  const url = req.url.split('?')[0];
  if (req.method === 'POST' && url === '/api/stop') {
    if (req.headers['x-token'] !== TOKEN) { res.writeHead(403); return res.end(); }
    res.writeHead(200); res.end('ok');
    return setTimeout(quit, 50);
  }
  if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
  if (url === '/api/state') {
    let body;
    try { body = stateJson(); } catch (e) { res.writeHead(500); return res.end(String(e.message)); }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(body);
  }
  // Trang: index.html, style.css và các file .js trong monitor/ (chỉ tên đơn giản, không ra ngoài thư mục)
  const name = url === '/' ? 'index.html' : url.slice(1);
  if (PAGE_NAME.test(name)) {
    const p = page();
    if (!p.files.has('index.html')) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Thiếu workflow/monitor/ (trang của monitor), cần nằm cạnh monitor.js. Chép lại bộ khởi đầu: /workflow:upgrade (hay node <plugin>/scripts/kit.mjs upgrade).');
    }
    if (p.files.has(name)) {
      res.writeHead(200, { 'Content-Type': TYPES[name.split('.').pop()] + '; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(p.files.get(name));
    }
  }
  res.writeHead(404); res.end('Không có');
});
function fail(e) {
  console.error(e && e.code === 'EADDRINUSE'
    ? `Cổng ${port} đang bị chiếm, có thể bởi monitor bản cũ (chưa có lệnh dừng): đóng terminal đang chạy nó. Hoặc dùng cổng khác: --port ${port + 1}`
    : String(e && e.message || e));
  process.exit(1);
}
let retried = false;
server.on('error', e => {
  // Cổng bận vì monitor cũ của chính dự án này: dừng nó bằng mã bí mật nó để lại, rồi chạy bản mới
  const old = read(runFile('monitor.token')).trim(), oldPort = Number(read(runFile('monitor.port')).trim());
  if (e.code !== 'EADDRINUSE' || retried || !old || oldPort !== port) return fail(e);
  retried = true;
  const r = http.request({ host: '127.0.0.1', port, path: '/api/stop', method: 'POST', headers: { 'X-Token': old }, timeout: 3000 }, res => {
    res.resume();
    if (res.statusCode !== 200) return fail(e);
    console.log('Đã dừng monitor cũ trên cổng ' + port + ', chạy bản mới.');
    setTimeout(() => server.listen(port, '127.0.0.1'), 800);
  });
  r.on('error', () => fail(e)); r.on('timeout', () => { r.destroy(); fail(e); }); r.end();
});
server.listen(port, '127.0.0.1', () => {
  writeRun();
  console.log(`Monitor: http://localhost:${port}   (đọc ${W})`);
  console.log('Ctrl+C để dừng, hoặc: sh workflow/watch.sh --stop');
});

// ---------- Trang ----------
// Trang ở thư mục monitor/ cạnh file này: index.html, style.css, các file .js (vẽ văn phòng, thú cưng, trò chơi…).
// Đọc lại khi một file trong đó đổi (giờ sửa, cỡ): sửa trang không cần mở lại monitor. v: phiên bản trang; tab đang mở
// thấy v khác (trang hay monitor.js đổi) thì tự tải lại
const PAGE_DIR = path.join(__dirname, 'monitor');
const PAGE_NAME = /^[a-z0-9-]+\.(html|css|js)$/;
const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
const SELF_V = crypto.createHash('sha1').update(read(__filename)).digest('hex');
let PAGE = { key: null, files: new Map(), v: '' };
function page() {
  let names = [];
  try { names = fs.readdirSync(PAGE_DIR).filter(n => PAGE_NAME.test(n)).sort(); } catch {}
  const key = names.map(n => { try { const st = fs.statSync(path.join(PAGE_DIR, n)); return n + ':' + st.mtimeMs + ':' + st.size; } catch { return n; } }).join('|');
  if (key !== PAGE.key) {
    const files = new Map(), h = crypto.createHash('sha1').update(SELF_V);
    for (const n of names) { const t = read(path.join(PAGE_DIR, n)); files.set(n, t); h.update(n + '\0' + t + '\0'); }
    PAGE = { key, files, v: files.has('index.html') ? h.digest('hex').slice(0, 12) : 'thiếu' };
  }
  return PAGE;
}
if (!page().files.has('index.html')) console.error('Thiếu ' + PAGE_DIR + ': trang không mở được (/api/state vẫn chạy). Chép lại bộ khởi đầu: /workflow:upgrade');
