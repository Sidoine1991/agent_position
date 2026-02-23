/**
 * Outil de diagnostic pour la synchronisation hors ligne
 * Permet aux agents et administrateurs de vérifier l'état de la synchronisation
 */

class SyncDiagnosticTool {
  constructor() {
    this.diagnosticResults = {};
  }

  async runFullDiagnostic() {
    console.log('🔍 Démarrage du diagnostic complet de synchronisation...');
    
    const results = {
      timestamp: new Date().toISOString(),
      tests: []
    };

    // Test 1: Vérification de la connexion
    results.tests.push(await this.testConnectivity());
    
    // Test 2: Vérification de l'authentification
    results.tests.push(await this.testAuthentication());
    
    // Test 3: Vérification des bases IndexedDB
    results.tests.push(await this.testIndexedDB());
    
    // Test 4: Vérification des données en attente
    results.tests.push(await this.testPendingData());
    
    // Test 5: Test de l'endpoint de synchronisation
    results.tests.push(await this.testSyncEndpoint());
    
    // Test 6: Vérification des erreurs récentes
    results.tests.push(await this.testRecentErrors());

    this.diagnosticResults = results;
    this.displayResults(results);
    
    return results;
  }

  async testConnectivity() {
    const test = {
      name: 'Test de connexion Internet',
      status: 'pending',
      details: {}
    };

    try {
      // Test de connexion basique
      const online = navigator.onLine;
      test.details.navigatorOnline = online;

      // Test de connexion réelle
      const startTime = Date.now();
      const response = await fetch('/api/health', { 
        method: 'HEAD',
        cache: 'no-cache'
      });
      const endTime = Date.now();

      test.details.serverResponse = response.ok;
      test.details.responseTime = endTime - startTime;
      test.details.httpStatus = response.status;

      if (online && response.ok) {
        test.status = 'success';
        test.message = 'Connexion Internet OK';
      } else {
        test.status = 'error';
        test.message = online ? 'Serveur inaccessible' : 'Pas de connexion Internet';
      }
    } catch (error) {
      test.status = 'error';
      test.message = `Erreur de connexion: ${error.message}`;
      test.details.error = error.message;
    }

    return test;
  }

  async testAuthentication() {
    const test = {
      name: 'Test d\'authentification',
      status: 'pending',
      details: {}
    };

    try {
      // Vérifier les tokens
      const jwt = localStorage.getItem('jwt');
      const token = localStorage.getItem('token');
      
      test.details.hasJwt = !!jwt;
      test.details.hasToken = !!token;
      test.details.jwtLength = jwt ? jwt.length : 0;
      test.details.tokenLength = token ? token.length : 0;

      if (!jwt && !token) {
        test.status = 'error';
        test.message = 'Aucun token d\'authentification trouvé';
        return test;
      }

      // Tester la validité du token
      const response = await fetch('/api/me', {
        headers: {
          'Authorization': `Bearer ${jwt || token}`
        }
      });

      test.details.authResponse = response.ok;
      test.details.authStatus = response.status;

      if (response.ok) {
        const userData = await response.json();
        test.details.userName = userData.name || userData.email;
        test.status = 'success';
        test.message = 'Authentification valide';
      } else {
        test.status = 'error';
        test.message = 'Token invalide ou expiré';
      }
    } catch (error) {
      test.status = 'error';
      test.message = `Erreur authentification: ${error.message}`;
      test.details.error = error.message;
    }

    return test;
  }

  async testIndexedDB() {
    const test = {
      name: 'Test des bases IndexedDB',
      status: 'pending',
      details: {}
    };

    try {
      const dbNames = ['CCRB_OfflineSync', 'CCRB_Offline', 'offlineDB'];
      const dbStatus = [];

      for (const dbName of dbNames) {
        try {
          const db = await this.openDB(dbName);
          const storeNames = Array.from(db.objectStoreNames);
          
          dbStatus.push({
            name: dbName,
            accessible: true,
            stores: storeNames,
            version: db.version
          });
          
          db.close();
        } catch (error) {
          dbStatus.push({
            name: dbName,
            accessible: false,
            error: error.message
          });
        }
      }

      test.details.databases = dbStatus;

      const accessibleDBs = dbStatus.filter(db => db.accessible);
      if (accessibleDBs.length > 0) {
        test.status = 'success';
        test.message = `${accessibleDBs.length} base(s) accessible(s)`;
      } else {
        test.status = 'error';
        test.message = 'Aucune base IndexedDB accessible';
      }
    } catch (error) {
      test.status = 'error';
      test.message = `Erreur IndexedDB: ${error.message}`;
      test.details.error = error.message;
    }

    return test;
  }

