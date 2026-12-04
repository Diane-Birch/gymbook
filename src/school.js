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
