import { canAct } from './state.mjs';
import { dayNumber, object, progress } from './domain/common.mjs';
import { computeBaselineDiffs } from './domain/baseline.mjs';
import { customSelect, disclosurePanel } from './select-control.mjs';

export const esc = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export const button = (label, type, payload = {}, enabled = true, style = 'button-secondary') =>
  '<button type="button" class="button ' + style + '" data-action="' + type + '" data-payload="' + esc(JSON.stringify(payload)) + '"' + (enabled ? '' : ' disabled') + '>' + esc(label) + '</button>';
const badge = (label, tone = 'neutral') => '<span class="badge badge-' + tone + '">' + esc(label) + '</span>';
const field = (label, name, type = 'text', value = '', placeholder = '') =>
  '<label class="form-label"><span class="form-label-text">' + esc(label) + '</span><input aria-label="' + esc(label) + '" name="' + name + '" type="' + type + '" value="' + esc(value) + '"' + (placeholder ? ' placeholder="' + esc(placeholder) + '"' : '') + '></label>';
const select = (label, name, options, value = '', extraAttrs = '', allowEmpty = true, id = undefined) =>
  customSelect({ label, name, options, value, extraAttrs, allowEmpty, id });
const hidden = (name, value) => '<input type="hidden" name="' + name + '" value="' + esc(value) + '">';
const submit = (label, value = '') => '<button class="button button-primary" type="submit" value="' + value + '">' + esc(label) + '</button>';
const checked = (value) => value ? ' checked' : '';
const confirm = (name, label, value) => '<label class="confirm-line"><input type="checkbox" name="' + name + '"' + checked(value) + '><span>' + esc(label) + '</span></label>';
const choices = (items, selected = [], name = 'itemIds') => '<div class="choice-list">' + items.map((item) =>
  '<label class="choice"><input type="checkbox" name="' + name + '" value="' + esc(item.id) + '"' + checked(selected.includes(item.id)) + '><span><strong>' + esc(item.name) + '</strong><small class="code-text">' + esc(item.id) + '</small></span></label>').join('') + '</div>';
const card = (title, body, extra = '') => '<section class="data-panel case-panel ' + extra + '"><h4' + (extra === 'review-current' ? ' tabindex="-1"' : '') + '>' + esc(title) + '</h4>' + body + '</section>';
const empty = (text) => '<p class="empty-state">' + esc(text) + '</p>';
const feedbackSlot = (key) => '<div data-feedback="' + key + '"></div>';
const form = (state, key, type, title, body) => '<form class="data-panel case-panel" data-form="' + key + '" data-type="' + type + '" aria-label="' + esc(title) + '" novalidate><fieldset' + (canAct(state, type) ? '' : ' disabled') + '><legend tabindex="-1">' + esc(title) + '</legend>' + body + '</fieldset></form>';
const history = (state, id, title, body) => disclosurePanel({ id, title, body, expanded: state.ui.disclosures?.[id] === true, extraClass: 'history-panel' });
const status = (item) => ({ ready: '待接收', exception: '异常留证', received: '已接收', at_lab: '在检测方', returned: '已回计量室 · 待领取', picked_up: item.destination === 'direct' ? '已领取 · 检测单位直领' : '已领取 · 计量室领取' })[item.physical] || '现场校验';
const physicalRows = (items) => '<div class="object-list">' + items.map((item) => '<div class="object-row" data-object-id="' + esc(item.id) + '"><div><strong>' + esc(item.name) + '</strong><small class="code-text">' + esc(item.id) + '</small></div>' + badge(status(item), item.physical === 'exception' ? 'warning' : item.physical === 'picked_up' ? 'success' : 'neutral') + '<small>' + (item.result ? '结果：' + (item.result.value === 'pass' ? '合格' : '不合格') : '结果待登记') + ' · ' + (item.certificateConfirmed ? '证书已确认' : '证书待复核') + '</small></div>').join('') + '</div>';
const metrics = (entries) => '<div class="metric-row metric-row-four">' + entries.map(([label, value, note, tone]) => '<article' + (tone ? ' class="metric-' + tone + '"' : '') + '><span>' + esc(label) + '</span><strong class="tabular">' + esc(value) + '</strong><small>' + esc(note || '') + '</small></article>').join('') + '</div>';
const rule = (title, body) => '<div class="rule-callout"><span class="rule-index">规则</span><div><strong>' + esc(title) + '</strong><p>' + esc(body) + '</p></div></div>';
const roleHint = (state) => state.activeRole === 'metrology' ? '' : '<div class="role-hint"><span>确认与登记由计量管理员完成。当前视角保留对象和已填写内容。</span>' + button('切换计量管理员', 'setRole', { role: 'metrology' }) + '</div>';

const LOCK_ICON = '<svg class="ui-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><rect x="3" y="7" width="10" height="7" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.3 7V5a2.7 2.7 0 015.4 0v2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

function evidenceControls(state, source, sourceId) {
  return '<div class="inline-actions">' +
    button('载入合成证书', 'loadEvidence', { source, sourceId }, canAct(state, 'loadEvidence')) +
    button('进入连续复核', 'setScenario', { scenario: 'certificate' }) + '</div>';
}

function executionForm(state, source, sourceId, items) {
  const candidates = items.filter((item) => !item.result && (item.track !== 'onsite' || item.visitId));
  if (!candidates.length) return '';
  const saved = state.ui.forms.execution || {};
  const values = saved.sourceId === sourceId ? saved : {};
  return form(state, 'execution', 'recordExecution', '登记实际校验结果',
    hidden('source', source) + hidden('sourceId', sourceId) +
    choices(candidates, values.itemIds || []) + '<div class="form-grid">' +
    field('实际校验日期', 'date', 'date', values.date ?? state.data.meta.referenceDate) +
    select('校验结论', 'result', [{ id: 'pass', label: '合格' }, { id: 'fail', label: '不合格' }], values.result, '', true, 'cs-exec-result-' + sourceId) + '</div>' +
    confirm('humanConfirmed', '我确认所选设备已实际完成校验（合成演示事实）', values.humanConfirmed) +
    feedbackSlot('execution') + submit('确认登记结果'));
}

