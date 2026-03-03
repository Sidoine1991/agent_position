/**
 * Système robuste de synchronisation hors ligne pour CCRB
 * Résout définitivement les problèmes de synchronisation des check-ins
 */

class RobustOfflineSync {
  constructor() {
    this.dbName = 'CCRB_OfflineSync';
    this.dbVersion = 2;
    this.db = null;
    this.isOnline = navigator.onLine;
    this.syncInProgress = false;
    this.retryQueue = [];
    this.maxRetries = 5;
    this.syncInterval = 30000; // 30 secondes
    
    this.init();
  }

  async init() {
    try {
      await this.initDB();
      this.setupEventListeners();
      this.startPeriodicSync();
      await this.migrateOldData();
      console.log('✅ Système de synchronisation robuste initialisé');
    } catch (error) {
      console.error('❌ Erreur initialisation sync robuste:', error);
    }
  }

  async initDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // Store pour les check-ins avec schéma amélioré
        if (!db.objectStoreNames.contains('checkins')) {
          const store = db.createObjectStore('checkins', { keyPath: 'id', autoIncrement: true });
          store.createIndex('user_id', 'user_id', { unique: false });
          store.createIndex('synced', 'synced', { unique: false });
          store.createIndex('created_at', 'created_at', { unique: false });
          store.createIndex('retry_count', 'retry_count', { unique: false });
        }

