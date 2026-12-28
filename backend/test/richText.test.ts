import { expect } from 'chai';
import { cleanRichText, richExcerpt } from '../src/services/richText.js';

describe('Rich text policy', () => {
  it('round-trips the supported markup without modifying code or safe links', () => {
    const html =
      '<h1>A</h1><h2>B</h2><h3>C</h3><p><strong>Bold</strong> <em>italic</em> <u>underline</u> <code>&lt;a&gt;</code></p><blockquote><p>Quote</p></blockquote><ol start="2"><li><p>One</p></li></ol><ul><li><p>Two</p></li></ul><pre><code>let a = 2;</code></pre>';
    expect(cleanRichText(html)).to.equal(html);
    for (const href of ['https://example.org', 'http://example.org', 'mailto:river@example.org']) {
      const link = '<a href="' + href + '">Here</a>';
      expect(cleanRichText(link)).to.equal(link);
    }
  });
  it('strips executable markup, attributes and unsupported link targets', () => {
    expect(
      cleanRichText(
        '<p id="x" onclick="run()" style="color:red">Hi<img src="bad"><script>bad()</script></p>',
      ),
    ).to.equal('<p>Hi</p>');
    for (const href of [
      'javascript:alert(1)',
      'java&#x73;cript:alert(1)',
      '//example.org',
      'ftp://example.org',
      '/relative',
      'data:text/html,bad',
      'http://[',
      'mailto:',
    ]) {
      expect(cleanRichText('<a href="' + href + '">Text</a>')).to.equal('Text');
    }
  });
  it('decodes entities for plain previews and separates paragraphs', () => {
    expect(richExcerpt('<p>Sun &amp; <em>rain</em></p><p>Next<br>line</p>').trim()).to.equal(
      'Sun & rain Next line',
    );
  });
  it('checks the size after escaping', () => {
    expect(() => cleanRichText('&'.repeat(200001))).to.throw('Formatted note is too large');
  });
});