export function renderIntake(state) {
  const items = state.objects.filter((item) => item.source === 'intake');
  return metrics([
    ['本次实物', items.length, '同一明细源'],
    ['待接收', items.filter((item) => item.physical === 'ready').length],
    ['逐台异常', items.filter((item) => item.physical === 'exception').length, '', 'warning'],
    ['已形成送出', items.filter((item) => item.roundId).length],
  ]) +
    rule('同一份明细，贯通收件与在检', '正常设备继续接收；每次送出形成新轮次，后续取回不会回退已发生的送出事实。') +
    roleHint(state) + card('现场接收清单', physicalRows(items) +
    '<div class="inline-actions">' + items.filter((item) => ['ready', 'exception'].includes(item.physical)).map((item) => button((item.physical === 'exception' ? '解除异常：' : '标记异常：') + item.name, 'markException', { itemId: item.id, exception: item.physical !== 'exception' }, canAct(state, 'markException'), 'text-button')).join('') + '</div>' +
    '<div class="inline-actions">' +
    button('接收正常设备', 'receive', {}, canAct(state, 'receive') && items.some((item) => item.physical === 'ready'), 'button-primary') +
    button('形成送出轮次', 'send', {}, canAct(state, 'send') && items.some((item) => item.physical === 'received')) +
    button('查看在检轮次', 'setScenario', { scenario: 'lab' }) + '</div>');
}

export function renderLab(state) {
  const rounds = state.labRecords;
  const atLab = rounds.filter((round) => round.itemIds.some((id) => object(state, id).physical === 'at_lab'));
  const current = rounds.find((round) => round.id === state.ui.roundId);
  const items = current.itemIds.map((id) => object(state, id));
  return metrics([
    ['当前在检轮次', atLab.length],
    ['当前在检设备', state.objects.filter((item) => item.physical === 'at_lab').length],
    ['首次提醒阈值', '45 天', '44 天不提醒'],
    ['结果未知', atLab.filter((round) => round.reminderStatus === 'unknown').length, '停发防重', 'danger'],
  ]) +
    rule('44 天不提醒，45 天首次提醒，未知结果停发', '天数依据固定演示日期计算；全部取走后，该轮次不再触发未发送提醒。') +
    '<div class="round-grid">' + rounds.map((round) => {
      const remaining = round.itemIds.filter((id) => object(state, id).physical === 'at_lab').length;
      const days = dayNumber(state.data.meta.referenceDate) - dayNumber(round.sentOn);
      return '<article class="round-card' + (round.id === current.id ? ' is-selected' : '') + '" data-round-id="' + esc(round.id) + '"><div><strong class="tabular">' + days + '<small> 天</small></strong>' + badge(remaining ? '在检 ' + remaining + ' 台' : '已全部取走', remaining ? 'neutral' : 'success') + '</div><h4 class="code-text">' + esc(round.id) + '</h4><p>' + esc(round.lab) + '<br>' + esc(round.sentOn) + ' 送出 · 共 ' + round.itemIds.length + ' 台</p><p>' + esc(({ unknown: '结果未知 · 停止重发', sent: '首次提醒已记录', due: '首次提醒待记录', not_due: '尚未达到阈值' })[round.reminderStatus]) + '</p><div class="inline-actions">' +
        button('查看此轮次', 'setContext', { key: 'roundId', value: round.id }) +
        button('记录提醒', 'recordReminder', { recordId: round.id }, canAct(state, 'recordReminder') && remaining > 0) + '</div></article>';
    }).join('') + '</div>' +
    card('当前轮次 · ' + current.id, physicalRows(items) + '<div class="inline-actions">' + button('登记取回或领取', 'setScenario', { scenario: 'returns' }) + '</div>' + evidenceControls(state, 'round', current.id)) +
    roleHint(state) + executionForm(state, 'round', current.id, items);
}

export function renderReturns(state) {
  const round = state.labRecords.find((value) => value.id === state.ui.roundId);
  const items = round.itemIds.map((id) => object(state, id));
  const values = state.ui.forms.returns || {};
  const pickup = state.ui.forms.pickup || {};
  const atLab = items.filter((item) => item.physical === 'at_lab');
  const atRoom = items.filter((item) => item.physical === 'returned');
  const receipts = state.receipts.filter((receipt) => receipt.roundId === round.id);
  const p = progress(items);
  return select('当前送出轮次', 'roundId', state.labRecords.map((value) => ({ id: value.id, label: value.id })), round.id, 'data-context="roundId"', false, 'cs-returns-round') +
    '<div class="compact-metrics">' + metrics([['在检测方', atLab.length], ['计量室待领取', atRoom.length], ['部门已领取', items.filter((item) => item.physical === 'picked_up').length], ['整体闭环', p.closed + ' / ' + p.total]]) + '</div>' + roleHint(state) +
    (atLab.length && atRoom.length ? '<nav class="inline-actions" aria-label="交接任务">' + button('登记取回 · ' + atLab.length + ' 台', 'focusTask', { form: 'returns' }) + button('确认领取 · ' + atRoom.length + ' 台', 'focusTask', { form: 'pickup' }) + '</nav>' : '') +
    '<div class="transfer-tasks">' + (atLab.length ? form(state, 'returns', 'registerReturn', '登记交接',
      '<p class="task-hint">取回 · ' + atLab.length + ' 台仍在检测方。只勾选本次实际交接的设备。</p>' +
      hidden('recordId', round.id) + choices(atLab, values.itemIds || []) +
      '<div class="form-grid">' + select('交接方式', 'destination', [{ id: 'metering', label: '取回计量室 · 待领取' }, { id: 'direct', label: '使用部门在检测单位直领' }], values.destination, '', true, 'cs-returns-dest') +
      field('实际交接时间（北京时间）', 'at', 'datetime-local', values.at ?? state.data.meta.referenceDate + 'T14:00') +
      select('实际领取人（直领或领取必选）', 'receiver', state.data.people.map((value) => ({ id: value })), values.receiver, '', true, 'cs-returns-receiver') +
      select('使用部门（直领或领取必选）', 'department', state.data.departments.map((value) => ({ id: value })), values.department, '', true, 'cs-returns-dept') + '</div>' +
      feedbackSlot('returns') + submit('登记取回')) : '') +
    (atRoom.length ? form(state, 'pickup', 'confirmPickup', '确认计量室领取',
      '<p class="task-hint">领取 · ' + atRoom.length + ' 台已回计量室。无需再选取回方式。</p>' +
      hidden('recordId', round.id) + choices(atRoom, pickup.itemIds || []) +
      field('实际领取时间（北京时间）', 'at', 'datetime-local', pickup.at ?? state.data.meta.referenceDate + 'T14:00') +
      '<div class="form-grid">' + select('实际领取人（直领或领取必选）', 'receiver', state.data.people.map((value) => ({ id: value })), pickup.receiver, '', true, 'cs-pickup-receiver') +
      select('使用部门（直领或领取必选）', 'department', state.data.departments.map((value) => ({ id: value })), pickup.department, '', true, 'cs-pickup-dept') + '</div>' +
      feedbackSlot('pickup') + submit('确认计量室领取')) : '') + '</div>' +
    (!atLab.length && !atRoom.length ? empty('本轮实物已全部领取。仍需核对校验结果和证书，才能完成整体闭环。') : '') +
    rule('选择实际去向，不补造中间交接', '部门直领直接形成领取事实；计量室路线必须另行确认领取。两种方式都不改变证书与结果。') +
    card('所选轮次设备', physicalRows(items)) +
    history(state, 'returns-receipts', '本轮交接记录 · ' + receipts.length + ' 次', receipts.length ? receipts.map((receipt) => '<p><strong class="code-text">' + esc(receipt.id) + '</strong> · ' + receipt.itemIds.length + ' 台 · ' + esc(({ metering: '取回计量室', direct: '检测单位直领', pickup: '计量室领取' })[receipt.destination]) + '<br><small class="tabular">' + esc(receipt.at.replace('T', ' ')) + ' ' + esc(receipt.receiver || '') + ' ' + esc(receipt.department || '') + '</small></p>').join('') : empty('暂无交接记录，选择设备与去向后登记。')) +
    '<div class="inline-actions">' + button('返回在检跟进', 'setScenario', { scenario: 'lab' }) + '</div>' + evidenceControls(state, 'round', round.id);
}

