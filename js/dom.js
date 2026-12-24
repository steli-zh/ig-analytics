// Make a page element. Text is always added as text, never as HTML: names and words come from the export.
export function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

export const tile = (label, value, extra = '') => el('div', 'tile', el('span', '', label), el('b', '', value), el('span', '', extra));
