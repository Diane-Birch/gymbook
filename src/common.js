const SCHOOL = 'https://xg.swfu.edu.cn';
const ROOT = '/ydxg/';
const PROCESS_ID = 'd0acaeca-20f1-42dc-abe9-b7883abacb66';
const GROUPS = [
  { id: 'morning', name: '上午', start: '10:20', end: '12:00' },
  { id: 'afternoon', name: '午后', start: '14:00', end: '16:00' },
  { id: 'late-afternoon', name: '下午', start: '16:00', end: '18:00' },
  { id: 'evening', name: '傍晚', start: '18:00', end: '20:00' },
  { id: 'night', name: '晚间', start: '20:00', end: '21:50' },
];
class AppError extends Error {
  constructor(message, status = 400, code = 'INVALID_REQUEST') {
    super(message); this.status = status; this.code = code;
  }
}
function must(condition, message, status = 400, code) {
  if (!condition) throw new AppError(message, status, code);
}
function chinaDate(now = new Date()) {
  return new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10);
}
function validDate(date) {
  must(typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date), '请选择有效日期。');
  must(!Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date, '日期无效。');
  must(date >= chinaDate(), '预约日期不能早于今天（北京时间）。');
  must(Date.parse(date) - Date.parse(chinaDate()) <= 90 * 86400000, '请选择今天起 90 天内的日期，实际开放范围以学校为准。');
}
function slotGroup(start) {
  return GROUPS.find(g => start >= g.start && start < g.end)?.id || 'other';
}
function slotIsFuture(date, start) {
  const timestamp = Date.parse(`${date}T${start}:00+08:00`);
  return Number.isFinite(timestamp) && timestamp > Date.now();
}
function plainText(value) {
  return String(value || '').replace(/<\/(?:p|div|li)>|<br\s*\/?\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').trim();
}
function normalizeSlots(data) {
  must(Array.isArray(data), '学校返回的时段格式已变化，请在原平台核对。', 502);
  return data.map(x => {
    const match = String(x.label || '').match(/^(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})/);
    if (!match || !x.value) return null;
    return { id: String(x.value), label: String(x.label), start: match[1], end: match[2],
      group: slotGroup(match[1]), available: x.disabled === false };
  }).filter(Boolean);
}
const DEFAULT_USER_AGENT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/24A437 AliApp(DingTalk/9.0.11) com.laiwang.DingTalk/60054521 Channel/201200 language/zh-Hans-CN UT4Aplus/0.0.6 WK';
function parseCredentials(input) {
  must(input && typeof input.credentials === 'string', '请粘贴学校请求中的 Cookie 或请求头。');
  const text = input.credentials.trim();
  must(text && text.length <= 32768, '凭证不能为空，且最多为 32 KB。');
  must(input.authorization === undefined || typeof input.authorization === 'string', 'Token 格式不正确。');
  const cookies = {};
  let authorization = input.authorization?.trim() || '';
  let userAgent = DEFAULT_USER_AGENT;
  for (const line of text.split(/\r?\n/)) {
    const header = line.trim().match(/^(cookie|authorization|user-agent)\s*:\s*(.*)$/i);
    if (header?.[1].toLowerCase() === 'authorization') { authorization ||= header[2].trim(); continue; }
    if (header?.[1].toLowerCase() === 'user-agent') { userAgent = header[2].trim(); continue; }
    const value = header?.[1].toLowerCase() === 'cookie' ? header[2] : line.trim();
    for (const pair of value.split(';')) {
      const match = pair.trim().match(/^(sid|BPM_SID)\s*=\s*([^\s;,]+)$/);
      if (match) cookies[match[1]] = match[2];
    }
  }
  must(cookies.sid || cookies.BPM_SID, '没有找到登录 Cookie。请复制请求头里的 Cookie（包含 sid 或 BPM_SID），Token 可以留空。');
  authorization = authorization.replace(/^Authorization\s*:\s*/i, '').replace(/^Bearer\s+/i, '');
  must(!/[\x00-\x20\x7f-\uffff]/.test(authorization) && authorization.length <= 16384, 'Token 格式不正确，请只复制 Authorization 的值。');
  must(!/[\x00-\x1f\x7f-\uffff]/.test(userAgent), '请求头格式不正确。');
  for (const value of Object.values(cookies)) must(!/[\x00-\x20\x7f-\uffff]/.test(value), 'Cookie 格式不正确。');
  return { userId: '', name: '', department: '', phone: '', cookies, authorization,
    userAgent, processId: PROCESS_ID, connectedAt: new Date().toISOString(), verifiedAt: null, venues: [], notice: '' };
}
