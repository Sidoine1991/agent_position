// Diagnostic spécifique pour l'état des missions et check-ins
console.log('🔍 Diagnostic de l\'état des missions et check-ins...');

// Fonction pour vérifier les missions de l'utilisateur
async function checkUserMissions() {
    console.log('📊 Vérification des missions de l\'utilisateur...');
    
    try {
        const userId = getCurrentUserId();
        if (!userId) {
            console.error('❌ Impossible de récupérer l\'ID utilisateur');
            return;
        }
        
        console.log(`👤 ID utilisateur: ${userId}`);
        
        // Vérifier les missions actives
        const response = await fetch('/api/missions/mine', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('jwt')}`
            }
        });
        
        console.log(`📨 Réponse missions: ${response.status} ${response.statusText}`);
        
        if (response.ok) {
            const data = await response.json();
            console.log('📊 Données missions:', data);
            
            if (data.success && data.data) {
                const missions = data.data;
                console.log(`📋 Nombre de missions: ${missions.length}`);
                
                missions.forEach((mission, index) => {
                    console.log(`🎯 Mission ${index + 1}:`, {
                        id: mission.id,
                        status: mission.status,
                        date_start: mission.date_start,
                        date_end: mission.date_end,
                        lat: mission.lat,
                        lon: mission.lon,
                        precision: mission.precision || 'Non spécifiée'
                    });
                });
                
                // Vérifier les missions actives
                const activeMissions = missions.filter(m => m.status === 'active');
                console.log(`🔄 Missions actives: ${activeMissions.length}`);
                
                if (activeMissions.length > 0) {
                    console.log('⚠️ Attention: Il y a des missions actives non terminées');
                }
                
            } else {
                console.warn('⚠️ Aucune mission trouvée ou format invalide');
            }
        } else {
            console.error('❌ Erreur récupération missions:', response.status);
            const errorData = await response.json();
            console.error('📝 Détails erreur:', errorData);
        }
        
    } catch (error) {
        console.error('❌ Erreur checkUserMissions:', error);
    }
}

// Fonction pour vérifier les check-ins de l'utilisateur
async function checkUserCheckins() {
    console.log('📊 Vérification des check-ins de l\'utilisateur...');
    
    try {
        const userId = getCurrentUserId();
        if (!userId) {
            console.error('❌ Impossible de récupérer l\'ID utilisateur');
            return;
        }
        
        // Vérifier les check-ins récents
        const response = await fetch('/api/checkins/mine', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('jwt')}`
            }
        });
        
        console.log(`📨 Réponse checkins: ${response.status} ${response.statusText}`);
        
        if (response.ok) {
            const data = await response.json();
            console.log('📊 Données check-ins:', data);
            
            if (data.success && data.items) {
                const checkins = data.items;
                console.log(`📋 Nombre de check-ins: ${checkins.length}`);
                
                checkins.forEach((checkin, index) => {
                    console.log(`✅ Check-in ${index + 1}:`, {
                        id: checkin.id,
                        mission_id: checkin.mission_id,
                        created_at: checkin.created_at,
                        lat: checkin.lat,
                        lon: checkin.lon,
                        note: checkin.note,
                        photo_url: checkin.photo_url ? 'Présente' : 'Absente'
                    });
                });
                
                // Vérifier les check-ins des dernières 24h
                const now = new Date();
                const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
                const recentCheckins = checkins.filter(c => new Date(c.created_at) > last24h);
                console.log(`🕐 Check-ins des 24 dernières heures: ${recentCheckins.length}`);
                
            } else {
                console.warn('⚠️ Aucun check-in trouvé ou format invalide');
            }
        } else {
            console.error('❌ Erreur récupération check-ins:', response.status);
            const errorData = await response.json();
            console.error('📝 Détails erreur:', errorData);
        }
        
    } catch (error) {
        console.error('❌ Erreur checkUserCheckins:', error);
    }
}

// Fonction pour vérifier l'état de synchronisation
async function checkSyncStatus() {
    console.log('🔄 Vérification de l\'état de synchronisation...');
    
    try {
        // Vérifier les données offline
        if (window.offlineManager) {
            const unsyncedPresence = await window.offlineManager.getOfflineData('presence', { synced: false });
            const unsyncedCheckins = await window.offlineManager.getOfflineData('checkins', { synced: false });
            const unsyncedMissions = await window.offlineManager.getOfflineData('missions', { synced: false });
            
            console.log('📊 Données non synchronisées:');
            console.log(`  📍 Presence: ${unsyncedPresence.length} éléments`);
            console.log(`  ✅ Checkins: ${unsyncedCheckins.length} éléments`);
            console.log(`  🎯 Missions: ${unsyncedMissions.length} éléments`);
            
            // Afficher les détails des données non synchronisées
            if (unsyncedCheckins.length > 0) {
                console.log('📝 Détails des check-ins non synchronisés:');
                unsyncedCheckins.forEach((checkin, index) => {
                    console.log(`  🔄 Check-in ${index + 1}:`, {
                        id: checkin.id,
                        mission_id: checkin.mission_id,
                        created_at: checkin.created_at,
                        synced: checkin.synced
                    });
                });
            }
            
            if (unsyncedMissions.length > 0) {
                console.log('📝 Détails des missions non synchronisées:');
                unsyncedMissions.forEach((mission, index) => {
                    console.log(`  🔄 Mission ${index + 1}:`, {
                        id: mission.id,
                        status: mission.status,
                        date_start: mission.date_start,
                        synced: mission.synced
                    });
                });
            }
            
        } else {
            console.warn('⚠️ window.offlineManager non disponible');
        }
        
    } catch (error) {
        console.error('❌ Erreur checkSyncStatus:', error);
    }
}