export function renderWeekly(state) {
  const week = state.weekly;
  const items = week.scopeIds.map((id) => object(state, id));
  const p = progress(items);
  const closed = week.published && p.total > 0 && p.closed === p.total;
  const groups = state.data.weekly.groups.filter((group) => week.groupIds.includes(group.id));
  const draft = state.ui.forms.weekly || {};
  const proposal = state.ui.forms.proposal || {};
  const attendance = state.ui.forms.attendance || {};
  const boundary = rule('报送、预约、到场、结果与证书分别计数', '这一分支是现场校验，不创建收件、送出或领取记录。只有结果与证书都确认，周单才闭环。');
  let html = '<div class="task-summary"><h4 class="code-text">周单 · ' + esc(week.id) + '</h4>' + badge(closed ? '已闭环 · 只读' : week.published ? '已发布 · 范围冻结' : week.created ? '草稿待发布' : '尚未建立', closed ? 'success' : week.published ? 'info' : 'neutral') + '<p>' + esc(state.data.weekly.lab) + ' · 报送周 ' + esc(state.data.weekly.week) + '</p>' + (week.published ? '<p class="tabular">正式预约 ' + week.appointments.length + ' / ' + groups.length + ' 组 · 到场记录 ' + week.visits.length + ' 次。预约不等于到场。</p>' : '<p>从 ' + state.data.weekly.groups.length + ' 个预置计划组开始；发布后冻结范围。</p>') + '</div>';
  if (!week.published) {
    return html + roleHint(state) + form(state, 'weekly', 'createWeekly', '从计划组建立周单',
      choices(state.data.weekly.groups, draft.groupIds || week.groupIds, 'groupIds') +
      feedbackSlot('weekly') + '<div class="inline-actions">' + submit(week.created ? '更新草稿范围' : '建立周单草稿') + button('发布并冻结范围', 'publishWeekly', {}, canAct(state, 'publishWeekly') && week.created) + '</div>') + boundary;
  }
  const proposalRow = (value) => '<div class="proposal"><strong>' + esc(groups.find((group) => group.id === value.groupId).name) + ' · v' + value.version + '</strong> ' + badge(({ pending: '待确认', accepted: '已接受', rejected: '已拒绝', superseded: '已替代' })[value.status], value.status === 'accepted' ? 'success' : value.status === 'pending' ? 'warning' : 'neutral') + '<p class="tabular">' + esc(value.start.replace('T', ' ')) + ' — ' + esc(value.end.slice(11)) + '</p><p>' + esc(value.reason) + '</p><small class="code-text">' + esc(value.id) + '</small>' + (value.status === 'pending' && !closed ? '<p class="task-hint">接受前，原有正式预约继续有效。</p><div class="inline-actions">' + button('接受此建议', 'decideSchedule', { proposalId: value.id, decision: 'accepted' }, canAct(state, 'decideSchedule'), 'button-primary') + button('拒绝此建议', 'decideSchedule', { proposalId: value.id, decision: 'rejected' }, canAct(state, 'decideSchedule')) + '</div>' : '') + '</div>';
  const pending = week.proposals.filter((value) => value.status === 'pending');
  const past = week.proposals.filter((value) => value.status !== 'pending');
  if (pending.length) html += card('待确认排期建议 · ' + pending.length + ' 条', pending.map(proposalRow).join(''), 'pending-proposals');
  if (!closed) {
    const availableGroups = groups.filter((group) => items.some((item) => item.groupId === group.id && !item.visitId));
    if (availableGroups.length && state.activeRole === 'lab') html += form(state, 'proposal', 'proposeSchedule', '提出排期或改期建议',
        select('计划组', 'groupId', availableGroups, proposal.groupId, '', true, 'cs-proposal-group') + '<div class="form-grid">' +
        field('建议开始（北京时间）', 'start', 'datetime-local', proposal.start ?? state.data.meta.referenceDate + 'T09:00') +
        field('建议结束（北京时间）', 'end', 'datetime-local', proposal.end ?? state.data.meta.referenceDate + 'T11:00') + '</div>' +
        field('改期原因（已有预约时必填）', 'reason', 'text', proposal.reason) + feedbackSlot('proposal') + submit('提交排期建议'));
    for (const appointment of state.activeRole === 'metrology' ? week.appointments : []) {
      const candidates = items.filter((item) => item.groupId === appointment.groupId && !item.visitId);
      if (!candidates.length) continue;
      const saved = attendance.appointmentId === appointment.id ? attendance : {};
      html += form(state, 'attendance', 'registerAttendance', '核对实际到场 · ' + groups.find((group) => group.id === appointment.groupId).name,
        '<p class="task-hint tabular">正式预约 ' + esc(appointment.start.replace('T', ' ')) + ' — ' + esc(appointment.end.slice(11)) + ' · 尚有 ' + candidates.length + ' 台未到场</p>' +
        hidden('appointmentId', appointment.id) + choices(candidates, saved.itemIds || []) +
        field('实际到场时间（北京时间）', 'at', 'datetime-local', saved.at ?? state.data.meta.referenceDate + 'T10:00') + feedbackSlot('attendance-' + appointment.id) + submit('确认本次到场'));
    }
    if (state.activeRole === 'metrology') html += executionForm(state, 'weekly', week.id, items);
    if (p.executed) html += evidenceControls(state, 'weekly', week.id);
    if (state.activeRole !== 'metrology') html += roleHint(state);
    if (availableGroups.length && state.activeRole !== 'lab') html += '<div class="role-hint"><span>排期或改期由检测方提出，已确认预约继续有效。</span>' + button('切换检测方提交建议', 'setRole', { role: 'lab' }) + '</div>';
  }
  html += '<div class="compact-metrics">' + metrics([['冻结参考范围', p.total], ['已核对到场', items.filter((item) => item.visitId).length], ['结果已登记', p.executed], ['证书已确认', p.certified]]) + '</div>';
  html += card('正式预约', week.appointments.length ? week.appointments.map((appointment) => '<div class="appointment"><strong>' + esc(groups.find((group) => group.id === appointment.groupId).name) + '</strong><p class="tabular">' + esc(appointment.start.replace('T', ' ')) + ' — ' + esc(appointment.end.slice(11)) + '</p><small class="code-text">' + esc(appointment.id) + '</small></div>').join('') : empty('暂无正式预约。检测方先提交建议，管理员再确认。'));
  html += card('逐台事实与到场记录', '<div class="object-list">' + items.map((item) => '<div class="object-row"><div><strong>' + esc(item.name) + '</strong><small class="code-text">' + esc(item.visitId || '尚未核对到场') + '</small></div>' + badge(item.result ? '结果已登记' : '结果待登记', item.result ? 'info' : 'neutral') + badge(item.certificateConfirmed ? '证书已确认' : '证书待复核', item.certificateConfirmed ? 'success' : 'neutral') + '</div>').join('') + '</div>');
  return html + history(state, 'weekly-proposals', '已处理排期版本 · ' + past.length + ' 条', past.length ? past.map(proposalRow).join('') : empty('暂无已处理版本。待确认建议始终显示在工作区前面。')) + boundary;
}

