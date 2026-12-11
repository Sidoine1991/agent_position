/**
 * Script d'intégration du système robuste de synchronisation
 * À inclure dans les pages web (app.js, agent-dashboard.html, etc.)
 */

// Fonction pour intégrer le système robuste dans les pages existantes
function integrateRobustSync() {
  // Attendre que le DOM soit chargé
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', integrateRobustSync);
    return;
  }

  console.log('🔧 Intégration du système de synchronisation robuste...');

  // Remplacer les fonctions existantes par les nouvelles versions robustes
  if (window.startMission) {
    const originalStartMission = window.startMission;
    window.startMission = async function(...args) {
      try {
        return await originalStartMission.apply(this, args);
      } catch (error) {
        console.warn('🔄 Capture du début de mission pour sync hors ligne:', error);
        
        // Extraire les données de localisation et les sauvegarder
        try {
          const coords = await getCurrentPosition();
          const checkinData = {
            lat: coords.latitude,
            lon: coords.longitude,
            accuracy: coords.accuracy,
            type: 'mission_start',
            note: document.getElementById('note')?.value || 'Début de mission',
            timestamp: new Date().toISOString(),
            device_info: {
              userAgent: navigator.userAgent,
              platform: navigator.platform,
              timestamp: new Date().toISOString()
            }
          };

          // Sauvegarder avec le système robuste
          if (window.saveCheckinOffline) {
            await window.saveCheckinOffline(checkinData);
            showNotification('Mission démarrée hors ligne', 'Synchronisation automatique dès la reconnexion', 'info');
          }
        } catch (syncError) {
          console.error('❌ Erreur sauvegarde hors ligne:', syncError);
        }
        
        throw error;
      }
    };
  }

  // Intercepter les erreurs réseau et les sauvegarder automatiquement
  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    try {
      return await originalFetch.apply(this, args);
    } catch (error) {
      // Si c'est une erreur réseau et que c'est un check-in
      if (error.name === 'TypeError' && args[0] && args[0].includes && args[0].includes('checkin')) {
        console.warn('🔄 Erreur réseau détectée, tentative de récupération des données...');
        
        // Essayer de récupérer les données du corps de la requête
        try {
          if (args[1] && args[1].body) {
            if (args[1].body instanceof FormData) {
              const formData = {};
              for (let [key, value] of args[1].body.entries()) {
                formData[key] = value;
              }
              
              if (formData.lat && formData.lon) {
                const checkinData = {
                  lat: parseFloat(formData.lat),
                  lon: parseFloat(formData.lon),
                  accuracy: formData.accuracy ? parseFloat(formData.accuracy) : null,
                  note: formData.note || null,
                  type: 'checkin',
                  timestamp: new Date().toISOString(),
                  commune: formData.commune || null,
                  arrondissement: formData.arrondissement || null,
                  village: formData.village || null
                };

                if (window.saveCheckinOffline) {
                  await window.saveCheckinOffline(checkinData);
                  showNotification('Check-in sauvegardé hors ligne', 'Synchronisation automatique en cours', 'success');
                  return new Response(JSON.stringify({ 
                    success: true, 
                    message: 'Check-in sauvegardé hors ligne',
                    offline: true 
                  }), {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' }
                  });
                }
              }
            }
          }
        } catch (recoveryError) {
          console.error('❌ Erreur récupération données:', recoveryError);
        }
      }
      
      throw error;
    }
  };

  // Ajouter un bouton de synchronisation forcée dans l'interface
  function addSyncButton() {
    const existingButton = document.getElementById('force-sync-btn');
    if (existingButton) return;

    const syncButton = document.createElement('button');
    syncButton.id = 'force-sync-btn';
    syncButton.className = 'btn btn-sm btn-outline-primary';
    syncButton.innerHTML = '🔄 Sync';
    syncButton.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      z-index: 9999;
      border-radius: 20px;
      padding: 5px 10px;
      font-size: 12px;
    `;

    syncButton.addEventListener('click', async () => {
      syncButton.disabled = true;
      syncButton.innerHTML = '⏳ Sync...';
      
      try {
        const result = await window.forceOfflineSync();
        if (result) {
          syncButton.innerHTML = '✅ Sync OK';
          setTimeout(() => {
            syncButton.innerHTML = '🔄 Sync';
            syncButton.disabled = false;
          }, 2000);
        } else {
          syncButton.innerHTML = '❌ Erreur';
          setTimeout(() => {
            syncButton.innerHTML = '🔄 Sync';
            syncButton.disabled = false;
          }, 2000);
        }
      } catch (error) {
        console.error('Erreur sync forcée:', error);
        syncButton.innerHTML = '❌ Erreur';
        setTimeout(() => {
          syncButton.innerHTML = '🔄 Sync';
          syncButton.disabled = false;
        }, 2000);
      }
    });

    document.body.appendChild(syncButton);
  }

  // Ajouter un indicateur de statut de synchronisation
  function addSyncStatusIndicator() {
    const existingIndicator = document.getElementById('sync-status-indicator');
    if (existingIndicator) return;

    const indicator = document.createElement('div');
    indicator.id = 'sync-status-indicator';
    indicator.style.cssText = `
      position: fixed;
      top: 50px;
      right: 10px;
      z-index: 9999;
      background: white;
      border: 1px solid #ddd;
      border-radius: 5px;
      padding: 5px 10px;
      font-size: 11px;
      box-shadow: 0 2px 5px rgba(0,0,0,0.2);
      max-width: 200px;
    `;

    updateSyncStatus(indicator);
    setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      updateSyncStatus(indicator);
    }, 60 * 1000);

    document.body.appendChild(indicator);
  }

  async function updateSyncStatus(indicator) {
    try {
      const status = await window.getOfflineSyncStatus();
      let statusText = `📊 ${status.unsyncedCount} en attente`;
      let statusColor = '#28a745';

      if (!status.isOnline) {
        statusText = '📵 Hors ligne';
        statusColor = '#dc3545';
      } else if (status.syncInProgress) {
        statusText = '🔄 Synchronisation...';
        statusColor = '#ffc107';
      } else if (status.errorCount > 0) {
        statusText = `⚠️ ${status.errorCount} erreurs`;
        statusColor = '#fd7e14';
      }

      indicator.innerHTML = `
        <div style="color: ${statusColor}; font-weight: bold;">
          ${statusText}
        </div>
        <div style="font-size: 10px; color: #666;">
          Dernière sync: ${status.lastSync ? new Date(status.lastSync).toLocaleTimeString() : 'Jamais'}
        </div>
      `;
    } catch (error) {
      indicator.innerHTML = '<div style="color: #dc3545;">❌ Erreur statut</div>';
    }
  }

  // Initialiser les éléments d'interface
  addSyncButton();
  addSyncStatusIndicator();

  // Afficher un résumé au chargement
  setTimeout(async () => {
    try {
      const status = await window.getOfflineSyncStatus();
      if (status.unsyncedCount > 0) {
        showNotification(
          'Synchronisation requise', 
          `${status.unsyncedCount} check-in(s) en attente de synchronisation`,
          'info'
        );
      }
    } catch (error) {
      console.log('Impossible de vérifier le statut de synchronisation');
    }
  }, 2000);

  console.log('✅ Intégration du système robuste terminée');
}

// Fonction helper pour obtenir la position actuelle
function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Géolocalisation non supportée'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      position => resolve(position.coords),
      error => reject(error),
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000
      }
    );
  });
}

// Démarrer l'intégration
integrateRobustSync();

// Exporter pour utilisation dans d'autres scripts
window.integrateRobustSync = integrateRobustSync;
