const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../codecs.js');
const rt = (n, s) => C.run(n, 'decode', C.run(n, 'encode', s).text).text;

test('round trips with Arabic and Malayalam', () => {
  const s = 'Salam سلام മലയാളം 👋 <a href="x">&</a>';
  for (const n of Object.keys(C.CODECS).filter(k => k !== 'punycode')) assert.equal(rt(n, s), s, n); // punycode is for domains, which are lower case
  assert.equal(rt('punycode', 'سلام.മലയാളം.com'), 'سلام.മലയാളം.com');
});

test('known values', () => {
  assert.equal(C.run('base64', 'encode', 'ഫ').text, '4LSr');
  assert.equal(C.run('base64url', 'encode', '\xff\xfe').text, 'w7_Dvg');
  assert.equal(C.run('url', 'decode', 'a+b%20c').text, 'a b c');
  assert.equal(C.run('html', 'decode', '&lt;b&gt; &#x1F44B; &copy; &bogus;').text, '<b> 👋 © &bogus;');
  assert.equal(C.run('unicode', 'decode', '\\u0633\\u{1F600}').text, 'س😀');
  assert.equal(C.run('hex', 'encode', 'A€').text, '41 e2 82 ac');
  assert.equal(C.run('base64', 'decode', '!!').ok, false);
  assert.equal(C.run('hex', 'decode', 'abc').ok, false);
});

test('inspect, url tools and detect', () => {
  assert.deepEqual(C.inspect('é'), [{ char: 'é', cp: 'U+00E9', utf8: 'C3 A9' }]);
  const u = C.parseUrl('https://wa.me/96891234567?text=Hi%20there&x=1#top');
  assert.equal(u.host, 'wa.me'); assert.deepEqual(u.params, [['text', 'Hi there'], ['x', '1']]);
  assert.equal(C.buildUrl('https://a.com/p?old=1', [['q', 'سلام'], ['', 'skip']]), 'https://a.com/p?q=%D8%B3%D9%84%D8%A7%D9%85');
  assert.equal(C.detect('SGVsbG8gd29ybGQ='), 'base64');
  assert.equal(C.detect('a%20b'), 'url');
  assert.equal(C.detect('hello'), null);
});

test('new codecs', () => {
  assert.equal(C.run('base32', 'encode', 'foobar').text, 'MZXW6YTBOI======');
  assert.equal(C.run('base32', 'decode', 'mzxw6ytboi').text, 'foobar');
  assert.equal(C.run('binary', 'encode', 'Hi').text, '01001000 01101001');
  assert.equal(C.run('rot13', 'encode', 'Hello').text, 'Uryyb');
  assert.equal(C.run('punycode', 'encode', 'https://bücher.de/path').text, 'https://xn--bcher-kva.de/path');
  assert.equal(C.run('punycode', 'encode', 'مثال.إختبار').text, 'xn--mgbh0fb.xn--kgbechtv');
  assert.equal(C.run('punycode', 'decode', 'xn--mgbh0fb.xn--kgbechtv').text, 'مثال.إختبار');
  assert.equal(C.run('punycode', 'decode', 'xn--bcher-kva.de').text, 'bücher.de');
  assert.equal(C.run('base32', 'decode', '1!').ok, false);
});

test('deep decode, UTM, data URIs, sniff', () => {
  const d = C.deepDecode('https%253A%252F%252Fa.com%252F%253Fq%253D1');
  assert.equal(d.text, 'https://a.com/?q=1'); assert.equal(d.steps.length, 2);
  assert.equal(C.utm('https://a.com/p?x=1&utm_source=old', { source: 'instagram', medium: 'social', campaign: 'eid 2027', term: '' }),
    'https://a.com/p?x=1&utm_source=instagram&utm_medium=social&utm_campaign=eid+2027');
  const p = C.parseDataUri('data:image/png;base64,iVBORw0KGgo=');
  assert.equal(p.type, 'image/png'); assert.deepEqual(C.sniff(p.bytes), { type: 'image/png', ext: 'png' });
  assert.equal(new TextDecoder().decode(C.parseDataUri('data:,Hello%2C%20world').bytes), 'Hello, world');
  assert.equal(C.parseDataUri('nope').ok, false);
  assert.equal(C.sniff(new Uint8Array([1, 2, 3])), null);
});
