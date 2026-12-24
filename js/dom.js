const SVG_NS = 'http://www.w3.org/2000/svg';

function append(node, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    node.append(kid instanceof Node ? kid : String(kid));
  }
  return node;
}

function apply(node, props) {
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (typeof value === 'function') node.addEventListener(key, value);
    else if (key === 'style') for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v);
    else if (key === 'value') node.value = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  return node;
}

export const h = (tag, props, ...kids) => append(apply(document.createElement(tag), props), kids);
export const svg = (tag, props, ...kids) => append(apply(document.createElementNS(SVG_NS, tag), props), kids);
export const icon = (name) =>
  svg('svg', { class: 'icon', 'aria-hidden': 'true' }, svg('use', { href: `icons/sprite.svg#${name}` }));

export const iconButton = (name, label, click, props = {}) =>
  h('button', { type: 'button', class: 'icon-btn', 'aria-label': label, title: label, click, ...props }, icon(name));

export const link = (href, props, ...kids) => h('a', { href, ...props }, ...kids);

export const segmented = (label, options, current, change) =>
  h('div', { class: 'segmented', role: 'group', 'aria-label': label },
    options.map(([value, text]) =>
      h('button', { type: 'button', 'aria-pressed': String(value === current), click: () => change(value) }, text)));

export const toggle = (label, checked, change) =>
  h('label', { class: 'row' },
    h('span', { class: 'row-text' }, label),
    h('input', { type: 'checkbox', role: 'switch', class: 'switch', checked, change: (e) => change(e.target.checked) }));

export const empty = (iconName, title, text, action) =>
  h('div', { class: 'empty' }, icon(iconName), h('h2', {}, title), h('p', {}, text), action);

export const dayCell = (number, name, small) => h('span', { class: 'day-cell' }, h('span', { class: 'day-number' }, number), h('span', {}, h('strong', {}, name), h('small', {}, small)));
export const ornament = (side = 'start') => h('span', { class: `ornament ${side}`, 'aria-hidden': 'true' });

const CIRCLE = 2 * Math.PI * 130;

export function ringDial(tag, props, ...kids) {
  const ring = svg('circle', { cx: 140, cy: 140, r: 130, class: 'ring', 'stroke-dasharray': CIRCLE });
  const node = h(tag, { class: 'bead', ...props },
    svg('svg', { viewBox: '0 0 280 280', 'aria-hidden': 'true' }, svg('circle', { cx: 140, cy: 140, r: 130, class: 'ring-track' }), ring),
    h('span', { class: 'bead-text' }, kids));
  const fill = (share) => {
    ring.style.strokeDashoffset = CIRCLE * (1 - Math.min(1, share));
    ring.classList.toggle('empty', !share);
  };
  fill(0);
  return { node, fill };
}

export const panelTool = (glyph, label, click, after = false) =>
  h('button', { type: 'button', class: 'counter-tool', click }, !after && icon(glyph), h('span', {}, label), after && icon(glyph));

export const facts = (rows) => h('dl', { class: 'facts' }, rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));

export function dropdown(label, options, value, change) {
  const text = h('span', {}, options.find(([v]) => v === value)?.[1]);
  const button = h('button', { type: 'button', class: 'dropdown', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': `${label}: ${text.textContent}`, click: () => open() }, text, icon('chevron'));
  const pick = (v) => {
    list.hidePopover();
    button.focus();
    change(v);
  };
  const items = options.map(([v, name]) => h('button', { type: 'button', role: 'option', tabindex: -1, 'aria-selected': String(v === value), click: () => pick(v) }, name, v === value && icon('check')));
  const list = h('div', { class: 'dropdown-list', role: 'listbox', 'aria-label': label, popover: 'auto' }, items);
  const focusAt = (i) => items[Math.max(0, Math.min(items.length - 1, i))].focus();
  let typed = '';
  let timer;

  function open() {
    list.showPopover();
    const box = button.getBoundingClientRect();
    const below = innerHeight - box.bottom - 16;
    const height = Math.min(list.scrollHeight + 2, 320);
    const under = below >= height || below >= box.top;
    list.style.maxHeight = `${Math.min(height, (under ? below : box.top) - 8)}px`;
    list.style.width = `${Math.max(box.width, 140)}px`;
    list.style.left = `${Math.min(box.left, innerWidth - Math.max(box.width, 140) - 12)}px`;
    list.style.top = under ? `${box.bottom + 6}px` : `${box.top - 6 - list.offsetHeight}px`;
    const selected = Math.max(0, options.findIndex(([v]) => v === value));
    focusAt(selected);
    items[selected].scrollIntoView({ block: 'center' });
  }
  list.addEventListener('toggle', (e) => button.setAttribute('aria-expanded', String(e.newState === 'open')));
  list.addEventListener('keydown', (e) => {
    const i = items.indexOf(document.activeElement);
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
    if (next !== undefined) {
      e.preventDefault();
      focusAt(next);
    } else if (/^[\p{L}\p{N}]$/u.test(e.key)) {
      clearTimeout(timer);
      typed += e.key.toLowerCase();
      timer = setTimeout(() => {
        typed = '';
      }, 700);
      const found = options.findIndex(([, name]) => String(name).toLowerCase().startsWith(typed));
      if (found >= 0) focusAt(found);
    }
  });
  button.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    open();
  });
  return h('span', { class: 'dropdown-wrap' }, button, list);
}

export function ask(title, text, yes, no, action) {
  openSheet(title, no, (close) => h('div', { class: 'stack' }, h('p', {}, text),
    h('div', { class: 'buttons' },
      h('button', { type: 'button', class: 'btn', click: () => {
        close();
        action();
      } }, yes),
      h('button', { type: 'button', class: 'btn quiet', click: close }, no))));
}

let toastTimer;
export function toast(text, time = 2600) {
  const node = document.getElementById('toast');
  node.textContent = text;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), time);
}

function makeDraggable(dialog, handle, close) {
  let start = null;
  let shift = 0;
  handle.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    start = e.clientY;
    shift = 0;
    handle.setPointerCapture(e.pointerId);
    dialog.style.transition = 'none';
  });
  handle.addEventListener('pointermove', (e) => {
    if (start === null) return;
    shift = Math.max(0, e.clientY - start);
    dialog.style.transform = `translateY(${shift}px)`;
  });
  const end = () => {
    if (start === null) return;
    start = null;
    dialog.style.transition = '';
    if (shift > 90) close();
    else dialog.style.transform = '';
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
}

export function openSheet(title, closeLabel, build, { className = '', at = null, onClose = () => {} } = {}) {
  const dialog = h('dialog', { class: `sheet ${className} ${at ? 'menu' : ''}`, 'aria-label': title });
  const close = () => {
    dialog.classList.add('closing');
    setTimeout(() => dialog.close(), 220);
  };
  const head = h('header', { class: 'sheet-head' }, h('h2', {}, title), iconButton('x', closeLabel, close));
  dialog.append(head, h('div', { class: 'sheet-body' }, build(close)));
  makeDraggable(dialog, head, close);
  dialog.addEventListener('click', (e) => e.target === dialog && close());
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose();
  });
  document.body.append(dialog);
  dialog.showModal();
  if (at) {
    dialog.style.left = `${Math.max(12, Math.min(at.x, innerWidth - dialog.offsetWidth - 12))}px`;
    dialog.style.top = `${Math.max(12, Math.min(at.y, innerHeight - dialog.offsetHeight - 12))}px`;
  }
  return close;
}

export function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