export function renderCertificate(state) {
  const selected = state.certificates.find((certificate) => certificate.id === state.ui.certificateId);
  const pending = state.certificates.filter((certificate) => certificate.status !== 'confirmed');
  const certificateStatus = (certificate) => certificate.status === 'confirmed' ? '已确认' : certificate.status === 'linked' ? '仅关联' : certificate.skipped ? '已跳过' : '待复核';
  const switcher = '<div class="review-toolbar">' + select('当前证书 · 可切换查看', 'certificateId', state.certificates.map((certificate) => ({ id: certificate.id, label: certificate.id + ' · ' + certificateStatus(certificate) })), selected?.id, 'data-certificate-select', false, 'cs-certificate-id') + '<p class="tabular">' + pending.length + ' 份未确认 / ' + state.certificates.length + ' 份材料 · 跳过仍保留待办</p></div>';
  const queue = card('证书处理队列', '<p class="tabular">' + pending.length + ' 份未确认 · ' + state.certificates.filter((certificate) => certificate.status === 'confirmed').length + ' 份已确认</p><div class="certificate-queue">' +
    state.certificates.map((certificate) => '<button type="button" data-action="selectCertificate" data-payload="' + esc(JSON.stringify({ certificateId: certificate.id })) + '" aria-pressed="' + (certificate.id === selected?.id) + '"><span><strong class="code-text">' + esc(certificate.id) + '</strong><small>' + esc(certificate.name) + '</small></span>' + badge(certificate.status === 'confirmed' ? '已确认' : certificate.status === 'linked' ? '仅关联' : certificate.skipped ? '已跳过' : '待复核', certificate.status === 'confirmed' ? 'success' : certificate.status === 'linked' ? 'info' : 'neutral') + '</button>').join('') + '</div>');
  let detail;
  if (!selected) detail = card('本轮队列已处理完', feedbackSlot('review-start') + empty('已跳过或仅关联的证书仍未关闭。从上方选择证书可继续核对；刷新会恢复初始演示。'), 'review-current');
  else {
    const candidate = selected.candidates.find((value) => value.id === selected.draft.candidateId);
    const payload = { certificateId: selected.id, candidateId: candidate.id };
    const editable = canAct(state, 'confirmCertificate') && selected.status !== 'confirmed';
    detail = card('复核工作区 · ' + selected.id,
      feedbackSlot('review-start') + '<p class="task-hint">' + esc(selected.name) + ' · ' + certificateStatus(selected) + '</p>' +
      '<div class="certificate-summary"><div><span>校验日期</span><strong class="tabular">' + esc(selected.calibrationDate) + '</strong></div><div><span>证书结论</span><strong>' + (selected.result === 'pass' ? '合格' : '不合格') + '</strong></div><div><span>来源</span><strong>' + esc(({ weekly: '周报检', round: '实物外送', independent: '独立归档' })[selected.source]) + '</strong></div><div><span>证据状态</span><strong>' + (selected.evidenceComplete ? '合成证据齐备' : '证据缺失') + '</strong></div></div>' +
      '<p class="muted">仅展示合成结构化材料，不加载真实 PDF。高分不能代替人工确认。</p>' +
      '<div class="candidate-list">' + selected.candidates.map((value) => '<button type="button" data-action="selectCandidate" data-payload="' + esc(JSON.stringify({ certificateId: selected.id, candidateId: value.id })) + '" aria-pressed="' + (candidate.id === value.id) + '"><span class="score score-' + (value.criticalConflict ? 'low' : 'high') + ' tabular">' + value.score + '</span><span><strong>' + esc(value.name) + '</strong><small class="code-text">' + esc(value.id) + '</small></span></button>').join('') + '</div>' +
      '<div class="reason-grid"><div><strong>匹配依据</strong><ul>' + candidate.reasons.map((value) => '<li>' + esc(value) + '</li>').join('') + '</ul></div><div><strong>冲突与缺口</strong><ul class="conflict-list">' + [...candidate.conflicts, ...(!selected.evidenceComplete ? ['证书材料不完整'] : [])].map((value) => '<li>' + esc(value) + '</li>').join('') + '</ul>' + (!candidate.conflicts.length && selected.evidenceComplete ? '<p>没有关键冲突</p>' : '') + '</div></div>' +
      (selected.assessment?.candidateId === candidate.id ? '<p class="match-result">' + badge(selected.assessment.passed ? '匹配检查通过 · 等待人工确认' : '检查未通过 · 保留待办', selected.assessment.passed ? 'success' : 'warning') + '</p>' : '') +
      (selected.status !== 'pending' ? '<p class="outcome outcome-success">已保存：' + (selected.status === 'confirmed' ? '人工复核确认' : '仅确认关联，结果尚未确认') + '。候选切换不会覆盖此事实。</p>' : '') +
      '<label class="form-label"><span class="form-label-text">复核备注（仅保存在本页）</span><textarea data-cert-field="note" rows="2"' + (editable ? '' : ' disabled') + '>' + esc(selected.draft.note) + '</textarea></label>' +
      '<label class="confirm-line"><input type="checkbox" data-cert-field="humanConfirmed"' + checked(selected.draft.humanConfirmed) + (editable ? '' : ' disabled') + '><span>我已人工核对日期、结论与证据（合成演示）</span></label>' +
      '<p class="action-context">当前处理：' + esc(selected.id) + '</p><p id="review-next-step" class="task-hint"></p>' + feedbackSlot('review-actions') +
      '<div class="inline-actions review-actions">' + button('执行匹配检查', 'checkMatch', payload, editable) +
      button('仅确认关联', 'confirmLink', payload, editable) +
      button('确认复核并推进结果', 'confirmCertificate', payload, editable, 'button-primary') +
      button('跳过，保留待办', 'skipCertificate', { certificateId: selected.id }, canAct(state, 'skipCertificate') && selected.status !== 'confirmed') + '</div>' +
      (selected.source !== 'independent' ? '<div class="inline-actions">' + button('返回来源' + (selected.source === 'weekly' ? '周单' : '轮次'), 'openSource', { source: selected.source, sourceId: selected.sourceId }) + '</div>' : ''), 'review-current');
  }
  return switcher + roleHint(state) + '<div class="review-layout">' + detail + queue + '</div>' + rule('检查、关联、确认是三个不同的动作', '成功后进入下一份；失败保留输入，跳过不关闭待办。证书确认不等于实物已经领取。');
}

