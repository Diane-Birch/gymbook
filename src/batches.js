// Durable calendar results are separate from the rotating HTTP trace logs.
const BATCH_INDEX = PREFIX + 'calendarBatches';
const BATCH_PREFIX = PREFIX + 'calendarBatch.';
const BATCH_SEEN = PREFIX + 'calendarBatchIds';
const BATCH_LIFETIME = 450000;
let calendarBatch = null;
function validBatchId(id) { return typeof id === 'string' && /^\d{13}-[a-f0-9]{32}$/.test(id); }
function calendarAccount() {
  const cookie = readJSON(SETTINGS_KEY, {}).cookie;
  const cached = readJSON(PREFIX + 'session', null);
  if (!cookie || !cached?.userId) return null;
  try { return cached.sourceCookies === JSON.stringify(parseCredentials({ credentials: cookie }).cookies) ? String(cached.userId) : null; }
  catch { return null; }
}
function batchView(saved) {
  const interrupted = saved.state === 'running' && Date.now() > saved.startedAt + BATCH_LIFETIME;
  // No credentials, account IDs, or input settings are returned to the browser.
  return { batchId: saved.id, savedResult: true, state: interrupted ? 'interrupted' : saved.state,
    startedAt: saved.startedAt, updatedAt: saved.updatedAt, expiresAt: saved.startedAt + BATCH_LIFETIME,
    title: interrupted ? '本批执行已中断，部分结果待核对' : saved.title,
    content: interrupted ? 'Loon 未保存本批最终结果；已记录的结果如下。正在处理的日期可能已提交，请核对学校记录。后续日期不会自动补交。\n\n' + saved.content : saved.content,
    diagnostic: saved.diagnostic, authenticated: saved.authenticated, batch: saved.batch };
}
function findCalendarBatch(id) {
  must(validBatchId(id), '批次编号格式不正确。');
  const saved = readJSON(BATCH_PREFIX + id, null);
  if (!saved) return null;
  must(!saved.userId || saved.userId === calendarAccount(), '当前账号与这批预约不一致，或新 Cookie 尚未确认账号。请先进入原账号预约页面更新 Cookie，再读取结果。', 409, 'BATCH_ACCOUNT');
  return saved;
}
function batchBinding(input) {
  // Kept only in Loon, never returned by the result endpoint.
  return JSON.stringify(['dates', 'session', 'preferredStart', 'venueId', 'phone', 'notify', 'logDetail']
    .map(key => [key, key === 'dates' && Array.isArray(input[key]) ? [...new Set(input[key])].sort() : input[key] ?? null]));
}
function startCalendarBatch(id, input) {
  // Old/evicted IDs cannot become new jobs if a delayed request is replayed.
  const issuedAt = Number(id.slice(0, 13));
  must(issuedAt >= Date.now() - 600000 && issuedAt <= Date.now() + 60000, '本次预约请求已过期，未重新提交。请刷新页面并先核对已有结果。', 409, 'BATCH_EXPIRED');
  const seen = readJSON(BATCH_SEEN, []).filter(item => Number(item.slice(0, 13)) >= Date.now() - 600000);
  must(!seen.includes(id), '本批结果已清理或上次未能完整保存，未重新提交。请先核对学校记录。', 409, 'BATCH_EXPIRED');
  must(seen.length < 200, '短时间内创建的批次过多，请稍后再试。', 429);
  const index = readJSON(BATCH_INDEX, []);
  must(Array.isArray(index), '批次索引异常，请检查 Loon 本机存储。', 500, 'STORAGE');
  const entries = index.map(key => readJSON(BATCH_PREFIX + key, null)).filter(Boolean);
  // Retain up to 8 results for 7 days; never evict a running batch.
  const active = entries.filter(item => item.state === 'running' && Date.now() <= item.startedAt + BATCH_LIFETIME);
  must(active.length === 0, '已有一批日期正在处理，请读取原批次结果并等待完成。', 409, 'BUSY');
  const kept = entries.filter(item => Date.now() - item.startedAt <= 7 * 86400000).slice(-7);
  const next = { id, binding: batchBinding(input), userId: calendarAccount(), startedAt: Date.now(), updatedAt: Date.now(),
    state: 'running', title: '已接收本批预约', content: '正在校验登录，尚未确认提交。', diagnostic: null, authenticated: false, batch: null };
  // Persist before making any school request. An index failure also prevents submission.
  writeJSON(BATCH_SEEN, [...seen, id]);
  writeJSON(BATCH_PREFIX + id, next);
  writeJSON(BATCH_INDEX, [...kept.map(item => item.id), id]);
  calendarBatch = next;
  for (const old of entries) if (!kept.some(item => item.id === old.id)) $persistentStore.write(undefined, BATCH_PREFIX + old.id);
}
function saveBatchProgress(userId) {
  if (!calendarBatch) return;
  if (userId) calendarBatch.userId = String(userId);
  calendarBatch.updatedAt = Date.now();
  calendarBatch.authenticated = trace?.authenticated === true;
  calendarBatch.batch = dateBatch ? safeValue(JSON.parse(JSON.stringify(dateBatch))) : null;
  calendarBatch.title = '正在处理所选日期';
  calendarBatch.content = sanitize((dateBatch?.currentDate ? '正在处理：' + dateBatch.currentDate + '\n' : '') +
    '页面断线不会触发再次提交；恢复连接后会读取本批结果。\n\n' + dateBatchSummary());
  writeJSON(BATCH_PREFIX + calendarBatch.id, calendarBatch);
}
function saveBatchResult(title, content) {
  if (!calendarBatch) return;
  calendarBatch = { ...calendarBatch, state: 'finished', updatedAt: Date.now(), title, content,
    diagnostic: runDiagnostic, authenticated: trace?.authenticated === true,
    batch: dateBatch ? safeValue(JSON.parse(JSON.stringify(dateBatch))) : null };
  writeJSON(BATCH_PREFIX + calendarBatch.id, calendarBatch);
}
