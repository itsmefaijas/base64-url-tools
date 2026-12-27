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

  var B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  function b32enc(bytes) {
    var out = '', bits = 0, val = 0;
    for (var i = 0; i < bytes.length; i++) { val = (val << 8) | bytes[i]; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
    if (bits > 0) out += B32[(val << (5 - bits)) & 31];
    while (out.length % 8) out += '=';
    return out;
  }
  function b32dec(s) {
    var c = String(s).toUpperCase().replace(/[\s=]/g, ''), bits = 0, val = 0, out = [];
    for (var i = 0; i < c.length; i++) { var k = B32.indexOf(c[i]); if (k < 0) throw new Error('Not valid Base32'); val = (val << 5) | k; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
    return new Uint8Array(out);
  }
  // Punycode (RFC 3492) for international domain names
  var PB = 36, TMIN = 1, TMAX = 26, SKEW = 38, DAMP = 700;
  function adapt(delta, num, first) { delta = first ? Math.floor(delta / DAMP) : delta >> 1; delta += Math.floor(delta / num); var k = 0; while (delta > ((PB - TMIN) * TMAX) >> 1) { delta = Math.floor(delta / (PB - TMIN)); k += PB; } return k + Math.floor((PB - TMIN + 1) * delta / (delta + SKEW)); }
  function digit(d) { return String.fromCharCode(d < 26 ? 97 + d : 22 + d); }
  function punyEncodeLabel(label) {
    var cps = Array.from(label).map(function (c) { return c.codePointAt(0); }), out = cps.filter(function (c) { return c < 128; }).map(function (c) { return String.fromCharCode(c); }).join('');
    var b = out.length, h = b, n = 128, delta = 0, bias = 72;
    if (b === cps.length) return label;
    if (b) out += '-';
    while (h < cps.length) {
      var m = Math.min.apply(null, cps.filter(function (c) { return c >= n; }));
      delta += (m - n) * (h + 1); n = m;
      cps.forEach(function (c) {
        if (c < n) delta++;
        if (c === n) { var q = delta; for (var k = PB; ; k += PB) { var t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias; if (q < t) break; out += digit(t + (q - t) % (PB - t)); q = Math.floor((q - t) / (PB - t)); } out += digit(q); bias = adapt(delta, h + 1, h === b); delta = 0; h++; }
      });
      delta++; n++;
    }
    return 'xn--' + out;
  }
  function punyDecodeLabel(label) {
    if (!/^xn--/i.test(label)) return label;
    var s = label.slice(4).toLowerCase(), basic = s.lastIndexOf('-'), out = basic > 0 ? Array.from(s.slice(0, basic)).map(function (c) { return c.codePointAt(0); }) : [];
    var n = 128, i = 0, bias = 72, pos = basic > 0 ? basic + 1 : 0;
    while (pos < s.length) {
      var oldi = i, w = 1;
      for (var k = PB; ; k += PB) {
        if (pos >= s.length) throw new Error('Bad punycode');
        var c = s.charCodeAt(pos++), d = c - 48 < 10 ? c - 22 : c - 97 < 26 ? c - 97 : 36;
        if (d >= PB) throw new Error('Bad punycode');
        i += d * w; var t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias; if (d < t) break; w *= PB - t;
      }
      bias = adapt(i - oldi, out.length + 1, oldi === 0); n += Math.floor(i / (out.length + 1)); i %= out.length + 1;
      out.splice(i++, 0, n);
    }
    return String.fromCodePoint.apply(null, out);
  }
  function mapDomain(s, fn) { var m = /^([a-z]+:\/\/)?([^\/?#:]+)(.*)$/i.exec(String(s).trim()); if (!m) return s; return (m[1] || '') + m[2].split('.').map(fn).join('.') + m[3]; }

  CODECS.base32 = { label: 'Base32', encode: function (s) { return b32enc(enc(s)); }, decode: function (s) { return dec(b32dec(s)); } };
  CODECS.binary = {
    label: 'Binary (UTF-8 bits)',
    encode: function (s) { return Array.from(enc(s)).map(function (b) { return b.toString(2).padStart(8, '0'); }).join(' '); },
    decode: function (s) { var c = String(s).replace(/\s+/g, ''); if (!/^([01]{8})*$/.test(c)) throw new Error('Binary needs groups of 8 bits'); var b = new Uint8Array(c.length / 8); for (var i = 0; i < b.length; i++) b[i] = parseInt(c.substr(i * 8, 8), 2); return dec(b); }
  };
  CODECS.rot13 = { label: 'ROT13', encode: rot13, decode: rot13 };
  function rot13(s) { return String(s).replace(/[a-z]/gi, function (c) { var b = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + 13) % 26 + b); }); }
  CODECS.punycode = {
    label: 'Punycode (domain names)',
    encode: function (s) { return mapDomain(s, function (l) { return punyEncodeLabel(l.toLowerCase()); }); },
    decode: function (s) { return mapDomain(s, punyDecodeLabel); }
  };

  /** Keep decoding while the text still looks encoded (for double-encoded links). */
  function deepDecode(text, max) {
    var steps = [], cur = String(text);
    for (var i = 0; i < (max || 6); i++) {
      var g = detect(cur); if (!g) break;
      var r = run(g, 'decode', cur); if (!r.ok || r.text === cur) break;
      steps.push({ codec: g, text: r.text }); cur = r.text;
    }
    return { text: cur, steps: steps };
  }
  /** Add UTM tags to a link. Empty fields are left out; other parameters are kept. */
  function utm(base, f) {
    var u = new URL(String(base).trim());
    ['source', 'medium', 'campaign', 'term', 'content'].forEach(function (k) { var v = (f[k] || '').trim(); u.searchParams.delete('utm_' + k); if (v) u.searchParams.set('utm_' + k, v); });
    return u.toString();
  }
  /** Split a data: URI into its type and bytes. */
  function parseDataUri(s) {
    var m = /^data:([^;,]*)((?:;[^;,]*)*?)(;base64)?,(.*)$/is.exec(String(s).trim());
    if (!m) return { ok: false, message: 'Not a data: URI' };
    var bytes;
    try { bytes = m[3] ? b64ToBytes(m[4]) : enc(decodeURIComponent(m[4])); } catch (e) { return { ok: false, message: 'Could not read the data: ' + e.message }; }
    return { ok: true, type: m[1] || 'text/plain', bytes: bytes };
  }
  var SIGS = [['89504e47', 'image/png', 'png'], ['ffd8ff', 'image/jpeg', 'jpg'], ['47494638', 'image/gif', 'gif'], ['25504446', 'application/pdf', 'pdf'], ['504b0304', 'application/zip', 'zip'], ['52494646', 'image/webp', 'webp']];
  /** File type from the first bytes. */
  function sniff(bytes) {
    var h = Array.from(bytes.slice(0, 4)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    for (var i = 0; i < SIGS.length; i++) if (h.indexOf(SIGS[i][0]) === 0) return { type: SIGS[i][1], ext: SIGS[i][2] };
    return null;
  }

  return { deepDecode: deepDecode, utm: utm, parseDataUri: parseDataUri, sniff: sniff, b64ToBytes: b64ToBytes, CODECS: CODECS, run: run, inspect: inspect, parseUrl: parseUrl, buildUrl: buildUrl, detect: detect, bytesToB64: bytesToB64 };
});
