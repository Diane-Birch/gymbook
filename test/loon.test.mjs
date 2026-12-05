import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const script = fs.readFileSync(new URL('../gymbook.js', import.meta.url), 'utf8');
const subscription = fs.readFileSync(new URL('../GymBook.list', import.meta.url), 'utf8');
const settingsPlugin = fs.readFileSync(new URL('../GymBook-Settings.plugin', import.meta.url), 'utf8');
const datesPlugin = fs.readFileSync(new URL('../GymBook-Dates.plugin', import.meta.url), 'utf8');
const ROOT = '/ydxg/';
const PROCESS_ID = 'd0acaeca-20f1-42dc-abe9-b7883abacb66';
const PREFIX = 'gymbook.loon.v1.';
const USER = 'test-student-001';
const writes = r => r.calls.filter(c => /saveHdcdsq$|dynamic\/save\/all$|saveProcessInfo$/.test(c.path));
const records = (r, user = USER) => JSON.parse(r.storage.get(PREFIX + 'history.' + user) || '[]');
async function run({ args = {}, name = 'GymBook · 立即预约', now = '2026-12-02T23:40:00Z', storage = new Map(),
  failure, taken = false, expired = false, user = USER, advance, rejectToday = false, failStore, multipleVenues = false, rotate = false,
  rawArgument, transform, httpContext = {}, consoleFailure = false, notificationFailure = false, serverRecords = [] } = {}) {
  let current = Date.parse(now), slotReads = 0, doneCount = 0;
  const savedBusinesses = new Set(serverRecords.map(r => r.pkid)), submittedDocs = new Set(serverRecords.map(r => r.id));
  const calls = [], logs = [], notifications = [], timers = [];
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [current])); } static now() { return current; } }
  let resolveDone;
  const completed = new Promise(resolve => { resolveDone = resolve; });
  const send = method => (request, cb) => {
    const url = new URL(request.url), path = url.pathname;
    const body = request.body === undefined ? undefined : JSON.parse(request.body);
    calls.push({ path, method, body, query: Object.fromEntries(url.searchParams), request });
    if (path.endsWith(failure || '__never')) { cb('network error'); return; }
    let json;
    const success = data => ({ code: 200, data });
    if (path.endsWith('tryLoginUserInfo')) json = expired ? { meta: { success: false, message: '登录失效' } } : { meta: { success: true }, data: { userId: user, tokenId: 'refreshed-test-token', userName: '测试同学' } };
    else if (path.endsWith('getInitDataSource')) json = success({ jycdxx: [{ DM: 'venue-1', MC: '测试健身房' }, ...(multipleVenues ? [{ DM: 'venue-2', MC: '第二场地' }] : [])], dwxx: [{ dm: 'dept-1', mc: '测试学院' }], lxfs: '13800000000' });
    else if (path.endsWith('checkOne')) json = success({ zt: '1', id: user });
    else if (path.endsWith('bpm/rest/processes/tasks/form/json')) {
      const submitted = submittedDocs.has(url.searchParams.get('docUnid'));
      json = { meta: { success: true }, data: {
      docUnid: url.searchParams.get('docUnid'), isNewDocFlag: submitted ? 'false' : 'true', isFirstNodeFlag: 'true',
      currentNodeId: submitted ? 'T10002' : 'T10001', currentNodeName: submitted ? '班主任审批' : '申请', appId: 'xgxt', applyLimitMsg: '',
      nextNodeConfig: JSON.stringify([{ NODEID: 'T10002', NODENAME: '班主任审批', GatewayType_DefaultChecked: 'true' }]) } };
    }
    else if (path.endsWith('getProcessFormParams')) json = success({ processInfo: { lcid: PROCESS_ID, lctxxz: '<p>测试学校场馆使用须知。</p>' },
      processApplyInfo: { lcid: PROCESS_ID, stsqzjid: 'business-' + url.searchParams.get('lcsqid'), lcsqid: url.searchParams.get('lcsqid'),
        sqrid: user, sqdxid: user, sqdxsszz: 'dept-1', sqdxdm: 'stu', pcid: null }, jdInfo: { jdid: 'form-node-1' }, rwid: null });
    else if (path.endsWith('getSfxzByCdid')) json = success(true);
    else if (path.endsWith('getCdkfsjdBySysj')) { slotReads++; json = success([
      { value: 'slot-1', label: '20:14-20:15', disabled: taken && slotReads > 1 },
      { value: 'slot-2', label: '20:16-20:17', disabled: false }]); }
    else if (path.endsWith('checkApplyLimit')) json = success(rejectToday ? { code: 1, msg: '学校不开放当天申请' } : { code: 0 });
    else if (path.endsWith('getNextNodeInfo')) { if (advance) current = Date.parse(advance); json = success([{ value: 'teacher-1', label: '班主任审批' }]); }
    else if (path.endsWith('saveHdcdsq')) { savedBusinesses.add(body.pkid); json = success(1); }
    else if (path.endsWith('dynamic/save/all')) json = success(0);
    else if (path.endsWith('saveProcessInfo')) { submittedDocs.add(body.bpmApplyInfo.docUnid); json = success({ code: 0, msg: '已受理' }); }
    else if (path.endsWith('getHdcdsqxxByPkid')) {
      const pkid = decodeURIComponent(path.split('/').at(-2));
      json = success(savedBusinesses.has(pkid) ? { pkid } : null);
    }
    else throw new Error('Unexpected API: ' + path);
    const reply = { status: 200, headers: rotate ? { 'Set-Cookie': 'sid=rotated-test; Path=/; Expires=Thu, 03 Dec 2037 00:00:00 GMT, BPM_SID=rotated-bpm; Path=/' } : {}, body: JSON.stringify(json) };
    if (transform) transform(path, reply, { body, query: Object.fromEntries(url.searchParams), request, calls });
    cb(null, { status: reply.status, headers: reply.headers }, reply.body);
  };
  const ctx = vm.createContext({ Date: Clock, $argument: rawArgument === undefined ? { cookie: 'sid=test-session; BPM_SID=test-bpm', ...args } : rawArgument, $script: { name },
    $httpClient: { get: send('GET'), post: send('POST') },
    $persistentStore: { read: key => storage.get(key), write: (value, key) => {
      if (failStore?.(key, value)) return false;
      if (value == null) storage.delete(key); else storage.set(key, value); return true;
    } },
    $notification: { post: (...args) => { if (notificationFailure) throw new Error('notification unavailable'); notifications.push(args); } },
    console: { log: text => { if (consoleFailure) throw new Error('console unavailable'); logs.push(text); } },
    setTimeout: fn => { timers.push(fn); return timers.length; },
    $done: result => { doneCount++; resolveDone(result); }, ...httpContext
  });
  vm.runInContext(script, ctx);
  const watchdog = setTimeout(() => resolveDone({ title: 'HARNESS TIMEOUT' }), 2000);
  const result = await completed; clearTimeout(watchdog);
  assert.notEqual(result.title, 'HARNESS TIMEOUT');
  assert.equal(doneCount, 1);
  for (const callback of timers) callback();
  assert.equal(doneCount, 1);
  return { result, calls, storage, logs, notifications };
}

