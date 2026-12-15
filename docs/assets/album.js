const ORIGIN = 'https://resultados-seritium-atletismo.formalabode256.chatgpt.site';
const INDEX = ORIGIN + '/album/index.json';

export function mediaURL(raw) {
  if (typeof raw !== 'string' || raw.length > 512) return null;
  try {
    const url = new URL(raw, ORIGIN);
    if (url.origin !== ORIGIN || url.username || url.password || url.search || url.hash ||
        !/^\/album\/media\/[A-Za-z0-9._~-]{1,180}$/.test(url.pathname)) return null;
    return url.href;
  } catch { return null; }
}

export function parseAlbum(payload) {
  if (!Array.isArray(payload?.items)) throw new TypeError('Índice del álbum no válido');
  const used = new Set(), items = [];
  for (const row of payload.items) {
    if (!row || typeof row.id !== 'string' || !row.id || row.id.length > 180 || used.has(row.id)) continue;
    const kind = row.kind, url = mediaURL(row.url);
    if (!url || (kind !== 'photo' && kind !== 'video')) continue;
    const title = typeof row.title === 'string' ? row.title.trim().slice(0, 160) : '';
    items.push({id: row.id, kind, url, title: title || (kind === 'photo' ? 'Foto de la jornada' : 'Vídeo de la jornada'), poster: mediaURL(row.poster)});
    used.add(row.id);
  }
  if (payload.items.length && !items.length) throw new TypeError('Índice del álbum no válido');
  return items;
}

export async function fetchAlbum(request = fetch) {
  const response = await request(INDEX, {
    mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'error',
    signal: AbortSignal.timeout(8500)
  });
  if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    throw new Error('Álbum no disponible');
  }
  return parseAlbum(await response.json());
}

export function filterAlbum(items, kind) {
  return kind === 'all' ? items : items.filter(item => item.kind === kind);
}

function mountAlbum(doc) {
  const byId = id => doc.getElementById(id);
  const album = byId('album');
  if (!album) return;
  const filters = byId('album-filtros'), list = byId('album-lista'), status = byId('album-estado'), retry = byId('album-reintentar');
  const dialog = byId('album-visor'), heading = byId('album-visor-titulo'), viewer = byId('album-visor-medio');
  const close = byId('album-cerrar'), mediaError = byId('album-visor-error');
  let kind = 'all', items = [], opener, observer;

  function element(tag, style = '', contents = '') {
    const node = doc.createElement(tag);
    if (style) node.className = style;
    if (contents) node.textContent = contents;
    return node;
  }

  function show(item, button) {
    if (dialog.open) return;
    opener = button;
    heading.textContent = item.title;
    mediaError.hidden = true;
    const media = element(item.kind === 'photo' ? 'img' : 'video');
    if (item.kind === 'photo') {
      media.alt = item.title;
      media.referrerPolicy = 'no-referrer';
    } else {
      media.controls = true;
      media.playsInline = true;
      media.preload = 'metadata';
      media.setAttribute('aria-label', item.title);
      if (item.poster) media.poster = item.poster;
    }
    media.addEventListener('error', () => {
      if (!dialog.open || media.parentElement !== viewer) return;
      mediaError.textContent = item.kind === 'photo' ? 'No se pudo cargar esta foto.' : 'No se pudo reproducir este vídeo.';
      mediaError.hidden = false;
    });
    viewer.replaceChildren(media);
    dialog.showModal();
    media.src = item.url;
    close.focus();
  }

  function thumbnail(item) {
    const frame = element('span', 'album-miniatura');
    frame.setAttribute('aria-hidden', 'true');
    const fallback = element('span', 'album-miniatura-fondo', item.kind === 'photo' ? 'Foto' : 'Vídeo');
    frame.append(fallback);
    if (item.kind === 'photo' || item.poster) {
      const photo = element('img');
      photo.alt = '';
      photo.loading = 'lazy';
      photo.decoding = 'async';
      photo.referrerPolicy = 'no-referrer';
      photo.addEventListener('error', () => photo.remove(), {once: true});
      photo.src = item.kind === 'photo' ? item.url : item.poster;
      frame.append(photo);
    } else if (observer) {
      const video = element('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.setAttribute('tabindex', '-1');
      video.dataset.albumPreview = item.url;
      video.addEventListener('error', () => video.remove(), {once: true});
      frame.append(video);
      observer.observe(video);
    }
    if (item.kind === 'video') frame.append(element('span', 'album-play', '▶'));
    return frame;
  }

  function render() {
    const shown = filterAlbum(items, kind);
    observer?.disconnect();
    observer = typeof IntersectionObserver === 'function' && !globalThis.navigator?.connection?.saveData
      ? new IntersectionObserver(entries => {
        for (const {target, isIntersecting} of entries) {
          if (!isIntersecting || !target.dataset.albumPreview) continue;
          target.src = target.dataset.albumPreview + '#t=0.1';
          observer?.unobserve(target);
        }
      }, {rootMargin: '100px'}) : null;
    list.replaceChildren(...shown.map(item => {
      const li = element('li');
      const button = element('button', 'album-tarjeta');
      button.type = 'button';
      button.setAttribute('aria-haspopup', 'dialog');
      const caption = element('span', 'album-tarjeta-titulo', item.title);
      const description = element('span', 'sr-only', item.kind === 'photo' ? 'Abrir foto: ' : 'Abrir vídeo: ');
      button.append(thumbnail(item), description, caption);
      button.addEventListener('click', () => show(item, button));
      li.append(button);
      return li;
    }));
    if (!shown.length) {
      status.textContent = kind === 'photo' ? 'Todavía no hay fotos en el álbum.' :
        kind === 'video' ? 'Todavía no hay vídeos en el álbum.' : 'Todavía no hay fotos ni vídeos en el álbum.';
    } else {
      const count = shown.length;
      status.textContent = kind === 'photo' ? count + (count === 1 ? ' foto' : ' fotos') :
        kind === 'video' ? count + (count === 1 ? ' vídeo' : ' vídeos') :
        count + (count === 1 ? ' archivo' : ' archivos');
    }
  }

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    const video = viewer.querySelector('video');
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    viewer.replaceChildren();
    if (opener?.isConnected) opener.focus();
    opener = null;
  });
  filters.addEventListener('click', event => {
    const button = event.target.closest('button[data-album-kind]');
    if (!button || !filters.contains(button)) return;
    kind = button.dataset.albumKind;
    for (const b of filters.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === button));
    render();
  });
  async function load() {
    retry.hidden = true;
    status.textContent = 'Cargando el álbum…';
    try {
      items = await fetchAlbum();
      filters.hidden = !items.length;
      render();
    } catch {
      filters.hidden = true;
      status.textContent = 'No se pudo cargar el álbum. Los resultados siguen disponibles.';
      retry.hidden = false;
    }
  }
  retry.addEventListener('click', load);
  load();
}

if (typeof document !== 'undefined') mountAlbum(document);
