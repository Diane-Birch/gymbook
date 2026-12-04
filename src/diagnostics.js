// Keep request/response diagnostics independent from transaction journals.
const TRACE_INDEX = PREFIX + 'traceIndex';
const TRACE_BODY_LIMIT = 262144;
const TRACE_RUN_LIMIT = 1048576;
const REQUEST_NAMES = [
  ['tryLoginUserInfo', '刷新登录'], ['getInitDataSource', '读取账号与场地'],
  ['checkOne', '检查申请资格'], ['tasks/form/json', '读取流程表单'],
  ['getProcessFormParams', '读取动态申请参数'], ['getSfxzByCdid', '检查场地类型'],
  ['getCdkfsjdBySysj', '查询可用预约点'], ['checkApplyLimit', '校验学校申请限制'],
  ['getNextNodeInfo', '读取审批人'], ['saveHdcdsq', '保存场地申请'],
  ['dynamic/save/all', '保存动态表单'], ['saveProcessInfo', '提交审批流程'],
  ['getHdcdsqxxByPkid', '回查场地记录']
];
let trace = null;
let requestNumber = 0;
let lastRequest = null;
let diagnosticPhase = '启动';
function redactText(value) {
  let text = String(value == null ? '' : value);
  for (const secret of Array.from(secrets).sort((a, b) => b.length - a.length)) {
    text = text.split(secret).join('[已隐藏]').split(encodeURIComponent(secret)).join('[已隐藏]');
  }
  return text
    .replace(/((?:^|[\s"'?&;,{])(?:sid|BPM_SID|sessionId|authorization|tokenId|access_token|refresh_token|password|secret)(?:["']?)\s*[:=]\s*["']?)(?:Bearer\s+)?[^\s;,"'}]+/gi, '$1[已隐藏]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[JWT已隐藏]')
    .replace(/\b1[3-9]\d{9}\b/g, '[手机号已隐藏]');
}
function safeValue(value, key, depth) {
  const field = String(key || '').toLowerCase().replace(/[-_]/g, '');
  if (/^(cookie|setcookie|authorization|proxyauthorization|sid|bpmsid|sessionid|token|tokenid|accesstoken|refreshtoken|csrftoken|password|passwd|secret|credentials)$/.test(field)) return '[已隐藏]';
  if (/^(username|usernickname|phone|mobile|tel|lxfs|idcard|email|qq|loginid|studentjobnumber|candidatenumber|examinationcardnumber|admissionnumber)$/.test(field)) return '[个人信息已隐藏]';
  if ((depth || 0) > 30) return '[嵌套超过30层]';
  if (value === undefined) return '(无)';
  if (value === null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.map(v => safeValue(v, '', (depth || 0) + 1));
  if (typeof value === 'object') {
    const result = {};
    for (const k of Object.keys(value)) result[k] = safeValue(value[k], k, (depth || 0) + 1);
    return result;
  }
  const text = String(value);
  if (/^\s*[{[]/.test(text)) {
    try { return safeValue(JSON.parse(text), '', (depth || 0) + 1); } catch { /* Keep non-JSON text. */ }
  }
  return redactText(text);
}
function safeString(value) {
  const safe = safeValue(value);
  return typeof safe === 'string' ? safe : JSON.stringify(safe, null, 2);
}
function emitLog(text) {
  // Split big JSON responses explicitly to avoid one oversized console call.
  const chunk = 3000;
  const count = Math.max(1, Math.ceil(text.length / chunk));
  for (let i = 0; i < count; i++) {
    try { console.log((count > 1 ? `[分段 ${i + 1}/${count}] ` : '') + text.slice(i * chunk, (i + 1) * chunk)); } catch { /* Preserve stored trace even if console fails. */ }
  }
}
function persistTrace() {
  if (!trace) return;
  try {
    if ($persistentStore.write(JSON.stringify(trace), PREFIX + 'trace.' + trace.id) !== true) {
      emitLog('[GymBook] 日志缓存写入失败；请从本次运行记录导出日志。');
    }
  } catch { emitLog('[GymBook] 日志缓存不可用；预约阶段记录仍单独检查。'); }
}
function logEvent(level, label, detail) {
  let text = `[${new Date().toISOString()}] [${level}] ${label}`;
  if (detail !== undefined) text += '\n' + safeString(detail);
  text = redactText(text);
  emitLog(text);
  if (trace) {
    while (trace.logs.length && trace.chars + text.length > TRACE_RUN_LIMIT) {
      trace.chars -= trace.logs.shift().length;
      trace.dropped++;
    }
    trace.logs.push(text); trace.chars += text.length;
    persistTrace();
  }
}
function beginTrace() {
  trace = { id: randomUUID(), version: VERSION, entry: ENTRY_ACTION, startedAt: new Date().toISOString(),
    state: 'running', phase: '启动', requests: 0, writeRequests: 0, chars: 0, dropped: 0, logs: [] };
  // This line is emitted before parsing credentials or invoking an API.
  emitLog(`[GymBook v${VERSION}] BOOT | entry=${ENTRY_ACTION || 'compatibility'} | runtime=${typeof $loon === 'undefined' ? 'unknown' : String($loon)}`);
  try {
    const old = readJSON(TRACE_INDEX, []);
    const list = Array.isArray(old) ? old : [];
    const ids = [trace.id, ...list.filter(id => typeof id === 'string' && id !== trace.id)];
    if ($persistentStore.write(JSON.stringify(ids.slice(0, 3)), TRACE_INDEX) === true) {
      for (const id of ids.slice(3)) $persistentStore.write(undefined, PREFIX + 'trace.' + id);
    }
  } catch { emitLog('[GymBook] 无法读取日志索引；本次日志仍会输出。'); }
  logEvent('INFO', 'RUN_START', { version: VERSION, runId: trace.id, entry: ENTRY_ACTION || 'compatibility',
    scriptName: typeof $script === 'undefined' ? '(缺失)' : String($script.name || ''),
    argumentType: typeof $argument, chinaDate: chinaDate(), utcTime: new Date().toISOString() });
}
function phase(name, detail) {
  diagnosticPhase = name;
  if (trace) trace.phase = name;
  logEvent('STEP', name, detail);
}
function logPayload(label, value) {
  if (runtimeConfig.logDetail === '摘要') return;
  let text = safeString(value);
  if (text.length > TRACE_BODY_LIMIT) {
    text = text.slice(0, TRACE_BODY_LIMIT) + `\n[此项超过 ${TRACE_BODY_LIMIT} 字符，已截断；其他接口继续记录]`;
  }
  logEvent('DETAIL', label, text);
}
function reportError(error) {
  const code = error && error.code || 'ERROR';
  runDiagnostic = problem(error);
  logEvent('ERROR', 'RUN_ERROR', { code, phase: diagnosticPhase,
    lastRequest, message: error && error.message || String(error) });
  finish(code === 'SCHOOL_AUTH' ? '请更新 Cookie' : '执行未完成',
    diagnosticText(runDiagnostic) + `\n已发起 ${trace ? trace.writeRequests : 0} 次写入请求；完整请求和响应保留在本次 Loon 运行日志。`);
}
function showTraceHistory() {
  emitLog(`[GymBook v${VERSION}] 查看最近接口日志（不连接学校）`);
  try {
    const index = readJSON(TRACE_INDEX, []);
    let count = 0;
    for (const id of Array.isArray(index) ? index.slice(0, 3) : []) {
      const saved = readJSON(PREFIX + 'trace.' + id, null);
      if (!saved) continue;
      count++;
      emitLog(`\n===== ${saved.startedAt} | ${saved.title || saved.state} | v${saved.version} | ${id} =====`);
      if (saved.dropped) emitLog(`[缓存超限：最早 ${saved.dropped} 项未保留；原运行记录中仍有输出]`);
      for (const line of saved.logs || []) emitLog(line);
    }
    done = true;
    $done({ title: 'GymBook · 接口日志', content: count ? `已输出最近 ${count} 次运行日志，请查看本页 Log 或使用分享按钮导出。` : '没有新版接口日志，请先运行一次查询。' });
  } catch (error) {
    done = true; emitLog('[GymBook] 无法读取日志：' + redactText(error.message));
    $done({ title: 'GymBook · 日志读取失败', content: '请查看原任务运行记录。' });
  }
}