test('single JS has no external dependencies and subscription uses only this JS', () => {
  assert(!/\bimport\s|\bnew URL\(|\bAbortSignal\.|\brequire\(/.test(script));
  const entries = subscription.split('\n').filter(l => /^(?:generic|cron|response) /.test(l));
  assert.equal(entries.length, 5);
  for (const entry of entries) {
    assert.match(entry, /debug=true/);
    assert.match(entry, /https:\/\/raw.githubusercontent.com\/Diane-Birch\/gymbook\/main\/gymbook.js/);
  }
});

test('omitted daysAhead books today in China, with a complete ordered submission chain', async () => {
  const r = await run();
  assert.match(r.result.title, /预约申请已提交/);
  const w = writes(r); assert.equal(w.length, 3);
  assert.match(w[0].path, /saveHdcdsq$/); assert.match(w[1].path, /dynamic\/save\/all$/); assert.match(w[2].path, /saveProcessInfo$/);
  assert.equal(w[0].body.cdjysjdDTO[0].kssj, '2026-12-03 20:14');
  assert.equal(w[0].body.kfsjs, '2026-12-03T04:00:00.000Z');
  assert.equal(w[0].body.pkid, w[2].body.processApplyInfo.stsqzjid);
  assert.equal(w[0].body.lcslid, w[1].body.lcslid);
  assert.equal(w[1].body.lcslid, w[2].body.bpmApplyInfo.docUnid);
  assert.equal(w[2].body.bpmApplyInfo.nextUserList, 'teacher-1$T10002');
  assert.equal(w[0].request.headers.Authorization, 'refreshed-test-token');
  assert.equal(records(r)[0].state, 'submitted');
  for (const c of r.calls) {
    assert(c.request.url.startsWith('https://xg.swfu.edu.cn' + ROOT));
    assert.equal(c.request['auto-redirect'], false); assert.equal(c.request.insecure, false);
  }
});
test('numeric/string zero and empty/null values all use today', async () => {
  for (const daysAhead of [0, '0', '', null]) {
    const r = await run({ args: { daysAhead } });
    assert.equal(writes(r)[0].body.cdjysjdDTO[0].kssj, '2026-12-03 20:14');
  }
});
test('explicit offset one remains tomorrow', async () => {
  const r = await run({ args: { daysAhead: 1 } });
  assert.equal(writes(r)[0].body.cdjysjdDTO[0].kssj, '2026-12-04 20:14');
});
test('fixed today is accepted and fixed future date overrides zero', async () => {
  for (const bookingDate of ['2026-12-03', '2026-12-08']) {
    const r = await run({ args: { daysAhead: 0, bookingDate } });
    assert.equal(writes(r)[0].body.cdjysjdDTO[0].kssj, bookingDate + ' 20:14');
  }
});
test('negative/fractional/over-limit offsets and invalid/past dates fail before networking', async () => {
  for (const args of [{ daysAhead: -1 }, { daysAhead: 0.5 }, { daysAhead: 91 }, { bookingDate: '2026-12-02' }, { bookingDate: '2026-02-30' }]) {
    const r = await run({ args }); assert.equal(r.calls.length, 0);
  }
});
test('China midnight changes the default date independently of host timezone', async () => {
  const before = await run({ now: '2026-12-02T15:59:59Z', args: { action: 'query' }, name: 'GymBook · 查询' });
  const after = await run({ now: '2026-12-02T16:00:00Z', args: { action: 'query' }, name: 'GymBook · 查询' });
  assert.match(before.result.content, /2026-12-02/); assert.match(after.result.content, /2026-12-03/);
});
test('same-day automatic selection skips started appointments', async () => {
  const r = await run({ now: '2026-12-03T12:15:00Z' });
  assert.equal(writes(r)[0].body.cdjysjdDTO[0].kssj, '2026-12-03 20:16');
});
test('specific appointment at its starting minute is skipped without fallback', async () => {
  const r = await run({ now: '2026-12-03T12:14:00Z', args: { preferredStart: '20:14' } });
  assert.equal(writes(r).length, 0); assert.match(r.result.title, /暂无/);
});
test('late-night run with no remaining appointment does not switch to tomorrow', async () => {
  const r = await run({ now: '2026-12-03T15:40:00Z' });
  assert.equal(writes(r).length, 0); assert.match(r.result.content, /2026-12-03/);
  assert(!r.result.content.includes('2026-12-04'));
});
test('appointment expiring during preflight is stopped before any remote write', async () => {
  const r = await run({ now: '2026-12-03T12:13:50Z', advance: '2026-12-03T12:14:01Z' });
  assert.equal(writes(r).length, 0); assert.match(r.result.content, /已开始或已过期/);
});
test('school same-day restriction is respected and stops submission', async () => {
  const r = await run({ rejectToday: true });
  assert.equal(writes(r).length, 0); assert.match(r.result.content, /学校不开放当天申请/);
});
test('query stays non-submitting and includes live notice', async () => {
  const r = await run({ args: { action: 'query' }, name: 'GymBook · 查询' });
  assert.equal(writes(r).length, 0); assert.match(r.result.content, /测试学校场馆使用须知/);
});
test('old storage keys and submitted history continue to block duplicates', async () => {
  const first = await run();
  const second = await run({ storage: first.storage, args: { preferredStart: '20:16' }, name: 'GymBook · 定时预约' });
  assert.equal(writes(second).length, 0); assert.match(second.result.title, /跳过重复/);
  assert.equal(records(second).length, 1);
});
test('failure at each write stage is journaled and never blindly retried', async () => {
  for (const failure of ['saveHdcdsq', 'dynamic/save/all', 'saveProcessInfo']) {
    const first = await run({ failure });
    assert.equal(records(first)[0].state, 'uncertain');
    const retry = await run({ storage: first.storage });
    assert.equal(writes(retry).length, 0); assert.match(retry.result.title, /待核对/);
  }
});
test('expired cookie is rejected before creating a context', async () => {
  const r = await run({ expired: true });
  assert.equal(r.calls.length, 1); assert.match(r.result.title, /更新 Cookie/);
});
test('slot taken during preflight makes zero remote writes', async () => {
  const r = await run({ taken: true });
  assert.equal(writes(r).length, 0); assert.match(r.result.content, /不可用/);
});
test('local persistence failure prevents first remote write', async () => {
  const r = await run({ failStore: (key, value) => key.includes('history.') && value?.includes('"saving"') });
  assert.equal(writes(r).length, 0); assert.match(r.result.content, /存储失败/);
});
test('account change uses an independent history', async () => {
  const first = await run();
  const other = await run({ storage: first.storage, user: 'second-student', args: { cookie: 'sid=second-session' } });
  assert.equal(writes(other).length, 3); assert.equal(records(other).length, 1); assert.equal(records(other, 'second-student').length, 1);
});
test('rotated cookie is reused on the next invocation', async () => {
  const first = await run({ rotate: true });
  const next = await run({ storage: first.storage, args: { action: 'query' }, name: 'GymBook · 查询' });
  assert.match(next.calls[0].request.headers.Cookie, /sid=rotated-test/);
  assert.match(next.calls[0].request.headers.Cookie, /BPM_SID=rotated-bpm/);
});
test('multiple venues require a selection', async () => {
  const r = await run({ multipleVenues: true });
  assert.equal(writes(r).length, 0); assert.match(r.result.content, /venue-2/);
});
test('default action is book regardless of script name; notification switch works', async () => {
  const r = await run({ name: 'gymbook.js', args: { notify: false } });
  assert.equal(writes(r).length, 3); assert.equal(r.notifications.length, 0);
});

test('explicit query cannot be changed by a booking tag', async () => {
  const r = await run({ name: 'GymBook · 立即预约', args: { action: 'query' } });
  assert.equal(writes(r).length, 0); assert.match(r.result.title, /查询完成/);
});

test('explicit booking cannot be changed by a query tag', async () => {
  const r = await run({ name: 'GymBook · 查询', args: { action: 'book' } });
  assert.equal(writes(r).length, 3);
});

test('invalid action fails before network requests', async () => {
  const r = await run({ args: { action: 'boook' } });
  assert.equal(r.calls.length, 0); assert.match(r.logs.join('\n'), /RUN_ERROR/);
});

test('every request has a response, full payload log, duration and matching sequence number', async () => {
  const r = await run({ name: 'remote-file.js' });
  const text = r.logs.join('\n');
  assert.match(text, /GymBook v1\.6\.0.*BOOT/);
  assert.match(text, /RUN_START/); assert.match(text, /RUN_RESULT/);
  for (let i = 1; i <= r.calls.length; i++) {
    assert(text.includes(`#${i} REQUEST `)); assert(text.includes(`#${i} RESPONSE `));
    assert(text.includes(`#${i} REQUEST_BODY`)); assert(text.includes(`#${i} RESPONSE_BODY`));
  }
  assert.match(text, /"elapsedMs":/);
  assert.match(text, /"writeRequestCount": 3/);
  assert.match(text, /提交审批流程/);
});
test('diagnostics never expose Cookie, JWT, rotated sessions or phone numbers', async () => {
  const r = await run({ rotate: true });
  const logs = r.logs.join('\n') + [...r.storage.entries()].filter(([k]) => k.includes('.trace.')).map(([,v]) => v).join('');
  for (const secret of ['test-session', 'test-bpm', 'refreshed-test-token', 'rotated-test', 'rotated-bpm', '13800000000']) assert(!logs.includes(secret), secret);
  // Logging must not mutate the request sent to the school.
  assert.equal(writes(r)[0].body.lxfs, '13800000000');
  assert.equal(writes(r)[0].request.headers.Authorization, 'refreshed-test-token');
  assert.match(logs, /"hasSid": true/);
  assert.match(logs, /"hasBpmSid": true/);
  assert(logs.includes(PROCESS_ID));
});
test('school login session IDs and identity fields are hidden in logs and cache', async () => {
  const r = await run({ transform: (path, reply) => {
    if (path.endsWith('tryLoginUserInfo')) {
      const json = JSON.parse(reply.body);
      Object.assign(json.data, { sessionId: 'private-session-123', authorization: 'private-auth-456',
        idcard: 'private-idcard', studentJobNumber: 'private-student-number', email: 'private@example.com' });
      reply.body = JSON.stringify(json);
    }
  } });
  const logs = r.logs.join('\n') + [...r.storage.entries()].filter(([k]) => k.includes('.trace.')).map(([, v]) => v).join('');
  for (const secret of ['private-session-123', 'private-auth-456', 'private-idcard', 'private-student-number', 'private@example.com']) assert(!logs.includes(secret));
  assert.equal(writes(r).length, 3);
});

test('invalid config produces a startup log and explicit error despite zero requests', async () => {
  const r = await run({ args: { daysAhead: -1 } });
  assert.equal(r.calls.length, 0);
  assert.match(r.logs.join('\n'), /BOOT/); assert.match(r.logs.join('\n'), /RUN_ERROR/);
  assert.match(r.logs.join('\n'), /"requestCount": 0/);
});
test('network error records exact interface and preserves duplicate protection', async () => {
  const r = await run({ failure: 'saveProcessInfo' });
  const text = r.logs.join('\n');
  assert.match(text, /NETWORK_ERROR 提交审批流程/);
  assert.match(text, /network error/); assert.match(text, /结果待核对/);
  assert.equal(records(r)[0].state, 'uncertain');
});
test('HTTP 302 and non-JSON responses are visible in logs without following redirects', async () => {
  for (const status of [302, 200]) {
    const r = await run({ transform: (path, reply) => { reply.status = status; reply.body = '<html>Login required</html>'; } });
    assert.equal(writes(r).length, 0);
    assert.match(r.logs.join('\n'), new RegExp('"status": ' + status));
    assert.match(r.logs.join('\n'), /"json": false/);
    assert.match(r.logs.join('\n'), /Login required/);
  }
});
test('business rejection code/message is logged even when HTTP is 200', async () => {
  const r = await run({ rejectToday: true });
  assert.equal(writes(r).length, 0);
  assert.match(r.logs.join('\n'), /"businessCode": 1/);
  assert.match(r.logs.join('\n'), /学校不开放当天申请/);
});
test('explicit submission receipt is retained when readback is empty and shows the verification warning', async () => {
  const r = await run({ transform: (path, reply) => {
    if (path.endsWith('getHdcdsqxxByPkid')) reply.body = JSON.stringify({ code: 200, data: null });
  } });
  assert.equal(writes(r).length, 3);
  assert.match(r.result.title, /预约申请已提交/); assert.match(r.result.content, /RECORD_NOT_FOUND/);
  assert.match(r.result.content, /不代表提交失败/);
  assert.equal(records(r)[0].state, 'submitted');
});
test('logs entry reads retained logs without Cookie or contacting school and does not replace them', async () => {
  const r = await run({ args: { cookie: '' } });
  const index = r.storage.get(PREFIX + 'traceIndex');
  const view = await run({ storage: r.storage, args: { cookie: '', action: 'logs' }, name: 'anything' });
  assert.equal(view.calls.length, 0);
  assert.match(view.logs.join('\n'), /凭证不能为空/);
  assert.equal(view.storage.get(PREFIX + 'traceIndex'), index);
});
test('recent log cache retains only three runs and leaves booking journals intact', async () => {
  let r = await run();
  for (let i = 0; i < 4; i++) r = await run({ storage: r.storage, args: { action: 'query' } });
  assert.equal(JSON.parse(r.storage.get(PREFIX + 'traceIndex')).length, 3);
  assert.equal([...r.storage.keys()].filter(k => k.includes('.trace.')).length, 3);
  assert.equal(records(r).length, 1);
});
test('summary logging preserves the full request chain but omits detailed bodies', async () => {
  const r = await run({ args: { logDetail: '摘要' } });
  const text = r.logs.join('\n');
  assert(text.includes('#1 REQUEST ')); assert(text.includes('#1 RESPONSE '));
  assert(!text.includes('REQUEST_BODY')); assert(!text.includes('RESPONSE_BODY'));
});
test('console and notification failures do not alter booking result or skip done', async () => {
  const c = await run({ consoleFailure: true });
  assert.equal(writes(c).length, 3); assert.equal(c.notifications.length, 1);
  const n = await run({ notificationFailure: true });
  assert.equal(writes(n).length, 3); assert.match(n.logs.join('\n'), /通知发送失败/);
});

test('real Loon JSON string arguments select query without submitting', async () => {
  const r = await run({ rawArgument: JSON.stringify({ cookie: 'sid=remote-test; BPM_SID=remote-bpm', action: 'query' }) });
  assert(r.calls.length > 0); assert.equal(writes(r).length, 0);
  assert.match(r.result.title, /查询完成/);
  assert(!r.logs.join('\n').includes('remote-test'));
});

test('setup persists local settings without network and later null-argument cron books today', async () => {
  const setup = await run({ rawArgument: JSON.stringify({ action: 'setup', cookie: 'sid=remote-test; BPM_SID=remote-bpm' }) });
  assert.equal(setup.calls.length, 0); assert.match(setup.result.title, /配置已保存/);
  const saved = JSON.parse(setup.storage.get(PREFIX + 'remoteSettings'));
  assert.equal(saved.daysAhead, 0); assert.equal(saved.session, 'night');
  assert(!('action' in saved));
  const cron = await run({ storage: setup.storage, rawArgument: null });
  assert.equal(writes(cron).length, 3);
  assert.equal(writes(cron)[0].body.cdjysjdDTO[0].kssj, '2026-12-03 20:14');
});

test('query overrides are temporary and do not change next cron settings', async () => {
  const setup = await run({ args: { action: 'setup' } });
  const query = await run({ storage: setup.storage, rawArgument: '{"action":"query","daysAhead":1}' });
  assert.match(query.result.content, /2026-12-04/); assert.equal(writes(query).length, 0);
  const cron = await run({ storage: query.storage, rawArgument: '{"action":"book"}' });
  assert.equal(writes(cron)[0].body.cdjysjdDTO[0].kssj, '2026-12-03 20:14');
});

test('empty arguments without saved settings report missing Cookie and never contact school', async () => {
  for (const rawArgument of [null, '', '  ', '{}']) {
    const r = await run({ rawArgument });
    assert.equal(r.calls.length, 0); assert.match(r.result.content, /凭证不能为空/);
    assert.match(r.logs.join('\n'), /BOOT/); assert.match(r.logs.join('\n'), /RUN_RESULT/);
  }
});

test('explicit empty Cookie overrides saved Cookie and prevents requests', async () => {
  const setup = await run({ args: { action: 'setup' } });
  const r = await run({ storage: setup.storage, rawArgument: '{"cookie":""}' });
  assert.equal(r.calls.length, 0);
});

test('malformed JSON, unknown parameters and wrong types fail with logged errors', async () => {
  for (const rawArgument of ['{"cookie":', '[]', 'null', 'true', '{"daysAhed":0}', '{"action":null}']) {
    const r = await run({ rawArgument });
    assert.equal(r.calls.length, 0); assert.match(r.logs.join('\n'), /RUN_ERROR/);
  }
});

test('invalid setup and storage failures never replace working local settings', async () => {
  const setup = await run({ args: { action: 'setup' } });
  const original = setup.storage.get(PREFIX + 'remoteSettings');
  for (const args of [{ action: 'setup', daysAhead: -1 }, { action: 'setup', cookie: 'missing-login-cookie' }]) {
    const r = await run({ storage: setup.storage, args });
    assert.equal(r.calls.length, 0); assert.equal(r.storage.get(PREFIX + 'remoteSettings'), original);
  }
  const failed = await run({ args: { action: 'setup' }, failStore: key => key.endsWith('remoteSettings') });
  assert.equal(failed.calls.length, 0); assert.match(failed.result.content, /存储失败/);
  assert(!failed.storage.has(PREFIX + 'remoteSettings'));
});

test('single sid, single BPM_SID and combined raw Cookie arguments are accepted', async () => {
  for (const rawArgument of ['sid=test-session', 'BPM_SID=test-bpm', 'Cookie: sid=test-session; BPM_SID=test-bpm']) {
    const r = await run({ rawArgument });
    assert.equal(writes(r).length, 3);
  }
});

test('logs can be opened even with broken saved settings and no Cookie', async () => {
  const storage = new Map([[PREFIX + 'remoteSettings', 'broken-json']]);
  const r = await run({ storage, rawArgument: '{"action":"logs"}' });
  assert.equal(r.calls.length, 0); assert.match(r.result.title, /接口日志/);
});

test('subscription actions use saved settings and history never submits again', async () => {
  const setup = await run({ args: { action: 'setup' } });
  const entries = subscription.split('\n').filter(l => /^(?:generic|cron) /.test(l));
  for (const entry of entries) {
    const rawArgument = entry.match(/, `([^`]+)`\)/)[1];
    const r = await run({ storage: setup.storage, rawArgument });
    assert.equal(writes(r).length, JSON.parse(rawArgument).action === 'book' ? 3 : 0);
  }
});

function bookingPage(cookie = 'sid=page-session; BPM_SID=page-bpm', response = {}, request = {}) {
  return {
    $request: { url: 'https://xg.swfu.edu.cn/ydxg/api/yl-ground-facilities/openapi/' + USER + '/getInitDataSource?cdlx=3',
      method: 'GET', headers: { Cookie: cookie }, ...request },
    $response: { status: 200, headers: {}, body: JSON.stringify({ code: 200, data: { jycdxx: [{ DM: 'venue-1', MC: '测试场地' }] } }), ...response }
  };
}
const settings = r => JSON.parse(r.storage.get(PREFIX + 'remoteSettings') || '{}');

test('page capture saves both cookies, passes response through and never starts booking', async () => {
  const httpContext = bookingPage();
  const before = JSON.stringify(httpContext);
  const r = await run({ httpContext, rawArgument: '{"action":"book"}' });
  assert.equal(r.calls.length, 0); assert.equal(JSON.stringify(r.result), '{}');
  assert.equal(JSON.stringify(httpContext), before);
  assert.equal(settings(r).cookie, 'sid=page-session; BPM_SID=page-bpm');
  assert.match(r.notifications[0][1], /Cookie 已自动更新/);
  assert.match(r.logs.join('\n'), /COOKIE_CAPTURE.*SAVED/);
  assert(!r.logs.join('\n').includes('page-session')); assert(!r.logs.join('\n').includes('page-bpm'));
  assert(!r.storage.has(PREFIX + 'traceIndex'));
  const cron = await run({ storage: r.storage, rawArgument: '{"action":"book"}' });
  assert.match(cron.calls[0].request.headers.Cookie, /sid=page-session/);
  assert.equal(writes(cron).length, 3);
  assert.equal(writes(cron)[0].body.cdjysjdDTO[0].kssj, '2026-12-03 20:14');
});

test('capture preserves booking settings, transaction journals and recent logs', async () => {
  const initial = await run({ args: { action: 'setup', daysAhead: 2, preferredStart: '20:16', phone: '13800000000' } });
  initial.storage.set(PREFIX + 'history.' + USER, '[{"state":"uncertain"}]');
  const oldTraceIndex = initial.storage.get(PREFIX + 'traceIndex');
  const r = await run({ storage: initial.storage, httpContext: bookingPage() });
  assert.equal(settings(r).daysAhead, 2); assert.equal(settings(r).preferredStart, '20:16');
  assert.equal(settings(r).phone, '13800000000');
  assert.equal(r.storage.get(PREFIX + 'history.' + USER), '[{"state":"uncertain"}]');
  assert.equal(r.storage.get(PREFIX + 'traceIndex'), oldTraceIndex);
});

test('header names ignore case and repeated cookie headers exclude unrelated cookies', async () => {
  const r = await run({ httpContext: bookingPage('', {}, { headers: { cOoKiE: ['sid=page-session', 'BPM_SID=page-bpm', 'analytics=private-tracking'] } }) });
  assert.equal(settings(r).cookie, 'sid=page-session; BPM_SID=page-bpm');
  assert(!JSON.stringify([...r.storage]).includes('private-tracking'));
});

test('captured response applies rotated cookies and respects deleted cookies', async () => {
  const r = await run({ httpContext: bookingPage('sid=old-page; BPM_SID=old-bpm', {
    headers: { 'sEt-CoOkIe': 'sid=fresh-page; Expires=Thu, 03 Dec 2037 00:00:00 GMT; Path=/, BPM_SID=; Max-Age=0; Path=/' }
  }) });
  assert.equal(settings(r).cookie, 'sid=fresh-page');
  const session = JSON.parse(r.storage.get(PREFIX + 'session'));
  assert.deepEqual(session.cookies, { sid: 'fresh-page' });
  assert(!r.logs.join('\n').includes('fresh-page'));
});

test('HTTP failures, logged-out bodies and unexpected response shapes keep old credentials', async () => {
  const initial = await run({ args: { action: 'setup' } });
  const before = JSON.stringify([...initial.storage]);
  for (const response of [
    { status: 302 }, { status: 401 }, { status: 500 }, { body: '<html>Login required</html>' },
    { body: '{}' }, { body: '{"code":401,"message":"登录失效"}' },
    { body: '{"code":200,"data":{}}' }, { body: '{"code":200,"meta":{"success":false},"data":{"jycdxx":[]}}' }
  ]) {
    const r = await run({ storage: initial.storage, httpContext: bookingPage('sid=expired', response) });
    assert.equal(r.calls.length, 0); assert.equal(JSON.stringify(r.result), '{}');
    assert.equal(JSON.stringify([...r.storage]), before); assert.equal(r.notifications.length, 0);
  }
});

test('capture ignores foreign hosts, unrelated school APIs and request-only contexts', async () => {
  const initial = await run({ args: { action: 'setup' } });
  const before = JSON.stringify([...initial.storage]);
  const page = bookingPage();
  for (const httpContext of [
    bookingPage('', {}, { url: page.$request.url.replace('xg.swfu.edu.cn', 'xg.swfu.edu.cn.evil.example') }),
    bookingPage('', {}, { url: page.$request.url.replace('https:', 'http:') }),
    bookingPage('', {}, { url: 'https://xg.swfu.edu.cn/ydxg/tryLoginUserInfo' }),
    { $request: page.$request }, { $response: page.$response }
  ]) {
    const r = await run({ storage: initial.storage, httpContext });
    assert.equal(r.calls.length, 0); assert.equal(JSON.stringify(r.result), '{}');
    assert.equal(JSON.stringify([...r.storage]), before);
  }
});

test('empty or fully deleted captured cookies cannot erase existing credentials', async () => {
  const initial = await run({ args: { action: 'setup' } });
  const before = settings(initial).cookie;
  for (const httpContext of [bookingPage('analytics=tracking'), bookingPage('', {}, { headers: {} }),
    bookingPage('sid=deleted', { headers: { 'Set-Cookie': 'sid=; Max-Age=0' } })]) {
    const r = await run({ storage: initial.storage, httpContext });
    assert.equal(settings(r).cookie, before); assert.equal(r.notifications.length, 0);
  }
});

test('a new page account never inherits the previous account BPM_SID', async () => {
  const old = await run();
  const r = await run({ storage: old.storage,
    httpContext: bookingPage('sid=second-page', {}, { url: bookingPage().$request.url.replace(USER, 'second-student') }) });
  assert.equal(settings(r).cookie, 'sid=second-page');
  assert.equal(JSON.parse(r.storage.get(PREFIX + 'session')).userId, 'second-student');
  const cron = await run({ storage: r.storage, rawArgument: null, user: 'second-student' });
  assert.equal(cron.calls[0].request.headers.Cookie, 'sid=second-page');
  assert.equal(records(cron).length, 1); assert.equal(records(cron, 'second-student').length, 1);
});

test('unchanged capture is silent and does not rewrite settings', async () => {
  const initial = await run({ httpContext: bookingPage() });
  const before = JSON.stringify([...initial.storage]);
  const r = await run({ storage: initial.storage, httpContext: bookingPage() });
  assert.equal(JSON.stringify([...r.storage]), before);
  assert.equal(r.notifications.length, 0); assert.match(r.logs.join('\n'), /UNCHANGED/);
});

test('capture repairs a stale rotated session even when configured cookie is identical', async () => {
  const initial = await run({ httpContext: bookingPage() });
  const cached = JSON.parse(initial.storage.get(PREFIX + 'session'));
  cached.cookies = { sid: 'expired-cache', BPM_SID: 'expired-bpm' };
  initial.storage.set(PREFIX + 'session', JSON.stringify(cached));
  const r = await run({ storage: initial.storage, httpContext: bookingPage() });
  const cron = await run({ storage: r.storage, rawArgument: '{"action":"query"}' });
  assert.equal(cron.calls[0].request.headers.Cookie, 'sid=page-session; BPM_SID=page-bpm');
});

test('capture store failures pass traffic through and never announce success', async () => {
  for (const suffix of ['session', 'remoteSettings']) {
    const r = await run({ httpContext: bookingPage(), failStore: key => key === PREFIX + suffix });
    assert.equal(r.calls.length, 0); assert.equal(JSON.stringify(r.result), '{}');
    assert(!settings(r).cookie); assert.match(r.notifications[0][1], /保存失败/);
    assert(!r.logs.join('\n').includes('page-session'));
  }
});

test('capture notification or logging failure does not disrupt the school response', async () => {
  for (const options of [{ notificationFailure: true }, { consoleFailure: true }]) {
    const r = await run({ ...options, httpContext: bookingPage() });
    assert.equal(JSON.stringify(r.result), '{}'); assert.equal(settings(r).cookie, 'sid=page-session; BPM_SID=page-bpm');
  }
});

test('an in-flight old task cannot overwrite a newer captured session', async () => {
  const initial = await run({ args: { action: 'setup' } });
  const newSession = { sourceCookies: '{"sid":"page-fresh"}', cookies: { sid: 'page-fresh' }, userId: USER };
  await run({ storage: initial.storage, transform: (path) => {
    if (!path.endsWith('saveHdcdsq')) return;
    initial.storage.set(PREFIX + 'remoteSettings', JSON.stringify({ ...settings(initial), cookie: 'sid=page-fresh', captureRevision: 'new-page-revision' }));
    initial.storage.set(PREFIX + 'session', JSON.stringify(newSession));
  } });
  assert.deepEqual(JSON.parse(initial.storage.get(PREFIX + 'session')), newSession);
});

test('auto-capture subscription rule includes the school host and response body', () => {
  const rule = subscription.split('\n').find(l => l.startsWith('response '));
  assert.match(rule, /requires_body=true/);
  assert.match(rule, /"action":"capture"/);
  assert.match(subscription, /^hostname = xg\.swfu\.edu\.cn$/m);
  const pattern = new RegExp(rule.split('~= /')[1].split('/ then')[0]);
  assert(pattern.test(bookingPage().$request.url));
  assert(!pattern.test(bookingPage().$request.url.replace('xg.swfu.edu.cn', 'evil.example')));
});

test('null HTTP globals in a Cron runtime do not switch booking into capture mode', async () => {
  const r = await run({ httpContext: { $request: null, $response: null } });
  assert.equal(writes(r).length, 3); assert.match(r.logs.join('\n'), /BOOT/);
});

function panelDefaults() {
  const values = {};
  for (const [, key, value] of settingsPlugin.matchAll(/^(\w+) = (?:input|select|switch),([^,\n]+),/gm)) values[key] = JSON.parse(value);
  return values;
}
function panelInvocation(kind, edits = {}) {
  const line = settingsPlugin.split('\n').find(l => l.startsWith(kind + ' '));
  const supplied = { ...panelDefaults(), ...edits };
  const parameters = line.match(/, \{(.+)\}\) with/)[1];
  return Object.fromEntries([...parameters.matchAll(/\$\{(\w+)\}/g)].map(([, name]) => [name, supplied[name]]));
}

test('native settings plugin has declared bindings, remote scripts and dynamic cron/enable', () => {
  const defaults = panelDefaults();
  assert.equal(defaults.enabled, false); assert.equal(defaults.daysAhead, 0);
  assert.equal(defaults.manualAction, '保存并查看设置');
  assert.equal(defaults.cronExpression, '0 8 * * *');
  const scriptBlock = settingsPlugin.split('[Script]')[1].split('[MitM]')[0];
  for (const [, key] of scriptBlock.matchAll(/\$\{(\w+)\}/g)) assert(key === 'url' || key in defaults, key);
  const entries = scriptBlock.split('\n').filter(l => /^(response|cron|generic) /.test(l));
  assert.equal(entries.length, 3);
  for (const entry of entries) {
    assert.match(entry, /debug=true/);
    assert.match(entry, /script\("https:\/\/raw.githubusercontent.com\/Diane-Birch\/gymbook\/main\/gymbook.js\?v=1.6.0"/);
  }
  const cron = entries.find(l => l.startsWith('cron'));
  assert.match(cron, /^cron \$\{cronExpression\}/);
  assert.match(cron, /enable=\$\{enabled\}/);
  assert(!cron.includes('${manualAction}'));
  assert(!('cookie' in defaults));
});

test('native panel saves and previews date and entry time without Cookie or school requests', async () => {
  const r = await run({ rawArgument: panelInvocation('generic', { preferredStart: '20:16', daysAhead: 1 }) });
  assert.equal(r.calls.length, 0); assert.match(r.result.title, /当前预约设置/);
  assert.match(r.result.content, /2026-12-04/); assert.match(r.result.content, /20:16/);
  assert.match(r.result.content, /尚未获取/);
  assert.equal(settings(r).daysAhead, 1); assert.equal(settings(r).preferredStart, '20:16');
  assert(!settings(r).cookie); assert.match(r.result.title, /已保存/);
});

test('native query uses displayed fields and captured Cookie without persisting stale settings', async () => {
  const captured = await run({ httpContext: bookingPage() });
  const before = captured.storage.get(PREFIX + 'remoteSettings');
  const r = await run({ storage: captured.storage, rawArgument: panelInvocation('generic', {
    manualAction: '查询名额', daysAhead: 1, preferredStart: '20:16', notify: false }) });
  assert.equal(writes(r).length, 0); assert.match(r.result.title, /查询完成/);
  assert.match(r.result.content, /2026-12-04/); assert.match(r.result.content, /20:16/);
  assert.match(r.calls[0].request.headers.Cookie, /sid=page-session/);
  assert.equal(r.notifications.length, 0);
  assert.equal(r.storage.get(PREFIX + 'remoteSettings'), before);
});

test('native cron books its own settings regardless of the selected manual operation', async () => {
  const captured = await run({ httpContext: bookingPage() });
  captured.storage.set(PREFIX + 'remoteSettings', JSON.stringify({ ...settings(captured), daysAhead: 3, bookingDate: '2026-12-09', preferredStart: '20:14' }));
  const args = panelInvocation('cron', { manualAction: '查看接口日志', preferredStart: '20:16', daysAhead: 0, bookingDate: null });
  assert(!('manualAction' in args));
  const r = await run({ storage: captured.storage, rawArgument: args });
  assert.equal(writes(r).length, 3);
  assert.equal(writes(r)[0].body.cdjysjdDTO[0].kssj, '2026-12-03 20:16');
});

test('native immediate booking is explicit and retains duplicate protection', async () => {
  const captured = await run({ httpContext: bookingPage() });
  const args = panelInvocation('generic', { manualAction: '立即预约', preferredStart: '20:16' });
  const r = await run({ storage: captured.storage, rawArgument: args });
  assert.equal(writes(r).length, 3);
  const next = await run({ storage: r.storage, rawArgument: panelInvocation('cron', { preferredStart: '20:14' }) });
  assert.equal(writes(next).length, 0); assert.match(next.result.title, /跳过重复/);
});

test('invalid or ambiguous native operations cannot fall through to booking', async () => {
  for (const rawArgument of [
    { ...panelInvocation('generic'), manualAction: 'invalid' },
    { ...panelInvocation('generic'), manualAction: null },
    { ...panelInvocation('generic'), manualAction: 'constructor' },
    { ...panelInvocation('generic'), action: 'book' }
  ]) {
    const r = await run({ rawArgument });
    assert.equal(r.calls.length, 0); assert.match(r.logs.join('\n'), /RUN_ERROR/);
  }
});

test('native logs need no Cookie and never contact school', async () => {
  const r = await run({ rawArgument: panelInvocation('generic', { manualAction: '查看接口日志' }) });
  assert.equal(r.calls.length, 0); assert.match(r.result.title, /接口日志/);
});

test('invalid native entry times and mismatched sessions stop before network', async () => {
  for (const edits of [{ preferredStart: '25:00' }, { preferredStart: '18:30', session: '晚间' }, { daysAhead: -1 }, { bookingDate: '2026-12-02' }]) {
    const r = await run({ rawArgument: panelInvocation('generic', { manualAction: '立即预约', ...edits }) });
    assert.equal(r.calls.length, 0); assert.match(r.logs.join('\n'), /RUN_ERROR/);
  }
});

test('saving two days ahead makes legacy query, booking and standalone runs use Dec 5', async () => {
  for (const rawArgument of [{ action: 'query' }, { action: 'book' }, null]) {
    const captured = await run({ httpContext: bookingPage() });
    const old = await run({ storage: captured.storage, rawArgument: { action: 'query' } });
    assert.match(old.result.content, /2026-12-03/);
    const saved = await run({ storage: old.storage, rawArgument: panelInvocation('generic', { daysAhead: 2 }) });
    assert.equal(saved.calls.length, 0); assert.match(saved.result.content, /2026-12-05/);
    const next = await run({ storage: saved.storage, rawArgument, now: '2026-12-03T11:25:00Z' });
    assert.match(next.result.content, /2026-12-05/);
    assert.match(next.logs.join('\n'), /本机已保存的插件设置/);
    assert.match(next.logs.join('\n'), /北京时间今天 \+ 2 天/);
    if (rawArgument?.action === 'query') assert.equal(writes(next).length, 0);
    else assert.equal(writes(next)[0].body.cdjysjdDTO[0].kssj, '2026-12-05 20:14');
  }
});

test('saved offsets roll every day and clearing a fixed date takes effect for old tasks', async () => {
  const old = await run({ args: { action: 'setup', bookingDate: '2026-12-09', daysAhead: 0 } });
  const saved = await run({ storage: old.storage, rawArgument: panelInvocation('generic', { daysAhead: 2, bookingDate: null }) });
  assert.equal(settings(saved).bookingDate, '');
  const tomorrow = await run({ storage: saved.storage, rawArgument: { action: 'query' }, now: '2026-12-04T01:00:00Z' });
  assert.match(tomorrow.result.content, /2026-12-06/);
});

test('panel save preserves Cookie, capture revision, session and duplicate journals', async () => {
  const captured = await run({ httpContext: bookingPage() });
  const booked = await run({ storage: captured.storage, rawArgument: { action: 'book' } });
  const beforeSettings = settings(booked), beforeHistory = JSON.stringify(records(booked));
  const beforeSession = booked.storage.get(PREFIX + 'session');
  const saved = await run({ storage: booked.storage, rawArgument: panelInvocation('generic', { daysAhead: 2 }) });
  assert.equal(settings(saved).cookie, beforeSettings.cookie);
  assert.equal(settings(saved).captureRevision, beforeSettings.captureRevision);
  assert.equal(settings(saved).capturedAt, beforeSettings.capturedAt);
  assert.equal(saved.storage.get(PREFIX + 'session'), beforeSession);
  assert.equal(JSON.stringify(records(saved)), beforeHistory);
  assert(!saved.logs.join('\n').includes('page-session'));
});

test('the previous native preview choice also saves for existing installations', async () => {
  const saved = await run({ rawArgument: panelInvocation('generic', { manualAction: '查看当前设置', daysAhead: 2 }) });
  assert.equal(settings(saved).daysAhead, 2); assert.match(saved.result.title, /已保存/);
  assert.equal(saved.calls.length, 0);
});

test('plain settings action remains read-only and explicit script dates override saved defaults', async () => {
  const captured = await run({ httpContext: bookingPage() });
  const saved = await run({ storage: captured.storage, rawArgument: panelInvocation('generic', { daysAhead: 2 }) });
  const before = saved.storage.get(PREFIX + 'remoteSettings');
  const preview = await run({ storage: saved.storage, rawArgument: { action: 'settings', daysAhead: 0 } });
  assert.match(preview.result.content, /2026-12-03/); assert(!preview.result.title.includes('已保存'));
  assert.equal(preview.storage.get(PREFIX + 'remoteSettings'), before);
  const override = await run({ storage: saved.storage, rawArgument: { action: 'query', daysAhead: 0 } });
  assert.match(override.result.content, /2026-12-03/); assert.match(override.logs.join('\n'), /当前任务参数/);
});

test('invalid or missing panel values never overwrite shared settings', async () => {
  for (const edits of [{ daysAhead: -1 }, { bookingDate: '2026-12-02' }, { preferredStart: '25:00' }, { missingDays: true }]) {
    const old = await run({ args: { action: 'setup', daysAhead: 1 } });
    const before = old.storage.get(PREFIX + 'remoteSettings');
    const args = panelInvocation('generic', edits);
    if (edits.missingDays) delete args.daysAhead;
    const r = await run({ storage: old.storage, rawArgument: args });
    assert.equal(r.calls.length, 0); assert.equal(r.storage.get(PREFIX + 'remoteSettings'), before);
    assert(!r.result.title.includes('已保存')); assert.match(r.logs.join('\n'), /RUN_ERROR/);
  }
});

test('failed panel persistence never announces a successful save', async () => {
  const old = await run({ args: { action: 'setup', daysAhead: 1 } });
  const before = old.storage.get(PREFIX + 'remoteSettings');
  const r = await run({ storage: old.storage, rawArgument: panelInvocation('generic', { daysAhead: 2 }),
    failStore: key => key === PREFIX + 'remoteSettings' });
  assert.equal(r.calls.length, 0); assert.equal(r.storage.get(PREFIX + 'remoteSettings'), before);
  assert(!r.result.title.includes('已保存')); assert.match(r.result.content, /存储失败/);
});

test('Cookie capture after panel save retains the shared two-day booking offset', async () => {
  const saved = await run({ rawArgument: panelInvocation('generic', { daysAhead: 2 }) });
  const captured = await run({ storage: saved.storage, httpContext: bookingPage() });
  const next = await run({ storage: captured.storage, rawArgument: { action: 'query' } });
  assert.match(next.result.content, /2026-12-05/); assert.equal(settings(next).daysAhead, 2);
});

function datesInvocation(edits = {}) {
  // Preserve regression coverage for the v1.4/direct-JS batch entry.
  return { bookingDates: '', session: '晚间', preferredStart: '', venueId: '', phone: '', notify: true, logDetail: '完整', ...edits };
}
async function runDates(bookingDates, options = {}, edits = {}) {
  const storage = options.storage || (await run({ httpContext: bookingPage() })).storage;
  return run({ name: 'GymBook · 预约所选日期', ...options, storage, rawArgument: datesInvocation({ bookingDates, ...edits }) });
}
const bookedDates = r => writes(r).filter(c => c.path.endsWith('saveHdcdsq')).map(c => c.body.cdjysjdDTO[0].kssj.slice(0, 10));

test('clear auth, access, redirect, HTTP and malformed response diagnostics preserve the failing endpoint', async () => {
  const cases = [
    [401, '{"code":401,"message":"登录已过期"}', 'SCHOOL_AUTH'],
    [403, '{"code":403,"message":"访问受限"}', 'SCHOOL_ACCESS'],
    [302, '<html>login</html>', 'SCHOOL_REDIRECT'],
    [503, '<html>upstream unavailable</html>', 'UPSTREAM_HTTP'],
    [200, '<html>unexpected error</html>', 'UPSTREAM_FORMAT'],
    [200, '<html><form>请登录</form></html>', 'SCHOOL_REDIRECT'],
    [200, 'null', 'UPSTREAM_FORMAT'],
    [200, '{"meta":{"success":false,"message":"请先登录"}}', 'SCHOOL_AUTH']
  ];
  for (const [status, body, code] of cases) {
    const r = await runCalendar({ dates: ['2026-12-06'] }, { transform(path, reply) {
      if (path.endsWith('tryLoginUserInfo')) { reply.status = status; reply.body = body; }
    } });
    const data = JSON.parse(r.result.response.body);
    assert.equal(data.diagnostic.code, code); assert.equal(data.diagnostic.request.status, status);
    assert.match(data.diagnostic.request.path, /tryLoginUserInfo$/);
    assert.match(data.content, /处理建议/); assert.equal(writes(r).length, 0);
  }
});

test('network failures show no HTTP response instead of blaming Cookie', async () => {
  const r = await runCalendar({ dates: ['2026-12-06'] }, { failure: 'tryLoginUserInfo' });
  const data = JSON.parse(r.result.response.body);
  assert.equal(data.diagnostic.code, 'UPSTREAM_NETWORK'); assert.match(data.content, /HTTP：未收到响应/);
  assert.equal(writes(r).length, 0);
});

test('successful workflow receipt with a new-form readback books all eight dates and never resubmits on retry', async () => {
  const dates = Array.from({ length: 8 }, (_, i) => '2026-12-' + String(6 + i).padStart(2, '0'));
  const first = await runCalendar({ dates }, { transform(path, reply) {
    if (path.endsWith('saveProcessInfo')) reply.body = JSON.stringify({ code: 200, data: { code: 0, msg: '文档成功给环节(班主任审批)进行处理!' } });
    if (path.endsWith('form/json')) {
      const json = JSON.parse(reply.body); json.data.isNewDocFlag = 'true'; json.data.currentNodeId = 'T10001'; json.data.currentNodeName = '申请'; reply.body = JSON.stringify(json);
    }
  } });
  const result = JSON.parse(first.result.response.body);
  assert.deepEqual(bookedDates(first), dates);
  assert(result.batch.results.every(x => x.status === 'submitted' && x.diagnostic.code === 'WORKFLOW_NOT_ADVANCED'));
  assert.match(result.content, /本次已确认提交 8 天/); assert.match(result.content, /不代表提交失败/);
  assert.match(result.content, /学校提交原文：文档成功给环节/); assert.match(result.content, /"isNewDocFlag":"true"/);
  const retry = await runCalendar({ dates }, { storage: first.storage });
  assert.equal(writes(retry).length, 0); assert(JSON.parse(retry.result.response.body).batch.results.every(x => x.status === 'skipped'));
});

test('empty business readback is not presented as Cookie expiry and preserves its own HTTP metadata', async () => {
  for (const value of [null, {}, []]) {
    const r = await runCalendar({ dates: ['2026-12-06'] }, { transform(path, reply) {
      if (path.endsWith('getHdcdsqxxByPkid')) reply.body = JSON.stringify({ code: 200, data: value });
    } });
    const data = JSON.parse(r.result.response.body), result = data.batch.results[0];
    assert.equal(result.status, 'submitted'); assert.equal(result.diagnostic.code, 'RECORD_NOT_FOUND');
    assert.match(result.diagnostic.request.path, /getHdcdsqxxByPkid$/); assert.equal(result.diagnostic.request.status, 200);
    assert.equal(result.receipt.businessCode, 0); assert.match(data.content, /待核对 0 天/);
  }
});

test('workflow business rejection preserves school message and stops after the first date', async () => {
  const r = await runCalendar({ dates: ['2026-12-06', '2026-12-08'] }, { transform(path, reply) {
    if (path.endsWith('saveProcessInfo')) reply.body = JSON.stringify({ code: 200, data: { code: 7, msg: '申请流程不可提交' } });
  } });
  const data = JSON.parse(r.result.response.body);
  assert.equal(data.diagnostic.code, 'WORKFLOW_REJECTED'); assert.equal(data.diagnostic.request.status, 200);
  assert.equal(data.diagnostic.request.businessCode, 7); assert.match(data.content, /申请流程不可提交/);
  assert.match(data.content, /2026-12-08：未执行/); assert.equal(data.batch.results[0].status, 'uncertain');
});

test('login expiry during post-submit verification retains successful receipt and stops later dates with precise cause', async () => {
  const r = await runCalendar({ dates: ['2026-12-06', '2026-12-08'] }, { transform(path, reply) {
    if (path.endsWith('getHdcdsqxxByPkid')) { reply.status = 401; reply.body = JSON.stringify({ code: 401, message: '登录失效' }); }
  } });
  const data = JSON.parse(r.result.response.body);
  assert.equal(data.diagnostic.code, 'SCHOOL_AUTH'); assert.equal(data.batch.results[0].status, 'submitted');
  assert.match(data.content, /提交后核对/); assert.match(data.content, /2026-12-08：未执行/); assert.equal(writes(r).length, 3);
});

test('read-only calendar check recovers a verified uncertain journal without any booking writes', async () => {
  const first = await runCalendar({ dates: ['2026-12-06'] }, { failure: 'saveProcessInfo' });
  const record = records(first)[0];
  const r = await run({ storage: first.storage, serverRecords: [record], rawArgument: { action: 'calendar' },
    httpContext: calendarContext('/api/check', { method: 'POST', body: '{}' }), transform(path, reply) {
      if (path.endsWith('form/json')) { const json = JSON.parse(reply.body); json.data.isNewDocFlag = false; reply.body = JSON.stringify(json); }
    } });
  const data = JSON.parse(r.result.response.body);
  assert.equal(writes(r).length, 0); assert.equal(data.diagnostic, null); assert.match(data.content, /没有重新提交预约/);
  assert.match(data.title, /已核对/); assert.equal(records(r)[0].state, 'submitted');
});

test('read-only check handles old v1.5 receipts, missing records and cross-site calls without new submissions', async () => {
  const first = await runCalendar({ dates: ['2026-12-06'] });
  const history = records(first); delete history[0].receipt; history[0].verification = { message: '已查到场地记录；当前流程状态请以原平台为准。' };
  first.storage.set(PREFIX + 'history.' + USER, JSON.stringify(history));
  const r = await run({ storage: first.storage, rawArgument: {}, httpContext: calendarContext('/api/check', { method: 'POST', body: '{}' }) });
  const data = JSON.parse(r.result.response.body);
  assert.equal(writes(r).length, 0); assert.match(data.title, /已提交/); assert.match(data.content, /RECORD_NOT_FOUND/);
  const retry = await runCalendar({ dates: ['2026-12-06', '2026-12-08'] }, { storage: first.storage });
  assert.deepEqual(bookedDates(retry), ['2026-12-08']);
  for (const request of [{ method: 'GET' }, { method: 'POST', body: '{}', headers: { Origin: 'https://evil.example' } },
    { method: 'POST', body: '{"action":"book"}' }]) {
    const rejected = await run({ storage: first.storage, httpContext: calendarContext('/api/check', request) });
    assert.equal(rejected.calls.length, 0); assert(rejected.result.response.status >= 400);
  }
});

test('diagnostic responses redact credentials and phone numbers in school rejection messages', async () => {
  const r = await runCalendar({ dates: ['2026-12-06'] }, { transform(path, reply) {
    if (path.endsWith('saveProcessInfo')) reply.body = JSON.stringify({ code: 200, data: { code: 9, msg: '拒绝 sid=private-cookie; tokenId=private-token; 手机13800000000' } });
  } });
  for (const secret of ['private-cookie', 'private-token', '13800000000', 'refreshed-test-token']) assert(!r.result.response.body.includes(secret), secret);
});

function calendarContext(path = '/', { method = 'GET', headers = {}, body } = {}) {
  return { $request: { url: 'http://gymbook.test' + path, method, body,
    headers: { Origin: 'http://gymbook.test', 'Content-Type': 'application/json', 'X-GymBook-UI': 'calendar', ...headers } } };
}
async function runCalendar(payload, options = {}, request = {}) {
  const storage = options.storage || (await run({ httpContext: bookingPage() })).storage;
  return run({ ...options, storage, rawArgument: { action: 'calendar' },
    httpContext: calendarContext('/api/book', { method: 'POST', body: JSON.stringify(payload), ...request }) });
}

test('calendar HTML, public configuration and launcher never call school or reveal cookies', async () => {
  const storage = (await run({ httpContext: bookingPage() })).storage;
  for (const path of ['/', '/api/config']) {
    const r = await run({ storage, httpContext: calendarContext(path) });
    assert.equal(r.calls.length, 0); assert.equal(r.result.response.status, 200);
    assert.equal(r.result.response.headers['Cache-Control'], 'no-store');
    assert(!JSON.stringify(r.result).includes('capture-sid'));
    if (path === '/') assert.match(r.result.response.body, /<dialog id="calendar"/);
    else { const data = JSON.parse(r.result.response.body); assert.equal(data.today, '2026-12-03'); assert.equal(data.hasCookie, true); assert(!('cookie' in data)); }
  }
  const launcher = await run({ rawArgument: { action: 'calendar' } });
  assert.equal(launcher.calls.length, 0); assert.equal(launcher.notifications[0][3].openUrl, 'http://gymbook.test/');
  const missingArgs = await run({ name: 'GymBook · 打开预约日历', rawArgument: {} });
  assert.equal(missingArgs.calls.length, 0); assert.match(missingArgs.result.title, /预约日历/);
});

test('calendar books only clicked dates, shares duplicate protection and preserves daily settings', async () => {
  const storage = (await run({ args: { action: 'setup', daysAhead: 2, session: '上午' } })).storage;
  const before = storage.get(PREFIX + 'remoteSettings');
  const payload = { dates: ['2026-12-08', '2026-12-06'], session: 'night', preferredStart: '20:16' };
  const r = await runCalendar(payload, { storage });
  assert.deepEqual(bookedDates(r), ['2026-12-06', '2026-12-08']);
  const data = JSON.parse(r.result.response.body);
  assert.equal(data.batch.results.length, 2); assert(data.batch.results.every(x => x.status === 'submitted'));
  assert.deepEqual(data.batch.details, { venueName: '测试健身房', sessionName: '晚间', sessionStart: '20:00', sessionEnd: '21:50', preferredStart: '20:16' });
  assert.equal(storage.get(PREFIX + 'remoteSettings'), before);
  assert.match(r.logs.join('\n'), /BATCH_DATE_RESULT/);
  assert(!r.result.response.body.includes('test-session')); assert(!r.result.response.body.includes('refreshed-test-token'));
  const retry = await runCalendar(payload, { storage });
  assert.equal(writes(retry).length, 0); assert(JSON.parse(retry.result.response.body).batch.results.every(x => x.status === 'skipped'));
});

test('calendar rejects GET bookings, cross-origin forms, preflight and credential injection before any school request', async () => {
  const payload = { dates: ['2026-12-06'] };
  const invalid = [
    { method: 'GET', body: undefined }, { method: 'OPTIONS' },
    { headers: { Origin: 'https://evil.example' } }, { headers: { Origin: 'null' } },
    { headers: { Origin: '' } }, { headers: { 'X-GymBook-UI': '' } },
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
    { body: '{broken' }, { body: JSON.stringify({ ...payload, cookie: 'sid=injected' }) },
    { body: JSON.stringify({ ...payload, action: 'book' }) }, { body: 'x'.repeat(8193) }
  ];
  for (const request of invalid) {
    const r = await runCalendar(payload, {}, request);
    assert(r.result.response.status >= 400); assert.equal(r.calls.length, 0);
    assert(!('Access-Control-Allow-Origin' in r.result.response.headers));
  }
});

test('calendar validates all selected dates atomically, including past, missing, impossible and excessive dates', async () => {
  for (const dates of [[], null, '2026-12-06', ['2026-12-06', '2026-12-02'], ['2026-12-06', '2027-02-30'],
    ['2026-12-06', '2027-04-01'], Array(31).fill('2026-12-06')]) {
    const r = await runCalendar({ dates });
    assert.equal(r.result.response.status, 400); assert.equal(r.calls.length, 0);
  }
  const missingCookie = await runCalendar({ dates: ['2026-12-06'] }, { storage: new Map() });
  assert.equal(missingCookie.calls.length, 0); assert.match(missingCookie.result.response.body, /凭证不能为空/);
});

test('calendar responds with per-day availability and stops after uncertain writes', async () => {
  const payload = { dates: ['2026-12-06', '2026-12-08'] };
  const mixed = await runCalendar(payload, { transform(path, reply, { body }) {
    if (path.endsWith('getCdkfsjdBySysj') && JSON.stringify(body).includes('2026-12-06'))
      reply.body = JSON.stringify({ code: 200, data: [{ value: 'slot-1', label: '20:14-20:15', disabled: true }] });
  } });
  assert.deepEqual(JSON.parse(mixed.result.response.body).batch.results.map(x => x.status), ['unavailable', 'submitted']);
  const failed = await runCalendar(payload, { failure: 'saveProcessInfo' });
  const data = JSON.parse(failed.result.response.body);
  assert.equal(data.batch.results.length, 1); assert.match(data.content, /2026-12-08：未执行/);
  assert.equal(bookedDates(failed).length, 1);
});

test('date plugin opens a calendar, intercepts its exact local host, and has no cron or date text field', () => {
  const lines = datesPlugin.split('\n');
  assert.equal(lines.filter(l => l.startsWith('generic ')).length, 1);
  assert.equal(lines.filter(l => l.startsWith('cron ')).length, 0);
  assert(!datesPlugin.includes('manualAction'));
  assert(!datesPlugin.includes('[Argument]'));
  assert(lines.some(l => l.startsWith('request ') && l.includes('requires_body=true') && l.includes('timeout=420')));
  assert.match(datesPlugin, /gymbook\.test = 203\.0\.113\.1/);
  assert.match(datesPlugin, /generic .*"action":"calendar"/);
  assert(lines.some(l => l.startsWith('response ') && l.includes('requires_body=true')));
});

const batchId = suffix => Date.parse('2026-12-02T23:40:00Z') + '-' + String(suffix).padStart(32, '0');
const batchRecord = (storage, id) => JSON.parse(storage.get(PREFIX + 'calendarBatch.' + id));
async function readBatchResult(storage, id, options = {}, request = {}) {
  return run({ ...options, storage, rawArgument: {}, httpContext: calendarContext('/api/result', {
    method: 'POST', body: JSON.stringify({ batchId: id }), ...request }) });
}
test('durable batch can be recovered with no school calls after response loss and trace rotation', async () => {
  const payload = { batchId: batchId(1), dates: ['2026-12-06', '2026-12-07'] };
  const first = await runCalendar(payload);
  assert.equal(batchRecord(first.storage, payload.batchId).state, 'finished');
  for (let i = 0; i < 4; i++) await run({ storage: first.storage, args: { action: 'settings' } });
  const recovered = await readBatchResult(first.storage, payload.batchId);
  assert.equal(recovered.calls.length, 0); assert.equal(recovered.notifications.length, 0);
  assert.deepEqual(JSON.parse(recovered.result.response.body), { ...JSON.parse(first.result.response.body), savedResult: true });
  for (const secret of ['capture-sid', 'capture-bpm', 'refreshed-test-token', '13800000000', 'binding', 'userId'])
    assert(!recovered.result.response.body.includes(secret), secret);
  assert.equal(recovered.result.response.headers['Cache-Control'], 'no-store');
});
test('running progress, same-ID replay and concurrent new batch do not perform more school requests', async () => {
  const storage = (await run({ httpContext: bookingPage() })).storage;
  const payload = { batchId: batchId(2), dates: ['2026-12-06', '2026-12-07'] };
  const probes = []; let observed = false;
  await runCalendar(payload, { storage, transform(path) {
    const snap = batchRecord(storage, payload.batchId);
    if (!observed && snap.batch?.results.length === 1 && snap.batch.currentDate === '2026-12-07') {
      observed = true;
      probes.push(readBatchResult(storage, payload.batchId));
      probes.push(runCalendar(payload, { storage }));
      probes.push(runCalendar({ ...payload, batchId: batchId(3) }, { storage }));
    }
  } });
  assert(observed);
  const [progress, replay, concurrent] = await Promise.all(probes);
  for (const r of [progress, replay, concurrent]) assert.equal(r.calls.length, 0);
  for (const r of [progress, replay]) {
    const data = JSON.parse(r.result.response.body);
    assert.equal(data.state, 'running'); assert.equal(data.batch.results.length, 1);
    assert.equal(data.batch.results[0].status, 'submitted'); assert.equal(data.batch.currentDate, '2026-12-07');
  }
  assert.equal(concurrent.result.response.status, 409);
});
test('completed batch replay stays read-only even when selected dates are now in the past; changed input is rejected', async () => {
  const payload = { batchId: batchId(4), dates: ['2026-12-06'] };
  const first = await runCalendar(payload);
  const replay = await runCalendar(payload, { storage: first.storage, now: '2026-12-08T00:00:00Z' });
  assert.equal(replay.calls.length, 0); assert.equal(JSON.parse(replay.result.response.body).state, 'finished');
  const mismatch = await runCalendar({ ...payload, dates: ['2026-12-07'] }, { storage: first.storage });
  assert.equal(mismatch.calls.length, 0); assert.equal(mismatch.result.response.status, 409);
});
test('unknown, interrupted and expired IDs never replay writes or turn missing results into failures', async () => {
  const storage = (await run({ httpContext: bookingPage() })).storage;
  const missing = await readBatchResult(storage, batchId(5));
  assert.equal(missing.calls.length, 0); assert.equal(JSON.parse(missing.result.response.body).state, 'missing');
  const first = await runCalendar({ batchId: batchId(5), dates: ['2026-12-06', '2026-12-07'] }, { storage });
  const saved = batchRecord(storage, batchId(5));
  saved.state = 'running'; saved.batch.results.pop(); saved.batch.currentDate = '2026-12-07'; saved.content = '2026-12-06：预约申请已提交';
  storage.set(PREFIX + 'calendarBatch.' + batchId(5), JSON.stringify(saved));
  const interrupted = await readBatchResult(storage, batchId(5), { now: '2026-12-02T23:48:00Z' });
  assert.equal(interrupted.calls.length, 0);
  const data = JSON.parse(interrupted.result.response.body);
  assert.equal(data.state, 'interrupted'); assert.match(data.content, /可能已提交/);
  assert.equal(data.batch.results.length, 1);
  const expired = await runCalendar({ batchId: batchId(6), dates: ['2026-12-06'] }, { storage: first.storage, now: '2026-12-02T23:52:00Z' });
  assert.equal(expired.calls.length, 0); assert.equal(expired.result.response.status, 409);
});
test('batch results enforce same-origin JSON and account isolation, but allow refreshed Cookie for the same account', async () => {
  const first = await runCalendar({ batchId: batchId(7), dates: ['2026-12-06'] });
  for (const request of [{ method: 'GET' }, { method: 'OPTIONS' }, { headers: { Origin: 'https://evil.example' } },
    { headers: { 'X-GymBook-UI': '' } }, { body: JSON.stringify({ batchId: '../session' }) }]) {
    const r = await readBatchResult(first.storage, batchId(7), {}, request);
    assert(r.result.response.status >= 400); assert.equal(r.calls.length, 0);
    assert(!('Access-Control-Allow-Origin' in r.result.response.headers));
  }
  const settings = JSON.parse(first.storage.get(PREFIX + 'remoteSettings'));
  settings.cookie = 'sid=renewed'; first.storage.set(PREFIX + 'remoteSettings', JSON.stringify(settings));
  let r = await readBatchResult(first.storage, batchId(7));
  assert.equal(r.result.response.status, 409); assert(!r.result.response.body.includes('预约申请已提交'));
  first.storage.set(PREFIX + 'session', JSON.stringify({ sourceCookies: JSON.stringify({ sid: 'renewed' }), userId: USER }));
  r = await readBatchResult(first.storage, batchId(7)); assert.equal(r.result.response.status, 200);
  first.storage.set(PREFIX + 'session', JSON.stringify({ sourceCookies: JSON.stringify({ sid: 'renewed' }), userId: 'other-student' }));
  r = await readBatchResult(first.storage, batchId(7)); assert.equal(r.result.response.status, 409); assert.equal(r.calls.length, 0);
});
test('progress storage failures stop later dates, and final storage failure never hides successful submissions', async () => {
  const initial = await runCalendar({ batchId: batchId(8), dates: ['2026-12-06'] }, {
    failStore: key => key.startsWith(PREFIX + 'calendarBatch.') });
  assert.equal(initial.calls.length, 0); assert.equal(initial.result.response.status, 500);
  const progress = await runCalendar({ batchId: batchId(9), dates: ['2026-12-06', '2026-12-07'] }, {
    failStore: (key, value) => key.startsWith(PREFIX + 'calendarBatch.') && JSON.parse(value).state === 'running' && JSON.parse(value).batch?.results.length === 1 });
  assert.deepEqual(bookedDates(progress), ['2026-12-06']);
  const data = JSON.parse(progress.result.response.body);
  assert.equal(data.diagnostic.code, 'STORAGE'); assert.equal(data.batch.results[0].status, 'submitted');
  const final = await runCalendar({ batchId: batchId(10), dates: ['2026-12-06'] }, {
    failStore: (key, value) => key.startsWith(PREFIX + 'calendarBatch.') && JSON.parse(value).state === 'finished' });
  assert.equal(JSON.parse(final.result.response.body).batch.results[0].status, 'submitted');
  assert.match(final.result.response.body, /结果保存失败/);
});
test('batch retention is bounded and cleanup never removes booking journals', async () => {
  const storage = (await run({ httpContext: bookingPage() })).storage;
  for (let i = 11; i < 21; i++) await runCalendar({ batchId: batchId(i), dates: ['2026-12-06'] }, { storage });
  assert.equal([...storage.keys()].filter(k => k.startsWith(PREFIX + 'calendarBatch.')).length, 8);
  assert.equal(JSON.parse(storage.get(PREFIX + 'calendarBatches')).length, 8);
  assert.equal(records({ storage }).length, 1);
  const old = await readBatchResult(storage, batchId(11));
  assert.equal(JSON.parse(old.result.response.body).state, 'missing');
  const replay = await runCalendar({ batchId: batchId(11), dates: ['2026-12-06'] }, { storage });
  assert.equal(replay.calls.length, 0); assert.equal(replay.result.response.status, 409);
});

test('date plugin books one explicit future date and emits one final notification', async () => {
  const r = await runDates('2026-12-06', {}, { preferredStart: '20:16' });
  assert.deepEqual(bookedDates(r), ['2026-12-06']);
  assert.equal(writes(r).length, 3); assert.equal(r.notifications.length, 1);
  assert.match(r.result.content, /2026-12-06：预约申请已提交 20:16-20:17/);
  assert.match(r.logs.join('\n'), /BATCH_DATE_RESULT/);
});

test('multiple explicit dates are deduplicated, sorted and submitted with separate document IDs', async () => {
  const r = await runDates('2026-12-08，2026-12-06;2026-12-04\n2026-12-06、2026-12-08');
  assert.deepEqual(bookedDates(r), ['2026-12-04', '2026-12-06', '2026-12-08']);
  assert.equal(writes(r).length, 9); assert.equal(records(r).length, 3);
  assert.equal(new Set(records(r).map(r => r.id)).size, 3);
  assert.equal(new Set(records(r).map(r => r.pkid)).size, 3);
  assert(records(r).every(r => r.state === 'submitted'));
  assert.equal(r.notifications.length, 1); assert.match(r.result.content, /本次已确认提交 3 天/);
});

test('all dates validate before networking and empty input never falls back to today', async () => {
  const tooMany = Array.from({ length: 31 }, (_, n) => new Date(Date.UTC(2026, 11, 3 + n)).toISOString().slice(0, 10)).join(',');
  for (const value of ['', ' , ; ', null, undefined, 2, false, ['2026-12-06'], '2026-12-02',
    '2026-12-06,2026-02-30', '2026-12-06,2027-04-01', '12-06', '2026-12-06~2026-12-08', tooMany]) {
    const r = await runDates(value);
    assert.equal(r.calls.length, 0, String(value)); assert.equal(writes(r).length, 0);
    assert.match(r.logs.join('\n'), /RUN_ERROR/);
  }
});

test('date entry without arguments and ambiguous date modes fail before any school calls', async () => {
  for (const rawArgument of [null, {}, { action: 'bookDates' }, { action: 'bookDates', bookingDates: '2026-12-06', daysAhead: 1 },
    { bookingDates: '2026-12-06', bookingDate: '2026-12-03' }, { bookingDates: '2026-12-06', action: 'query' },
    { bookingDates: '2026-12-06', manualAction: '立即预约' }]) {
    const r = await run({ rawArgument, name: 'GymBook · 预约所选日期' });
    assert.equal(r.calls.length, 0); assert.match(r.logs.join('\n'), /RUN_ERROR/);
  }
});

test('date plugin shares credentials but never inherits or changes daily plugin options', async () => {
  const initial = await run({ args: { action: 'setup', daysAhead: 7, bookingDate: '2026-12-09', preferredStart: '20:14', notify: false } });
  const before = initial.storage.get(PREFIX + 'remoteSettings');
  const r = await runDates('2026-12-06', { storage: initial.storage }, { preferredStart: '20:16' });
  assert.deepEqual(bookedDates(r), ['2026-12-06']);
  assert.equal(writes(r)[0].body.cdjysjdDTO[0].kssj, '2026-12-06 20:16');
  assert.equal(r.storage.get(PREFIX + 'remoteSettings'), before);
  assert.equal(r.notifications.length, 1);
});

test('retrying a batch skips previous submissions and books only a newly added date', async () => {
  const first = await runDates('2026-12-04,2026-12-06');
  const next = await runDates('2026-12-04,2026-12-06,2026-12-08', { storage: first.storage });
  assert.deepEqual(bookedDates(next), ['2026-12-08']);
  assert.match(next.result.content, /跳过已提交 2 天/); assert.equal(records(next).length, 3);
});

test('daily and date plugins share duplicate protection in both directions', async () => {
  const captured = await run({ httpContext: bookingPage() });
  const old = await run({ storage: captured.storage, rawArgument: { action: 'book', daysAhead: 3 } });
  const batch = await runDates('2026-12-06,2026-12-08', { storage: old.storage });
  assert.deepEqual(bookedDates(batch), ['2026-12-08']);
  const daily = await run({ storage: batch.storage, args: { bookingDate: '2026-12-08' } });
  assert.equal(writes(daily).length, 0); assert.match(daily.result.title, /跳过重复/);
});

test('no availability on one date does not prevent booking another selected date', async () => {
  const r = await runDates('2026-12-04,2026-12-06,2026-12-08', { transform: (path, reply, { body }) => {
    if (path.endsWith('getCdkfsjdBySysj') && body.sysj.startsWith('2026-12-06')) reply.body = JSON.stringify({ code: 200, data: [] });
  } });
  assert.deepEqual(bookedDates(r), ['2026-12-04', '2026-12-08']);
  assert.match(r.result.content, /2026-12-06：暂无可预约名额/);
});

test('school date restriction before writes is reported and the next selected date is tried', async () => {
  const r = await runDates('2026-12-06,2026-12-08', { transform: (path, reply, { body, calls }) => {
    if (!path.endsWith('checkApplyLimit')) return;
    const slot = calls.findLast(c => c.path.endsWith('getCdkfsjdBySysj') && c.body.pkid === body.processApplyInfo.stsqzjid);
    if (slot.body.sysj.startsWith('2026-12-06')) reply.body = JSON.stringify({ code: 200, data: { code: 1, msg: '该日期未开放预约' } });
  } });
  assert.deepEqual(bookedDates(r), ['2026-12-08']); assert.match(r.result.content, /该日期未开放预约/);
});

test('failed submission at any write stage stops remaining dates and retains earlier success', async () => {
  for (const stage of ['saveHdcdsq', 'dynamic/save/all', 'saveProcessInfo']) {
    const r = await runDates('2026-12-04,2026-12-06,2026-12-08', { transform: (path, reply, { calls }) => {
      if (path.endsWith(stage) && calls.filter(c => c.path.endsWith('saveHdcdsq')).length === 2) {
        reply.status = 500; reply.body = JSON.stringify({ code: 500, message: '测试提交失败' });
      }
    } });
    assert.deepEqual(bookedDates(r), ['2026-12-04', '2026-12-06']);
    assert.equal(records(r)[0].state, 'submitted'); assert.equal(records(r)[1].state, 'uncertain');
    assert.match(r.result.content, /2026-12-08：未执行/); assert.match(r.result.content, /本次已确认提交 1 天/);
    const retry = await runDates('2026-12-04,2026-12-06,2026-12-08', { storage: r.storage });
    assert.equal(writes(retry).length, 0); assert.match(retry.result.content, /上次结果待核对/);
  }
});

test('login expiration mid-batch stops remaining dates and preserves partial results', async () => {
  const r = await runDates('2026-12-04,2026-12-06,2026-12-08', { transform: (path, reply, { calls }) => {
    if (path.endsWith('tryLoginUserInfo') && calls.some(c => c.path.endsWith('saveProcessInfo'))) {
      reply.status = 401; reply.body = JSON.stringify({ code: 401 });
    }
  } });
  assert.deepEqual(bookedDates(r), ['2026-12-04']); assert.match(r.result.content, /登录状态已失效/);
  assert.match(r.result.content, /2026-12-08：未执行/); assert.match(r.result.content, /2026-12-04：预约申请已提交/);
});

test('explicit successful submission continues despite empty readback, while initial auth failure stops', async () => {
  const unverified = await runDates('2026-12-06,2026-12-08', { transform: (path, reply) => {
    if (path.endsWith('getHdcdsqxxByPkid')) reply.body = JSON.stringify({ code: 200, data: null });
  } });
  assert.deepEqual(bookedDates(unverified), ['2026-12-06', '2026-12-08']);
  assert.match(unverified.result.content, /回查提示/); assert.match(unverified.result.content, /本次已确认提交 2 天/);
  assert.match(unverified.result.content, /RECORD_NOT_FOUND/);
  const expired = await runDates('2026-12-06,2026-12-08', { expired: true });
  assert.equal(writes(expired).length, 0); assert.match(expired.result.content, /2026-12-06：未执行/);
});

test('batch time budget preserves completed dates and marks the remainder unattempted', async () => {
  const r = await runDates('2026-12-06,2026-12-08', { advance: '2026-12-02T23:46:00Z' });
  assert.deepEqual(bookedDates(r), ['2026-12-06']);
  assert.match(r.result.content, /即将超时/); assert.match(r.result.content, /2026-12-08：未执行/);
});

test('batch rejects stale same-day entry times and does not switch to another start', async () => {
  const r = await runDates('2026-12-03,2026-12-06', { now: '2026-12-03T12:15:00Z' }, { preferredStart: '20:14' });
  assert.deepEqual(bookedDates(r), ['2026-12-06']);
  assert.match(r.result.content, /2026-12-03：暂无可预约名额/);
  assert.equal(writes(r)[0].body.cdjysjdDTO[0].kssj, '2026-12-06 20:14');
});
