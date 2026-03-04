// Outil de diagnostic pour les présences offline
console.log('🔍 Démarrage du diagnostic des présences offline...');

// Fonction pour vérifier l'état des bases de données IndexedDB
async function checkOfflineDatabases() {
    console.log('📊 Vérification des bases de données IndexedDB...');
    
    const databases = await indexedDB.databases();
    console.log('🗄️ Bases de données trouvées:', databases.map(db => ({ name: db.name, version: db.version })));
    
    // Vérifier chaque base de données
    for (const dbInfo of databases) {
        if (dbInfo.name.includes('CCRB') || dbInfo.name.includes('offline')) {
            try {
                const db = await new Promise((resolve, reject) => {
                    const request = indexedDB.open(dbInfo.name);
                    request.onsuccess = () => resolve(request.result);
                    request.onerror = () => reject(request.error);
                });
                
                console.log(`📋 Base de données: ${dbInfo.name}`);
                
                // Lister les stores
                const storeNames = Array.from(db.objectStoreNames);
                console.log(`  📁 Stores: ${storeNames.join(', ')}`);
                
                // Compter les éléments dans chaque store
                for (const storeName of storeNames) {
                    if (storeName.includes('presence') || storeName.includes('checkin')) {
                        const count = await new Promise((resolve, reject) => {
                            const transaction = db.transaction([storeName], 'readonly');
                            const store = transaction.objectStore(storeName);
                            const request = store.count();
                            request.onsuccess = () => resolve(request.result);
                            request.onerror = () => reject(request.error);
                        });
                        
                        console.log(`    📊 ${storeName}: ${count} éléments`);
                        
                        // Lister les 5 premiers éléments pour debug
                        if (count > 0) {
                            const items = await new Promise((resolve, reject) => {
                                const transaction = db.transaction([storeName], 'readonly');
                                const store = transaction.objectStore(storeName);
                                const request = store.getAll();
                                request.onsuccess = () => resolve(request.result.slice(0, 5));
                                request.onerror = () => reject(request.error);
                            });
                            
                            console.log(`    📝 Premiers éléments:`, items.map(item => ({
                                id: item.id,
                                synced: item.synced,
                                user_id: item.user_id,
                                date: item.date || item.checkin_time
                            })));
                        }
                    }
                }
                
                db.close();
            } catch (error) {
                console.error(`❌ Erreur base ${dbInfo.name}:`, error);
            }
        }
    }
}

// Fonction pour vérifier l'état de la synchronisation
async function checkSyncStatus() {
    console.log('🔄 Vérification du statut de synchronisation...');
    
    if (window.offlineManager) {
        try {
            // Vérifier les données non synchronisées
            const unsyncedPresence = await window.offlineManager.getOfflineData('presence', { synced: false });
            const unsyncedCheckins = await window.offlineManager.getOfflineData('checkins', { synced: false });
            const unsyncedMissions = await window.offlineManager.getOfflineData('missions', { synced: false });
            
            console.log('📊 Données non synchronisées:');
            console.log(`  📍 Presence: ${unsyncedPresence.length} éléments`);
            console.log(`  ✅ Checkins: ${unsyncedCheckins.length} éléments`);
            console.log(`  🎯 Missions: ${unsyncedMissions.length} éléments`);
            
            // Vérifier l'état de connexion
            console.log(`  🌐 En ligne: ${window.offlineManager.isOnline}`);
            console.log(`  🔄 Synchronisation en cours: ${window.offlineManager.syncInProgress}`);
            
            // Tenter une synchronisation manuelle
            if (unsyncedPresence.length > 0 || unsyncedCheckins.length > 0) {
                console.log('🚨 Données en attente de synchronisation!');
                console.log('⏰ Tentative de synchronisation manuelle...');
                
                try {
                    await window.offlineManager.syncPendingData();
                    console.log('✅ Synchronisation manuelle terminée');
                    
                    // Revérifier après synchronisation
                    const remainingPresence = await window.offlineManager.getOfflineData('presence', { synced: false });
                    const remainingCheckins = await window.offlineManager.getOfflineData('checkins', { synced: false });
                    
                    console.log('📊 Données restantes après synchronisation:');
                    console.log(`  📍 Presence: ${remainingPresence.length} éléments`);
                    console.log(`  ✅ Checkins: ${remainingCheckins.length} éléments`);
                } catch (syncError) {
                    console.error('❌ Erreur lors de la synchronisation manuelle:', syncError);
                }
            } else {
                console.log('✅ Aucune donnée en attente de synchronisation');
            }
            
        } catch (error) {
            console.error('❌ Erreur vérification synchronisation:', error);
        }
    } else {
        console.error('❌ window.offlineManager non disponible');
    }
}

// Fonction pour tester l'API de présence
async function testPresenceAPI() {
    console.log('🧪 Test de l\'API de présence...');
    
    try {
        const response = await fetch('/api/presence/test', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('jwt')}`
            }
        });
        
        console.log(`📨 Réponse API: ${response.status} ${response.statusText}`);
        
        if (response.ok) {
            const data = await response.json();
            console.log('📊 Données API:', data);
            console.log(`✅ Utilisateur ${data.user_id} a ${data.checkins_count} check-ins`);
        } else {
            console.error('❌ Erreur API:', response.status, response.statusText);
            const errorData = await response.json();
            console.error('📝 Détails erreur:', errorData);
        }
    } catch (error) {
        console.error('❌ Erreur test API:', error);
    }
}

// Fonction pour nettoyer les données corrompues
async function cleanupCorruptedData() {
    console.log('🧹 Nettoyage des données corrompues...');
    
    if (!window.offlineManager) {
        console.error('❌ offlineManager non disponible');
        return;
    }
    
    try {
        // Supprimer les données sans user_id
        const stores = ['presence', 'checkins', 'missions'];
        
        for (const storeName of stores) {
            const allData = await window.offlineManager.getOfflineData(storeName);
            const corruptedData = allData.filter(item => !item.user_id);
            
            if (corruptedData.length > 0) {
                console.log(`🗑️ Suppression de ${corruptedData.length} éléments corrompus dans ${storeName}`);
                
                for (const item of corruptedData) {
                    try {
                        await window.offlineManager.deleteOfflineData(storeName, item.id);
                    } catch (error) {
                        console.error(`❌ Erreur suppression élément ${item.id}:`, error);
                    }
                }
            }
        }
        
        console.log('✅ Nettoyage terminé');
    } catch (error) {
        console.error('❌ Erreur nettoyage:', error);
    }
}

// Exécuter le diagnostic complet
async function runFullDiagnostic() {
    console.log('🚀 Démarrage du diagnostic complet des présences offline...');
    console.log('=' .repeat(60));
    
    await checkOfflineDatabases();
    console.log('=' .repeat(60));
    
    await checkSyncStatus();
    console.log('=' .repeat(60));
    
    await testPresenceAPI();
    console.log('=' .repeat(60));
    
    await cleanupCorruptedData();
    console.log('=' .repeat(60));
    
    console.log('✅ Diagnostic complet terminé');
    console.log('💡 Recommandations:');
    console.log('  1. Vérifiez que les agents sont bien connectés');
    console.log('  2. Assurez-vous que les tokens JWT sont valides');
    console.log('  3. Vérifiez la connectivité réseau');
    console.log('  4. Redémarrez le service worker si nécessaire');
}

// Lancer le diagnostic
runFullDiagnostic();