export function renderTriage(state) {
  const green = state.triage.samples.find((item) => item.lane === 'green');
  const amber = state.triage.samples.find((item) => item.lane === 'amber');
  const purple = state.triage.samples.find((item) => item.lane === 'purple');
  const canEdit = state.activeRole === 'metrology';
  const diffs = computeBaselineDiffs(state);

  const greenCard = '<article class="triage-card triage-green" data-triage-lane="green">'
    + '<div class="triage-head">'
    + badge('绿灯 · 秒扫直通', 'success')
    + badge(green.status === 'synced' ? '已同步至活台账' : '待一键更新', green.status === 'synced' ? 'info' : 'neutral')
    + '</div>'
    + '<h4>' + esc(green.deviceName) + '</h4>'
    + '<p class="code-text triage-id">' + esc(green.certNumber) + ' → ' + esc(green.targetId) + '</p>'
    + '<dl class="triage-facts">'
    + '<div><dt>型号拆合比对</dt><dd>' + esc(green.ledgerModel) + ' ↔ ' + esc(green.certModel) + '</dd></div>'
    + '<div><dt>量程语义比对</dt><dd class="semantic-ok">' + esc(green.ledgerRange) + ' ↔ ' + esc(green.certRange) + '<small>' + esc(green.semanticMatch) + '</small></dd></div>'
    + '<div><dt>合证核验</dt><dd>' + esc(green.batchRule) + '</dd></div>'
    + '<div><dt>到期顺延</dt><dd class="tabular">校验日 ' + esc(green.calibratedOn) + ' · 新到期 <strong>' + esc(green.nextValidUntil) + '</strong></dd></div>'
    + '</dl>'
    + (green.status === 'synced'
      ? '<p class="triage-state-note triage-state-ok">已写入校验记录并联动更新「双层台账 → 现行活台账」到期日；年初底板冻结未动。重复点击保持幂等。</p>'
      : '<p class="triage-state-note">无 L1 质量硬伤且量程单位语义一致，允许直接顺延现行活台账到期日（绝不触碰年初只读底板）。</p>')
    + '<div class="inline-actions">'
    + button(green.status === 'synced' ? '再次确认（幂等防重）' : '一键更新活台账', 'applyGreenTriage', { sampleId: green.id }, canEdit, 'button-primary')
    + (green.status === 'synced' ? button('查看双层台账变动', 'openBaselineDiff', {}) : '')
    + '</div>'
    + '</article>';

  const amberArchiveBody = '<div class="archive-diff-list">'
    + amber.archiveDiff.fields.map((change) => '<div class="archive-diff-row"><span>' + esc(change.field) + '</span><span class="diff-before">' + esc(change.before) + '</span><span class="diff-arrow" aria-hidden="true">→</span><span class="diff-after">' + esc(change.after) + '</span></div>').join('')
    + '</div>'
    + '<p class="task-hint">仅同步静态档案字段至活台账（有效期不变），<strong>绝不核销上方 L1 硬伤</strong>。</p>'
    + '<div class="inline-actions">'
    + button(amber.archiveDiff.synced ? '档案已同步（硬伤仍锁死）' : '独立同步静态档案', 'syncAmberArchive', { sampleId: amber.id }, canEdit)
    + '</div>';

  const amberCard = '<article class="triage-card triage-amber" data-triage-lane="amber">'
    + '<div class="triage-head">'
    + badge('黄灯 · 硬伤 / 抬头拦停', 'warning')
    + badge('存在硬伤 · 禁直出', 'danger')
    + '</div>'
    + '<h4>' + esc(amber.deviceName) + '</h4>'
    + '<p class="code-text triage-id">' + esc(amber.certNumber) + ' → ' + esc(amber.targetId) + '</p>'
    + '<div class="defect-box" role="alert">'
    + '<strong>' + LOCK_ICON + ' L1 硬伤锁定（严禁直出入账）</strong>'
    + '<ul>' + amber.hardDefects.map((defect) => '<li>' + esc(defect) + '</li>').join('') + '</ul>'
    + '</div>'
    + (amber.archiveDiff.synced
      ? '<p class="triage-state-note triage-state-warn">静态档案已同步 · L1 硬伤仍锁死：有效期未变，尝试直出入账仍会被拦截。</p>'
      : '<p class="triage-state-note">将非致命静态档案差异与 L1 质量硬伤物理隔离，防止误把“档案同步”当作“硬伤核销”。</p>')
    + '<div class="inline-actions">'
    + button('尝试直出入账', 'attemptAmberDirectSync', { sampleId: amber.id }, canEdit, 'button-danger-outline')
    + '</div>'
    + disclosurePanel({
      id: 'amber-archive-diff',
      title: '静态档案差异（' + (amber.archiveDiff.synced ? '已独立同步 · 硬伤未消' : '按需展开 · 不核销硬伤') + '）',
      body: amberArchiveBody,
      expanded: state.ui.disclosures?.['amber-archive-diff'] === true,
      extraClass: 'nested-disclosure',
    })
    + '</article>';

  const purpleExtracted = purple.status === 'manual_review'
    ? '<dl class="triage-facts vision-extracted">'
      + '<div><dt>内页证号</dt><dd class="code-text">' + esc(purple.certNumber) + '</dd></div>'
      + '<div><dt>型号 / 量程</dt><dd>' + esc(purple.certModel) + ' · ' + esc(purple.certRange) + '</dd></div>'
      + '<div><dt>校验日期</dt><dd class="tabular">' + esc(purple.calibratedOn) + '</dd></div>'
      + '<div><dt>提取结论</dt><dd>' + esc(purple.resultLabel) + '</dd></div>'
      + '</dl>'
      + '<p class="triage-state-note triage-state-purple">' + esc(purple.visionState.extracted.note) + '</p>'
    : '<dl class="triage-facts">'
      + '<div><dt>文本层状态</dt><dd>首页扫不出（0% 可解析字符）</dd></div>'
      + '<div><dt>文档特征</dt><dd>' + esc(purple.visionState.pageNote) + '</dd></div>'
      + '<div><dt>AI 角色</dt><dd>退位兜底 · 仅紫灯时按需调用视觉补扫</dd></div>'
      + '</dl>'
      + '<p class="triage-state-note">正常带文字层证书不调用大模型，仅无文字层且含「见内页」多页扫描件时按需出手。</p>';

  const purpleCard = '<article class="triage-card triage-purple" data-triage-lane="purple">'
    + '<div class="triage-head">'
    + badge('紫灯 · AI 视觉救场', 'purple')
    + badge(purple.status === 'manual_review' ? '已转人工核对' : '待视觉补扫', purple.status === 'manual_review' ? 'purple' : 'neutral')
    + '</div>'
    + '<h4>' + esc(purple.deviceName) + '</h4>'
    + '<p class="code-text triage-id">' + esc(purple.certNumber) + ' → ' + esc(purple.targetId) + '</p>'
    + purpleExtracted
    + '<div class="inline-actions">'
    + button(purple.status === 'manual_review' ? '再次核验补扫结果（幂等）' : '模拟 AI 视觉补扫（含内页）', 'runPurpleVisionScan', { sampleId: purple.id }, canEdit, 'button-purple')
    + '</div>'
    + '</article>';

  return metrics([
    ['绿灯直通', green.status === 'synced' ? '已同步' : '1 份待同步', '语义比对一致', 'success'],
    ['黄灯硬伤拦停', '1 份锁死', amber.archiveDiff.synced ? '档案已同步 · 硬伤仍在' : '禁直出入账', 'danger'],
    ['紫灯视觉兜底', purple.status === 'manual_review' ? '已转人工核对' : '1 份待补扫', 'AI 按需出手', 'purple'],
    ['联动活台账差异', diffs.length + ' 项', '可跳转双层台账', 'warning'],
  ])
    + rule('首页秒扫不卡入库，AI 退位兜底，硬伤与档案解耦', '绿灯直连场景 8 活台账并写审计；黄灯同步静态档案绝不核销 L1 硬伤；紫灯补扫后停在人工核对态，不自动入账。')
    + roleHint(state)
    + '<div class="triage-grid">' + greenCard + amberCard + purpleCard + '</div>'
    + '<div class="inline-actions">'
    + button('前往双层台账核对', 'openBaselineDiff', {})
    + button('前往审计闭环检索', 'setScenario', { scenario: 'audit' })
    + '</div>';
}

