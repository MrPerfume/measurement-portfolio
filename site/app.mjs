import { ACTIONS, createInitialState, reduceDemo } from './state.mjs';
import { esc, renderers } from './views.mjs';
import { taskGuidance } from './guidance.mjs';
import { transferSummary } from './feedback.mjs';
import { bindCustomControls } from './select-control.mjs';

const data = JSON.parse(document.querySelector('#demo-data').content.textContent);
let state = createInitialState(data);
const content = document.querySelector('#scenario-content');
const notice = document.querySelector('#notice-region');
notice.tabIndex = -1;
const uiTypes = new Set([
  'setRole', 'setScenario', 'setContext', 'setBaselineTab', 'toggleDisclosure',
  'setAuditQuery', 'selectCertificate', 'selectCandidate', 'reset',
]);
const defaultScenario = state.activeScenario;
const scenarioIds = new Set(data.scenarios.map((item) => item.id));
let transferResult = null;
let auditFocus = null;
let lastAuditReturnScenario = 'returns';
let boundaryOpener = null;

const scenarioFromUrl = () => {
  const value = new URL(location.href).searchParams.get('scenario');
  return scenarioIds.has(value) ? value : defaultScenario;
};

// 地址只携带白名单场景；非法参数静默回退默认场景，绝不渲染原始参数到 DOM。
function writeScenarioUrl(reset = false) {
  const url = new URL(location.href);
  if (reset) url.searchParams.delete('scenario');
  else url.searchParams.set('scenario', state.activeScenario);
  url.hash = 'demo';
  const view = { portfolioView: reset ? 'intro' : 'workspace' };
  if (url.href !== location.href) history.pushState(view, '', url);
  else history.replaceState(view, '', url);
}

function focusDemo() {
  reveal(document.querySelector('#demo-title'), 'start');
}

function focusWorkspace() {
  const entry = state.activeScenario === 'audit' && auditFocus
    ? content.querySelector('[data-event-id="' + auditFocus.eventId + '"]')
    : null;
  reveal(entry || document.querySelector('#workspace-title'), 'start');
}

