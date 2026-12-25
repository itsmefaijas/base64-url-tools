const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../codecs.js');
const rt = (n, s) => C.run(n, 'decode', C.run(n, 'encode', s).text).text;

test('round trips with Arabic and Malayalam', () => {
  const s = 'Salam سلام മലയാളം 👋 <a href="x">&</a>';
  for (const n of Object.keys(C.CODECS)) assert.equal(rt(n, s), s, n);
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
