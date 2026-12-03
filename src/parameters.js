const SETTINGS_KEY = PREFIX + 'remoteSettings';
const SETTING_KEYS = ['cookie', 'daysAhead', 'bookingDate', 'session', 'preferredStart', 'venueId', 'phone', 'notify', 'logDetail'];
function readArguments() {
  let a = typeof $argument === 'undefined' ? {} : $argument;
  if (a == null || (typeof a === 'string' && !a.trim())) return {};
  if (typeof a === 'string') {
    const text = a.trim();
    if (/^(?:Cookie:\s*)?(?:sid|BPM_SID)=/i.test(text)) return { cookie: text };
    try { a = JSON.parse(text); }
    catch { throw new Error('参数格式错误。请填写 JSON，例如 {"action":"query","cookie":"sid=你的值; BPM_SID=你的值"}。'); }
  }
  must(a && typeof a === 'object' && !Array.isArray(a), '脚本参数必须是 JSON 对象。');
  must(Object.keys(a).every(key => key === 'action' || SETTING_KEYS.includes(key)), '存在不支持的参数字段，请按 README 检查字段拼写。');
  return a;
}
function configuration(input) {
  const action = input.action === undefined ? 'book' : input.action;
  must(['query', 'book', 'history', 'setup', 'logs'].includes(action), 'action 应为 book、query、history、logs 或 setup。');
  const stored = readJSON(SETTINGS_KEY, {});
  must(stored && typeof stored === 'object' && !Array.isArray(stored), '本地配置格式异常，请检查 Loon 持久化存储。');
  const a = {};
  for (const key of SETTING_KEYS) {
    if (Object.prototype.hasOwnProperty.call(stored, key)) a[key] = stored[key];
    if (Object.prototype.hasOwnProperty.call(input, key)) a[key] = input[key];
  }
  const daysAhead = Number(a.daysAhead == null || a.daysAhead === '' ? 0 : a.daysAhead);
  const group = GROUPS.find(g => g.id === a.session || g.name === (a.session || '晚间'));
  const preferredStart = String(a.preferredStart || '').trim();
  const bookingDate = String(a.bookingDate || '').trim();
  if (action !== 'history') {
    must(Number.isInteger(daysAhead) && daysAhead >= 0 && daysAhead <= 90, '预约天数必须是 0 到 90 的整数，0 为当天。');
    must(group, '请选择有效的预约场次。');
    must(!preferredStart || /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(preferredStart), '指定预约点格式应为 HH:mm，例如 20:20。');
    must(!preferredStart || slotGroup(preferredStart) === group.id, '指定预约点必须属于所选场次。');
  }
  const date = bookingDate || new Date(Date.parse(chinaDate()) + daysAhead * 86400000).toISOString().slice(0, 10);
  if (action !== 'history') validDate(date);
  must(a.notify == null || [true, false, 'true', 'false'].includes(a.notify), 'notify 必须是 true 或 false。');
  must(a.logDetail == null || ['完整', '摘要'].includes(a.logDetail), 'logDetail 应为 完整 或 摘要。');
  const cfg = { cookie: String(a.cookie || ''), action, date, group, daysAhead, bookingDate, preferredStart,
    venueId: String(a.venueId || '').trim(), phone: String(a.phone || '').trim(), notify: a.notify !== false && a.notify !== 'false',
    logDetail: a.logDetail === '摘要' ? '摘要' : '完整' };
  must(cfg.cookie.trim(), '凭证不能为空。请开启自动获取规则后登录并打开学校预约页面；也可在脚本参数填写 cookie 或运行 action=setup 保存。');
  return cfg;
}
function saveConfiguration(cfg) {
  rememberSecret(cfg.cookie);
  const account = parseCredentials({ credentials: cfg.cookie });
  for (const secret of Object.values(account.cookies)) rememberSecret(secret);
  const saved = {};
  for (const key of SETTING_KEYS) saved[key] = key === 'session' ? cfg.group.id : cfg[key];
  writeJSON(SETTINGS_KEY, saved);
  logEvent('INFO', 'SETTINGS_SAVED', { daysAhead: cfg.daysAhead, bookingDate: cfg.bookingDate,
    session: cfg.group.name, hasSid: !!account.cookies.sid, hasBpmSid: !!account.cookies.BPM_SID });
  finish('配置已保存到本机', `默认预约${cfg.daysAhead === 0 ? '当天' : cfg.daysAhead + '天后'} ${cfg.group.name}。\n本次没有访问学校或提交预约。请运行 action=query 检查登录与名额，再运行 action=book 或等待定时任务。`);
}