function alignPageAnchor() {
  requestAnimationFrame(() => {
    const hash = location.hash;
    if (hash === '#demo' || (!hash && scenarioIds.has(new URL(location.href).searchParams.get('scenario')))) {
      if (history.state?.portfolioView === 'workspace') focusWorkspace();
      else focusDemo();
    } else if (['#cases', '#evidence', '#boundary'].includes(hash)) {
      const target = document.querySelector(hash + '-title') || document.querySelector(hash);
      if (target) reveal(target, 'start');
    } else if (hash === '#top') {
      document.querySelector('#top')?.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  });
}

function reveal(element, block = 'nearest') {
  if (!element) return;
  element.focus({ preventScroll: true });
  element.scrollIntoView({ behavior: 'instant', block });
}

function updateGuidance() {
  const el = document.querySelector('#demo-guide-text');
  if (el) el.textContent = taskGuidance(state);
  const reviewHint = document.querySelector('#review-next-step');
  if (reviewHint) reviewHint.textContent = taskGuidance(state);
}

function render(focusContent = false, context = {}) {
  const active = document.activeElement;
  const focusAction = active?.dataset.action;
  const focusPayload = active?.dataset.payload;
  document.querySelector('#role-buttons').innerHTML = state.data.roles.map((role) =>
    '<button type="button" data-action="setRole" data-payload="' + esc(JSON.stringify({ role: role.id })) + '" aria-pressed="' + (role.id === state.activeRole) + '">' + esc(role.label) + '</button>').join('');
  document.querySelector('#role-description').textContent = state.data.roles.find((role) => role.id === state.activeRole).description;
  const groups = ['现场协同', '实物外送', '共同闭环', '12 月架构亮点'];
  document.querySelector('#scenario-nav').innerHTML = groups.map((group) =>
    '<div class="nav-group"><small>' + esc(group) + '</small>' + state.data.scenarios.filter((scenario) => scenario.group === group).map((scenario) =>
      '<button type="button" data-action="setScenario" data-payload="' + esc(JSON.stringify({ scenario: scenario.id })) + '" aria-current="' + (scenario.id === state.activeScenario ? 'page' : 'false') + '"><strong>' + esc(scenario.label) + '</strong></button>').join('') + '</div>').join('');
  const scenario = state.data.scenarios.find((item) => item.id === state.activeScenario);
  document.querySelector('#workspace-title').textContent = scenario.label;
  document.querySelector('#workspace-kicker').textContent = scenario.kicker + ' · 合成交互原型';
  document.querySelector('#event-count').textContent = state.events.length + ' 条事件';

  // 唯一 live region；重绘前移出避免销毁或重复播报。
  notice.remove();
  content.innerHTML = renderers[state.activeScenario](state, { auditEventId: auditFocus?.eventId });
  let feedbackKey = context.formKey;
  if (state.activeScenario === 'certificate') feedbackKey = context.reviewChanged ? 'review-start' : 'review-actions';
  const slot = feedbackKey && content.querySelector('[data-feedback="' + feedbackKey + '"]');
  if (slot) slot.append(notice);
  else content.prepend(notice);
  notice.className = state.notice ? 'feedback feedback-' + state.notice.tone : 'feedback is-empty';
  const summary = state.activeScenario === 'returns' && transferResult?.roundId === state.ui.roundId && state.notice?.tone === 'success' ? transferResult : null;
  notice.textContent = summary?.message || state.notice?.message || '';
  if (summary?.eventId) {
    const reference = document.createElement('small');
    reference.className = 'code-text';
    reference.textContent = summary.roundId + ' · ' + summary.receiptId;
    notice.append(reference);
    const auditButton = document.createElement('button');
    auditButton.type = 'button';
    auditButton.className = 'button button-secondary';
    auditButton.dataset.action = 'viewTransferAudit';
    auditButton.textContent = '查看本次审计';
    notice.append(auditButton);
  }
  document.querySelector('#demo-reference').textContent = '固定演示时刻 ' + state.data.meta.referenceDate + ' 17:00（北京时间） · 内存态刷新重置 · 分工模拟，非真实鉴权';
  updateGuidance();
  const currentHeading = content.querySelector('.review-current h4');
  if (context.reviewChanged && currentHeading) reveal(currentHeading, 'start');
  else if (state.notice && context.actionType && !uiTypes.has(context.actionType)) reveal(notice);
  else if (focusContent) reveal(content, 'start');
  else if (focusAction) {
    const replacement = [...document.querySelectorAll('[data-action]')].find((element) => element.dataset.action === focusAction && element.dataset.payload === focusPayload && !element.disabled);
    (replacement || content).focus({ preventScroll: true });
  }
}

function dispatch(action, focus = false, formKey, navigation = {}) {
  const before = state;
  const certificateId = state.ui.certificateId;
  state = reduceDemo(state, action);
  if (!uiTypes.has(action.type)) {
    transferResult = transferSummary(before, state, action);
    if (transferResult) lastAuditReturnScenario = 'returns';
    auditFocus = null;
  } else if (action.type === ACTIONS.SET_CONTEXT || action.type === ACTIONS.RESET
      || (action.type === ACTIONS.SET_SCENARIO && !navigation.audit)) {
    transferResult = null;
    auditFocus = null;
  }
  render(focus, {
    actionType: action.type,
    formKey,
    reviewChanged: state.activeScenario === 'certificate' && (certificateId !== state.ui.certificateId || action.type === 'selectCertificate'),
  });
  if (action.type === ACTIONS.SET_SCENARIO || action.type === 'reset') {
    writeScenarioUrl(action.type === 'reset');
    if (action.type === 'reset') focusDemo();
    else focusWorkspace();
  }
}

function values(form) {
  const entries = new FormData(form);
  const result = Object.fromEntries(entries);
  for (const name of ['itemIds', 'groupIds']) result[name] = entries.getAll(name);
  result.humanConfirmed = entries.has('humanConfirmed');
  return result;
}

bindCustomControls({
  onSelect: (wrapper, nextValue) => {
    if (wrapper.dataset.context === 'roundId') {
      dispatch({ type: ACTIONS.SET_CONTEXT, key: 'roundId', value: nextValue }, true);
    } else if (wrapper.hasAttribute('data-certificate-select') && nextValue) {
      dispatch({ type: ACTIONS.SELECT_CERTIFICATE, certificateId: nextValue }, true);
    }
  },
  onDisclosureToggle: (id, expanded) => {
    state = reduceDemo(state, { type: ACTIONS.TOGGLE_DISCLOSURE, id, expanded });
  },
});

const boundaryDialog = document.querySelector('#boundary-dialog');
function openBoundaryDialog(opener) {
  if (!boundaryDialog) return;
  boundaryOpener = opener || document.activeElement;
  if (typeof boundaryDialog.showModal === 'function') boundaryDialog.showModal();
  else boundaryDialog.setAttribute('open', '');
}
function closeBoundaryDialog() {
  if (!boundaryDialog) return;
  if (typeof boundaryDialog.close === 'function') boundaryDialog.close();
  else boundaryDialog.removeAttribute('open');
  boundaryOpener?.focus?.({ preventScroll: true });
}
boundaryDialog?.addEventListener('close', () => {
  boundaryOpener?.focus?.({ preventScroll: true });
});
boundaryDialog?.addEventListener('click', (event) => {
  if (event.target === boundaryDialog) closeBoundaryDialog();
});

document.addEventListener('input', (event) => {
  const target = event.target;
  if (target.hasAttribute('data-audit-search')) {
    const start = target.selectionStart;
    const end = target.selectionEnd;
    state = reduceDemo(state, { type: ACTIONS.SET_AUDIT_QUERY, query: target.value });
    render();
    const nextInput = content.querySelector('[data-audit-search]');
    if (nextInput) {
      nextInput.focus({ preventScroll: true });
      if (typeof start === 'number' && typeof end === 'number') {
        nextInput.setSelectionRange(start, end);
      }
    }
    return;
  }
  if (target.dataset.certField) {
    state = reduceDemo(state, {
      type: ACTIONS.EDIT_CERTIFICATE,
      certificateId: state.ui.certificateId,
      field: target.dataset.certField,
      value: target.type === 'checkbox' ? target.checked : target.value,
    });
  } else {
    const form = target.closest('form[data-form]');
    if (form) state = reduceDemo(state, { type: ACTIONS.EDIT_FORM, form: form.dataset.form, values: values(form) });
  }
  updateGuidance();
});

document.addEventListener('submit', (event) => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  const payload = values(form);
  state = reduceDemo(state, { type: ACTIONS.EDIT_FORM, form: form.dataset.form, values: payload });
  const type = event.submitter?.value || form.dataset.type;
  const feedbackKey = form.dataset.form === 'attendance' ? 'attendance-' + payload.appointmentId : form.dataset.form;
  dispatch({ type, ...payload, operationKey: 'DEMO-OP-' + state.revision + '-' + type }, true, feedbackKey);
});

