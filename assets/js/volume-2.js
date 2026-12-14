(() => {
  'use strict';

  // Use checkouts próprios do Volume 2, mesmo que os preços coincidam com os do Volume 1.
  const checkoutUrls = {
    regular: '', // Volume 2 por R$ 47,90
    special: ''  // Volume 2 por R$ 37,90
  };
  const accessUrl = ''; // Opcional. Sem URL, mostra as instruções de acesso por e-mail.

  const purchase = document.getElementById('purchase');
  const checkoutUrl = purchase ? checkoutUrls[purchase.dataset.offer] : '';
  if (accessUrl) {
    document.querySelectorAll('[data-access]').forEach(link => { link.href = accessUrl; });
  }

  // Garante o diretório real da página mesmo em URLs sem barra final (ex.: /volume-2).
  function currentDirUrl() {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    if (/\.html?$/i.test(url.pathname)) {
      url.pathname = url.pathname.replace(/[^/]+$/, '');
    } else if (!url.pathname.endsWith('/')) {
      url.pathname += '/';
    }
    return url.href;
  }

  // Só os parâmetros da campanha acompanham a navegação após a compra.
  function campaignUrl(destination, base = document.baseURI) {
    const url = new URL(destination, base);
    for (const [key, value] of new URLSearchParams(location.search)) {
      if (/^utm_(source|medium|campaign|content|term|id)$/i.test(key) && !url.searchParams.has(key)) {
        url.searchParams.set(key, value);
      }
    }
    return url.href;
  }
  if (purchase && checkoutUrl) purchase.href = campaignUrl(checkoutUrl);
  const nextOffer = document.getElementById('continue');
  if (nextOffer) {
    const target = location.protocol === 'file:' ? 'continuar/index.html' : 'continuar/';
    nextOffer.href = campaignUrl(target, currentDirUrl());
  }

  const zoom = document.getElementById('zoom');
  const cover = document.getElementById('cover');
  if (typeof cover.showModal !== 'function') return;

  document.querySelectorAll('#zoom, [data-page]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      const image = cover.querySelector('img');
      image.src = link.href;
      image.alt = link.querySelector('img').alt;
      cover.setAttribute('aria-label', image.alt);
      cover.showModal();
    });
  });
  cover.addEventListener('click', () => cover.close());

  const reader = document.getElementById('reader');
  if (!reader) return;

  const pages = [
    { number: 2, label: 'Sumário', cover: 'Atlas Visual de CTBMF, Volume 2', title: 'Sumário dos 10 módulos' },
    { number: 29, label: 'Módulo 02', cover: 'Acessos cirúrgicos ao esqueleto facial', title: 'Anatomia cirúrgica do nervo facial extracraniano' },
    { number: 87, label: 'Módulo 04', cover: 'Complexo zigomaticomaxilar e arco zigomático', title: 'Anatomia do tetrápode zigomático' },
    { number: 158, label: 'Módulo 07', cover: 'Patologia cirúrgica maior', title: 'Tumores odontogênicos e estadiamento por imagem' }
  ];
  const frame = reader.querySelector('.theater');
  const sample = document.getElementById('sample');
  const moduleCover = document.getElementById('module-cover');
  const zoomButtons = reader.querySelectorAll('.reader-page button');
  const previous = document.getElementById('previous');
  const next = document.getElementById('next');
  const motion = typeof AtlasMotion === 'function' ? new AtlasMotion(reader, zoom) : null;
  // Nas quatro duplas selecionadas, a capa está na página anterior à amostra.
  const spreads = pages.map(({ number }) => ({
    left: `../assets/samples/vol2-${number - 1}.webp`,
    right: `../assets/samples/vol2-${number}.webp`
  }));
  let index = 0;

  const bookmarks = reader.querySelector('.bookmarks');
  pages.forEach(({ number, label, title }, position) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `${label}, página ${number}, ${title}`);
    button.innerHTML = `<span>${label}</span><b>${String(number).padStart(2, '0')}</b>`;
    button.addEventListener('click', () => showPage(position));
    bookmarks.appendChild(button);
  });

  function setZoom(selected = null) {
    const { number, cover, title, label } = pages[index];
    const left = selected?.id === 'enlarge-cover';
    reader.classList.toggle('zoomed', !!selected);
    reader.classList.toggle('zoom-left', left);
    zoomButtons.forEach(button => {
      const active = button === selected;
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', active ? 'Voltar à página dupla' : 'Ampliar ' + button.firstElementChild.alt);
      button.parentElement.scrollTo(0, 0);
    });
    const position = selected ? `Página ${left ? number - 1 : number}` : `Páginas ${number - 1}–${number}`;
    document.getElementById('sample-page').textContent = `Volume 2 · ${label} · ${position} de 253`;
    document.getElementById('sample-title').textContent = left ? cover : title;
  }

  function showPage(position) {
    if (position < 0 || position >= pages.length) return;
    motion?.finish();
    const from = index;
    index = position;
    moduleCover.alt = 'capa de ' + pages[index].cover;
    moduleCover.src = spreads[index].left;
    sample.alt = pages[index].title;
    sample.src = spreads[index].right;
    setZoom();
    previous.disabled = index === 0;
    next.disabled = index === pages.length - 1;
    Array.from(bookmarks.children).forEach((button, position) => {
      if (position === index) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    if (reader.open && from !== index) {
      const first = Math.min(index, from);
      const stack = spreads.slice(first, Math.max(index, from) + 1);
      motion?.turn(stack, index < from);
    }
  }

  document.querySelector('.preview').addEventListener('click', event => {
    event.preventDefault();
    showPage(0);
    reader.showModal();
    motion?.open(spreads);
  });
  document.getElementById('reader-close').addEventListener('click', () => reader.close());
  reader.addEventListener('click', event => {
    if (event.target === reader || event.target.classList.contains('theater')) reader.close();
  });
  zoomButtons.forEach(button => button.addEventListener('click', () => {
    motion?.finish();
    setZoom(button.getAttribute('aria-pressed') === 'true' ? null : button);
  }));
  previous.addEventListener('click', () => showPage(index - 1));
  next.addEventListener('click', () => showPage(index + 1));
  reader.addEventListener('keydown', event => {
    if (reader.classList.contains('zoomed')) return;
    if (event.key === 'ArrowLeft') previous.click();
    if (event.key === 'ArrowRight') next.click();
  });

  let start;
  frame.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  frame.addEventListener('touchend', event => {
    if (!start || reader.classList.contains('zoomed')) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.clientX;
    const dy = touch.clientY - start.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy))) showPage(index + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
