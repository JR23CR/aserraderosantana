(function () {
  'use strict';

  var STORAGE_KEY = 'sa_cart_v1';
  var MAX_QTY = 99;
  var MAX_NOTE = 300;

  var body = document.body;
  if (!body) return;

  function normalizeWhatsappDigits(value) {
    var digits = String(value || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.indexOf('00') === 0) digits = digits.slice(2);
    if (digits.length <= 8) digits = '502' + digits;
    return digits;
  }

  var whatsappDigits = normalizeWhatsappDigits(body.getAttribute('data-whatsapp') || '');
  var shopName = body.getAttribute('data-shop') || 'Aserradero y Carpintería Santana';
  var currencySymbol = String(body.getAttribute('data-currency-symbol') || 'Q').trim() || 'Q';

  function money(value) {
    var numeric = Number(value);
    if (!isFinite(numeric)) numeric = 0;
    var sections = Math.abs(numeric).toFixed(2).split('.');
    sections[0] = sections[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (numeric < 0 ? '-' : '') + currencySymbol + ' ' + sections.join('.');
  }

  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function sanitizeItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var slug = typeof raw.slug === 'string' ? raw.slug.slice(0, 140) : '';
    var name = typeof raw.name === 'string' ? raw.name.slice(0, 200) : '';
    var price = Number(raw.price);
    var qty = Math.floor(Number(raw.qty));
    if (!slug || !name || !isFinite(price) || price < 0) return null;
    if (!isFinite(qty) || qty < 1) qty = 1;
    if (qty > MAX_QTY) qty = MAX_QTY;
    var url = typeof raw.url === 'string' && raw.url.charAt(0) === '/' ? raw.url.slice(0, 300) : '';
    return {
      slug: slug,
      name: name,
      price: Math.round(price * 100) / 100,
      qty: qty,
      image: typeof raw.image === 'string' ? raw.image.slice(0, 300) : '',
      url: url,
    };
  }

  function loadState() {
    var fallback = { items: [], note: '' };
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      var items = [];
      if (Array.isArray(parsed.items)) {
        parsed.items.forEach(function (rawItem) {
          var clean = sanitizeItem(rawItem);
          if (!clean) return;
          var existing = items.find(function (item) { return item.slug === clean.slug; });
          if (existing) existing.qty = Math.min(MAX_QTY, existing.qty + clean.qty);
          else items.push(clean);
        });
      }
      var note = typeof parsed.note === 'string' ? parsed.note.slice(0, MAX_NOTE) : '';
      return { items: items, note: note };
    } catch (error) {
      return fallback;
    }
  }

  var state = loadState();

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      // Storage unavailable or full: the cart still works for this page view.
    }
  }

  function totalCount() {
    return state.items.reduce(function (sum, item) { return sum + item.qty; }, 0);
  }

  function totalPrice() {
    return state.items.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
  }

  function absoluteUrl(path) {
    try {
      return new URL(path, window.location.origin).href;
    } catch (error) {
      return path;
    }
  }

  function buildMessage() {
    var lines = [];
    lines.push('Hola ' + shopName + ', quiero hacer este pedido:');
    lines.push('');
    state.items.forEach(function (item) {
      var line = '• ' + item.name + ' × ' + item.qty + ' — ' + money(item.price * item.qty);
      if (item.url) line += ' (' + absoluteUrl(item.url) + ')';
      lines.push(line);
    });
    lines.push('');
    lines.push('Total estimado: ' + money(totalPrice()));
    var note = String(state.note || '').trim();
    if (note) {
      lines.push('');
      lines.push('Nota: ' + note);
    }
    return lines.join('\n');
  }

  function buildWhatsAppUrl() {
    if (!whatsappDigits) return '';
    return 'https://wa.me/' + whatsappDigits + '?text=' + encodeURIComponent(buildMessage());
  }

  function updateWhatsAppLinks() {
    var hasItems = state.items.length > 0 && whatsappDigits.length > 0;
    qsa('[data-cart-whatsapp]').forEach(function (link) {
      if (hasItems) {
        link.setAttribute('href', buildWhatsAppUrl());
        link.removeAttribute('aria-disabled');
        link.classList.remove('is-disabled');
      } else {
        link.setAttribute('href', '#');
        link.setAttribute('aria-disabled', 'true');
        link.classList.add('is-disabled');
      }
    });
  }

  function buildItemElement(item) {
    var li = document.createElement('li');
    li.className = 'cart-item';
    li.setAttribute('data-cart-item', item.slug);

    if (item.image) {
      var img = document.createElement('img');
      img.className = 'cart-item-img';
      img.src = item.image;
      img.alt = '';
      img.width = 72;
      img.height = 72;
      img.loading = 'lazy';
      li.appendChild(img);
    }

    var info = document.createElement('div');
    info.className = 'cart-item-info';

    var nameEl;
    if (item.url) {
      nameEl = document.createElement('a');
      nameEl.href = item.url;
      nameEl.className = 'cart-item-name';
    } else {
      nameEl = document.createElement('span');
      nameEl.className = 'cart-item-name';
    }
    nameEl.textContent = item.name;
    info.appendChild(nameEl);

    var unit = document.createElement('p');
    unit.className = 'cart-item-unit';
    unit.textContent = money(item.price) + ' c/u';
    info.appendChild(unit);

    var controls = document.createElement('div');
    controls.className = 'cart-item-controls';

    var dec = document.createElement('button');
    dec.type = 'button';
    dec.className = 'qty-btn qty-btn-sm';
    dec.setAttribute('data-cart-dec', '');
    dec.setAttribute('data-slug', item.slug);
    dec.setAttribute('aria-label', 'Disminuir cantidad de ' + item.name);
    dec.textContent = '−';
    controls.appendChild(dec);

    var qty = document.createElement('span');
    qty.className = 'cart-item-qty';
    qty.textContent = String(item.qty);
    qty.setAttribute('aria-label', 'Cantidad: ' + item.qty);
    controls.appendChild(qty);

    var inc = document.createElement('button');
    inc.type = 'button';
    inc.className = 'qty-btn qty-btn-sm';
    inc.setAttribute('data-cart-inc', '');
    inc.setAttribute('data-slug', item.slug);
    inc.setAttribute('aria-label', 'Aumentar cantidad de ' + item.name);
    inc.textContent = '+';
    controls.appendChild(inc);

    info.appendChild(controls);
    li.appendChild(info);

    var side = document.createElement('div');
    side.className = 'cart-item-side';
    var lineTotal = document.createElement('span');
    lineTotal.className = 'cart-item-total';
    lineTotal.textContent = money(item.price * item.qty);
    side.appendChild(lineTotal);

    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'link-quiet cart-item-remove';
    remove.setAttribute('data-cart-remove', '');
    remove.setAttribute('data-slug', item.slug);
    remove.setAttribute('aria-label', 'Quitar ' + item.name + ' del carrito');
    remove.textContent = 'Quitar';
    side.appendChild(remove);
    li.appendChild(side);

    return li;
  }

  function syncNoteFields() {
    qsa('[data-cart-note]').forEach(function (field) {
      if (field !== document.activeElement && field.value !== state.note) {
        field.value = state.note;
      }
    });
  }

  function render() {
    var count = totalCount();
    var hasItems = state.items.length > 0;

    qsa('[data-cart-count]').forEach(function (badge) {
      badge.textContent = String(count);
      badge.classList.toggle('is-empty', count === 0);
    });

    qsa('[data-cart-items]').forEach(function (list) {
      while (list.firstChild) list.removeChild(list.firstChild);
      state.items.forEach(function (item) {
        list.appendChild(buildItemElement(item));
      });
      list.hidden = !hasItems;
    });

    qsa('[data-cart-empty]').forEach(function (el) { el.hidden = hasItems; });
    qsa('[data-cart-extra]').forEach(function (el) { el.hidden = !hasItems; });
    qsa('[data-cart-total]').forEach(function (el) { el.textContent = money(totalPrice()); });

    syncNoteFields();
    updateWhatsAppLinks();
  }

  function bumpBadge() {
    qsa('[data-cart-count]').forEach(function (badge) {
      badge.classList.remove('is-bump');
      // Force a reflow so the animation can restart.
      void badge.offsetWidth;
      badge.classList.add('is-bump');
    });
  }

  function add(rawItem, qty) {
    var clean = sanitizeItem(Object.assign({}, rawItem, { qty: 1 }));
    if (!clean) return false;
    var amount = Math.floor(Number(qty));
    if (!isFinite(amount) || amount < 1) amount = 1;
    if (amount > MAX_QTY) amount = MAX_QTY;
    var existing = state.items.find(function (item) { return item.slug === clean.slug; });
    if (existing) {
      existing.qty = Math.min(MAX_QTY, existing.qty + amount);
      if (clean.image) existing.image = clean.image;
    } else {
      clean.qty = amount;
      state.items.push(clean);
    }
    saveState();
    render();
    bumpBadge();
    openDrawer();
    return true;
  }

  function setQty(slug, qty) {
    var item = state.items.find(function (entry) { return entry.slug === slug; });
    if (!item) return;
    var next = Math.floor(Number(qty));
    if (!isFinite(next) || next <= 0) {
      state.items = state.items.filter(function (entry) { return entry.slug !== slug; });
    } else {
      item.qty = Math.min(MAX_QTY, next);
    }
    saveState();
    render();
    bumpBadge();
  }

  function remove(slug) {
    setQty(slug, 0);
  }

  function clear() {
    state.items = [];
    saveState();
    render();
  }

  /* ------------------------- Drawer behaviour ------------------------- */

  var layer = document.querySelector('[data-cart-layer]');
  var drawer = document.getElementById('cart-drawer');
  var lastFocused = null;

  function focusableInDrawer() {
    if (!drawer) return [];
    return qsa('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])', drawer).filter(function (el) {
      return !el.hidden && el.offsetParent !== null;
    });
  }

  function openDrawer(opener) {
    if (!layer) return;
    lastFocused = opener || document.activeElement;
    layer.hidden = false;
    window.requestAnimationFrame(function () {
      layer.classList.add('is-open');
    });
    body.classList.add('cart-open');
    qsa('[data-cart-open]').forEach(function (btn) { btn.setAttribute('aria-expanded', 'true'); });
    if (drawer) {
      window.setTimeout(function () { drawer.focus(); }, 30);
    }
  }

  function closeDrawer() {
    if (!layer || layer.hidden) return;
    layer.classList.remove('is-open');
    layer.hidden = true;
    body.classList.remove('cart-open');
    qsa('[data-cart-open]').forEach(function (btn) { btn.setAttribute('aria-expanded', 'false'); });
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
    lastFocused = null;
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== 'function') return;

    var openBtn = target.closest('[data-cart-open]');
    if (openBtn) {
      event.preventDefault();
      openDrawer(openBtn);
      return;
    }

    var closeEl = target.closest('[data-cart-close]');
    if (closeEl) {
      closeDrawer();
      return;
    }

    var action = target.closest('[data-cart-remove], [data-cart-dec], [data-cart-inc], [data-cart-clear]');
    if (!action) return;

    if (action.hasAttribute('data-cart-clear')) {
      if (state.items.length > 0 && window.confirm('¿Vaciar el carrito?')) clear();
      return;
    }

    var slug = action.getAttribute('data-slug');
    if (!slug) return;
    var item = state.items.find(function (entry) { return entry.slug === slug; });
    if (!item) return;

    if (action.hasAttribute('data-cart-remove')) remove(slug);
    else if (action.hasAttribute('data-cart-dec')) setQty(slug, item.qty - 1);
    else if (action.hasAttribute('data-cart-inc')) setQty(slug, item.qty + 1);
  });

  document.addEventListener('input', function (event) {
    var target = event.target;
    if (!target || !target.hasAttribute || !target.hasAttribute('data-cart-note')) return;
    state.note = String(target.value || '').slice(0, MAX_NOTE);
    saveState();
    syncNoteFields();
    updateWhatsAppLinks();
  });

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    var link = target.closest('[data-cart-whatsapp]');
    if (!link) return;
    if (state.items.length === 0) {
      event.preventDefault();
      return;
    }
    if (!whatsappDigits) {
      event.preventDefault();
      window.alert('El número de WhatsApp del negocio aún no está configurado. Escríbenos desde la página de contacto.');
      return;
    }
    // Keep the href fresh (including the note) at click time.
    link.setAttribute('href', buildWhatsAppUrl());
  });

  document.addEventListener('keydown', function (event) {
    if (!layer || layer.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDrawer();
      return;
    }
    if (event.key === 'Tab' && drawer) {
      var focusable = focusableInDrawer();
      if (focusable.length === 0) {
        event.preventDefault();
        drawer.focus();
        return;
      }
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      var active = document.activeElement;
      if (event.shiftKey && (active === first || active === drawer)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  window.addEventListener('storage', function (event) {
    if (event.key !== STORAGE_KEY) return;
    state = loadState();
    render();
  });

  qsa('[data-cart-open]').forEach(function (btn) { btn.setAttribute('aria-expanded', 'false'); });

  window.SACart = {
    add: add,
    remove: remove,
    setQty: setQty,
    clear: clear,
    count: totalCount,
    total: totalPrice,
    open: openDrawer,
    close: closeDrawer,
  };

  render();
})();
