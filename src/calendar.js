const CALENDAR_ORIGIN = 'http://gymbook.test';
let calendarBooking = false;
function isCalendarRequest() {
  return typeof $request !== 'undefined' && $request && /^http:\/\/gymbook\.test(?::80)?(?:\/|$)/i.test($request.url || '');
}
function calendarHeader(name) {
  const headers = $request.headers || {};
  const key = Object.keys(headers).find(k => k.toLowerCase() === name);
  return key ? String(headers[key]) : '';
}
function calendarResponse(status, body, html = false) {
  return { response: { status, headers: {
    'Content-Type': (html ? 'text/html' : 'application/json') + '; charset=utf-8',
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
  }, body: html ? body : JSON.stringify(body) } };
}
function calendarReply(status, body, html = false) {
  if (done) return;
  done = true;
  $done(calendarResponse(status, body, html));
}
function calendarResult(title, content) {
  // Return only reduced, redacted results. Credentials and raw school responses stay in Loon.
  return calendarResponse(200, { ...(calendarBatch ? { ...batchView(calendarBatch), savedResult: false } : {}), title, content, diagnostic: runDiagnostic, authenticated: trace?.authenticated === true,
    batch: dateBatch ? safeValue(JSON.parse(JSON.stringify(dateBatch))) : null });
}
function openCalendar() {
  done = true;
  const content = '在 Safari 打开 ' + CALENDAR_ORIGIN + '/，点“选择日期”后在日历中勾选，再点“预约所选日期”。请保持 Loon 和按日期预约插件开启。';
  try { $notification.post('GymBook', '点击打开预约日历', content, { openUrl: CALENDAR_ORIGIN + '/' }); }
  catch { /* The URL is also included in the task result. */ }
  $done({ title: 'GymBook · 预约日历', content });
}
async function serveCalendar() {
  const path = String($request.url).replace(/^http:\/\/gymbook\.test(?::80)?/i, '').split('?')[0] || '/';
  const method = String($request.method || 'GET').toUpperCase();
  try {
    if (method === 'GET' && path === '/') return calendarReply(200, CALENDAR_HTML, true);
    if (method === 'GET' && path === '/api/config') {
      const saved = readJSON(SETTINGS_KEY, {});
      return calendarReply(200, { version: VERSION, today: chinaDate(),
        lastDate: new Date(Date.parse(chinaDate()) + 90 * 86400000).toISOString().slice(0, 10),
        maxDates: 30, hasCookie: !!(saved && typeof saved.cookie === 'string' && saved.cookie.trim()), groups: GROUPS });
    }
    const checking = path === '/api/check';
    const reading = path === '/api/result';
    must(path === '/api/book' || checking || reading, '页面不存在。', 404);
    must(method === 'POST', '预约需要点击页面中的预约按钮。', 405);
    // A same-origin JSON POST plus a custom header rejects forms and cross-site fetches.
    // OPTIONS is deliberately rejected and no CORS headers are issued.
    must(calendarHeader('origin') === CALENDAR_ORIGIN && calendarHeader('x-gymbook-ui') === 'calendar', '请从预约日历页面操作。', 403);
    must(/^application\/json(?:\s*;|$)/i.test(calendarHeader('content-type')), '请求格式错误。', 415);
    must(typeof $request.body === 'string' && $request.body.length <= 8192, '预约参数过长或缺失。');
    let input;
    try { input = JSON.parse($request.body); } catch { throw new AppError('预约参数不是有效 JSON。'); }
    must(input && typeof input === 'object' && !Array.isArray(input), '请求参数格式不正确。');
    if (reading) {
      must(Object.keys(input).length === 1 && validBatchId(input.batchId), '请提供有效的批次编号。');
      const saved = findCalendarBatch(input.batchId);
      return calendarReply(200, saved ? batchView(saved) : { batchId: input.batchId, state: 'missing',
        title: '尚未找到本批结果', content: '请求可能尚未被接收，或本机结果已被清理。不能据此判断预约失败；请检查 Loon 运行日志和学校记录。本页只读取结果，不会重新提交。' });
    }
    if (checking) {
      must(Object.keys(input).length === 0, '核对申请无需提供预约参数。');
      calendarBooking = true; beginTrace();
      setTimeout(() => finish('核对超时', '本次仅核对申请，没有重新提交。请查看学校原平台。'), 100000);
      await main({ action: 'history', notify: false });
      return;
    }
    const allowed = ['batchId', 'dates', 'session', 'preferredStart', 'venueId', 'phone', 'notify', 'logDetail'];
    must(input && typeof input === 'object' && !Array.isArray(input) && Object.keys(input).every(k => allowed.includes(k)), '预约参数含不支持的字段。');
    const id = input.batchId === undefined ? Date.now() + '-' + randomUUID().replace(/-/g, '') : input.batchId;
    must(validBatchId(id), '批次编号格式不正确。');
    const existing = findCalendarBatch(id);
    if (existing) {
      must(existing.binding === batchBinding(input), '该批次编号已用于其他设置，未重新提交。请先读取原批次结果。', 409, 'BATCH_CONFLICT');
      return calendarReply(200, batchView(existing));
    }
    must(Array.isArray(input.dates) && input.dates.length >= 1 && input.dates.length <= 30 &&
      input.dates.every(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)), '请在日历中选择 1 至 30 个日期。');
    for (const key of ['session', 'preferredStart', 'venueId', 'phone']) must(input[key] === undefined || typeof input[key] === 'string', '预约设置格式不正确。');
    const { dates, batchId, ...options } = input;
    const booking = { ...options, action: 'bookDates', bookingDates: dates.join(',') };
    // Validate the entire selection before starting any school calls.
    configuration(booking);
    startCalendarBatch(id, input);
    calendarBooking = true;
    beginTrace();
    setTimeout(() => finish('执行超时', '本次执行已停止；如已开始提交，请先在学校原平台核对。'), 400000);
    await main(booking);
  } catch (error) {
    if (calendarBooking) reportError(error);
    else {
      const diagnostic = problem(error);
      calendarReply(error.status || 400, { error: diagnosticText(diagnostic), diagnostic });
    }
  }
}
