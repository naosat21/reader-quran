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

let toastTimer;
export function toast(text) {
  const node = document.getElementById('toast');
  node.textContent = text;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 2600);
}

export function openSheet(title, closeLabel, build) {
  const dialog = h('dialog', { class: 'sheet', 'aria-label': title });
  const close = () => dialog.close();
  dialog.append(
    h('header', { class: 'sheet-head' }, h('h2', {}, title), iconButton('x', closeLabel, close)),
    h('div', { class: 'sheet-body' }, build(close)));
  dialog.addEventListener('click', (e) => e.target === dialog && close());
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

export function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
