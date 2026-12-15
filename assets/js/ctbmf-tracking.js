// Atribuição comum às páginas de CTBMF. Nenhum evento de compra é gerado aqui.
(() => {
  'use strict';

  const pixelId = '1176988328057082';
  const storageKey = 'odontolibrary.ctbmf.campaign.v1';
  const ttl = 6 * 60 * 60 * 1000;
  const allowed = /^(utm_(source|medium|campaign|content|term|id|source_platform|creative_format|marketing_tactic)|utmify_id|fbclid|gclid|gbraid|wbraid|ttclid|msclkid|src|sck|xcod)$/i;

  function campaignOnly(params) {
    const result = new URLSearchParams();
    for (const [raw, value] of params) {
      const key = raw.toLowerCase();
      if (allowed.test(key) && value.trim() && !result.has(key)) result.set(key, value);
    }
    return result;
  }

  // A URL atual prevalece. Uma nova campanha nunca herda o clique da anterior.
  function campaignForPage() {
    const incoming = campaignOnly(new URLSearchParams(location.search));
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      const valid = saved && saved.expires > Date.now() && typeof saved.query === 'string';
      if (valid && document.getElementById('purchase')) {
        const previous = campaignOnly(new URLSearchParams(saved.query));
        if (!incoming.size) return previous;
        const conflict = [...incoming].some(([key, value]) => previous.has(key) && previous.get(key) !== value);
        if (!conflict) {
          for (const [key, value] of previous) if (!incoming.has(key)) incoming.set(key, value);
        }
      }
      if (incoming.size) {
        sessionStorage.setItem(storageKey, JSON.stringify({ query: incoming.toString(), expires: Date.now() + ttl }));
      } else {
        sessionStorage.removeItem(storageKey);
      }
    } catch { /* Navegação privada ou armazenamento indisponível. */ }
    return incoming;
  }

  const campaign = campaignForPage();
  const isCheckout = url => url.origin === 'https://pay.wiapy.com';

  function applyCampaign(link) {
    const url = new URL(link.href);
    if (!isCheckout(url) && !(link.id === 'continue' && url.origin === location.origin)) return;
    const params = campaignOnly(url.searchParams);
    for (const [key, value] of campaign) params.set(key, value);
    // Não copiar dados pessoais, tokens de acesso nem identificadores de pedidos.
    url.search = params.toString();
    if (link.href !== url.href) link.href = url.href;
    return url;
  }

  function initPixel() {
    if (!window.fbq) {
      const fbq = function () {
        if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
        else fbq.queue.push(arguments);
      };
      window.fbq = fbq;
      window._fbq = window._fbq || fbq;
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = '2.0';
      fbq.queue = [];
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(script);
    }
    window.fbq('init', pixelId);
    window.fbq('trackSingle', pixelId, 'PageView');
  }

  try { initPixel(); } catch { /* O checkout funciona mesmo com o Pixel bloqueado. */ }

  const selector = 'a[href^="https://pay.wiapy.com/"], a#continue';
  function updateLinks() {
    document.querySelectorAll(selector).forEach(applyCampaign);
  }
  // A UTMify e as páginas podem preparar os links em momentos diferentes.
  document.addEventListener('DOMContentLoaded', updateLinks, { once: true });
  window.addEventListener('pageshow', updateLinks);
  const utmify = document.querySelector('script[src*="cdn.utmify.com.br/scripts/utms/"]');
  utmify?.addEventListener('load', updateLinks, { once: true });

  let navigating = false;
  window.addEventListener('pageshow', () => { navigating = false; });
  document.addEventListener('click', event => {
    const link = event.target.closest?.(selector);
    if (!link || event.defaultPrevented || event.button !== 0) return;
    const url = applyCampaign(link);
    if (!url || !isCheckout(url) || !link.dataset.checkoutValue) return;
    const normalClick = !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && !link.target;
    if (normalClick) {
      event.preventDefault();
      if (navigating) return;
      navigating = true;
      setTimeout(() => { location.assign(url.href); }, 150);
      setTimeout(() => { navigating = false; }, 1500);
    }
    try {
      window.fbq?.('trackSingle', pixelId, 'InitiateCheckout', {
        content_ids: [link.dataset.checkoutId],
        content_name: link.dataset.checkoutName,
        content_type: 'product',
        currency: 'BRL',
        value: Number(link.dataset.checkoutValue),
        num_items: 1
      });
    } catch { /* Nunca bloquear o redirecionamento por uma falha de medição. */ }
  });
})();
