// watch.sh --lint (các bất thường, dò MR đã merge) và hook pre-push, chạy thật bằng sh trên repo git tạm.
// Cần sh (Git Bash trên Windows; sh.mjs tự tìm cạnh git.exe). Không có sh thì test "có sh" báo lỗi, không lặng lẽ bỏ qua.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { NO_SH, sh } from './sh.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const KIT = path.join(REPO, 'starter-kit');
// Thiếu sh thì các test dưới bị bỏ qua, nên test này phải đỏ: node --test không được báo xanh khi chẳng kiểm gì
test('có sh để chạy watch.sh, notify.sh, hook git', () => { if (NO_SH) assert.fail(NO_SH); });

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...args],
  { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// Dự án tạm có workflow/ (watch.sh, agents.txt, hooks/) và .claude/agents/ của bộ khởi đầu, một commit trên main.
function makeProject({ delivery = 'merge', origin = false } = {}) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-'));
  const root = path.join(top, 'p');
  fs.mkdirSync(path.join(root, 'workflow', 'hooks'), { recursive: true });
  for (const f of ['watch.sh', 'agents.txt']) fs.copyFileSync(path.join(KIT, 'workflow', f), path.join(root, 'workflow', f));
  for (const f of ['pre-push', 'install.sh']) fs.copyFileSync(path.join(KIT, 'workflow', 'hooks', f), path.join(root, 'workflow', 'hooks', f));
  fs.writeFileSync(path.join(root, 'workflow', 'project.conf'), `BASE_BRANCH=main\nDELIVERY=${delivery}\nMR_PREFIX=feat/\nWORKFLOW_IN_GIT=no\n`);
  fs.cpSync(path.join(KIT, '.claude', 'agents'), path.join(root, '.claude', 'agents'), { recursive: true });
  fs.writeFileSync(path.join(root, '.gitignore'), 'workflow/\n');
  fs.writeFileSync(path.join(root, 'a.txt'), 'a\n');
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'init');
  if (origin) {
    const bare = path.join(top, 'origin.git');
    git(top, 'init', '-q', '--bare', '-b', 'main', bare);
    git(root, 'remote', 'add', 'origin', bare);
    git(root, 'push', '-q', 'origin', 'main');
  }
  const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  const clean = () => fs.rmSync(top, { recursive: true, force: true });
  return { top, root, put, clean };
}

// Tài liệu có phần đầu (frontmatter)
const doc = (fm, body = '') => '---\n' + Object.entries(fm).map(([k, v]) => `${k}: ${v}`).join('\n') + '\n---\n' + body;
const spec = (id, status, master, extra = {}) => doc({ id, title: 'x', lane: 'full', status, to: 'none', master, ...extra });
const task = (id, status, to, assignee, tester, extra = {}) => doc({ id, title: 't', status, to, assignee, tester, depends_on: '[]', blocked_by: '[]', ...extra });

function lint(root) {
  const r = sh(['workflow/watch.sh', '--lint'], { cwd: root });
  return { code: r.status, out: r.stdout + r.stderr };
}

test('watch.sh --lint: dự án không có gì bất thường thì mã 0', { skip: NO_SH }, () => {
  const p = makeProject();
  try {
    p.put('workflow/F-001-a/SPEC.md', spec('F-001', 'in_dev', 'master-01'));
    p.put('workflow/F-001-a/tasks/T-01.md', task('T-01', 'ready', 'coder-01', 'coder-01', 'tester-01'));
    p.put('workflow/F-001-a/questions/D-01.md', doc({ id: 'D-01', title: 'q', from: 'coder-01', to: 'coder-01', status: 'answered', task: 'T-01' }, '## Trả lời\nCó.\nNguồn: SPEC.md mục 2\n'));
    p.put('workflow/.run/master-01.now', 'Đang làm F-001\n');
    p.put('workflow/.run/coder-01.hist', '2026-11-21T09:40 2026-11-21T10:02 F-001 T-01 in_test\n');
    const r = lint(p.root);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Không có gì bất thường/);
  } finally { p.clean(); }
});

