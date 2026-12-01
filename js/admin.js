// Back-office de Platet (admin.html): productos con foto, categorías,
// modificadores, usuarios, horario QR, datos del negocio, voz/IA, copias de
// seguridad e informes de ventas. Usa el mismo Store que el TPV, así que los
// cambios se ven al momento en el TPV y en la carta QR.
(function () {
  'use strict';

  var P = window.Platet;
  var fmt = P.fmt, esc = P.esc, round2 = P.round2;
  var I = I18N.init('platet-lang-pos');
  var t = function (k, v) { return I.t(k, v); };

  var A = {
    user: null,
    sec: 'panel',
    menu: P.DEFAULT_MENU,
    mods: P.DEFAULT_MODS,
    users: P.DEFAULT_USERS,
    settings: P.DEFAULT_SETTINGS,
    qr: P.DEFAULT_QR,
    layout: P.LAYOUT,
    temp: {},
    sales: {},
    archive: null,
    q: '',
    catF: '',
    range: 'today',
    from: '',
    to: ''
  };
  try { A.sec = sessionStorage.getItem('platet-adm-sec') || 'panel'; } catch (e) { /* ignorar */ }

  var app = document.getElementById('app');
  var modal = document.getElementById('modal');
  var modalBox = document.getElementById('modal-box');

  // ---------------------------------------------------------------- datos

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function saveMenu(menu) { A.menu = menu; return Store.set('menu', menu); }
  function saveMods(mods) { A.mods = mods; return Store.set('mods', mods); }
  function saveUsers(users) {
    if (!users.some(function (u) { return u.admin; })) { toast(t('msg.needAdmin')); render(); return; }
    A.users = users;
    return Store.set('users', users);
  }
  function locate(pid) {
    for (var ci = 0; ci < A.menu.length; ci++) {
      var items = A.menu[ci].items || [];
      for (var ii = 0; ii < items.length; ii++) if (items[ii].id === pid) return { ci: ci, ii: ii };
    }
    return null;
  }

  // ---------------------------------------------------------------- render

  var raf = 0;
  function later() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; render(); }); }

  function render() {
    // no repintar mientras se escribe en un campo editable en línea
    var a = document.activeElement;
    if (a && app.contains(a) && a.dataset && a.dataset.edit && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'checkbox') {
      A.dirty = true;
      return;
    }
    A.dirty = false;
    var fid = a && a.id && app.contains(a) ? a.id : null;
    var sel = fid && a.selectionStart;
    if (Store.mode === 'cloud' && !Store.hasAuth) app.innerHTML = viewNoAuth();
    else if (!A.user) app.innerHTML = viewLogin();
    else app.innerHTML = shell();
    if (fid) {
      var n = document.getElementById(fid);
      if (n) { n.focus(); try { if (sel != null) n.setSelectionRange(sel, sel); } catch (e) { /* ignorar */ } }
    }
  }
  app.addEventListener('focusout', function () { setTimeout(function () { if (A.dirty) render(); }, 0); });

  function langSwitch() {
    return '<span class="lang">' + Object.keys(I.LANGS).map(function (l) {
      return '<button class="' + (I.lang === l ? 'on' : '') + '" data-act="lang" data-l="' + l + '">' + I.LANGS[l] + '</button>';
    }).join('') + '</span>';
  }

  function viewNoAuth() {
    return '<section class="login-adm card"><h2>' + t('adm.loginTitle') + '</h2><p>' + t('setup.p1') + '</p>' +
      '<a class="btn primary" href="pos.html">' + t('adm.toPos') + '</a></section>';
  }

  function viewLogin() {
    var admins = A.users.map(function (u, i) { return { u: u, i: i }; }).filter(function (x) { return x.u.admin; });
    return '<section class="login-adm card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2>' + t('adm.loginTitle') + '</h2>' + langSwitch() + '</div>' +
      '<p class="muted">' + t('adm.loginHelp') + '</p><div class="user-grid">' +
      admins.map(function (x) { return '<button class="user-tile" data-act="pick-user" data-i="' + x.i + '">' + esc(x.u.name) + '</button>'; }).join('') +
      '</div><p style="margin-top:20px"><a href="pos.html">' + t('adm.toPos') + '</a></p></section>';
  }

  var SECTIONS = [
    ['panel', 'adm.nav.panel', secPanel],
    ['products', 'adm.nav.products', secProducts],
    ['import', 'adm.nav.import', secImport],
    ['cats', 'adm.nav.cats', secCats],
    ['customers', 'adm.nav.customers', secCustomers],
    ['tarifas', 'adm.nav.tarifas', secTarifas],
    ['promos', 'adm.nav.promos', secPromos],
    ['buffet', 'adm.nav.buffet', secBuffet],
    ['loyalty', 'adm.nav.loyalty', secLoyalty],
    ['mods', 'adm.nav.mods', secMods],
    ['tables', 'adm.nav.tables', secTables],
    ['hours', 'adm.nav.hours', secHours],
    ['users', 'adm.nav.users', secUsers],
    ['audit', 'adm.nav.audit', secAudit],
    ['devices', 'adm.nav.devices', secDevices],
    ['business', 'adm.nav.business', secBusiness],
    ['ticket', 'adm.nav.ticket', secTicket],
    ['voice', 'adm.nav.voice', secVoice],
    ['backup', 'adm.nav.backup', secBackup]
  ];

  function shell() {
    var sec = SECTIONS.filter(function (s) { return s[0] === A.sec; })[0] || SECTIONS[0];
    var body = sec[2]();
    return '<div class="adm-shell"><nav class="adm-nav"><div class="brand-sm">🍴 Platet<small>' + t('adm.title') + ' · ' + esc(A.user.name) + '</small></div>' +
      SECTIONS.map(function (s) {
        return '<button class="' + (s[0] === sec[0] ? 'on' : '') + '" data-act="sec" data-s="' + s[0] + '">' + t(s[1]) + '</button>';
      }).join('') +
      '<div class="spacer"></div>' + langSwitch() +
      '<a href="pos.html">' + t('adm.toPos') + '</a><button data-act="logout">⎋ ' + t('tb.logout') + '</button></nav>' +
      '<section class="adm-main"><header class="adm-head"><h1>' + t(sec[1]).replace(/^\S+\s/, '') + '</h1>' + (body.head || '') + '</header>' +
      '<div class="adm-body">' + body.html + '</div></section></div>';
  }

  // ---------------------------------------------------------------- imágenes

  function imgTag(key, v, fallback, cls) {
    var url = v ? Store.imageURL(key, v, later) : '';
    return '<div class="' + (cls || 'thumb') + '">' + (url ? '<img src="' + url + '" alt="">' : esc(fallback || '🍽️')) + '</div>';
  }

  // Reduce la foto a 600 px como máximo y la pasa a JPEG (unos 40-80 KB).
  function compress(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, 600 / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        var g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var q = 0.82, d = c.toDataURL('image/jpeg', q);
        while (d.length > 160000 && q > 0.4) { q -= 0.12; d = c.toDataURL('image/jpeg', q); }
        resolve(d);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('img')); };
      img.src = url;
    });
  }

  // ---------------------------------------------------------------- productos

  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  function secProducts() {
    var q = norm(A.q);
    var rows = [];
    A.menu.forEach(function (c) {
      if (A.catF && c.id !== A.catF) return;
      (c.items || []).forEach(function (it, ii) {
        if (q && [it.name, it.en, it.zh].map(norm).join(' ').indexOf(q) < 0) return;
        rows.push({ c: c, it: it, ii: ii, last: ii === c.items.length - 1 });
      });
    });
    var head = '<div class="toolbar"><input id="q" type="search" placeholder="' + t('adm.search') + '" value="' + esc(A.q) + '">' +
      '<select data-act-change="catF">' + '<option value="">' + t('adm.allCats') + '</option>' +
      A.menu.map(function (c) { return '<option value="' + esc(c.id) + '"' + (A.catF === c.id ? ' selected' : '') + '>' + esc(c.icon || '') + ' ' + esc(P.tr(c, I.lang)) + '</option>'; }).join('') +
      '</select><button class="btn primary" data-act="prod-new">' + t('adm.newProduct') + '</button></div>';
    var html = '<div class="card" style="padding:0;overflow:hidden"><div class="scroll-x"><table class="grid"><tr>' +
      '<th>' + t('adm.col.photo') + '</th><th>' + t('adm.col.product') + '</th><th class="hide-sm">' + t('adm.col.cat') + '</th><th class="num">' + t('adm.col.price') + '</th>' +
      '<th>' + t('adm.col.avail') + '</th><th class="hide-sm">' + t('adm.col.allergens') + '</th><th></th></tr>' +
      rows.map(function (r) {
        var it = r.it, id = esc(it.id);
        return '<tr class="' + (it.available === false ? 'off-row' : '') + '">' +
          '<td>' + imgTag('p-' + it.id, it.img, r.c.icon) + '</td>' +
          '<td><b>' + esc(it.name) + '</b>' + (it.combo ? ' <span class="chip">📋 ' + t('adm.comboBadge') + ' · ' + it.combo.courses.length + '</span>' : '') + (it.sizes && it.sizes.length ? ' <span class="chip">📏 ' + it.sizes.map(function (x) { return esc(x.name) + ' ' + fmt(x.price); }).join(' / ') + '</span>' : '') + ((it.en || it.zh) ? '<small>' + esc([it.en, it.zh].filter(Boolean).join(' · ')) + '</small>' : '') + '</td>' +
          '<td class="hide-sm">' + esc(r.c.icon || '') + ' ' + esc(P.tr(r.c, I.lang)) + '</td>' +
          '<td class="num">' + fmt(it.price) + '</td>' +
          '<td><label class="switch"><input type="checkbox" data-edit="avail" data-pid="' + id + '"' + (it.available !== false ? ' checked' : '') + '><span></span></label></td>' +
          '<td class="hide-sm al">' + (it.allergens || []).map(function (a) {
            var al = P.ALLERGENS.filter(function (x) { return x.id === a; })[0];
            return al ? '<span title="' + esc(P.tr(al, I.lang)) + '">' + al.icon + '</span>' : '';
          }).join('') + '</td>' +
          '<td><div class="row-actions">' +
          '<button class="icon-btn" title="' + t('adm.edit') + '" data-act="prod-edit" data-pid="' + id + '">✏️</button>' +
          '<button class="icon-btn" title="' + t('adm.duplicate') + '" data-act="prod-dup" data-pid="' + id + '">⧉</button>' +
          (A.catF ? '<button class="icon-btn" title="' + t('adm.up') + '" data-act="prod-move" data-d="-1" data-pid="' + id + '"' + (r.ii === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button class="icon-btn" title="' + t('adm.down') + '" data-act="prod-move" data-d="1" data-pid="' + id + '"' + (r.last ? ' disabled' : '') + '>↓</button>' : '') +
          '<button class="icon-btn danger" title="' + t('adm.delete') + '" data-act="prod-del" data-pid="' + id + '">🗑️</button>' +
          '</div></td></tr>';
      }).join('') + '</table></div>' +
      (rows.length ? '' : '<p class="muted" style="padding:16px">' + t('adm.noResults') + '</p>') + '</div>' +
      '<p class="muted">' + t('adm.count', { n: rows.length }) + ' · ' + t('admin.soldOutNote') + '</p>';
    return { head: head, html: html };
  }

  // Selector de IVA: «general» (o el de la categoría) y los tipos habituales
  function vatSelect(val, inheritLabel) {
    var v = val === '' || val == null ? '' : String(Number(val));
    return '<select data-f="vat"><option value=""' + (v === '' ? ' selected' : '') + '>' + esc(inheritLabel) + '</option>' +
      P.VAT_RATES.map(function (r) { return '<option value="' + r + '"' + (v === String(r) ? ' selected' : '') + '>' + r + ' %</option>'; }).join('') + '</select>';
  }

  function openProduct(pid, catId) {
    var loc = pid ? locate(pid) : null;
    var cur = loc ? A.menu[loc.ci].items[loc.ii] : null;
    var st = cur ? clone(cur) : { name: '', en: '', zh: '', desc: '', desc_en: '', desc_zh: '', price: '', available: true, allergens: [], img: 0 };
    st.cat = loc ? A.menu[loc.ci].id : (catId || A.catF || (A.menu[0] && A.menu[0].id));
    st.allergens = st.allergens || [];
    st.combo = st.combo ? clone(st.combo) : null;
    st.sizes = (st.sizes || []).filter(Boolean).map(function (x) { return { name: x.name || '', en: x.en || '', zh: x.zh || '', price: x.price == null ? '' : String(x.price).replace('.', ',') }; });
    var photo = { data: null, removed: false };     // foto nueva sin guardar

    function field(k, label, type, extra) {
      var v = st[k] == null ? '' : st[k];
      if (type === 'textarea') return '<div class="field ' + (extra || '') + '"><label>' + label + '</label><textarea data-f="' + k + '" rows="2">' + esc(v) + '</textarea></div>';
      // precio: texto con teclado numérico, para poder escribir "9,50" con coma
      return '<div class="field ' + (extra || '') + '"><label>' + label + '</label><input type="text" data-f="' + k + '" value="' + esc(v) + '"' + (type === 'number' ? ' inputmode="decimal" placeholder="0,00"' : '') + '></div>';
    }
    function draw() {
      var cat = A.menu.filter(function (c) { return c.id === st.cat; })[0] || {};
      var prev = photo.data ? '<img src="' + photo.data + '" alt="">'
        : (!photo.removed && cur && cur.img ? (function () { var u = Store.imageURL('p-' + cur.id, cur.img, draw); return u ? '<img src="' + u + '" alt="">' : esc(cat.icon || '🍽️'); })() : esc(cat.icon || '🍽️'));
      var hasPhoto = photo.data || (!photo.removed && cur && cur.img);
      modalBox.className = 'modal-box wide';
      modalBox.innerHTML = '<h2>' + (cur ? t('adm.editProduct') : t('adm.newProduct').replace(/^\S+\s/, '')) + '</h2>' +
        '<div class="form-grid">' +
        field('name', t('adm.nameEs')) + field('price', t('adm.price'), 'number') +
        field('en', t('adm.nameEn')) + field('zh', t('adm.nameZh')) +
        field('barcode', t('adm.barcode')) +
        '<div class="field"><label>' + t('adm.vat') + '</label>' + vatSelect(st.vat, t('adm.vatInherit', { n: P.vatOf(A.menu.map(function (c) { return c.id === st.cat ? Object.assign({}, c, { items: [{ id: '_' }] }) : c; }), '_', A.settings.vat) })) + '</div>' +
        '<div class="field"><label>' + t('adm.col.cat') + '</label><select data-f="cat">' + A.menu.map(function (c) {
          return '<option value="' + esc(c.id) + '"' + (c.id === st.cat ? ' selected' : '') + '>' + esc(c.icon || '') + ' ' + esc(c.name) + '</option>';
        }).join('') + '</select></div>' +
        '<div class="field"><label>' + t('adm.col.avail') + '</label><label class="switch"><input type="checkbox" data-f="available"' + (st.available !== false ? ' checked' : '') + '><span></span></label></div>' +
        '<div class="field full"><label>' + t('adm.visual') + '</label><select data-f="visual">' +
          [['', t('adm.visualNone')], ['burger', t('adm.visualBurger')]].map(function (o) {
            return '<option value="' + o[0] + '"' + ((st.visual || '') === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
          }).join('') + '</select><p class="muted">' + t('adm.visualHelp') + '</p></div>' +
        '<div class="field full"><label>' + t('adm.photo') + '</label><div class="photo-box"><div class="preview">' + prev + '</div><div>' +
        '<label class="btn primary" style="display:inline-flex;align-items:center;cursor:pointer">' + t('adm.upload') + '<input id="ph-file" type="file" accept="image/*" hidden></label> ' +
        (hasPhoto ? '<button class="btn" data-k="nophoto">' + t('adm.removePhoto') + '</button>' : '') +
        '<p class="muted">' + t('adm.photoHelp') + '</p></div></div></div>' +
        field('desc', t('adm.descEs'), 'textarea', 'full') + field('desc_en', t('adm.descEn'), 'textarea') + field('desc_zh', t('adm.descZh'), 'textarea') +
        '<p class="muted full">' + t('adm.descHelp') + '</p>' +
        sizesEditor() +
        comboEditor() +
        '<div class="field full"><label>' + t('adm.col.allergens') + '</label><div class="allergen-pick">' + P.ALLERGENS.map(function (al) {
          return '<button class="' + (st.allergens.indexOf(al.id) >= 0 ? 'on' : '') + '" data-k="al:' + al.id + '">' + al.icon + ' ' + esc(P.tr(al, I.lang)) + '</button>';
        }).join('') + '</div><p class="muted">' + t('adm.allergensHelp') + '</p></div>' +
        '</div><div class="btn-row"><button class="btn" data-k="X">' + t('cancel') + '</button><button class="btn ok" data-k="OK" style="flex:1">' + t('save') + '</button></div>';
      modalBox.querySelectorAll('[data-f]').forEach(function (el) {
        var ev = el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input';
        el.addEventListener(ev, function () { st[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; });
      });
      document.getElementById('ph-file').onchange = function (e) {
        var f = e.target.files[0];
        if (!f) return;
        compress(f).then(function (d) { photo.data = d; photo.removed = false; draw(); }).catch(function () { toast(t('adm.photoErr')); });
      };
      modalBox.querySelectorAll('[data-sf]').forEach(function (el) {
        el.addEventListener('input', function () { st.sizes[+el.dataset.si][el.dataset.sf] = el.value; });
      });
      modalBox.querySelectorAll('[data-cf]').forEach(function (el) {
        el.addEventListener('input', function () { var c = st.combo.courses[+el.dataset.ci]; c[el.dataset.cf] = el.dataset.cf === 'pick' ? Math.max(1, Number(el.value) || 1) : el.value; });
      });
      modalBox.querySelectorAll('[data-of]').forEach(function (el) {
        el.addEventListener('input', function () { st.combo.courses[+el.dataset.ci].options[+el.dataset.oi].extra = round2(String(el.value).replace(',', '.')) || 0; });
      });
    }
    // Formatos (lata, botella, 1 L…): cada uno con su precio. Al marcar el producto en el TPV o en el QR se elige el formato.
    function sizesEditor() {
      if (st.combo) return '';
      return '<div class="field full sizes-ed"><label>' + t('adm.sizes') + '</label>' +
        (A.settings.useSizes === false ? '<p class="warn-txt">' + t('adm.sizesOff') + '</p>' : '') +
        st.sizes.map(function (x, i) {
          var d = 'data-si="' + i + '"';
          return '<div class="size-row">' +
            '<input type="text" data-sf="name" ' + d + ' value="' + esc(x.name) + '" placeholder="' + esc(t('adm.sizeName')) + '">' +
            '<input type="text" data-sf="en" ' + d + ' value="' + esc(x.en) + '" placeholder="EN">' +
            '<input type="text" data-sf="zh" ' + d + ' value="' + esc(x.zh) + '" placeholder="中文">' +
            '<input type="text" inputmode="decimal" data-sf="price" ' + d + ' value="' + esc(x.price) + '" placeholder="€" class="sz-price">' +
            '<button class="icon-btn danger" data-k="sdel:' + i + '">🗑️</button></div>';
        }).join('') +
        '<button class="btn" data-k="sadd">' + t('adm.sizeAdd') + '</button> <span class="muted">' + t('adm.sizesHelp') + '</span></div>';
    }
    // Menú con platos a elegir: platos (primero, segundo…) y sus opciones
    function comboEditor() {
      var html = '<div class="field full combo-ed"><label class="chk-line"><input type="checkbox" data-k="combo-toggle"' + (st.combo ? ' checked' : '') + '> ' + t('adm.combo') + '</label>';
      if (!st.combo) return html + '</div>';
      html += st.combo.courses.map(function (c, ci) {
        var d = 'data-ci="' + ci + '"';
        return '<div class="combo-course"><div class="combo-head">' +
          '<input type="text" data-cf="name" ' + d + ' value="' + esc(c.name || '') + '" placeholder="' + t('adm.coursePh') + '">' +
          '<input type="text" data-cf="en" ' + d + ' value="' + esc(c.en || '') + '" placeholder="EN">' +
          '<input type="text" data-cf="zh" ' + d + ' value="' + esc(c.zh || '') + '" placeholder="中文">' +
          '<label class="muted">' + t('adm.pick') + ' <input type="number" min="1" max="9" data-cf="pick" ' + d + ' value="' + (c.pick || 1) + '" style="width:56px"></label>' +
          '<button class="icon-btn danger" data-k="cdel:' + ci + '">🗑️</button></div>' +
          '<div class="combo-opts">' + c.options.map(function (o, oi) {
            return '<span class="chip">' + esc(P.comboOptName(A.menu, o, I.lang)) + ' <span class="muted">+€</span><input type="text" inputmode="decimal" data-of="extra" ' + d + ' data-oi="' + oi + '" value="' + (o.extra ? String(o.extra).replace('.', ',') : '') + '" placeholder="0"><button data-k="odel:' + ci + ':' + oi + '">✕</button></span>';
          }).join('') + '</div>' +
          '<div class="combo-add"><select id="osel-' + ci + '"><option value="">' + t('adm.optFromMenu') + '</option>' + A.menu.map(function (cat) {
            return '<optgroup label="' + esc(cat.name) + '">' + (cat.items || []).filter(function (x) { return !x.combo; }).map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>'; }).join('') + '</optgroup>';
          }).join('') + '</select><input type="text" id="oname-' + ci + '" placeholder="' + t('adm.optFree') + '"><button class="btn" data-k="oadd:' + ci + '">' + t('add') + '</button></div></div>';
      }).join('') + '<button class="btn" data-k="cadd">' + t('adm.addCourse') + '</button></div>';
      return html;
    }
    openModal('product', draw, function (k) {
      if (k === 'X') return closeModal();
      if (k === 'combo-toggle') { st.combo = st.combo ? null : { courses: [{ name: 'Primero', pick: 1, options: [] }] }; return draw(); }
      if (k === 'cadd') { st.combo.courses.push({ name: '', pick: 1, options: [] }); return draw(); }
      if (k === 'sadd') {
        st.sizes.push(st.sizes.length ? { name: '', en: '', zh: '', price: '' } : { name: '', en: '', zh: '', price: String(st.price || '').replace('.', ',') });
        return draw();
      }
      if (k.indexOf('sdel:') === 0) { st.sizes.splice(+k.slice(5), 1); return draw(); }
      if (k.indexOf('cdel:') === 0) { st.combo.courses.splice(+k.slice(5), 1); return draw(); }
      if (k.indexOf('odel:') === 0) { var od = k.split(':'); st.combo.courses[+od[1]].options.splice(+od[2], 1); return draw(); }
      if (k.indexOf('oadd:') === 0) {
        var ci = +k.slice(5), sel = document.getElementById('osel-' + ci).value, nm = document.getElementById('oname-' + ci).value.trim();
        if (sel) st.combo.courses[ci].options.push({ pid: sel });
        else if (nm) st.combo.courses[ci].options.push({ name: nm });
        return draw();
      }
      if (k === 'nophoto') { photo.data = null; photo.removed = true; return draw(); }
      if (k.indexOf('al:') === 0) {
        var a = k.slice(3), i = st.allergens.indexOf(a);
        if (i >= 0) st.allergens.splice(i, 1); else st.allergens.push(a);
        return draw();
      }
      if (k !== 'OK') return;
      var price = round2(String(st.price).replace(',', '.'));
      if (!String(st.name).trim() || String(st.price).trim() === '' || isNaN(price)) return toast(t('adm.required'));
      var menu = clone(A.menu);
      var id = cur ? cur.id : st.cat + '-' + Store.newId();
      var item = {
        id: id, name: String(st.name).trim(), en: String(st.en || '').trim(), zh: String(st.zh || '').trim(),
        desc: String(st.desc || '').trim(), desc_en: String(st.desc_en || '').trim(), desc_zh: String(st.desc_zh || '').trim(),
        price: price, available: st.available !== false, allergens: st.allergens.slice(), img: cur && !photo.removed ? (cur.img || 0) : 0,
        barcode: String(st.barcode || '').trim()
      };
      if (st.vat !== '' && st.vat != null && !isNaN(Number(st.vat))) item.vat = Number(st.vat);
      // formatos: los que tienen nombre y precio
      if (!st.combo) {
        var sizes = st.sizes.filter(function (x) { return String(x.name).trim() && String(x.price).trim() !== '' && !isNaN(round2(String(x.price).replace(',', '.'))); })
          .map(function (x) { return { name: String(x.name).trim(), en: String(x.en || '').trim(), zh: String(x.zh || '').trim(), price: round2(String(x.price).replace(',', '.')) }; });
        if (sizes.length) item.sizes = sizes;
      }
      // vista animada en el pedido QR (no vale para menús con platos a elegir)
      if (st.visual && !st.combo) item.visual = st.visual;
      if (st.combo) {
        var courses = st.combo.courses.filter(function (c) { return c.options.length; })
          .map(function (c) { return Object.assign({}, c, { name: String(c.name || '').trim() || '—' }); });
        if (courses.length) item.combo = { courses: courses };
      }
      var key = 'p-' + id;
      var p = Promise.resolve();
      if (photo.data) { item.img = Date.now(); p = Store.putImage(key, photo.data, item.img); }
      else if (photo.removed && cur && cur.img) p = Store.removeImage(key);
      var ci = menu.findIndex(function (c) { return c.id === st.cat; });
      if (loc && menu[loc.ci].id === st.cat) menu[loc.ci].items[loc.ii] = item;
      else {
        if (loc) menu[loc.ci].items.splice(loc.ii, 1);
        menu[ci].items = menu[ci].items || [];
        menu[ci].items.push(item);
      }
      p.then(function () {
        saveMenu(menu);
        closeModal();
        toast(t('adm.saved'));
      }).catch(function (e) { toast(t('sync.storageErr', { e: e.message })); });
    });
  }

  // ---------------------------------------------------------------- categorías

  function secCats() {
    var head = '<div class="toolbar"><button class="btn primary" data-act="cat-new">' + t('adm.newCat') + '</button></div>';
    var kc = A.qr.kitchenCats || [];
    var html = '<div class="card" style="padding:0;overflow:hidden"><div class="scroll-x"><table class="grid"><tr><th>' + t('adm.col.photo') + '</th><th>' + t('adm.col.cat') + '</th>' +
      '<th class="num">' + t('adm.col.items') + '</th><th>' + t('adm.col.kitchen') + '</th><th></th></tr>' +
      A.menu.map(function (c, ci) {
        var id = esc(c.id);
        return '<tr><td>' + imgTag('c-' + c.id, c.img, c.icon) + '</td>' +
          '<td><b>' + esc(c.name) + '</b>' + ((c.en || c.zh) ? '<small>' + esc([c.en, c.zh].filter(Boolean).join(' · ')) + '</small>' : '') + '</td>' +
          '<td class="num">' + (c.items || []).length + '</td>' +
          '<td><label class="switch"><input type="checkbox" data-edit="kitchen" data-cid="' + id + '"' + (kc.indexOf(c.id) >= 0 ? ' checked' : '') + '><span></span></label></td>' +
          '<td><div class="row-actions">' +
          '<button class="icon-btn" title="' + t('adm.edit') + '" data-act="cat-edit" data-cid="' + id + '">✏️</button>' +
          '<button class="icon-btn" title="' + t('adm.up') + '" data-act="cat-move" data-d="-1" data-cid="' + id + '"' + (ci === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button class="icon-btn" title="' + t('adm.down') + '" data-act="cat-move" data-d="1" data-cid="' + id + '"' + (ci === A.menu.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button class="icon-btn" title="' + t('adm.nav.products') + '" data-act="cat-products" data-cid="' + id + '">🍽️</button>' +
          '<button class="icon-btn danger" title="' + t('adm.delete') + '" data-act="cat-del" data-cid="' + id + '">🗑️</button>' +
          '</div></td></tr>';
      }).join('') + '</table></div></div><p class="muted">' + t('sch.cats') + ': ' + t('sch.help') + '</p>';
    return { head: head, html: html };
  }

  function openCat(cid) {
    var ci = cid ? A.menu.findIndex(function (c) { return c.id === cid; }) : -1;
    var cur = ci >= 0 ? A.menu[ci] : null;
    var st = cur ? { name: cur.name, en: cur.en || '', zh: cur.zh || '', icon: cur.icon || '', vat: cur.vat == null ? '' : cur.vat } : { name: '', en: '', zh: '', icon: '🍽️', vat: '' };
    var photo = { data: null, removed: false };
    function draw() {
      var prev = photo.data ? '<img src="' + photo.data + '" alt="">'
        : (!photo.removed && cur && cur.img ? (function () { var u = Store.imageURL('c-' + cur.id, cur.img, draw); return u ? '<img src="' + u + '" alt="">' : esc(st.icon); })() : esc(st.icon || '🍽️'));
      var hasPhoto = photo.data || (!photo.removed && cur && cur.img);
      modalBox.className = 'modal-box';
      modalBox.innerHTML = '<h2>' + (cur ? t('adm.editCat') : t('adm.newCat').replace(/^\S+\s/, '')) + '</h2>' +
        ['name', 'en', 'zh'].map(function (k) {
          return '<div class="field"><label>' + t(k === 'name' ? 'adm.nameEs' : k === 'en' ? 'adm.nameEn' : 'adm.nameZh') + '</label><input type="text" data-f="' + k + '" value="' + esc(st[k]) + '"></div>';
        }).join('') +
        '<div class="field"><label>' + t('adm.icon') + '</label><input type="text" data-f="icon" maxlength="4" value="' + esc(st.icon) + '" style="width:90px;font-size:22px"></div>' +
        '<div class="field"><label>' + t('adm.vatCat') + '</label>' + vatSelect(st.vat, t('adm.vatInherit', { n: Number(A.settings.vat) || 0 })) + '</div>' +
        '<div class="field"><label>' + t('adm.photo') + '</label><div class="photo-box"><div class="preview">' + prev + '</div><div>' +
        '<label class="btn primary" style="display:inline-flex;align-items:center;cursor:pointer">' + t('adm.upload') + '<input id="ph-file" type="file" accept="image/*" hidden></label> ' +
        (hasPhoto ? '<button class="btn" data-k="nophoto">' + t('adm.removePhoto') + '</button>' : '') + '</div></div></div>' +
        '<div class="btn-row"><button class="btn" data-k="X">' + t('cancel') + '</button><button class="btn ok" data-k="OK" style="flex:1">' + t('save') + '</button></div>';
      modalBox.querySelectorAll('[data-f]').forEach(function (el) { el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function () { st[el.dataset.f] = el.value; }); });
      document.getElementById('ph-file').onchange = function (e) {
        var f = e.target.files[0];
        if (f) compress(f).then(function (d) { photo.data = d; photo.removed = false; draw(); }).catch(function () { toast(t('adm.photoErr')); });
      };
    }
    openModal('cat', draw, function (k) {
      if (k === 'X') return closeModal();
      if (k === 'nophoto') { photo.data = null; photo.removed = true; return draw(); }
      if (k !== 'OK') return;
      if (!String(st.name).trim()) return toast(t('adm.required'));
      var menu = clone(A.menu);
      var c = cur ? menu[ci] : { id: 'c' + Store.newId(), items: [] };
      c.name = String(st.name).trim(); c.en = String(st.en).trim(); c.zh = String(st.zh).trim(); c.icon = String(st.icon).trim() || '🍽️';
      if (st.vat !== '' && st.vat != null && !isNaN(Number(st.vat))) c.vat = Number(st.vat); else delete c.vat;
      var key = 'c-' + c.id, p = Promise.resolve();
      if (photo.data) { c.img = Date.now(); p = Store.putImage(key, photo.data, c.img); }
      else if (photo.removed && cur && cur.img) { c.img = 0; p = Store.removeImage(key); }
      if (!cur) menu.push(c);
      p.then(function () { saveMenu(menu); closeModal(); toast(t('adm.saved')); });
    });
  }

  // ---------------------------------------------------------------- tarifas y happy hour

  function saveTarifas(list) { A.tarifas = list; return Store.set('public/tarifas', list); }

  function secTarifas() {
    var list = A.tarifas || [], days = t('sch.days');
    var sample = A.menu.reduce(function (a, c) { return a || (c.items || [])[0]; }, null);
    var head = '<div class="toolbar"><button class="btn primary" data-act="tar-new" data-tpl="">' + t('adm.tar.new') + '</button>' +
      '<button class="btn" data-act="tar-new" data-tpl="terraza">' + t('adm.tar.tplTerraza') + '</button>' +
      '<button class="btn" data-act="tar-new" data-tpl="happy">' + t('adm.tar.tplHappy') + '</button></div>';
    var html = '<p class="muted">' + t('adm.tar.help') + '</p>' + (list.length ? '' : '<div class="card"><p class="muted">' + t('adm.tar.none') + '</p></div>') +
      list.map(function (x, i) {
        var d = 'data-ti="' + i + '"';
        var ex = (x.cats && x.cats.length ? (A.menu.filter(function (c) { return c.id === x.cats[0]; })[0] || {}).items || [] : [])[0] || sample;
        return '<div class="card tarifa' + (x.active ? '' : ' off') + '"><div class="tar-head">' +
          '<input type="text" class="tar-name" data-edit="tar" data-k="name" ' + d + ' value="' + esc(x.name) + '">' +
          '<label class="switch" title="' + t('adm.tar.active') + '"><input type="checkbox" data-edit="tar" data-k="active" ' + d + (x.active ? ' checked' : '') + '><span></span></label>' +
          '<button class="icon-btn" data-act="tar-move" data-d="-1" ' + d + (i === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button class="icon-btn" data-act="tar-move" data-d="1" ' + d + (i === list.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button class="icon-btn danger" data-act="tar-del" ' + d + '>🗑️</button></div>' +
          '<div class="field"><label>' + t('adm.tar.pct') + '</label><input type="text" inputmode="decimal" style="max-width:120px" data-edit="tar" data-k="pct" ' + d + ' value="' + (x.pct || 0) + '"> <small class="muted">' + t('adm.tar.pctHelp') +
          (ex ? ' · ' + t('adm.tar.example', { a: esc(ex.name) + ' ' + fmt(ex.price), b: fmt(P.priceWith(A.menu, ex, x)) }) : '') + '</small></div>' +
          '<h4>' + t('adm.tar.cats') + '</h4><div class="chips-sel">' + A.menu.map(function (c) {
            return '<label class="chk"><input type="checkbox" data-edit="tar-set" data-k="cats" data-v="' + esc(c.id) + '" ' + d + ((x.cats || []).indexOf(c.id) >= 0 ? ' checked' : '') + '> ' + esc(c.icon || '') + ' ' + esc(P.tr(c, I.lang)) + '</label>';
          }).join('') + '</div>' +
          '<h4>' + t('adm.tar.tables') + '</h4><div class="chips-sel">' + A.layout.map(function (tb) {
            return '<label class="chk"><input type="checkbox" data-edit="tar-set" data-k="tables" data-v="' + esc(tb.id) + '" ' + d + ((x.tables || []).indexOf(tb.id) >= 0 ? ' checked' : '') + '> ' + esc(tb.id) + '</label>';
          }).join('') + '</div>' +
          '<h4><label><input type="checkbox" data-edit="tar" data-k="useHours" ' + d + (x.useHours ? ' checked' : '') + '> ' + t('adm.tar.hours') + '</label></h4>' +
          (x.useHours ? '<div class="scroll-x"><table class="grid sch">' + [0, 1, 2, 3, 4, 5, 6].map(function (di) {
            return '<tr><td>' + days[di] + '</td><td><input type="text" data-edit="tar-day" data-di="' + di + '" ' + d + ' value="' + esc(((x.days || [])[di] || {}).h || '') + '" placeholder="18:00-20:00"></td>' +
              (di === 0 ? '<td><button class="btn mini" data-act="tar-alldays" ' + d + '>' + t('adm.tar.allDays') + '</button></td>' : '<td></td>') + '</tr>';
          }).join('') + '</table></div><p class="muted">' + t('sch.help').split('·')[0] + '</p>' : '') +
          '<h4>' + t('adm.tar.prices') + '</h4><div class="combo-opts">' + Object.keys(x.prices || {}).map(function (pid) {
            var it = P.findItem(A.menu, pid);
            return it ? '<span class="chip">' + esc(it.name) + ' <s class="muted">' + fmt(it.price) + '</s> <input type="text" inputmode="decimal" data-edit="tar-price" data-pid="' + esc(pid) + '" ' + d + ' value="' + String(x.prices[pid]).replace('.', ',') + '"> <button data-act="tar-unprice" data-pid="' + esc(pid) + '" ' + d + '>✕</button></span>' : '';
          }).join('') + '</div>' +
          '<div class="combo-add"><select id="tp-' + i + '"><option value="">' + t('adm.tar.pickProduct') + '</option>' + A.menu.map(function (c) {
            return '<optgroup label="' + esc(c.name) + '">' + (c.items || []).map(function (it) { return '<option value="' + esc(it.id) + '">' + esc(it.name) + ' (' + fmt(it.price) + ')</option>'; }).join('') + '</optgroup>';
          }).join('') + '</select><input type="text" id="tpp-' + i + '" inputmode="decimal" placeholder="0,00" style="max-width:100px"><button class="btn" data-act="tar-price" ' + d + '>' + t('adm.tar.addPrice') + '</button></div>' +
          '</div>';
      }).join('');
    return { head: head, html: html };
  }

  // ---------------------------------------------------------------- promociones

  var PROMO_KINDS = {
    '2x1': { type: 'qty', n: 2, k: 1, pct: 100 },
    '3x2': { type: 'qty', n: 3, k: 1, pct: 100 },
    second: { type: 'qty', n: 2, k: 1, pct: 50 },
    nxm: { type: 'qty', n: 4, k: 1, pct: 100 },
    min: { type: 'min', min: 50, pct: 10, eur: 0 }
  };
  function savePromos(list) { A.promos = list; return Store.set('promos', list); }
  function promoKind(x) {
    if (x.type === 'min') return 'min';
    var n = +x.n, k = +x.k, pct = x.pct == null ? 100 : +x.pct;
    if (k === 1 && pct === 100 && n === 2) return '2x1';
    if (k === 1 && pct === 100 && n === 3) return '3x2';
    if (k === 1 && n === 2) return 'second';
    return 'nxm';
  }
  // Explicación en una frase de lo que hace la promoción
  function promoSummary(x) {
    var scope = (x.items || []).map(function (pid) { var it = P.findItem(A.menu, pid); return it ? P.tr(it, I.lang) : ''; })
      .concat((x.cats || []).map(function (cid) { var c = A.menu.filter(function (m) { return m.id === cid; })[0]; return c ? P.tr(c, I.lang) : ''; })).filter(Boolean).join(', ') || t('pr.allMenu');
    if (x.type === 'min') return t('pr.sumMin', { m: fmt(+x.min || 0), d: +x.eur ? fmt(+x.eur) : (+x.pct || 0) + '%' });
    var pct = x.pct == null ? 100 : +x.pct;
    return t(pct === 100 ? 'pr.sumFree' : 'pr.sumPct', { n: x.n, k: x.k, p: pct, s: scope });
  }

  function secPromos() {
    var list = A.promos || [], days = t('sch.days');
    var head = '<div class="toolbar">' + [['', 'pr.new'], ['2x1', 'pr.tpl2x1'], ['3x2', 'pr.tpl3x2'], ['second', 'pr.tplSecond'], ['min', 'pr.tplMin']].map(function (x) {
      return '<button class="btn' + (x[0] ? '' : ' primary') + '" data-act="pr-new" data-tpl="' + x[0] + '">' + t(x[1]) + '</button>';
    }).join('') + '</div>';
    var html = '<p class="muted">' + t('pr.help') + '</p>' + (list.length ? '' : '<div class="card"><p class="muted">' + t('pr.none') + '</p></div>') +
      list.map(function (x, i) {
        var d = 'data-pi="' + i + '"', kind = promoKind(x);
        var num = function (k, label, w) {
          return '<div class="field"><label>' + t(label) + '</label><input type="text" inputmode="decimal" style="max-width:' + (w || 100) + 'px" data-edit="pr" data-k="' + k + '" ' + d + ' value="' + esc(String(x[k] == null ? '' : x[k]).replace('.', ',')) + '"></div>';
        };
        return '<div class="card tarifa' + (x.active ? '' : ' off') + '"><div class="tar-head">' +
          '<input type="text" class="tar-name" data-edit="pr" data-k="name" ' + d + ' value="' + esc(x.name) + '">' +
          '<label class="switch" title="' + t('adm.tar.active') + '"><input type="checkbox" data-edit="pr" data-k="active" ' + d + (x.active ? ' checked' : '') + '><span></span></label>' +
          '<button class="icon-btn" data-act="pr-move" data-d="-1" ' + d + (i === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button class="icon-btn" data-act="pr-move" data-d="1" ' + d + (i === list.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button class="icon-btn danger" data-act="pr-del" ' + d + '>🗑️</button></div>' +
          '<p class="promo-sum">🎁 ' + esc(promoSummary(x)) + '</p>' +
          '<div class="field"><label>' + t('pr.type') + '</label><select data-edit="pr-kind" ' + d + '>' + ['2x1', '3x2', 'second', 'nxm', 'min'].map(function (k) {
            return '<option value="' + k + '"' + (kind === k ? ' selected' : '') + '>' + t('pr.k.' + k) + '</option>';
          }).join('') + '</select></div>' +
          (x.type === 'min'
            ? '<div class="form-grid">' + num('min', 'pr.min') + num('pct', 'pr.pctOff') + num('eur', 'pr.eurOff') + '</div><p class="muted">' + t('pr.minHelp') + '</p>'
            : '<div class="form-grid">' + (kind === 'second' ? num('pct', 'pr.secondPct') : kind === 'nxm' ? num('n', 'pr.n') + num('k', 'pr.k') + num('pct', 'pr.pct') : '') + '</div>' +
              '<h4>' + t('adm.tar.cats') + '</h4><div class="chips-sel">' + A.menu.map(function (c) {
                return '<label class="chk"><input type="checkbox" data-edit="pr-set" data-k="cats" data-v="' + esc(c.id) + '" ' + d + ((x.cats || []).indexOf(c.id) >= 0 ? ' checked' : '') + '> ' + esc(c.icon || '') + ' ' + esc(P.tr(c, I.lang)) + '</label>';
              }).join('') + '</div>' +
              '<h4>' + t('pr.items') + '</h4><div class="combo-opts">' + (x.items || []).map(function (pid) {
                var it = P.findItem(A.menu, pid);
                return '<span class="chip">' + esc(it ? it.name : pid) + ' <button data-act="pr-unitem" data-pid="' + esc(pid) + '" ' + d + '>✕</button></span>';
              }).join('') + '</div>' +
              '<div class="combo-add"><select data-edit="pr-item" ' + d + '><option value="">' + t('adm.tar.pickProduct') + '</option>' + A.menu.map(function (c) {
                return '<optgroup label="' + esc(c.name) + '">' + (c.items || []).map(function (it) { return '<option value="' + esc(it.id) + '">' + esc(it.name) + ' (' + fmt(it.price) + ')</option>'; }).join('') + '</optgroup>';
              }).join('') + '</select></div>') +
          '<h4><label><input type="checkbox" data-edit="pr" data-k="useHours" ' + d + (x.useHours ? ' checked' : '') + '> ' + t('pr.hours') + '</label></h4>' +
          (x.useHours ? '<div class="scroll-x"><table class="grid sch">' + [0, 1, 2, 3, 4, 5, 6].map(function (di) {
            return '<tr><td>' + days[di] + '</td><td><input type="text" data-edit="pr-day" data-di="' + di + '" ' + d + ' value="' + esc(((x.days || [])[di] || {}).h || '') + '" placeholder="00:00-24:00"></td>' +
              (di === 0 ? '<td><button class="btn mini" data-act="pr-alldays" ' + d + '>' + t('adm.tar.allDays') + '</button></td>' : '<td></td>') + '</tr>';
          }).join('') + '</table></div><p class="muted">' + t('pr.hoursHelp') + '</p>' : '') +
          '</div>';
      }).join('');
    return { head: head, html: html };
  }

  // ---------------------------------------------------------------- buffet
  // Todo lo del buffet se guarda en buffet/public/config; el modo elegido
  // también en settings.mode (lo mira el TPV para saber qué pantalla abrir).

  function saveBuffet(patch) {
    var c = Object.assign(Buffet.cfg(A.buffet), patch);
    A.buffet = c;
    return Store.set('buffet/public/config', c);
  }
  function secBuffet() {
    var c = Buffet.cfg(A.buffet), mode = A.settings.mode === 'buffet' ? 'buffet' : 'bar';
    var num = function (k, label) {
      return '<div class="field"><label>' + t(label) + '</label><input type="text" inputmode="numeric" style="max-width:120px" data-edit="bf" data-k="' + k + '" value="' + esc(String(c[k])) + '"></div>';
    };
    var sw = function (k, label) {
      return '<label class="chk-line" style="display:flex;margin:8px 0"><label class="switch"><input type="checkbox" data-edit="bf" data-k="' + k + '"' + (c[k] ? ' checked' : '') + '><span></span></label> ' + t(label) + '</label>';
    };
    var base = location.href.replace(/[^/]*$/, '');
    var html = '<div class="card"><h3>' + t('bf.mode') + '</h3><p class="muted">' + t('bf.modeHelp') + '</p><div class="join-opts">' + ['bar', 'buffet'].map(function (m) {
      var on = mode === m, k = m === 'bar' ? 'bf.modeBar' : 'bf.modeBuffet';
      return '<label class="join-opt' + (on ? ' on' : '') + '"><input type="radio" name="bfmode" data-edit="bf-mode" value="' + m + '"' + (on ? ' checked' : '') + '><b>' + t(k) + '</b><small>' + t(k + 'Help') + '</small></label>';
    }).join('') + '</div></div>' +
      '<div class="card"><h3>' + t('bf.rules') + '</h3><div class="form-grid">' + num('roundMin', 'bf.roundMin') + num('perAdult', 'bf.perAdult') + num('perKid', 'bf.perKid') +
      '<div class="field"><label>' + t('bf.tabletPin') + '</label><input type="text" inputmode="numeric" maxlength="6" style="max-width:120px" data-edit="bf" data-k="tabletPin" value="' + esc(c.tabletPin) + '"></div></div>' +
      '<p class="promo-sum">' + t('bf.example', { n: 2 * c.perAdult + c.perKid, m: c.roundMin }) + '</p></div>' +
      '<div class="card"><h3>' + t('bf.prices') + '</h3><p class="muted">' + t('bf.pricesHelp') + '</p><div class="scroll-x"><table class="grid"><tr><th></th><th>' + t('bf.adults') + '</th><th>' + t('bf.kids') + '</th></tr>' +
        [['lunch', '☀️'], ['dinner', '🌙']].map(function (x) {
          var cell = function (k) { return '<td><input type="text" inputmode="decimal" style="max-width:110px" data-edit="bf-price" data-k="' + k + '" value="' + String(c[k].toFixed(2)).replace('.', ',') + '"> €</td>'; };
          return '<tr><td>' + x[1] + ' ' + t('bf.' + x[0]) + '</td>' + cell(x[0] + 'Adult') + cell(x[0] + 'Kid') + '</tr>';
        }).join('') + '</table></div>' +
        '<div class="form-grid"><div class="field"><label>' + t('bf.dinnerFrom') + '</label><input type="time" style="max-width:140px" data-edit="bf" data-k="dinnerFrom" value="' + esc(c.dinnerFrom) + '"></div></div>' +
        sw('weekendDinner', 'bf.weekendDinner') + '</div>' +
      '<div class="card"><h3>' + t('bf.timeTitle') + '</h3><div class="form-grid">' + num('timeLimitMin', 'bf.timeLimitMin') + num('warnMin', 'bf.warnMin') + '</div>' +
        sw('stopAtLimit', 'bf.stopAtLimit') + '</div>' +
      '<div class="card"><h3>' + t('bf.kitchen') + '</h3>' + sw('kitchenScreen', 'bf.kitchenScreen') + sw('kitchenPrint', 'bf.kitchenPrint') + '<p class="muted">' + t('bf.printHelp') + '</p></div>' +
      '<div class="card"><h3>' + t('bf.dishes') + '</h3><p class="muted">' + t('bf.dishesHelp') + '</p>' + A.menu.map(function (cat) {
        var whole = c.cats.indexOf(cat.id) >= 0;
        return '<h4 style="margin:14px 0 6px"><label><input type="checkbox" data-edit="bf-cat" data-v="' + esc(cat.id) + '"' + (whole ? ' checked' : '') + '> ' + esc(cat.icon || '') + ' ' + esc(P.tr(cat, I.lang)) + ' <small class="muted">(' + t('bf.wholeCat') + ')</small></label></h4>' +
          '<div class="chips-sel">' + (cat.items || []).filter(function (it) { return !(it.combo && it.combo.courses); }).map(function (it) {
            var on = whole || c.items.indexOf(it.id) >= 0;
            return '<label class="chk"><input type="checkbox" data-edit="bf-item" data-v="' + esc(it.id) + '"' + (on ? ' checked' : '') + (whole ? ' disabled' : '') + '> ' + esc(P.tr(it, I.lang)) + '</label>';
          }).join('') + '</div>';
      }).join('') + '</div>' +
      '<div class="card"><h3>' + t('bf.links') + '</h3><table class="grid">' +
      '<tr><td>' + t('bf.linkStaff') + '</td><td><a href="buffet.html" target="_blank">' + esc(base) + 'buffet.html</a></td></tr>' +
      '<tr><td>' + t('bf.linkKitchen') + '</td><td><a href="cocina.html" target="_blank">' + esc(base) + 'cocina.html</a></td></tr>' +
      '<tr><td>' + t('bf.linkTablet') + '</td><td><a href="buffet-mesa.html?mesa=T1" target="_blank">' + esc(base) + 'buffet-mesa.html?mesa=T1</a></td></tr></table></div>';
    return { html: html };
  }

  // ---------------------------------------------------------------- puntos y tarjetas regalo

  function secLoyalty() {
    var L = P.loyaltyCfg(A.settings);
    var num = function (k, label) {
      return '<div class="field"><label>' + t(label) + '</label><input type="text" inputmode="decimal" style="max-width:120px" data-edit="loy" data-k="' + k + '" value="' + String(L[k]).replace('.', ',') + '"></div>';
    };
    var ex = P.loyaltyEarn(Object.assign({}, L, { on: true }), 50);
    var custs = Object.keys(A.customers || {}).map(function (k) { return A.customers[k]; }).filter(function (c) { return c.points > 0; })
      .sort(function (a, b) { return b.points - a.points; });
    var q = norm(A.gq || '');
    var cards = Object.keys(A.giftcards || {}).map(function (k) { return A.giftcards[k]; }).sort(function (a, b) { return b.at - a.at; });
    var live = round2(cards.filter(function (g) { return g.active !== false; }).reduce(function (a, g) { return a + (g.balance || 0); }, 0));
    var shown = cards.filter(function (g) { return !q || norm(g.code).indexOf(q) >= 0; });
    var html = '<div class="card"><h3>⭐ ' + t('loy.title') + '</h3><p class="muted">' + t('loy.help') + '</p>' +
      '<label class="chk-line"><label class="switch"><input type="checkbox" data-edit="loy" data-k="on"' + (L.on ? ' checked' : '') + '><span></span></label> ' + t('loy.on') + '</label>' +
      '<div class="form-grid" style="margin-top:12px">' + num('perEuro', 'loy.perEuro') + num('value', 'loy.value') + num('min', 'loy.min') + '</div>' +
      '<p class="promo-sum">' + t('loy.example', { e: ex, p: L.min, v: fmt(L.min * L.value / 100) }) + '</p>' +
      (custs.length ? '<h4>' + t('loy.top') + '</h4><table class="grid">' + custs.slice(0, 20).map(function (c) {
        return '<tr><td>' + esc(c.name) + '<small>' + esc(c.phone || '') + '</small></td><td class="num">⭐ ' + c.points + '</td><td class="num muted">' + fmt(c.points * L.value / 100) + '</td></tr>';
      }).join('') + '</table>' : '') + '</div>' +
      '<div class="card"><h3>🎁 ' + t('gift.title') + '</h3><p class="muted">' + t('gift.admHelp') + '</p>' +
      '<div class="kpis">' + '<div class="kpi"><small>' + t('gift.count') + '</small><b>' + cards.length + '</b></div><div class="kpi"><small>' + t('gift.live') + '</small><b>' + fmt(live) + '</b></div></div>' +
      '<div class="toolbar" style="margin:12px 0"><input id="gq" type="search" placeholder="' + t('gift.code') + '" value="' + esc(A.gq || '') + '"></div>' +
      (shown.length ? '<div class="scroll-x"><table class="grid"><tr><th>' + t('gift.code') + '</th><th>' + t('caja.date') + '</th><th>' + t('adm.log.who') + '</th><th class="num">' + t('gift.initial') + '</th><th class="num">' + t('gift.left') + '</th><th>' + t('adm.tar.active') + '</th></tr>' +
        shown.slice(0, 300).map(function (g) {
          return '<tr class="' + (g.active === false ? 'off-row' : '') + '"><td><b>' + esc(g.code) + '</b></td><td>' + new Date(g.at).toLocaleDateString('es-ES') + '</td><td>' + esc(g.by || '') + '</td>' +
            '<td class="num">' + fmt(g.initial) + '</td><td class="num">' + fmt(g.balance) + '</td>' +
            '<td><label class="switch"><input type="checkbox" data-edit="gift-active" data-c="' + esc(g.code) + '"' + (g.active !== false ? ' checked' : '') + '><span></span></label></td></tr>';
        }).join('') + '</table></div>' : '<p class="muted">' + t('gift.none') + '</p>') + '</div>';
    return { html: html };
  }

  // ---------------------------------------------------------------- clientes

  function secCustomers() {
    var q = norm(A.cq || '');
    var all = Object.keys(A.customers || {}).map(function (k) { return A.customers[k]; });
    var owed = round2(all.reduce(function (a, c) { return a + (c.balance || 0); }, 0));
    var rows = all.filter(function (c) { return !q || norm([c.name, c.nif, c.phone, c.email].join(' ')).indexOf(q) >= 0; })
      .sort(function (a, b) { return (b.balance || 0) - (a.balance || 0) || a.name.localeCompare(b.name); });
    var head = '<div class="toolbar"><input id="cq" type="search" placeholder="' + t('cust.search') + '" value="' + esc(A.cq || '') + '">' +
      '<button class="btn primary" data-act="cust-new">' + t('cust.new') + '</button></div>';
    var html = '<p class="muted">' + t('adm.cust.count', { n: all.length, d: fmt(owed) }) + ' · ' + t('cust.fullHint') + '</p>' +
      '<div class="card" style="padding:0;overflow:hidden"><div class="scroll-x"><table class="grid"><tr><th>' + t('cust.name').replace(' *', '') + '</th><th>' + t('cust.nif') + '</th>' +
      '<th class="hide-sm">' + t('cust.phone') + '</th><th>' + t('cust.credit') + '</th><th class="num">' + t('cust.balance') + '</th><th></th></tr>' +
      rows.map(function (c) {
        var id = esc(c.id);
        return '<tr><td><b>' + esc(c.name) + '</b><small>' + esc([c.address, c.city].filter(Boolean).join(', ')) + '</small></td><td>' + esc(c.nif || '—') + '</td>' +
          '<td class="hide-sm">' + esc(c.phone || '') + '</td>' +
          '<td><label class="switch"><input type="checkbox" data-edit="cust-credit" data-cid="' + id + '"' + (c.credit ? ' checked' : '') + '><span></span></label></td>' +
          '<td class="num">' + ((c.balance || 0) > 0 ? '<b class="bad-t">' + fmt(c.balance) + '</b>' : fmt(0)) + '</td>' +
          '<td><div class="row-actions"><button class="icon-btn" title="' + t('cust.statement') + '" data-act="cust-log" data-cid="' + id + '">📒</button>' +
          '<button class="icon-btn" title="' + t('adm.edit') + '" data-act="cust-edit" data-cid="' + id + '">✏️</button>' +
          '<button class="icon-btn danger" title="' + t('adm.delete') + '" data-act="cust-del" data-cid="' + id + '">🗑️</button></div></td></tr>';
      }).join('') + '</table></div>' + (rows.length ? '' : '<p class="muted" style="padding:16px">' + t('cust.none') + '</p>') + '</div>';
    return { head: head, html: html };
  }

  function openCustomer(cid) {
    var cur = cid ? A.customers[cid] : null;
    var st = Object.assign({ name: '', nif: '', address: '', cp: '', city: '', phone: '', email: '', notes: '', credit: false }, cur || {});
    function draw() {
      var f = function (k, lbl, cls) { return '<div class="field ' + (cls || '') + '"><label>' + t(lbl) + '</label><input type="text" data-f="' + k + '" value="' + esc(st[k] || '') + '"></div>'; };
      modalBox.className = 'modal-box wide';
      modalBox.innerHTML = '<h2>👤 ' + (cur ? esc(cur.name) : t('cust.new').replace(/^\S+\s/, '')) + '</h2><div class="form-grid">' +
        f('name', 'cust.name') + f('nif', 'cust.nif') + f('address', 'cust.address', 'full') + f('cp', 'cust.cp') + f('city', 'cust.city') +
        f('phone', 'cust.phone') + f('email', 'cust.email') +
        '<div class="field full"><label>' + t('cust.notes') + '</label><textarea data-f="notes" rows="2">' + esc(st.notes || '') + '</textarea></div></div>' +
        '<label style="display:block;margin:8px 0"><input type="checkbox" data-f="credit"' + (st.credit ? ' checked' : '') + '> ' + t('cust.credit') + '</label>' +
        '<div class="btn-row"><button class="btn" data-k="X">' + t('cancel') + '</button><button class="btn ok" data-k="OK" style="flex:1">' + t('save') + '</button></div>';
      modalBox.querySelectorAll('[data-f]').forEach(function (el) {
        el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', function () { st[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; });
      });
    }
    openModal('customer', draw, function (k) {
      if (k === 'X') return closeModal();
      if (k !== 'OK') return;
      if (!String(st.name).trim()) return toast(t('cust.needName'));
      var nf = P.nifCheck(st.nif);
      if (String(st.nif || '').trim() && !nf.ok && !confirm(t('cust.badNif', { n: String(st.nif).trim() }))) return;
      var c = Object.assign({}, cur || { id: Store.newId(), balance: 0, createdAt: Date.now() }, st, {
        name: String(st.name).trim(), nif: nf.ok ? nf.value : String(st.nif || '').trim().toUpperCase()
      });
      Store.set('customers/' + c.id, c);
      closeModal(); toast(t('adm.saved'));
    });
  }

  // Movimientos del cliente (compras a cuenta y pagos) y registrar un pago
  function openCustLog(cid) {
    var c = A.customers[cid];
    if (!c) return;
    Store.get('custlog/' + cid).then(function (log) {
      var rows = Object.keys(log || {}).map(function (k) { return log[k]; }).sort(function (a, b) { return a.at - b.at; });
      var bal = 0;
      var body = rows.map(function (r) {
        bal = round2(bal + (r.type === 'sale' ? r.amount : -r.amount));
        return '<tr><td>' + new Date(r.at).toLocaleString('es-ES') + '</td><td>' + t(r.type === 'sale' ? 'cust.sale' : 'cust.pay') + (r.ref ? ' ' + esc(r.ref) : '') + (r.method ? ' · ' + t('m.' + r.method) : '') + '</td>' +
          '<td class="num">' + (r.type === 'sale' ? fmt(r.amount) : '') + '</td><td class="num">' + (r.type === 'pay' ? fmt(r.amount) : '') + '</td><td class="num">' + fmt(bal) + '</td></tr>';
      }).join('');
      var st = { amount: '', method: 'efectivo' };
      function draw() {
        modalBox.className = 'modal-box wide';
        modalBox.innerHTML = '<h2>📒 ' + esc(c.name) + '</h2><p>' + t('cust.balance') + ': <b class="' + ((c.balance || 0) > 0 ? 'bad-t' : '') + '">' + fmt(c.balance || 0) + '</b></p>' +
          (rows.length ? '<div class="scroll-x"><table class="grid"><tr><th>' + t('caja.date') + '</th><th></th><th class="num">' + t('cust.sale') + '</th><th class="num">' + t('cust.pay') + '</th><th class="num">' + t('cust.balance') + '</th></tr>' + body + '</table></div>' : '<p class="muted">' + t('cash.none') + '</p>') +
          ((c.balance || 0) > 0 ? '<h4>' + t('cust.registerPay') + '</h4><div class="toolbar"><input id="cl-amount" type="text" inputmode="decimal" placeholder="' + fmt(c.balance) + '" value="' + esc(st.amount) + '">' +
            '<span class="seg">' + ['efectivo', 'tarjeta', 'bizum'].map(function (m) { return '<button class="' + (st.method === m ? 'on' : '') + '" data-k="m:' + m + '">' + t('m.' + m) + '</button>'; }).join('') + '</span>' +
            '<button class="btn ok" data-k="pay">' + t('cust.registerPay') + '</button></div>' : '') +
          '<div class="btn-row" style="margin-top:12px"><button class="btn" data-k="X">' + t('close') + '</button></div>';
        var a = document.getElementById('cl-amount');
        if (a) a.oninput = function () { st.amount = a.value; };
      }
      openModal('custlog', draw, function (k) {
        if (k === 'X') return closeModal();
        if (k.indexOf('m:') === 0) { st.method = k.slice(2); return draw(); }
        if (k !== 'pay') return;
        var amt = String(st.amount).trim() ? round2(String(st.amount).replace(',', '.')) : c.balance;
        amt = Math.min(amt, c.balance);
        if (!(amt > 0)) return toast(t('cash.needAmount'));
        var id = Store.newId(), upd = {};
        upd['customers/' + cid + '/balance'] = round2(c.balance - amt);
        upd['custlog/' + cid + '/' + id] = { at: Date.now(), type: 'pay', amount: amt, method: st.method, user: A.user.name, office: true };
        Store.update('', upd).then(function () { closeModal(); toast(t('cust.paid', { n: fmt(amt), b: fmt(round2(c.balance - amt)) })); });
      });
    });
  }

  app.addEventListener('input', function (e) {
    if (e.target.id === 'cq') { A.cq = e.target.value; render(); }
    if (e.target.id === 'gq') { A.gq = e.target.value; render(); var g = document.getElementById('gq'); if (g) { g.focus(); g.setSelectionRange(g.value.length, g.value.length); } }
  });

  // ---------------------------------------------------------------- modificadores

  function secMods() {
    var html = '<p class="muted">' + t('admin.modsNote') + '</p>' + ['sin', 'extra', 'prep'].map(function (type) {
      return '<div class="card"><h3>' + t('mod.' + type) + '</h3><div class="scroll-x"><table class="grid"><tr><th>' + t('admin.nameEs') + '</th><th>EN</th><th>中文</th>' +
        (type === 'extra' ? '<th class="num">' + t('admin.priceEur') + '</th>' : '') + '<th></th></tr>' +
        A.mods.map(function (m, mi) {
          if (m.type !== type) return '';
          var d = 'data-mi="' + mi + '"';
          return '<tr><td><input type="text" data-edit="mod-name" ' + d + ' value="' + esc(m.name) + '"></td>' +
            '<td><input type="text" data-edit="mod-en" ' + d + ' value="' + esc(m.en || '') + '"></td>' +
            '<td><input type="text" data-edit="mod-zh" ' + d + ' value="' + esc(m.zh || '') + '"></td>' +
            (type === 'extra' ? '<td class="num"><input type="number" step="0.05" min="0" style="width:90px" data-edit="mod-price" ' + d + ' value="' + (m.price || 0) + '"></td>' : '') +
            '<td><button class="icon-btn danger" data-act="mod-del" ' + d + '>🗑️</button></td></tr>';
        }).join('') + '</table></div>' +
        '<div class="btn-row" style="margin-top:10px"><button class="btn primary" data-act="mod-add" data-type="' + type + '">＋ ' + t('add') + '</button></div></div>';
    }).join('') + '<div class="card"><button class="btn danger" data-act="mods-reset">' + t('admin.resetMods') + '</button></div>';
    return { html: html };
  }

  // ---------------------------------------------------------------- mesas

  function secTables() {
    var qrUrl = new URL('qr.html', location.href).href;
    var html = '<div class="card"><p>' + t('adm.tablesCount', { n: A.layout.length, t: Object.keys(A.temp).length }) + '</p>' +
      '<p class="muted">' + t('adm.tablesHelp') + '</p>' +
      '<div class="btn-row"><button class="btn primary" data-act="open-plan">' + t('adm.openPlan') + '</button>' +
      '<a class="btn" href="' + esc(qrUrl) + '" target="_blank" rel="noopener">' + t('admin.printQr') + '</a>' +
      '<a class="btn" href="pedir.html?mesa=' + esc((A.layout[0] || {}).id || 'T1') + '" target="_blank" rel="noopener">' + t('admin.testQr') + '</a></div></div>' +
      '<div class="card"><h3>' + t('tb.tables') + '</h3><div class="chips-sel">' + A.layout.map(function (tb) {
        return '<span class="chip">' + esc(tb.id) + '</span>';
      }).join('') + '</div></div>';
    return { html: html };
  }

  // ---------------------------------------------------------------- horario QR

  function qrControls() {
    var st = P.qrStatus(A.qr);
    var s = st.reason === 'paused' ? ['off', 'qr.stPaused'] : !st.open ? ['off', 'qr.stClosed'] : !st.kitchen ? ['warn', 'qr.stKitchen'] : ['on', 'qr.stOpen'];
    var kOff = A.qr.kitchenOffUntil && A.qr.kitchenOffUntil > Date.now();
    return '<span class="qr-state ' + s[0] + '">' + t(s[1]) + '</span> ' +
      '<button class="btn" data-act="qr-pause">' + t(A.qr.paused ? 'qr.resume' : 'qr.pause') + '</button> ' +
      '<button class="btn" data-act="kitchen-toggle">' + t(kOff ? 'qr.kitchenOn' : 'qr.kitchenOff') + '</button>';
  }

  function secHours() {
    var q = A.qr, days = t('sch.days');
    var html = '<div class="card"><p class="btn-row" style="align-items:center">' + qrControls() + '</p>' +
      '<label style="display:block;margin:10px 0"><input type="checkbox" data-edit="sch-use" ' + (q.useSchedule ? 'checked' : '') + '> ' + t('sch.use') + '</label>' +
      '<div class="scroll-x"><table class="grid sch"><tr><th>' + t('sch.day') + '</th><th>' + t('sch.qr') + '</th><th>' + t('sch.kitchen') + '</th></tr>' +
      [0, 1, 2, 3, 4, 5, 6].map(function (i) {
        var d = (q.days && q.days[i]) || {};
        return '<tr><td>' + days[i] + '</td>' +
          '<td><input type="text" value="' + esc(d.qr || '') + '" data-edit="sch-day" data-i="' + i + '" data-f="qr" placeholder="12:00-16:30, 20:00-23:30"></td>' +
          '<td><input type="text" value="' + esc(d.kitchen || '') + '" data-edit="sch-day" data-i="' + i + '" data-f="kitchen" placeholder="13:00-16:00, 20:00-23:00"></td></tr>';
      }).join('') + '</table></div><p class="muted">' + t('sch.help') + '</p>' +
      '<h4>' + t('sch.cats') + '</h4><div class="chips-sel">' + A.menu.map(function (c) {
        return '<label class="chk"><input type="checkbox" data-edit="kitchen" data-cid="' + esc(c.id) + '" ' + ((q.kitchenCats || []).indexOf(c.id) >= 0 ? 'checked' : '') + '> ' + esc(c.icon || '') + ' ' + esc(P.tr(c, I.lang)) + '</label>';
      }).join('') + '</div></div>';
    return { html: html };
  }

  // ---------------------------------------------------------------- usuarios

  function secUsers() {
    var html = '<div class="card"><div class="scroll-x"><table class="grid"><tr><th>' + t('admin.name') + '</th><th>PIN</th><th>' + t('admin.admin') + '</th><th></th></tr>' +
      A.users.map(function (u, i) {
        return '<tr><td><input type="text" value="' + esc(u.name) + '" data-edit="u-name" data-i="' + i + '"></td>' +
          '<td><input type="text" inputmode="numeric" maxlength="6" style="width:100px" value="' + esc(u.pin) + '" data-edit="u-pin" data-i="' + i + '"></td>' +
          '<td><label class="switch"><input type="checkbox" ' + (u.admin ? 'checked' : '') + ' data-edit="u-admin" data-i="' + i + '"><span></span></label></td>' +
          '<td><button class="icon-btn danger" data-act="u-del" data-i="' + i + '">🗑️</button></td></tr>';
      }).join('') + '</table></div>' +
      '<div class="btn-row" style="margin-top:10px"><button class="btn primary" data-act="u-add">' + t('admin.addUser') + '</button></div>' +
      '<p class="muted">' + t('admin.adminNote') + '</p></div>';
    return { html: html };
  }

  // ---------------------------------------------------------------- permisos y registro

  function secAudit() {
    var staff = A.users.map(function (u, i) { return { u: u, i: i }; });
    var html = '<div class="card"><h3>' + t('adm.perms') + '</h3><p class="muted">' + t('adm.permsHelp') + '</p><div class="scroll-x"><table class="grid perms"><tr><th></th>' +
      staff.map(function (x) { return '<th class="c">' + esc(x.u.name) + (x.u.admin ? '<small>' + t('admin.admin') + '</small>' : '') + '</th>'; }).join('') + '</tr>' +
      P.PERMS.map(function (pm) {
        return '<tr><td>' + t('perm.' + pm[0]) + '</td>' + staff.map(function (x) {
          if (x.u.admin) return '<td class="c muted">✓</td>';
          return '<td class="c"><input type="checkbox" data-edit="perm" data-i="' + x.i + '" data-p="' + pm[0] + '"' + (P.can(x.u, pm[0]) ? ' checked' : '') + '></td>';
        }).join('') + '</tr>';
      }).join('') + '</table></div></div>';
    var log = Object.keys(A.audit || {}).map(function (k) { return A.audit[k]; }).sort(function (a, b) { return b.at - a.at; }).slice(0, 200);
    html += '<div class="card"><h3>' + t('adm.log') + '</h3>' + (log.length ? '<div class="scroll-x"><table class="grid"><tr><th>' + t('adm.log.when') + '</th><th>' + t('adm.log.who') + '</th><th>' + t('adm.log.auth') + '</th><th>' + t('adm.log.what') + '</th><th>' + t('adm.log.detail') + '</th></tr>' +
      log.map(function (r) {
        return '<tr><td>' + new Date(r.at).toLocaleString('es-ES') + '</td><td>' + esc(r.user) + '</td><td>' + esc(r.by || '—') + '</td><td>' + t('audit.' + r.action) + '</td><td>' + esc(r.detail) + '</td></tr>';
      }).join('') + '</table></div>' : '<p class="muted">' + t('adm.logNone') + '</p>') + '</div>';
    return { html: html };
  }

  // ---------------------------------------------------------------- impresoras y cajón

  // app de Windows: lista de impresoras instaladas (se pide una vez)
  var deskPrinters = null;
  function secDevices() {
    var c = Devices.cfg();
    if (window.platetDesktop && deskPrinters === null) {
      deskPrinters = [];
      window.platetDesktop.printers().then(function (l) { deskPrinters = l || []; render(); }).catch(function () { /* sin lista */ });
    }
    function printerSel(which, d) {
      var list = (deskPrinters || []).slice();
      if (d.printer && list.map(function (x) { return x.name; }).indexOf(d.printer) < 0) list.unshift({ name: d.printer });
      return '<div class="field"><label>' + t('dev.winPrinter') + '</label><select data-dev="' + which + '.printer">' +
        '<option value="">' + t('dev.winDefault') + '</option>' +
        list.map(function (x) { return '<option value="' + esc(x.name) + '"' + (d.printer === x.name ? ' selected' : '') + '>' + esc(x.name) + (x.isDefault ? ' ★' : '') + '</option>'; }).join('') + '</select></div>';
    }
    // página de códigos ESC/POS (tildes, ñ y €)
    function cpSel(which, d) {
      return '<div class="field"><label>' + t('dev.cp') + '</label><select data-dev="' + which + '.cp">' +
        [['cp858', 'PC858 · Epson (€)'], ['cp1252', 'Windows-1252 · Xprinter / chinas (€)'], ['cp850', 'PC850 (sin €)'], ['cp437', 'PC437 (sin tildes)']].map(function (o) {
          return '<option value="' + o[0] + '"' + ((d.cp || 'cp858') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></div>';
    }
    function block(which) {
      var d = c[which];
      var modes = (which === 'kitchen' ? ['same'] : []).concat(window.platetDesktop ? ['desktop', 'browser', 'epos'] : ['browser', 'epos', 'serial']);
      return '<div class="card"><h3>' + t('dev.' + which) + '</h3>' +
        '<div class="field"><label>' + t('dev.mode') + '</label><select data-dev="' + which + '.mode">' + modes.map(function (m) {
          return '<option value="' + m + '"' + (d.mode === m ? ' selected' : '') + '>' + t('dev.m.' + m) + '</option>';
        }).join('') + '</select></div>' +
        (d.mode === 'epos' ? '<div class="form-grid"><div class="field"><label>' + t('dev.ip') + '</label><input type="text" data-dev="' + which + '.ip" value="' + esc(d.ip) + '" placeholder="192.168.1.50"></div>' +
          '<div class="field"><label>' + t('dev.width') + '</label><select data-dev="' + which + '.width"><option value="48"' + (+d.width === 48 ? ' selected' : '') + '>80 mm</option><option value="32"' + (+d.width === 32 ? ' selected' : '') + '>58 mm</option></select></div></div>' +
          '<label><input type="checkbox" data-dev="' + which + '.https"' + (d.https ? ' checked' : '') + '> ' + t('dev.https') + '</label>' : '') +
        (window.platetDesktop && (d.mode === 'desktop' || d.mode === 'browser') ? '<div class="form-grid">' + printerSel(which, d) +
          (d.mode === 'desktop' ? '<div class="field"><label>' + t('dev.width') + '</label><select data-dev="' + which + '.width"><option value="48"' + (+d.width === 48 ? ' selected' : '') + '>80 mm</option><option value="32"' + (+d.width === 32 ? ' selected' : '') + '>58 mm</option></select></div>' + cpSel(which, d) : '') + '</div>' +
          (d.mode === 'desktop' ? '<p class="muted">' + t('dev.deskHelp') + '</p><p class="muted">' + t('dev.cpHelp') + '</p>' : '<p class="warn-txt">' + t('dev.textOnly') + '</p>') : '') +
        (d.mode === 'serial' ? '<div class="form-grid"><div class="field"><label>' + t('dev.width') + '</label><select data-dev="' + which + '.width"><option value="48"' + (+d.width === 48 ? ' selected' : '') + '>80 mm</option><option value="32"' + (+d.width === 32 ? ' selected' : '') + '>58 mm</option></select></div>' + cpSel(which, d) + '</div>' +
          (Devices.hasSerial ? '<button class="btn" data-act="dev-connect">' + t('dev.connect') + '</button>' : '<p class="warn">' + t('dev.noSerial') + '</p>') : '') +
        '</div>';
    }
    var html = '<p class="muted">' + t('dev.help') + '</p>' +
      (window.platetDesktop ? '<div class="card"><h3>📱 ' + t('dev.pairT') + '</h3><p class="muted">' + t('dev.pairD') + '</p><button class="btn primary" data-act="dev-pair">' + t('dev.pairBtn') + '</button></div>' : '') +
      block('receipt') + block('kitchen') +
      '<div class="card"><label><input type="checkbox" data-dev="drawerOnCash"' + (c.drawerOnCash ? ' checked' : '') + '> ' + t('dev.drawerOnCash') + '</label>' +
      (c.receipt.mode === 'browser' ? '<p class="muted">' + t('dev.drawerBrowser') + '</p>' : '') +
      '<div class="btn-row" style="margin-top:12px"><button class="btn" data-act="dev-test" data-w="receipt">' + t('dev.testReceipt') + '</button>' +
      '<button class="btn" data-act="dev-test" data-w="kitchen">' + t('dev.testKitchen') + '</button>' +
      '<button class="btn" data-act="dev-drawer">' + t('dev.testDrawer') + '</button></div></div>';
    return { html: html };
  }

  // ---------------------------------------------------------------- importar productos
  // Lee un Excel/CSV exportado de otro TPV, reconoce las columnas y crea o
  // actualiza los productos. Se puede deshacer mientras no se salga de la página.

  var IMP_FIELDS = ['name', 'price', 'cat', 'barcode', 'en', 'zh'];
  var IMP_HINTS = {
    name: ['nombre', 'descripcion', 'articulo', 'producto', 'denominacion', 'name', 'item', 'product', 'description', 'plato'],
    price: ['pvp', 'precio', 'price', 'importe', 'tarifa', 'venta'],
    cat: ['familia', 'categoria', 'grupo', 'seccion', 'category', 'family', 'tipo'],
    barcode: ['barras', 'ean', 'barcode', 'upc'],
    en: ['ingles', 'english'],
    zh: ['chino', 'chinese', '中文']
  };

  function parseNum(v) {
    if (typeof v === 'number') return v;
    var x = String(v || '').replace(/[^\d,.\-]/g, '');
    if (!x) return NaN;
    if (x.indexOf(',') >= 0 && x.indexOf('.') >= 0) {
      x = x.lastIndexOf(',') > x.lastIndexOf('.') ? x.replace(/\./g, '').replace(',', '.') : x.replace(/,/g, '');
    } else if (x.indexOf(',') >= 0) x = x.replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, '');
    return parseFloat(x);
  }

  function parseCsv(text) {
    text = String(text).replace(/^\ufeff/, '');
    var first = text.split(/\r?\n/)[0] || '';
    var sep = ['\t', ';', ',', '|'].map(function (c) { return [c, first.split(c).length]; }).sort(function (a, b) { return b[1] - a[1]; })[0][0];
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
      } else if (ch === '"' && cell === '') q = true;
      else if (ch === sep) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
  }

  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise(function (resolve, reject) {
      var sc = document.createElement('script');
      sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      sc.onload = function () { resolve(window.XLSX); };
      sc.onerror = function () { reject(new Error('sin conexión')); };
      document.head.appendChild(sc);
    });
  }

  // Reconoce la fila de títulos y qué columna es cada dato.
  function autoMap(rows) {
    var hi = 0, best = -1;
    rows.slice(0, 10).forEach(function (r, i) {
      var sc = r.reduce(function (n, c) {
        var h = norm(c);
        return n + (Object.keys(IMP_HINTS).some(function (f) { return IMP_HINTS[f].some(function (w) { return h.indexOf(w) >= 0; }); }) ? 1 : 0);
      }, 0);
      if (sc > best) { best = sc; hi = i; }
    });
    var header = best > 0 ? rows[hi] : null;
    var cols = Math.max.apply(null, rows.map(function (r) { return r.length; }).concat([1]));
    var map = {};
    if (header) {
      IMP_FIELDS.forEach(function (f) {
        var idx = -1;
        IMP_HINTS[f].some(function (w) {
          idx = header.findIndex(function (c, i) { return norm(c).indexOf(w) >= 0 && !Object.keys(map).some(function (k) { return map[k] === i; }); });
          return idx >= 0;
        });
        if (idx >= 0) map[f] = idx;
      });
    }
    var data = rows.slice(header ? hi + 1 : 0);
    // sin títulos reconocibles: precio = columna casi siempre numérica; nombre = la de textos más largos
    if (map.price == null || map.name == null) {
      var stats = [];
      for (var c = 0; c < cols; c++) {
        var nums = 0, len = 0;
        data.slice(0, 50).forEach(function (r) { var v = r[c]; if (!isNaN(parseNum(v)) && String(v).trim()) nums++; len += String(v || '').length; });
        stats.push({ c: c, nums: nums, len: len });
      }
      var n = Math.min(50, data.length) || 1;
      if (map.price == null) {
        var pc = stats.filter(function (x) { return x.nums / n > 0.8 && x.c !== map.name; }).pop();
        if (pc) map.price = pc.c;
      }
      if (map.name == null) {
        var nc = stats.filter(function (x) { return x.c !== map.price && x.nums / n < 0.5; }).sort(function (a, b) { return b.len - a.len; })[0];
        if (nc) map.name = nc.c;
      }
    }
    return { header: header, data: data, cols: cols, map: map };
  }

  // Calcula qué pasará (sin guardar nada todavía).
  function planImport() {
    var I2 = A.imp, m = I2.map, vat = Number(A.settings.vat) || 0;
    var menu = I2.mode === 'replace' ? [] : clone(A.menu);
    var stats = { a: 0, u: 0, c: 0, s: 0 }, rows = [];
    function findCat(name) {
      var n = norm(name);
      return menu.filter(function (c) { return [c.name, c.en, c.zh].some(function (x) { return x && norm(x) === n; }); })[0];
    }
    I2.data.forEach(function (r) {
      var name = String(r[m.name] == null ? '' : r[m.name]).trim();
      var price = parseNum(r[m.price]);
      if (!name || isNaN(price)) { stats.s++; rows.push({ name: name, price: r[m.price], st: 'skip' }); return; }
      if (!I2.vatIncl) price = price * (1 + vat / 100);
      price = round2(price);
      var catName = m.cat != null && String(r[m.cat] || '').trim() ? String(r[m.cat]).trim() : t('imp.fallbackCat');
      var existing = null;
      menu.some(function (c) { return (c.items || []).some(function (it) { if (norm(it.name) === norm(name)) { existing = it; return true; } return false; }); });
      var extra = {};
      if (m.barcode != null && String(r[m.barcode] || '').trim()) extra.barcode = String(r[m.barcode]).trim();
      if (m.en != null && String(r[m.en] || '').trim()) extra.en = String(r[m.en]).trim();
      if (m.zh != null && String(r[m.zh] || '').trim()) extra.zh = String(r[m.zh]).trim();
      if (existing) {
        var changed = existing.price !== price;
        existing.price = price;
        Object.assign(existing, extra);
        if (changed) stats.u++;
        rows.push({ name: name, price: price, cat: catName, st: changed ? 'upd' : 'same' });
      } else {
        // la categoría solo se crea si de verdad entra un producto nuevo en ella
        var cat = findCat(catName);
        if (!cat) {
          cat = { id: 'c' + Store.newId(), name: catName.charAt(0).toUpperCase() + catName.slice(1).toLowerCase(), icon: '🍽️', items: [] };
          menu.push(cat); stats.c++;
        }
        cat.items = cat.items || [];
        cat.items.push(Object.assign({ id: cat.id + '-' + Store.newId(), name: name, price: price, available: true }, extra));
        stats.a++;
        rows.push({ name: name, price: price, cat: catName, st: 'new' });
      }
    });
    return { menu: menu, stats: stats, rows: rows };
  }

  function secImport() {
    var I2 = A.imp;
    var html = '<div class="card"><p>' + t('imp.help') + '</p><p class="muted">' + t('imp.tip') + '</p>' +
      '<div class="btn-row"><label class="btn primary" style="display:inline-flex;align-items:center;cursor:pointer">' + t('imp.file') +
      '<input id="imp-file" type="file" accept=".csv,.txt,.tsv,.xlsx,.xls,.ods,text/csv" hidden></label>' +
      (A.impUndo ? '<button class="btn" data-act="imp-undo">' + t('imp.undo') + '</button>' : '') + '</div>' +
      '<div class="field" style="margin-top:12px"><label>' + t('imp.paste') + '</label><textarea id="imp-paste" rows="4" placeholder="Nombre&#9;Familia&#9;PVP&#10;Caña&#9;Cervezas&#9;1,50"></textarea></div>' +
      '<button class="btn" data-act="imp-paste">' + t('imp.read') + '</button></div>';
    if (I2) {
      var opts = function (f) {
        return '<option value="">' + t('imp.none') + '</option>' + Array.apply(null, Array(I2.cols)).map(function (_, c) {
          var label = I2.header ? String(I2.header[c] || '').trim() : '';
          return '<option value="' + c + '"' + (I2.map[f] === c ? ' selected' : '') + '>' + String.fromCharCode(65 + (c % 26)) + (label ? ' · ' + esc(label) : '') + '</option>';
        }).join('');
      };
      var plan = planImport();
      I2.plan = plan;
      html += '<div class="card"><h3>' + t('imp.map') + '</h3><p class="muted">' + t('imp.rows', { n: I2.data.length, f: esc(I2.file) }) + '</p><div class="form-grid">' +
        IMP_FIELDS.map(function (f) { return '<div class="field"><label>' + t('imp.f.' + f) + '</label><select data-imp="' + f + '">' + opts(f) + '</select></div>'; }).join('') +
        '</div><label style="display:block;margin:6px 0"><input type="checkbox" data-imp="vatIncl"' + (I2.vatIncl ? ' checked' : '') + '> ' + t('imp.vatIncl') + '</label>' +
        '<label style="display:block;margin:6px 0"><input type="radio" name="impmode" data-imp="mode" value="merge"' + (I2.mode !== 'replace' ? ' checked' : '') + '> ' + t('imp.mode.merge') + '</label>' +
        '<label style="display:block;margin:6px 0"><input type="radio" name="impmode" data-imp="mode" value="replace"' + (I2.mode === 'replace' ? ' checked' : '') + '> ' + t('imp.mode.replace') + '</label></div>' +
        '<div class="card"><h3>' + t('imp.preview') + '</h3><p><b>' + t('imp.summary', plan.stats) + '</b></p><div class="scroll-x"><table class="grid"><tr><th>' + t('adm.col.product') + '</th><th>' + t('adm.col.cat') + '</th><th class="num">' + t('adm.col.price') + '</th><th></th></tr>' +
        plan.rows.slice(0, 40).map(function (r) {
          return '<tr class="' + (r.st === 'skip' ? 'off-row' : '') + '"><td>' + esc(r.name || '—') + '</td><td>' + esc(r.cat || '') + '</td><td class="num">' + (typeof r.price === 'number' ? fmt(r.price) : esc(r.price || '')) + '</td><td><small>' + t('imp.status.' + r.st) + '</small></td></tr>';
        }).join('') + '</table></div>' + (plan.rows.length > 40 ? '<p class="muted">… +' + (plan.rows.length - 40) + '</p>' : '') +
        '<div class="btn-row" style="margin-top:12px"><button class="btn ok" data-act="imp-apply"' + (plan.stats.a + plan.stats.u ? '' : ' disabled') + '>' + t('imp.apply') + '</button></div></div>';
    }
    return { html: html };
  }

  function startImport(rows, file) {
    if (!rows.length) return toast(t('imp.needCols'));
    var r = autoMap(rows);
    A.imp = { file: file, header: r.header, data: r.data, cols: r.cols, map: r.map, vatIncl: true, mode: 'merge' };
    render();
  }

  app.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'imp-file') {
      var f = el.files[0];
      if (!f) return;
      if (/\.(xlsx|xls|ods)$/i.test(f.name)) {
        Promise.all([loadXlsx(), f.arrayBuffer()]).then(function (r) {
          var wb = r[0].read(r[1], { type: 'array' });
          var rows = r[0].utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
          startImport(rows.filter(function (x) { return x.some(function (c) { return String(c).trim(); }); }), f.name);
        }).catch(function (err) { toast(t('imp.xlsxErr', { e: err.message })); });
      } else {
        // Los programas de Windows suelen exportar en Windows-1252 (ñ, á, €): si no es UTF-8 válido, se lee así
        f.arrayBuffer().then(function (buf) {
          var txt;
          try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (err) { txt = new TextDecoder('windows-1252').decode(buf); }
          startImport(parseCsv(txt), f.name);
        });
      }
      return;
    }
    if (el.dataset && el.dataset.imp && A.imp) {
      var k = el.dataset.imp;
      if (k === 'vatIncl') A.imp.vatIncl = el.checked;
      else if (k === 'mode') A.imp.mode = el.value;
      else A.imp.map[k] = el.value === '' ? null : Number(el.value);
      return render();
    }
    if (el.dataset && el.dataset.dev) {
      var c = Devices.cfg(), path = el.dataset.dev.split('.');
      var v = el.type === 'checkbox' ? el.checked : el.value;
      if (path.length === 1) c[path[0]] = v; else c[path[0]][path[1]] = path[1] === 'width' ? Number(v) : v;
      if (path[1] === 'mode') c[path[0]].chosen = true;
      Devices.save(c);
      render();
    }
  });

  // ---------------------------------------------------------------- diseño del ticket

  function sampleTicket() {
    var lines = [
      { qty: 2, name: 'Caña', price: 1.5, mods: [] },
      { qty: 1, name: 'Hamburguesa Supersónica', price: 6.8, mods: [{ type: 'extra', name: 'Bacon', price: 1 }, { type: 'sin', name: 'Cebolla' }] },
      { qty: 1, name: 'Patatas bravas', price: 4.5, mods: [] }
    ];
    var tk = { table: 'T5', lines: lines };
    var total = P.ticketTotals(tk).total;
    var sale = { id: 'x', invoice: (A.settings.series || 'T') + '-000123', cashier: A.user ? A.user.name : 'ANA', closedAt: Date.now(),
      method: 'efectivo', given: 20, change: round2(20 - total), vatRate: Number(A.settings.vat) || 0 };
    return { tk: tk, sale: sale };
  }

  // Logo tal como lo imprime una térmica (1 bit), para "ver como impresora térmica"
  function thermalLogo(src, pct, wide) {
    var key = src.length + '|' + pct + '|' + wide;
    if (A.thermal && A.thermal.key === key) return A.thermal.url;
    var dots = Math.round((wide ? 576 : 384) * pct / 100 / 8) * 8;
    Devices.rasterize(src, dots).then(function (r) {
      var c = document.createElement('canvas');
      c.width = r.w; c.height = r.h;
      var g = c.getContext('2d'), im = g.createImageData(r.w, r.h);
      for (var i = 0; i < r.w * r.h; i++) {
        var on = r.bytes[(i / r.w | 0) * r.w / 8 + ((i % r.w) >> 3)] & (0x80 >> (i % r.w & 7));
        im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = on ? 0 : 255;
        im.data[i * 4 + 3] = 255;
      }
      g.putImageData(im, 0, 0);
      A.thermal = { key: key, url: c.toDataURL() };
      later();
    });
    return null;
  }

  function secTicket() {
    var st = A.settings, T = Object.assign({}, P.DEFAULT_TICKET, st.ticket || {});
    var wide = Number(Devices.cfg().receipt.width) !== 32;
    var logo = st.logoImg ? Store.imageURL('logo', st.logoImg, later) : '';
    // la vista previa usa el logo en data URL (como al imprimir)
    if (st.logoImg && !A.logoData) Store.getImage('logo', st.logoImg).then(function (d) { A.logoData = d; later(); });
    var src = A.logoData;
    if (src && A.showThermal) src = thermalLogo(src, T.logoWidth, wide) || src;
    var sm = sampleTicket();
    var doc = P.receiptDoc(sm.tk, sm.sale, st, { table: 'Mesa T5', user: sm.sale.cashier, logo: src });
    var chk = function (k) { return '<label style="display:block;margin:4px 0"><input type="checkbox" data-edit="tk" data-k="' + k + '"' + (T[k] ? ' checked' : '') + '> ' + t('tk.' + k) + '</label>'; };
    var form = '<div class="card"><h3>' + t('tk.logo') + '</h3><div class="photo-box"><div class="preview contain">' + (logo ? '<img src="' + logo + '" alt="">' : '🍴') + '</div><div>' +
      '<label class="btn primary" style="display:inline-flex;align-items:center;cursor:pointer">' + t('tk.upload') + '<input id="logo-file" type="file" accept="image/*" hidden></label> ' +
      (st.logoImg ? '<button class="btn" data-act="logo-del">' + t('tk.remove') + '</button>' : '') +
      '<p class="muted">' + t('tk.logoHelp') + '</p></div></div>' +
      (st.logoImg ? '<label style="display:block;margin:8px 0"><input type="checkbox" data-edit="tk" data-k="logo"' + (T.logo ? ' checked' : '') + '> ' + t('tk.useLogo') + '</label>' +
        '<div class="field"><label>' + t('tk.logoWidth', { n: T.logoWidth }) + '</label><input type="range" min="20" max="100" step="5" value="' + T.logoWidth + '" data-edit="tk" data-k="logoWidth"></div>' : '') +
      '</div><div class="card">' + chk('showName') +
      '<div class="field" style="margin-top:8px"><label>' + t('tk.headerExtra') + '</label><textarea rows="3" data-edit="tk" data-k="headerExtra" placeholder="Tel. 965 00 00 00&#10;www.restauranteplatet.es">' + esc(T.headerExtra) + '</textarea><small class="muted">' + t('tk.headerHelp') + '</small></div>' +
      '<div class="field"><label>' + t('tk.footer') + '</label><textarea rows="3" data-edit="footer" placeholder="¡Gracias por su visita!">' + esc(st.footer || '') + '</textarea><small class="muted">' + t('tk.footerHelp') + '</small></div></div>' +
      '<div class="card"><h3>' + t('tk.show') + '</h3>' + ['showTable', 'showWaiter', 'showDate', 'showMods', 'showVat', 'showPayment', 'big'].map(chk).join('') + '</div>';
    var prev = '<div class="card ticket-prev"><h3>' + t('tk.preview') + '</h3>' +
      (!st.nif ? '<p class="warn">' + t('tk.noNif') + '</p>' : '') +
      '<label style="display:block;margin-bottom:10px"><input type="checkbox" data-act-change="thermal"' + (A.showThermal ? ' checked' : '') + '> ' + t('tk.thermal') + '</label>' +
      '<div class="paper' + (wide ? '' : ' w58') + (T.big ? ' bigtext' : '') + (A.showThermal ? ' thermal' : '') + '">' + Devices.toHtml(doc) + '</div>' +
      '<p class="muted" style="text-align:center">' + t('tk.paperNote') + '</p>' +
      '<div class="btn-row" style="justify-content:center"><button class="btn primary" data-act="tk-test">' + t('tk.printTest') + '</button></div></div>';
    return { html: '<div class="two-col ticket-design"><div>' + form + '</div><div>' + prev + '</div></div>' };
  }

  app.addEventListener('change', function (e) {
    if (e.target.id !== 'logo-file') return;
    var f = e.target.files[0];
    if (!f) return;
    compress(f).then(function (d) {
      var v = Date.now();
      A.logoData = d; A.thermal = null;
      return Store.putImage('logo', d, v).then(function () {
        var tk = Object.assign({}, P.DEFAULT_TICKET, A.settings.ticket || {}, { logo: true });
        return Store.update('settings', { logoImg: v, ticket: tk });
      });
    }).catch(function () { toast(t('adm.photoErr')); });
  });

  // ---------------------------------------------------------------- negocio

  function secBusiness() {
    var st = A.settings;
    var f = function (k) {
      return '<div class="field"><label>' + t('admin.f.' + k) + '</label><input type="text" value="' + esc(st[k]) + '" data-edit="set" data-k="' + k + '"></div>';
    };
    var html = '<div class="card"><h3>' + t('admin.ticketData') + '</h3><div class="form-grid">' + f('name') + f('address') + f('nif') + f('vat') + f('series') + '</div>' +
      '<label style="display:block;margin:8px 0"><input type="checkbox" data-edit="set" data-k="useSizes"' + (st.useSizes !== false ? ' checked' : '') + '> ' + t('admin.f.useSizes') + '</label>' +
      '<label style="display:block;margin:8px 0"><input type="checkbox" data-edit="set" data-k="askGuests"' + (st.askGuests === true ? ' checked' : '') + '> ' + t('admin.f.askGuests') + '</label>' +
      '<p class="muted">' + t('admin.seriesNote') + '</p></div>' +
      '<div class="card"><h3>🔗 ' + t('join.title') + '</h3><p class="muted">' + t('join.help') + '</p><div class="join-opts">' + ['badge', 'color', 'grey'].map(function (k) {
        var on = (st.joinStyle || 'badge') === k;
        return '<label class="join-opt' + (on ? ' on' : '') + '"><input type="radio" name="joinStyle" data-edit="set" data-k="joinStyle" value="' + k + '"' + (on ? ' checked' : '') + '>' +
          '<span class="join-demo j-' + k + '"><i class="d1">T5<i class="jt">🔗A</i></i><i class="d2">T6<small>→T5</small><i class="jt">🔗A</i></i></span>' +
          '<b>' + t('join.' + k) + '</b><small>' + t('join.' + k + 'Help') + '</small></label>';
      }).join('') + '</div></div>' +
      '<div class="card"><h3>' + t('admin.qr') + '</h3><p>' + t('admin.mode', { m: '<b>' + t(Store.mode === 'local' ? 'admin.local' : 'admin.cloud') + '</b>' }) + '</p>' +
      (Store.mode === 'local' ? '<p class="warn">' + t('admin.localWarn') + '</p>'
        : '<p class="muted">' + t('admin.cloudOk') + '</p><p><button class="btn" data-act="reset-auth">' + t('admin.changeKey') + '</button></p>') + '</div>';
    return { html: html };
  }

  // ---------------------------------------------------------------- voz e IA

  function aiAuto() { try { return localStorage.getItem('platet-ai-auto') !== '0'; } catch (e) { return true; } }

  function secVoice() {
    var st = Voice.stats(), key = Voice.aiKey();
    var html = '<div class="card"><h3>' + t('admin.v.memTitle') + '</h3><p class="muted">' + t('admin.v.memNote') + '</p>' +
      '<p>' + t('v.stats', { a: st.aliases, u: st.utter, c: st.ai }) + '</p>' +
      '<div class="btn-row"><button class="btn" data-act="vmem-export">' + t('admin.v.export') + '</button>' +
      '<button class="btn" data-act="vmem-import">' + t('admin.v.import') + '</button>' +
      '<button class="btn danger" data-act="vmem-clear">' + t('admin.v.clear') + '</button></div></div>' +
      '<div class="card"><h3>' + t('admin.v.aiTitle') + '</h3><p class="muted">' + t('admin.v.aiNote') + '</p>' +
      (key ? '<p>' + t('admin.v.keySet') + ' <code>…' + esc(key.slice(-4)) + '</code> <button class="btn" data-act="ai-key-remove">' + t('admin.v.keyRemove') + '</button></p>'
        : '<div class="field"><label>' + t('admin.v.key') + '</label><input id="ai-key" type="password" autocomplete="off" placeholder="sk-ant-..."></div>' +
        '<button class="btn primary" data-act="ai-key-save">' + t('save') + '</button>') +
      '<label style="display:block;margin-top:12px"><input type="checkbox" data-act-change="ai-auto" ' + (aiAuto() ? 'checked' : '') + '> ' + t('admin.v.auto') + '</label></div>';
    return { html: html };
  }

  // ---------------------------------------------------------------- copias de seguridad

  var BACKUP_PATHS = ['menu', 'mods', 'users', 'settings', 'public/qr', 'public/tarifas', 'promos', 'layout', 'floorplan', 'customers', 'custlog', 'giftcards'];

  function secBackup() {
    var html = '<div class="card"><h3>' + t('adm.backupTitle') + '</h3><p class="muted">' + t('adm.backupHelp') + '</p>' +
      '<div class="btn-row"><button class="btn primary" data-act="backup-dl">' + t('adm.backupDl') + '</button>' +
      '<button class="btn" data-act="backup-up">' + t('adm.backupUp') + '</button></div></div>';
    return { html: html };
  }

  function imageKeys(menu) {
    var keys = [];
    (menu || []).forEach(function (c) {
      if (c.img) keys.push(['c-' + c.id, c.img]);
      (c.items || []).forEach(function (it) { if (it.img) keys.push(['p-' + it.id, it.img]); });
    });
    return keys;
  }

  function backupDownload() {
    var data = {};
    Promise.all(BACKUP_PATHS.map(function (p) { return Store.get(p).then(function (v) { data[p] = v; }); })).then(function () {
      var images = {};
      var keys = imageKeys(data.menu || A.menu);
      if (data.settings && data.settings.logoImg) keys.push(['logo', data.settings.logoImg]);
      return Promise.all(keys.map(function (k) {
        return Store.getImage(k[0], k[1]).then(function (d) { if (d) images[k[0]] = { v: k[1], data: d }; });
      })).then(function () { return images; });
    }).then(function (images) {
      download('platet-config-' + new Date().toISOString().slice(0, 10) + '.json',
        JSON.stringify({ app: 'platet', version: 1, at: Date.now(), data: data, images: images }), 'application/json');
    });
  }

  function backupUpload() {
    pickFile('application/json,.json', function (txt) {
      var b;
      try { b = JSON.parse(txt); } catch (e) { return toast(t('adm.backupBad')); }
      if (!b || b.app !== 'platet' || !b.data) return toast(t('adm.backupBad'));
      if (!confirm(t('adm.backupConfirm', { d: new Date(b.at).toLocaleString('es-ES') }))) return;
      var upd = {};
      BACKUP_PATHS.forEach(function (p) { upd[p] = b.data[p] == null ? null : b.data[p]; });
      Promise.all(Object.keys(b.images || {}).map(function (k) { return Store.putImage(k, b.images[k].data, b.images[k].v); }))
        .then(function () { return Store.update('', upd); })
        .then(function () { toast(t('adm.backupDone')); });
    });
  }

  function download(name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function pickFile(accept, cb) {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept;
    inp.onchange = function () { var f = inp.files[0]; if (f) f.text().then(cb); };
    inp.click();
  }

  // ---------------------------------------------------------------- informes

  function dayStart(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function rangeBounds() {
    var now = new Date(), today = dayStart(now), DAY = 86400000;
    switch (A.range) {
      case 'yesterday': return [today - DAY, today];
      case '7': return [today - 6 * DAY, today + DAY];
      case '30': return [today - 29 * DAY, today + DAY];
      case 'month': return [new Date(now.getFullYear(), now.getMonth(), 1).getTime(), today + DAY];
      case 'custom':
        var f = A.from ? new Date(A.from + 'T00:00').getTime() : today;
        var to = A.to ? new Date(A.to + 'T00:00').getTime() + DAY : today + DAY;
        return [f, Math.max(to, f + DAY)];
      default: return [today, today + DAY];
    }
  }

  function allSales() {
    var byId = {};
    (A.archive || []).forEach(function (a) { Object.keys((a && a.sales) || {}).forEach(function (k) { byId[k] = a.sales[k]; }); });
    Object.keys(A.sales).forEach(function (k) { byId[k] = A.sales[k]; });
    return Object.keys(byId).map(function (k) { return byId[k]; });
  }

  function report(b) {
    b = b || rangeBounds();
    var sales = allSales().filter(function (s) { return s.closedAt >= b[0] && s.closedAt < b[1]; });
    var r = { from: b[0], to: b[1], total: 0, count: sales.filter(function (x) { return !x.voided && x.invoiceType !== 'R'; }).length, units: 0, discounts: 0, guests: 0, guestTotal: 0, byMethod: {}, byWaiter: {}, products: {}, cats: {}, series: [], heat: {} };
    var days = Math.round((b[1] - b[0]) / 86400000);
    var hourly = days <= 1;
    var buckets = {}, visits = {};
    sales.forEach(function (s) {
      r.total += s.total;
      r.discounts += s.discount || 0;
      P.salePayments(s).forEach(function (p) { r.byMethod[p.method] = (r.byMethod[p.method] || 0) + p.amount; });
      var d = new Date(s.closedAt);
      var bk = hourly ? d.getHours() : dayStart(d);
      buckets[bk] = (buckets[bk] || 0) + s.total;
      // venta anulada + su rectificativa: se compensan en los importes, pero no
      // cuentan como ticket, ni como productos vendidos, ni para el camarero
      if (s.voided || s.invoiceType === 'R') return;
      var hk = d.getDay() + '-' + d.getHours();
      r.heat[hk] = (r.heat[hk] || 0) + s.total;
      // una mesa dividida en varios tickets es una sola visita (mismos comensales)
      var vk = (s.table || '') + '@' + (s.openedAt || s.id);
      var vis = visits[vk] = visits[vk] || { total: 0, guests: 0 };
      vis.total += s.total; vis.guests = Math.max(vis.guests, s.guests || 0);
      var w = r.byWaiter[s.cashier] = r.byWaiter[s.cashier] || { n: 0, total: 0, discounts: 0, guests: 0 };
      w.n++; w.total += s.total; w.discounts += s.discount || 0; w.guests += s.guests || 0;
      // reparte el descuento del ticket entre sus líneas para que los importes cuadren
      var k = s.subtotal ? s.total / s.subtotal : 1;
      (Array.isArray(s.lines) ? s.lines : Object.keys(s.lines || {}).map(function (x) { return s.lines[x]; })).forEach(function (l) {
        if (!l || !l.qty) return;
        r.units += l.qty;
        var it = l.pid && P.findItem(A.menu, l.pid);
        var key = it ? it.id : 'n:' + l.name;
        var p = r.products[key] = r.products[key] || { id: it ? it.id : null, name: it ? P.tr(it, I.lang) : l.name + (l.free ? ' ' + t('adm.rep.free') : ''), qty: 0, amount: 0 };
        var amount = l.price * l.qty * k;
        p.qty += l.qty; p.amount += amount;
        var cid = it ? P.catOfItem(A.menu, it.id) : null;
        var cat = cid && A.menu.filter(function (c) { return c.id === cid; })[0];
        var cname = cat ? (cat.icon || '') + ' ' + P.tr(cat, I.lang) : t('adm.rep.other');
        r.cats[cname] = (r.cats[cname] || 0) + amount;
      });
    });
    if (hourly) {
      var hs = Object.keys(buckets).map(Number);
      // horario de bar por defecto (8-23 h), ampliado si hay ventas fuera de él
      var h0 = Math.min.apply(null, hs.concat([8])), h1 = Math.max.apply(null, hs.concat([23]));
      for (var h = h0; h <= h1; h++) r.series.push({ label: String(h).padStart(2, '0') + 'h', tip: String(h).padStart(2, '0') + ':00–' + String(h + 1).padStart(2, '0') + ':00', v: buckets[h] || 0 });
    } else {
      for (var x = b[0]; x < b[1] && r.series.length < 93; x = dayStart(new Date(x + 36 * 3600000))) {
        var dd = new Date(x);
        r.series.push({ label: dd.getDate() + '/' + (dd.getMonth() + 1), tip: dd.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }), v: buckets[x] || 0 });
      }
    }
    Object.keys(visits).forEach(function (k) { if (visits[k].guests) { r.guests += visits[k].guests; r.guestTotal += visits[k].total; } });
    r.hourly = hourly;
    r.total = round2(r.total); r.discounts = round2(r.discounts);
    return r;
  }

  function kpi(label, val) { return '<div class="kpi"><small>' + label + '</small><b>' + val + '</b></div>'; }

  // Barras de una sola serie (un color): sin leyenda, valor solo en la barra máxima,
  // detalle al pasar el ratón y tabla con todos los valores.
  function barChart(series) {
    var max = Math.max.apply(null, series.map(function (s) { return s.v; }).concat([0]));
    var maxI = series.findIndex(function (s) { return s.v === max && max > 0; });
    var step = Math.ceil(series.length / 16);
    return '<div class="chart" role="img">' + series.map(function (s, i) {
      var h = max ? Math.max(s.v ? 2 : 0, s.v / max * 100) : 0;
      return '<div class="bar" style="height:' + h + '%" data-tip="' + esc(s.tip + ' · ' + fmt(s.v)) + '" aria-label="' + esc(s.tip + ': ' + fmt(s.v)) + '">' +
        (i === maxI ? '<span class="v">' + fmt(s.v) + '</span>' : '') + '</div>';
    }).join('') + '</div>' +
      '<div class="chart-axis">' + series.map(function (s, i) { return '<span>' + (i % step === 0 ? esc(s.label) : '') + '</span>'; }).join('') + '</div>' +
      '<details class="chart-table"><summary>' + t('adm.rep.table') + '</summary><table class="grid">' + series.map(function (s) {
        return '<tr><td>' + esc(s.tip) + '</td><td class="num">' + fmt(s.v) + '</td></tr>';
      }).join('') + '</table></details>';
  }

  function rankTable(rows, cols) {
    var max = Math.max.apply(null, rows.map(function (r) { return r.amount; }).concat([0]));
    return '<table class="grid"><tr><th>#</th><th>' + cols[0] + '</th>' + (cols[1] ? '<th class="num">' + cols[1] + '</th>' : '') +
      '<th class="num">' + t('adm.rep.amount') + '</th><th style="width:30%"></th></tr>' +
      rows.map(function (r, i) {
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.name) + '</td>' + (cols[1] ? '<td class="num">' + r.qty + '</td>' : '') +
          '<td class="num">' + fmt(r.amount) + '</td><td><div class="hbar" style="width:' + (max ? r.amount / max * 100 : 0) + '%" data-tip="' + esc(r.name + ' · ' + fmt(r.amount)) + '"></div></td></tr>';
      }).join('') + '</table>';
  }

  function secPanel() {
    if (A.archive === null) {
      A.archive = [];
      A.archiveLoading = true;
      Store.readArchive().then(function (arr) { A.archive = arr || []; A.archiveLoading = false; render(); });
    }
    var r = report();
    var head = '<div class="toolbar"><span class="seg">' + [['today', 'adm.rep.today'], ['yesterday', 'adm.rep.yesterday'], ['7', 'adm.rep.7'], ['30', 'adm.rep.30'], ['month', 'adm.rep.month']].map(function (x) {
      return '<button class="' + (A.range === x[0] ? 'on' : '') + '" data-act="range" data-r="' + x[0] + '">' + t(x[1]) + '</button>';
    }).join('') + '</span>' +
      '<label class="muted">' + t('adm.rep.from') + ' <input type="date" data-act-change="from" value="' + esc(A.from) + '"></label>' +
      '<label class="muted">' + t('adm.rep.to') + ' <input type="date" data-act-change="to" value="' + esc(A.to) + '"></label>' +
      '<button class="btn" data-act="rep-csv">' + t('adm.rep.csv') + '</button></div>' +
      '<div class="toolbar"><span class="seg tabs wrap">' + REP_TABS.map(function (x) {
        return '<button class="' + ((A.repTab || 'sum') === x ? 'on' : '') + '" data-act="rep-tab" data-t="' + x + '">' + t('rt.' + x) + '</button>';
      }).join('') + '</span></div>';
    var products = Object.keys(r.products).map(function (k) { return r.products[k]; }).sort(function (a, b) { return b.amount - a.amount; });
    var html = (A.archiveLoading ? '<p class="muted">' + t('adm.rep.loading') + '</p>' : '') +
      '<div class="kpis big">' + kpi(t('adm.rep.sales'), fmt(r.total)) + kpi(t('adm.rep.tickets'), r.count) +
      kpi(t('adm.rep.avg'), fmt(r.count ? r.total / r.count : 0)) + kpi(t('adm.rep.units'), String(round2(r.units)).replace('.', ',')) +
      kpi(t('adm.rep.discounts'), fmt(r.discounts)) +
      (r.guests ? kpi(t('adm.rep.guests'), r.guests) + kpi(t('adm.rep.perGuest'), fmt(r.guestTotal / r.guests)) : '') +
      (function () {
        var lost = walkoutsIn(r).filter(function (w) { return w.status !== 'paid'; });
        return lost.length ? kpi('🏃 ' + t('wo.kpi', { n: lost.length }), '<span class="bad-t">' + fmt(lost.reduce(function (a, w) { return a + w.total; }, 0)) + '</span>') : '';
      })() + '</div>' +
      (r.count ? '<div class="card"><h3>' + t(r.hourly ? 'adm.rep.byHour' : 'adm.rep.byDay') + '</h3>' + barChart(r.series) + '</div>' +
        '<div class="card"><h3>' + t('adm.rep.top') + '</h3><div class="scroll-x">' + rankTable(products.slice(0, 15), [t('adm.col.product'), t('adm.rep.units1')]) + '</div></div>' +
        '<div class="two-col"><div class="card"><h3>' + t('adm.rep.byCat') + '</h3>' +
        rankTable(Object.keys(r.cats).map(function (k) { return { name: k, amount: r.cats[k] }; }).sort(function (a, b) { return b.amount - a.amount; }), [t('adm.col.cat')]) + '</div>' +
        '<div class="card"><h3>' + t('adm.rep.byMethod') + '</h3><table class="grid">' + ['efectivo', 'tarjeta', 'bizum'].concat(Object.keys(r.byMethod).filter(function (m) { return ['efectivo', 'tarjeta', 'bizum'].indexOf(m) < 0; })).map(function (m) {
          return '<tr><td>' + t('m.' + m) + '</td><td class="num">' + fmt(r.byMethod[m] || 0) + '</td><td class="num muted">' + (r.total ? Math.round((r.byMethod[m] || 0) / r.total * 100) : 0) + '%</td></tr>';
        }).join('') + '</table><h3 style="margin-top:16px">' + t('adm.rep.byWaiter') + '</h3><table class="grid">' + Object.keys(r.byWaiter).map(function (w) {
          return '<tr><td>' + esc(w) + '</td><td class="num">' + r.byWaiter[w].n + ' tickets</td><td class="num">' + fmt(r.byWaiter[w].total) + '</td></tr>';
        }).join('') + '</table></div></div>'
        : '<div class="card"><p class="muted">' + t('adm.rep.none') + '</p></div>') + closuresCard(r.from, r.to);
    A.lastProducts = products;
    var tab = A.repTab || 'sum';
    var loading = A.archiveLoading ? '<p class="muted">' + t('adm.rep.loading') + '</p>' : '';
    if (tab === 'cmp') html = loading + repCompare(r);
    else if (tab === 'heat') html = loading + repHeat(r);
    else if (tab === 'prod') html = loading + repProducts(r, products);
    else if (tab === 'staff') html = loading + repStaff(r);
    else if (tab === 'void') html = walkoutCard(r) + repVoids(r);
    return { head: head, html: html };
  }

  var REP_TABS = ['sum', 'cmp', 'heat', 'prod', 'staff', 'void'];
  var DAY_MS = 86400000;
  function pct(a, b) {
    if (!b) return a ? '<span class="muted">—</span>' : '';
    var v = Math.round((a - b) / Math.abs(b) * 100);
    return '<span class="' + (v > 0 ? 'ok-t' : v < 0 ? 'bad-t' : 'muted') + '">' + (v > 0 ? '▲ +' : v < 0 ? '▼ ' : '') + v + '%</span>';
  }
  function yearAgo(ms) { var d = new Date(ms); d.setFullYear(d.getFullYear() - 1); return d.getTime(); }
  function dstr(ms) { return new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }); }

  function repCompare(r) {
    var len = r.to - r.from;
    var prev = report([r.from - len, r.from]), ly = report([yearAgo(r.from), yearAgo(r.to)]);
    var rows = [
      ['adm.rep.sales', function (x) { return x.total; }, fmt],
      ['adm.rep.tickets', function (x) { return x.count; }, String],
      ['adm.rep.avg', function (x) { return x.count ? x.total / x.count : 0; }, fmt],
      ['adm.rep.units', function (x) { return round2(x.units); }, function (v) { return String(v).replace('.', ','); }],
      ['adm.rep.guests', function (x) { return x.guests; }, String],
      ['adm.rep.perGuest', function (x) { return x.guests ? x.guestTotal / x.guests : 0; }, fmt],
      ['adm.rep.discounts', function (x) { return x.discounts; }, fmt]
    ];
    return '<div class="card"><h3>' + t('rt.cmp') + '</h3><p class="muted">' + t('rc.help', { a: dstr(prev.from), b: dstr(prev.to - 1) }) + '</p>' +
      '<div class="scroll-x"><table class="grid"><tr><th>' + t('rc.metric') + '</th><th class="num">' + t('rc.now') + '</th><th class="num">' + t('rc.prev') + '</th><th class="num"></th><th class="num">' + t('rc.ly') + '</th><th class="num"></th></tr>' +
      rows.map(function (m) {
        var a = m[1](r), b = m[1](prev), c = m[1](ly);
        return '<tr><td>' + t(m[0]) + '</td><td class="num"><b>' + m[2](a) + '</b></td><td class="num">' + m[2](b) + '</td><td class="num">' + pct(a, b) + '</td><td class="num">' + m[2](c) + '</td><td class="num">' + pct(a, c) + '</td></tr>';
      }).join('') + '</table></div></div>' +
      '<div class="card"><h3>' + t('adm.rep.byCat') + '</h3><div class="scroll-x"><table class="grid"><tr><th>' + t('adm.col.cat') + '</th><th class="num">' + t('rc.now') + '</th><th class="num">' + t('rc.prev') + '</th><th class="num"></th><th class="num">' + t('rc.ly') + '</th><th class="num"></th></tr>' +
      Object.keys(Object.assign({}, prev.cats, ly.cats, r.cats)).sort(function (x, y) { return (r.cats[y] || 0) - (r.cats[x] || 0); }).map(function (k) {
        var a = r.cats[k] || 0, b = prev.cats[k] || 0, c = ly.cats[k] || 0;
        return '<tr><td>' + esc(k) + '</td><td class="num"><b>' + fmt(a) + '</b></td><td class="num">' + fmt(b) + '</td><td class="num">' + pct(a, b) + '</td><td class="num">' + fmt(c) + '</td><td class="num">' + pct(a, c) + '</td></tr>';
      }).join('') + '</table></div></div>';
  }

  // Mapa de calor día de la semana × hora: un solo tono, la intensidad es el importe
  function repHeat(r) {
    var days = [1, 2, 3, 4, 5, 6, 0];
    var names = I.lang === 'zh' ? ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] : I.lang === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    var hs = Object.keys(r.heat).map(function (k) { return +k.split('-')[1]; });
    var h0 = Math.min.apply(null, hs.concat([8])), h1 = Math.max.apply(null, hs.concat([23]));
    var max = Math.max.apply(null, Object.keys(r.heat).map(function (k) { return r.heat[k]; }).concat([0]));
    var head = '<tr><th></th>';
    for (var h = h0; h <= h1; h++) head += '<th>' + String(h).padStart(2, '0') + '</th>';
    head += '<th class="num">' + t('rh.total') + '</th></tr>';
    var colTot = {};
    var body = days.map(function (dw) {
      var rowTot = 0, cells = '';
      for (var h = h0; h <= h1; h++) {
        var v = r.heat[dw + '-' + h] || 0;
        rowTot += v; colTot[h] = (colTot[h] || 0) + v;
        var a = max ? v / max : 0;
        cells += '<td class="hm' + (a > .6 ? ' dk' : '') + '" style="--a:' + (v ? (0.08 + a * 0.92).toFixed(2) : 0) + '" data-tip="' + esc(names[dw] + ' ' + String(h).padStart(2, '0') + ':00 · ' + fmt(v)) + '">' + (v && a > .35 ? Math.round(v) : '') + '</td>';
      }
      return '<tr><th>' + names[dw] + '</th>' + cells + '<td class="num">' + fmt(rowTot) + '</td></tr>';
    }).join('');
    var foot = '<tr><th>' + t('rh.total') + '</th>';
    for (h = h0; h <= h1; h++) foot += '<td class="num tiny">' + Math.round(colTot[h] || 0) + '</td>';
    foot += '<td></td></tr>';
    return '<div class="card"><h3>' + t('rh.title') + '</h3><p class="muted">' + t('rh.help') + '</p>' +
      (max ? '<div class="scroll-x"><table class="heat">' + head + body + foot + '</table></div>' +
        '<div class="heat-legend">' + t('rh.less') + ' <span style="--a:.1"></span><span style="--a:.35"></span><span style="--a:.6"></span><span style="--a:.85"></span><span style="--a:1"></span> ' + t('rh.more') + '</div>'
        : '<p class="muted">' + t('adm.rep.none') + '</p>') + '</div>';
  }

  function repProducts(r, products) {
    var total = products.reduce(function (a, p) { return a + p.amount; }, 0);
    var sold = {};
    products.forEach(function (p) { if (p.id) sold[p.id] = 1; });
    var unsold = [];
    A.menu.forEach(function (c) {
      (c.items || []).forEach(function (it) { if (it.available !== false && !sold[it.id]) unsold.push((c.icon || '') + ' ' + P.tr(it, I.lang) + ' · ' + fmt(it.price)); });
    });
    var worst = products.slice().sort(function (a, b) { return a.qty - b.qty || a.amount - b.amount; }).slice(0, 10);
    return '<div class="card"><h3>' + t('rp.all') + ' (' + products.length + ')</h3>' + (products.length ? '<div class="scroll-x"><table class="grid"><tr><th>#</th><th>' + t('adm.col.product') + '</th><th class="num">' + t('adm.rep.units1') + '</th><th class="num">' + t('adm.rep.amount') + '</th><th class="num">' + t('rp.share') + '</th><th class="num">' + t('rp.avgPrice') + '</th></tr>' +
      products.map(function (p, i) {
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(p.name) + '</td><td class="num">' + String(round2(p.qty)).replace('.', ',') + '</td><td class="num">' + fmt(p.amount) + '</td><td class="num">' + (total ? (p.amount / total * 100).toFixed(1).replace('.', ',') : 0) + '%</td><td class="num">' + fmt(p.qty ? p.amount / p.qty : 0) + '</td></tr>';
      }).join('') + '</table></div>' : '<p class="muted">' + t('adm.rep.none') + '</p>') + '</div>' +
      '<div class="two-col"><div class="card"><h3>' + t('rp.worst') + '</h3>' + (worst.length ? '<table class="grid">' + worst.map(function (p) {
        return '<tr><td>' + esc(p.name) + '</td><td class="num">' + String(round2(p.qty)).replace('.', ',') + '</td><td class="num">' + fmt(p.amount) + '</td></tr>';
      }).join('') + '</table>' : '<p class="muted">—</p>') + '</div>' +
      '<div class="card"><h3>' + t('rp.unsold', { n: unsold.length }) + '</h3><p class="muted">' + t('rp.unsoldHelp') + '</p>' +
      (unsold.length ? '<ul class="plain-list">' + unsold.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</div></div>';
  }

  function auditIn(r) {
    return Object.keys(A.audit || {}).map(function (k) { return A.audit[k]; })
      .filter(function (x) { return x && x.at >= r.from && x.at < r.to; }).sort(function (a, b) { return b.at - a.at; });
  }

  var STAFF_ACTS = ['walkout', 'cancel', 'delSent', 'drawer', 'discount', 'price', 'reopen'];
  function walkoutsIn(r) {
    return Object.keys(A.walkouts || {}).map(function (k) { return A.walkouts[k]; })
      .filter(function (w) { return w.at >= r.from && w.at < r.to; }).sort(function (a, b) { return b.at - a.at; });
  }
  function walkoutCard(r) {
    var list = walkoutsIn(r);
    if (!list.length) return '';
    var lost = list.filter(function (w) { return w.status !== 'paid'; });
    return '<div class="card"><h3>🏃 ' + t('wo.list') + '</h3><p class="muted">' + t('wo.admSum', { n: lost.length, a: fmt(lost.reduce(function (a, w) { return a + w.total; }, 0)), r: list.length - lost.length }) + '</p>' +
      '<div class="scroll-x"><table class="grid"><tr><th>' + t('adm.log.when') + '</th><th>' + t('tb.tables') + '</th><th>' + t('adm.rep.byWaiter') + '</th><th>' + t('adm.log.auth') + '</th><th>' + t('wo.note') + '</th><th>' + t('adm.col.product') + '</th><th class="num">' + t('total') + '</th><th></th></tr>' +
      list.map(function (w) {
        return '<tr><td>' + new Date(w.at).toLocaleString('es-ES') + '</td><td>' + esc(w.table) + '</td><td>' + esc(w.waiter || w.user) + '</td><td>' + esc(w.by || '—') + '</td><td>' + esc(w.note || '') + '</td>' +
          '<td><small>' + esc((w.lines || []).map(function (l) { return String(l.qty).replace('.', ',') + '× ' + l.name; }).join(', ')) + '</small></td><td class="num">' + fmt(w.total) + '</td>' +
          '<td>' + (w.status === 'paid' ? '<span class="ok-t">' + t('wo.paid') + '</span>' : '<span class="bad-t">' + t('wo.unpaid') + '</span>') + '</td></tr>';
      }).join('') + '</table></div></div>';
  }
  function repStaff(r) {
    var log = auditIn(r), acts = {};
    log.forEach(function (x) {
      var u = acts[x.user] = acts[x.user] || {};
      u[x.action] = (u[x.action] || 0) + 1;
    });
    var names = Object.keys(Object.assign({}, r.byWaiter, acts)).filter(Boolean).sort(function (a, b) { return ((r.byWaiter[b] || {}).total || 0) - ((r.byWaiter[a] || {}).total || 0); });
    var cols = [['walkout', 'rs.walkout'], ['cancel', 'rs.cancels'], ['delSent', 'rs.delSent'], ['drawer', 'rs.drawer'], ['discount', 'rs.discN'], ['price', 'rs.price'], ['reopen', 'rs.reopen']];
    return '<div class="card"><h3>' + t('rs.title') + '</h3><p class="muted">' + t('rs.help') + '</p>' + (names.length ? '<div class="scroll-x"><table class="grid"><tr><th></th><th class="num">' + t('adm.rep.tickets') + '</th><th class="num">' + t('adm.rep.sales') + '</th><th class="num">' + t('adm.rep.avg') + '</th><th class="num">' + t('adm.rep.perGuest') + '</th><th class="num">' + t('adm.rep.discounts') + ' €</th>' +
      cols.map(function (c) { return '<th class="num">' + t(c[1]) + '</th>'; }).join('') + '</tr>' +
      names.map(function (n) {
        var w = r.byWaiter[n] || { n: 0, total: 0, discounts: 0, guests: 0 }, a = acts[n] || {};
        return '<tr><td><b>' + esc(n) + '</b></td><td class="num">' + w.n + '</td><td class="num">' + fmt(w.total) + '</td><td class="num">' + fmt(w.n ? w.total / w.n : 0) + '</td><td class="num">' + (w.guests ? fmt(w.total / w.guests) : '—') + '</td><td class="num">' + fmt(w.discounts) + '</td>' +
          cols.map(function (c) { var v = a[c[0]] || 0; return '<td class="num' + (v && c[0] !== 'discount' && c[0] !== 'price' ? ' warn-t' : '') + '">' + (v || '·') + '</td>'; }).join('') + '</tr>';
      }).join('') + '</table></div>' : '<p class="muted">' + t('adm.rep.none') + '</p>') + '</div>';
  }

  function repVoids(r) {
    var log = auditIn(r).filter(function (x) { return x.action !== 'closeZ'; });
    var counts = {};
    log.forEach(function (x) { counts[x.action] = (counts[x.action] || 0) + 1; });
    var f = A.voidType || '';
    var shown = f ? log.filter(function (x) { return x.action === f; }) : log;
    var order = STAFF_ACTS.concat(Object.keys(counts).filter(function (k) { return STAFF_ACTS.indexOf(k) < 0; }));
    return '<div class="card"><h3>' + t('rv.title') + '</h3><p class="muted">' + t('rv.help') + '</p>' +
      '<div class="toolbar"><span class="seg wrap"><button class="' + (f ? '' : 'on') + '" data-act="void-type" data-v="">' + t('rv.all') + ' (' + log.length + ')</button>' +
      order.filter(function (k) { return counts[k]; }).map(function (k) {
        return '<button class="' + (f === k ? 'on' : '') + '" data-act="void-type" data-v="' + k + '">' + t('audit.' + k) + ' (' + counts[k] + ')</button>';
      }).join('') + '</span></div>' +
      (shown.length ? '<div class="scroll-x"><table class="grid"><tr><th>' + t('adm.log.when') + '</th><th>' + t('adm.log.who') + '</th><th>' + t('adm.log.auth') + '</th><th>' + t('rv.type') + '</th><th>' + t('adm.log.detail') + '</th></tr>' +
        shown.slice(0, 500).map(function (x) {
          return '<tr><td>' + new Date(x.at).toLocaleString('es-ES') + '</td><td>' + esc(x.user) + '</td><td>' + esc(x.by || '—') + '</td><td>' + t('audit.' + x.action) + '</td><td>' + esc(x.detail) + '</td></tr>';
        }).join('') + '</table></div>' : '<p class="muted">' + t('rv.none') + '</p>') + '</div>';
  }

  // Cierres Z del periodo con su arqueo, y las entradas/salidas de dinero
  function closuresCard(from, to) {
    var cl = Object.keys(A.closures || {}).map(function (k) { return A.closures[k]; })
      .filter(function (c) { return c.closedAt >= from && c.closedAt < to; }).sort(function (a, b) { return b.closedAt - a.closedAt; });
    var moves = [];
    cl.forEach(function (c) { ((c.cash && c.cash.moves) || []).forEach(function (m) { moves.push(m); }); });
    Object.keys((A.cash && A.cash.moves) || {}).forEach(function (k) { var m = A.cash.moves[k]; if (m.at >= from && m.at < to) moves.push(m); });
    moves.sort(function (a, b) { return b.at - a.at; });
    if (!cl.length && !moves.length) return '';
    var diffCell = function (d) {
      if (d == null) return '—';
      return '<span class="' + (d === 0 ? 'ok-t' : d < 0 ? 'bad-t' : 'warn-t') + '">' + (d === 0 ? t('arq.ok') : d < 0 ? t('arq.short', { n: fmt(-d) }) : t('arq.over', { n: fmt(d) })) + '</span>';
    };
    return '<div class="card"><h3>' + t('adm.rep.closures') + '</h3><div class="scroll-x"><table class="grid"><tr><th>' + t('caja.date') + '</th><th>' + t('caja.by') + '</th>' +
      '<th class="num">' + t('adm.rep.sales') + '</th><th class="num">' + t('adm.rep.expectedCash') + '</th><th class="num">' + t('adm.rep.countedCash') + '</th><th>' + t('arq.diff') + '</th></tr>' +
      cl.map(function (c) {
        var x = c.cash || {};
        return '<tr><td>' + new Date(c.closedAt).toLocaleString('es-ES') + '</td><td>' + esc(c.user) + '</td><td class="num">' + fmt(c.summary.total) + '</td>' +
          '<td class="num">' + (x.expected != null ? fmt(x.expected) : '—') + '</td><td class="num">' + (x.counted != null ? fmt(x.counted) : '—') + '</td><td>' + diffCell(x.diff) + '</td></tr>';
      }).join('') + '</table></div>' +
      (moves.length ? '<h3 style="margin-top:16px">' + t('adm.rep.cashMoves') + '</h3><table class="grid">' + moves.map(function (m) {
        return '<tr><td>' + new Date(m.at).toLocaleString('es-ES') + '</td><td>' + esc(m.user) + (m.by ? ' (' + esc(m.by) + ')' : '') + '</td><td>' + (m.type === 'in' ? '➕' : '➖') + ' ' + esc(m.reason || '') + '</td><td class="num">' + (m.type === 'in' ? '' : '−') + fmt(m.amount) + '</td></tr>';
      }).join('') + '</table>' : '') + '</div>';
  }

  function repCsv() {
    var rows = [['Producto', 'Unidades', 'Importe']].concat((A.lastProducts || []).map(function (p) {
      return [p.name, String(round2(p.qty)).replace('.', ','), round2(p.amount).toFixed(2).replace('.', ',')];
    }));
    var b = rangeBounds();
    download('productos-' + new Date(b[0]).toISOString().slice(0, 10) + '.csv', '﻿' + rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(';');
    }).join('\r\n'), 'text/csv;charset=utf-8');
  }

  // ---------------------------------------------------------------- eventos

  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    var fn = ACTIONS[b.dataset.act];
    if (fn) fn(b.dataset, b);
  });

  app.addEventListener('input', function (e) {
    if (e.target.id === 'q') { A.q = e.target.value; render(); }
  });

  // controles de la barra (filtro, fechas, opciones) que no son datos del Store
  app.addEventListener('change', function (e) {
    var el = e.target;
    var ac = el.dataset && el.dataset.actChange;
    if (ac === 'catF') { A.catF = el.value; return render(); }
    if (ac === 'from' || ac === 'to') { A[ac] = el.value; A.range = 'custom'; return render(); }
    if (ac === 'thermal') { A.showThermal = el.checked; return render(); }
    if (ac === 'ai-auto') { try { localStorage.setItem('platet-ai-auto', el.checked ? '1' : '0'); } catch (err) { /* ignorar */ } return; }
    if (!el.dataset || !el.dataset.edit) return;
    var d = el.dataset;
    var val = el.type === 'checkbox' ? el.checked : el.value;
    var menu, mods = clone(A.mods), users = clone(A.users);
    switch (d.edit) {
      case 'avail':
        menu = clone(A.menu);
        var loc = locate(d.pid);
        if (loc) { menu[loc.ci].items[loc.ii].available = val; saveMenu(menu); }
        return;
      case 'kitchen':
        var cats = (A.qr.kitchenCats || []).filter(function (c) { return c !== d.cid; });
        if (val) cats.push(d.cid);
        return Store.update('public/qr', { kitchenCats: cats });
      case 'cust-credit': return Store.update('customers/' + d.cid, { credit: !!val });
      case 'loy':
        var lc = P.loyaltyCfg(A.settings);
        lc[d.k] = d.k === 'on' ? !!val : Math.max(0, Number(String(val).replace(',', '.')) || 0);
        if (d.k === 'min') lc.min = Math.floor(lc.min);
        return Store.update('settings', { loyalty: lc });
      case 'bf-mode':
        // el modo va en los ajustes del TPV y en la config pública (para la tablet), a la vez
        var bc = Object.assign(Buffet.cfg(A.buffet), { on: val === 'buffet' });
        A.buffet = bc;
        return Store.update('', { 'settings/mode': val === 'buffet' ? 'buffet' : 'bar', 'buffet/public/config': bc });
      case 'bf':
        if (el.type === 'checkbox') return saveBuffet((function () { var o = {}; o[d.k] = !!val; return o; })());
        if (d.k === 'dinnerFrom') {
          if (!/^\d{1,2}:\d{2}$/.test(val)) return;
          return saveBuffet({ dinnerFrom: String(val) });
        }
        if (d.k === 'tabletPin') {
          if (!/^\d{4,6}$/.test(val)) { toast(t('msg.pinFormat')); el.value = Buffet.cfg(A.buffet).tabletPin; return; }
          return saveBuffet({ tabletPin: String(val) });
        }
        var nv = Math.max(d.k === 'roundMin' ? 1 : 0, Math.floor(Number(String(val).replace(',', '.')) || 0));
        return saveBuffet((function () { var o = {}; o[d.k] = nv; return o; })());
      case 'bf-price':
        var pv = P.round2(String(val).replace(',', '.'));
        if (isNaN(pv) || pv < 0) { toast(t('adm.required')); return; }
        return saveBuffet((function () { var o = {}; o[d.k] = pv; return o; })());
      case 'bf-cat': case 'bf-item':
        var bk = d.edit === 'bf-cat' ? 'cats' : 'items';
        var arr = Buffet.cfg(A.buffet)[bk].filter(function (x) { return x !== d.v; });
        if (val) arr.push(d.v);
        return saveBuffet((function () { var o = {}; o[bk] = arr; return o; })());
      case 'gift-active': return Store.update('giftcards/' + d.c, { active: !!val });
      case 'tar': case 'tar-set': case 'tar-day': case 'tar-price':
        var tl = clone(A.tarifas || []), tx = tl[d.ti];
        if (!tx) return;
        if (d.edit === 'tar') tx[d.k] = d.k === 'pct' ? (Number(String(val).replace(',', '.')) || 0) : (el.type === 'checkbox' ? !!val : String(val));
        else if (d.edit === 'tar-set') {
          tx[d.k] = (tx[d.k] || []).filter(function (v) { return v !== d.v; });
          if (val) tx[d.k].push(d.v);
        } else if (d.edit === 'tar-day') {
          if (!P.validRanges(val)) { toast(t('sch.bad', { v: val })); el.value = ((tx.days || [])[d.di] || {}).h || ''; return; }
          tx.days = tx.days || [0, 1, 2, 3, 4, 5, 6].map(function () { return { h: '' }; });
          tx.days[d.di] = { h: String(val).trim() };
        } else {
          tx.prices = tx.prices || {};
          tx.prices[d.pid] = round2(String(val).replace(',', '.'));
        }
        return saveTarifas(tl);
      case 'pr': case 'pr-set': case 'pr-day': case 'pr-kind': case 'pr-item':
        var pl = clone(A.promos || []), px = pl[d.pi];
        if (!px) return;
        if (d.edit === 'pr') {
          if (el.type === 'checkbox') px[d.k] = !!val;
          else if (d.k === 'name') px.name = String(val).trim() || px.name;
          else px[d.k] = String(val).trim() === '' ? 0 : (Number(String(val).replace(',', '.')) || 0);
          if (d.k === 'n') px.n = Math.max(2, Math.floor(px.n) || 2);
          if (d.k === 'k') px.k = Math.max(1, Math.min((px.n || 2) - 1, Math.floor(px.k) || 1));
          if (d.k === 'pct') px.pct = Math.max(0, Math.min(100, px.pct));
          if (d.k === 'eur' && px.eur) px.pct = 0;
          if (d.k === 'pct' && px.type === 'min' && px.pct) px.eur = 0;
        } else if (d.edit === 'pr-set') {
          px[d.k] = (px[d.k] || []).filter(function (v) { return v !== d.v; });
          if (val) px[d.k].push(d.v);
        } else if (d.edit === 'pr-item') {
          if (!val) return;
          px.items = (px.items || []).filter(function (v) { return v !== val; }).concat([val]);
        } else if (d.edit === 'pr-kind') {
          Object.assign(px, PROMO_KINDS[val]);
        } else {
          if (!P.validRanges(val)) { toast(t('sch.bad', { v: val })); el.value = ((px.days || [])[d.di] || {}).h || ''; return; }
          px.days = px.days || [0, 1, 2, 3, 4, 5, 6].map(function () { return { h: '' }; });
          px.days[d.di] = { h: String(val).trim() };
        }
        return savePromos(pl);
      case 'mod-name': case 'mod-en': case 'mod-zh':
        mods[d.mi][d.edit.slice(4)] = String(val).trim(); return saveMods(mods);
      case 'mod-price': mods[d.mi].price = round2(String(val).replace(',', '.')); return saveMods(mods);
      case 'u-name': users[d.i].name = String(val).trim().toUpperCase() || users[d.i].name; return saveUsers(users);
      case 'u-pin':
        if (!/^\d{4,6}$/.test(val)) { toast(t('msg.pinFormat')); el.value = A.users[d.i].pin; return; }
        users[d.i].pin = val; return saveUsers(users);
      case 'u-admin': users[d.i].admin = val; return saveUsers(users);
      case 'perm':
        users[d.i].perms = Object.assign({}, users[d.i].perms);
        users[d.i].perms[d.p] = !!val;
        return saveUsers(users);
      case 'sch-use': return Store.update('public/qr', { useSchedule: !!val });
      case 'sch-day':
        if (!P.validRanges(val)) { toast(t('sch.bad', { v: val })); el.value = ((A.qr.days || [])[d.i] || {})[d.f] || ''; return; }
        var days = clone(A.qr.days || P.DEFAULT_QR.days);
        days[d.i] = Object.assign({}, days[d.i]);
        days[d.i][d.f] = String(val).trim();
        return Store.update('public/qr', { days: days });
      case 'tk':
        var tk = Object.assign({}, P.DEFAULT_TICKET, A.settings.ticket || {});
        tk[d.k] = el.type === 'checkbox' ? !!val : d.k === 'logoWidth' ? Number(val) : String(val);
        A.thermal = null;
        return Store.update('settings', { ticket: tk });
      case 'footer': return Store.update('settings', { footer: String(val) });
      case 'set':
        var st = Object.assign({}, A.settings);
        if (d.k === 'vat') st.vat = Number(String(val).replace(',', '.')) || 0;
        else if (d.k === 'nif') {
          var own = P.nifCheck(val);
          st.nif = own.ok ? own.value : String(val).trim().toUpperCase();
          if (String(val).trim() && !own.ok) toast(t('cust.badNifOwn'));
        }
        else if (d.k === 'series') st.series = String(val).toUpperCase().replace(/[^A-Z0-9_-]/g, '') || P.DEFAULT_SETTINGS.series;
        else st[d.k] = val;
        // la carta QR no puede leer los ajustes: el interruptor de formatos se copia a lo público
        if (d.k === 'useSizes') Store.update('public/qr', { useSizes: !!val });
        return Store.set('settings', st);
    }
  });

  // detalle al pasar el ratón por las barras
  var tip = document.getElementById('tip');
  app.addEventListener('mousemove', function (e) {
    var el = e.target.closest('[data-tip]');
    if (!el) { tip.classList.add('hidden'); return; }
    tip.textContent = el.dataset.tip;
    tip.classList.remove('hidden');
    tip.style.left = Math.min(e.clientX + 12, window.innerWidth - tip.offsetWidth - 8) + 'px';
    tip.style.top = (e.clientY - 36) + 'px';
  });
  app.addEventListener('mouseleave', function () { tip.classList.add('hidden'); });

  var ACTIONS = {
    lang: function (d) { I.set(d.l); render(); },
    sec: function (d) {
      A.sec = d.s;
      try { sessionStorage.setItem('platet-adm-sec', d.s); } catch (e) { /* ignorar */ }
      if (d.s === 'panel') A.archive = null;          // recargar ventas archivadas
      render();
      window.scrollTo(0, 0);
    },
    logout: function () {
      try { sessionStorage.removeItem('platet-session'); } catch (e) { /* ignorar */ }
      A.user = null; render();
    },
    'pick-user': function (d) { askPin(A.users[d.i]); },
    'reset-auth': function () {
      if (!confirm(t('setup.resetConfirm'))) return;
      Store.setAuth(''); location.href = 'pos.html';
    },

    'prod-new': function () { openProduct(null); },
    'prod-edit': function (d) { openProduct(d.pid); },
    'prod-dup': function (d) {
      var loc = locate(d.pid);
      if (!loc) return;
      var menu = clone(A.menu);
      var src = menu[loc.ci].items[loc.ii];
      var copy = Object.assign(clone(src), { id: menu[loc.ci].id + '-' + Store.newId(), name: src.name + ' ' + t('adm.copy'), img: 0 });
      menu[loc.ci].items.splice(loc.ii + 1, 0, copy);
      var p = Promise.resolve();
      if (src.img) {
        p = Store.getImage('p-' + src.id, src.img).then(function (data) {
          if (data) { copy.img = Date.now(); return Store.putImage('p-' + copy.id, data, copy.img); }
        });
      }
      p.then(function () { saveMenu(menu); openProduct(copy.id); });
    },
    'prod-move': function (d) {
      var loc = locate(d.pid);
      if (!loc) return;
      var menu = clone(A.menu), items = menu[loc.ci].items, j = loc.ii + Number(d.d);
      if (j < 0 || j >= items.length) return;
      items.splice(j, 0, items.splice(loc.ii, 1)[0]);
      saveMenu(menu);
    },
    'prod-del': function (d) {
      var loc = locate(d.pid);
      if (!loc) return;
      var menu = clone(A.menu), it = menu[loc.ci].items[loc.ii];
      if (!confirm(t('admin.delConfirm', { n: it.name }))) return;
      menu[loc.ci].items.splice(loc.ii, 1);
      if (it.img) Store.removeImage('p-' + it.id);
      saveMenu(menu);
      toast(t('adm.deleted'));
    },

    'tar-new': function (d) {
      var tl = clone(A.tarifas || []);
      var empty = [0, 1, 2, 3, 4, 5, 6].map(function () { return { h: '' }; });
      var x = { id: 't' + Store.newId(), name: t('tar.badge') + ' ' + (tl.length + 1), active: true, pct: 0, cats: [], tables: [], useHours: false, days: empty, prices: {} };
      if (d.tpl === 'terraza') {
        Object.assign(x, { name: 'Terraza', pct: 10, tables: A.layout.filter(function (tb) { return /^S\d/.test(tb.id); }).map(function (tb) { return tb.id; }) });
      } else if (d.tpl === 'happy') {
        Object.assign(x, { name: 'Happy hour', pct: -20, cats: A.menu.filter(function (c) { return ['cerveza', 'refresco', 'licor', 'granizado'].indexOf(c.id) >= 0; }).map(function (c) { return c.id; }),
          useHours: true, days: [0, 1, 2, 3, 4, 5, 6].map(function () { return { h: '18:00-20:00' }; }) });
        tl.unshift(x);           // la happy hour va primero para que gane
        return saveTarifas(tl);
      }
      tl.push(x);
      saveTarifas(tl);
    },
    'tar-move': function (d) {
      var tl = clone(A.tarifas || []), i = +d.ti, j = i + Number(d.d);
      if (j < 0 || j >= tl.length) return;
      tl.splice(j, 0, tl.splice(i, 1)[0]);
      saveTarifas(tl);
    },
    'tar-del': function (d) {
      var tl = clone(A.tarifas || []);
      if (!confirm(t('adm.tar.delConfirm', { n: tl[d.ti].name }))) return;
      tl.splice(+d.ti, 1); saveTarifas(tl);
    },
    'tar-alldays': function (d) {
      var tl = clone(A.tarifas || []), tx = tl[d.ti], h = ((tx.days || [])[0] || {}).h || '';
      tx.days = [0, 1, 2, 3, 4, 5, 6].map(function () { return { h: h }; });
      saveTarifas(tl);
    },
    'tar-price': function (d) {
      var i = +d.ti, pid = document.getElementById('tp-' + i).value, pr = round2(String(document.getElementById('tpp-' + i).value).replace(',', '.'));
      if (!pid || isNaN(pr)) return toast(t('adm.required'));
      var tl = clone(A.tarifas || []);
      tl[i].prices = tl[i].prices || {};
      tl[i].prices[pid] = pr;
      saveTarifas(tl);
    },
    'tar-unprice': function (d) {
      var tl = clone(A.tarifas || []);
      delete tl[d.ti].prices[d.pid];
      saveTarifas(tl);
    },
    'pr-new': function (d) {
      var pl = clone(A.promos || []);
      var x = Object.assign({ id: 'p' + Store.newId(), name: t('pr.k.' + (d.tpl || '2x1')), active: true, cats: [], items: [], useHours: false,
        days: [0, 1, 2, 3, 4, 5, 6].map(function () { return { h: '' }; }) }, PROMO_KINDS[d.tpl || '2x1']);
      if (d.tpl === 'second') x.name = t('pr.k.second') + ' -50%';
      if (d.tpl === 'min') Object.assign(x, { name: '-10% ' + t('pr.from') + ' 50 €', min: 50, pct: 10 });
      pl.push(x); savePromos(pl);
    },
    'pr-move': function (d) {
      var pl = clone(A.promos || []), i = +d.pi, j = i + Number(d.d);
      if (j < 0 || j >= pl.length) return;
      pl.splice(j, 0, pl.splice(i, 1)[0]); savePromos(pl);
    },
    'pr-del': function (d) {
      var pl = clone(A.promos || []);
      if (!confirm(t('adm.tar.delConfirm', { n: pl[d.pi].name }))) return;
      pl.splice(+d.pi, 1); savePromos(pl);
    },
    'pr-alldays': function (d) {
      var pl = clone(A.promos || []), px = pl[d.pi], h = ((px.days || [])[0] || {}).h || '';
      px.days = [0, 1, 2, 3, 4, 5, 6].map(function () { return { h: h }; }); savePromos(pl);
    },
    'pr-unitem': function (d) {
      var pl = clone(A.promos || []);
      pl[d.pi].items = (pl[d.pi].items || []).filter(function (v) { return v !== d.pid; }); savePromos(pl);
    },
    'cust-new': function () { openCustomer(null); },
    'cust-edit': function (d) { openCustomer(d.cid); },
    'cust-log': function (d) { openCustLog(d.cid); },
    'cust-del': function (d) {
      var c = A.customers[d.cid];
      if (!c) return;
      if ((c.balance || 0) > 0) return toast(t('cust.hasDebt', { n: fmt(c.balance) }));
      if (!confirm(t('cust.delConfirm', { n: c.name }))) return;
      Store.update('', (function () { var u = {}; u['customers/' + c.id] = null; u['custlog/' + c.id] = null; return u; })());
    },
    'cat-new': function () { openCat(null); },
    'cat-edit': function (d) { openCat(d.cid); },
    'cat-products': function (d) { A.catF = d.cid; A.sec = 'products'; render(); },
    'cat-move': function (d) {
      var menu = clone(A.menu), i = menu.findIndex(function (c) { return c.id === d.cid; }), j = i + Number(d.d);
      if (i < 0 || j < 0 || j >= menu.length) return;
      menu.splice(j, 0, menu.splice(i, 1)[0]);
      saveMenu(menu);
    },
    'cat-del': function (d) {
      var menu = clone(A.menu), i = menu.findIndex(function (c) { return c.id === d.cid; });
      if (i < 0) return;
      var c = menu[i], n = (c.items || []).length;
      if (!confirm(n ? t('adm.catNotEmpty', { n: n }) : t('admin.delConfirm', { n: c.name }))) return;
      (c.items || []).forEach(function (it) { if (it.img) Store.removeImage('p-' + it.id); });
      if (c.img) Store.removeImage('c-' + c.id);
      menu.splice(i, 1);
      if (A.catF === c.id) A.catF = '';
      saveMenu(menu);
    },

    'mod-add': function (d) {
      var mods = clone(A.mods);
      mods.push({ id: d.type.charAt(0) + Store.newId(), type: d.type, name: '…', price: 0 });
      saveMods(mods);
    },
    'mod-del': function (d) {
      var mods = clone(A.mods);
      if (!confirm(t('admin.delConfirm', { n: mods[d.mi].name }))) return;
      mods.splice(+d.mi, 1); saveMods(mods);
    },
    'mods-reset': function () {
      if (!confirm(t('admin.resetMods') + '?')) return;
      saveMods(clone(P.DEFAULT_MODS));
    },

    'u-add': function () {
      var users = clone(A.users);
      users.push({ name: 'NUEVO', pin: '0000', admin: false });
      saveUsers(users);
    },
    'u-del': function (d) {
      var users = clone(A.users);
      if (users[d.i].name === A.user.name) return toast(t('msg.selfDel'));
      if (!confirm(t('admin.delUser', { n: users[d.i].name }))) return;
      users.splice(+d.i, 1); saveUsers(users);
    },

    'open-plan': function () {
      try { sessionStorage.setItem('platet-open-layout', '1'); sessionStorage.setItem('platet-session', A.user.name); } catch (e) { /* ignorar */ }
      location.href = 'pos.html';
    },
    'qr-pause': function () { Store.update('public/qr', { paused: !A.qr.paused }); },
    'kitchen-toggle': function () {
      var off = A.qr.kitchenOffUntil && A.qr.kitchenOffUntil > Date.now();
      Store.update('public/qr', { kitchenOffUntil: off ? 0 : P.endOfService() });
    },

    'ai-key-save': function () {
      var k = document.getElementById('ai-key').value.trim();
      if (k) { Voice.setAiKey(k); render(); }
    },
    'ai-key-remove': function () { Voice.setAiKey(''); render(); },
    'vmem-export': function () { download('memoria-voz-platet.json', Voice.exportMem(), 'application/json'); },
    'vmem-import': function () {
      pickFile('application/json,.json', function (txt) {
        try { Voice.importMem(txt, true); toast(t('admin.v.imported')); render(); } catch (e) { toast('JSON ✗'); }
      });
    },
    'vmem-clear': function () {
      if (!confirm(t('admin.v.clearConfirm'))) return;
      Voice.clear(); render();
    },

    'backup-dl': backupDownload,
    'logo-del': function () {
      Store.removeImage('logo');
      A.logoData = null; A.thermal = null;
      Store.update('settings', { logoImg: 0 });
    },
    'tk-test': function () {
      var sm = sampleTicket(), T = Object.assign({}, P.DEFAULT_TICKET, A.settings.ticket || {});
      var doc = P.receiptDoc(sm.tk, sm.sale, A.settings, { table: 'Mesa T5', user: sm.sale.cashier, logo: A.logoData });
      Devices.print(doc, 'receipt', { big: T.big }).then(function () { toast(t('dev.sent')); }).catch(function (e) { toast(t('dev.err', { e: e.message })); });
    },
    'imp-paste': function () {
      var txt = document.getElementById('imp-paste').value;
      if (txt.trim()) startImport(parseCsv(txt), 'Excel');
    },
    'imp-apply': function () {
      var I2 = A.imp;
      if (!I2 || I2.map.name == null || I2.map.price == null) return toast(t('imp.needCols'));
      if (I2.mode === 'replace' && !confirm(t('imp.replaceConfirm'))) return;
      A.impUndo = clone(A.menu);
      saveMenu(I2.plan.menu);
      A.imp = null;
      toast(t('imp.done'));
    },
    'imp-undo': function () {
      if (!A.impUndo) return;
      saveMenu(A.impUndo);
      A.impUndo = null;
      toast(t('imp.undone'));
    },
    'dev-pair': function () { if (window.platetDesktop) window.platetDesktop.showPair(); },
    'dev-connect': function () {
      Devices.connectSerial().then(function () { toast(t('dev.connected')); }).catch(function (e) { if (e.name !== 'NotFoundError') toast(t('dev.err', { e: e.message })); });
    },
    'dev-test': function (d) {
      var doc = d.w === 'kitchen'
        ? [['h1', 'COMANDA #0'], ['cb', 'PRUEBA'], ['hr'], ['kitem', '2 x', 'Caña', []], ['kitem', '1 x', 'Hamburguesa Básica', ['SIN Cebolla · EXTRA Bacon', 'Al punto']]]
        : [['h1', A.settings.name], ['c', A.settings.address], ['hr'], ['b', 'PRUEBA DE IMPRESIÓN · ñ á é í ó ú €'], ['item', '2', 'Caña', [], '3,00 €'], ['hr'], ['lrb', 'TOTAL', '3,00 €']];
      Devices.print(doc, d.w).then(function () { toast(t('dev.sent')); }).catch(function (e) { toast(t('dev.err', { e: e.message === 'no-printer' ? t('dev.e.no-printer') : e.message })); });
    },
    'dev-drawer': function () {
      Devices.openDrawer().then(function () { toast(t('dev.sent')); }).catch(function (e) { toast(e.message === 'browser' ? t('dev.drawerBrowser') : t('dev.err', { e: e.message })); });
    },
    'backup-up': backupUpload,

    range: function (d) { A.range = d.r; A.from = ''; A.to = ''; render(); },
    'rep-tab': function (d) { A.repTab = d.t; render(); },
    'void-type': function (d) { A.voidType = d.v; render(); },
    'rep-csv': repCsv
  };

  // ---------------------------------------------------------------- PIN, modal, avisos

  function askPin(user) {
    var pin = '';
    function draw() {
      modalBox.className = 'modal-box';
      modalBox.innerHTML = '<h2>' + esc(user.name) + '</h2><p class="muted" style="text-align:center">' + t('pin.enter') + '</p>' +
        '<div class="pin-dots">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i < pin.length ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="keypad">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'].map(function (k) {
          return '<button data-k="' + k + '" class="' + (k === 'OK' ? 'ok' : '') + '">' + k + '</button>';
        }).join('') + '</div><div class="btn-row" style="margin-top:12px"><button class="btn" data-k="X">' + t('cancel') + '</button></div>';
    }
    function tryLogin() {
      if (pin === String(user.pin) && user.admin) {
        A.user = user;
        try { sessionStorage.setItem('platet-session', user.name); } catch (e) { /* ignorar */ }
        closeModal(); render();
      } else { pin = ''; draw(); toast(t('pin.wrong')); }
    }
    openModal('pin', draw, function (k) {
      if (k === 'X') return closeModal();
      if (k === '⌫') pin = pin.slice(0, -1);
      else if (k === 'OK') return tryLogin();
      else if (pin.length < 6) pin += k;
      draw();
      if (pin.length === String(user.pin).length && pin.length >= 4) tryLogin();
    });
  }

  var modalHandler = null;
  function openModal(kind, draw, handler) {
    modal.dataset.kind = kind;
    modalHandler = handler;
    draw();
    modal.classList.remove('hidden');
  }
  function closeModal() { modal.classList.add('hidden'); modal.dataset.kind = ''; modalHandler = null; }
  modalBox.addEventListener('click', function (e) {
    var b = e.target.closest('[data-k]');
    if (b && modalHandler) modalHandler(b.dataset.k);
  });
  document.addEventListener('keydown', function (e) {
    if (modal.dataset.kind === 'pin' && /^[0-9]$/.test(e.key)) modalHandler(e.key);
    else if (modal.dataset.kind === 'pin' && e.key === 'Backspace') modalHandler('⌫');
    else if (e.key === 'Escape' && modalHandler) closeModal();
  });

  var toastTimer;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add('hidden'); }, 2600);
  }

  // Suscripciones al final: en modo local responden al instante y repintan, así
  // que todo lo anterior (secciones, acciones…) tiene que estar ya definido.
  function subscribe() {
    Store.on('menu', function (v) { A.menu = v || P.DEFAULT_MENU; render(); });
    Store.on('mods', function (v) { A.mods = v || P.DEFAULT_MODS; render(); });
    Store.on('settings', function (v) { A.settings = Object.assign({}, P.DEFAULT_SETTINGS, v || {}); render(); });
    Store.on('public/qr', function (v) { A.qr = Object.assign({}, P.DEFAULT_QR, v || {}); render(); });
    Store.on('layout', function (v) { A.layout = (v && v.length) ? v : P.LAYOUT; render(); });
    Store.on('temp', function (v) { A.temp = v || {}; render(); });
    Store.on('sales', function (v) { A.sales = v || {}; render(); });
    Store.on('audit', function (v) { A.audit = v || {}; render(); });
    Store.on('closures', function (v) { A.closures = v || {}; render(); });
    Store.on('cash', function (v) { A.cash = v || {}; render(); });
    Store.on('customers', function (v) { A.customers = v || {}; render(); });
    Store.on('buffet/public/config', function (v) { A.buffet = v; if (A.sec === 'buffet') render(); });
    Store.on('walkouts', function (v) { A.walkouts = v || {}; if (A.sec === 'panel') render(); });
    Store.on('promos', function (v) { A.promos = P.promoList(v); render(); });
    Store.on('giftcards', function (v) { A.giftcards = v || {}; if (A.sec === 'loyalty') render(); });
    Store.on('public/tarifas', function (v) { A.tarifas = v || []; render(); });
    Store.on('users', function (v) {
      A.users = v || P.DEFAULT_USERS;
      if (!A.user) {
        // sesión abierta en el TPV (misma pestaña)
        var name = null;
        try { name = sessionStorage.getItem('platet-session'); } catch (e) { /* ignorar */ }
        var u = name && A.users.filter(function (x) { return x.name === name && x.admin; })[0];
        if (u) A.user = u;
      } else {
        A.user = A.users.filter(function (x) { return x.name === A.user.name && x.admin; })[0] || null;
      }
      render();
    });
  }

  subscribe();
  render();
})();
