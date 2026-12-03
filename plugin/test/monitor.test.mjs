// monitor.js: phần đọc trạng thái (/api/state) trên dự án tạm: việc chờ chủ dự án, dòng .now của Master (bỏ trùng),
// tính năng đã huỷ, subagent đang chạy. Chạy monitor thật ở một cổng trống, trong thư mục tạm (không bao giờ trong dự
// án thật: monitor ghi workflow/.run/monitor.*).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const KIT = path.join(REPO, 'starter-kit');

const doc = (fm, body = '') => '---\n' + Object.entries(fm).map(([k, v]) => `${k}: ${v}`).join('\n') + '\n---\n' + body;

const freePort = () => new Promise((ok, bad) => {
  const s = net.createServer().once('error', bad).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
});

// Chạy monitor ở thư mục root, chờ /api/state trả lời; trả về { port, state(), get(), stop() }. stop() chờ tiến trình
// thoát hẳn: Windows không cho xoá thư mục tạm khi tiến trình còn giữ nó
async function startMonitor(root) {
  const port = await freePort();
  const child = spawn(process.execPath, [path.join(root, 'workflow', 'monitor.js'), '--port', String(port)], { cwd: root, stdio: 'ignore' });
  const url = `http://127.0.0.1:${port}/api/state`;
  const state = async () => (await fetch(url, { cache: 'no-store' })).json();
  // get(đường dẫn, Host): gửi đúng header Host muốn thử (fetch không cho đặt Host); null: không gửi Host
  const get = (p, host) => new Promise((ok, bad) => {
    const opt = host === null ? { setHost: false } : { headers: { Host: host } };
    const r = http.request({ host: '127.0.0.1', port, path: p, ...opt }, res => {
      let body = ''; res.setEncoding('utf8'); res.on('data', c => { body += c; }); res.on('end', () => ok({ status: res.statusCode, body }));
    });
    r.on('error', bad); r.end();
  });
  for (let i = 0; i < 50; i++) {
    try { await state(); return { port, state, get, stop: () => new Promise(ok => { child.once('exit', ok); child.kill(); }) }; } catch { await new Promise(r => setTimeout(r, 100)); }
  }
  child.kill();
  throw new Error('monitor không lên ở cổng ' + port);
}

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...args],
  { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function makeProject() {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'monitor-'));
  const root = path.join(top, 'p');
  fs.mkdirSync(path.join(root, 'workflow', '.run'), { recursive: true });
  for (const f of ['monitor.js', 'monitor', 'agents.txt']) fs.cpSync(path.join(KIT, 'workflow', f), path.join(root, 'workflow', f), { recursive: true });
  const put = (rel, text) => { const f = path.join(root, 'workflow', rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  return { root, put, clean: () => fs.rmSync(top, { recursive: true, force: true }) };
}

test('monitor /api/state: chờ bạn không đếm trùng, tính năng huỷ không còn việc chờ, .now chỉ của Master, subagent đang chạy', async () => {
  const p = makeProject();
  let mon;
  try {
    p.put('F-001-a/SPEC.md', doc({ id: 'F-001', title: 'A', lane: 'quick', status: 'acceptance', to: 'owner', master: 'master-01' }));
    p.put('F-002-b/SPEC.md', doc({ id: 'F-002', title: 'B', lane: 'quick', status: 'in_dev', to: 'none', master: 'master-02' }));
    p.put('F-002-b/tasks/T-01.md', doc({ id: 'T-01', title: 't', status: 'ready', to: 'coder-02', assignee: 'coder-02', tester: 'master-02' }));
    // đã huỷ nhưng còn sót việc to: coder-03 và câu hỏi to: owner: không ai phải làm gì nữa
    p.put('F-003-c/SPEC.md', doc({ id: 'F-003', title: 'C', lane: 'full', status: 'cancelled', to: 'none', master: 'master-03' }, '## Huỷ\nx\n'));
    p.put('F-003-c/tasks/T-01.md', doc({ id: 'T-01', title: 't', status: 'ready', to: 'coder-03', assignee: 'coder-03', tester: 'tester-03' }));
    p.put('F-003-c/questions/D-01.md', doc({ id: 'D-01', title: 'q', from: 'master-03', to: 'owner', status: 'open', task: 'T-01' }));
    p.put('.run/master-01.now', 'Chờ bạn: nghiệm thu F-001\n');                 // trùng với SPEC F-001 đang chờ bạn
    p.put('.run/master-02.now', 'Chờ bạn: nghiệm thu F-001 và duyệt F-002\n');  // F-002 chưa có file: không trùng
    p.put('.run/master-03.now', 'Chờ bạn: chốt phạm vi tính năng mới\n');       // không nhắc tính năng nào
    p.put('.run/coder-01.now', 'Chờ bạn: lỡ ghi\n');                            // không phải Master: bỏ
    p.put('.run/coder-02.sub', 'F-002 T-01\n');
    mon = await startMonitor(p.root);
    const S = await mon.state();

    assert.deepEqual(S.owner.map(o => o.path), ['F-001-a/SPEC.md']);
    assert.deepEqual(S.masters.map(m => m.id).sort(), ['master-01', 'master-02', 'master-03']);
    const dup = Object.fromEntries(S.masters.map(m => [m.id, !!m.dup]));
    assert.deepEqual(dup, { 'master-01': true, 'master-02': false, 'master-03': false });
    // số "CHỜ BẠN" như trang tính: file chờ bạn + dòng .now không trùng
    assert.equal(S.owner.length + S.masters.filter(m => m.waitOwner && !m.dup).length, 3);

    const a = Object.fromEntries(S.agents.map(x => [x.id, x]));
    assert.deepEqual(a['coder-03'].pending, []);
    assert.deepEqual(a['coder-02'].pending, ['F-002-b/tasks/T-01.md']);
    assert.equal(a['coder-02'].running, true);
    assert.deepEqual(a['coder-02'].runIn, ['F-002']);
    assert.equal(a['master-01'].nowWait, true);                                   // vẫn đứng chờ ở bàn
    assert.equal(S.features.find(f => f.id === 'F-003').status, 'cancelled');
  } finally { if (mon) await mon.stop(); p.clean(); }
});

// monitor nhớ file theo (giờ sửa, cỡ) và đọc phần cuối của log: sửa file thì lần hỏi sau phải thấy, file xoá thì mất,
// log lớn chỉ lấy vài dòng cuối mà vẫn nhận ra "[kết thúc"
test('monitor: file đổi thì thấy ngay lần hỏi sau; log lớn chỉ lấy phần cuối, log mới nhất của đúng agent', async () => {
  const p = makeProject();
  let mon;
  try {
    p.put('F-001-a/SPEC.md', doc({ id: 'F-001', title: 'A', status: 'in_dev', to: 'none', master: 'master-01' }));
    p.put('F-001-a/tasks/T-01.md', doc({ id: 'T-01', title: 'cũ', status: 'ready', to: 'coder-01', assignee: 'coder-01', tester: 'tester-01' }));
    p.put('F-001-a/tasks/T-02.md', doc({ id: 'T-02', title: 'sẽ xoá', status: 'ready', to: 'coder-02', assignee: 'coder-02', tester: 'tester-01' }));
    p.put('logs/20261201-090000-coder-01.log', 'cũ\n[kết thúc, mã 0]\n');
    p.put('logs/20261202-090000-coder-01.log', 'dòng đầu\n' + 'xxxxxxxxxx\n'.repeat(200000) + 'dòng áp chót\n[kết thúc, mã 0]\n');
    p.put('logs/20261203-090000-x-coder-01.log', 'của agent khác\n');  // agent "x-coder-01" (không khai): không nhầm sang coder-01
    p.put('logs/20261203-090000-coder-02.log', 'đang chạy\n');
    p.put('.run/coder-02.pid', '1\n');
    mon = await startMonitor(p.root);
    let S = await mon.state();
    const ag = id => S.agents.find(a => a.id === id);
    assert.equal(ag('coder-01').lastLog.name, '20261202-090000-coder-01.log');
    assert.equal(ag('coder-01').lastLog.finished, true);
    assert.equal(ag('coder-01').lastLog.tail.split('\n').length, 15);
    assert.match(ag('coder-01').lastLog.tail, /dòng áp chót\n\[kết thúc, mã 0\]$/);
    assert.equal(ag('coder-02').running, true);

    // đổi nội dung (cùng cỡ file) và xoá một file: lần hỏi sau (quá 1 giây dùng chung) phải thấy
    const t1 = path.join(p.root, 'workflow', 'F-001-a', 'tasks', 'T-01.md');
    fs.writeFileSync(t1, fs.readFileSync(t1, 'utf8').replace('title: cũ', 'title: ơi').replace('to: coder-01', 'to: coder-03'));
    const later = new Date(Date.now() + 5000); fs.utimesSync(t1, later, later);
    fs.rmSync(path.join(p.root, 'workflow', 'F-001-a', 'tasks', 'T-02.md'));
    await new Promise(r => setTimeout(r, 1100));
    S = await mon.state();
    const items = S.features[0].items.map(i => `${i.file}|${i.title}|${i.to}`);
    assert.deepEqual(items, ['SPEC.md|A|none', 'tasks/T-01.md|ơi|coder-03']);
    assert.deepEqual(ag('coder-03').pending, ['F-001-a/tasks/T-01.md']);
  } finally { if (mon) await mon.stop(); p.clean(); }
});

// DNS rebinding: trang web lạ trỏ tên miền của nó về 127.0.0.1 thì trình duyệt gửi Host là tên miền đó. Chỉ nghe trên
// 127.0.0.1 không đủ chặn: phải từ chối mọi Host không phải localhost, 127.0.0.1 đúng cổng
test('monitor: từ chối Host lạ (chống DNS rebinding), nhận localhost và 127.0.0.1 đúng cổng', async () => {
  const p = makeProject();
  let mon;
  try {
    p.put('F-001-a/SPEC.md', doc({ id: 'F-001', title: 'Bí mật', status: 'acceptance', to: 'owner', master: 'master-01' }, '## Cách thử\nx\n'));
    mon = await startMonitor(p.root);
    for (const host of [`localhost:${mon.port}`, `127.0.0.1:${mon.port}`, `LOCALHOST:${mon.port}`]) {
      assert.equal((await mon.get('/api/state', host)).status, 200, host);
    }
    for (const host of ['evil.example', `evil.example:${mon.port}`, `localhost:${mon.port + 1}`, 'localhost', `localhost.evil.example:${mon.port}`, null]) {
      for (const p2 of ['/api/state', '/']) {
        const r = await mon.get(p2, host);
        // thiếu Host: chính Node trả 400 trước khi tới monitor; còn lại là 403 của monitor
        assert.equal(r.status, host === null ? 400 : 403, `${host} ${p2}`);
        assert.doesNotMatch(r.body, /Bí mật/);
      }
    }
  } finally { if (mon) await mon.stop(); p.clean(); }
});

// Trang (workflow/monitor/) chỉ chạy trong trình duyệt: lỗi cú pháp JS trong đó không làm monitor.js hỏng, chỉ lộ ra
// khi mở trang (trang trắng). Mọi file index.html nạp phải được phục vụ, đúng kiểu; biên dịch thử từng file (không chạy)
test('monitor: mọi file trang được phục vụ, JS biên dịch được, không ra ngoài thư mục trang', async () => {
  const p = makeProject();
  let mon;
  try {
    mon = await startMonitor(p.root);
    const host = `localhost:${mon.port}`;
    const r = await mon.get('/', host);
    assert.equal(r.status, 200);
    const css = [...r.body.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]);
    const js = [...r.body.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
    assert.ok(css.length && js.length > 1, 'không thấy file css, js nào');
    assert.equal(js[js.length - 1], 'main.js');                       // main.js khởi động, phải nạp cuối
    assert.ok(!/<script>/.test(r.body), 'còn script viết thẳng trong index.html');
    for (const f of css) assert.equal((await mon.get('/' + f, host)).status, 200, f);
    for (const f of js) {
      const s = await mon.get('/' + f, host);
      assert.equal(s.status, 200, f);
      assert.doesNotThrow(() => new Function(s.body), f);
    }
    for (const bad of ['/../monitor.js', '/%2e%2e/agents.txt', '/agents.txt', '/monitor.js', '/x.js', '/CORE.JS'])
      assert.equal((await mon.get(bad, host)).status, 404, bad);
  } finally { if (mon) await mon.stop(); p.clean(); }
});

// Trang tách khỏi monitor.js: sửa trang thì monitor đang chạy phục vụ bản mới và đổi v (tab đang mở tự tải lại);
// thiếu thư mục trang thì / báo rõ cách sửa, /api/state vẫn chạy (watch.sh dùng nó để biết monitor còn sống)
test('monitor: sửa file trang thì thấy ngay, v đổi; thiếu thư mục trang thì báo rõ, /api/state vẫn chạy', async () => {
  const p = makeProject();
  let mon;
  try {
    const dir = path.join(p.root, 'workflow', 'monitor'), pf = path.join(dir, 'index.html'), jf = path.join(dir, 'pets.js');
    mon = await startMonitor(p.root);
    const v1 = (await mon.state()).v;
    assert.match(v1, /^[0-9a-f]{12}$/);
    fs.writeFileSync(pf, fs.readFileSync(pf, 'utf8').replace('<title>', '<title>ĐÃ SỬA '));
    await new Promise(r => setTimeout(r, 1100));                        // quá 1 giây /api/state dùng chung
    assert.match((await mon.get('/', `localhost:${mon.port}`)).body, /<title>ĐÃ SỬA /);
    const v2 = (await mon.state()).v;
    assert.notEqual(v2, v1);
    fs.appendFileSync(jf, '\n// sửa\n');                                 // sửa một file JS cũng đổi v
    await new Promise(r => setTimeout(r, 1100));
    assert.notEqual((await mon.state()).v, v2);
    fs.rmSync(dir, { recursive: true });
    const r = await mon.get('/', `localhost:${mon.port}`);
    assert.equal(r.status, 500);
    assert.match(r.body, /Thiếu workflow\/monitor\/.*\/workflow:upgrade/);
    await new Promise(r => setTimeout(r, 1100));
    assert.ok(Array.isArray((await mon.state()).agents));
  } finally { if (mon) await mon.stop(); p.clean(); }
});

// Mở monitor từ một worktree: phải đọc workflow/ ở thư mục gốc (bản trong worktree là bản cũ, không ai ghi vào)
test('monitor: chạy trong worktree vẫn đọc workflow/ ở thư mục gốc', async () => {
  const p = makeProject();
  let mon;
  try {
    fs.writeFileSync(path.join(p.root, '.gitignore'), 'workflow/\n');
    git(p.root, 'init', '-q', '-b', 'main');
    git(p.root, 'add', '-A');
    git(p.root, 'commit', '-q', '-m', 'init');
    const wt = path.join(p.root, '..', 'wt');
    git(p.root, 'worktree', 'add', '-q', '-b', 'x', wt);
    p.put('F-001-goc/SPEC.md', doc({ id: 'F-001', title: 'Ở gốc', status: 'in_dev', to: 'none', master: 'master-01' }));
    // bản cũ trong worktree
    fs.mkdirSync(path.join(wt, 'workflow', 'F-009-cu'), { recursive: true });
    for (const f of ['monitor.js', 'monitor', 'agents.txt']) fs.cpSync(path.join(p.root, 'workflow', f), path.join(wt, 'workflow', f), { recursive: true });
    fs.writeFileSync(path.join(wt, 'workflow', 'F-009-cu', 'SPEC.md'), doc({ id: 'F-009', title: 'Cũ', status: 'in_dev', to: 'none', master: 'master-01' }));
    mon = await startMonitor(wt);
    const S = await mon.state();
    assert.deepEqual(S.features.map(f => f.id), ['F-001']);
    assert.equal(S.project, 'p');
  } finally { if (mon) await mon.stop(); p.clean(); }
});