        // Store pour le suivi des erreurs
        if (!db.objectStoreNames.contains('sync_errors')) {
          const errorStore = db.createObjectStore('sync_errors', { keyPath: 'id', autoIncrement: true });
          errorStore.createIndex('checkin_id', 'checkin_id', { unique: false });
          errorStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        // Store pour les métadonnées de synchronisation
        if (!db.objectStoreNames.contains('sync_metadata')) {
          db.createObjectStore('sync_metadata', { keyPath: 'key' });
        }
      };
    });
  }

  setupEventListeners() {
    window.addEventListener('online', () => {
      this.isOnline = true;
      console.log('🌐 Connexion rétablie, démarrage synchronisation...');
      this.syncPendingData();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      console.log('📵 Mode hors ligne activé');
    });

    // Écouter les changements de visibilité pour synchroniser au retour
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.isOnline) {
        this.syncPendingData();
      }
    });
  }

  async saveCheckin(checkinData) {
    try {
      const checkin = {
        ...checkinData,
        synced: false,
        created_at: new Date().toISOString(),
        retry_count: 0,
        sync_status: 'pending'
      };

      const id = await this.addToStore('checkins', checkin);
      console.log(`✅ Check-in sauvegardé localement: ID ${id}`);
      
      // Tenter synchronisation immédiate si en ligne
      if (this.isOnline) {
        setTimeout(() => this.syncCheckin(id), 1000);
      }

      return id;
    } catch (error) {
      console.error('❌ Erreur sauvegarde check-in:', error);
      throw error;
    }
  }

  async addToStore(storeName, data) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.add(data);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async syncPendingData() {
    if (this.syncInProgress || !this.isOnline) return;

    this.syncInProgress = true;
    console.log('🔄 Démarrage synchronisation des données en attente...');

    try {
      const unsyncedCheckins = await this.getUnsyncedCheckins();
      console.log(`📊 ${unsyncedCheckins.length} check-ins à synchroniser`);

      for (const checkin of unsyncedCheckins) {
        await this.syncCheckin(checkin.id);
      }

      console.log('✅ Synchronisation terminée');
    } catch (error) {
      console.error('❌ Erreur synchronisation:', error);
    } finally {
      this.syncInProgress = false;
    }
  }

  async getUnsyncedCheckins() {
    // IMPORTANT:
    // - IndexedDB n'accepte pas les booléens comme clés d'index (DataError sur `index.getAll(false)`).
    // - On évite donc la requête par index booléen et on filtre en mémoire.
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['checkins'], 'readonly');
      const store = transaction.objectStore('checkins');
      const request = store.getAll();

      request.onsuccess = () => {
        const all = request.result || [];
        resolve(all.filter(c => c && c.synced === false));
      };
      request.onerror = () => reject(request.error);
    });
  }

  async syncCheckin(checkinId) {
    try {
      const checkin = await this.getCheckin(checkinId);
      if (!checkin || checkin.synced) return;

      console.log(`📤 Synchronisation check-in ${checkinId} (tentative ${checkin.retry_count + 1})`);

      // Préparer les données pour l'API
      const apiData = {
        lat: checkin.lat,
        lon: checkin.lon,
        type: checkin.type || 'checkin',
        accuracy: checkin.accuracy,
        note: checkin.note,
        photo_url: checkin.photo_url,
        start_time: checkin.timestamp || checkin.created_at,
        mission_id: checkin.mission_id,
        commune: checkin.commune,
        arrondissement: checkin.arrondissement,
        village: checkin.village,
        device_info: checkin.device_info
      };

      // Utiliser l'endpoint robuste de synchronisation
      const response = await fetch('/api/sync/offline-checkins', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('jwt') || localStorage.getItem('token')}`
        },
        body: JSON.stringify({ checkins: [apiData] })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      
      if (result.success && result.synced > 0) {
        await this.markAsSynced(checkinId);
        console.log(`✅ Check-in ${checkinId} synchronisé avec succès`);
        this.showSyncNotification('Succès', 'Check-in synchronisé', 'success');
      } else {
        throw new Error(result.message || 'Échec synchronisation');
      }

    } catch (error) {
      console.error(`❌ Erreur sync check-in ${checkinId}:`, error);
      await this.handleSyncError(checkinId, error);
    }
  }

  async getCheckin(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['checkins'], 'readonly');
      const store = transaction.objectStore('checkins');
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async markAsSynced(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['checkins'], 'readwrite');
      const store = transaction.objectStore('checkins');
      const getRequest = store.get(id);

      getRequest.onsuccess = () => {
        const checkin = getRequest.result;
        if (checkin) {
          checkin.synced = true;
          checkin.sync_status = 'completed';
          checkin.synced_at = new Date().toISOString();
          const updateRequest = store.put(checkin);
          updateRequest.onsuccess = () => resolve();
          updateRequest.onerror = () => reject(updateRequest.error);
        } else {
          resolve();
        }
      };
      getRequest.onerror = () => reject(getRequest.error);
    });
  }

  async handleSyncError(checkinId, error) {
    try {
      // Incrémenter le compteur de tentatives
      const checkin = await this.getCheckin(checkinId);
      if (!checkin) return;

      checkin.retry_count = (checkin.retry_count || 0) + 1;
      checkin.last_error = error.message;
      checkin.last_error_at = new Date().toISOString();

      if (checkin.retry_count >= this.maxRetries) {
        checkin.sync_status = 'failed';
        console.error(`❌ Check-in ${checkinId} abandonné après ${this.maxRetries} tentatives`);
        this.showSyncNotification('Erreur', 'Échec synchronisation après plusieurs tentatives', 'error');
        
        // Logger l'erreur pour diagnostic
        await this.logSyncError(checkinId, error);
      } else {
        checkin.sync_status = 'retrying';
        console.log(`⏳ Check-in ${checkinId} sera retenté (${checkin.retry_count}/${this.maxRetries})`);
        
        // Programmer un retry avec délai exponentiel
        const delay = Math.min(1000 * Math.pow(2, checkin.retry_count), 30000);
        setTimeout(() => this.syncCheckin(checkinId), delay);
      }

      // Mettre à jour le check-in
      await this.updateCheckin(checkinId, checkin);

    } catch (updateError) {
      console.error('❌ Erreur mise à jour statut sync:', updateError);
    }
  }

  async updateCheckin(id, data) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['checkins'], 'readwrite');
      const store = transaction.objectStore('checkins');
      const request = store.put(data);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async logSyncError(checkinId, error) {
    const errorLog = {
      checkin_id: checkinId,
      error_message: error.message,
      error_stack: error.stack,
      timestamp: new Date().toISOString(),
      user_agent: navigator.userAgent,
      online_status: navigator.onLine
    };

    await this.addToStore('sync_errors', errorLog);
  }

  startPeriodicSync() {
    setInterval(() => {
      if (this.isOnline && !this.syncInProgress) {
        this.syncPendingData();
      }
    }, this.syncInterval);
  }

  async migrateOldData() {
    try {
      // Vérifier s'il y a des données dans l'ancienne base
      const oldDbNames = ['CCRB_Offline', 'offlineDB'];
      
      for (const oldDbName of oldDbNames) {
        try {
          const oldDb = await this.openOldDB(oldDbName);
          if (oldDb) {
            await this.migrateCheckinsFromOldDB(oldDb);
            oldDb.close();
          }
        } catch (e) {
          console.log(`ℹ️ Pas d'ancienne base ${oldDbName} ou migration non nécessaire`);
        }
      }
    } catch (error) {
      console.error('❌ Erreur migration anciennes données:', error);
    }
  }

  async openOldDB(dbName) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
      request.onupgradeneeded = () => reject(new Error('DB does not exist'));
    });
  }

  async migrateCheckinsFromOldDB(oldDb) {
    if (!oldDb.objectStoreNames.contains('checkins')) return;

    const transaction = oldDb.transaction(['checkins'], 'readonly');
    const store = transaction.objectStore('checkins');
    const checkins = await new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });

    console.log(`🔄 Migration de ${checkins.length} check-ins depuis l'ancienne base`);

    for (const checkin of checkins) {
      if (!checkin.synced) {
        await this.saveCheckin({
          lat: checkin.lat,
          lon: checkin.lon,
          type: checkin.type,
          accuracy: checkin.accuracy,
          note: checkin.note,
          photo_url: checkin.photo_url,
          timestamp: checkin.timestamp || checkin.created_at,
          mission_id: checkin.mission_id,
          commune: checkin.commune,
          arrondissement: checkin.arrondissement,
          village: checkin.village,
          device_info: checkin.device_info
        });
      }
    }
  }

  showSyncNotification(title, message, type = 'info') {
    // Utiliser le système de notification existant si disponible
    if (typeof showNotification === 'function') {
      showNotification(`${title}: ${message}`, type);
    } else if (window.gpsManager && window.gpsManager.showNotification) {
      window.gpsManager.showNotification(title, message, type);
    } else {
      console.log(`${title}: ${message}`);
    }
  }

  // Méthodes utilitaires pour le diagnostic
  async getSyncStatus() {
    const unsynced = await this.getUnsyncedCheckins();
    const errors = await this.getSyncErrors();
    
    return {
      isOnline: this.isOnline,
      syncInProgress: this.syncInProgress,
      unsyncedCount: unsynced.length,
      errorCount: errors.length,
      lastSync: await this.getLastSyncTime()
    };
  }

  async getSyncErrors() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['sync_errors'], 'readonly');
      const store = transaction.objectStore('sync_errors');
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async getLastSyncTime() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['sync_metadata'], 'readonly');
      const store = transaction.objectStore('sync_metadata');
      const request = store.get('last_sync');

      request.onsuccess = () => {
        const result = request.result;
        resolve(result ? result.value : null);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async forceSync() {
    if (!this.isOnline) {
      this.showSyncNotification('Erreur', 'Pas de connexion Internet', 'error');
      return false;
    }

    await this.syncPendingData();
    return true;
  }
}

// Initialiser le système robuste
window.robustOfflineSync = new RobustOfflineSync();

// Fonctions globales pour compatibilité
window.saveCheckinOffline = async (checkinData) => {
  return window.robustOfflineSync.saveCheckin(checkinData);
};

window.forceOfflineSync = async () => {
  return window.robustOfflineSync.forceSync();
};

window.getOfflineSyncStatus = async () => {
  return window.robustOfflineSync.getSyncStatus();
};

console.log('✅ Système de synchronisation robuste chargé');