document.addEventListener('click', (event) => {
  const boundaryTrigger = event.target.closest('[data-open-boundary]');
  if (boundaryTrigger) {
    openBoundaryDialog(boundaryTrigger);
    return;
  }
  const boundaryClose = event.target.closest('[data-close-boundary]');
  if (boundaryClose) {
    closeBoundaryDialog();
    return;
  }
  const anchor = event.target.closest('a[href^="#"]');
  if (anchor && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey
      && event.button === 0 && ['#top', '#cases', '#demo', '#evidence', '#boundary'].includes(anchor.hash)) {
    event.preventDefault();
    if (boundaryDialog?.open) closeBoundaryDialog();
    const url = new URL(anchor.href);
    const view = { portfolioView: 'intro' };
    if (url.href !== location.href) history.pushState(view, '', url);
    else history.replaceState(view, '', url);
    alignPageAnchor();
    return;
  }
  const target = event.target.closest('button');
  if (!target || target.disabled || target.type === 'submit') return;
  const type = target.dataset.action;
  const legacyScenario = target.dataset.scenario;
  if (legacyScenario) {
    dispatch({ type: ACTIONS.SET_SCENARIO, scenario: legacyScenario }, true);
    return;
  }
  if (!type) return;
  const payload = JSON.parse(target.dataset.payload || '{}');
  if (type === 'openBaselineDiff') {
    state = reduceDemo(state, { type: ACTIONS.SET_BASELINE_TAB, tab: 'diff' });
    dispatch({ type: ACTIONS.SET_SCENARIO, scenario: 'baseline' }, true);
    return;
  }
  if (type === 'viewTransferAudit') {
    if (!transferResult?.eventId || !state.events.some((entry) => entry.id === transferResult.eventId)) return;
    auditFocus = { eventId: transferResult.eventId, roundId: transferResult.roundId };
    lastAuditReturnScenario = 'returns';
    dispatch({ type: ACTIONS.SET_SCENARIO, scenario: 'audit' }, false, undefined, { audit: true });
    return;
  }
  if (type === 'returnToReturns') {
    dispatch({ type: ACTIONS.SET_SCENARIO, scenario: lastAuditReturnScenario });
    return;
  }
  if (type === 'focusTask') {
    const heading = content.querySelector('form[data-form="' + payload.form + '"] legend');
    if (heading) reveal(heading, 'start');
    return;
  }
  if (type === 'openSource') {
    if (payload.source === 'round') state = reduceDemo(state, { type: ACTIONS.SET_CONTEXT, key: 'roundId', value: payload.sourceId });
    dispatch({ type: ACTIONS.SET_SCENARIO, scenario: payload.source === 'weekly' ? 'weekly' : 'lab' }, true);
    return;
  }
  if (type === 'confirmCertificate') {
    payload.humanConfirmed = state.certificates.find((certificate) => certificate.id === payload.certificateId)?.draft.humanConfirmed === true;
  }
  dispatch(
    { type, ...payload, ...(uiTypes.has(type) ? {} : { operationKey: 'DEMO-OP-' + state.revision + '-' + type }) },
    ['setScenario', 'selectCertificate', 'confirmCertificate', 'confirmLink', 'skipCertificate'].includes(type),
    target.closest('form[data-form]')?.dataset.form,
  );
});

state = reduceDemo(state, { type: ACTIONS.SET_SCENARIO, scenario: scenarioFromUrl() });
history.replaceState({ portfolioView: 'intro' }, '', location.href);
render();
window.addEventListener('load', alignPageAnchor, { once: true });
window.addEventListener('hashchange', alignPageAnchor);

window.addEventListener('popstate', () => {
  const scenario = scenarioFromUrl();
  if (scenario !== state.activeScenario) {
    state = reduceDemo(state, { type: ACTIONS.SET_SCENARIO, scenario });
    render();
  }
  alignPageAnchor();
});
