/* JoshOS: the home page as a small desktop OS. Windows tile themselves the
   way Hyprland's dwindle layout does; on phones the same apps open as full
   screen sheets from a home screen. Every app shows content that also lives
   on the plain pages, read from the JSON the page carries (#os-data). */
(() => {
  const root = document.documentElement;
  const os = document.getElementById('os');
  const dataEl = document.getElementById('os-data');
  if (!os || !dataEl) return;
  let DATA;
  try { DATA = JSON.parse(dataEl.textContent); } catch { return; }

  const BASE = (document.querySelector('link[rel="home"]')?.getAttribute('href') || '/').replace(/\/?$/, '/');
  const go = (href) => (/^(https?:|mailto:)/.test(href) ? href : BASE + href.replace(/^\//, ''));
  const img = (src, w = 480) => go(`/img/${src}-${w}.webp`);
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  };
  const session = {
    get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} },
  };
  if (store.get('jc-os') === 'plain') return; // visitor chose the plain page

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 760px)');
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  };
  const P = DATA.projects;
  const bySlug = (s) => P.find((p) => p.slug === s);
  const logoSvg = () => document.getElementById('os-logo').content.cloneNode(true);

  /* Icons: simple line drawings, one per app. */
  const ICON = {
    welcome: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
    files: '<path d="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>',
    terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M12 15h5"/>',
    about: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    resume: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
    web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    snake: '<path d="M5 17h5a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h9"/><circle cx="18" cy="5" r="1.5"/>',
    wall: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1.5"/>',
    project: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8M12 8v8"/>',
    exp: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>',
  };
  const icon = (name) => h('span', { class: 'ico', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>` });

  /* ---------- Shell ---------- */
  root.classList.add('os-on');
  os.hidden = false;
  os.setAttribute('aria-label', 'JoshOS, an interactive desktop with Joshua’s work');
  const wallpapers = ['dusk', 'grid', 'night'];
  let wall = store.get('jc-os-wall') || 'dusk';
  os.dataset.wall = wall;

  const clock = h('time', { class: 'bar-clock' });
  const tick = () => {
    const d = new Date();
    clock.textContent = d.toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    clock.dateTime = d.toISOString();
  };
  tick(); setInterval(tick, 15000);

  const wsButtons = [1, 2, 3, 4].map((n) => h('button', { class: 'ws', type: 'button', 'aria-label': `Workspace ${n}`, onclick: () => switchWs(n) }, String(n)));
  const launcher = h('div', { class: 'menu', hidden: true, role: 'menu' });
  const logoBtn = h('button', { class: 'bar-logo', type: 'button', 'aria-label': 'Open the app menu', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => toggleMenu() }, logoSvg());
  const bar = h('header', { class: 'bar' },
    h('div', { class: 'bar-l' }, logoBtn, h('nav', { class: 'wss', 'aria-label': 'Workspaces' }, wsButtons)),
    clock,
    h('div', { class: 'bar-r' },
      h('button', { class: 'pill', type: 'button', onclick: () => open('mail') }, h('span', { class: 'dot', 'aria-hidden': 'true' }), 'Open to internships'),
      h('a', { class: 'bar-plain', href: '#plain', onclick: (e) => { e.preventDefault(); plainView(); } }, 'Simple view')),
    launcher);

  /* Same apps, same order, as the dock on every other page. */
  const APPS = [
    ['welcome', 'Start'], ['files', 'Projects'], ['exp', 'Experience'], ['terminal', 'Terminal'], ['about', 'About me'],
    ['resume', 'Résumé'], ['mail', 'Contact'], ['snake', 'Snake'], ['wall', 'Wallpaper'],
  ];
  const dock = h('nav', { class: 'dock', 'aria-label': 'Apps' },
    APPS.map(([id, label]) => h('button', { class: 'dock-app', type: 'button', 'data-app': id, 'aria-label': label, title: label, onclick: () => open(id) }, icon(id), h('span', { class: 'dock-label' }, label))));
  [...APPS, ['web', 'Web']].forEach(([id, label]) => launcher.append(h('button', { type: 'button', role: 'menuitem', onclick: () => { toggleMenu(false); open(id); } }, icon(id), label)));
  launcher.append(h('hr'), ...[['Work', '/work/'], ['Experience', '/experience/'], ['About', '/about/'], ['Résumé', '/resume/'], ['Contact', '/contact/']]
    .map(([l, href]) => h('a', { role: 'menuitem', href: go(href) }, `${l} (classic page)`)));

  const desk = h('div', { class: 'desk' });
  const home = h('section', { class: 'home', 'aria-label': 'Home screen' },
    h('div', { class: 'widget' },
      h('h1', {}, 'Joshua Collado'),
      h('p', { class: 'w-role' }, 'Future computer engineer, Class of 2027'),
      h('p', {}, 'Dual enrollment at UTRGV. I build software for real users: NASA HUNCH, Los Alamos, a city website and a classroom app.'),
      h('p', { class: 'w-hint' }, phone.matches ? 'Tap an app to look around.' : 'Open an app from the dock, or type help in the terminal.')),
    h('div', { class: 'grid' }, APPS.map(([id, label]) => h('button', { class: 'app-tile', type: 'button', onclick: () => open(id) }, icon(id), h('span', {}, label)))));
  desk.append(home);
  os.append(bar, desk, dock);

  /* ---------- Windows and tiling ---------- */
  let wins = [], ws = 1, zTop = 10, focused = null, seq = 0;
  const GAP = 10, OUT = 14;
  const deskRect = () => {
    const r = desk.getBoundingClientRect();
    return { x: OUT, y: OUT, w: r.width - OUT * 2, h: r.height - OUT * 2 };
  };
  /* Master and stack: the newest window gets the big space on the left,
     older ones share a column on the right. Keeps every window readable. */
  const layout = () => {
    if (phone.matches) return;
    const list = wins.filter((w) => w.ws === ws && !w.min);
    const R = deskRect();
    const full = list.find((w) => w.full);
    const master = list[list.length - 1];
    const stack = list.slice(0, -1).reverse().slice(0, 3);
    const narrow = R.w < 1000;
    const mw = stack.length ? (narrow ? R.w : Math.round(R.w * 0.6)) : R.w;
    list.forEach((w) => {
      w.el.hidden = false;
      let box = null;
      if (full) box = w === full ? R : null;
      else if (w === master) box = { x: R.x, y: R.y, w: mw, h: R.h };
      else if (!narrow) {
        const i = stack.indexOf(w);
        if (i >= 0) {
          const sh = (R.h - GAP * (stack.length - 1)) / stack.length;
          box = { x: R.x + mw + GAP, y: R.y + i * (sh + GAP), w: R.w - mw - GAP, h: sh };
        }
      }
      if (!box) { w.el.hidden = true; return; }
      Object.assign(w.el.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    });
    wins.filter((w) => w.ws !== ws).forEach((w) => { w.el.hidden = true; });
    home.classList.toggle('covered', list.length > 0);
    wsButtons.forEach((b, i) => {
      b.classList.toggle('on', i + 1 === ws);
      b.classList.toggle('used', wins.some((w) => w.ws === i + 1));
      b.setAttribute('aria-current', i + 1 === ws ? 'true' : 'false');
    });
    dock.querySelectorAll('.dock-app').forEach((b) => b.classList.toggle('running', wins.some((w) => w.app === b.dataset.app)));
    save();
  };
  /* Remember the desktop for this visit, so coming back from a page puts
     you where you were instead of starting over. */
  let restoring = false;
  const save = () => {
    if (restoring) return;
    session.set('jc-os-desk', JSON.stringify({ ws, wins: wins.map((w) => ({ app: w.app, arg: w.arg || null, ws: w.ws, full: !!w.full })), top: focused ? wins.indexOf(focused) : -1 }));
  };
  const focus = (w) => {
    focused = w;
    wins.forEach((o) => o.el.classList.toggle('active', o === w));
    if (w) { w.el.style.zIndex = ++zTop; }
  };
  const close = (w) => {
    w.onclose?.();
    w.el.remove();
    wins = wins.filter((o) => o !== w);
    const next = [...wins].reverse().find((o) => o.ws === ws);
    focus(next || null);
    layout();
    (next?.el.querySelector('[data-autofocus]') || next?.el || dock.querySelector('.dock-app'))?.focus({ preventScroll: true });
  };
  const promote = (w) => {
    const last = wins.filter((o) => o.ws === ws).pop();
    if (last !== w) { wins = wins.filter((o) => o !== w); wins.push(w); layout(); }
    focus(w);
  };
  const switchWs = (n) => { ws = n; layout(); const top = [...wins].reverse().find((w) => w.ws === ws); focus(top || null); };

  const makeWin = (app, title, body, opts = {}) => {
    const id = `w${++seq}`;
    const w = { id, app, ws, el: null, title };
    const head = h('div', { class: 'win-head' },
      phone.matches ? h('button', { class: 'win-back', type: 'button', 'aria-label': 'Back to home screen', onclick: () => close(w) }, '‹ Home') : null,
      h('h2', { class: 'win-title', id: `${id}-t` }, title),
      h('div', { class: 'win-ctl' },
        phone.matches ? null : h('button', { type: 'button', class: 'c-full', 'aria-label': `Fill the screen with ${title}`, onclick: () => { w.full = !w.full; layout(); } }),
        h('button', { type: 'button', class: 'c-close', 'aria-label': `Close ${title}`, onclick: () => close(w) })));
    w.el = h('section', { class: `win app-${app}`, role: 'region', 'aria-labelledby': `${id}-t`, tabindex: '-1', onpointerdown: (e) => { if (!e.target.closest('.win-ctl')) promote(w); } }, head, h('div', { class: 'win-body' }, body));
    if (!calm.matches) w.el.classList.add('opening');
    desk.append(w.el);
    wins.push(w);
    Object.assign(w, opts);
    focus(w);
    layout();
    requestAnimationFrame(() => w.el.classList.remove('opening'));
    (w.el.querySelector('[data-autofocus]') || w.el).focus({ preventScroll: true });
    return w;
  };

  /* ---------- Apps ---------- */
  const open = (app, arg) => {
    toggleMenu(false);
    const single = ['welcome', 'files', 'exp', 'about', 'resume', 'mail', 'snake', 'wall'];
    if (single.includes(app) || app === 'project') {
      const existing = wins.find((w) => w.app === app && (app !== 'project' || w.arg === arg));
      if (existing) { if (existing.ws !== ws) switchWs(existing.ws); promote(existing); existing.el.focus(); return existing; }
    }
    const make = APP[app];
    return make ? make(arg) : null;
  };

  const statusTag = (p) => h('span', { class: `st st-${p.kind}` }, p.status);
  const APP = {
    welcome() {
      const big = (id, label, sub) => h('button', { class: 'big', type: 'button', onclick: () => open(id) }, icon(id), h('span', {}, h('b', {}, label), h('small', {}, sub)));
      const body = h('div', { class: 'welcome' },
        h('p', { class: 'w-hi' }, 'Hi, I’m'),
        h('h3', {}, 'Joshua Collado'),
        h('p', { class: 'w-role' }, 'Future computer engineer, Class of 2027'),
        h('p', {}, 'I’m a dual enrollment student at UTRGV from South Texas, and I build software for real users: NASA HUNCH, a Los Alamos-partnered VR project, a city website, and a classroom app a principal approved.'),
        h('p', { class: 'w-how' }, 'This site works like a computer. Click a button below, or any icon in the dock at the bottom.'),
        h('div', { class: 'bigs' },
          big('files', 'See my projects', 'Photos and case studies'),
          big('about', 'About me', 'School, programs, goals'),
          big('resume', 'My résumé', 'One page, printable'),
          big('mail', 'Contact me', 'Open to internships')),
        h('p', { class: 'w-tech' }, 'Like computers? Try the ', h('button', { type: 'button', class: 'tl-in', onclick: () => open('terminal') }, 'Terminal'), ' or a game of ', h('button', { type: 'button', class: 'tl-in', onclick: () => open('snake') }, 'Snake'), '. Prefer a normal page? Use ', h('a', { href: '#plain', onclick: (e) => { e.preventDefault(); plainView(); } }, 'Simple view'), '.'));
      body.querySelector('.big')?.setAttribute('data-autofocus', '');
      return makeWin('welcome', 'Welcome', body);
    },
    files() {
      const tile = (p) => h('button', { class: 'file', type: 'button', onclick: () => open('project', p.slug) },
        p.photos[0] ? h('img', { src: img(p.photos[0].src), alt: '', loading: 'lazy', decoding: 'async' })
          : h('span', { class: `file-blank fb-${P.indexOf(p) % 4}`, 'aria-hidden': 'true' }, h('span', {}, p.title), h('small', {}, `~/${p.slug}`)),
        h('span', { class: 'file-name' }, p.title), h('span', { class: 'file-meta' }, `${p.org}, ${p.years}`), statusTag(p));
      const body = h('div', { class: 'files' },
        h('p', { class: 'path' }, '~/projects'),
        h('h3', {}, 'Case studies'),
        h('div', { class: 'file-grid' }, P.filter((p) => p.sheet).sort((a, b) => a.sheet - b.sheet).map(tile)),
        h('h3', {}, 'Also building'),
        h('div', { class: 'file-grid' }, P.filter((p) => !p.sheet).map(tile)));
      return makeWin('files', 'Projects', body);
    },
    project(slug) {
      const p = bySlug(slug);
      if (!p) return null;
      let i = 0;
      const shot = p.photos.length ? h('img', { src: img(p.photos[0].src, 960), alt: p.photos[0].alt, decoding: 'async' }) : null;
      const cap = h('figcaption', {}, p.photos[0]?.caption || '');
      const step = (d) => { i = (i + d + p.photos.length) % p.photos.length; shot.src = img(p.photos[i].src, 960); shot.alt = p.photos[i].alt; cap.textContent = p.photos[i].caption; };
      const body = h('article', { class: 'proj' },
        shot ? h('figure', { class: 'proj-shot' }, shot, cap,
          p.photos.length > 1 ? h('div', { class: 'proj-nav' },
            h('button', { type: 'button', 'aria-label': 'Previous photo', onclick: () => step(-1) }, '‹'),
            h('button', { type: 'button', 'aria-label': 'Next photo', onclick: () => step(1) }, '›')) : null) : null,
        h('div', { class: 'proj-text' },
          h('p', { class: 'proj-meta' }, `${p.org}${p.team ? `, ${p.team}` : ''}, ${p.years}`),
          h('h3', {}, p.title), statusTag(p),
          h('p', { class: 'proj-sub' }, `${p.subtitle}. ${p.role}.`),
          h('p', {}, p.summary),
          p.outcome ? h('p', { class: 'proj-out' }, p.outcome) : null,
          p.stack.length ? h('ul', { class: 'chips', role: 'list', 'aria-label': 'Built with' }, p.stack.map((s) => h('li', {}, s))) : null,
          h('p', { class: 'proj-links' },
            h('a', { class: 'btn-os', href: go(`/work/${p.slug}/`), 'data-autofocus': true }, 'Read the full case study'),
            ...p.links.slice(0, 2).map((l) => h('a', { href: l.href }, l.label)))));
      const w = makeWin('project', p.title, body);
      w.arg = slug;
      save();
      return w;
    },
    exp() {
      const body = h('div', { class: 'files' },
        h('p', { class: 'path' }, '~/experience'),
        h('ul', { class: 'exp-list', role: 'list' }, DATA.experience.map((e) => h('li', {},
          h('a', { href: go(`/experience/${e.slug}/`) }, e.name), h('span', { class: 'exp-yrs' }, e.years), h('span', {}, e.role)))),
        h('p', {}, h('a', { href: go('/experience/'), 'data-autofocus': true }, 'All internships and programs')));
      return makeWin('exp', 'Experience', body);
    },
    about() {
      const body = h('div', { class: 'about' },
        h('img', { src: img('nasa'), alt: 'Joshua, right, with his NASA HUNCH teammate and a NASA representative in a blue flight suit, under a rocket in Houston', decoding: 'async' }),
        h('div', {},
          h('h3', {}, 'Joshua Collado'),
          h('p', { class: 'w-role' }, 'Future computer engineer, Class of 2027'),
          h('p', {}, 'I take college classes at UTRGV in the morning and high school classes at the Science Academy in the afternoon. I learn best by building, not watching.'),
          h('p', {}, 'Right now that means leading Team TETHER on VITALS, writing the software for an AI-supervised 3D printer, and building the lab for a UTRGV cybersecurity camp.'),
          h('h4', {}, 'Programs'),
          h('ul', { class: 'progs', role: 'list' }, DATA.experience.map((e) => h('li', {}, h('a', { href: go(`/experience/${e.slug}/`) }, e.name), h('span', {}, `${e.years}. ${e.role}`)))),
          h('p', {}, h('a', { href: go('/about/'), 'data-autofocus': true }, 'More about me'))));
      return makeWin('about', 'About me', body);
    },
    resume() { return APP.web('/resume/', 'Résumé', 'resume'); },
    web(path = '/work/', title = 'Web', app = 'web') {
      const frame = h('iframe', { src: go(path), title: `${title}: ${path}`, loading: 'lazy' });
      const addr = h('input', { class: 'addr', value: `jc-portfolio.codes${path}`, 'aria-label': 'Address', readonly: true });
      const pages = [['Work', '/work/'], ['Experience', '/experience/'], ['About', '/about/'], ['Résumé', '/resume/']];
      const body = h('div', { class: 'web' },
        h('div', { class: 'web-bar' }, addr,
          h('div', { class: 'web-tabs' }, pages.map(([l, href]) => h('button', { type: 'button', onclick: () => { frame.src = go(href); addr.value = `jc-portfolio.codes${href}`; } }, l))),
          h('a', { href: go(path), class: 'web-out' }, 'Open page')),
        frame);
      return makeWin(app, title, body);
    },
    mail() {
      const s = DATA.site;
      const copy = h('button', { type: 'button', class: 'btn-os', 'data-autofocus': true, onclick: async () => {
        try { await navigator.clipboard.writeText(s.email); copy.textContent = 'Copied'; } catch { copy.textContent = s.email; }
        setTimeout(() => { copy.textContent = 'Copy email address'; }, 2000);
      } }, 'Copy email address');
      const body = h('div', { class: 'mail' },
        h('h3', {}, 'Open to internships'),
        h('p', {}, 'Email is the fastest way to reach me. I usually reply within 24 to 48 hours.'),
        h('p', { class: 'mail-addr' }, h('a', { href: `mailto:${s.email}` }, s.email)),
        h('p', { class: 'mail-acts' }, copy, h('a', { href: s.github }, 'GitHub'), h('a', { href: s.linkedin }, 'LinkedIn'), h('a', { href: go('/contact/') }, 'Contact form')));
      return makeWin('mail', 'Contact', body);
    },
    wall() {
      const body = h('div', { class: 'walls' }, wallpapers.map((name) => h('button', {
        type: 'button', class: `wp wp-${name}`, 'aria-pressed': String(name === wall), 'aria-label': `Wallpaper: ${name}`,
        onclick: (e) => {
          wall = name; os.dataset.wall = name; store.set('jc-os-wall', name);
          e.currentTarget.parentElement.querySelectorAll('.wp').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
        },
      }, h('span', {}, name))));
      return makeWin('wall', 'Wallpaper', body);
    },
    snake() { return snakeApp(); },
    terminal() { return terminalApp(); },
  };

  /* ---------- Terminal ---------- */
  function terminalApp() {
    const out = h('div', { class: 'term-out', 'aria-live': 'polite' });
    const input = h('input', { class: 'term-in', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Terminal command', 'data-autofocus': true });
    const history = []; let hi = 0;
    const print = (...lines) => { lines.forEach((l) => out.append(typeof l === 'string' ? h('div', { class: 'ln' }, l) : l)); out.scrollTop = out.scrollHeight; };
    const link = (label, fn) => h('button', { type: 'button', class: 'tl', onclick: fn }, label);
    const chips = h('div', { class: 'term-chips' }, ['help', 'neofetch', 'projects', 'skills', 'contact'].map((c) => h('button', { type: 'button', onclick: () => run(c) }, c)));
    const cmds = {
      help: () => print('Commands:',
        '  neofetch           who I am, at a glance',
        '  projects | ls      everything I’ve built',
        '  open <name>        open a project (try: open vitals)',
        '  skills             languages and tools',
        '  about | resume     the About and Résumé apps',
        '  contact            how to reach me',
        '  snake              a game',
        '  clear | exit',
        phone.matches ? '' : 'Keys: Alt+Enter new terminal, Alt+Q close window, Alt+1 to 4 workspaces.'),
      neofetch: () => {
        const art = h('div', { class: 'nf-art', 'aria-hidden': 'true' }, logoSvg());
        const rows = [
          ['', 'joshua@joshos'], ['OS', 'JoshOS 26.12 (web)'], ['Host', 'Brownsville, Texas'],
          ['Role', 'Future computer engineer, Class of 2027'], ['School', 'UTRGV dual enrollment + Science Academy'],
          ['Leading', 'VITALS, Team TETHER (NASA HUNCH 2026–27)'], ['Shipped', 'NASA HUNCH Houston finals, Los Alamos VR, city site, Hall Pass'],
          ['Status', 'Open to internships'],
        ];
        print(h('div', { class: 'nf' }, art, h('dl', {}, rows.map(([k, v]) => h('div', {}, k ? h('dt', {}, k) : null, h('dd', { class: k ? '' : 'nf-user' }, v))))));
      },
      projects: () => {
        print('~/projects');
        P.forEach((p) => print(h('div', { class: 'ln' }, link(p.slug.padEnd(26, ' '), () => open('project', p.slug)), ` ${p.status}`)));
        print('Type open <name>, or click one.');
      },
      skills: () => print(
        'languages   Java, Python, C, SQL, JavaScript, TypeScript, HTML/CSS',
        'apps        React, Electron, SQLite, PowerShell and WPF',
        'graphics    Unreal Engine (VR), GLSL shaders',
        'systems     Linux, Docker, virtual machines, NVIDIA Jetson, RFID hardware',
        'ai          Llama 3.2 and Ollama run locally, machine vision'),
      open: (a) => {
        const q = (a || '').toLowerCase();
        const p = P.find((x) => x.slug === q) || P.find((x) => x.slug.includes(q) || x.title.toLowerCase().includes(q));
        if (!q) return print('open: which project? Type projects to see the list.');
        if (!p) return print(`open: no project called "${a}". Type projects to see the list.`);
        print(`opening ${p.slug} ...`); open('project', p.slug);
      },
      about: () => { print('opening About me ...'); open('about'); },
      resume: () => { print('opening Résumé ...'); open('resume'); },
      contact: () => { print(`email     ${DATA.site.email}`, 'reply     usually within 24 to 48 hours'); print(h('div', { class: 'ln' }, link('open Contact', () => open('mail')))); },
      snake: () => { print('starting snake ...'); open('snake'); },
      whoami: () => print('a visitor. Joshua is the one who built this.'),
      sudo: (a) => print(/hire/.test(a || '') ? `Permission granted. Email ${DATA.site.email}` : 'sudo: nice try.'),
      clear: () => { out.textContent = ''; },
      exit: () => close(w),
      date: () => print(new Date().toString()),
      echo: (a) => print(a || ''),
    };
    cmds.ls = cmds.projects;
    cmds.cat = (a) => (a ? cmds.open(a) : print('cat: which file?'));
    const run = (raw) => {
      const line = raw.trim();
      print(h('div', { class: 'ln cmd' }, h('span', { class: 'ps' }, 'joshua@joshos:~$ '), line));
      if (!line) return;
      history.push(line); hi = history.length;
      const [c, ...rest] = line.split(/\s+/);
      const fn = cmds[c.toLowerCase()];
      if (fn) fn(rest.join(' ')); else print(`${c}: command not found. Type help.`);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { run(input.value); input.value = ''; }
      else if (e.key === 'ArrowUp' && history.length) { hi = Math.max(0, hi - 1); input.value = history[hi]; e.preventDefault(); }
      else if (e.key === 'ArrowDown') { hi = Math.min(history.length, hi + 1); input.value = history[hi] || ''; e.preventDefault(); }
      else if (e.key === 'Tab') {
        e.preventDefault();
        const [c, arg] = input.value.split(/\s+/);
        if (arg !== undefined) { const m = P.find((p) => p.slug.startsWith(arg)); if (m) input.value = `${c} ${m.slug}`; }
        else { const m = Object.keys(cmds).find((k) => k.startsWith(c)); if (m) input.value = m; }
      }
    });
    const body = h('div', { class: 'term', onclick: (e) => { if (!e.target.closest('button,a') && !getSelection().toString()) input.focus({ preventScroll: true }); } },
      out, h('label', { class: 'term-line' }, h('span', { class: 'ps', 'aria-hidden': 'true' }, 'joshua@joshos:~$ '), input), chips);
    const w = makeWin('terminal', 'Terminal', body);
    print('Welcome to JoshOS. Type help, or click an app in the dock.');
    cmds.neofetch();
    return w;
  }

  /* ---------- Snake ---------- */
  function snakeApp() {
    const cv = h('canvas', { width: 400, height: 400, 'aria-label': 'Snake game. Use the arrow keys or swipe to steer.', role: 'img', tabindex: '0', 'data-autofocus': true });
    const score = h('span', {}, '0');
    let best = +store.get('jc-os-snake') || 0;
    const bestEl = h('span', {}, String(best));
    const startBtn = h('button', { type: 'button', class: 'btn-os', onclick: () => start() }, 'Start');
    const body = h('div', { class: 'snake' }, h('p', { class: 'snake-bar' }, 'Score ', score, ' · Best ', bestEl, startBtn), cv,
      h('p', { class: 'snake-help' }, 'Arrow keys or WASD to steer. Swipe on a phone.'));
    const ctx = cv.getContext('2d');
    const N = 20, S = 20;
    let snake, dir, next, food, timer = 0, alive = false;
    const place = () => { do { food = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)]; } while (snake.some(([x, y]) => x === food[0] && y === food[1])); };
    const css = getComputedStyle(os);
    const draw = () => {
      ctx.fillStyle = '#0b0e14'; ctx.fillRect(0, 0, 400, 400);
      ctx.fillStyle = css.getPropertyValue('--warm').trim() || '#ffb347';
      ctx.fillRect(food[0] * S + 4, food[1] * S + 4, S - 8, S - 8);
      snake.forEach(([x, y], i) => { ctx.fillStyle = i ? '#3aa7a2' : '#5fc7c2'; ctx.fillRect(x * S + 1, y * S + 1, S - 2, S - 2); });
      if (!alive) { ctx.fillStyle = 'rgba(11,14,20,.75)'; ctx.fillRect(0, 160, 400, 80); ctx.fillStyle = '#e8edf5'; ctx.font = '600 18px system-ui'; ctx.textAlign = 'center'; ctx.fillText(snake.length > 3 ? 'Game over. Press Start.' : 'Press Start', 200, 206); }
    };
    const stepGame = () => {
      dir = next;
      const head = [(snake[0][0] + dir[0] + N) % N, (snake[0][1] + dir[1] + N) % N];
      if (snake.some(([x, y]) => x === head[0] && y === head[1])) { alive = false; clearInterval(timer); draw(); return; }
      snake.unshift(head);
      if (head[0] === food[0] && head[1] === food[1]) {
        const s = snake.length - 3; score.textContent = String(s);
        if (s > best) { best = s; bestEl.textContent = String(best); store.set('jc-os-snake', String(best)); }
        place();
      } else snake.pop();
      draw();
    };
    const start = () => {
      snake = [[10, 10], [9, 10], [8, 10]]; dir = next = [1, 0]; score.textContent = '0'; place(); alive = true;
      clearInterval(timer); timer = setInterval(stepGame, 110); cv.focus();
    };
    const turn = (d) => { if (alive && (d[0] !== -dir[0] || d[1] !== -dir[1])) next = d; };
    cv.addEventListener('keydown', (e) => {
      const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }[e.key];
      if (m) { e.preventDefault(); turn(m); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!alive) start(); }
    });
    let t0 = null;
    cv.addEventListener('touchstart', (e) => { t0 = e.touches[0]; }, { passive: true });
    cv.addEventListener('touchend', (e) => {
      if (!t0) return; const t = e.changedTouches[0], dx = t.clientX - t0.clientX, dy = t.clientY - t0.clientY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) turn(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
      else if (!alive) start();
      t0 = null;
    });
    snake = [[10, 10], [9, 10], [8, 10]]; dir = next = [1, 0]; place(); draw();
    return makeWin('snake', 'Snake', body, { onclose: () => clearInterval(timer) });
  }

  /* Leaving the desktop from a link inside a window: that window becomes the
     page's window (cross-document view transition, where supported). */
  desk.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    const win = a?.closest('.win');
    if (!win || a.target || /^(mailto:|https?:)/.test(a.getAttribute('href') || '') && !a.href.startsWith(location.origin)) return;
    wins.forEach((o) => { o.el.style.viewTransitionName = ''; });
    win.style.viewTransitionName = 'win';
  });
  addEventListener('pageshow', () => wins.forEach((o) => { o.el.style.viewTransitionName = ''; }));

  /* ---------- Menu, keys, plain view ---------- */
  function toggleMenu(force) {
    const show = force ?? launcher.hidden;
    launcher.hidden = !show;
    logoBtn.setAttribute('aria-expanded', String(show));
    if (show) launcher.querySelector('button')?.focus();
  }
  document.addEventListener('pointerdown', (e) => { if (!launcher.hidden && !e.target.closest('.menu, .bar-logo')) toggleMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !launcher.hidden) { toggleMenu(false); logoBtn.focus(); return; }
    if (!e.altKey) return;
    if (e.key === 'Enter') { e.preventDefault(); open('terminal'); }
    else if (e.key.toLowerCase() === 'q' && focused) { e.preventDefault(); close(focused); }
    else if (/^[1-4]$/.test(e.key)) { e.preventDefault(); switchWs(+e.key); }
  });
  function plainView() { store.set('jc-os', 'plain'); location.reload(); }
  addEventListener('resize', () => layout());
  phone.addEventListener?.('change', () => location.reload());

  /* ---------- Boot ---------- */
  const startDesk = () => {
    /* Pages link here with ?open=<app> (the Terminal in their dock). */
    const ask = new URLSearchParams(location.search).get('open');
    if (ask && APP[ask] && ask !== 'project') {
      if (!restore() && !phone.matches) open('welcome');
      open(ask);
      history.replaceState(null, '', location.pathname);
    } else if (!restore() && !phone.matches) { open('files'); open('welcome'); }
  };
  function restore() {
    let st; try { st = JSON.parse(session.get('jc-os-desk') || 'null'); } catch { st = null; }
    if (!st || !st.wins?.length || phone.matches) return false;
    restoring = true;
    const keep = ws;
    st.wins.forEach((r) => { ws = r.ws; const w = open(r.app, r.arg); if (w) w.full = r.full; });
    ws = st.ws || keep;
    restoring = false;
    layout();
    const top = wins[st.top] && wins[st.top].ws === ws ? wins[st.top] : [...wins].reverse().find((w) => w.ws === ws);
    if (top) { focus(top); top.el.focus({ preventScroll: true }); }
    return true;
  }
  if (calm.matches || session.get('jc-os-booted')) { startDesk(); return; }
  session.set('jc-os-booted', '1');
  const lines = [
    'JC-BIOS v26.12  (c) Joshua Collado',
    'CPU: one curious student @ UTRGV + Science Academy',
    'Memory test: Java, Python, C, SQL, JavaScript ......... OK',
    'Detecting devices: NASA HUNCH, Los Alamos, City of Progresso ... OK',
    `Mounting /projects ............................. ${P.length} found`,
    'Starting JoshOS ...',
  ];
  const bootText = h('pre', {});
  const boot = h('div', { class: 'boot', 'aria-hidden': 'true' }, bootText, h('p', { class: 'boot-skip' }, 'Click anywhere to skip'));
  os.append(boot);
  let li = 0, done = false;
  const finish = () => {
    if (done) return; done = true;
    boot.classList.add('gone');
    setTimeout(() => boot.remove(), 400);
    startDesk();
    removeEventListener('keydown', finish); removeEventListener('pointerdown', finish);
  };
  addEventListener('keydown', finish, { once: true });
  addEventListener('pointerdown', finish, { once: true });
  const type = () => {
    if (done) return;
    if (li >= lines.length) { setTimeout(finish, 250); return; }
    bootText.textContent += `${lines[li++]}\n`;
    setTimeout(type, 120);
  };
  setTimeout(type, 200);
})();
