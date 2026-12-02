(() => {
  window.dataLayer = window.dataLayer || [];
  const ATTRIBUTION_WEBHOOK = 'https://primeros-pasos-notifier.primeros-pasos-notifier.workers.dev/landing-click';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Los parámetros del clic actual prevalecen sobre cualquier visita previa.
  // Si el almacenamiento está bloqueado, sólo usamos los datos de la URL:
  // no inventamos ni intentamos recuperar cookies o valores inaccesibles.
  const ATTRIBUTION_PARAMS = {
    gclid: 'gclid',
    fbclid: 'fbclid',
    utm_source: 'utm_source',
    utm_medium: 'utm_medium',
    utm_campaign: 'utm_campaign',
    utm_term: 'utm_term',
    utm_content: 'utm_content',
    ad_placement: 'placement'
  };

  function safeLocalGet(key) {
    try { return window.localStorage.getItem(key); }
    catch { return null; }
  }

  function readAttribution(params) {
    const incoming = Object.fromEntries(
      Object.entries(ATTRIBUTION_PARAMS).map(([key, param]) => [key, params.get(param) || null])
    );
    const hasIncoming = Object.values(incoming).some(Boolean);
    const values = hasIncoming ? incoming : Object.fromEntries(
      Object.keys(ATTRIBUTION_PARAMS).map(key => [key, safeLocalGet(key)])
    );
    return { hasIncoming, values };
  }

  function attributionTimestamp(attribution) {
    // Ante un clic nuevo no reutilizar un timestamp de una campaña vieja
    // si no se pudo escribir el nuevo conjunto de parámetros.
    const persisted = !attribution.hasIncoming ||
      Object.entries(attribution.values).every(([key, value]) => safeLocalGet(key) === value);
    return (persisted ? Number(safeLocalGet('attribution_timestamp_ms')) : 0) || Date.now();
  }

  // ── Genera ID corto de atribución con prefijo de canal (ej. "M-A7K3") ─
  function generateRefId(
    params = new URLSearchParams(window.location.search),
    attribution = readAttribution(params)
  ) {
    const currentSource = (params.get('utm_source') || '').toLowerCase();
    const storedSource = (attribution.values.utm_source || '').toLowerCase();
    const metaSources = new Set(['meta', 'fb', 'ig', 'an', 'th', 'facebook', 'instagram', 'threads', 'messenger']);
    const sourcePrefix = (source) => metaSources.has(source) ? 'M-' : source === 'google' ? 'G-' : 'D-';
    let prefix;
    // Los datos del clic actual tienen prioridad sobre una visita anterior.
    if (currentSource === 'google' || metaSources.has(currentSource)) {
      prefix = sourcePrefix(currentSource);
    } else if (params.has('gclid')) {
      prefix = 'G-';
    } else if (params.has('fbclid')) {
      prefix = 'M-';
    } else if (currentSource || attribution.hasIncoming) {
      prefix = 'D-';
    } else if (storedSource) {
      prefix = sourcePrefix(storedSource);
    } else if (attribution.values.gclid) {
      prefix = 'G-';
    } else if (attribution.values.fbclid) {
      prefix = 'M-';
    } else {
      prefix = 'D-';
    }
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin O,0,1,I
    let id = '';
    for (let i = 0; i < 4; i++) {
      id += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return prefix + id;
  }

  // ── Añade "| Ref: XXXX" al final del parámetro `text` de una URL wa.me ─
  function buildWaUrlWithRef(href, refId) {
    try {
      const url = new URL(href);
      const originalText = url.searchParams.get('text') || '';
      url.searchParams.set('text', originalText + ' | Ref: ' + refId);
      return url.toString();
    } catch {
      return href; // fallback sin modificar si la URL fuera inválida
    }
  }

  function getCookie(name) {
    try {
      const prefix = `${name}=`;
      return String(document.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix))?.slice(prefix.length) || null;
    } catch { return null; }
  }

  // ── Indicador de progreso de lectura y header sticky ────────────────
  const progress = document.querySelector('.progress span');
  const header = document.querySelector('.header');
  const onScroll = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    const ratio = max > 0 ? doc.scrollTop / max : 0;
    if (progress) progress.style.width = `${Math.min(1, Math.max(0, ratio)) * 100}%`;
    header?.classList.toggle('is-scrolled', window.scrollY > 10);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ── Reveal al hacer scroll ────────────────────────────────────────
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-visible'));
  }

  // ── Tracking de CTAs WhatsApp (clic + atribución first-party + GTM + Ref ID) ─
  document.querySelectorAll('[data-track]').forEach((element) => {
    element.addEventListener('click', (e) => {
      const placement = element.dataset.track;
      let refId, waUrlWithRef, attribution;
      try {
        const params = new URLSearchParams(window.location.search);
        attribution = readAttribution(params);
        refId = generateRefId(params, attribution);
        waUrlWithRef = buildWaUrlWithRef(element.href, refId);
      } catch {
        // Si falla la preparación, conservar el enlace nativo de WhatsApp.
        return;
      }

      e.preventDefault();
      try { window.sessionStorage.setItem('pp_nov_dic_whatsapp_clicked', '1'); }
      catch { /* almacenamiento bloqueado: no impedir el contacto */ }

      // 1. Abrir WhatsApp de inmediato, antes de cualquier llamada asíncrona.
      try { window.open(waUrlWithRef, '_blank', 'noopener,noreferrer'); }
      catch { window.location.assign(waUrlWithRef); }

      // 2. GTM dataLayer — se conserva el contrato y el placement.
      try {
        window.dataLayer.push({
          event: 'whatsapp_interview_request',
          signal_type: 'click',
          page_variant: 'v12-visita',
          placement,
          ref_id: refId
        });
        if (['promo_empezar_ahora', 'oferta_empezar_ahora', 'cierre', 'footer_cierre_oferta'].includes(placement)) {
          window.dataLayer.push({ event: 'landing_offer_click', offer: 'visita_2027', placement, ref_id: refId });
        }
      } catch { /* no impedir otros destinos de medición */ }

      // 3. Meta Pixel — señal intermedia. Lead sigue reservado al mensaje real
      // confirmado server-side por Tita/Sniper/CAPI.
      try {
        if (typeof window.fbq === 'function') {
          window.fbq('trackCustom', 'WhatsAppClick', {
            placement,
            ref_id: refId,
            page_variant: 'v12-visita'
          });
        }
      } catch { /* Pixel no disponible: conservar el webhook */ }

      // 4. Webhook first-party — mismo payload y los parámetros disponibles.
      const values = attribution.values;
      try {
        fetch(ATTRIBUTION_WEBHOOK, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            whatsapp: element.href || '',
            whatsapp_with_ref: waUrlWithRef,
            event_type: 'whatsapp_click',
            fbc: getCookie('_fbc'),
            fbp: getCookie('_fbp'),
            click_epoch_ms: attributionTimestamp(attribution),
            gclid: values.gclid,
            fbclid: values.fbclid,
            utm_source: values.utm_source,
            utm_medium: values.utm_medium,
            utm_campaign: values.utm_campaign,
            utm_term: values.utm_term,
            utm_content: values.utm_content,
            ad_placement: values.ad_placement,
            boton: placement,
            ref_id: refId,
            page_variant: 'v12-visita',
            fecha: new Date().toISOString()
          }),
          keepalive: true
        }).catch(() => { /* fail silently en producción */ });
      } catch { /* el contacto ya se abrió */ }
    });
  });

  // ── Tracking de exposición de secciones clave en dataLayer ─────────
  Object.entries({'como-funciona':'dia-a-dia','familias':'familias','entrevista':'visita','cierre':'inscripcion-final'}).forEach(([id, sectionId]) => {
    const section = document.getElementById(sectionId);
    if (!section || !('IntersectionObserver' in window)) return;
    const seen = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          window.dataLayer.push({
            event: 'landing_section_view',
            page_variant: 'v12-visita',
            section: id
          });
          observer.disconnect();
        }
      });
    }, { threshold: 0.35 });
    seen.observe(section);
  });

  // Exponer utilidades para tests/QA si window.__PP_QA está activo
  window.__PP_TRACKING = {
    generateRefId,
    buildWaUrlWithRef,
    ATTRIBUTION_WEBHOOK
  };
})();