test('watch.sh --lint: báo việc không ai cầm, to lệch, ID lạ, thiếu Nguồn, ID dùng chung, .now, .hist, agent hỏng', { skip: NO_SH }, () => {
  const p = makeProject();
  try {
    p.put('workflow/F-001-a/SPEC.md', spec('F-001', 'in_dev', 'master-01'));
    p.put('workflow/F-001-a/tasks/T-01.md', task('T-01', 'ready', 'none', 'coder-01', 'tester-01'));
    p.put('workflow/F-001-a/tasks/T-02.md', task('T-02', 'in_test', 'coder-01', 'coder-01', 'tester-01'));
    p.put('workflow/F-001-a/tasks/T-03.md', task('T-03', 'review', 'none', 'coder-99', 'tester-01'));
    p.put('workflow/F-001-a/tasks/T-04.md', task('T-04', 'in_progress', 'coder-02', 'coder-02', 'tester-02'));
    p.put('workflow/F-001-a/questions/D-01.md', doc({ id: 'D-01', title: 'q', from: 'coder-01', to: 'coder-01', status: 'answered', task: 'T-01' }, '## Trả lời\nCó.\n'));
    p.put('workflow/F-002-b/SPEC.md', spec('F-002', 'in_dev', 'master-02'));
    p.put('workflow/F-002-b/tasks/T-01.md', task('T-01', 'ready', 'coder-02', 'coder-02', 'tester-02'));
    p.put('workflow/.run/coder-01.now', 'Đang code\n');
    p.put('workflow/.run/coder-01.hist', '2026-11-21T10:40 2026-11-21T10:02 F-001 T-01 in_test\n');
    p.put('.claude/agents/hong.md', '---\nname: hong\ndescription: Tester: kiểm tra\nmodel: opus\n---\n');
    const { code, out } = lint(p.root);
    assert.equal(code, 1, out);
    for (const re of [
      /F-001-a\/tasks\/T-01\.md`: không ai cầm \(status: ready, to: none/,
      /F-001-a\/tasks\/T-02\.md`: status: in_test nhưng to: coder-01 \(lẽ ra là tester-01\)/,
      /F-001-a\/tasks\/T-03\.md`: assignee: coder-99 không có trong agents\.txt/,
      /F-001-a\/questions\/D-01\.md`: câu trả lời chưa có dòng "Nguồn:"/,
      /coder-02 đang có việc dở ở nhiều Master/,
      /\.run\/coder-01\.now`: chỉ Master ghi \.now/,
      /\.run\/coder-01\.hist`: dòng 1 có giờ xong/,
      /\.claude\/agents\/hong\.md`: phần đầu file có/,
    ]) assert.match(out, re);
  } finally { p.clean(); }
});

test('tính năng đã huỷ: lint bỏ qua, không đánh thức ai; trạng thái ngoài quy ước thì lint báo', { skip: NO_SH }, () => {
  const p = makeProject();
  try {
    // huỷ giữa chừng, việc còn to: coder-01 (Master quên đặt to: none): không báo "không ai cầm", không đánh thức
    p.put('workflow/F-001-huy/SPEC.md', spec('F-001', 'cancelled', 'master-01') + '## Huỷ\n01/12: chủ dự án bảo dừng.\n');
    p.put('workflow/F-001-huy/tasks/T-01.md', task('T-01', 'ready', 'coder-01', 'coder-01', 'tester-01'));
    p.put('workflow/F-001-huy/tasks/T-02.md', task('T-02', 'in_progress', 'none', 'coder-01', 'tester-01'));
    p.put('workflow/F-002-dang/SPEC.md', spec('F-002', 'in_dev', 'master-01'));
    p.put('workflow/F-002-dang/tasks/T-01.md', task('T-01', 'ready', 'coder-01', 'coder-01', 'tester-01'));
    p.put('workflow/F-003-la/SPEC.md', spec('F-003', 'paused', 'master-01'));
    p.put('workflow/F-003-la/tasks/T-01.md', task('T-01', 'blocked', 'none', 'coder-01', 'tester-01'));
    const { out } = lint(p.root);
    assert.doesNotMatch(out, /F-001-huy/, out);
    assert.match(out, /F-003-la\/SPEC\.md`: status: paused không có trong quy ước/);
    assert.match(out, /F-003-la\/tasks\/T-01\.md`: status: blocked không có trong quy ước/);
    assert.doesNotMatch(out, /F-002-dang/);
    // một lượt quét: STATUS.md chỉ ghi việc của tính năng đang làm là chờ coder-01
    const r = sh(['workflow/watch.sh', '--once'], { cwd: p.root });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const status = fs.readFileSync(path.join(p.root, 'workflow', 'STATUS.md'), 'utf8');
    const row = status.split('\n').find(l => l.startsWith('| coder-01 |'));
    assert.match(row, /F-002-dang\/tasks\/T-01\.md/);
    assert.doesNotMatch(row, /F-001-huy/);
  } finally { p.clean(); }
});

test('watch.sh --lint: Tester cùng model với Coder (cả chuỗi depends_on); không biết model thì bỏ qua', { skip: NO_SH }, () => {
  const p = makeProject();
  try {
    fs.appendFileSync(path.join(p.root, 'workflow', 'agents.txt'), [
      'coder-04      coder   subagent  coder-pro',
      'coder-05      coder   auto      env X=1 claude -p --permission-mode acceptEdits --model claude-sonnet-5-5',
      'tester-05     tester  window    claude --model sonnet[1m]',
      'tester-06     tester  window    agy --model <model> -i',
      'tester-07     tester  auto      codex exec --sandbox workspace-write',
      '',
    ].join('\n'));
    p.put('workflow/F-001-a/SPEC.md', spec('F-001', 'draft', 'master-01'));
    const t = (id, a, te, deps = '[]') => p.put(`workflow/F-001-a/tasks/${id}.md`, task(id, 'review', 'none', a, te, { depends_on: deps }));
    t('T-01', 'coder-01', 'tester-01');            // sonnet / opus: được
    t('T-02', 'coder-04', 'tester-01');            // opus / opus: báo
    t('T-03', 'coder-05', 'tester-05');            // claude-sonnet-5-5 / sonnet[1m]: cùng là sonnet, báo
    t('T-04', 'coder-04', 'tester-06');            // Tester ghi model mẫu: bỏ qua
    t('T-05', 'coder-04', 'master-01');            // Tester là Master: bỏ qua
    t('T-06', 'coder-01', 'tester-01', '[T-05]');  // chuỗi có coder-04 (opus) / tester-01 (opus): báo
    t('T-07', 'coder-01', 'tester-07', '[T-06]');  // codex mặc định: được
    const { out } = lint(p.root);
    const hits = out.split('\n').filter(l => /cùng model/.test(l));
    assert.equal(hits.length, 3, out);
    assert.match(out, /T-02\.md`: tester: tester-01 cùng model \(opus\) với Coder coder-04/);
    assert.match(out, /T-03\.md`: tester: tester-05 cùng model \(sonnet\) với Coder coder-05/);
    assert.match(out, /T-06\.md`: tester: tester-01 cùng model \(opus\) với Coder coder-04/);
  } finally { p.clean(); }
});

test('watch.sh --lint: chờ quá lâu, câu hỏi đang mở chặn việc, test-plan, câu hỏi và lỗi không ai cầm, tính năng xong bỏ qua', { skip: NO_SH }, () => {
  const p = makeProject();
  try {
    fs.appendFileSync(path.join(p.root, 'workflow', 'agents.txt'), 'coder-04      coder   subagent  coder-pro\n');
    p.put('workflow/F-001-a/SPEC.md', spec('F-001', 'in_dev', 'master-01'));
    p.put('workflow/F-001-a/tasks/T-01.md', task('T-01', 'ready', 'none', 'coder-01', 'tester-01', { blocked_by: '["D-01"]' }));  // D-01-… còn mở: không báo
    p.put('workflow/F-001-a/tasks/T-02.md', task('T-02', 'ready', 'none', 'coder-01', 'tester-01', { blocked_by: '[D-02]' }));    // D-02 đã đóng: báo
    p.put('workflow/F-001-a/tasks/T-03.md', task('T-03', 'reviewed', 'none', 'coder-01', 'tester-01', { kind: 'test-plan' }));
    // depends_on viết liền không dấu cách: vẫn là hai việc (coder-04 opus, tester-01 opus)
    p.put('workflow/F-001-a/tasks/T-04.md', task('T-04', 'review', 'none', 'coder-01', 'tester-01', { depends_on: '[T-05,T-06]', blocked_by: '["D-01"]' }));
    p.put('workflow/F-001-a/tasks/T-05.md', task('T-05', 'done', 'none', 'coder-01', 'tester-02'));
    p.put('workflow/F-001-a/tasks/T-06.md', task('T-06', 'done', 'none', 'coder-04', 'tester-02'));
    p.put('workflow/F-001-a/questions/D-01-lau.md', doc({ id: 'D-01', title: 'q', from: 'coder-01', to: 'none', status: 'open', task: 'T-01' }));
    p.put('workflow/F-001-a/questions/D-02.md', doc({ id: 'D-02', title: 'q', from: 'coder-01', to: 'none', status: 'closed', task: 'T-02' }, '> **Nguồn**: SPEC mục 2\n'));
    p.put('workflow/F-001-a/bugs/B-01.md', doc({ id: 'B-01', title: 'b', task: 'T-01', from: 'tester-01', to: 'none', status: 'fixed' }));
    p.put('workflow/F-001-a/bugs/B-02.md', doc({ id: 'B-02', title: 'b', task: 'T-01', from: 'tester-01', to: 'coder-01', status: 'open' }));
    const old = new Date(Date.now() - 30 * 3600e3);
    fs.utimesSync(path.join(p.root, 'workflow', 'F-001-a', 'bugs', 'B-02.md'), old, old);
    // tính năng đã xong (SPEC không có dòng --- đóng): không kiểm gì trong đó
    p.put('workflow/F-002-b/SPEC.md', '---\nid: F-002\nstatus: done\nmaster: master-01\n');
    p.put('workflow/F-002-b/tasks/T-01.md', task('T-01', 'ready', 'ghost', 'coder-01', 'tester-01'));
    const { code, out } = lint(p.root);
    assert.equal(code, 1, out);
    const lines = out.split('\n').filter(l => l.startsWith('- ')).sort();
    assert.deepEqual(lines, [
      '- `F-001-a/bugs/B-01.md`: lỗi fixed mà to: none, không ai cầm',
      '- `F-001-a/bugs/B-02.md`: chờ coder-01 đã hơn 24 giờ mà không đổi',
      '- `F-001-a/questions/D-01-lau.md`: câu hỏi open mà to: none, không ai cầm',
      '- `F-001-a/tasks/T-02.md`: không ai cầm (status: ready, to: none, không còn câu hỏi nào đang mở)',
      '- `F-001-a/tasks/T-04.md`: tester: tester-01 cùng model (opus) với Coder coder-04. Tester không được cùng model với Coder: chọn Tester khác, hay nhờ chủ dự án thêm một agent khác model vào agents.txt',
    ], out);
  } finally { p.clean(); }
});

test('watch.sh --lint: dò MR đã merge (merge commit, squash nhiều commit, chỉ còn nhánh xa), việc treo, .now cũ', { skip: NO_SH }, () => {
  const p = makeProject({ delivery: 'mr', origin: true });
  const r = p.root;
  const commitOn = (branch, file, n) => {
    git(r, 'switch', '-q', '-c', branch, 'main');
    for (let i = 1; i <= n; i++) { fs.writeFileSync(path.join(r, file), `${branch} ${i}\n`); git(r, 'add', file); git(r, 'commit', '-q', '-m', `${branch} ${i}`); }
    git(r, 'switch', '-q', 'main');
  };
  try {
    commitOn('feat/merged', 'm.txt', 2);           // merge commit, nhánh xa không có (GitLab đã xoá), còn nhánh ở máy
    git(r, 'merge', '-q', '--no-ff', '-m', 'Merge feat/merged', 'feat/merged');
    commitOn('feat/squash', 's.txt', 3);           // squash từ 3 commit: git cherry không nhận ra, merge-tree nhận ra
    git(r, 'merge', '-q', '--squash', 'feat/squash');
    git(r, 'commit', '-q', '-m', 'feat/squash (squash)');
    commitOn('feat/remote', 'r.txt', 1);           // chỉ còn nhánh xa: nhánh ở máy đã xoá
    git(r, 'push', '-q', 'origin', 'feat/remote');
    git(r, 'merge', '-q', '--no-ff', '-m', 'Merge feat/remote', 'feat/remote');
    git(r, 'branch', '-q', '-D', 'feat/remote');
    commitOn('feat/open', 'o.txt', 1);             // chưa merge
    fs.writeFileSync(path.join(r, 'a.txt'), 'main sau\n'); git(r, 'commit', '-q', '-am', 'main tiếp');
    git(r, 'push', '-q', 'origin', 'main');

    const delivered = (dir, id, b) => p.put(`workflow/${dir}/SPEC.md`, spec(id, 'delivered', 'master-01', b ? { delivery: b } : {}));
    delivered('F-010-a', 'F-010', 'feat/merged');
    delivered('F-011-b', 'F-011', 'feat/squash');
    delivered('F-012-c', 'F-012', 'feat/remote');
    delivered('F-013-d', 'F-013', 'feat/open');
    delivered('F-014-e', 'F-014', '');
    p.put('workflow/F-015-f/SPEC.md', spec('F-015', 'in_dev', 'master-02') + '## Việc treo\n- chờ feat/merged: sửa tài liệu API\n- chờ feat/open: việc chưa tới lúc\n');
    p.put('workflow/.run/master-02.now', 'Làn trực tiếp, nhánh feat/squash\n');
    p.put('workflow/.run/master-03.now', 'Review MR !12, nhánh feat/open\n');

    const { out } = lint(r);
    assert.match(out, /F-010-a\/SPEC\.md`: feat\/merged đã merge vào main/);
    assert.match(out, /F-011-b\/SPEC\.md`: feat\/squash đã merge vào main/);
    assert.match(out, /F-012-c\/SPEC\.md`: feat\/remote đã merge vào main/);
    assert.doesNotMatch(out, /F-013-d/);
    assert.match(out, /F-014-e\/SPEC\.md`: delivered mà chưa có dòng delivery/);
    assert.match(out, /F-015-f\/SPEC\.md`: việc treo tới lúc làm, feat\/merged đã vào main: chờ feat\/merged: sửa tài liệu API/);
    assert.doesNotMatch(out, /việc chưa tới lúc/);
    assert.match(out, /\.run\/master-02\.now`: nói về feat\/squash, nhánh này đã merge/);
    assert.doesNotMatch(out, /master-03\.now/);
  } finally { p.clean(); }
});

test('pre-push: DELIVERY=mr chặn push thẳng lên nhánh chính, cho qua nhánh khác; DELIVERY=merge không chặn', { skip: NO_SH }, () => {
  const run = (root, refs) => sh(['workflow/hooks/pre-push', 'origin', 'x'], { cwd: root, input: refs });
  const z = '0'.repeat(40), s = '1'.repeat(40);
  const mr = makeProject({ delivery: 'mr' });
  const merge = makeProject({ delivery: 'merge' });
  try {
    const hit = run(mr.root, `refs/heads/main ${s} refs/heads/main ${z}\n`);
    assert.equal(hit.status, 1);
    assert.match(hit.stderr, /không push thẳng lên 'main'/);
    assert.equal(run(mr.root, `refs/heads/feat/a ${s} refs/heads/feat/a ${z}\n`).status, 0);
    assert.equal(run(mr.root, `refs/heads/main ${s} refs/heads/feat/a ${z}\n`).status, 0);
    assert.equal(run(merge.root, `refs/heads/main ${s} refs/heads/main ${z}\n`).status, 0);
  } finally { mr.clean(); merge.clean(); }
});

test('install.sh + git push thật: hook cài vào .git/hooks, chặn push main lên origin khi DELIVERY=mr, nhánh khác lên được', { skip: NO_SH }, () => {
  const p = makeProject({ delivery: 'mr', origin: true });
  const r = p.root;
  try {
    assert.notEqual(sh(['workflow/hooks/install.sh', '--check'], { cwd: r }).status, 0);
    assert.equal(sh(['workflow/hooks/install.sh'], { cwd: r }).status, 0);
    assert.equal(sh(['workflow/hooks/install.sh', '--check'], { cwd: r }).status, 0);
    fs.writeFileSync(path.join(r, 'a.txt'), 'b\n'); git(r, 'commit', '-q', '-am', 'b');
    assert.throws(() => git(r, 'push', '-q', 'origin', 'main'), /không push thẳng lên 'main'/);
    git(r, 'push', '-q', 'origin', 'main:feat/b');
    assert.equal(git(r, 'ls-remote', 'origin', 'feat/b').length > 0, true);
  } finally { p.clean(); }
});

test('notify.sh: NOTIFY_FILE ghi tin thay vì gửi; --html bị Telegram từ chối thì gửi lại dạng chữ thuần', { skip: NO_SH }, () => {
  const p = makeProject();
  try {
    fs.copyFileSync(path.join(KIT, 'workflow', 'notify.sh'), path.join(p.root, 'workflow', 'notify.sh'));
    const out = path.join(p.top, 'tin.txt');
    const r1 = sh(['workflow/notify.sh', '--html', '<b>p</b> · a &amp; b'], { cwd: p.root, env: { NOTIFY_FILE: out } });
    assert.equal(r1.status, 0);
    assert.equal(fs.readFileSync(out, 'utf8'), '--- html\n<b>p</b> · a &amp; b\n');
    // curl giả: tin có parse_mode=HTML thì trả 400, không thì 200; ghi lại từng lần gọi
    const bin = path.join(p.top, 'bin'), log = path.join(p.top, 'curl.log');
    fs.mkdirSync(bin);
    fs.writeFileSync(path.join(bin, 'curl'), '#!/bin/sh\nargs="$*"; body=$(cat)\nprintf \'%s\\n%s\\n\' "ARGS $args" "TEXT $body" >> "$FAKE_LOG"\ncase "$args" in *parse_mode=HTML*) printf 400 ;; *) printf 200 ;; esac\n', { mode: 0o755 });
    p.put('workflow/.env', 'TELEGRAM_BOT_TOKEN=123:abc\nTELEGRAM_CHAT_ID=42\n');
    const r2 = sh(['workflow/notify.sh', '--html', '🔴 <b>p · CẦN BẠN</b>\n<b>F-001</b> · a &lt;b&gt; &amp; c'], { cwd: p.root, env: { FAKE_LOG: log }, dirs: [bin] });
    assert.match(r2.stdout, /Đã gửi thông báo Telegram/, r2.stdout + r2.stderr);
    const calls = fs.readFileSync(log, 'utf8').split('ARGS ').filter(Boolean);
    assert.equal(calls.length, 2, fs.readFileSync(log, 'utf8'));
    assert.match(calls[0], /parse_mode=HTML/);
    assert.doesNotMatch(calls[1], /parse_mode=HTML/);
    assert.match(calls[1], /TEXT 🔴 p · CẦN BẠN\nF-001 · a <b> & c/);
  } finally { p.clean(); }
});

test('watch.sh: tin Telegram có tên dự án, chỉ báo việc mới, báo cả "Chờ bạn" trong .now, gộp lỗi vặt .hist', { skip: NO_SH }, () => {
  const p = makeProject();
  try {
    fs.copyFileSync(path.join(KIT, 'workflow', 'notify.sh'), path.join(p.root, 'workflow', 'notify.sh'));
    const out = path.join(p.top, 'tin.txt');
    const once = () => {
      const r = sh(['workflow/watch.sh', '--once'], { cwd: p.root, env: { NOTIFY_FILE: out } });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      return fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
    };
    p.put('workflow/F-001-a/SPEC.md', spec('F-001', 'acceptance', 'master-01', { to: 'owner', title: 'Trang <đăng nhập> & logo', server: '4334 ../p-wt/F-001-integration' }));
    p.put('workflow/F-002-b/SPEC.md', spec('F-002', 'in_dev', 'master-02'));
    p.put('workflow/F-002-b/questions/D-01.md', doc({ id: 'D-01', title: 'Chọn A hay B?', from: 'master-02', to: 'owner', status: 'open', task: 'T-01' }));
    p.put('workflow/F-002-b/tasks/T-01.md', task('T-01', 'ready', 'none', 'coder-02', 'tester-02'));
    p.put('workflow/F-003-c/SPEC.md', spec('F-003', 'draft', 'master-02', { title: 'Báo cáo tuần' }));
    p.put('workflow/.run/master-01.now', 'Chờ bạn: nghiệm thu F-001\n');
    p.put('workflow/.run/master-02.now', 'Chờ bạn: chốt phạm vi F-003\n');
    p.put('workflow/.run/master-03.now', 'Chờ bạn: cho push nhánh fix/x\n');
    p.put('workflow/.run/coder-01.hist', '2026-12-01T10:40 2026-12-01T10:02 F-002 T-01 in_test\n');

    const t1 = once();
    assert.match(t1, /🔴 <b>p · CẦN BẠN \(4\)<\/b>/, t1);
    assert.match(t1, /<b>F-001<\/b> · Trang &lt;đăng nhập&gt; &amp; logo\n {3}Nghiệm thu: thử theo mục "Cách thử" ở 4334, ổn thì nói "đạt" với master-01/);
    assert.match(t1, /<b>F-002<\/b> · x\n {3}Câu hỏi: Chọn A hay B\? \(trả lời trong phiên chat của master-02\)/);
    assert.match(t1, /<b>F-003<\/b> · Báo cáo tuần\n {3}master-02: chốt phạm vi F-003/);
    assert.match(t1, /<b>master-03<\/b>\n {3}master-03: cho push nhánh fix\/x/);
    assert.doesNotMatch(t1, /master-01: nghiệm thu F-001/);       // trùng với SPEC đang chờ nghiệm thu: báo một lần
    assert.match(t1, /⚠️ <b>p · BẤT THƯỜNG MỚI \(1\)<\/b>\n\n• F-002 T-01: không ai cầm/);
    assert.match(t1, /\+ 1 dòng nhật ký \.hist ghi sai giờ/);
    assert.doesNotMatch(t1, /workflow\/|`/);                      // không còn đường dẫn dài, dấu `

    assert.equal(once(), t1);                                      // không có gì mới: không gửi lại

    p.put('workflow/F-002-b/questions/D-02.md', doc({ id: 'D-02', title: 'Màu nút?', from: 'master-02', to: 'owner', status: 'open', task: 'T-01' }));
    fs.appendFileSync(path.join(p.root, 'workflow', '.run', 'coder-01.hist'), '2026-12-01T11:40 2026-12-01T11:02 F-002 T-01 in_test\n');
    // nhắc hai tính năng, chỉ F-001 có file chờ bạn: không phải trùng, báo theo F-003
    p.put('workflow/.run/master-01.now', 'Chờ bạn: nghiệm thu F-001 và duyệt F-003\n');
    const t3 = once().slice(t1.length);
    assert.match(t3, /CẦN BẠN \(2\)/, t3);
    assert.match(t3, /Màu nút\?/);
    assert.match(t3, /<b>F-003<\/b> · Báo cáo tuần\n {3}master-01: nghiệm thu F-001 và duyệt F-003/);
    assert.doesNotMatch(t3, /Chọn A hay B/);
    assert.match(t3, /Tổng cộng 6 việc đang chờ bạn/);
    assert.doesNotMatch(t3, /BẤT THƯỜNG/);                         // chỉ thêm dòng .hist: không gửi tin bất thường
  } finally { p.clean(); }
});

test('sub.sh: start ghi .sub, end ghi .sub rỗng và một dòng .hist giờ thật; gọi sai thì báo lỗi, không ghi bậy', { skip: NO_SH }, () => {
  const p = makeProject();
  try {
    fs.copyFileSync(path.join(KIT, 'workflow', 'sub.sh'), path.join(p.root, 'workflow', 'sub.sh'));
    const run = (...a) => sh(['workflow/sub.sh', ...a], { cwd: p.root });
    const rd = f => { try { return fs.readFileSync(path.join(p.root, 'workflow', '.run', f), 'utf8'); } catch { return null; } };
    p.put('workflow/F-002-b/SPEC.md', spec('F-002', 'in_dev', 'master-01'));

    assert.equal(run('start', 'coder-01', 'F-002', 'T-01', 'lượt', '2').status, 0);
    assert.equal(rd('coder-01.sub'), 'F-002 T-01 lượt 2\n');
    const e = run('end', 'coder-01', 'in_test');
    assert.equal(e.status, 0, e.stdout + e.stderr);
    assert.equal(rd('coder-01.sub'), '');
    const m = rd('coder-01.hist').match(/^(\d{4}-\d\d-\d\dT\d\d:\d\d) (\d{4}-\d\d-\d\dT\d\d:\d\d) F-002 T-01 in_test\n$/);
    assert.ok(m, rd('coder-01.hist'));
    assert.ok(m[2] >= m[1]);
    assert.doesNotMatch(lint(p.root).out, /\.hist/);                // giờ do máy lấy: lint không có gì để báo

    assert.equal(run('end', 'coder-01', 'in_test').status, 1);      // end khi chưa start: không thêm dòng .hist
    assert.equal(rd('coder-01.hist').split('\n').filter(Boolean).length, 1);
    assert.equal(run('start', 'coder-01', 'T-01', 'x').status, 1);  // thiếu mã tính năng
    assert.equal(run('start', '../x', 'F-002', 'T-01').status, 1);  // ID lạ (có thể ghi ra ngoài .run)
    assert.equal(run('start', 'coder-01').status, 1);
  } finally { p.clean(); }
});

// Chạy watch.sh từ một worktree: bản workflow/ trong worktree là bản cũ, không ai ghi vào. watch.sh phải chuyển sang
// chạy bản ở thư mục gốc (worktree đầu tiên của git worktree list), trên dữ liệu ở đó
test('watch.sh trong worktree: chạy bản ở thư mục gốc, trên workflow/ ở thư mục gốc', { skip: NO_SH }, () => {
  const p = makeProject();
  try {
    p.put('workflow/F-001-a/SPEC.md', spec('F-001', 'in_dev', 'master-01'));
    p.put('workflow/F-001-a/tasks/T-01.md', task('T-01', 'ready', 'coder-01', 'coder-01', 'tester-01'));
    const wt = path.join(p.top, 'wt');
    git(p.root, 'worktree', 'add', '-q', '-b', 'x', wt);
    // bản cũ trong worktree: một việc không ai cầm
    fs.cpSync(path.join(p.root, 'workflow'), path.join(wt, 'workflow'), { recursive: true });
    fs.writeFileSync(path.join(wt, 'workflow', 'F-001-a', 'tasks', 'T-01.md'), task('T-01', 'ready', 'none', 'coder-01', 'tester-01'));
    const r = sh(['workflow/watch.sh', '--lint'], { cwd: wt });
    const out = r.stdout + r.stderr;
    assert.match(out, /Đang ở worktree .*chạy watch\.sh ở thư mục gốc/);
    // kiểm dữ liệu ở thư mục gốc: việc "không ai cầm" của bản cũ không hiện; bản cũ trong worktree thì bị báo
    assert.doesNotMatch(out, /không ai cầm/);
    assert.match(out, /có file trao đổi ghi trong worktree \(workflow\/F-001-a\)/);
    assert.equal(r.status, 1, out);
  } finally { p.clean(); }
});

test('watch.sh --keep-logs: đánh thức agent thì xoá log cũ của nó, chỉ giữ N log mới nhất; không đụng log agent khác', { skip: NO_SH }, async () => {
  const p = makeProject();
  try {
    fs.appendFileSync(path.join(p.root, 'workflow', 'agents.txt'), 'coder-09      coder   auto      echo\n');
    p.put('workflow/F-001-a/SPEC.md', spec('F-001', 'in_dev', 'master-01'));
    p.put('workflow/F-001-a/tasks/T-01.md', task('T-01', 'ready', 'coder-09', 'coder-09', 'tester-01'));
    const logs = path.join(p.root, 'workflow', 'logs');
    const old = ['20261101-080000', '20261102-080000', '20261103-080000', '20261104-080000', '20261105-080000'].map(t => `${t}-coder-09.log`);
    const others = ['20261101-080000-x-coder-09.log', '20261101-080000-coder-099.log', 'ghi-chu-coder-09.log'];
    for (const n of [...old, ...others]) p.put(`workflow/logs/${n}`, 'x\n');
    const r = sh(['workflow/watch.sh', '--once', '--keep-logs', '3'], { cwd: p.root });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    // log mới do tiến trình nền ghi: chờ nó xong
    const mine = () => fs.readdirSync(logs).filter(n => /^\d{8}-\d{6}-coder-09\.log$/.test(n)).sort();
    for (let i = 0; i < 50 && !mine().some(n => !old.includes(n) && /\[kết thúc/.test(fs.readFileSync(path.join(logs, n), 'utf8'))); i++) await new Promise(ok => setTimeout(ok, 100));
    const left = mine();
    assert.equal(left.length, 3, left.join(' '));
    assert.deepEqual(left.slice(0, 2), old.slice(3));
    for (const n of others) assert.ok(fs.existsSync(path.join(logs, n)), n);
  } finally { p.clean(); }
});

// Đợi tới khi cond() đúng (tiến trình nền của watch.sh ghi log, tin nhắn), tối đa ~10 giây
const until = async (cond, what) => {
  for (let i = 0; i < 100; i++) { if (cond()) return; await new Promise(ok => setTimeout(ok, 100)); }
  assert.fail('quá lâu: ' + what);
};

test('watch.sh --retry: agent auto lỗi mà file không đổi thì thử lại đúng số lần, rồi thôi; chạy được thì xoá lịch', { skip: NO_SH }, async () => {
  const p = makeProject();
  try {
    fs.copyFileSync(path.join(KIT, 'workflow', 'notify.sh'), path.join(p.root, 'workflow', 'notify.sh'));
    fs.appendFileSync(path.join(p.root, 'workflow', 'agents.txt'), 'coder-09      coder   auto      sh workflow/chay.sh\n');
    p.put('workflow/chay.sh', 'echo x >> workflow/lan.txt\nexit "$(cat workflow/ma.txt)"\n');
    p.put('workflow/ma.txt', '3\n');
    p.put('workflow/F-001-a/SPEC.md', spec('F-001', 'in_dev', 'master-01'));
    p.put('workflow/F-001-a/tasks/T-01.md', task('T-01', 'ready', 'coder-09', 'coder-09', 'tester-01'));
    const tin = path.join(p.top, 'tin.txt');
    const rd = f => { try { return fs.readFileSync(path.join(p.root, 'workflow', f), 'utf8'); } catch { return ''; } };
    const runs = () => rd('lan.txt').split('\n').filter(Boolean).length;
    const msgs = () => (fs.existsSync(tin) ? fs.readFileSync(tin, 'utf8') : '').split('--- html').filter(m => /coder-09 kết thúc với lỗi/.test(m));
    const once = () => {
      const r = sh(['workflow/watch.sh', '--once', '--retry', '2', '--retry-wait', '0'], { cwd: p.root, env: { NOTIFY_FILE: tin } });
      assert.equal(r.status, 0, r.stdout + r.stderr);
    };

    for (let k = 1; k <= 3; k++) {
      once();
      await until(() => runs() === k && msgs().length === k, `lần chạy ${k}`);
    }
    const m = msgs();
    assert.match(m[0], /Sẽ thử lại sau 0 phút \(lần 1\/2\)/);
    assert.match(m[1], /lần 2\/2/);
    assert.match(m[2], /Đã thử lại 2 lần, không thử nữa/);
    assert.equal(rd('.run/coder-09.retry'), '');
    once();                                                   // hết lượt: không chạy nữa
    await new Promise(ok => setTimeout(ok, 1000));
    assert.equal(runs(), 3);

    // file đổi: việc mới, chạy lại; lỗi lần này thì hẹn thử lại từ đầu; chạy được thì xoá lịch
    p.put('workflow/F-001-a/tasks/T-01.md', task('T-01', 'reopened', 'coder-09', 'coder-09', 'tester-01'));
    once();
    await until(() => runs() === 4 && msgs().length === 4, 'việc mới');
    assert.match(msgs()[3], /lần 1\/2/);
    p.put('workflow/ma.txt', '0\n');
    once();
    await until(() => runs() === 5 && !fs.existsSync(path.join(p.root, 'workflow', '.run', 'coder-09.retry')), 'thử lại thành công');
    assert.equal(msgs().length, 4);
  } finally { p.clean(); }
});

// Lệnh thử: thư mục có dấu cách, tham số có khoảng trắng, tham số rỗng, \ $ ; là chữ thường, nháy kép trong nháy đơn
const CMD = `sh "workflow/có cách/args.sh" 'a b' "" c\\d $HOME;x 'it"s'`;
const WANT = ['[a b]', '[]', '[c\\d]', '[$HOME;x]', '[it"s]'];

test('agents.txt: lệnh hiểu dấu nháy (khoảng trắng, tham số rỗng), không chạy $ ; \\; dấu nháy chưa đóng thì lint báo', { skip: NO_SH }, async () => {
  const p = makeProject();
  try {
    p.put('workflow/có cách/args.sh', 'for a in "$@"; do printf "[%s]\\n" "$a"; done > workflow/args.out\n');
    fs.appendFileSync(path.join(p.root, 'workflow', 'agents.txt'), `coder-09      coder   auto      ${CMD}\n`);
    p.put('workflow/F-001-a/SPEC.md', spec('F-001', 'in_dev', 'master-01'));
    p.put('workflow/F-001-a/tasks/T-01.md', task('T-01', 'ready', 'coder-09', 'coder-09', 'tester-01'));
    const l0 = lint(p.root);
    assert.equal(l0.code, 0, l0.out);
    const r = sh(['workflow/watch.sh', '--once'], { cwd: p.root });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const out = path.join(p.root, 'workflow', 'args.out');
    await until(() => fs.existsSync(out) && /Đọc AGENTS/.test(fs.readFileSync(out, 'utf8')), 'args.out');
    const args = fs.readFileSync(out, 'utf8').split('\n').filter(Boolean);
    assert.deepEqual(args.slice(0, 5), WANT);
    assert.match(args[5], /^\[Đọc AGENTS\.md .*ID của bạn: coder-09/);

    // cửa sổ (window): ghép lệnh vào script bằng đúng dòng cmdq= của open_window, chạy script đó
    fs.rmSync(out);
    const script = [
      `eval "$(sed -n '/^split_cmd() {/,/^}/p' workflow/watch.sh)"`,
      `eval "$(sed -n '/^shq() {/p' workflow/watch.sh)"`,
      'cmd=$1; args=$(split_cmd "$cmd")',
      `eval "$(grep '^  cmdq=' workflow/watch.sh)"`,
      `printf '%s\\n' "$cmdq'cuối'" > l.sh`,
      'sh l.sh',
    ].join('\n');
    const w = sh(['-c', script, 'sh', CMD + ` 'x'"'"'y'`], { cwd: p.root });
    assert.equal(w.status, 0, w.stdout + w.stderr);
    assert.deepEqual(fs.readFileSync(out, 'utf8').split('\n').filter(Boolean), [...WANT, "[x'y]", '[cuối]']);

    fs.appendFileSync(path.join(p.root, 'workflow', 'agents.txt'), 'tester-09     tester  window    claude "--model sonnet\n');
    assert.match(lint(p.root).out, /`agents\.txt`: lệnh của tester-09 có dấu nháy chưa đóng/);
  } finally { p.clean(); }
});

test('watch.sh --lint: báo file trao đổi ghi nhầm trong worktree (WORKFLOW_IN_GIT=no và yes)', { skip: NO_SH }, () => {
  for (const wig of ['no', 'yes']) {
    const p = makeProject();
    try {
      const conf = path.join(p.root, 'workflow', 'project.conf');
      fs.writeFileSync(conf, fs.readFileSync(conf, 'utf8').replace('WORKFLOW_IN_GIT=no', `WORKFLOW_IN_GIT=${wig}`));
      p.put('workflow/F-001-a/SPEC.md', spec('F-001', 'in_dev', 'master-01'));
      p.put('workflow/F-001-a/tasks/T-01.md', task('T-01', 'ready', 'coder-01', 'coder-01', 'tester-01'));
      if (wig === 'yes') {
        fs.writeFileSync(path.join(p.root, '.gitignore'), 'workflow/.run/\nworkflow/logs/\n');
        git(p.root, 'add', '-A'); git(p.root, 'commit', '-q', '-m', 'workflow');
      }
      const wt = path.join(p.top, 'wt');
      git(p.root, 'worktree', 'add', '-q', '-b', 'x', wt);
      const l0 = lint(p.root);
      assert.doesNotMatch(l0.out, /ghi trong worktree/, `${wig}: ${l0.out}`);   // worktree sạch: không báo
      fs.mkdirSync(path.join(wt, 'workflow', 'F-001-a', 'tasks'), { recursive: true });
      fs.writeFileSync(path.join(wt, 'workflow', 'F-001-a', 'tasks', 'T-01.md'), task('T-01', 'in_test', 'tester-01', 'coder-01', 'tester-01'));
      const { code, out } = lint(p.root);
      assert.equal(code, 1, out);
      // chỉ tên worktree, không đường dẫn đầy đủ (dòng này có thể đi qua Telegram)
      assert.match(out, /`worktree wt`: có file trao đổi ghi trong worktree \(workflow\/F-001-a/, `${wig}: ${out}`);
      assert.ok(!out.includes(path.basename(p.top)), `${wig}: lộ đường dẫn: ${out}`);
    } finally { p.clean(); }
  }
});