export function renderBaseline(state) {
  const tab = state.ui.baselineTab || 'live';
  const diffs = computeBaselineDiffs(state);
  const frozenById = new Map(state.baseline.frozen.map((item) => [item.id, item]));
  const canEdit = state.activeRole === 'metrology';
  const transferDraft = state.ui.forms.baselineTransfer || {};
  const addDraft = state.ui.forms.baselineAdd || {};

  const tabBar = '<div class="baseline-tabs" role="tablist" aria-label="双层台账视图切换">'
    + '<button type="button" role="tab" data-action="setBaselineTab" data-payload="' + esc(JSON.stringify({ tab: 'live' })) + '" aria-selected="' + (tab === 'live' ? 'true' : 'false') + '">现行活台账 <span class="tab-count tabular">' + state.baseline.live.length + '</span></button>'
    + '<button type="button" role="tab" data-action="setBaselineTab" data-payload="' + esc(JSON.stringify({ tab: 'frozen' })) + '" aria-selected="' + (tab === 'frozen' ? 'true' : 'false') + '">' + LOCK_ICON + ' 年初原始底板（只读）</button>'
    + '<button type="button" role="tab" data-action="setBaselineTab" data-payload="' + esc(JSON.stringify({ tab: 'diff' })) + '" aria-selected="' + (tab === 'diff' ? 'true' : 'false') + '">⇄ 变动对比 <span class="tab-count tabular">(' + diffs.length + ')</span></button>'
    + '</div>';

  const summary = metrics([
    ['现行活台账', state.baseline.live.length + ' 台', '可吸收调拨与新证'],
    ['年初底板锁定', state.baseline.frozen.length + ' 台', '冻结日 ' + state.baseline.frozenDate],
    ['年内变动项数', diffs.length + ' 项', diffs.length ? '点对比看前后值' : '当前完全一致', diffs.length ? 'warning' : ''],
    ['联动状态', state.triage.samples.find((item) => item.lane === 'green')?.status === 'synced' ? '已含绿灯证' : '待同步绿灯证', '来自场景 7'],
  ]);

  let bodyHtml = '';

  if (tab === 'live') {
    const deviceOptions = state.baseline.live.map((item) => ({ id: item.id, label: item.id + ' · ' + item.name + '（' + item.workshop + '）' }));
    const workshopOptions = state.data.baseline.workshops.map((name) => ({ id: name, label: name }));
    const liveRows = state.baseline.live.map((item) => {
      const base = frozenById.get(item.id);
      const statusBadge = !base
        ? badge('年中新增', 'info')
        : (item.validUntil !== base.validUntil && item.workshop !== base.workshop)
          ? badge('顺延 + 调拨', 'success')
          : item.validUntil !== base.validUntil
            ? badge('到期顺延', 'success')
            : item.workshop !== base.workshop
              ? badge('已调拨', 'warning')
              : (item.location !== base.location || item.manufacturer !== base.manufacturer)
                ? badge('档案已同步', 'purple')
                : badge('与底板一致', 'neutral');
      return '<tr data-live-id="' + esc(item.id) + '">'
        + '<td class="code-text">' + esc(item.id) + '</td>'
        + '<td><strong>' + esc(item.name) + '</strong><small>' + esc(item.model) + ' · ' + esc(item.range) + '</small></td>'
        + '<td>' + esc(item.workshop) + '<small>' + esc(item.location) + '</small></td>'
        + '<td class="tabular">' + esc(item.validUntil) + '<small class="code-text">' + esc(item.lastCertId) + '</small></td>'
        + '<td>' + statusBadge + '</td>'
        + '</tr>';
    }).join('');

    bodyHtml = roleHint(state)
      + '<div class="baseline-actions-grid">'
      + form(state, 'baselineTransfer', 'transferBaselineDevice', '调拨车间（仅写活台账）',
        select('目标设备', 'deviceId', deviceOptions, transferDraft.deviceId, '', true, 'cs-baseline-device')
        + select('调入车间', 'workshop', workshopOptions, transferDraft.workshop, '', true, 'cs-baseline-workshop')
        + feedbackSlot('baselineTransfer')
        + submit('确认调拨'))
      + form(state, 'baselineAdd', 'addBaselineDevice', '新增年中设备（仅写活台账）',
        '<div class="form-grid">'
        + field('设备名称', 'name', 'text', addDraft.name ?? '', '例如：数字微压计')
        + field('型号', 'model', 'text', addDraft.model ?? '', '例如：DM-50')
        + field('测量量程', 'range', 'text', addDraft.range ?? '', '例如：0~50kPa')
        + field('有效期至', 'validUntil', 'date', addDraft.validUntil ?? '2027-06-30')
        + '</div>'
        + select('所属车间', 'workshop', workshopOptions, addDraft.workshop, '', true, 'cs-baseline-add-workshop')
        + feedbackSlot('baselineAdd')
        + submit('登记新增设备'))
      + '</div>'
      + card('现行活台账明细 · ' + state.baseline.live.length + ' 台',
        '<div class="responsive-table"><table class="dense-table"><thead><tr><th>编号</th><th>设备 / 规格</th><th>所属车间 / 位置</th><th>有效期 / 证号</th><th>相对底板</th></tr></thead><tbody>' + liveRows + '</tbody></table></div>');
  } else if (tab === 'frozen') {
    const frozenRows = state.baseline.frozen.map((item) => '<tr data-frozen-id="' + esc(item.id) + '">'
      + '<td class="code-text">' + esc(item.id) + '</td>'
      + '<td><strong>' + esc(item.name) + '</strong><small>' + esc(item.model) + ' · ' + esc(item.range) + '</small></td>'
      + '<td>' + esc(item.workshop) + '<small>' + esc(item.location) + '</small></td>'
      + '<td>' + esc(item.manufacturer) + '</td>'
      + '<td class="tabular">' + esc(item.validUntil) + '<small class="code-text">' + esc(item.lastCertId) + '</small></td>'
      + '</tr>').join('');

    bodyHtml = '<div class="frozen-lock-banner" role="note">'
      + '<strong>' + LOCK_ICON + ' 物理隔离只读表 · 年初原始底板（冻结日 ' + esc(state.baseline.frozenDate) + '）</strong>'
      + '<p>本视图零编辑入口。现行活台账的车间调拨、年中新增、静态档案同步以及场景 7 绿灯证到期顺延均不会覆写本表任何一行。</p>'
      + '</div>'
      + card('年初原始底板明细 · ' + state.baseline.frozen.length + ' 台（只读）',
        '<div class="responsive-table"><table class="dense-table frozen-table"><thead><tr><th>编号</th><th>设备 / 规格</th><th>年初车间 / 位置</th><th>年初厂家</th><th>年初有效期 / 证号</th></tr></thead><tbody>' + frozenRows + '</tbody></table></div>', 'is-frozen-panel');
  } else {
    const addedCount = diffs.filter((item) => item.kind === 'added').length;
    const transferCount = diffs.filter((item) => ['transferred', 'multiple'].includes(item.kind)).length;
    const renewedCount = diffs.filter((item) => ['renewed', 'multiple'].includes(item.kind)).length;
    const archiveCount = diffs.filter((item) => item.changes.some((change) => ['安装位置', '铭牌厂家'].includes(change.field))).length;

    const diffRows = diffs.flatMap((diff) => diff.changes.map((change) => '<tr>'
      + '<td class="code-text">' + esc(diff.id) + '</td>'
      + '<td><strong>' + esc(diff.name) + '</strong><small>' + esc(diff.source) + '</small></td>'
      + '<td>' + badge(diff.kindLabel, diff.kind === 'added' ? 'info' : diff.kind === 'renewed' || diff.kind === 'multiple' ? 'success' : diff.kind === 'archive' ? 'purple' : 'warning') + '</td>'
      + '<td>' + esc(change.field) + '</td>'
      + '<td class="diff-before">' + esc(change.before) + '</td>'
      + '<td class="diff-after">' + esc(change.after) + '</td>'
      + '</tr>')).join('');

    bodyHtml = '<div class="diff-summary-strip">'
      + '<span>年中新增 <strong class="tabular">' + addedCount + '</strong></span>'
      + '<span>车间调拨 <strong class="tabular">' + transferCount + '</strong></span>'
      + '<span>到期顺延 <strong class="tabular">' + renewedCount + '</strong></span>'
      + '<span>档案字段同步 <strong class="tabular">' + archiveCount + '</strong></span>'
      + '</div>'
      + (diffs.length
        ? card('活台账 vs 年初底板变动明细 · ' + diffs.length + ' 台',
          '<div class="responsive-table"><table class="dense-table"><thead><tr><th>编号</th><th>设备 / 来源</th><th>类型</th><th>变动字段</th><th>年初底板值</th><th>现行活台账值</th></tr></thead><tbody>' + diffRows + '</tbody></table></div>')
        : card('当前无变动', empty('现行活台账与年初原始底板逐行一致。可前往「现行活台账」调拨/新增，或在「三灯分流」一键更新绿灯证。')
          + '<div class="inline-actions">' + button('去三灯分流同步绿灯证', 'setScenario', { scenario: 'triage' }, true, 'button-primary') + button('回到现行活台账', 'setBaselineTab', { tab: 'live' }) + '</div>'))
      + '<p class="export-boundary-note">导出防线说明：完整系统支持活台账与年初底板双表独立导出，并对 <code>= + - @</code> 开头文本做公式注入转义；纯静态演示不触发文件下载。</p>';
  }

  return summary
    + rule('物理隔离年初底板，双表独立追溯与导出', '日常编辑、调拨与绿灯证顺延只写现行活台账；年初原始底板永不覆写，所有变更实时进入对比与审计。')
    + tabBar
    + bodyHtml
    + (!canEdit && tab === 'live' ? '<p class="task-hint">当前为只读分工视角，切换为计量管理员可操作调拨或新增。</p>' : '');
}

