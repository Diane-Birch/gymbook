const PREFIX = 'gymbook.loon.v1.';
const secrets = new Set();
let done = false;
let runtimeConfig = { notify: true };
let heldLock = null;
// Application document IDs, never used as security credentials.
function randomUUID() {
  let seed = Date.now();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (seed + Math.random() * 16) % 16 | 0;
    seed = Math.floor(seed / 16);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });
}
function schoolUrl(path, query, login) {
  must(path.startsWith(ROOT) && !/[\\?#]/.test(path) && !path.includes('..'), '无效的学校接口路径。');
  const values = { ...query, [login ? '_t' : 'csrfTimestamp']: Date.now() };
  return SCHOOL + path + '?' + Object.entries(values).filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(String(v))).join('&');
}
function rememberSecret(value) { if (typeof value === 'string' && value) secrets.add(value); }
function sanitize(value) {
  let text = plainText(value);
  for (const secret of Array.from(secrets).sort((a, b) => b.length - a.length)) {
    text = text.split(secret).join('[已隐藏]');
    text = text.split(encodeURIComponent(secret)).join('[已隐藏]');
  }
  return text.replace(/((?:sid|BPM_SID|authorization|tokenId)\s*[=:]\s*)[^\s;,]+/gi, '$1[已隐藏]');
}
function readJSON(key, fallback) {
  const raw = $persistentStore.read(key);
  if (raw === undefined || raw === null || raw === '') return fallback;
  try { return JSON.parse(raw); } catch { throw new Error('本地记录损坏，已停止。请核对学校记录后处理 Loon 脚本存储。'); }
}
function writeJSON(key, value) {
  must($persistentStore.write(JSON.stringify(value), key) === true, 'Loon 本地存储失败，已停止后续请求。', 500, 'STORAGE');
}
function splitSetCookie(headers) {
  const values = [];
  for (const key of Object.keys(headers || {})) {
    if (key.toLowerCase() !== 'set-cookie') continue;
    for (const raw of [].concat(headers[key])) {
      for (let cookie of String(raw).split(/,(?=\s*[^\s;,=]+\s*=)/)) {
        cookie = cookie.trim();
        const pair = cookie.match(/^(sid|BPM_SID)=([^;]*)/);
        if (!pair) continue;
        rememberSecret(pair[2]);
        const expires = cookie.match(/(?:^|;)\s*Expires=([^;]+)/i);
        if (!pair[2] || /(?:^|;)\s*Max-Age\s*=\s*0(?:;|$)/i.test(cookie) || (expires && Date.parse(expires[1]) <= Date.now())) {
          cookie = pair[1] + '=; max-age=0';
        }
        values.push(cookie);
      }
    }
  }
  return values;
}
function loonFetch(url, options) {
  must(!done, '任务已经结束，停止后续请求。');
  must(String(url).startsWith(SCHOOL + ROOT), '请求地址不属于学校系统。');
  assertLock();
  for (const value of [options.headers.Authorization, ...Object.values(parseCookieHeader(options.headers.Cookie))]) rememberSecret(value);
  const path = String(url).split('?')[0].slice(SCHOOL.length);
  const label = REQUEST_NAMES.find(([suffix]) => path.endsWith(suffix))?.[1] || path;
  const id = ++requestNumber;
  const start = Date.now();
  const writing = /saveHdcdsq$|dynamic\/save\/all$|saveProcessInfo$/.test(path);
  diagnosticPhase = label;
  lastRequest = { id, method: options.method, path, label, state: 'pending' };
  if (trace) { trace.requests++; trace.phase = label; if (writing) trace.writeRequests++; }
  logEvent('HTTP', `#${id} REQUEST ${options.method} ${label}`, { url: String(url), timeoutMs: options.timeout });
  logPayload(`#${id} REQUEST_HEADERS`, options.headers);
  logPayload(`#${id} REQUEST_BODY`, options.body === undefined ? '(空)' : options.body);
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error, response, body) => {
      if (settled || done) return;
      settled = true;
      if (error) {
        lastRequest = { id, method: options.method, path, label, state: 'network_error', elapsedMs: Date.now() - start };
        logEvent('ERROR', `#${id} NETWORK_ERROR ${label}`, { ...lastRequest, error: String(error) });
        reject(new Error('学校请求失败或超时。')); return;
      }
      const status = Number(response && response.status);
      const cookies = splitSetCookie(response && response.headers);
      let parsed, parsingError;
      try { parsed = JSON.parse(body); } catch (e) { parsingError = e; }
      if (parsed && parsed.data) {
        for (const value of [parsed.data.tokenId, parsed.data.authorization, parsed.data.sessionId]) rememberSecret(value);
      }
      lastRequest = { id, method: options.method, path, label, state: 'responded', status, elapsedMs: Date.now() - start,
        code: parsed?.code, businessCode: parsed?.data?.code,
        upstreamMessage: redactText(plainText(parsed?.message || parsed?.meta?.message || parsed?.data?.msg || parsed?.msg || '')).slice(0, 500) };
      const rejected = status < 200 || status >= 300 || parsed?.meta?.success === false ||
        (parsed?.code !== undefined && Number(parsed.code) !== 200) ||
        (/(?:checkApplyLimit|saveProcessInfo)$/.test(path) && parsed?.data?.code !== 0);
      logEvent(rejected || parsingError ? 'WARN' : 'HTTP', `#${id} RESPONSE ${label}`, {
        status, elapsedMs: Date.now() - start, json: !parsingError,
        code: parsed?.code, metaSuccess: parsed?.meta?.success, businessCode: parsed?.data?.code,
        message: parsed?.message || parsed?.meta?.message || parsed?.data?.msg || '',
        characters: typeof body === 'string' ? body.length : null });
      logPayload(`#${id} RESPONSE_HEADERS`, response && response.headers || {});
      logPayload(`#${id} RESPONSE_BODY`, parsingError ? body : parsed);
      resolve({ status, ok: status >= 200 && status < 300,
        loginPage: !!parsingError && /<(?:html|form)\b/i.test(String(body)) && /登录|sign[ -]?in|login/i.test(String(body)),
        headers: { getSetCookie: () => cookies },
        json: async () => {
          if (parsingError) throw parsingError;
          return parsed;
        } });
    };
    setTimeout(() => finish('timeout'), options.timeout + 1000);
    try {
      $httpClient[options.method.toLowerCase()]({ url: String(url), headers: options.headers,
        ...(options.body === undefined ? {} : { body: options.body }), timeout: options.timeout,
        'auto-redirect': false, 'auto-cookie': false, insecure: false }, finish);
    } catch (error) { finish(error && error.message || 'transport'); }
  });
}
function parseCookieHeader(header) {
  const result = {};
  for (const part of String(header || '').split(';')) {
    const m = part.trim().match(/^(sid|BPM_SID)=(.*)$/);
    if (m) result[m[1]] = m[2];
  }
  return result;
}
function acquireLock(userId) {
  const key = PREFIX + 'lock.' + encodeURIComponent(userId);
  const previous = readJSON(key, null);
  must(!previous || Number(previous.expires) < Date.now(), '该账号已有任务正在运行，请稍后再试。', 409, 'BUSY');
  const value = { owner: randomUUID(), expires: Date.now() + 450000 };
  writeJSON(key, value);
  heldLock = { key, ...value };
  assertLock();
}
function assertLock() {
  if (!heldLock) return;
  const current = readJSON(heldLock.key, null);
  must(current && current.owner === heldLock.owner && current.expires > Date.now(), '任务锁已变化或到期，已停止请求。', 409, 'BUSY');
}
function releaseLock() {
  if (!heldLock) return;
  try {
    const current = readJSON(heldLock.key, null);
    if (current && current.owner === heldLock.owner) $persistentStore.write(undefined, heldLock.key);
  } catch { /* Retain the expiring lock if local storage is unavailable. */ }
  heldLock = null;
}
function finish(title, message) {
  if (done) return;
  done = true;
  releaseLock();
  let content = sanitize(message + (dateBatch ? '\n\n' + dateBatchSummary() : ''));
  try { saveBatchResult(title, content); }
  catch (error) {
    content += '\n\n本批结果保存失败（STORAGE），刷新后可能无法恢复完整结果。请保留本次通知并核对学校记录；不会自动重新提交。';
    logEvent('ERROR', 'BATCH_RESULT_STORAGE_FAILED', error.message);
  }
  if (trace) {
    trace.state = 'finished'; trace.title = title; trace.finishedAt = new Date().toISOString();
    trace.diagnostic = runDiagnostic;
  }
  logEvent('RESULT', 'RUN_RESULT · ' + title, { message: content, phase: diagnosticPhase,
    requestCount: trace ? trace.requests : requestNumber, writeRequestCount: trace ? trace.writeRequests : 0,
    elapsedMs: trace ? Date.now() - Date.parse(trace.startedAt) : null, lastRequest });
  try {
    if (runtimeConfig.notify && typeof $notification !== 'undefined') $notification.post('GymBook', title, content);
  } catch (error) { logEvent('WARN', '通知发送失败', error && error.message || '系统未接受通知'); }
  finally { $done(calendarBooking ? calendarResult(title, content) : { title: 'GymBook · ' + title, content }); }
}
