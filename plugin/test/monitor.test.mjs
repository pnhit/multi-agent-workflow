// monitor.js: phần đọc trạng thái (/api/state) trên dự án tạm: việc chờ chủ dự án, dòng .now của Master (bỏ trùng),
// tính năng đã huỷ, subagent đang chạy. Chạy monitor thật ở một cổng trống, trong thư mục tạm (không bao giờ trong dự
// án thật: monitor ghi workflow/.run/monitor.*).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const KIT = path.join(REPO, 'starter-kit');

const doc = (fm, body = '') => '---\n' + Object.entries(fm).map(([k, v]) => `${k}: ${v}`).join('\n') + '\n---\n' + body;

const freePort = () => new Promise((ok, bad) => {
  const s = net.createServer().once('error', bad).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
});

// Chạy monitor ở thư mục root, chờ /api/state trả lời; trả về { state(), stop() }. stop() chờ tiến trình thoát hẳn:
// Windows không cho xoá thư mục tạm khi tiến trình còn giữ nó
async function startMonitor(root) {
  const port = await freePort();
  const child = spawn(process.execPath, [path.join(root, 'workflow', 'monitor.js'), '--port', String(port)], { cwd: root, stdio: 'ignore' });
  const url = `http://127.0.0.1:${port}/api/state`;
  const state = async () => (await fetch(url, { cache: 'no-store' })).json();
  for (let i = 0; i < 50; i++) {
    try { await state(); return { state, stop: () => new Promise(ok => { child.once('exit', ok); child.kill(); }) }; } catch { await new Promise(r => setTimeout(r, 100)); }
  }
  child.kill();
  throw new Error('monitor không lên ở cổng ' + port);
}

function makeProject() {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'monitor-'));
  const root = path.join(top, 'p');
  fs.mkdirSync(path.join(root, 'workflow', '.run'), { recursive: true });
  for (const f of ['monitor.js', 'agents.txt']) fs.copyFileSync(path.join(KIT, 'workflow', f), path.join(root, 'workflow', f));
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
