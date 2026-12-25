/* Text encoders/decoders. Browser: window.Codecs. Node: require('./codecs.js'). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Codecs = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var enc = function (s) { return new TextEncoder().encode(s); }, dec = function (b) { return new TextDecoder('utf-8', { fatal: true }).decode(b); };
  function bytesToB64(b) { var s = ''; for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
  function b64ToBytes(s) {
    var c = String(s).replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    if (!/^[A-Za-z0-9+/]*=*$/.test(c)) throw new Error('Not valid Base64');
    while (c.length % 4) c += '=';
    var bin = atob(c), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out;
  }
  var NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', euro: '€', pound: '£', yen: '¥', deg: '°', times: '×', divide: '÷', middot: '·', bull: '•' };
  var CODECS = {
    base64: { label: 'Base64 (UTF-8)', encode: function (s) { return bytesToB64(enc(s)); }, decode: function (s) { return dec(b64ToBytes(s)); } },
    base64url: { label: 'Base64url', encode: function (s) { return bytesToB64(enc(s)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, decode: function (s) { return dec(b64ToBytes(s)); } },
    url: { label: 'URL component (encodeURIComponent)', encode: encodeURIComponent, decode: function (s) { return decodeURIComponent(String(s).replace(/\+/g, ' ')); } },
    uri: { label: 'Full URL (encodeURI)', encode: encodeURI, decode: decodeURI },
    html: {
      label: 'HTML entities',
      encode: function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
      decode: function (s) {
        return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, function (m, e) {
          if (e[0] === '#') { var cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return cp <= 0x10ffff ? String.fromCodePoint(cp) : m; }
          return NAMED[e.toLowerCase()] != null ? NAMED[e.toLowerCase()] : m;
        });
      }
    },
    unicode: {
      label: 'JavaScript \\u escapes',
      encode: function (s) { var o = ''; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); o += c < 128 && c >= 32 ? s[i] : '\\u' + c.toString(16).padStart(4, '0'); } return o; },
      decode: function (s) { return String(s).replace(/\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})|\\x([0-9a-f]{2})/gi, function (m, a, b, c) { return String.fromCodePoint(parseInt(a || b || c, 16)); }); }
    },
    hex: {
      label: 'Hex bytes (UTF-8)',
      encode: function (s) { return Array.from(enc(s)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join(' '); },
      decode: function (s) { var h = String(s).replace(/0x|[\s,:]/gi, ''); if (!/^([0-9a-f]{2})*$/i.test(h)) throw new Error('Hex needs pairs of 0-9 a-f'); var b = new Uint8Array(h.length / 2); for (var i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16); return dec(b); }
    }
  };
  function run(name, mode, text) {
    try { return { ok: true, text: CODECS[name][mode](text) }; }
    catch (e) { return { ok: false, message: (mode === 'decode' ? 'Could not decode: ' : 'Could not encode: ') + (e.message || e) }; }
  }
  /** code point table for text */
  function inspect(text) {
    return Array.from(String(text)).slice(0, 500).map(function (ch) {
      var cp = ch.codePointAt(0);
      return { char: ch, cp: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'), utf8: Array.from(enc(ch)).map(function (b) { return b.toString(16).toUpperCase().padStart(2, '0'); }).join(' ') };
    });
  }
  function parseUrl(s) {
    try {
      var u = new URL(String(s).trim()), params = [];
      u.searchParams.forEach(function (v, k) { params.push([k, v]); });
      return { ok: true, protocol: u.protocol, host: u.host, path: decodeURIComponent(u.pathname), hash: u.hash, params: params };
    } catch (e) { return { ok: false, message: 'Not a full URL (include https://)' }; }
  }
  function buildUrl(base, params) {
    var u = new URL(base); u.search = '';
    params.forEach(function (p) { if (p[0]) u.searchParams.append(p[0], p[1]); });
    return u.toString();
  }
  /** guess what a pasted string is */
  function detect(s) {
    s = String(s).trim();
    if (/^https?:\/\//i.test(s)) return 'url';
    if (/%[0-9a-f]{2}/i.test(s)) return 'url';
    if (/&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(s)) return 'html';
    if (/\\u[0-9a-f]{4}/i.test(s)) return 'unicode';
    if (s.length >= 8 && /^[A-Za-z0-9+/]+=*$/.test(s) && s.length % 4 === 0) return 'base64';
    if (s.length >= 8 && /^[A-Za-z0-9_-]+$/.test(s) && /[-_]/.test(s)) return 'base64url';
    return null;
  }
  return { CODECS: CODECS, run: run, inspect: inspect, parseUrl: parseUrl, buildUrl: buildUrl, detect: detect, bytesToB64: bytesToB64 };
});
