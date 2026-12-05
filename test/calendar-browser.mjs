// Real Chromium smoke test with a mock Loon endpoint. Never contacts the school.
// Run: node test/calendar-browser.mjs (BROWSER_EXE may point to Chrome/Edge).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
const html = fs.readFileSync(new URL('../src/calendar.html', import.meta.url), 'utf8')
  .replace('/*__GYMBOOK_CSS__*/', fs.readFileSync(new URL('../src/calendar.css', import.meta.url), 'utf8'));
const requests = [];
const checks = [];
const batches = new Map(), resultReads = [];
const pageRequests = [];
let resultOffline = false;
let checkResponse = { title: '最近一条申请已核对', content: '已进入班主任审批。\n本次只查询状态，没有重新提交预约。', diagnostic: null };
let releaseBooking, responseMode = 'success', resultMode = 'success';
const config = { version: '1.6.0', today: '2026-12-05', lastDate: '2027-03-05', maxDates: 30, hasCookie: true,
  groups: [{ id: 'morning', name: '上午', start: '10:20', end: '12:00' }, { id: 'afternoon', name: '午后', start: '14:00', end: '16:00' },
    { id: 'late-afternoon', name: '下午', start: '16:00', end: '18:00' }, { id: 'evening', name: '傍晚', start: '18:00', end: '20:00' },
    { id: 'night', name: '晚间', start: '20:00', end: '21:50' }] };
