// Copyright (c) Microsoft Corporation.
// Licensed under the MIT license.
// Small enhancements for the gallery page: the theme switch, the phone menu, and rounded-corner sizing for browsers
// without CSS squircles. Everything on the page stays readable and every link works without this file.
const root = document.documentElement;
const storageKey = 'ouro-color-scheme';
const systemDark = matchMedia('(prefers-color-scheme: dark)');

function savedScheme() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

const themeButton = document.querySelector('[data-scheme-toggle]');

function applyScheme(dark) {
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
  if (!themeButton) return;
  const [sun, moon] = themeButton.querySelectorAll('svg');
  themeButton.dataset.scheme = dark ? 'dark' : 'light';
  themeButton.setAttribute('aria-pressed', String(dark));
  sun.toggleAttribute('hidden', dark);
  moon.toggleAttribute('hidden', !dark);
}

applyScheme(root.classList.contains('dark'));
themeButton?.addEventListener('click', () => {
  const dark = !root.classList.contains('dark');
  try {
    localStorage.setItem(storageKey, dark ? 'dark' : 'light');
  } catch {}
  applyScheme(dark);
});
systemDark.addEventListener('change', (event) => {
  const saved = savedScheme();
  if (saved !== 'light' && saved !== 'dark') applyScheme(event.matches);
});

const menu = document.getElementById('site-menu');
const menuButton = document.querySelector('[data-menu-open]');

if (menu && menuButton && typeof menu.showModal === 'function') {
  const panel = menu.querySelector('[data-ouro="sheet"]');
  const animated = menu.querySelectorAll('[data-ouro="sheet"], [data-ouro="sheet-backdrop"]');
  let closing = false;

  menuButton.addEventListener('click', () => {
    animated.forEach((part) => part.setAttribute('data-starting-style', ''));
    menu.showModal();
    menuButton.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => requestAnimationFrame(() => animated.forEach((part) => part.removeAttribute('data-starting-style'))));
  });

  const closeMenu = (then) => {
    if (!menu.open || closing) return;
    closing = true;
    animated.forEach((part) => part.setAttribute('data-ending-style', ''));
    let finished = false;
    // Links inside the panel run their own transitions, and those events bubble; only the panel's own slide counts.
    const onEnd = (event) => {
      if (event.target === panel) finish();
    };
    const finish = () => {
      if (finished) return;
      finished = true;
      panel.removeEventListener('transitionend', onEnd);
      menu.close();
      animated.forEach((part) => part.removeAttribute('data-ending-style'));
      menuButton.setAttribute('aria-expanded', 'false');
      closing = false;
      then?.();
    };
    panel.addEventListener('transitionend', onEnd);
    setTimeout(finish, 700);
  };

  menu.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeMenu();
  });
  menu.querySelector('[data-ouro-sheet-close]').addEventListener('click', () => closeMenu());
  menu.querySelector('[data-ouro="sheet-viewport"]').addEventListener('click', (event) => {
    if (event.target === event.currentTarget) closeMenu();
  });
  menu.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const hash = link.getAttribute('href');
      closeMenu(() => {
        if (location.hash === hash) document.querySelector(hash)?.scrollIntoView();
        else location.hash = hash;
      });
    });
  });
}

if (typeof CSS !== 'undefined' && !CSS.supports('corner-shape', 'squircle')) {
  import('./squircle-size.js').then((module) => module.watchSquircleHosts());
}
