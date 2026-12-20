(() => {
  'use strict';

  const box = document.getElementById('wiapy_upsell');
  const [accept, decline] = box.querySelectorAll('a');
  const checkout = accept.href;
  const params = new URLSearchParams(window.location.search);
  // A oferta vem da página. Não deixar o id_sell da compra inicial substituir o checkout.
  params.delete('id_sell');
  const withTracking = href => {
    const target = new URL(href);
    target.search = params.toString();
    return target.href;
  };

  // Os links continuam utilizáveis mesmo se o script externo não carregar.
  accept.href = withTracking(checkout);
  if (decline.origin === 'https://ctbmf.vercel.app') decline.href = withTracking(decline.href);
  if (typeof window.initWiapyUpsell !== 'function') return;

  try {
    window.initWiapyUpsell({
      // Na compra em um clique a Wiapy usa a URL inteira para identificar a oferta.
      // O próprio SDK lê wiapy_sell e as UTMs da página.
      linkUrl: params.get('wiapy_sell') ? checkout : accept.href,
      linkText: accept.textContent,
      styles: {
        backgroundColor: '#00d769',
        hoverBackgroundColor: '#00b85a',
        fontSize: '17px',
        borderRadius: '10px'
      },
      refusalLinkUrl: decline.href,
      refusalLinkText: decline.textContent,
      refusalLinkColor: '#000000'
    });
  } catch {
    box.replaceChildren(accept, decline);
    box.style.display = '';
  }
})();
