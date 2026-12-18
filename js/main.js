(function () {
  'use strict';

  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  /* ------------------------------ Header ------------------------------ */

  function initHeaderScroll() {
    var header = document.querySelector('[data-site-header]');
    if (!header) return;
    var update = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 10);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
  }

  function initNav() {
    var toggle = document.querySelector('[data-nav-toggle]');
    var nav = document.querySelector('[data-nav]');
    if (!toggle || !nav) return;
    var label = toggle.querySelector('[data-nav-toggle-label]');

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      nav.classList.toggle('is-open', open);
      toggle.classList.toggle('is-active', open);
      if (label) label.textContent = open ? 'Cerrar menú' : 'Abrir menú';
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (event) {
      if (event.target && event.target.closest && event.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900 && toggle.getAttribute('aria-expanded') === 'true') setOpen(false);
    });
  }

  function initHeroParallax() {
    var media = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    if (media && media.matches) return;
    var figure = document.querySelector('[data-hero-parallax]');
    var img = figure ? figure.querySelector('img') : null;
    if (!img) return;
    var ticking = false;
    var update = function () {
      ticking = false;
      var rect = figure.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      var offset = Math.max(-1600, Math.min(1600, window.scrollY)) * 0.045;
      img.style.transform = 'translate3d(0,' + offset.toFixed(1) + 'px,0)';
    };
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });
  }

  /* ----------------------------- Gallery ------------------------------ */

  function initGallery() {
    qsa('[data-gallery]').forEach(function (gallery) {
      var main = gallery.querySelector('[data-gallery-main]');
      var thumbs = qsa('[data-gallery-thumb]', gallery);
      if (!main || thumbs.length === 0) return;
      thumbs.forEach(function (thumb) {
        thumb.addEventListener('click', function () {
          var full = thumb.getAttribute('data-full');
          if (full) main.src = full;
          var alt = thumb.getAttribute('data-alt');
          if (alt) main.alt = alt;
          thumbs.forEach(function (other) {
            var active = other === thumb;
            other.classList.toggle('is-active', active);
            other.setAttribute('aria-current', active ? 'true' : 'false');
          });
        });
      });
    });
  }

  function initQtyControls() {
    qsa('[data-qty-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var wrap = btn.closest('.qty-control');
        if (!wrap) return;
        var input = wrap.querySelector('input[type="number"]');
        if (!input) return;
        var step = parseInt(btn.getAttribute('data-qty-step'), 10) || 1;
        var min = parseInt(input.getAttribute('min'), 10) || 1;
        var max = parseInt(input.getAttribute('max'), 10) || 99;
        var value = parseInt(input.value, 10);
        if (!isFinite(value)) value = min;
        value = Math.min(max, Math.max(min, value + step));
        input.value = String(value);
      });
    });
  }

  /* --------------------------- Add to cart ---------------------------- */

  function initAddToCart() {
    document.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || typeof target.closest !== 'function') return;
      var btn = target.closest('[data-add-to-cart]');
      if (!btn) return;
      if (!window.SACart) return;
      event.preventDefault();

      var qty = 1;
      var qtyInputId = btn.getAttribute('data-qty-input');
      if (qtyInputId) {
        var input = document.getElementById(qtyInputId);
        if (input) {
          qty = parseInt(input.value, 10);
          if (!isFinite(qty) || qty < 1) qty = 1;
          if (qty > 99) qty = 99;
          input.value = String(qty);
        }
      }

      var added = window.SACart.add(
        {
          slug: btn.getAttribute('data-slug') || '',
          name: btn.getAttribute('data-name') || '',
          price: parseFloat(btn.getAttribute('data-price') || '0'),
          image: btn.getAttribute('data-image') || '',
          url: btn.getAttribute('data-url') || '',
        },
        qty
      );

      if (added) {
        btn.classList.add('is-added');
        window.setTimeout(function () { btn.classList.remove('is-added'); }, 900);
      }
    });
  }

  /* --------------------------- Store filters -------------------------- */

  function normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function initCatalogFilters() {
    var form = document.querySelector('[data-catalog-filters]');
    var grid = document.querySelector('[data-catalog-grid]');
    if (!form || !grid) return;

    var search = form.querySelector('[data-filter-search]');
    var category = form.querySelector('[data-filter-category]');
    var wood = form.querySelector('[data-filter-wood]');
    var countEl = document.querySelector('[data-results-count]');
    var empty = document.querySelector('[data-catalog-empty]');
    var cards = qsa('[data-product-card]', grid);
    var total = cards.length;

    form.addEventListener('submit', function (event) { event.preventDefault(); });

    function apply(pushUrl) {
      var q = normalizeText(search ? search.value : '');
      var c = category ? category.value : '';
      var w = wood ? wood.value : '';
      var visible = 0;

      cards.forEach(function (card) {
        var haystack = normalizeText(card.getAttribute('data-search') || '');
        var matches = (!q || haystack.indexOf(q) !== -1)
          && (!c || card.getAttribute('data-category') === c)
          && (!w || card.getAttribute('data-wood') === w);
        card.hidden = !matches;
        if (matches) visible += 1;
      });

      if (countEl) countEl.textContent = 'Mostrando ' + visible + ' de ' + total + ' productos';
      if (empty) empty.hidden = visible > 0;

      if (pushUrl && window.history && typeof window.history.replaceState === 'function') {
        try {
          var params = new URLSearchParams();
          if (search && search.value.trim()) params.set('q', search.value.trim());
          if (c) params.set('categoria', c);
          if (w) params.set('madera', w);
          var qs = params.toString();
          window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : ''));
        } catch (error) {
          // History API not available: filters still work.
        }
      }
    }

    try {
      var params = new URLSearchParams(window.location.search);
      var initialQ = params.get('q');
      var initialCategory = params.get('categoria');
      var initialWood = params.get('madera');
      if (search && initialQ) search.value = initialQ;
      if (category && initialCategory) {
        category.value = initialCategory;
        if (category.value !== initialCategory) category.value = '';
      }
      if (wood && initialWood) {
        wood.value = initialWood;
        if (wood.value !== initialWood) wood.value = '';
      }
    } catch (error) {
      // Ignore malformed query strings.
    }

    var timer = null;
    if (search) {
      search.addEventListener('input', function () {
        window.clearTimeout(timer);
        timer = window.setTimeout(function () { apply(true); }, 120);
      });
    }
    if (category) category.addEventListener('change', function () { apply(true); });
    if (wood) wood.addEventListener('change', function () { apply(true); });

    qsa('[data-filter-reset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (search) search.value = '';
        if (category) category.value = '';
        if (wood) wood.value = '';
        apply(true);
        if (search) search.focus();
      });
    });

    apply(false);
  }

  /* -------------------------- Encargos form --------------------------- */

  function digitsOf(value) {
    return String(value || '').replace(/\D/g, '');
  }

  function normalizeWhatsappDigits(value) {
    var digits = digitsOf(value);
    if (!digits) return '';
    if (digits.indexOf('00') === 0) digits = digits.slice(2);
    if (digits.length <= 8) digits = '502' + digits;
    return digits;
  }

  function initWaForm(form) {
    var fields = {
      nombre: form.elements.nombre,
      telefono: form.elements.telefono,
      tipo: form.elements.tipo,
      medidas: form.elements.medidas,
      madera: form.elements.madera,
      plazo: form.elements.plazo,
      descripcion: form.elements.descripcion,
    };
    var honeypot = form.elements.website;
    var status = form.querySelector('[data-form-status]');
    var digits = normalizeWhatsappDigits(document.body.getAttribute('data-whatsapp') || '');
    var order = ['nombre', 'telefono', 'tipo', 'descripcion'];

    function errorEl(name) {
      return form.querySelector('[data-error-for="' + name + '"]');
    }

    function setError(name, message) {
      var el = errorEl(name);
      var input = fields[name];
      if (el) {
        el.textContent = message;
        el.hidden = false;
      }
      if (input) {
        input.setAttribute('aria-invalid', 'true');
        var wrapper = input.closest('.field');
        if (wrapper) wrapper.classList.add('field-invalid');
      }
    }

    function clearError(name) {
      var el = errorEl(name);
      var input = fields[name];
      if (el) {
        el.hidden = true;
        el.textContent = '';
      }
      if (input) {
        input.removeAttribute('aria-invalid');
        var wrapper = input.closest('.field');
        if (wrapper) wrapper.classList.remove('field-invalid');
      }
    }

    order.forEach(function (name) {
      var input = fields[name];
      if (!input) return;
      var handler = function () { clearError(name); };
      input.addEventListener('input', handler);
      input.addEventListener('change', handler);
    });

    function showStatus(url) {
      if (!status) return;
      status.hidden = false;
      status.className = 'form-status is-success';
      status.textContent = '';

      var text = document.createElement('p');
      text.textContent = '¡Listo! Abrimos WhatsApp en una pestaña nueva con tu solicitud lista para enviar. Si no se abrió, usa este botón:';
      status.appendChild(text);

      var link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.className = 'btn btn-whatsapp btn-sm';
      link.textContent = 'Abrir WhatsApp con mi solicitud';
      status.appendChild(link);
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      // Honeypot: a real visitor never fills this hidden field.
      if (honeypot && String(honeypot.value || '').trim() !== '') return;

      var nombre = fields.nombre ? fields.nombre.value.trim() : '';
      var telefono = fields.telefono ? fields.telefono.value.trim() : '';
      var tipo = fields.tipo ? fields.tipo.value : '';
      var medidas = fields.medidas ? fields.medidas.value.trim() : '';
      var madera = fields.madera ? fields.madera.value : '';
      var plazo = fields.plazo ? fields.plazo.value : '';
      var descripcion = fields.descripcion ? fields.descripcion.value.trim() : '';

      var errors = {};
      if (nombre.length < 2) errors.nombre = 'Escribe tu nombre (mínimo 2 caracteres).';
      if (digitsOf(telefono).length < 8) errors.telefono = 'Escribe un teléfono válido (al menos 8 dígitos).';
      if (!tipo) errors.tipo = 'Selecciona el tipo de encargo.';
      if (descripcion.length < 10) errors.descripcion = 'Cuéntanos un poco más sobre tu proyecto (mínimo 10 caracteres).';

      order.forEach(function (name) {
        if (errors[name]) setError(name, errors[name]);
        else clearError(name);
      });

      var firstInvalid = order.find(function (name) { return Boolean(errors[name]); });
      if (firstInvalid) {
        var field = fields[firstInvalid];
        if (field) field.focus();
        return;
      }

      if (!digits) {
        if (status) {
          status.hidden = false;
          status.className = 'form-status is-error';
          status.textContent = 'El número de WhatsApp del negocio aún no está configurado. Escríbenos desde la página de contacto.';
        }
        return;
      }

      var lines = [];
      lines.push('Hola, quiero solicitar un encargo a medida.');
      lines.push('');
      lines.push('*Nombre:* ' + nombre);
      lines.push('*Teléfono:* ' + telefono);
      lines.push('*Tipo de encargo:* ' + tipo);
      if (medidas) lines.push('*Medidas aproximadas:* ' + medidas);
      if (madera) lines.push('*Madera preferida:* ' + madera);
      if (plazo) lines.push('*Plazo deseado:* ' + plazo);
      lines.push('');
      lines.push('*Descripción del proyecto:*');
      lines.push(descripcion);

      var url = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(lines.join('\n'));
      showStatus(url);

      try {
        window.open(url, '_blank', 'noopener');
      } catch (error) {
        // Popup blocked: the status panel already offers the direct link.
      }
    });
  }

  /* --------------------------- Generic UI ----------------------------- */

  function initConfirmForms() {
    qsa('form[data-confirm]').forEach(function (form) {
      form.addEventListener('submit', function (event) {
        var message = form.getAttribute('data-confirm') || '¿Continuar?';
        if (!window.confirm(message)) event.preventDefault();
      });
    });
  }

  function initFlashClose() {
    document.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || typeof target.closest !== 'function') return;
      var btn = target.closest('[data-flash-close]');
      if (!btn) return;
      var flash = btn.closest('[data-flash]');
      if (flash && flash.parentNode) flash.parentNode.removeChild(flash);
    });
  }

  /* --------------------------- Admin uploads -------------------------- */

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function initDropzones() {
    qsa('[data-dropzone]').forEach(function (zone) {
      var input = zone.querySelector('[data-file-input]');
      var list = zone.querySelector('[data-file-list]');
      if (!input) return;
      var allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      var maxSize = 8 * 1024 * 1024;
      var maxFiles = 10;

      function renderList() {
        if (!list) return;
        list.textContent = '';
        var files = Array.prototype.slice.call(input.files || []);
        files.forEach(function (file) {
          var okType = allowedTypes.indexOf(file.type) !== -1 || /\.(jpe?g|png|webp)$/i.test(file.name);
          var okSize = file.size <= maxSize;
          var li = document.createElement('li');
          li.className = 'file-item' + (okType && okSize ? '' : ' is-invalid');

          var name = document.createElement('span');
          name.className = 'file-name';
          name.textContent = file.name;
          li.appendChild(name);

          var meta = document.createElement('span');
          meta.className = 'file-meta';
          meta.textContent = formatBytes(file.size) + (!okType ? ' · Formato no permitido' : !okSize ? ' · Supera los 8 MB' : '');
          li.appendChild(meta);
          list.appendChild(li);
        });
        if (files.length > maxFiles) {
          var warning = document.createElement('li');
          warning.className = 'file-item is-invalid';
          warning.textContent = 'Seleccionaste ' + files.length + ' fotos; el máximo es ' + maxFiles + ' por producto.';
          list.appendChild(warning);
        }
        zone.classList.toggle('has-files', files.length > 0);
      }

      input.addEventListener('change', renderList);

      ['dragenter', 'dragover'].forEach(function (evt) {
        zone.addEventListener(evt, function (event) {
          event.preventDefault();
          event.stopPropagation();
          zone.classList.add('is-dragover');
        });
      });
      ['dragleave', 'dragend'].forEach(function (evt) {
        zone.addEventListener(evt, function (event) {
          event.preventDefault();
          zone.classList.remove('is-dragover');
        });
      });
      zone.addEventListener('drop', function (event) {
        event.preventDefault();
        event.stopPropagation();
        zone.classList.remove('is-dragover');
        var dropped = event.dataTransfer && event.dataTransfer.files;
        if (dropped && dropped.length) {
          try {
            input.files = dropped;
            renderList();
          } catch (error) {
            // Browsers that do not allow assigning files programmatically.
          }
        }
      });
      zone.addEventListener('click', function (event) {
        if (event.target === zone) input.click();
      });
    });
  }

  function initUploadProgress() {
    qsa('form[data-upload-form]').forEach(function (form) {
      form.addEventListener('submit', function () {
        if (form.getAttribute('data-submitting') === '1') return;
        form.setAttribute('data-submitting', '1');
        var progress = form.querySelector('[data-upload-progress]');
        if (progress) progress.hidden = false;
        var btn = form.querySelector('button[type="submit"]');
        if (btn) {
          btn.classList.add('is-loading');
          btn.setAttribute('aria-busy', 'true');
        }
      });
    });
    window.addEventListener('pageshow', function () {
      qsa('form[data-upload-form]').forEach(function (form) {
        form.removeAttribute('data-submitting');
        var progress = form.querySelector('[data-upload-progress]');
        if (progress) progress.hidden = true;
        var btn = form.querySelector('button[type="submit"]');
        if (btn) {
          btn.classList.remove('is-loading');
          btn.removeAttribute('aria-busy');
        }
      });
    });
  }

  function initSlugAuto() {
    var name = document.getElementById('product-name');
    var slug = document.getElementById('product-slug');
    if (!name || !slug) return;
    var manual = slug.value.trim() !== '';
    slug.addEventListener('input', function () {
      manual = slug.value.trim() !== '';
    });
    name.addEventListener('input', function () {
      if (manual) return;
      slug.value = name.value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80);
    });
  }

  function initHeroFileLabel() {
    var input = document.getElementById('hero-image-input');
    if (!input) return;
    var label = document.querySelector('.file-button');
    if (!label) return;
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      label.textContent = file ? 'Imagen: ' + file.name : 'Elegir nueva imagen';
    });
  }

  /* --------------------------- Publish button -------------------------- */

  function initPublishForm() {
    qsa('form[data-publish-form]').forEach(function (form) {
      form.addEventListener('submit', function () {
        var btn = form.querySelector('[data-publish-button]');
        if (!btn || btn.disabled) return;
        btn.disabled = true;
        btn.classList.add('is-loading');
        btn.setAttribute('aria-busy', 'true');
        btn.textContent = 'Publicando…';
      });
    });
    window.addEventListener('pageshow', function () {
      qsa('form[data-publish-form] [data-publish-button]').forEach(function (btn) {
        btn.disabled = false;
        btn.classList.remove('is-loading');
        btn.removeAttribute('aria-busy');
        btn.textContent = '🌐 Publicar en la web';
      });
    });
  }

  /* ------------------------------- Boot ------------------------------- */

  initHeaderScroll();
  initNav();
  initHeroParallax();
  initGallery();
  initQtyControls();
  initAddToCart();
  initCatalogFilters();
  qsa('[data-wa-form]').forEach(initWaForm);
  initConfirmForms();
  initFlashClose();
  initDropzones();
  initUploadProgress();
  initSlugAuto();
  initHeroFileLabel();
  initPublishForm();
})();