const server = http.createServer(async (req, res) => {
  pageRequests.push(req.url);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  res.setHeader('Content-Type', req.url === '/' ? 'text/html; charset=utf-8' : 'application/json');
  if (req.url === '/') return res.end(html);
  if (req.url === '/api/config') return res.end(JSON.stringify(config));
  if (req.url === '/api/result') {
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    const { batchId } = JSON.parse(Buffer.concat(chunks).toString()); resultReads.push(batchId);
    if (resultOffline) { res.destroy(); return; }
    return res.end(JSON.stringify(batches.get(batchId) || { batchId, state: 'missing', title: '尚未找到本批结果', content: '没有记录，不能据此判断预约失败。' }));
  }
  if (req.url === '/api/check') {
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    checks.push(JSON.parse(Buffer.concat(chunks).toString()));
    return res.end(JSON.stringify(checkResponse));
  }
  if (req.url === '/api/book') {
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    const payload = JSON.parse(Buffer.concat(chunks).toString()); requests.push(payload);
    const id = payload.batchId;
    const details = { venueName: '竹苑5栋一楼健身房', sessionName: '晚间', sessionStart: '20:00', sessionEnd: '21:50' };
    batches.set(id, { batchId: id, savedResult: true, state: 'running', title: '正在处理所选日期',
      batch: { dates: payload.dates, results: [], currentDate: payload.dates[0], details }, content: '正在处理：' + payload.dates[0] + '\n已确认提交 0 天' });
    await new Promise(resolve => { releaseBooking = resolve; });
    const rows = payload.dates.map((date, i) => ({ date, status: resultMode === 'mixed' && i === 0 ? 'uncertain' : resultMode === 'skipped' ? 'skipped' : 'submitted', title: '预约申请已提交', slot: '20:14–20:15' }));
    const result = { batchId: id, savedResult: true, state: 'finished', title: '所选日期处理完成',
      batch: { dates: payload.dates, results: rows, currentDate: null, details, stopReason: resultMode === 'mixed' ? '提交结果待核对' : '' },
      content: payload.dates.map(date => date + '：预约申请已提交').join('\n') + '\n已提交不代表审批通过。' };
    if (resultMode === 'auth') {
      result.batch.results = []; result.title = '请更新 Cookie'; result.content = 'Cookie / 登录状态已失效';
      result.diagnostic = { code: 'SCHOOL_AUTH', title: 'Cookie / 登录状态已失效', reason: '登录失效', advice: '重新登录学校并进入预约表单', request: { status: 401, label: '刷新登录' } };
    }
    batches.set(id, result);
    if (responseMode === 'lost') {
      res.writeHead(200, { 'Content-Length': '1000' }); res.write('{"title":');
      setTimeout(() => res.destroy(), 50); return;
    }
    return res.end(JSON.stringify(result));
  }
  res.writeHead(404); res.end('{}');
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const profile = process.env.BROWSER_PROFILE_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'gymbook-calendar-'));
fs.mkdirSync(profile, { recursive: true });
const portFile = path.join(profile, 'DevToolsActivePort');
const previousPort = fs.existsSync(portFile) ? fs.readFileSync(portFile, 'utf8') : null;
const browserExe = process.env.BROWSER_EXE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browser = spawn(browserExe, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--no-proxy-server',
  '--disable-background-networking', '--remote-debugging-port=0', '--user-data-dir=' + profile, origin + '/'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
let browserError = '';
browser.stderr.on('data', chunk => { browserError = (browserError + chunk.toString()).slice(-2000); });
let socket, nextId = 0;
const pending = new Map(), exceptions = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(fn, label) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) { if (await fn()) return; await wait(60); }
  throw new Error('Timed out: ' + label);
}
function command(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, method === 'Page.navigate' ? 30000 : 12000);
    pending.set(id, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
const click = id => evaluate(`document.getElementById(${JSON.stringify(id)}).click()`);
const day = date => evaluate(`document.querySelector('[data-date="${date}"]').click()`);
const ready = () => until(() => evaluate('!!document.getElementById("chooseDates") && !document.getElementById("chooseDates").disabled'), 'page ready');
const planner = async () => { if (await evaluate('document.getElementById("planner").hidden')) await click('returnToCalendar'); };
async function screenshot(name) {
  const image = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync(new URL('../' + name + '.local.png', import.meta.url), Buffer.from(image.data, 'base64'));
}
try {
  browser.on('error', error => exceptions.push(error.message));
  await until(() => {
    if (browser.exitCode !== null) throw new Error('Browser exited (' + browser.exitCode + '): ' + browserError);
    return fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8') !== previousPort;
  }, 'Chrome start: ' + profile);
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  socket.addEventListener('message', event => {
    const data = JSON.parse(event.data);
    if (data.id && pending.has(data.id)) { const p = pending.get(data.id); pending.delete(data.id); data.error ? p.reject(data.error) : p.resolve(data.result); }
    if (data.method === 'Runtime.exceptionThrown') exceptions.push(data.params.exceptionDetails.text);
    if (data.method === 'Page.javascriptDialogOpening') command('Page.handleJavaScriptDialog', { accept: true }).catch(error => exceptions.push(String(error)));
  });
  await command('Runtime.enable'); await command('Page.enable');
  await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await ready();
  assert.equal(await evaluate('document.getElementById("book").disabled'), true);
  assert.equal(requests.length, 0);
  assert.equal(await evaluate('document.querySelectorAll("#quickDates button").length'), 7);
  assert.equal(await evaluate('document.querySelectorAll("#sessionOptions button").length'), 5);
  await evaluate('document.querySelector("[data-session=afternoon]").click()');
  assert.equal(await evaluate('document.getElementById("session").value'), 'afternoon');
  await evaluate('document.querySelector("[data-session=night]").click()');
  await click('timeMode'); assert.equal(await evaluate('document.getElementById("timeEditor").hidden'), false);
  await evaluate('document.getElementById("preferredStart").value = "20:20"');
  await click('autoTime'); assert.equal(await evaluate('document.getElementById("preferredStart").value'), '');
  assert.equal(await evaluate('document.getElementById("timeEditor").hidden'), true);
  await evaluate('document.querySelectorAll("#quickDates button").forEach(button => button.click())');
  assert.match(await evaluate('document.getElementById("book").textContent'), /7 天/);
  assert.equal(await evaluate('document.getElementById("book").getBoundingClientRect().bottom <= window.innerHeight'), true);
  await screenshot('court-home');
  await click('clearSelection');
  await click('chooseDates');
  assert.equal(await evaluate('document.getElementById("calendar").open'), true);
  assert.equal(await evaluate(`document.querySelector('[data-date="2026-12-04"]').disabled`), true);
  await day('2026-12-06'); await day('2026-12-08'); await day('2026-12-08');
  await click('nextMonth'); await day('2027-01-02');
  assert.match(await evaluate('document.getElementById("confirmDates").textContent'), /2 天/);
  const preview = await command('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(new URL('../calendar-preview.local.png', import.meta.url), Buffer.from(preview.data, 'base64'));
  await click('confirmDates');
  assert.match(await evaluate('document.getElementById("selectedDates").textContent'), /2026-12-06.*2027-01-02/);
  assert.equal(requests.length, 0);
  await click('chooseDates'); await click('clearDates'); await click('closeCalendar');
  assert.match(await evaluate('document.getElementById("book").textContent'), /2 天/); // Cancel keeps committed dates.
  await command('Page.reload'); await ready();
  assert.match(await evaluate('document.getElementById("book").textContent'), /2 天/); // Browser preferences restore.
  await evaluate('document.getElementById("preferredStart").value = "10:30"');
  await click('book'); assert.equal(requests.length, 0);
  assert.match(await evaluate('document.getElementById("resultPanel").textContent'), /必须在所选场次/);
  await planner();
  await evaluate('document.getElementById("preferredStart").value = "20:20"');
  await click('book'); await until(() => requests.length === 1, 'booking request');
  await click('book'); assert.equal(requests.length, 1);
  assert.equal(await evaluate('document.getElementById("chooseDates").disabled'), true);
  assert.deepEqual(requests[0].dates, ['2026-12-06', '2027-01-02']);
  assert.equal(requests[0].preferredStart, '20:20'); assert(!('cookie' in requests[0]));
  const halfway = batches.get(requests[0].batchId);
  halfway.batch.results = [{ date: requests[0].dates[0], status: 'submitted', slot: '20:14–20:15' }]; halfway.batch.currentDate = requests[0].dates[1];
  await until(() => evaluate('document.querySelectorAll("#batchRows li.submitted").length === 1'), 'per-day progress');
  assert.equal(await evaluate('document.querySelectorAll("#batchRows li.active").length'), 1);
  assert.match(await evaluate('document.getElementById("resultFraction").textContent'), /1\/2/);
  releaseBooking(); await ready();
  assert.match(await evaluate('document.getElementById("resultPanel").textContent'), /2027-01-02：预约申请已提交/);
  assert.equal(await evaluate('document.getElementById("successArt").hidden'), false);
  assert.equal(await evaluate('document.getElementById("successArt").classList.contains("celebrate")'), true);
  assert.match(await evaluate('document.getElementById("completeTitle").textContent'), /2 天申请已提交/);
  assert.equal(await evaluate('document.getElementById("completeSubtitle").textContent'), '等待学校审批');
  assert.match(await evaluate('document.getElementById("receiptDates").firstElementChild.textContent'), /12.06 · 01.02/);
  assert.equal(await evaluate('document.getElementById("timeline").hidden'), true);
  await wait(380); await screenshot('court-success');
  await click('resultDetailsButton'); assert.equal(await evaluate('document.getElementById("timeline").hidden'), false);
  assert.match(await evaluate('document.getElementById("batchRows").textContent'), /20:14–20:15/);
  await planner();
  // Clear then choose only one day; select more than 30 across months to check cap.
  await click('chooseDates'); await click('clearDates');
  await evaluate('document.querySelectorAll("#days button:not(:disabled)").forEach(button => button.click())');
  await click('nextMonth'); await evaluate('document.querySelectorAll("#days button:not(:disabled)").forEach(button => button.click())');
  assert.match(await evaluate('document.getElementById("confirmDates").textContent'), /30 天/);
  await click('clearDates'); await day('2027-01-03'); await click('confirmDates');
  responseMode = 'lost'; await click('book'); await until(() => requests.length === 2, 'single date request'); releaseBooking(); await ready();
  assert.deepEqual(requests[1].dates, ['2027-01-03']);
  assert.match(await evaluate('document.getElementById("resultPanel").textContent'), /2027-01-03：预约申请已提交/);
  assert.equal(requests.length, 2);
  assert.equal(await evaluate('document.getElementById("successArt").classList.contains("celebrate")'), true);
  assert(resultReads.includes(requests[1].batchId)); // Lost booking response is recovered by a read.
  await command('Page.reload'); await ready();
  assert.match(await evaluate('document.getElementById("resultPanel").textContent'), /2027-01-03：预约申请已提交/);
  assert.equal(requests.length, 2);
  assert.equal(await evaluate('document.getElementById("successArt").classList.contains("celebrate")'), false);
  await planner();
  // Reload while the original booking request is still pending. Only progress reads resume.
  responseMode = 'success'; await click('book'); await until(() => requests.length === 3, 'pending batch');
  await command('Page.reload');
  await until(() => evaluate('document.getElementById("resultPanel").textContent.includes("已确认提交 0 天")'), 'restored running progress');
  assert.equal(requests.length, 3); assert.equal(await evaluate('document.getElementById("book").disabled'), true);
  assert.equal(await evaluate('document.querySelectorAll("#batchRows li.active").length'), 1);
  await screenshot('court-progress');
  releaseBooking(); await ready();
  assert.match(await evaluate('document.getElementById("resultPanel").textContent'), /预约申请已提交/);
  assert.equal(requests.length, 3);
  // A temporary read failure reconnects to the same ID, without another booking POST.
  resultOffline = true; await click('recover');
  await until(() => evaluate('document.getElementById("resultPanel").textContent.includes("正在重新连接")'), 'read disconnect');
  resultOffline = false; await ready();
  assert.equal(requests.length, 3);
  await planner();
  assert.match(await evaluate('document.getElementById("resultPanel").textContent'), /预约申请已提交/);
  // A missing/removed batch is unknown, never reported as a submission failure or retried.
  const missingId = '1700000000000-' + 'f'.repeat(32);
  await evaluate(`localStorage.setItem('gymbook.calendar.lastBatch.v1', JSON.stringify({id:'${missingId}',expiresAt:1700000450000}))`);
  await command('Page.reload'); await ready();
  assert.match(await evaluate('document.getElementById("resultPanel").textContent'), /不能据此判断预约失败/);
  assert.equal(requests.length, 3);
  await click('recheck'); await ready();
  assert.deepEqual(checks, [{}]); assert.equal(requests.length, 3);
  assert.match(await evaluate('document.getElementById("resultPanel").textContent'), /没有重新提交预约/);
  checkResponse = { title: '请更新 Cookie', content: '问题：Cookie / 登录状态已失效\n接口：刷新登录\nHTTP：401\n处理建议：重新登录学校并进入预约表单', diagnostic: { code: 'SCHOOL_AUTH' } };
  await click('recheck'); await ready();
  assert.match(await evaluate('document.getElementById("connectionText").textContent'), /登录状态已失效/);
  assert.match(await evaluate('document.getElementById("resultPanel").textContent'), /HTTP：401/);
  assert.equal(await evaluate('document.querySelector("#resultPanel .error") !== null'), true);
  assert.equal(requests.length, 3);
  const diagnosticPreview = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync(new URL('../diagnostic-preview.local.png', import.meta.url), Buffer.from(diagnosticPreview.data, 'base64'));
  await planner();
  await command('Emulation.setDeviceMetricsOverride', { width: 320, height: 700, deviceScaleFactor: 1, mobile: true });
  await click('chooseDates');
  assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);
  assert.equal(await evaluate('document.getElementById("calendar").getBoundingClientRect().width <= window.innerWidth'), true);
  await click('nextMonth'); await click('nextMonth'); // March is the upper bound.
  assert.equal(await evaluate('document.getElementById("nextMonth").disabled'), true);
  assert.equal(await evaluate(`document.querySelector('[data-date="2027-03-06"]').disabled`), true);
  await click('closeCalendar');
  // Partial/unknown submission must not play the all-success animation.
  resultMode = 'mixed'; await click('book'); await until(() => requests.length === 4, 'partial result'); releaseBooking(); await ready();
  assert.equal(await evaluate('document.getElementById("successArt").hidden'), true);
  assert.equal(await evaluate('document.querySelectorAll(".confetti").length'), 0);
  assert.match(await evaluate('document.getElementById("batchRows").textContent'), /待核对/);
  await screenshot('court-partial'); await planner();
  // Reduced motion preserves success information without sparks or animated check marks.
  await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  resultMode = 'success'; await click('book'); await until(() => requests.length === 5, 'reduced motion booking'); releaseBooking(); await ready();
  assert.equal(await evaluate('document.getElementById("successArt").hidden'), false);
  assert.equal(await evaluate('document.querySelectorAll(".confetti").length'), 0);
  assert.equal(await evaluate('document.getElementById("successArt").classList.contains("celebrate")'), false);
  assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);
  await planner();
  await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  resultMode = 'skipped'; await click('book'); await until(() => requests.length === 6, 'already submitted booking'); releaseBooking(); await ready();
  assert.match(await evaluate('document.getElementById("completeTitle").textContent'), /已有申请/);
  assert.equal(await evaluate('document.querySelectorAll(".confetti").length'), 0);
  await planner(); resultMode = 'auth'; await click('book'); await until(() => requests.length === 7, 'batch auth failure'); releaseBooking(); await ready();
  assert.match(await evaluate('document.getElementById("resultTitle").textContent'), /请更新 Cookie/);
  assert.match(await evaluate('document.getElementById("operationNotice").textContent'), /HTTP：401/);
  assert.match(await evaluate('document.getElementById("operationNotice").textContent'), /重新登录学校/);
  assert.equal(await evaluate('document.getElementById("successArt").hidden'), true);
  config.hasCookie = false; await command('Page.reload');
  await until(() => evaluate('document.getElementById("connectionText")?.textContent.includes("还没有 Cookie")'), 'no Cookie status');
  assert.equal(await evaluate('document.getElementById("book").disabled'), true);
  assert.equal(await evaluate('document.getElementById("recheck").disabled'), true);
  assert.match(await evaluate('document.getElementById("connectionText").textContent'), /还没有 Cookie/);
  assert.deepEqual(exceptions, []);
  console.log('PASS: Court Culture mobile UI, quick dates, real session times, success/partial/skipped/auth states, reduced motion, once-only animation, lost-response recovery and reload; exactly 7 explicit booking requests, no retries or school requests.');
} catch (error) {
  console.error('Browser test diagnostics:', { pageRequests, browserError });
  throw error;
} finally {
  if (socket?.readyState === 1) { try { await command('Browser.close'); } catch {} socket.close(); }
  browser.kill(); server.closeAllConnections(); server.close();
}
