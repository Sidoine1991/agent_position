function qs(id) {
  return document.getElementById(id);
}

function escapeHtml(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function fmtTs(ts) {
  try {
    return new Date(ts).toLocaleString('fr-FR');
  } catch {
    return String(ts ?? '');
  }
}

function getManager() {
  return window.notificationManager || null;
}

function renderPermissions() {
  const mgr = getManager();
  const badge = qs('permBadge');
  if (!badge) return;

  if (!mgr) {
    badge.textContent = 'Non initialisé';
    badge.className = 'badge text-bg-warning';
    return;
  }

  const perms = mgr.getPermissions ? mgr.getPermissions() : {};
  const notif = perms.notification || 'default';
  badge.textContent = `Desktop: ${notif}`;
  badge.className = notif === 'granted' ? 'badge text-bg-success' : (notif === 'denied' ? 'badge text-bg-danger' : 'badge text-bg-secondary');
}

function renderSettings() {
  const mgr = getManager();
  if (!mgr || !mgr.getSettings) return;
  const s = mgr.getSettings();

  const map = [
    ['enableDesktop', !!s.enableDesktop],
    ['enableBubbles', !!s.enableBubbles],
    ['enableSounds', !!s.enableSounds],
    ['enableVibration', !!s.enableVibration]
  ];
  for (const [id, val] of map) {
    const el = qs(id);
    if (el) el.checked = val;
  }
}

function updateSettingFromUI(key, checked) {
  const mgr = getManager();
  if (!mgr) return;
  if (mgr.setSetting) {
    mgr.setSetting(key, checked);
  } else if (mgr.settings) {
    mgr.settings[key] = checked;
    if (mgr.saveSettings) mgr.saveSettings();
  }
  renderPermissions();
}

function renderLog() {
  const mgr = getManager();
  const list = qs('logList');
  const count = qs('countBadge');
  const typeFilter = (qs('typeFilter')?.value || '').trim();

  if (!list || !count) return;
  if (!mgr || !mgr.getNotificationLog) {
    list.innerHTML = '<div class="text-muted small">Gestionnaire de notifications non disponible.</div>';
    count.textContent = '0';
    return;
  }

  const all = mgr.getNotificationLog() || [];
  const items = typeFilter ? all.filter(x => (x.type || '') === typeFilter) : all;
  count.textContent = String(items.length);

  if (!items.length) {
    list.innerHTML = '<div class="text-muted small">Aucune notification.</div>';
    return;
  }

  list.innerHTML = items.map((it) => {
    const type = it.type || 'message';
    const unread = it.read ? '' : ' unread';
    const classes = `list-group-item log-item ${escapeHtml(type)}${unread}`;
    return `
      <button type="button" class="${classes}" data-id="${escapeHtml(it.id)}">
        <div class="d-flex justify-content-between align-items-start gap-2">
          <div>
            <div class="fw-semibold">${escapeHtml(it.title || '')}</div>
            <div class="text-muted small">${escapeHtml(it.body || '')}</div>
            <div class="text-muted small mono mt-1">${escapeHtml(type)} • ${escapeHtml(fmtTs(it.ts))}</div>
          </div>
          <div class="text-nowrap">
            ${it.read ? '<span class="badge text-bg-light">Lu</span>' : '<span class="badge text-bg-primary">Nouveau</span>'}
          </div>
        </div>
      </button>
    `;
  }).join('');

  list.querySelectorAll('[data-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      mgr.markLogEntryRead?.(id);
      renderLog();
    });
  });
}

function wireEvents() {
  qs('refreshBtn')?.addEventListener('click', () => {
    renderPermissions();
    renderSettings();
    renderLog();
  });

  qs('typeFilter')?.addEventListener('change', renderLog);

  qs('enableDesktop')?.addEventListener('change', (e) => updateSettingFromUI('enableDesktop', !!e.target.checked));
  qs('enableBubbles')?.addEventListener('change', (e) => updateSettingFromUI('enableBubbles', !!e.target.checked));
  qs('enableSounds')?.addEventListener('change', (e) => updateSettingFromUI('enableSounds', !!e.target.checked));
  qs('enableVibration')?.addEventListener('change', (e) => updateSettingFromUI('enableVibration', !!e.target.checked));

  qs('testMessageBtn')?.addEventListener('click', () => {
    const mgr = getManager();
    mgr?.testNotification?.('message');
    renderLog();
  });
  qs('testUrgentBtn')?.addEventListener('click', () => {
    const mgr = getManager();
    mgr?.testNotification?.('urgent');
    renderLog();
  });
  qs('testSystemBtn')?.addEventListener('click', () => {
    const mgr = getManager();
    mgr?.showSystemNotification?.('Test système', 'Ceci est une notification système de test', 'info');
    renderLog();
  });

  qs('markAllReadBtn')?.addEventListener('click', () => {
    const mgr = getManager();
    mgr?.markAllLogRead?.();
    renderLog();
  });

  qs('clearLogBtn')?.addEventListener('click', () => {
    const mgr = getManager();
    if (!mgr?.clearNotificationLog) return;
    if (!confirm('Vider le journal des notifications ?')) return;
    mgr.clearNotificationLog();
    renderLog();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  wireEvents();

  // Attendre une initialisation éventuelle du manager (DOMContentLoaded aussi côté module)
  setTimeout(() => {
    renderPermissions();
    renderSettings();
    renderLog();
  }, 50);
});

