(() => {
  const params = new URLSearchParams(window.location.search);

  // Capturar parámetros de campaña
  const trackingData = {
    gclid:        params.get('gclid'),
    fbclid:       params.get('fbclid'),
    utm_source:   params.get('utm_source'),
    utm_medium:   params.get('utm_medium'),
    utm_campaign: params.get('utm_campaign'),
    utm_term:     params.get('utm_term'),
    utm_content:  params.get('utm_content'),
    ad_placement: params.get('placement')
  };

  // Una nueva campaña reemplaza la atribución anterior completa. Una visita
  // directa conserva el último clic identificado, como en el recorrido existente.
  const hasCurrentAttribution = Object.values(trackingData).some(Boolean);
  if (hasCurrentAttribution) {
    try {
      const storage = window.localStorage;
      Object.entries(trackingData).forEach(([key, value]) => {
        if (value) storage.setItem(key, value);
        else storage.removeItem(key);
      });
      storage.setItem('attribution_timestamp_ms', String(Date.now()));
    } catch {
      // El navegador puede bloquear el almacenamiento. No frenar la visita:
      // v13-visita.js toma directamente los parámetros de la URL actual.
    }
  }
})();
