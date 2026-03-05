/**
 * Overlay de chargement au clic sur les liens internes.
 * Se ferme tout seul après 8 s ou au clic pour ne jamais bloquer l'interface.
 */
(function () {
  'use strict';
  var overlayTimeout = null;
  function hideNavOverlay() {
    if (overlayTimeout) { clearTimeout(overlayTimeout); overlayTimeout = null; }
    var el = document.getElementById('nav-loading-overlay');
    if (el) { el.style.opacity = '0'; el.style.display = 'none'; }
  }
  function showNavOverlay() {
    var el = document.getElementById('nav-loading-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'nav-loading-overlay';
      el.setAttribute('aria-hidden', 'true');
      el.title = 'Cliquer pour fermer';
      el.innerHTML = '<div class="nav-loading-spinner"></div><span class="nav-loading-text">Chargement...</span>';
      var style = document.createElement('style');
      style.textContent = '#nav-loading-overlay{position:fixed;inset:0;background:rgba(255,255,255,0.85);backdrop-filter:blur(4px);z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;opacity:0;transition:opacity .15s ease;cursor:pointer}.nav-loading-spinner{width:40px;height:40px;border:3px solid #e5e7eb;border-top-color:#667eea;border-radius:50%;animation:nav-spin .7s linear infinite}.nav-loading-text{font-family:system-ui,sans-serif;font-size:1rem;color:#374151}@keyframes nav-spin{to{transform:rotate(360deg)}}';
      document.head.appendChild(style);
      document.body.appendChild(el);
      el.addEventListener('click', hideNavOverlay);
    }
    if (overlayTimeout) clearTimeout(overlayTimeout);
    overlayTimeout = setTimeout(hideNavOverlay, 8000);
    el.style.display = 'flex';
    el.style.opacity = '1';
  }
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest && ev.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || href.indexOf('javascript:') === 0) return;
    try {
      var full = new URL(href, window.location.origin);
      if (full.origin === window.location.origin && full.pathname !== window.location.pathname) showNavOverlay();
    } catch (_) {}
  }, true);
  window.addEventListener('pageshow', hideNavOverlay);
})();
