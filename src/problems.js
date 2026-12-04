// Diagnostics contain only reduced response metadata, never credentials or full payloads.
let runDiagnostic = null;
const PROBLEMS = {
  SCHOOL_AUTH: ['Cookie / 登录状态已失效', '保持 Loon 和自动获取规则开启，在学校重新登录并进入预约表单；看到 Cookie 更新后再核对申请。'],
  SCHOOL_ACCESS: ['学校拒绝访问（403）', 'HTTP 403 可能是权限或访问限制，不能仅凭它判定 Cookie 过期。请在学校原页面检查账号权限和登录状态。'],
  SCHOOL_REDIRECT: ['学校接口发生重定向', '可能跳转到了登录页。请先在学校原页面确认登录状态，再进入预约表单更新 Cookie。'],
  UPSTREAM_NETWORK: ['连接学校失败或超时', '检查网络和学校原页面是否能打开。若已发出提交请求，先核对最近一条申请；脚本不会自动重试写入。'],
  UPSTREAM_HTTP: ['学校服务器返回 HTTP 错误', '稍后检查学校原页面；已开始提交时先核对申请。此错误不等于 Cookie 过期。'],
  UPSTREAM_FORMAT: ['学校返回的数据格式异常', '接口返回了非 JSON 或缺少预期字段。请保留接口诊断；不能据此断定 Cookie 过期。'],
  UPSTREAM_REJECTED: ['学校接口拒绝请求', '按学校返回的具体信息处理；若涉及申请资格、日期或次数限制，请在学校原平台核对。'],
  SCHOOL_LIMIT: ['学校限制了本次申请', '核对学校开放日期、可预约次数及申请要求；只有学校允许的日期才能预约。'],
  SCHOOL_QUALIFICATION: ['当前账号不具备申请资格', '请在学校原平台查看申请资格或联系学校处理。'],
  WORKFLOW_REJECTED: ['审批流程提交被学校拒绝', '查看学校返回信息，并先在“我的申请”中核对这条申请；脚本已保留记录，避免重复提交。'],
  RECORD_NOT_FOUND: ['回查未找到场地记录', '学校提交接口返回受理，但回查结果为空。可点“核对最近一条申请”；如持续为空，请用申请编号在学校核对。'],
  WORKFLOW_NOT_ADVANCED: ['回查未确认流程进入审批', '已查到场地记录，但流程仍显示新建或申请环节。可再次核对，并在学校“我的申请”中确认。'],
  VERIFY_FORMAT: ['回查字段不足，无法确认状态', '学校回查字段与预期不一致。请保存下面的字段和申请编号；先核对原平台，避免重新提交。'],
  RECORD_MISMATCH: ['回查记录编号不一致', '回查数据不属于本次申请，已停止后续日期。请用申请编号在学校核对。'],
  PREVIOUS_UNCERTAIN: ['上次提交结果仍待核对', '请点“核对最近一条申请”或在学校“我的申请”中查看。脚本不会重新提交这条申请。'],
  VERIFICATION_PENDING: ['回查状态未确认', '提交接口已经明确返回成功；可点“核对最近一条申请”查看最新状态，或直接在学校“我的申请”中查看。'],
  COOKIE_MISSING: ['尚未获取 Cookie', '保持 Loon 开启，在学校登录并进入预约表单，等 Cookie 自动更新后刷新本页。'],
  BUSY: ['同一账号已有任务运行', '等待当前预约完成后再操作。'],
  STORAGE: ['Loon 本地记录保存失败', '检查 Loon 存储后先核对学校记录；脚本已停止后续提交。'],
  SLOT_TAKEN: ['预约点已被占用', '在已选择的场次内重新选择可用预约点。'],
  SLOT_PAST: ['预约点已经开始', '选择尚未开始的预约时间。'],
  INVALID_REQUEST: ['预约设置不正确', '按具体原因修改日期、场次或入场时间后再操作。']
};
function problem(error, options = {}) {
  const code = options.code || error?.code || 'ERROR';
  const [title, advice] = PROBLEMS[code] || ['执行未完成', '查看具体原因和接口信息；已开始提交时先核对学校记录。'];
  const request = options.request || error?.request || null;
  return safeValue({ code, title, reason: options.reason || error?.message || title,
    advice: options.advice || advice, phase: options.phase || diagnosticPhase,
    ...(request ? { request: Object.fromEntries(Object.entries(request).filter(([, value]) => value !== undefined)) } : {}),
    ...(options.evidence ? { evidence: options.evidence } : {}) });
}
function schoolError(message, status, code) {
  const error = new AppError(message, status, code);
  error.request = lastRequest ? { ...lastRequest } : null;
  return error;
}
function diagnosticText(diagnostic) {
  if (!diagnostic) return '';
  const d = diagnostic, r = d.request;
  return `问题：${d.title}\n具体原因：${d.reason}\n发生阶段：${d.phase}\n错误代码：${d.code}` +
    (r ? `\n接口：${r.label || ''}\n${r.method || ''} ${r.path || ''}\nHTTP：${r.status == null ? '未收到响应' : r.status}` +
      (r.code == null ? '' : `；接口码：${r.code}`) + (r.businessCode == null ? '' : `；业务码：${r.businessCode}`) +
      (r.upstreamMessage ? `\n学校返回：${r.upstreamMessage}` : '') : '') +
    (d.evidence ? '\n核对字段：' + JSON.stringify(d.evidence) : '') + `\n处理建议：${d.advice}`;
}
function receiptText(record) {
  const r = record?.receipt;
  return r ? `提交接口反馈：HTTP ${r.status}；接口码 ${r.code}；业务码 ${r.businessCode}\n学校提交原文：${r.message || '(未提供)'}` : '';
}
function isVerified(record) {
  const v = record?.verification;
  return v?.saved === true && (v.progressed === true || v.archived === true);
}
function submissionAccepted(record) {
  const r = record?.receipt;
  // saveProcessInfo code=0 is the school's explicit successful submission receipt.
  // v1.5 and earlier only persisted submitted/submitted after this same check passed.
  return isVerified(record) || (record?.state === 'submitted' && record.stage === 'submitted') ||
    (!!r && r.status >= 200 && r.status < 300 && r.businessCode === 0);
}
function recordDiagnostic(record) {
  const diagnostic = record.verification?.diagnostic || record.diagnostic || problem(null, {
    code: submissionAccepted(record) ? 'VERIFICATION_PENDING' : 'PREVIOUS_UNCERTAIN', phase: '核对历史申请',
    reason: record.verification?.message || record.message || '旧版本未记录具体核对原因。' });
  return submissionAccepted(record) ? { ...diagnostic, severity: 'warning', submitted: true } : diagnostic;
}
function mustStopAfterVerification(diagnostic) {
  return diagnostic && ['SCHOOL_AUTH', 'SCHOOL_ACCESS', 'SCHOOL_REDIRECT', 'UPSTREAM_NETWORK', 'UPSTREAM_HTTP',
    'UPSTREAM_REJECTED', 'RECORD_MISMATCH', 'STORAGE', 'BUSY'].includes(diagnostic.code);
}
