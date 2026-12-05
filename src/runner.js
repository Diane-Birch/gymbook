function sessionState(cookie) {
  const captureRevision = readJSON(SETTINGS_KEY, {}).captureRevision;
  rememberSecret(cookie);
  const account = parseCredentials({ credentials: cookie });
  const sourceCookies = JSON.stringify(account.cookies);
  for (const secret of Object.values(account.cookies)) rememberSecret(secret);
  const cached = readJSON(PREFIX + 'session', null);
  if (cached && cached.sourceCookies === sourceCookies && cached.cookies && cached.userId) {
    account.cookies = { ...cached.cookies };
    account.userId = String(cached.userId);
    for (const secret of Object.values(account.cookies)) rememberSecret(secret);
  }
  const saveSession = () => {
    for (const secret of [account.authorization, ...Object.values(account.cookies)]) rememberSecret(secret);
    // A page refresh may replace credentials while this older task is awaiting HTTP.
    if (readJSON(SETTINGS_KEY, {}).captureRevision !== captureRevision) return;
    if (account.userId) writeJSON(PREFIX + 'session', { sourceCookies, cookies: account.cookies, userId: account.userId });
  };
  return { account, saveSession };
}
function makeStore(account, saveSession) {
  const key = PREFIX + 'history.' + encodeURIComponent(account.userId);
  const history = readJSON(key, []);
  must(Array.isArray(history) && history.every(r => r && r.userId === account.userId && r.id && r.date && r.venueId && r.state),
    '本地预约记录格式异常，已停止自动提交。请先核对学校记录。');
  for (const record of history) {
    if (['saving', 'form_saved', 'submitting'].includes(record.state)) {
      record.state = 'uncertain';
      record.message = '上次执行被中断，请在学校原平台核对；本场次不会自动重复提交。';
    }
  }
  const store = { data: { account, history }, save() {
    assertLock();
    writeJSON(key, history);
    saveSession();
  } };
  store.save();
  return store;
}
function matchingRecord(history, config, venueId) {
  return history.find(r => r.date === config.date && r.venueId === venueId && r.group === config.group.id && r.state !== 'preflight_failed');
}
async function main(input) {
  phase('解析脚本参数');
  runtimeConfig = configuration(input);
  const cfg = runtimeConfig;
  if (cfg.dates) beginDateBatch(cfg.dates);
  if (trace) trace.entry = cfg.action;
  logEvent('INFO', 'CONFIG', { action: cfg.action, bookingDate: cfg.date, todayInChina: chinaDate(),
    daysAhead: cfg.daysAhead, fixedBookingDate: cfg.bookingDate || '(未指定)',
    dateRule: cfg.dates ? '按所填日期逐日预约' : cfg.bookingDate ? '固定日期优先' : '北京时间今天 + ' + cfg.daysAhead + ' 天',
    ...(cfg.dates ? { bookingDates: cfg.dates } : {}), settingSources: cfg.settingSources,
    session: cfg.group?.name, preferredStart: cfg.preferredStart || '(自动选择)', venueId: cfg.venueId || '(自动选择)',
    cookieProvided: !!cfg.cookie.trim(), notify: cfg.notify, logDetail: cfg.logDetail });
  if (cfg.action === 'settings') return showConfiguration(cfg);
  if (cfg.action === 'setup') return saveConfiguration(cfg);
  const { account, saveSession } = sessionState(cfg.cookie);
  logEvent('INFO', 'COOKIE_FIELDS', { hasSid: !!account.cookies.sid, hasBpmSid: !!account.cookies.BPM_SID });
  const client = new SchoolClient(account, { onChange: saveSession });
  await client.session();
  if (trace) trace.authenticated = true;
  saveBatchProgress(account.userId);
  phase('获取账号锁');
  acquireLock(account.userId);
  const store = makeStore(account, saveSession);
  logEvent('INFO', 'LOCAL_HISTORY', { count: store.data.history.length });
  const service = new BookingService(store);
  if (cfg.action === 'history') {
    const records = service.history().slice(0, 8);
    if (!records.length) return finish('暂无脚本预约记录', '这里只显示本脚本在此设备上的记录；网页或学校原平台的申请请到原平台查看。');
    const latest = records[0];
    try {
      latest.verification = await client.verifyRecord(latest);
      if (isVerified(latest)) { latest.state = 'submitted'; latest.stage = 'submitted'; delete latest.diagnostic; }
      store.save();
    } catch (error) {
      latest.verification = { diagnostic: problem(error), message: error.message };
      logEvent('WARN', '状态核对失败', error.message);
    }
    runDiagnostic = isVerified(latest) ? null : recordDiagnostic(latest);
    if (calendarBooking) return finish(isVerified(latest) ? '最近一条申请已核对' : submissionAccepted(latest) ? '已提交，回查状态仍有提示' : '最近一条申请仍待核对',
      `${latest.date} ${latest.start}-${latest.end} ${latest.venueName}\n申请编号：${latest.id}\n` +
      (submissionAccepted(latest) ? '提交接口已明确返回成功；回查提示不代表提交失败。\n' : '') +
      (receiptText(latest) ? receiptText(latest) + '\n' : '') +
      (runDiagnostic ? diagnosticText(runDiagnostic) : latest.verification.message) + '\n本次只查询状态，没有重新提交预约。最终审批以学校原平台为准。');
    return finish('最近预约记录', records.map(r => `${r.date} ${r.start}-${r.end} ${r.venueName}\n${submissionAccepted(r) ? '已确认提交（不代表审批通过）' : '待核对；已阻止自动重试'} · ${r.id}\n${r.verification?.message || r.message}`).join('\n\n') +
      (runDiagnostic ? '\n\n最近一条申请的诊断：\n' + diagnosticText(runDiagnostic) : ''));
  }
  await client.init();
  const venue = cfg.venueId ? account.venues.find(v => v.id === cfg.venueId) : account.venues.length === 1 ? account.venues[0] : null;
  if (!venue) return finish('请选择场地', '在脚本参数填写 venueId，可选场地：\n' + account.venues.map(v => `${v.name}：${v.id}`).join('\n'));
  if (cfg.dates) return runDateBatch(cfg, account, store, service, venue);
  const outcome = await bookOneDate(cfg, account, store, service, venue);
  runDiagnostic = outcome.diagnostic || null;
  finish(outcome.title, outcome.message);
}
async function bookOneDate(cfg, account, store, service, venue) {
  const previous = matchingRecord(store.data.history, cfg, venue.id);
  if (cfg.action === 'book' && previous) {
    logEvent('WARN', 'DUPLICATE_SKIP', { recordId: previous.id, date: previous.date, group: previous.group, state: previous.state, stage: previous.stage });
    const confirmed = submissionAccepted(previous);
    const diagnostic = isVerified(previous) ? null : recordDiagnostic(previous);
    return { status: confirmed ? 'skipped' : 'uncertain', recordId: previous.id, diagnostic,
      receipt: previous.receipt, reason: diagnostic?.reason,
      title: confirmed ? '已提交，跳过重复预约' : '上次结果待核对',
      message: `${cfg.date} ${cfg.group.name} ${venue.name}\n申请编号：${previous.id}\n` +
        (confirmed ? '本设备已有该账号同场次的成功提交回执，跳过重复预约。最终审批以学校为准。' +
          (diagnostic ? '\n上次回查提示（不代表提交失败）：\n' + diagnosticText(diagnostic) : '') :
          diagnosticText(diagnostic) + '\n上次提交可能已到达学校，已停止自动重试。请先核对最近一条申请。') };
  }
  const available = await service.availability(cfg.date, venue.id);
  const choices = available.slots.filter(s => s.group === cfg.group.id && s.available && slotIsFuture(cfg.date, s.start) && (!cfg.preferredStart || s.start === cfg.preferredStart))
    .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.id.localeCompare(b.id));
  const selected = choices[0];
  phase('选择预约点', { totalSlots: available.slots.length, matchingAvailableFutureSlots: choices.length,
    selected: selected ? { id: selected.id, start: selected.start, end: selected.end, group: selected.group } : null });
  const summary = `${account.name || '当前账号'} · ${available.venue.name}\n${cfg.date} ${cfg.group.name}（${cfg.group.start}-${cfg.group.end}）`;
  if (cfg.action === 'query') {
    return { status: 'query', title: '查询完成（未提交预约）', message: summary + '\n' + (selected ? `将选择 ${selected.start}-${selected.end}；符合条件的可用点 ${choices.length} 个。` : '所选场次或指定预约点暂无未开始的可用名额。') +
      (previous ? '\n本场次已有本地记录，预约时将自动跳过。' : '') + '\n学校须知：\n' + (available.notice || '请在学校原平台阅读场馆使用须知。') + '\n确认设置后运行 action=book 或等待定时任务。' };
  }
  if (!selected) return { status: 'unavailable', title: '暂无可预约名额',
    message: summary + (cfg.preferredStart ? `\n指定预约点：${cfg.preferredStart}` : '') + '\n预约点可能已开始或无名额；本次未提交，不会改约其他场次。' };
  phase('提交前复查');
  const result = await service.submit({ contextId: available.contextId, slotId: selected.id, phone: cfg.phone, noticeAccepted: true });
  logEvent('INFO', 'BOOKING_RESULT', { id: result.record.id, state: result.record.state, stage: result.record.stage,
    needsReview: result.needsReview, verification: result.record.verification });
  if (result.needsReview) return { status: 'uncertain', title: '提交结果待核对', recordId: result.record.id,
    diagnostic: recordDiagnostic(result.record), reason: result.record.message,
    message: summary + '\n' + diagnosticText(recordDiagnostic(result.record)) + '\n申请编号：' + result.record.id + '\n后续定时执行不会自动重复提交该场次。' };
  const verification = result.record.verification;
  const verified = isVerified(result.record), accepted = submissionAccepted(result.record);
  const diagnostic = verified ? null : recordDiagnostic(result.record);
  return { status: accepted ? 'submitted' : 'unverified', recordId: result.record.id, slot: `${selected.start}-${selected.end}`,
    diagnostic, receipt: result.record.receipt, reason: diagnostic?.reason, stop: mustStopAfterVerification(diagnostic),
    title: accepted ? '预约申请已提交' : '接口已受理，状态待核对', message: summary + `\n预约点：${selected.start}-${selected.end}\n申请编号：${result.record.id}\n` +
    receiptText(result.record) + '\n' + (diagnostic ? (accepted ? '提交接口已明确返回成功；以下是回查提示，不代表提交失败。\n' : '') + diagnosticText(diagnostic) : verification?.message || '') + '\n最终审批以学校原平台为准。' };
}
if (isCalendarRequest()) {
  serveCalendar();
} else if ((typeof $request !== 'undefined' && $request) || (typeof $response !== 'undefined' && $response)) {
  captureCookie();
} else try {
  const input = readArguments();
  if (typeof $script !== 'undefined' && $script.name === 'GymBook · 预约所选日期') {
    must(input.action === 'bookDates', '没有收到日期插件参数，请从“按日期预约”插件的任务入口运行；本次未提交预约。');
  }
  if (input.action === 'calendar' || (typeof $script !== 'undefined' && $script.name === 'GymBook · 打开预约日历')) {
    openCalendar();
  } else if (input.action === 'logs') {
    showTraceHistory();
  } else {
    beginTrace();
    setTimeout(() => finish('执行超时', `最后阶段：${diagnosticPhase}\n本次执行已停止；如已开始提交，请先在学校原平台核对。`), 400000);
    main(input).catch(reportError);
  }
} catch (error) {
  if (!trace) beginTrace();
  reportError(error);
}
