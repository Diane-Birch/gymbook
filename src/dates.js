// Explicit dates are never written into the daily plugin's rolling defaults.
let dateBatch = null;
function parseBookingDates(value) {
  must(typeof value === 'string' && value.trim(), '请填写预约日期，例如 2026-12-06,2026-12-08；留空不会预约当天。');
  must(value.length <= 2048, '日期列表过长，请分次预约。');
  const dates = [...new Set(value.trim().split(/[\s,，;；、]+/).filter(Boolean))].sort();
  must(dates.length > 0 && dates.length <= 30, '每次请填写 1 至 30 个不同日期。');
  for (const date of dates) {
    try { validDate(date); }
    catch (error) { throw new AppError(`日期 ${date}：${error.message} 本次未提交任何预约。`); }
  }
  return dates;
}
function beginDateBatch(dates) {
  dateBatch = { dates, results: [], currentDate: null, stopReason: '' };
  if (trace) trace.batch = dateBatch;
  logEvent('INFO', 'BATCH_START', { dates, total: dates.length });
  saveBatchProgress();
}
function dateBatchSummary() {
  if (!dateBatch) return '';
  const { dates, results, currentDate } = dateBatch;
  const submitted = results.filter(r => r.status === 'submitted').length;
  const skipped = results.filter(r => r.status === 'skipped').length;
  const pending = results.filter(r => ['unverified', 'uncertain'].includes(r.status)).length;
  const failed = results.filter(r => r.status === 'failed').length;
  const unavailable = results.filter(r => r.status === 'unavailable').length;
  const warnings = results.filter(r => r.diagnostic?.severity === 'warning').length;
  return `共 ${dates.length} 天；本次已确认提交 ${submitted} 天；跳过已提交 ${skipped} 天。\n待核对 ${pending} 天；无名额 ${unavailable} 天；未完成 ${failed} 天；未执行 ${dates.length - results.length} 天。\n` +
    (warnings ? `其中 ${warnings} 天的回查有提示；这些日期已有成功提交回执，不等于预约失败。\n` : '') + dates.map(date => {
    const result = results.find(r => r.date === date);
    if (!result) return `${date}：${date === currentDate ? '执行未完成，请核对日志和学校记录' : '未执行'}`;
    return `${date}：${result.title}${result.slot ? ' ' + result.slot : ''}${result.recordId ? '\n申请编号：' + result.recordId : ''}` +
      (result.receipt && result.diagnostic ? '\n' + receiptText(result) : '') +
      (result.diagnostic ? (result.diagnostic.severity === 'warning' ? '\n回查提示（不代表提交失败）：\n' : '\n') + diagnosticText(result.diagnostic) : result.reason ? '\n原因：' + result.reason : '');
  }).join('\n') + '\n已提交不代表审批通过，最终结果以学校原平台为准。';
}
async function runDateBatch(cfg, account, store, service, venue) {
  dateBatch.details = { venueName: venue.name, sessionName: cfg.group.name,
    sessionStart: cfg.group.start, sessionEnd: cfg.group.end, preferredStart: cfg.preferredStart || '' };
  saveBatchProgress();
  for (const date of cfg.dates) {
    if (done) return;
    // Leave time for final journaling and the Loon execution timeout.
    if (Date.now() - Date.parse(trace.startedAt) >= 340000) {
      dateBatch.stopReason = '本次运行即将超时，剩余日期未执行；可稍后再次运行，已提交的日期会跳过。';
      break;
    }
    dateBatch.currentDate = date;
    saveBatchProgress();
    phase('预约所选日期', { date, index: dateBatch.results.length + 1, total: cfg.dates.length });
    const writesBefore = trace.writeRequests;
    let outcome;
    try {
      outcome = await bookOneDate({ ...cfg, dates: null, date, bookingDate: date, action: 'book' }, account, store, service, venue);
    } catch (error) {
      if (done) return;
      // Only a definite preflight rejection permits moving to another selected date.
      const canContinue = trace.writeRequests === writesBefore && error?.status === 409 &&
        ['SCHOOL_LIMIT', 'SLOT_TAKEN', 'SLOT_PAST'].includes(error.code);
      outcome = { status: 'failed', title: '未完成预约', reason: sanitize(error.message || '未知错误'), diagnostic: problem(error), stop: !canContinue };
      logEvent('ERROR', 'BATCH_DATE_ERROR', { date, code: error.code, message: error.message, stop: outcome.stop });
    }
    if (done) return;
    dateBatch.results.push({ date, status: outcome.status, title: outcome.title, recordId: outcome.recordId,
      slot: outcome.slot, reason: outcome.reason ? redactText(outcome.reason) : undefined, diagnostic: outcome.diagnostic, receipt: outcome.receipt });
    dateBatch.currentDate = null;
    saveBatchProgress();
    logEvent('RESULT', 'BATCH_DATE_RESULT', { date, ...outcome });
    if (outcome.stop || ['uncertain', 'unverified'].includes(outcome.status)) {
      runDiagnostic = outcome.diagnostic || null;
      dateBatch.stopReason = `${date}：${outcome.diagnostic?.title || outcome.title}，已停止后续日期。具体原因和处理建议见下方。`;
      break;
    }
  }
  const completed = dateBatch.results.length === cfg.dates.length && !dateBatch.stopReason;
  finish(completed ? '所选日期处理完成' : '所选日期预约已停止',
    `${venue.name} · ${cfg.group.name}\n${dateBatch.stopReason || '已逐日处理所选日期，结果如下。'}`);
}
