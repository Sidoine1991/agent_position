// Historique des présences - Presence CCR-B

function getAuthToken() {
  var keys = ['jwt', 'access_token', 'token', 'sb-access-token', 'sb:token'];
  var get = function (storage) {
    try {
      for (var i = 0; i < keys.length; i++) {
        var v = storage.getItem(keys[i]);
        if (v && typeof v === 'string' && v.trim().split('.').length >= 3) return v.trim();
      }
    } catch (e) {}
    return '';
  };
  var t = get(localStorage);
  if (t) return t;
  try {
    t = get(sessionStorage);
    if (t) return t;
  } catch (e) {}
  return '';
}

async function requireSession() {
  const token = getAuthToken();
  if (!token) {
    alert('Session absente. Veuillez vous connecter.');
    window.location.href = '/';
    return null;
  }
  return token;
}

function qs(id) {
  return document.getElementById(id);
}

function setStatus(text) {
  const el = qs('statusText');
  if (el) el.textContent = text;
}

function escapeHtml(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function toIsoDateTime(value) {
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value ?? '');
    return d.toLocaleString('fr-FR');
  } catch {
    return String(value ?? '');
  }
}

function buildCsv(rows) {
  const header = ['created_at', 'mission_id', 'mission_status', 'latitude', 'longitude', 'accuracy', 'note'];
  const lines = [header.join(',')];
  for (const r of rows) {
    const vals = [
      r.created_at ?? '',
      r.mission_id ?? '',
      r.mission_status ?? '',
      r.latitude ?? '',
      r.longitude ?? '',
      r.accuracy ?? '',
      (r.note ?? '').toString().replaceAll('"', '""')
    ];
    lines.push(vals.map(v => `"${String(v)}"`).join(','));
  }
  return lines.join('\n');
}

function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function fetchHistory() {
  const token = await requireSession();
  if (!token) return;

  const agentId = (qs('agentId')?.value || '').trim();
  const month = (qs('month')?.value || '').trim(); // YYYY-MM

  const params = new URLSearchParams();
  if (agentId) params.set('agent_id', agentId);
  if (month) params.set('month', `${month}-01`);

  setStatus('Chargement...');
  qs('exportCsvBtn').disabled = true;

  const url = `/api/presence/history${params.toString() ? `?${params.toString()}` : ''}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (res.status === 401) {
    alert('Session expirée. Veuillez vous reconnecter.');
    window.location.href = '/';
    return;
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Erreur API (${res.status}): ${text || res.statusText}`);
  }

  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

function renderRows(items) {
  const tbody = qs('rows');
  const badge = qs('countBadge');
  if (badge) badge.textContent = String(items.length);

  if (!tbody) return;
  if (!items.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-muted">Aucune donnée.</td></tr>`;
    return;
  }

  tbody.innerHTML = items.map((p) => {
    const gps = (p.latitude != null && p.longitude != null)
      ? `${Number(p.latitude).toFixed(6)}, ${Number(p.longitude).toFixed(6)}`
      : '';

    const mapLink = (p.latitude != null && p.longitude != null)
      ? `<a class="btn btn-sm btn-outline-primary" target="_blank" rel="noopener" href="/map.html?lat=${encodeURIComponent(p.latitude)}&lng=${encodeURIComponent(p.longitude)}">
           <i class="fas fa-map me-1"></i>Carte
         </a>`
      : `<span class="text-muted">—</span>`;

    return `
      <tr>
        <td class="text-nowrap">${escapeHtml(toIsoDateTime(p.created_at))}</td>
        <td class="text-nowrap">
          <div class="mono">${escapeHtml(p.mission_id || '')}</div>
          <div class="text-muted small">${escapeHtml(p.mission_status || '')}</div>
        </td>
        <td class="text-nowrap mono">${escapeHtml(gps)}</td>
        <td class="text-nowrap">${escapeHtml(p.accuracy ?? '')}</td>
        <td style="min-width: 220px;">${escapeHtml(p.note || '')}</td>
        <td class="text-end">${mapLink}</td>
      </tr>
    `;
  }).join('');
}

let lastRows = [];

async function loadAndRender() {
  try {
    const rows = await fetchHistory();
    if (!rows) return;
    lastRows = rows;
    renderRows(rows);
    qs('exportCsvBtn').disabled = rows.length === 0;
    setStatus(`Chargé (${rows.length}).`);
  } catch (e) {
    console.error(e);
    setStatus('Erreur.');
    alert(e.message || 'Erreur lors du chargement de l’historique.');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  qs('loadBtn')?.addEventListener('click', loadAndRender);
  qs('refreshBtn')?.addEventListener('click', loadAndRender);
  qs('exportCsvBtn')?.addEventListener('click', () => {
    const csv = buildCsv(lastRows);
    const name = `presence-history-${new Date().toISOString().slice(0, 10)}.csv`;
    downloadTextFile(name, csv, 'text/csv;charset=utf-8');
  });

  // Chargement initial
  loadAndRender();
});