  async openDB(dbName) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
      request.onupgradeneeded = () => reject(new Error('DB does not exist'));
    });
  }

  async testPendingData() {
    const test = {
      name: 'Test des données en attente',
      status: 'pending',
      details: {}
    };

    try {
      let totalPending = 0;
      const pendingByStore = {};

      // Vérifier les différentes bases
      const dbChecks = [
        { name: 'CCRB_OfflineSync', stores: ['checkins'] },
        { name: 'CCRB_Offline', stores: ['checkins', 'presence', 'missions'] },
        { name: 'offlineDB', stores: ['checkins'] }
      ];

      for (const dbCheck of dbChecks) {
        try {
          const db = await this.openDB(dbCheck.name);
          
          for (const storeName of dbCheck.stores) {
            if (db.objectStoreNames.contains(storeName)) {
              const count = await this.countUnsynced(db, storeName);
              if (count > 0) {
                pendingByStore[`${dbCheck.name}.${storeName}`] = count;
                totalPending += count;
              }
            }
          }
          
          db.close();
        } catch (error) {
          console.warn(`Impossible de vérifier ${dbCheck.name}:`, error.message);
        }
      }

      test.details.pendingByStore = pendingByStore;
      test.details.totalPending = totalPending;

      if (totalPending === 0) {
        test.status = 'success';
        test.message = 'Aucune donnée en attente';
      } else {
        test.status = 'warning';
        test.message = `${totalPending} élément(s) en attente de synchronisation`;
      }
    } catch (error) {
      test.status = 'error';
      test.message = `Erreur vérification données: ${error.message}`;
      test.details.error = error.message;
    }

    return test;
  }

  async countUnsynced(db, storeName) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      
      try {
        const index = store.index('synced');
        const request = index.count(false);
        
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => {
          // Fallback: compter tous les éléments si l'index n'existe pas
          const allRequest = store.getAll();
          allRequest.onsuccess = () => {
            const all = allRequest.result || [];
            const unsynced = all.filter(item => !item.synced);
            resolve(unsynced.length);
          };
          allRequest.onerror = () => reject(allRequest.error);
        };
      } catch (error) {
        // Pas d'index synced, compter manuellement
        const allRequest = store.getAll();
        allRequest.onsuccess = () => {
          const all = allRequest.result || [];
          const unsynced = all.filter(item => !item.synced);
          resolve(unsynced.length);
        };
        allRequest.onerror = () => reject(allRequest.error);
      }
    });
  }

  async testSyncEndpoint() {
    const test = {
      name: 'Test de l\'endpoint de synchronisation',
      status: 'pending',
      details: {}
    };

    try {
      const jwt = localStorage.getItem('jwt') || localStorage.getItem('token');
      
      if (!jwt) {
        test.status = 'error';
        test.message = 'Pas de token pour tester l\'endpoint';
        return test;
      }

      // Tester avec une requête vide
      const startTime = Date.now();
      const response = await fetch('/api/sync/offline-checkins', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${jwt}`
        },
        body: JSON.stringify({ checkins: [] })
      });
      const endTime = Date.now();

      test.details.responseTime = endTime - startTime;
      test.details.httpStatus = response.status;
      test.details.responseOk = response.ok;

      if (response.ok) {
        const result = await response.json();
        test.details.serverMessage = result.message;
        test.status = 'success';
        test.message = 'Endpoint de synchronisation fonctionnel';
      } else {
        test.status = 'error';
        test.message = `Endpoint inaccessible (HTTP ${response.status})`;
        
        try {
          const errorResult = await response.json();
          test.details.serverError = errorResult.message || errorResult.error;
        } catch (e) {
          test.details.serverError = 'Réponse non JSON';
        }
      }
    } catch (error) {
      test.status = 'error';
      test.message = `Erreur endpoint: ${error.message}`;
      test.details.error = error.message;
    }

    return test;
  }

  async testRecentErrors() {
    const test = {
      name: 'Test des erreurs récentes',
      status: 'pending',
      details: {}
    };

    try {
      let totalErrors = 0;
      const recentErrors = [];

      // Vérifier les erreurs dans les différentes bases
      const dbChecks = [
        { name: 'CCRB_OfflineSync', store: 'sync_errors' },
        { name: 'CCRB_Offline', store: 'sync_errors' }
      ];

      for (const dbCheck of dbChecks) {
        try {
          const db = await this.openDB(dbCheck.name);
          
          if (db.objectStoreNames.contains(dbCheck.store)) {
            const errors = await this.getRecentErrors(db, dbCheck.store);
            recentErrors.push(...errors);
          }
          
          db.close();
        } catch (error) {
          console.warn(`Impossible de vérifier les erreurs dans ${dbCheck.name}:`, error.message);
        }
      }

      // Filtrer les erreurs des dernières 24h
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const recentErrors24h = recentErrors.filter(error => 
        new Date(error.timestamp) > oneDayAgo
      );

      test.details.totalErrors = recentErrors.length;
      test.details.recentErrors24h = recentErrors24h.length;
      test.details.errorTypes = this.categorizeErrors(recentErrors24h);

      if (recentErrors24h.length === 0) {
        test.status = 'success';
        test.message = 'Aucune erreur récente';
      } else if (recentErrors24h.length < 5) {
        test.status = 'warning';
        test.message = `${recentErrors24h.length} erreur(s) récente(s)`;
      } else {
        test.status = 'error';
        test.message = `${recentErrors24h.length} erreurs récentes - Problème potentiel`;
      }
    } catch (error) {
      test.status = 'error';
      test.message = `Erreur vérification erreurs: ${error.message}`;
      test.details.error = error.message;
    }

    return test;
  }

  async getRecentErrors(db, storeName) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  categorizeErrors(errors) {
    const categories = {};
    
    errors.forEach(error => {
      const message = error.error_message || 'Unknown error';
      let category = 'Autre';
      
      if (message.includes('network') || message.includes('fetch')) {
        category = 'Réseau';
      } else if (message.includes('auth') || message.includes('token')) {
        category = 'Authentification';
      } else if (message.includes('timeout')) {
        category = 'Timeout';
      } else if (message.includes('coordinate') || message.includes('GPS')) {
        category = 'GPS';
      }
      
      categories[category] = (categories[category] || 0) + 1;
    });
    
    return categories;
  }

  displayResults(results) {
    console.group('📊 Résultats du diagnostic de synchronisation');
    console.log('Timestamp:', results.timestamp);
    console.log('Tests:', results.tests);
    
    const successCount = results.tests.filter(t => t.status === 'success').length;
    const warningCount = results.tests.filter(t => t.status === 'warning').length;
    const errorCount = results.tests.filter(t => t.status === 'error').length;
    
    console.log(`Résumé: ${successCount} succès, ${warningCount} avertissements, ${errorCount} erreurs`);
    
    results.tests.forEach(test => {
      const icon = test.status === 'success' ? '✅' : test.status === 'warning' ? '⚠️' : '❌';
      console.log(`${icon} ${test.name}: ${test.message}`);
      if (Object.keys(test.details).length > 0) {
        console.log('  Détails:', test.details);
      }
    });
    
    console.groupEnd();

    // Afficher une notification résumée
    const summaryMessage = `Diagnostic: ${successCount} OK, ${warningCount} ⚠️, ${errorCount} ❌`;
    if (errorCount > 0) {
      this.showNotification('Diagnostic', summaryMessage, 'error');
    } else if (warningCount > 0) {
      this.showNotification('Diagnostic', summaryMessage, 'warning');
    } else {
      this.showNotification('Diagnostic', summaryMessage, 'success');
    }
  }

  showNotification(title, message, type = 'info') {
    if (typeof showNotification === 'function') {
      showNotification(`${title}: ${message}`, type);
    } else if (window.gpsManager && window.gpsManager.showNotification) {
      window.gpsManager.showNotification(title, message, type);
    } else {
      console.log(`${title}: ${message}`);
    }
  }

  generateReport() {
    if (!this.diagnosticResults.tests) {
      return 'Aucun résultat de diagnostic disponible';
    }

    let report = `# Rapport de diagnostic de synchronisation\n`;
    report += `Généré le: ${new Date(this.diagnosticResults.timestamp).toLocaleString()}\n\n`;

    this.diagnosticResults.tests.forEach(test => {
      const status = test.status === 'success' ? '✅' : test.status === 'warning' ? '⚠️' : '❌';
      report += `## ${status} ${test.name}\n`;
      report += `**Statut:** ${test.message}\n\n`;
      
      if (Object.keys(test.details).length > 0) {
        report += `**Détails:**\n`;
        Object.entries(test.details).forEach(([key, value]) => {
          report += `- ${key}: ${JSON.stringify(value)}\n`;
        });
        report += '\n';
      }
    });

    return report;
  }

  async downloadReport() {
    const report = this.generateReport();
    const blob = new Blob([report], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `sync-diagnostic-${new Date().toISOString().split('T')[0]}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}

// Créer l'instance globale
window.syncDiagnostic = new SyncDiagnosticTool();

// Fonctions globales pour faciliter l'utilisation
window.runSyncDiagnostic = () => window.syncDiagnostic.runFullDiagnostic();
window.downloadSyncReport = () => window.syncDiagnostic.downloadReport();

console.log('🔧 Outil de diagnostic de synchronisation chargé');
