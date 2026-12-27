(function () {
  'use strict';
  var C = window.Codecs, $ = function (id) { return document.getElementById(id); }, mode = 'base64', params = [];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  Object.keys(C.CODECS).forEach(function (k) {
    var b = el('button', null, C.CODECS[k].label); b.type = 'button'; b.dataset.k = k;
    b.onclick = function () { setMode(k); }; $('tabs').appendChild(b);
  });
  function setMode(k) { mode = k; Array.prototype.forEach.call($('tabs').children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === k)); }); }
  var decodedBytes = null, decodedType = null;
  function b64Preview(dir) {
    $('b64file').hidden = true; decodedBytes = null;
    if (dir !== 'decode' || (mode !== 'base64' && mode !== 'base64url')) return;
    try { var b = C.b64ToBytes($('in').value), t = C.sniff(b); } catch (e) { return; }
    if (!t) return;
    decodedBytes = b; decodedType = t; $('b64file').hidden = false;
    $('b64info').textContent = 'This Base64 holds a ' + t.ext.toUpperCase() + ' file (' + b.length.toLocaleString() + ' bytes).';
    if (/^image\//.test(t.type)) { $('b64prev').src = 'data:' + t.type + ';base64,' + C.bytesToB64(b); $('b64prev').hidden = false; } else $('b64prev').hidden = true;
  }
  function download(bytes, type, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  function go(dir) {
    var r = C.run(mode, dir, $('in').value);
    if (!r.ok && dir === 'decode') { b64Preview(dir); if (decodedBytes) { $('out').value = ''; $('msg').textContent = 'Decoded to a file, not text.'; $('msg').className = 'ok'; return; } }
    else b64Preview(dir);
    if (r.ok) { $('out').value = r.text; $('msg').textContent = C.CODECS[mode].label + ' ' + dir + 'd · ' + r.text.length + ' characters'; $('msg').className = 'ok'; }
    else { $('msg').textContent = r.message; $('msg').className = 'error'; }
  }
  function chars() {
    var tb = $('chars'); tb.textContent = '';
    C.inspect($('in').value).forEach(function (x) { var tr = el('tr'); tr.appendChild(el('td', 'c', x.char === ' ' ? '␠' : x.char)); tr.appendChild(el('td', null, x.cp)); tr.appendChild(el('td', null, x.utf8)); tb.appendChild(tr); });
  }
  function hint() { var g = C.detect($('in').value); if (g && g !== mode) { $('msg').textContent = 'This looks like ' + C.CODECS[g].label + ': pick it and press Decode.'; $('msg').className = 'note'; } }
  $('enc').onclick = function () { go('encode'); }; $('dec').onclick = function () { go('decode'); };
  $('deep').onclick = function () {
    var d = C.deepDecode($('in').value);
    if (!d.steps.length) { $('msg').textContent = 'Nothing to decode: the text does not look encoded.'; $('msg').className = 'note'; return; }
    $('out').value = d.text; $('msg').textContent = 'Decoded ' + d.steps.length + ' time(s): ' + d.steps.map(function (x) { return C.CODECS[x.codec].label; }).join(' → '); $('msg').className = 'ok';
  };
  $('b64dl').onclick = function () { if (decodedBytes) download(decodedBytes, decodedType.type, 'decoded.' + decodedType.ext); };
  function tagged() {
    try { var link = C.utm($('uBase').value, { source: $('uSource').value, medium: $('uMedium').value, campaign: $('uCampaign').value, term: $('uTerm').value, content: $('uContent').value }); $('uOut').textContent = link; return link; }
    catch (e) { $('uOut').textContent = 'Type a full link starting with https://'; return null; }
  }
  ['uBase', 'uSource', 'uMedium', 'uCampaign', 'uTerm', 'uContent'].forEach(function (id) { $(id).addEventListener('input', tagged); });
  $('uCopy').onclick = function () { var l = tagged(); if (l && navigator.clipboard) navigator.clipboard.writeText(l); };
  $('uEdit').onclick = function () { var l = tagged(); if (!l) return; $('url').value = l; readUrl(); $('url').scrollIntoView({ behavior: 'smooth' }); };
  var dataFile = null;
  $('dataIn').addEventListener('input', function () {
    var v = $('dataIn').value.trim(); dataFile = null; $('dataDl').disabled = true;
    if (!v) { $('dataInfo').textContent = ''; return; }
    var r = C.parseDataUri(v); if (!r.ok) { $('dataInfo').textContent = r.message; return; }
    var t = C.sniff(r.bytes); dataFile = { bytes: r.bytes, type: r.type, ext: t ? t.ext : (r.type.split('/')[1] || 'bin').replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'bin' };
    $('dataInfo').textContent = r.type + ' · ' + r.bytes.length.toLocaleString() + ' bytes'; $('dataDl').disabled = false;
  });
  $('dataDl').onclick = function () { if (dataFile) download(dataFile.bytes, dataFile.type, 'file.' + dataFile.ext); };
  tagged();
  $('swap').onclick = function () { $('in').value = $('out').value; chars(); };
  $('copy').onclick = function () { if (navigator.clipboard) navigator.clipboard.writeText($('out').value); };
  $('in').addEventListener('input', function () { chars(); hint(); });
  // URL editor
  function readUrl() {
    var r = C.parseUrl($('url').value);
    if (!r.ok) { $('urlInfo').textContent = r.message; params = []; drawParams(); return; }
    $('urlInfo').textContent = r.protocol + '//' + r.host + r.path + (r.hash ? ' · ' + r.hash : '') + ' · ' + r.params.length + ' parameter(s)';
    params = r.params; drawParams();
  }
  function writeUrl() { try { var u = new URL($('url').value.trim()), keep = u.hash; var s = C.buildUrl($('url').value.trim(), params); $('url').value = keep && s.indexOf('#') < 0 ? s + keep : s; } catch (e) {} }
  function drawParams() {
    var tb = $('params'); tb.textContent = '';
    params.forEach(function (p, i) {
      var tr = el('tr');
      [0, 1].forEach(function (j) { var td = el('td'), inp = el('input'); inp.value = p[j]; inp.setAttribute('aria-label', (j ? 'Value ' : 'Key ') + (i + 1)); inp.oninput = function () { params[i][j] = inp.value; writeUrl(); }; td.appendChild(inp); tr.appendChild(td); });
      var td = el('td'), x = el('button', null, '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Remove'); x.onclick = function () { params.splice(i, 1); writeUrl(); drawParams(); }; td.appendChild(x); tr.appendChild(td);
      tb.appendChild(tr);
    });
  }
  $('url').addEventListener('input', readUrl);
  $('addParam').onclick = function () { params.push(['key', 'value']); writeUrl(); drawParams(); };
  $('copyUrl').onclick = function () { if (navigator.clipboard) navigator.clipboard.writeText($('url').value); };
  // data URI
  $('file').addEventListener('change', function () {
    var f = $('file').files[0]; if (!f) return;
    if (f.size > 5 * 1024 * 1024) { $('fileInfo').textContent = 'Files over 5 MB make very long data URIs; pick a smaller file.'; return; }
    f.arrayBuffer().then(function (buf) {
      var uri = 'data:' + (f.type || 'application/octet-stream') + ';base64,' + C.bytesToB64(new Uint8Array(buf));
      $('dataUri').value = uri; $('fileInfo').textContent = f.name + ' · ' + f.size.toLocaleString() + ' bytes → ' + uri.length.toLocaleString() + ' characters';
      if (/^image\//.test(f.type)) { $('prev').src = uri; $('prev').hidden = false; } else $('prev').hidden = true;
    });
  });
  setMode('base64'); go('encode'); chars(); readUrl();
})();
