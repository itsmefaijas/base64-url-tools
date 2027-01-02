# Base64 & URL Tools

Encode and decode text in seven formats, inspect characters, edit URL query strings and turn files into data URIs. UTF-8 safe, so Arabic, Malayalam and emoji round-trip correctly. Nothing is uploaded.

**Live demo:** https://itsmefaijas.github.io/base64-url-tools/

## Features

- Base64 and Base64url (UTF-8), URL component and full URL, HTML entities (named and numeric), JavaScript `\u` escapes, hex bytes
- Base32, binary bits, ROT13 and Punycode for international domain names (`مثال.com` ↔ `xn--mgbh0fb.com`)
- "Decode everything" peels off several layers at once, for double-encoded links
- Base64 that holds a PNG, JPEG, GIF, WebP, PDF or ZIP shows a preview and downloads as a file
- Format hint when the pasted text looks like Base64, URL-encoded, entities or escapes
- Character table with code points and UTF-8 bytes
- URL query editor: read, change, add and remove parameters (great for `wa.me` links and UTM tags)
- UTM link builder (source, medium, campaign, term, content), keeping other parameters
- File to `data:` URI with image preview, and a `data:` URI back to a file

## Use it in code

```js
const Codecs = require('./codecs.js');
Codecs.run('base64', 'encode', 'ഫ');            // { ok: true, text: '4LSr' }
Codecs.run('html', 'decode', '&lt;b&gt;');     // { ok: true, text: '<b>' }
Codecs.parseUrl('https://wa.me/968…?text=Hi');  // { host, path, params: [['text','Hi']] }
```

## Run locally

Open `index.html`. Tests: `node --test`.

## License

MIT © Faijas · AutoTechServe
