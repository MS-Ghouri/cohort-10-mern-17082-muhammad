import createDOMPurify from 'dompurify';

export function validLink(value: string) {
  if (!/^(https?:\/\/|mailto:)\S+$/i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'mailto:' ? !!url.pathname : !!url.hostname;
  } catch {
    return false;
  }
}

const purifier = createDOMPurify(window);
purifier.addHook('uponSanitizeAttribute', (node, data) => {
  if (data.attrName === 'href') data.keepAttr = node.nodeName === 'A' && validLink(data.attrValue);
  if (data.attrName === 'start') data.keepAttr = node.nodeName === 'OL';
});

export function cleanHtml(html: string) {
  return purifier.sanitize(html, {
    ALLOWED_TAGS: [
      'p',
      'br',
      'strong',
      'b',
      'i',
      'em',
      'u',
      'h1',
      'h2',
      'h3',
      'ul',
      'ol',
      'li',
      'blockquote',
      'code',
      'pre',
      'a',
    ],
    ALLOWED_ATTR: ['href', 'start'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}
