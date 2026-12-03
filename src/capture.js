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
