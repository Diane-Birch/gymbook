/* GymBook Loon 1.5.2 — single-file remote script.
 * https://github.com/Diane-Birch/gymbook
 * Loon argument: {"cookie":"sid=YOUR_SID; BPM_SID=YOUR_BPM_SID","action":"book"}
 * Default: book today (Asia/Shanghai), night session. Enable debug logging.
 * Actions: setup (save locally), settings (preview), query, book, bookDates, calendar, history, logs.
 * Native plugins: GymBook-Settings.plugin and GymBook-Dates.plugin (same JS).
 * HTTP entries: local calendar page / booking, and successful school-page Cookie capture.
 * Credentials belong in Loon arguments, never in this public source file.
 */
(function () {
"use strict";
const VERSION = "1.5.2";
const ENTRY_ACTION = "remote";
const CALENDAR_HTML = "<!doctype html>\n<html lang=\"zh-CN\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<meta name=\"color-scheme\" content=\"light\">\n<title>GymBook · 预约日历</title>\n<style>\n:root{font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif;color:#18362d;background:#f3f6f3;--green:#176448;--muted:#667b70}\n*{box-sizing:border-box}body{margin:0}main{max-width:560px;margin:auto;padding:32px 20px max(30px,env(safe-area-inset-bottom))}.eyebrow{font-size:12px;letter-spacing:2px;color:var(--green);font-weight:700}h1{font-size:30px;letter-spacing:-1px;margin:12px 0 8px}p{line-height:1.6;margin:8px 0;color:var(--muted);font-size:14px}button,input,select{font:inherit}button{cursor:pointer;border:0;border-radius:14px;min-height:46px;padding:12px 16px;background:#e7eee9;color:var(--green);font-weight:600;-webkit-tap-highlight-color:transparent}button:disabled{cursor:default;opacity:.45}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #84bba3;outline-offset:2px}.card{background:white;border:1px solid #e3eae4;border-radius:22px;padding:20px;margin-top:18px}.card h2{font-size:17px;margin:0 0 14px}.status{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted);margin-top:20px}.dot{height:7px;width:7px;background:#adbdaf;border-radius:50%}.ready .dot{background:#28986c}.primary{background:var(--green);color:#fff;width:100%;box-shadow:0 5px 12px #17644816}.date-trigger{display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;background:#f0f5f1;border:1px solid #d5e5d9}.date-trigger span:last-child{font-weight:400;font-size:14px}.chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}.chip{font-size:13px;background:#edf5ee;border-radius:9px;padding:7px 10px}.empty{font-size:13px;color:var(--muted);margin:12px 0 0}.field{display:block;margin:18px 0 0;font-size:14px;font-weight:600}.field:first-child{margin-top:0}input,select{width:100%;min-height:48px;margin-top:8px;border:1px solid #dbe4dd;border-radius:12px;padding:11px;background:#fafcf9;color:#18362d;font-weight:400}input[type=checkbox]{width:19px;min-height:19px;margin:0;accent-color:var(--green)}.check{display:flex;align-items:center;gap:10px;font-size:14px;margin-top:16px}small{display:block;font-size:12px;color:var(--muted);font-weight:400;line-height:1.6;margin-top:5px}details{margin-top:20px}summary{font-size:14px;cursor:pointer;color:var(--muted)}.footer{margin-top:22px}.hint{text-align:center;font-size:12px}.message{white-space:pre-wrap;font-size:14px;line-height:1.7;overflow-wrap:anywhere}.error{color:#a33b32}.notice{background:#fff5e5;border-radius:12px;padding:12px;color:#825f2c}.result{border-left:3px solid var(--green);padding-left:12px;margin-top:16px}.result p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}.result strong{font-size:14px}#resultPanel:empty{display:none}.version{text-align:center;font-size:11px;margin-top:25px;color:#8a9a90}\ndialog{padding:0;border:0;border-radius:26px;width:calc(100% - 24px);max-width:440px;color:inherit;background:white;max-height:92dvh;overflow:auto;box-shadow:0 24px 80px #14332235}dialog::backdrop{background:#122c2266;backdrop-filter:blur(3px)}.sheet{padding:24px 18px max(22px,env(safe-area-inset-bottom))}.sheet-head,.month-nav,.sheet-actions{display:flex;align-items:center;justify-content:space-between;gap:12px}.sheet-head h2{font-size:20px;margin:0}.icon{padding:8px;min-width:44px;min-height:44px;border-radius:50%;font-size:22px;background:#f3f6f3}.month-nav{margin:20px 0 14px}.month-nav strong{font-size:18px}.weekdays,.days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}.weekdays{text-align:center;color:#8b9b92;font-size:12px;margin:0 0 10px}.days button{position:relative;min-height:45px;padding:10px 0;border-radius:12px;background:#f6f8f5;color:#233e31;font-size:16px;font-weight:500}.days button:disabled{background:transparent;color:#a7b3ab;opacity:.6}.days button[aria-pressed=true]{background:var(--green);color:white}.days button.today:after{content:\"\";position:absolute;width:4px;height:4px;border-radius:50%;background:currentColor;bottom:5px;left:calc(50% - 2px)}.sheet-actions{margin-top:18px}.sheet-actions .primary{flex:1}.calendar-hint{min-height:22px;margin-top:12px;font-size:12px}.calendar-hint.error{color:#a33b32}\n@media(max-width:360px){main{padding:24px 14px}.sheet{padding:20px 12px}.days{gap:3px}.days button{min-height:42px}}\n</style>\n</head>\n<body>\n<main>\n  <div class=\"eyebrow\">GYMBOOK / 预约日历</div>\n  <h1>把想去的日子，选好。</h1>\n  <p>点选一天或多天，一次预约所选日期。</p>\n  <div id=\"connection\" class=\"status\" role=\"status\"><span class=\"dot\"></span><span id=\"connectionText\">正在连接 Loon…</span></div>\n  <section class=\"card\">\n    <h2>预约日期</h2>\n    <button id=\"chooseDates\" class=\"date-trigger\" disabled aria-haspopup=\"dialog\"><span>选择日期</span><span>打开日历 ＋</span></button>\n    <div id=\"selectedDates\" class=\"chips\" aria-live=\"polite\"></div>\n    <p id=\"emptyDates\" class=\"empty\">还没有选择日期</p>\n    <small>按北京时间计算；可选范围不代表学校已开放预约。</small>\n  </section>\n  <section class=\"card\" id=\"options\">\n    <label class=\"field\" for=\"session\">预约场次<select id=\"session\" disabled></select></label>\n    <label class=\"field\" for=\"preferredStart\">具体入场时间（可留空）<input type=\"time\" id=\"preferredStart\" step=\"60\"><small>所有日期使用同一场次；时间留空则逐日选择首个可用点。</small></label>\n    <details><summary>更多设置</summary>\n      <label class=\"field\" for=\"venueId\">场地编号（可留空）<input id=\"venueId\" maxlength=\"120\" autocomplete=\"off\"><small>只有一个场地时自动选择。</small></label>\n      <label class=\"field\" for=\"phone\">手机号（可留空）<input id=\"phone\" type=\"tel\" maxlength=\"30\" autocomplete=\"off\"><small>留空使用学校账号的联系方式。</small></label>\n      <label class=\"check\"><input id=\"notify\" type=\"checkbox\" checked> 完成后发送 Loon 通知</label>\n    </details>\n  </section>\n  <div class=\"footer\"><button id=\"book\" class=\"primary\" disabled>请先选择日期</button><p class=\"hint\">点击后提交预约申请；最终审批以学校为准。</p></div>\n  <button id=\"recheck\" style=\"width:100%;margin-top:8px\" disabled>核对最近一条申请（不重新提交）</button>\n  <button id=\"recover\" style=\"width:100%;margin-top:8px\" hidden>读取本批结果（不重新提交）</button>\n  <div id=\"resultPanel\" class=\"card\" aria-live=\"polite\"></div>\n  <p id=\"version\" class=\"version\">本机预约页面 · 请保持 Loon 开启</p>\n</main>\n<dialog id=\"calendar\" aria-labelledby=\"calendarTitle\">\n  <div class=\"sheet\">\n    <div class=\"sheet-head\"><h2 id=\"calendarTitle\">选择预约日期</h2><button id=\"closeCalendar\" class=\"icon\" aria-label=\"取消选择\">×</button></div>\n    <div class=\"month-nav\"><button id=\"prevMonth\" class=\"icon\" aria-label=\"上个月\">‹</button><strong id=\"monthLabel\" aria-live=\"polite\"></strong><button id=\"nextMonth\" class=\"icon\" aria-label=\"下个月\">›</button></div>\n    <div class=\"weekdays\" aria-hidden=\"true\"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>\n    <div id=\"days\" class=\"days\" role=\"group\" aria-label=\"可选择的日期\"></div>\n    <p id=\"calendarHint\" class=\"calendar-hint\" role=\"status\"></p>\n    <div class=\"sheet-actions\"><button id=\"clearDates\">清空</button><button id=\"confirmDates\" class=\"primary\">确定</button></div>\n  </div>\n</dialog>\n<script>\n(() => {\n  'use strict';\n  const $ = id => document.getElementById(id);\n  const storageKey = 'gymbook.calendar.v1';\n  const batchKey = 'gymbook.calendar.lastBatch.v1';\n  let config, selected = new Set(), draft = new Set(), month = '', busy = false, operation = 'book';\n  let batchRef = null, watchToken = 0, pollTimer, pollFailures = 0, absentReads = 0, readingToken = null;\n  const pad = n => String(n).padStart(2, '0');\n  const monthOf = date => date.slice(0, 7);\n  const sorted = values => [...values].sort();\n  function message(text, error = false) {\n    const p = document.createElement('p'); p.className = 'message' + (error ? ' error' : ''); p.textContent = text;\n    $('resultPanel').replaceChildren(p);\n  }\n  function save() {\n    // Only non-credential preferences belong in browser storage.\n    try { localStorage.setItem(storageKey, JSON.stringify({ dates: sorted(selected), session: $('session').value,\n      preferredStart: $('preferredStart').value, venueId: $('venueId').value, notify: $('notify').checked })); } catch {}\n  }\n  function updateSelection() {\n    $('selectedDates').replaceChildren();\n    for (const date of sorted(selected)) {\n      const chip = document.createElement('span'); chip.className = 'chip'; chip.textContent = date; $('selectedDates').append(chip);\n    }\n    $('emptyDates').hidden = selected.size > 0;\n    $('chooseDates').firstElementChild.textContent = selected.size ? '已选 ' + selected.size + ' 天' : '选择日期';\n    $('book').disabled = busy || !config?.hasCookie || !selected.size;\n    $('recheck').disabled = busy || !config?.hasCookie;\n    $('book').textContent = busy ? (operation === 'check' ? '正在核对申请，不重新提交…' : '正在读取本批预约进度…') : selected.size ? '预约所选 ' + selected.size + ' 天' : '请先选择日期';\n    $('recover').hidden = !batchRef;\n    $('recover').disabled = busy;\n  }\n  function moveMonth(delta) {\n    const [y, m] = month.split('-').map(Number), date = new Date(Date.UTC(y, m - 1 + delta, 1));\n    month = date.getUTCFullYear() + '-' + pad(date.getUTCMonth() + 1); renderCalendar();\n  }\n  function renderCalendar() {\n    const [y, m] = month.split('-').map(Number);\n    $('monthLabel').textContent = y + ' 年 ' + m + ' 月';\n    $('prevMonth').disabled = month <= monthOf(config.today);\n    $('nextMonth').disabled = month >= monthOf(config.lastDate);\n    $('days').replaceChildren();\n    const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;\n    for (let i = 0; i < offset; i++) $('days').append(document.createElement('span'));\n    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();\n    for (let d = 1; d <= count; d++) {\n      const date = month + '-' + pad(d), button = document.createElement('button');\n      button.type = 'button'; button.textContent = d; button.dataset.date = date;\n      button.setAttribute('aria-label', date + (date === config.today ? ' 今天' : ''));\n      button.setAttribute('aria-pressed', String(draft.has(date)));\n      button.disabled = date < config.today || date > config.lastDate;\n      if (date === config.today) button.classList.add('today');\n      button.addEventListener('click', () => {\n        if (draft.has(date)) draft.delete(date);\n        else if (draft.size >= config.maxDates) {\n          $('calendarHint').textContent = '每次最多选择 ' + config.maxDates + ' 天'; $('calendarHint').classList.add('error'); return;\n        } else draft.add(date);\n        button.setAttribute('aria-pressed', String(draft.has(date))); updateDraft();\n      });\n      $('days').append(button);\n    }\n    updateDraft();\n  }\n  function updateDraft() {\n    $('calendarHint').classList.remove('error');\n    $('calendarHint').textContent = '已选 ' + draft.size + ' 天 · 再点一次取消，可跨月选择';\n    $('confirmDates').textContent = draft.size ? '确定 · ' + draft.size + ' 天' : '确定';\n  }\n  $('chooseDates').addEventListener('click', () => {\n    draft = new Set(selected); month = monthOf(sorted(draft)[0] || config.today); renderCalendar(); $('calendar').showModal();\n  });\n  $('closeCalendar').addEventListener('click', () => $('calendar').close());\n  $('prevMonth').addEventListener('click', () => moveMonth(-1));\n  $('nextMonth').addEventListener('click', () => moveMonth(1));\n  $('clearDates').addEventListener('click', () => { draft.clear(); renderCalendar(); });\n  $('confirmDates').addEventListener('click', () => { selected = new Set(draft); updateSelection(); save(); $('calendar').close(); });\n  for (const input of $('options').querySelectorAll('input,select')) input.addEventListener('change', save);\n  async function getConfig() {\n    const response = await fetch('/api/config', { cache: 'no-store' });\n    const data = await response.json(); if (!response.ok) throw new Error(data.error || '无法读取 Loon 状态'); return data;\n  }\n  $('book').addEventListener('click', async () => {\n    if (busy || !config || !selected.size) return;\n    const dates = sorted(selected);\n    const payload = { dates, session: $('session').value, preferredStart: $('preferredStart').value,\n      venueId: $('venueId').value.trim(), phone: $('phone').value.trim(), notify: $('notify').checked, logDetail: '完整' };\n    const group = config.groups.find(g => g.id === payload.session);\n    if (payload.preferredStart && (!group || payload.preferredStart < group.start || payload.preferredStart >= group.end)) {\n      message('具体入场时间必须在所选场次内。', true); return;\n    }\n    // Save the correlation ID BEFORE sending the one and only booking POST.\n    const bytes = new Uint8Array(16); crypto.getRandomValues(bytes);\n    const id = Date.now() + '-' + [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');\n    const ref = { id, expiresAt: Date.now() + 450000 };\n    try { localStorage.setItem(batchKey, JSON.stringify(ref)); }\n    catch { message('浏览器无法保存批次编号，请允许本站存储后再预约，以便断线后恢复结果。', true); return; }\n    batchRef = ref; operation = 'book'; pollFailures = 0; absentReads = 0;\n    const token = ++watchToken; setBusy(true);\n    message('正在处理 ' + dates.length + ' 个日期。每完成一天会在 Loon 保存结果，断线或刷新后自动读取同一批次。');\n    scheduleRead(token, 2000);\n    try {\n      const data = await postJSON('/api/book', { ...payload, batchId: id });\n      if (token !== watchToken) return;\n      if (data.state) showBatch(data, token);\n      else { showResult(data); stopWatching(); } // Cached old Loon JS: show its response honestly.\n    } catch (error) {\n      if (token !== watchToken) return;\n      if (error.definite) {\n        message(error.message, true); stopWatching();\n      } else {\n        message('网页连接中断，正在从 Loon 读取本批进度。这不代表预约失败，也不能据此判断 Cookie 过期。\\n本页不会重新发送预约。');\n        scheduleRead(token, 0);\n      }\n    }\n  });\n  $('recheck').addEventListener('click', () => {\n    if (busy || !config) return;\n    performRequest('/api/check', {}, '正在核对最近一条申请，只查询状态，不重新提交预约…');\n  });\n  function setBusy(value) {\n    busy = value; $('chooseDates').disabled = value;\n    for (const input of $('options').querySelectorAll('input,select')) input.disabled = value;\n    updateSelection();\n  }\n  async function postJSON(path, payload, timeout = 0) {\n    const controller = new AbortController();\n    const timer = timeout ? setTimeout(() => controller.abort(), timeout) : null;\n    try {\n      const response = await fetch(path, { method: 'POST', cache: 'no-store', signal: controller.signal,\n        headers: { 'Content-Type': 'application/json', 'X-GymBook-UI': 'calendar' }, body: JSON.stringify(payload) });\n      const data = await response.json();\n      if (!data || typeof data !== 'object') throw new Error('Loon 返回的结果格式异常。');\n      if (!response.ok) {\n        const error = new Error(data.error || 'Loon 未接受请求（HTTP ' + response.status + '）。');\n        error.definite = true; throw error;\n      }\n      return data;\n    } finally { if (timer) clearTimeout(timer); }\n  }\n  function showResult(data) {\n    if (typeof data.content !== 'string') throw new Error('未收到有效的预约结果。');\n    if (!data.savedResult && data.diagnostic?.code === 'SCHOOL_AUTH') {\n      $('connection').classList.remove('ready');\n      $('connectionText').textContent = 'Cookie / 登录状态已失效：请重新登录学校并打开预约表单更新';\n    } else if (!data.savedResult && data.authenticated && !['SCHOOL_ACCESS', 'SCHOOL_REDIRECT'].includes(data.diagnostic?.code)) {\n      $('connection').classList.add('ready');\n      $('connectionText').textContent = '已连接 Loon · 本次学校登录校验已通过';\n    }\n    message(data.title + '\\n\\n' + data.content, !!data.diagnostic && data.diagnostic.severity !== 'warning');\n  }\n  function stopWatching() {\n    clearTimeout(pollTimer); ++watchToken; setBusy(false);\n  }\n  function scheduleRead(token, delay = 2500) {\n    clearTimeout(pollTimer);\n    pollTimer = setTimeout(() => readBatch(token), delay);\n  }\n  function showBatch(data, token) {\n    if (token !== watchToken) return;\n    if (data.batchId !== batchRef?.id || !['running', 'finished', 'interrupted', 'missing'].includes(data.state)) throw new Error('批次结果不匹配，请更新插件后重新读取。');\n    if (data.state === 'missing' && Date.now() < batchRef.expiresAt && ++absentReads < 6) {\n      message('正在等待 Loon 保存本批结果，仅查询进度，不会再次提交预约。');\n      scheduleRead(token); return;\n    }\n    showResult(data);\n    if (data.state === 'running' && Date.now() <= batchRef.expiresAt) scheduleRead(token);\n    else {\n      if (data.state === 'running') message('暂未收到最终结果，请点“读取本批结果”或查看学校记录。已保存的进度：\\n\\n' + data.content);\n      stopWatching();\n    }\n  }\n  async function readBatch(token) {\n    if (token !== watchToken || !batchRef) return;\n    if (readingToken === token) return;\n    readingToken = token;\n    try {\n      const data = await postJSON('/api/result', { batchId: batchRef.id }, 10000);\n      if (token !== watchToken) return;\n      pollFailures = 0; showBatch(data, token);\n    } catch (error) {\n      if (token !== watchToken) return;\n      pollFailures++;\n      if (!error.definite && pollFailures < 5 && Date.now() <= batchRef.expiresAt) {\n        message('暂时无法读取本批结果，正在重新连接 Loon（' + pollFailures + '/5）。预约可能仍在执行；这里只重试读取结果，不重发预约。');\n        scheduleRead(token, Math.min(1000 * 2 ** pollFailures, 8000));\n      } else {\n        message((error.definite ? error.message : '暂时无法连接 Loon，结果尚未确认。') + '\\n批次编号已保留。恢复 Loon 连接后刷新页面，或点“读取本批结果”；也可查看通知和学校记录。不会自动重新提交预约。', true);\n        stopWatching();\n      }\n    } finally { if (readingToken === token) readingToken = null; }\n  }\n  function recoverBatch() {\n    if (!batchRef || busy) return;\n    operation = 'book'; pollFailures = 0; absentReads = 0;\n    const token = ++watchToken; setBusy(true);\n    message('正在读取上次预约的进度和结果；不会创建新预约。');\n    readBatch(token);\n  }\n  $('recover').addEventListener('click', recoverBatch);\n  async function performRequest(path, payload, progress) {\n    operation = path === '/api/check' ? 'check' : 'book';\n    busy = true; updateSelection(); $('chooseDates').disabled = true;\n    for (const input of $('options').querySelectorAll('input,select')) input.disabled = true;\n    message(progress);\n    try {\n      const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-GymBook-UI': 'calendar' }, body: JSON.stringify(payload) });\n      let data;\n      try { data = await response.json(); }\n      catch { throw new Error('网页未收到 Loon 的完整 JSON 结果（HTTP ' + response.status + '）。请查看 Loon 运行日志。'); }\n      if (!data || typeof data !== 'object') throw new Error('Loon 返回的结果格式异常，请查看本次运行日志。');\n      if (data.diagnostic?.code === 'SCHOOL_AUTH') {\n        $('connection').classList.remove('ready');\n        $('connectionText').textContent = 'Cookie / 登录状态已失效：请重新登录学校并打开预约表单更新';\n      } else if (data.authenticated && !['SCHOOL_ACCESS', 'SCHOOL_REDIRECT'].includes(data.diagnostic?.code)) {\n        $('connection').classList.add('ready');\n        $('connectionText').textContent = '已连接 Loon · 本次学校登录校验已通过';\n      }\n      if (!response.ok) throw new Error(data.error || '预约请求未被接受。');\n      if (!data || typeof data.content !== 'string') throw new Error('未收到有效的预约结果。');\n      message(data.title + '\\n\\n' + data.content, !!data.diagnostic && data.diagnostic.severity !== 'warning');\n    } catch (error) {\n      const detail = error instanceof TypeError ? '网页与 Loon 通信失败：' + error.message + '。这不能说明 Cookie 是否过期。' : error.message;\n      message(detail + '\\n若已开始预约，请先点“核对最近一条申请”或查看学校记录；页面不会自动重试。', true);\n    } finally {\n      busy = false; $('chooseDates').disabled = false;\n      for (const input of $('options').querySelectorAll('input,select')) input.disabled = false;\n      updateSelection();\n    }\n  }\n  async function init() {\n    try {\n      config = await getConfig();\n      if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(config.today) || !Array.isArray(config.groups)) throw new Error('Loon 页面版本不匹配，请更新插件。');\n      $('connection').classList.toggle('ready', config.hasCookie);\n      $('connectionText').textContent = config.hasCookie ? '已连接 Loon · Cookie 已保存（有效性以接口检查为准）' : '还没有 Cookie：请先登录并进入学校预约页面，再刷新此页';\n      $('version').textContent = 'GymBook v' + config.version + ' · 北京时间 · 本机预约页面';\n      for (const group of config.groups) { const option = document.createElement('option'); option.value = group.id; option.textContent = group.name + ' · ' + group.start + '–' + group.end; $('session').append(option); }\n      $('session').value = 'night';\n      try {\n        const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');\n        if (Array.isArray(saved.dates)) selected = new Set(saved.dates.filter(d => typeof d === 'string' && /^\\d{4}-\\d{2}-\\d{2}$/.test(d) && d >= config.today && d <= config.lastDate && new Date(d).toISOString().slice(0, 10) === d).slice(0, config.maxDates));\n        if (config.groups.some(g => g.id === saved.session)) $('session').value = saved.session;\n        if (typeof saved.preferredStart === 'string') $('preferredStart').value = saved.preferredStart;\n        if (typeof saved.venueId === 'string') $('venueId').value = saved.venueId;\n        if (typeof saved.notify === 'boolean') $('notify').checked = saved.notify;\n      } catch { /* Invalid browser preferences never affect Loon credentials. */ }\n      $('chooseDates').disabled = false; $('session').disabled = false; updateSelection();\n      try {\n        const ref = JSON.parse(localStorage.getItem(batchKey) || 'null');\n        if (ref && /^\\d{13}-[a-f0-9]{32}$/.test(ref.id) && Number.isFinite(ref.expiresAt)) batchRef = ref;\n      } catch {}\n      if (batchRef) recoverBatch();\n    } catch (error) {\n      $('connectionText').textContent = '未连接到 Loon';\n      message('请开启 Loon、脚本和“按日期预约”插件，再刷新本页。\\n' + error.message, true);\n    }\n  }\n  window.addEventListener('beforeunload', event => { if (busy) { event.preventDefault(); event.returnValue = ''; } });\n  init();\n})();\n</script>\n</body>\n</html>\n";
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

class SchoolClient {
  constructor(account, { transport = loonFetch, onChange = () => {} } = {}) {
    this.account = account; this.transport = transport; this.onChange = onChange;
  }
  async call(path, { method = 'GET', query = {}, body, login = false } = {}) {
    must(path.startsWith(ROOT) && !path.includes('..'), '无效的学校接口地址。');
    const url = schoolUrl(path, query, login);
    const a = this.account;
    const headers = { Accept: 'application/json', 'Content-Type': 'application/json;charset=UTF-8',
      Cookie: Object.entries(a.cookies).map(([k, v]) => `${k}=${v}`).join('; '),
      ...(!login && a.authorization ? { Authorization: a.authorization } : {}), gatewayappid: 'ly-sm', 'dingtalk-flag': '1',
      Origin: SCHOOL, Referer: SCHOOL + ROOT, 'User-Agent': a.userAgent };
    if (login) { headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=utf-8'; headers['X-Requested-With'] = 'XMLHttpRequest'; }
    let response;
    try {
      response = await this.transport(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), timeout: 20000 });
    } catch { throw schoolError('连接学校系统超时或失败，未收到该接口响应。', 502, 'UPSTREAM_NETWORK'); }
    if (response.status === 401) throw schoolError('学校返回 HTTP 401，登录状态已失效。', 401, 'SCHOOL_AUTH');
    if (response.status === 403) throw schoolError('学校返回 HTTP 403，当前请求被拒绝访问。', 403, 'SCHOOL_ACCESS');
    if ([301, 302, 303, 307, 308].includes(response.status)) throw schoolError('学校接口返回重定向，未取得预约接口数据。', 401, 'SCHOOL_REDIRECT');
    for (const raw of response.headers.getSetCookie?.() || []) {
      const pair = raw.split(';')[0]; const at = pair.indexOf('='); const name = pair.slice(0, at);
      if (at > 0 && ['sid', 'BPM_SID'].includes(name)) {
        if (/max-age=0(?:;|$)/i.test(raw)) delete a.cookies[name]; else a.cookies[name] = pair.slice(at + 1);
      }
    }
    let json;
    try { json = await response.json(); } catch {
      const code = response.status >= 500 ? 'UPSTREAM_HTTP' : response.loginPage ? 'SCHOOL_REDIRECT' : 'UPSTREAM_FORMAT';
      throw schoolError(`学校返回 HTTP ${response.status}，内容${response.loginPage ? '疑似登录页面' : '不是有效 JSON'}。`, 502, code);
    }
    if (!json || typeof json !== 'object' || Array.isArray(json)) throw schoolError('学校 JSON 响应不是预期的数据对象。', 502, 'UPSTREAM_FORMAT');
    this.onChange();
    let message = plainText(json?.message || json?.meta?.message || json?.msg || '学校系统暂时未接受请求。');
    for (const value of [a.authorization, ...Object.values(a.cookies)]) if (value) message = message.split(value).join('[已隐藏]');
    message = redactText(message).slice(0, 500);
    if (!response.ok || json?.meta?.success === false || (json?.code !== undefined && Number(json.code) !== 200)) {
      const expired = Number(json?.code) === 401 || /(?:未|没有|尚未)登[录陆]|(?:请|需要|必须)(?:先|重新)?登录|登录.{0,6}(?:失效|过期|超时)|(?:token|cookie|session|会话).{0,20}(?:失效|过期|expired|invalid)|not\s+(?:logged|authenticated)|unauthenticated|login\s+(?:expired|required)/i.test(message);
      const code = response.status >= 500 ? 'UPSTREAM_HTTP' : expired ? 'SCHOOL_AUTH' : Number(json?.code) === 403 ? 'SCHOOL_ACCESS' : 'UPSTREAM_REJECTED';
      throw schoolError(message, expired ? 401 : 502, code);
    }
    return json;
  }
  async session() {
    const res = await this.call(ROOT + 'tryLoginUserInfo', { method: 'POST', query: { priority: 1 }, login: true });
    if (!(res.meta?.success === true && res.data?.userId && res.data?.tokenId))
      throw schoolError('登录接口没有返回有效的账号和 Token，请重新登录学校并更新 Cookie。', 401, 'SCHOOL_AUTH');
    const d = res.data;
    must(!this.account.userId || String(d.userId) === this.account.userId, '登录账号发生变化，请在Loon 脚本参数中更新 Cookie。', 409);
    Object.assign(this.account, { userId: String(d.userId), authorization: d.tokenId, name: d.userName || d.userNickname || this.account.name,
      verifiedAt: new Date().toISOString() });
    this.onChange(); return d;
  }
  async init() {
    const res = await this.call(ROOT + 'api/yl-ground-facilities/openapi/' + encodeURIComponent(this.account.userId) + '/getInitDataSource',
      { query: { cdlx: '3', t: Date.now() } });
    must(res.data && Array.isArray(res.data.jycdxx), '未读取到可预约场地。', 502);
    this.account.venues = res.data.jycdxx.map(v => ({ id: String(v.DM), name: String(v.MC) }));
    this.account.phone = res.data.lxfs || this.account.phone;
    this.account.department = res.data.dwxx?.[0]?.mc || this.account.department;
    this.onChange(); return res.data;
  }
  async processForm(docUnid) {
    return (await this.call(ROOT + 'bpm/rest/processes/tasks/form/json',
      { query: { processId: this.account.processId, docUnid } })).data;
  }
  async newContext(date, venueId) {
    validDate(date); await this.session();
    const init = await this.init();
    const venue = this.account.venues.find(v => v.id === venueId) || (!venueId && this.account.venues[0]);
    must(venue, '请选择当前账号可预约的场地。');
    const qualification = await this.call(ROOT + 'api/sm-qualification/openapi/qualifications/checkOne',
      { query: { zgid: this.account.processId, id: this.account.userId } });
    if (String(qualification.data?.zt) !== '1') throw schoolError('学校返回当前账号不具备申请资格，请在原平台核对。', 409, 'SCHOOL_QUALIFICATION');
    const docUnid = randomUUID().toUpperCase();
    const form = await this.processForm(docUnid);
    must(form && form.isNewDocFlag === 'true' && form.currentNodeId, '学校的申请流程结构发生变化，请在原平台核对。', 502);
    if (form.applyLimitMsg) throw schoolError(plainText(form.applyLimitMsg) || '当前申请受限。', 409, 'SCHOOL_LIMIT');
    const params = (await this.call(ROOT + 'api/sm-bpm-expansion/processdefine/getProcessFormParams',
      { query: { lcid: this.account.processId, lcsqid: docUnid, bpmjdid: form.currentNodeId, isNewDocFlag: 'true', personId: '' } })).data;
    const apply = params?.processApplyInfo;
    must(apply?.stsqzjid && apply.lcsqid === docUnid && String(apply.sqdxid) === this.account.userId && String(apply.sqrid) === this.account.userId,
      '申请编号或账号不匹配，已停止。', 502);
    must(params.jdInfo?.jdid, '未获取到申请节点。', 502);
    const limit = await this.call(ROOT + 'api/yl-ground-facilities/openapi/' + encodeURIComponent(venue.id) + '/getSfxzByCdid');
    must(limit.data === true, '该场地不是已适配的固定时段预约方式，请使用原平台。', 409);
    const notice = plainText(params.processInfo?.lctxxz);
    this.account.notice = notice; this.onChange();
    const context = { id: randomUUID(), date, venue, docUnid, form, params, init, notice,
      userId: this.account.userId, created: Date.now(), used: false };
    context.slots = await this.slots(context);
    return context;
  }
  async slots(ctx) {
    const res = await this.call(ROOT + 'api/yl-ground-facilities/openapi/getCdkfsjdBySysj',
      { method: 'POST', body: { pkid: ctx.params.processApplyInfo.stsqzjid, hdcdid: ctx.venue.id,
        sysj: `${ctx.date} 12:00:00`, t: Date.now() } });
    return normalizeSlots(res.data);
  }
  async checkLimit(ctx) {
    const res = await this.call(ROOT + 'api/sm-bpm-expansion/processdefine/checkApplyLimit',
      { method: 'POST', body: { processApplyInfo: ctx.params.processApplyInfo, spzt: '1' } });
    if (res.data?.code !== 0) throw schoolError(plainText(res.data?.msg) || '学校限制了本次申请。', 409, 'SCHOOL_LIMIT');
  }
  async nextApproval(ctx) {
    let nodes;
    try { nodes = typeof ctx.form.nextNodeConfig === 'string' ? JSON.parse(ctx.form.nextNodeConfig) : ctx.form.nextNodeConfig; }
    catch { throw new AppError('无法解析学校审批节点。', 502); }
    must(Array.isArray(nodes) && nodes.length > 0, '未找到下一审批环节。', 502);
    const defaults = nodes.filter(n => n.GatewayType_DefaultChecked === 'true');
    const node = nodes.length === 1 ? nodes[0] : defaults.length === 1 ? defaults[0] : null;
    must(node?.NODEID, '学校存在多个待选择审批分支，请在原平台提交本次申请。', 409);
    const res = await this.call(ROOT + 'api/sm-bpm-expansion/processdefine/getNextNodeInfo',
      { query: { jdid: node.NODEID, lcid: this.account.processId, sqdxid: this.account.userId } });
    must(Array.isArray(res.data) && res.data.length === 1 && res.data[0].value,
      '审批人数量与已适配的流程不一致，请在原平台提交本次申请。', 409);
    return { node: node.NODEID, name: node.NODENAME || '', users: `${res.data[0].value}$${node.NODEID}` };
  }
  async verifyRecord(record) {
    must(record.userId === this.account.userId, '该记录不属于当前账号。');
    let business, form, businessRequest, formRequest;
    try {
      business = (await this.call(ROOT + 'api/yl-ground-facilities/openapi/' + encodeURIComponent(record.pkid) + '/getHdcdsqxxByPkid')).data;
      businessRequest = { ...lastRequest };
      form = await this.processForm(record.id); formRequest = { ...lastRequest };
    } catch (error) {
      const diagnostic = problem(error, { phase: '提交后核对 · ' + diagnosticPhase });
      return { checkedAt: new Date().toISOString(), diagnostic, message: diagnostic.reason };
    }
    const saved = !!business && typeof business === 'object' && !Array.isArray(business) && Object.keys(business).length > 0;
    const existing = form?.isNewDocFlag === 'false' || form?.isNewDocFlag === false;
    const progressed = existing && !!form.currentNodeId && form.currentNodeId !== 'T10001';
    const archived = form?.status === 'ARC';
    const mismatch = (business?.pkid && String(business.pkid).toUpperCase() !== String(record.pkid).toUpperCase()) ||
      (form?.docUnid && String(form.docUnid).toUpperCase() !== String(record.id).toUpperCase());
    const evidence = { businessFound: saved, isNewDocFlag: form?.isNewDocFlag ?? '(缺失)',
      currentNodeId: form?.currentNodeId || '(缺失)', currentNodeName: form?.currentNodeName || '(缺失)', status: form?.status || '(缺失)' };
    let diagnostic = null;
    if (mismatch) diagnostic = problem(null, { code: 'RECORD_MISMATCH', phase: '提交后核对', request: formRequest, evidence });
    else if (!saved) diagnostic = problem(null, { code: 'RECORD_NOT_FOUND', phase: '提交后核对 · 回查场地记录',
      reason: `场地回查接口返回${business == null ? '空值' : '空对象或不符合预期的数据'}；尚未确认本次申请已保存。`, request: businessRequest, evidence });
    else if (!progressed && !archived) diagnostic = problem(null, {
      code: form?.currentNodeId && form?.isNewDocFlag !== undefined ? 'WORKFLOW_NOT_ADVANCED' : 'VERIFY_FORMAT',
      phase: '提交后核对 · 读取流程表单', reason: `场地记录已查到；流程当前显示“${plainText(form?.currentNodeName) || '未知环节'}”，尚未确认进入审批。`, request: formRequest, evidence });
    return { checkedAt: new Date().toISOString(), saved: saved && !mismatch, progressed: progressed && !mismatch, archived: archived && !mismatch,
      currentNode: form?.currentNodeName || '', upstreamStatus: form?.status || '', diagnostic,
      message: diagnostic ? diagnostic.reason : archived ? '学校流程已归档，请以原平台的最终审批结论为准。' : `已进入${form.currentNodeName || '后续审批环节'}。` };
  }
}

class BookingService {
  constructor(store, options = {}) { this.store = store; this.options = options; this.contexts = new Map(); this.busy = false; }
  async exclusive(fn) {
    must(!this.busy, '这个账号正在处理另一个操作，请稍后。', 409, 'BUSY'); this.busy = true;
    try { return await fn(); } finally { this.busy = false; }
  }
  client() {
    must(this.store.data.account, '请先在Loon 脚本参数中粘贴 Cookie，连接学校账号。', 409, 'NOT_CONNECTED');
    return new SchoolClient(this.store.data.account, { ...this.options, onChange: () => this.store.save() });
  }
  history() { return this.store.data.history.filter(r => r.userId === this.store.data.account?.userId).slice().reverse(); }
  async availability(date, venueId) {
    const ctx = await this.client().newContext(date, venueId);
    for (const [id, old] of this.contexts) if (Date.now() - old.created > 1200000) this.contexts.delete(id);
    if (this.contexts.size >= 20) this.contexts.delete(this.contexts.keys().next().value);
    this.contexts.set(ctx.id, ctx);
    return { contextId: ctx.id, date, venue: ctx.venue, slots: ctx.slots, notice: ctx.notice, groups: GROUPS, queriedAt: new Date().toISOString() };
  }
  async submit(input) {
    must(input.noticeAccepted === true, '请先阅读并确认场馆使用须知。');
    const ctx = this.contexts.get(input.contextId);
    must(ctx && !ctx.used && Date.now() - ctx.created < 1200000 && ctx.userId === this.store.data.account?.userId,
      '时段查询已失效或已使用，请重新查询。', 409);
    validDate(ctx.date);
    const client = this.client(); const a = client.account;
    const selected = ctx.slots.find(s => s.id === input.slotId && s.available);
    must(selected, '请选择一个可用时段。');
    const phone = String(input.phone || a.phone || '').trim(); must(/^1[3-9]\d{9}$/.test(phone), '请填写有效的 11 位手机号。');
    const duplicate = this.history().find(r => r.date === ctx.date && r.venueId === ctx.venue.id &&
      (r.group !== 'other' && r.group === selected.group || r.start === selected.start) && r.state !== 'preflight_failed');
    must(!duplicate, '这个大时段已有提交记录，请先到“GymBook · 记录”核对。', 409, 'DUPLICATE');
    await client.session(); await client.checkLimit(ctx);
    const current = await client.slots(ctx);
    must(current.some(s => s.id === selected.id && s.start === selected.start && s.end === selected.end && s.available),
      '这个时间点已不可用，请刷新后重新选择。', 409, 'SLOT_TAKEN');
    const approval = await client.nextApproval(ctx);
    const apply = ctx.params.processApplyInfo;
    const department = ctx.init.dwxx?.find(d => String(d.dm) === String(apply.sqdxsszz)) || ctx.init.dwxx?.[0];
    must(department?.dm, '未找到申请单位信息，请重新查询。', 502);
    // Re-check at the final preflight boundary, including time elapsed during requests.
    must(slotIsFuture(ctx.date, selected.start), '所选预约点已开始或已过期，请重新查询。', 409, 'SLOT_PAST');
    const record = { id: ctx.docUnid, pkid: apply.stsqzjid, userId: a.userId, processId: a.processId,
      venueId: ctx.venue.id, venueName: ctx.venue.name, date: ctx.date, start: selected.start, end: selected.end,
      group: selected.group, state: 'saving', stage: 'saveHdcdsq', createdAt: new Date().toISOString(), source: 'loon',
      message: '正在保存场地申请。' };
    this.store.data.history.push(record); this.store.save(); ctx.used = true;
    try {
      const business = { dwid: String(department.dm), fzrid: a.userId, lxfs: phone, hdmc: '健身', yt: '健身',
        jycdid: ctx.venue.id, kfsjs: `${ctx.date}T04:00:00.000Z`, pkid: record.pkid, cjr: a.userId,
        lcslid: record.id, sfjyqc: '0', dwmc: department.mc,
        cdjysjdDTO: [{ kssj: `${ctx.date} ${selected.start}`, jssj: `${ctx.date} ${selected.end}` }], jyqcDTO: null };
      await client.call(ROOT + 'api/yl-ground-facilities/openapi/saveHdcdsq', { method: 'POST', body: business });
      record.state = 'form_saved'; record.stage = 'dynamicSave'; this.store.save();
      await client.call(ROOT + 'api/sm-dynamic-form/openapi/dynamic/save/all', { method: 'POST', body: {
        onedto: [], manydto: [], rwid: ctx.params.rwid ?? null, userId: a.userId, jdid: ctx.params.jdInfo.jdid, lcslid: record.id } });
      record.state = 'submitting'; record.stage = 'saveProcessInfo'; this.store.save();
      const res = await client.call(ROOT + 'api/sm-bpm-expansion/processdefine/saveProcessInfo', { method: 'POST', body: {
        bpmApplyInfo: { docUnid: record.id, processId: a.processId, nextNodeId: approval.node, nextUserList: approval.users,
          appId: ctx.form.appId || 'xgxt', currentNodeId: ctx.form.currentNodeId, currentNodeName: ctx.form.currentNodeName,
          isNewDocFlag: 'true', isFirstNodeFlag: ctx.form.isFirstNodeFlag, WF_CopyUserList: '', copyUserId: '',
          actionId: 'EndUserTask', auditTogether: '0', remarkSign: '' }, processApplyInfo: apply, isNewDocFlag: 'true', spzt: '1' } });
      if (res.data?.code !== 0) throw schoolError(plainText(res.data?.msg) || '审批流程提交未确认成功。', 502, 'WORKFLOW_REJECTED');
      record.receipt = { status: lastRequest?.status, code: res.code, businessCode: res.data.code,
        message: redactText(plainText(res.data.msg || res.message || '')), receivedAt: new Date().toISOString() };
      record.state = 'submitted'; record.stage = 'submitted'; record.message = `申请已提交，进入${approval.name || '审批环节'}。`;
      this.store.save();
    } catch (error) {
      record.state = 'uncertain'; record.message = `提交中断（${record.stage}）：${error.message} 请先核对学校记录。`;
      record.diagnostic = problem(error, { phase: '提交中断 · ' + diagnosticPhase });
      this.store.save(); return { record, needsReview: true };
    }
    try { record.verification = await client.verifyRecord(record); } catch (error) {
      record.verification = { checkedAt: new Date().toISOString(), message: `接口已受理，状态核对失败：${error.message}`,
        diagnostic: problem(error, { phase: '提交后核对 · ' + diagnosticPhase }) };
    }
    this.store.save(); return { record, needsReview: false };
  }
}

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

// Observe a successful booking-page response. Never modify traffic or submit here.
function captureCookie() {
  const captureLog = message => emitLog(`[GymBook v${VERSION}] COOKIE_CAPTURE | ${message}`);
  let notify = true;
  try {
    const request = typeof $request === 'undefined' ? null : $request;
    const response = typeof $response === 'undefined' ? null : $response;
    const matched = String(request?.url || '').match(/^https:\/\/xg\.swfu\.edu\.cn\/ydxg\/api\/yl-ground-facilities\/openapi\/([A-Za-z0-9_-]+)\/getInitDataSource(?:\?[^#]*)?$/);
    if (!matched || !response) { captureLog('SKIP：不是预约页面初始化响应。'); return; }
    if (Number(response.status) !== 200) { captureLog('SKIP：学校 HTTP 响应未成功，保留原 Cookie。'); return; }
    let json;
    try { json = JSON.parse(response.body); }
    catch { captureLog('SKIP：学校未返回 JSON，保留原 Cookie。'); return; }
    if (Number(json?.code) !== 200 || json?.meta?.success === false || !Array.isArray(json?.data?.jycdxx)) {
      captureLog('SKIP：未确认预约页面加载成功，保留原 Cookie。'); return;
    }
    const headers = request.headers || {};
    const cookieHeader = Object.keys(headers).filter(k => k.toLowerCase() === 'cookie')
      .flatMap(k => [].concat(headers[k])).join('; ');
    rememberSecret(cookieHeader);
    // Start from THIS request only: never combine a new account with an old cookie.
    const cookies = {};
    for (const name of ['sid', 'BPM_SID']) {
      const value = parseCookieHeader(cookieHeader)[name];
      if (value) { cookies[name] = value; rememberSecret(value); }
    }
    // Apply rotation/deletion cookies returned by this same successful response.
    for (const raw of splitSetCookie(response.headers || {})) {
      const pair = raw.split(';')[0];
      const at = pair.indexOf('=');
      const name = pair.slice(0, at);
      if (/max-age=0(?:;|$)/i.test(raw)) delete cookies[name];
      else cookies[name] = pair.slice(at + 1);
    }
    const cookie = ['sid', 'BPM_SID'].filter(k => cookies[k]).map(k => k + '=' + cookies[k]).join('; ');
    if (!cookie) { captureLog('SKIP：未获取到 sid / BPM_SID，保留原 Cookie。'); return; }
    const account = parseCredentials({ credentials: cookie });
    const sourceCookies = JSON.stringify(account.cookies);
    const stored = readJSON(SETTINGS_KEY, {});
    must(stored && typeof stored === 'object' && !Array.isArray(stored), '本机配置格式异常，未覆盖原配置。');
    notify = stored.notify !== false && stored.notify !== 'false';
    let cached;
    try { cached = readJSON(PREFIX + 'session', null); } catch { cached = null; }
    const sameSession = cached?.sourceCookies === sourceCookies && cached.userId === matched[1] &&
      ['sid', 'BPM_SID'].every(k => cached.cookies?.[k] === account.cookies[k]);
    if (stored.cookie === cookie && sameSession) { captureLog('UNCHANGED：本机 Cookie 已是当前值。'); return; }
    // Write the matching session first. If settings fail, a different source cannot use it.
    writeJSON(PREFIX + 'session', { sourceCookies, cookies: account.cookies, userId: matched[1] });
    writeJSON(SETTINGS_KEY, { ...stored, cookie, captureRevision: randomUUID(), capturedAt: new Date().toISOString() });
    captureLog(`SAVED：已自动更新；sid=${!!account.cookies.sid}，BPM_SID=${!!account.cookies.BPM_SID}；本次未提交预约。`);
    if (notify && typeof $notification !== 'undefined') {
      try { $notification.post('GymBook', 'Cookie 已自动更新', '已从预约页面保存登录信息，订阅任务会自动使用。本次只更新 Cookie。'); }
      catch { captureLog('通知发送失败，Cookie 已保存；可运行查询确认。'); }
    }
  } catch (error) {
    // Never echo intercepted traffic, credentials, or parser input in diagnostics.
    captureLog('ERROR：自动保存失败，请检查本机存储和 Cookie 格式；预约页面继续正常加载。');
    if (notify && typeof $notification !== 'undefined') {
      try { $notification.post('GymBook', 'Cookie 自动保存失败', '请查看该脚本运行日志，或用 setup 参数手动更新。'); } catch { /* Pass traffic through. */ }
    }
  } finally {
    done = true;
    $done({});
  }
}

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

})();
