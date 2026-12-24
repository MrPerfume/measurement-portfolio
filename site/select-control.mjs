const escapeAttr = (value) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const CHEVRON_SVG = '<svg class="select-chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M4.2 6.2L8 10l3.8-3.8" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHECK_SVG = '<svg class="select-check" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M3.5 8.5L6.5 11.5L12.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * 自定义无原生箭头下拉框（遵循 ui-craft.md 第 5 条）：
 * 零裸原生下拉控件、与文本输入框严格等高 44px、居中 SVG 箭头与安全右内距、
 * 完整键盘支持：方向键上下 / Home / End / Enter / Space / Esc。
 */
export function customSelect({
  label,
  name,
  options,
  value = '',
  id,
  allowEmpty = true,
  placeholder = '请选择',
  extraAttrs = '',
  disabled = false,
}) {
  const controlId = id || 'cs-' + name.replace(/[^a-zA-Z0-9_-]/g, '-');
  const listboxId = controlId + '-listbox';
  const normalized = options.map((option) => ({
    id: String(option.id ?? ''),
    label: String(option.label ?? option.name ?? option.id ?? ''),
  }));
  const allOptions = allowEmpty
    ? [{ id: '', label: placeholder }, ...normalized]
    : normalized;
  const selected = normalized.find((option) => option.id === value);
  const displayLabel = selected ? selected.label : placeholder;
  const isEmpty = !selected;

  return '<div class="form-label custom-select-field">'
    + '<span class="form-label-text" id="' + escapeAttr(controlId + '-label') + '">' + escapeAttr(label) + '</span>'
    + '<div class="custom-select' + (disabled ? ' is-disabled' : '') + '" data-custom-select data-name="' + escapeAttr(name) + '"' + (extraAttrs ? ' ' + extraAttrs : '') + '>'
    + '<input type="hidden" name="' + escapeAttr(name) + '" value="' + escapeAttr(selected ? selected.id : '') + '" data-select-value>'
    + '<button type="button" class="custom-select-trigger' + (isEmpty ? ' is-placeholder' : '') + '"'
    + ' id="' + escapeAttr(controlId) + '"'
    + ' role="combobox" aria-haspopup="listbox" aria-expanded="false"'
    + ' aria-controls="' + escapeAttr(listboxId) + '"'
    + ' aria-labelledby="' + escapeAttr(controlId + '-label') + '"'
    + (disabled ? ' disabled' : '')
    + '>'
    + '<span class="custom-select-label" data-select-label>' + escapeAttr(displayLabel) + '</span>'
    + CHEVRON_SVG
    + '</button>'
    + '<ul class="custom-select-menu" id="' + escapeAttr(listboxId) + '" role="listbox" tabindex="-1" aria-labelledby="' + escapeAttr(controlId + '-label') + '" hidden>'
    + allOptions.map((option, index) => {
      const isSelected = selected ? option.id === selected.id : option.id === '';
      return '<li role="option" id="' + escapeAttr(listboxId + '-opt-' + index) + '"'
        + ' class="custom-select-option' + (option.id === '' ? ' is-empty-option' : '') + '"'
        + ' data-value="' + escapeAttr(option.id) + '"'
        + ' aria-selected="' + (isSelected ? 'true' : 'false') + '">'
        + '<span>' + escapeAttr(option.label) + '</span>'
        + CHECK_SVG
        + '</li>';
    }).join('')
    + '</ul>'
    + '</div>'
    + '</div>';
}

/**
 * 受控折叠面板（替代裸原生折叠标签，支持键盘 Enter/Space 与无障碍展开态）。
 */
export function disclosurePanel({ id, title, body, expanded = false, extraClass = '' }) {
  const buttonId = id + '-toggle';
  const regionId = id + '-panel';
  return '<section class="data-panel case-panel disclosure-panel' + (extraClass ? ' ' + extraClass : '') + '">'
    + '<button type="button" class="disclosure-trigger" id="' + escapeAttr(buttonId) + '"'
    + ' data-disclosure="' + escapeAttr(id) + '"'
    + ' aria-expanded="' + (expanded ? 'true' : 'false') + '"'
    + ' aria-controls="' + escapeAttr(regionId) + '">'
    + '<span>' + escapeAttr(title) + '</span>'
    + CHEVRON_SVG
    + '</button>'
    + '<div class="disclosure-body" id="' + escapeAttr(regionId) + '" role="region" aria-labelledby="' + escapeAttr(buttonId) + '"' + (expanded ? '' : ' hidden') + '>'
    + body
    + '</div>'
    + '</section>';
}

export function closeAllCustomSelects(except = null) {
  for (const wrapper of document.querySelectorAll('[data-custom-select].is-open')) {
    if (wrapper === except) continue;
    setSelectOpen(wrapper, false);
  }
}

function setSelectOpen(wrapper, open) {
  const trigger = wrapper.querySelector('.custom-select-trigger');
  const menu = wrapper.querySelector('.custom-select-menu');
  if (!trigger || !menu) return;
  wrapper.classList.toggle('is-open', open);
  trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
  menu.hidden = !open;
  if (!open) {
    trigger.removeAttribute('aria-activedescendant');
    for (const opt of menu.querySelectorAll('.is-active')) opt.classList.remove('is-active');
  }
}