// Fonction pour vérifier l'affichage dans l'interface
function checkUIStatus() {
    console.log('🖥️ Vérification de l\'affichage dans l\'interface...');
    
    // Vérifier les éléments UI qui montrent le statut
    const statusElements = document.querySelectorAll('[class*="status"], [class*="offline"], [class*="online"], [id*="status"]');
    console.log(`📋 Éléments de statut trouvés: ${statusElements.length}`);
    
    statusElements.forEach((element, index) => {
        const details = {
            tagName: element.tagName,
            className: element.className,
            id: element.id,
            textContent: element.textContent?.substring(0, 100),
            innerHTML: element.innerHTML?.substring(0, 200)
        };
        console.log(`🖼️ Élément ${index + 1}:`);
        console.log(`   Tag: ${details.tagName}`);
        console.log(`   Class: ${details.className}`);
        console.log(`   ID: ${details.id}`);
        console.log(`   Text: "${details.textContent}"`);
        console.log(`   HTML: "${details.innerHTML}"`);
        console.log('---');
    });
    
    // Vérifier spécifiquement les éléments qui pourraient montrer "offline"
    const offlineElements = Array.from(document.querySelectorAll('*')).filter(el => 
        el.textContent && el.textContent.toLowerCase().includes('offline')
    );
    
    console.log(`⚠️ Éléments contenant "offline": ${offlineElements.length}`);
    offlineElements.forEach((element, index) => {
        const details = {
            tagName: element.tagName,
            className: element.className,
            id: element.id,
            textContent: element.textContent?.substring(0, 100),
            innerHTML: element.innerHTML?.substring(0, 200)
        };
        console.log(`🚨 Offline ${index + 1}:`);
        console.log(`   Tag: ${details.tagName}`);
        console.log(`   Class: ${details.className}`);
        console.log(`   ID: ${details.id}`);
        console.log(`   Text: "${details.textContent}"`);
        console.log(`   HTML: "${details.innerHTML}"`);
        
        // Afficher aussi le parent pour plus de contexte
        if (element.parentElement) {
            console.log(`   📍 Parent:`);
            console.log(`     Tag: ${element.parentElement.tagName}`);
            console.log(`     Class: ${element.parentElement.className}`);
            console.log(`     ID: ${element.parentElement.id}`);
            console.log(`     Text: "${element.parentElement.textContent?.substring(0, 50)}"`);
        }
        console.log('---');
    });
}

// Fonction utilitaire pour récupérer l'ID utilisateur
function getCurrentUserId() {
    // Essayer différentes méthodes pour récupérer l'ID utilisateur
    const jwt = localStorage.getItem('jwt');
    if (jwt) {
        try {
            const decoded = JSON.parse(atob(jwt.split('.')[1]));
            return decoded.id;
        } catch (error) {
            console.warn('⚠️ Impossible de décoder le JWT');
        }
    }
    
    // Essayer depuis les variables globales
    if (window.currentUser && window.currentUser.id) {
        return window.currentUser.id;
    }
    
    if (window.userProfile && window.userProfile.id) {
        return window.userProfile.id;
    }
    
    return null;
}

// Fonction pour forcer une synchronisation manuelle
async function forceSync() {
    console.log('🔄 Forçage de la synchronisation manuelle...');
    
    try {
        if (window.offlineManager) {
            await window.offlineManager.syncPendingData();
            console.log('✅ Synchronisation forcée terminée');
            
            // Revérifier après synchronisation
            setTimeout(() => {
                checkSyncStatus();
            }, 2000);
        } else {
            console.error('❌ offlineManager non disponible');
        }
    } catch (error) {
        console.error('❌ Erreur forceSync:', error);
    }
}

// Diagnostic complet
async function runMissionDiagnostic() {
    console.log('🚀 Démarrage du diagnostic complet des missions...');
    console.log('=' .repeat(60));
    
    await checkUserMissions();
    console.log('=' .repeat(60));
    
    await checkUserCheckins();
    console.log('=' .repeat(60));
    
    await checkSyncStatus();
    console.log('=' .repeat(60));
    
    checkUIStatus();
    console.log('=' .repeat(60));
    
    console.log('✅ Diagnostic complet terminé');
    console.log('💡 Si vous voyez "offline" dans l\'interface mais que les données sont synchronisées,');
    console.log('   le problème est probablement dans l\'affichage et non dans la synchronisation.');
    console.log('💡 Si vous avez des données non synchronisées, cliquez sur "Forcer la synchronisation".');
}

// Exporter les fonctions pour utilisation dans la page
window.runMissionDiagnostic = runMissionDiagnostic;
window.forceSync = forceSync;

// Lancer le diagnostic automatiquement
runMissionDiagnostic();
