const SETTINGS_KEY = PREFIX + 'remoteSettings';
const SETTING_KEYS = ['cookie', 'daysAhead', 'bookingDate', 'session', 'preferredStart', 'venueId', 'phone', 'notify', 'logDetail'];
const PANEL_ACTIONS = { '保存并查看设置': 'settings', '查看当前设置': 'settings', '查询名额': 'query', '立即预约': 'book', '查看预约记录': 'history', '查看接口日志': 'logs' };
let nativePanelInvocation = false;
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
  must(Object.keys(a).every(key => key === 'action' || key === 'manualAction' || key === 'bookingDates' || SETTING_KEYS.includes(key)), '存在不支持的参数字段，请按 README 检查字段拼写。');
  if (Object.prototype.hasOwnProperty.call(a, 'bookingDates') || a.action === 'bookDates') {
    must(!Object.prototype.hasOwnProperty.call(a, 'manualAction') && (a.action === undefined || a.action === 'bookDates'),
      '多日期预约不能同时设置其他手动操作。');
    must(!Object.prototype.hasOwnProperty.call(a, 'bookingDate') && !Object.prototype.hasOwnProperty.call(a, 'daysAhead'),
      '多日期预约请只填写 bookingDates，不要同时填写 bookingDate 或 daysAhead。');
    a = { ...a, action: 'bookDates' };
  }
  if (Object.prototype.hasOwnProperty.call(a, 'manualAction')) {
    must(!Object.prototype.hasOwnProperty.call(a, 'action'), '手动操作和 action 不能同时设置。');
    must(typeof a.manualAction === 'string' && Object.prototype.hasOwnProperty.call(PANEL_ACTIONS, a.manualAction), '请选择有效的手动操作。');
    if (PANEL_ACTIONS[a.manualAction] === 'settings') {
      must(SETTING_KEYS.filter(key => key !== 'cookie').every(key => Object.prototype.hasOwnProperty.call(a, key)),
        '未收到完整的插件设置，已停止保存。请从预约设置插件运行“运行所选操作”，并更新插件。');
    }
    nativePanelInvocation = true;
    const { manualAction, ...values } = a;
    a = { ...values, action: PANEL_ACTIONS[manualAction] };
  }
  return a;
}
function configuration(input) {
  const action = input.action === undefined ? 'book' : input.action;
  must(['query', 'book', 'bookDates', 'history', 'setup', 'logs', 'settings'].includes(action), 'action 应为 book、bookDates、query、history、logs、settings 或 setup。');
  const dates = action === 'bookDates' ? parseBookingDates(input.bookingDates) : null;
  const stored = readJSON(SETTINGS_KEY, {});
  must(stored && typeof stored === 'object' && !Array.isArray(stored), '本地配置格式异常，请检查 Loon 持久化存储。');
  const a = {};
  const settingSources = {};
  for (const key of SETTING_KEYS) {
    // Date-plugin options are independent; only credentials are shared with the daily plugin.
    if ((!dates || key === 'cookie') && Object.prototype.hasOwnProperty.call(stored, key)) a[key] = stored[key];
    if (Object.prototype.hasOwnProperty.call(input, key)) a[key] = input[key];
    if (['daysAhead', 'bookingDate', 'session', 'preferredStart'].includes(key)) {
      settingSources[key] = Object.prototype.hasOwnProperty.call(input, key) ? (nativePanelInvocation ? '当前插件参数' : '当前任务参数') :
        !dates && Object.prototype.hasOwnProperty.call(stored, key) ? (stored.settingsSource === 'panel' ? '本机已保存的插件设置' : '本机已保存设置') : '脚本默认值';
    }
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
  const date = dates ? dates[0] : bookingDate || new Date(Date.parse(chinaDate()) + daysAhead * 86400000).toISOString().slice(0, 10);
  if (action !== 'history') validDate(date);
  must(a.notify == null || [true, false, 'true', 'false'].includes(a.notify), 'notify 必须是 true 或 false。');
  must(a.logDetail == null || ['完整', '摘要'].includes(a.logDetail), 'logDetail 应为 完整 或 摘要。');
  const cfg = { cookie: String(a.cookie || ''), action, date, group, daysAhead, bookingDate, preferredStart,
    venueId: String(a.venueId || '').trim(), phone: String(a.phone || '').trim(), notify: a.notify !== false && a.notify !== 'false',
    logDetail: a.logDetail === '摘要' ? '摘要' : '完整', settingSources, dates };
  if (action !== 'settings') must(cfg.cookie.trim(), '凭证不能为空。请开启自动获取规则后登录并打开学校预约页面；也可在脚本参数填写 cookie 或运行 action=setup 保存。', 400, 'COOKIE_MISSING');
  return cfg;
}
function showConfiguration(cfg) {
  // Persist only the explicit panel save/preview operation. Queries and Cron snapshots
  // must not overwrite newer defaults saved while another task is in flight.
  if (nativePanelInvocation) savePanelConfiguration(cfg);
  finish(nativePanelInvocation ? '当前预约设置已保存' : '当前预约设置', `预约日期：${cfg.date}（北京时间）\n日期规则：${cfg.bookingDate ? '固定日期优先' : cfg.daysAhead + ' 天后，每天滚动计算'}\n场次：${cfg.group.name} ${cfg.group.start}-${cfg.group.end}\n入场时间：${cfg.preferredStart || '自动选择未开始的首个可用点'}\n场地：${cfg.venueId || '仅一个场地时自动选择'}\n学校 Cookie：${cfg.cookie.trim() ? '本机已保存或已提供，是否有效需运行查询确认' : '尚未获取，请登录并打开学校预约表单'}\n${nativePanelInvocation ? '已同步为本机默认设置；旧订阅中未指定日期的任务也会使用。' : '本次仅查看设置，未修改本机默认值。'}\n定时执行时间和开关仅作用于插件自己的任务。\n本次没有访问学校或提交预约。`);
}
function savePanelConfiguration(cfg) {
  const saved = readJSON(SETTINGS_KEY, {});
  must(saved && typeof saved === 'object' && !Array.isArray(saved), '本机配置格式异常，未覆盖原配置。');
  // Merge fresh storage: keep captured credentials, capture revision and account state.
  for (const key of SETTING_KEYS.filter(key => key !== 'cookie')) saved[key] = key === 'session' ? cfg.group.id : cfg[key];
  saved.settingsSource = 'panel';
  saved.settingsSavedAt = new Date().toISOString();
  writeJSON(SETTINGS_KEY, saved);
  logEvent('INFO', 'PANEL_SETTINGS_SAVED', { daysAhead: cfg.daysAhead, fixedBookingDate: cfg.bookingDate || '(未指定)',
    effectiveBookingDate: cfg.date, session: cfg.group.name, preferredStart: cfg.preferredStart || '(自动选择)' });
}
function saveConfiguration(cfg) {
  rememberSecret(cfg.cookie);
  const account = parseCredentials({ credentials: cfg.cookie });
  for (const secret of Object.values(account.cookies)) rememberSecret(secret);
  const saved = { ...readJSON(SETTINGS_KEY, {}), settingsSource: 'setup', settingsSavedAt: new Date().toISOString() };
  for (const key of SETTING_KEYS) saved[key] = key === 'session' ? cfg.group.id : cfg[key];
  writeJSON(SETTINGS_KEY, saved);
  logEvent('INFO', 'SETTINGS_SAVED', { daysAhead: cfg.daysAhead, bookingDate: cfg.bookingDate,
    session: cfg.group.name, hasSid: !!account.cookies.sid, hasBpmSid: !!account.cookies.BPM_SID });
  finish('配置已保存到本机', `默认预约${cfg.daysAhead === 0 ? '当天' : cfg.daysAhead + '天后'} ${cfg.group.name}。\n本次没有访问学校或提交预约。请运行 action=query 检查登录与名额，再运行 action=book 或等待定时任务。`);
}
