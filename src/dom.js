export const $ = (id) => document.getElementById(id);

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function svg(tag, attributes, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

export const titleOf = (system) => {
  if (system === 'all') return 'All results';
  if (system === 'ask') return 'Ask about my report';
  if (system === 'changes') return 'What changed';
  if (system === 'doctor') return 'For your doctor';
  if (system === 'other') return 'Other tests';
  const text = system.replace('-', ' ');
  return text[0].toUpperCase() + text.slice(1);
};