export function renderAudit(state, { auditEventId = null } = {}) {
  const weeklyItems = state.weekly.scopeIds.map((id) => object(state, id));
  const diffs = computeBaselineDiffs(state);
  const triageGreen = state.triage.samples.find((item) => item.lane === 'green');
  const triageAmber = state.triage.samples.find((item) => item.lane === 'amber');
  const triagePurple = state.triage.samples.find((item) => item.lane === 'purple');
  const query = (state.ui.auditQuery || '').trim().toLowerCase();
  const filteredEvents = query
    ? state.events.filter((entry) => [entry.id, entry.type, entry.objectId, entry.title, entry.detail].join(' ').toLowerCase().includes(query))
    : state.events;

  const groups = [
    ['现场周单', progress(weeklyItems)],
    ['实物外送', progress(state.objects.filter((item) => item.track === 'external' && item.roundId))],
    ['独立归档', progress(state.objects.filter((item) => item.track === 'independent'))],
  ];

  const highlights = '<div class="round-grid audit-highlights">'
    + card('三灯分流状态', '<p>绿灯：' + (triageGreen?.status === 'synced' ? '已同步活台账' : '待同步') + ' · 黄灯：硬伤锁死' + (triageAmber?.archiveDiff?.synced ? '（档案已同步）' : '') + ' · 紫灯：' + (triagePurple?.status === 'manual_review' ? '已转人工核对' : '待补扫') + '</p>')
    + card('双层台账变动', '<p class="tabular">底板锁定 ' + state.baseline.frozen.length + ' 台 · 活台账 ' + state.baseline.live.length + ' 台 · 差异 <strong>' + diffs.length + '</strong> 项</p>')
    + '</div>';

  const searchBar = '<div class="audit-search-bar">'
    + '<label class="audit-search-label" for="audit-search-input"><span>检索审计事件</span>'
    + '<input id="audit-search-input" type="search" data-audit-search value="' + esc(state.ui.auditQuery || '') + '" placeholder="搜编号 / 动作 / 对象" autocomplete="off"></label>'
    + '<span class="tabular audit-filter-count">' + filteredEvents.length + ' / ' + state.events.length + ' 条</span>'
    + '</div>';

  return rule('每种闭环都有自己的完成条件', '现场看结果与证书，外送还要看实际领取；三灯分流与双层台账操作同样全量留痕，支持实时检索。')
    + '<div class="round-grid">' + groups.map(([name, value]) => card(name, '<p class="tabular">范围 ' + value.total + ' · 结果 ' + value.executed + ' · 证书 ' + value.certified + '</p><strong class="tabular">整体闭环 ' + value.closed + ' / ' + value.total + '</strong>')).join('') + '</div>'
    + highlights
    + card('可追溯事件 · ' + state.events.length + ' 条',
      searchBar
      + (filteredEvents.length
        ? '<ol class="event-list">' + filteredEvents.map((entry) => '<li data-event-id="' + esc(entry.id) + '" tabindex="-1"' + (entry.id === auditEventId ? ' class="is-highlighted"' : '') + '><span class="code-text tabular">' + esc(entry.id) + '</span><div>' + (entry.id === auditEventId ? '<small class="audit-marker">本次关联事件</small>' : '') + '<strong>' + esc(entry.title) + '</strong><p>' + esc(entry.detail) + '</p><small class="code-text">' + esc(entry.objectId) + ' · ' + esc(entry.type) + '</small>' + (entry.id === auditEventId ? '<div class="inline-actions">' + button('返回上一场景', 'returnToReturns') + '</div>' : '') + '</div></li>').join('') + '</ol>'
        : empty('未匹配到相关审计事件，请清空或更换关键词。')));
}

export const renderers = {
  weekly: renderWeekly,
  intake: renderIntake,
  lab: renderLab,
  returns: renderReturns,
  certificate: renderCertificate,
  audit: renderAudit,
  triage: renderTriage,
  baseline: renderBaseline,
};
