import sanitizeHtml from 'sanitize-html';
import { Parser } from 'htmlparser2';
import { AppError } from '../errors/AppError.js';

function validLink(href: string): boolean {
  if (!/^(https?:\/\/|mailto:)\S+$/i.test(href)) return false;
  try {
    const url = new URL(href);
    return url.protocol === 'mailto:' ? !!url.pathname : !!url.hostname;
  } catch {
    return false;
  }
}

export function cleanRichText(content: string): string {
  const html = sanitizeHtml(content, {
    allowedTags: [
      'p',
      'br',
      'strong',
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
    allowedAttributes: { a: ['href'], ol: ['start'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowProtocolRelative: false,
    nestingLimit: 40,
    transformTags: {
      a: (_tag, { href }): sanitizeHtml.Tag =>
        href && validLink(href)
          ? { tagName: 'a', attribs: { href } }
          : { tagName: 'span', attribs: {} },
    },
  });
  // Escaping pasted characters can increase the serialized size.
  if (html.length > 1_000_000 && Array.from(html).length > 1_000_000) {
    throw new AppError(413, 'Formatted note is too large');
  }
  return html;
}

export function searchableText(html: string) {
  return richExcerpt(html).replace(/\s+/gu, ' ').trim();
}

export function richExcerpt(prefix: string): string {
  let text = '';
  const parser = new Parser({
    ontext(value) {
      text += value;
    },
    onopentag(name) {
      if (['p', 'br', 'li', 'h1', 'h2', 'h3', 'pre', 'blockquote'].includes(name)) text += ' ';
    },
  });
  parser.end(prefix);
  return text;
}