function getOptions(wrapper) {
  return [...wrapper.querySelectorAll('[role="option"]')];
}

function setActiveOption(wrapper, index) {
  const options = getOptions(wrapper);
  if (!options.length) return;
  const clamped = ((index % options.length) + options.length) % options.length;
  options.forEach((option, idx) => option.classList.toggle('is-active', idx === clamped));
  const active = options[clamped];
  const trigger = wrapper.querySelector('.custom-select-trigger');
  trigger?.setAttribute('aria-activedescendant', active.id);
  active.scrollIntoView?.({ block: 'nearest' });
}

function commitOption(wrapper, optionEl, onSelect) {
  const input = wrapper.querySelector('[data-select-value]');
  const labelEl = wrapper.querySelector('[data-select-label]');
  const trigger = wrapper.querySelector('.custom-select-trigger');
  if (!input || !labelEl || !trigger) return;
  const nextValue = optionEl.dataset.value ?? '';
  const nextLabel = optionEl.querySelector('span')?.textContent ?? '';
  input.value = nextValue;
  labelEl.textContent = nextLabel;
  trigger.classList.toggle('is-placeholder', nextValue === '');
  for (const opt of getOptions(wrapper)) {
    opt.setAttribute('aria-selected', opt === optionEl ? 'true' : 'false');
  }
  setSelectOpen(wrapper, false);
  trigger.focus({ preventScroll: true });
  input.dispatchEvent(new Event('input', { bubbles: true }));
  if (onSelect) onSelect(wrapper, nextValue);
}

/**
 * 绑定全局自定义下拉与受控折叠事件委派。
 */
export function bindCustomControls({ onSelect, onDisclosureToggle } = {}) {
  document.addEventListener('click', (event) => {
    const disclosureBtn = event.target.closest('[data-disclosure]');
    if (disclosureBtn) {
      const id = disclosureBtn.dataset.disclosure;
      const expanded = disclosureBtn.getAttribute('aria-expanded') === 'true';
      const next = !expanded;
      disclosureBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
      const region = document.getElementById(disclosureBtn.getAttribute('aria-controls'));
      if (region) region.hidden = !next;
      if (onDisclosureToggle) onDisclosureToggle(id, next);
      return;
    }

    const optionEl = event.target.closest('[data-custom-select] [role="option"]');
    if (optionEl) {
      const wrapper = optionEl.closest('[data-custom-select]');
      if (!wrapper || wrapper.classList.contains('is-disabled')) return;
      commitOption(wrapper, optionEl, onSelect);
      return;
    }

    const trigger = event.target.closest('.custom-select-trigger');
    if (trigger) {
      const wrapper = trigger.closest('[data-custom-select]');
      if (!wrapper || trigger.disabled || trigger.closest('fieldset:disabled')) return;
      const willOpen = !wrapper.classList.contains('is-open');
      closeAllCustomSelects(wrapper);
      setSelectOpen(wrapper, willOpen);
      if (willOpen) {
        const options = getOptions(wrapper);
        const selectedIndex = Math.max(0, options.findIndex((opt) => opt.getAttribute('aria-selected') === 'true'));
        setActiveOption(wrapper, selectedIndex);
      }
      return;
    }

    if (!event.target.closest('[data-custom-select]')) {
      closeAllCustomSelects();
    }
  });

  document.addEventListener('keydown', (event) => {
    const trigger = event.target.closest('.custom-select-trigger');
    if (!trigger) return;
    const wrapper = trigger.closest('[data-custom-select]');
    if (!wrapper || trigger.disabled || trigger.closest('fieldset:disabled')) return;
    const isOpen = wrapper.classList.contains('is-open');
    const options = getOptions(wrapper);
    const activeIndex = options.findIndex((opt) => opt.classList.contains('is-active'));
    const selectedIndex = Math.max(0, options.findIndex((opt) => opt.getAttribute('aria-selected') === 'true'));

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        closeAllCustomSelects(wrapper);
        setSelectOpen(wrapper, true);
        setActiveOption(wrapper, selectedIndex);
      } else {
        setActiveOption(wrapper, activeIndex >= 0 ? activeIndex + 1 : 0);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        closeAllCustomSelects(wrapper);
        setSelectOpen(wrapper, true);
        setActiveOption(wrapper, selectedIndex);
      } else {
        setActiveOption(wrapper, activeIndex >= 0 ? activeIndex - 1 : options.length - 1);
      }
    } else if (event.key === 'Home' && isOpen) {
      event.preventDefault();
      setActiveOption(wrapper, 0);
    } else if (event.key === 'End' && isOpen) {
      event.preventDefault();
      setActiveOption(wrapper, options.length - 1);
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      setSelectOpen(wrapper, false);
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (isOpen && activeIndex >= 0) {
        event.preventDefault();
        commitOption(wrapper, options[activeIndex], onSelect);
      } else if (!isOpen && event.key === 'Enter') {
        event.preventDefault();
        closeAllCustomSelects(wrapper);
        setSelectOpen(wrapper, true);
        setActiveOption(wrapper, selectedIndex);
      }
    } else if (event.key === 'Tab' && isOpen) {
      setSelectOpen(wrapper, false);
    }
  });
}
