// Planning Consolidé - Presence CCR-B
// Gestion de la planification consolidée pour superviseurs/admins

let agents = [];
let selectedAgents = [];
let consolidatedPlanning = [];
let currentZoom = 1;
let projectsLoaded = false; // Variable pour éviter de charger les projets plusieurs fois
let pageInitialized = false; // Variable pour éviter les initialisations multiples

// JWT sans erreur si le stockage est bloqué (Tracking Prevention, mode privé, etc.)
// Lit localStorage puis sessionStorage, clés possibles : jwt, access_token, token
function getAuthToken() {
    var keys = ['jwt', 'access_token', 'token'];
    var get = function (storage) {
        try {
            for (var i = 0; i < keys.length; i++) {
                var v = storage.getItem(keys[i]);
                if (v && typeof v === 'string' && v.trim().split('.').length >= 3) return v.trim();
            }
        } catch (e) {
            console.warn('Accès au stockage bloqué:', e.message);
        }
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

// Initialisation
document.addEventListener('DOMContentLoaded', () => {
    if (!pageInitialized) {
        console.log('🚀 Première initialisation de la page');
        pageInitialized = true;
        initializePage();
        setupEventListeners();
        setDefaultDates();
    } else {
        console.log('⚠️ Page déjà initialisée, on ignore');
    }
});

function initializePage() {
    console.log('🚀 Initialisation de la page de planification consolidée');
    checkUserPermissions();
    if (!projectsLoaded) {
        loadProjects();
    }
}

function setupEventListeners() {
    // Gestion de la sélection globale
    document.getElementById('selectAllAgents').addEventListener('change', (e) => {
        const checkboxes = document.querySelectorAll('.agent-checkbox input');
        checkboxes.forEach(checkbox => {
            checkbox.checked = e.target.checked;
            updateAgentSelection(checkbox);
        });
        updateSelectedAgentsCount();
    });

    // Changement de période
    document.getElementById('periodType').addEventListener('change', updatePeriodDates);
    
    // Fonction pour appliquer les filtres et charger les agents
window.applyFilters = async function() {
    try {
        console.log('🔄 Application des filtres...');
        
        const projectFilter = document.getElementById('projectFilter').value;
        const startDate = document.getElementById('startDate').value;
        const endDate = document.getElementById('endDate').value;
        const periodType = document.getElementById('periodType').value;
        
        console.log('� Filtres à appliquer:');
        console.log('- Projet:', projectFilter || 'Tous les projets');
        console.log('- Type de période:', periodType);
        console.log('- Date début:', startDate);
        console.log('- Date fin:', endDate);
        
        // Vider la sélection actuelle
        selectedAgents = [];
        document.getElementById('agentSelectionCard').style.display = 'none';
        document.getElementById('statsCard').style.display = 'none';
        document.getElementById('ganttChart').innerHTML = '';
        
        // Charger les agents avec les filtres
        await loadAgents();
        
        console.log('✅ Filtres appliqués avec succès');
        
    } catch (error) {
        console.error('❌ Erreur application des filtres:', error);
        alert('⚠️ Erreur lors de l\'application des filtres');
    }
};

// Fonction pour réinitialiser les filtres
window.resetFilters = function() {
    try {
        console.log('🔄 Réinitialisation des filtres...');
        
        // Réinitialiser les champs
        document.getElementById('projectFilter').value = '';
        document.getElementById('periodType').value = 'weekly';
        setDefaultDates(); // Réinitialiser les dates par défaut
        
        // Vider la sélection actuelle
        selectedAgents = [];
        document.getElementById('agentSelectionCard').style.display = 'none';
        document.getElementById('statsCard').style.display = 'none';
        document.getElementById('ganttChart').innerHTML = '';
        
        // Réinitialiser le bouton
        const loadAgentsBtn = document.querySelector('button[onclick="applyFilters()"]');
        if (loadAgentsBtn) {
            loadAgentsBtn.innerHTML = '<i class="fas fa-filter me-2"></i>Appliquer les Filtres';
        }
        
        console.log('✅ Filtres réinitialisés');
        
    } catch (error) {
        console.error('❌ Erreur réinitialisation des filtres:', error);
    }
};

// Changement de filtre projet - ne plus charger automatiquement
    document.getElementById('projectFilter').addEventListener('change', (e) => {
        console.log('🔄 Changement de projet détecté:', e.target.value);
        console.log('📋 Utilisez le bouton "Appliquer les Filtres" pour charger les agents');
        
        // Réinitialiser le bouton
        const loadAgentsBtn = document.querySelector('button[onclick="applyFilters()"]');
        if (loadAgentsBtn) {
            loadAgentsBtn.innerHTML = '<i class="fas fa-filter me-2"></i>Appliquer les Filtres';
        }
        
        // Vider la sélection actuelle mais ne pas recharger automatiquement
        selectedAgents = [];
        document.getElementById('agentSelectionCard').style.display = 'none';
        document.getElementById('statsCard').style.display = 'none';
        document.getElementById('ganttChart').innerHTML = '';
    });
}

function setDefaultDates() {
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay() + 1); // Lundi
    
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6); // Dimanche
    
    document.getElementById('startDate').value = startOfWeek.toISOString().split('T')[0];
    document.getElementById('endDate').value = endOfWeek.toISOString().split('T')[0];
}

function updatePeriodDates() {
    const periodType = document.getElementById('periodType').value;
    const startDate = new Date(document.getElementById('startDate').value);
    
    let endDate = new Date(startDate);
    
    switch (periodType) {
        case 'weekly':
            endDate.setDate(startDate.getDate() + 6);
            break;
        case 'biweekly':
            endDate.setDate(startDate.getDate() + 13);
            break;
        case 'monthly':
            endDate.setMonth(startDate.getMonth() + 1);
            endDate.setDate(startDate.getDate() - 1);
            break;
    }
    
    document.getElementById('endDate').value = endDate.toISOString().split('T')[0];
}

async function checkUserPermissions() {
    try {
        const token = getAuthToken();
        if (!token) {
            console.warn('Pas de token JWT — redirection vers la page d\'accueil');
            alert('Session absente. Veuillez vous connecter pour accéder à la planification consolidée.');
            window.location.href = '/';
            return false;
        }

        const response = await fetch('/api/profile', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.status === 401) {
            console.warn('Session expirée ou invalide (401)');
            alert('Session expirée ou invalide. Veuillez vous reconnecter.');
            window.location.href = '/';
            return false;
        }
        
        if (response.ok) {
            const data = await response.json();
            const user = data.user || data;
            const role = (user.role || '').toLowerCase();
            
            if (!['admin', 'supervisor', 'superviseur', 'superadmin'].includes(role)) {
                alert('⚠️ Accès réservé aux superviseurs et administrateurs');
                window.location.href = '/';
                return false;
            }
            
            console.log('✅ Permissions vérifiées pour:', user.email, 'Rôle:', role);
            return true;
        } else {
            throw new Error('Erreur serveur ' + response.status);
        }
    } catch (error) {
        console.error('❌ Erreur vérification permissions:', error);
        alert('Erreur de vérification des permissions. Vérifiez votre connexion ou reconnectez-vous.');
        window.location.href = '/';
        return false;
    }
}

// Initialiser les écouteurs d'événements
function initializeEventListeners() {
    // Écouter les changements de projet pour mettre à jour le titre
    const projectFilter = document.getElementById('projectFilter');
    if (projectFilter) {
        projectFilter.addEventListener('change', updatePlanningTitle);
    }
    
    // Écouter les changements de dates pour mettre à jour le titre
    const startDate = document.getElementById('startDate');
    const endDate = document.getElementById('endDate');
    if (startDate) startDate.addEventListener('change', updatePlanningTitle);
    if (endDate) endDate.addEventListener('change', updatePlanningTitle);
}

// Appeler l'initialisation au chargement de la page
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    loadProjects();
    updatePlanningTitle(); // Initialiser le titre au chargement
});

async function loadProjects() {
    try {
        console.log('🔄 loadProjects() appelée, projectsLoaded:', projectsLoaded);
        
        // Protection stricte contre les appels multiples
        if (projectsLoaded) {
            console.log('⚠️ Projets déjà chargés, on ignore l\'appel');
            return;
        }
        
        // Marquer immédiatement comme chargé pour éviter les appels simultanés
        projectsLoaded = true;
        
        // Vider immédiatement le select pour éviter tout affichage de doublons
        const projectSelect = document.getElementById('projectFilter');
        if (projectSelect) {
            projectSelect.innerHTML = '<option value="">Chargement des projets...</option>';
            console.log('🧹 Select vidé en prévention des doublons');
        }
        
        // Utiliser le nouvel endpoint simplifié pour les projets
        const response = await fetch('/api/projects/list', {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        if (response.ok) {
            const result = await response.json();
            const projects = result.data || [];
            
            console.log('📊 Projets chargés depuis API:', projects.length);
            console.log('📋 Liste brute des projets:', projects);
            
            // Dédoublonnage côté frontend pour double sécurité
            const uniqueProjects = [];
            const seenProjects = new Set();
            
            projects.forEach(project => {
                if (project && project.trim()) {
                    const cleanProject = project.trim();
                    const normalizedProject = cleanProject.toLowerCase();
                    
                    if (!seenProjects.has(normalizedProject)) {
                        seenProjects.add(normalizedProject);
                        uniqueProjects.push(cleanProject);
                        console.log(`➕ Projet unique ajouté: "${cleanProject}"`);
                    } else {
                        console.log(`⚠️ Projet dupliqué ignoré: "${cleanProject}"`);
                    }
                }
            });
            
            // Trier alphabétiquement
            uniqueProjects.sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
            
            console.log(`✅ ${uniqueProjects.length} projets uniques finaux:`, uniqueProjects);
            
            // Vider à nouveau le select pour être certain
            projectSelect.innerHTML = '';
            
            // Ajouter l'option par défaut
            const defaultOption = document.createElement('option');
            defaultOption.value = '';
            defaultOption.textContent = 'Tous les projets';
            projectSelect.appendChild(defaultOption);
            
            // Ajouter les projets uniques
            uniqueProjects.forEach(project => {
                const option = document.createElement('option');
                option.value = project;
                option.textContent = project;
                projectSelect.appendChild(option);
            });
            
            console.log(`✅ ${uniqueProjects.length} projets ajoutés au select avec succès`);
            
        } else {
            console.error('❌ Erreur chargement projets:', response.status);
            projectSelect.innerHTML = '<option value="">Erreur de chargement</option>';
        }
        
    } catch (error) {
        console.error('❌ Erreur dans loadProjects():', error);
        const projectSelect = document.getElementById('projectFilter');
        if (projectSelect) {
            projectSelect.innerHTML = '<option value="">Erreur de chargement</option>';
        }
        projectsLoaded = false; // Permettre de réessayer
    }
}

// Fonction pour rafraîchir les projets manuellement
async function refreshProjects() {
    console.log('🔄 refreshProjects() appelée');
    
    // Vider immédiatement le select pour éviter l'affichage de doublons
    const projectSelect = document.getElementById('projectFilter');
    if (projectSelect) {
        projectSelect.innerHTML = '<option value="">Chargement...</option>';
        console.log('🧹 Select vidé en attente du rechargement');
    }
    
    // Réinitialiser le flag et recharger
    projectsLoaded = false;
    await loadProjects();
}

// Rendre les fonctions accessibles globalement
window.loadProjects = loadProjects;
window.refreshProjects = refreshProjects;

// Fonction de nettoyage forcé pour les doublons (accessible depuis la console)
window.forceCleanProjects = function() {
    console.log('🧹 Nettoyage forcé des doublons de projets');
    const projectSelect = document.getElementById('projectFilter');
    if (projectSelect) {
        const options = Array.from(projectSelect.options);
        console.log('📊 Options avant nettoyage:', options.length);
        
        // Triple dédoublonnage avec nettoyage des valeurs
        const uniqueOptions = new Map();
        const seenValues = new Set();
        
        options.forEach((option, index) => {
            const cleanValue = (option.value || '').trim();
            const cleanText = (option.textContent || '').trim();
            const key = cleanValue.toLowerCase() + '|' + cleanText.toLowerCase();
            
            if (cleanValue && !seenValues.has(cleanValue) && !uniqueOptions.has(key)) {
                uniqueOptions.set(key, {
                    value: cleanValue,
                    text: cleanText,
                    original: option
                });
                seenValues.add(cleanValue);
                console.log(`✅ Conservé: "${cleanValue}"`);
            } else {
                console.log(`🗑️ Supprimé: "${cleanValue}" (doublon)`);
            }
        });
        
        // Reconstruire le select avec uniquement les options uniques
        projectSelect.innerHTML = '';
        Array.from(uniqueOptions.values()).forEach(optionData => {
            const option = document.createElement('option');
            option.value = optionData.value;
            option.textContent = optionData.text;
            projectSelect.appendChild(option);
        });
        
        console.log(`✅ Nettoyage terminé: ${uniqueOptions.size} options uniques conservées sur ${options.length} originales`);
        
        // Vérification finale
        const finalOptions = Array.from(projectSelect.options);
        const finalValues = finalOptions.map(o => o.value);
        const finalDuplicates = finalValues.filter((v, i) => finalValues.indexOf(v) !== i);
        
        if (finalDuplicates.length > 0) {
            console.warn('⚠️ DOUBLONS RÉSIDUELS APRÈS NETTOYAGE:', finalDuplicates);
        } else {
            console.log('🎉 Nettoyage parfait: Aucun doublon résiduel');
        }
    } else {
        console.error('❌ Select de projet non trouvé');
    }
};

// Fonction de diagnostic pour vérifier l'état des projets
window.diagnoseProjects = function() {
    const projectSelect = document.getElementById('projectFilter');
    if (projectSelect) {
        const options = Array.from(projectSelect.options);
        console.log('📊 Diagnostic des options de projet:');
        options.forEach((option, index) => {
            console.log(`  ${index}: value="${option.value}" text="${option.textContent}"`);
        });
        console.log(`Total: ${options.length} options`);
        
        // Vérifier les doublons
        const values = options.map(o => o.value);
        const duplicates = values.filter((v, i) => values.indexOf(v) !== i);
        if (duplicates.length > 0) {
            console.warn('⚠️ Doublons détectés:', duplicates);
        } else {
            console.log('✅ Aucun doublon détecté');
        }
    }
};

// Fonction pour tester l'endpoint /api/users directement
window.testUsersEndpoint = async function() {
    try {
        console.log('🔍 Test de l\'endpoint /api/users...');
        
        // D'abord tester l'endpoint simplifié
        console.log('📡 Test 1: /api/users/test (simplifié)');
        const testResponse = await fetch('/api/users/test', {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        if (testResponse.ok) {
            const testData = await testResponse.json();
            console.log('✅ Endpoint /api/users/test fonctionne:');
            console.log('- Status:', testResponse.status);
            console.log('- Utilisateurs:', testData.data?.length || 0);
            console.log('- Données:', testData.data);
        } else {
            console.error('❌ Erreur endpoint /api/users/test:', testResponse.status);
            const errorText = await testResponse.text();
            console.error('- Détails:', errorText);
        }
        
        // Ensuite tester l'endpoint principal
        console.log('📡 Test 2: /api/users (principal)');
        const response = await fetch('/api/users', {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            console.log('✅ Endpoint /api/users fonctionne:');
            console.log('- Status:', response.status);
            console.log('- Utilisateurs:', data.data?.length || 0);
            console.log('- Structure:', Object.keys(data.data?.[0] || {}));
            
            // Afficher les projets trouvés
            const projects = [...new Set(data.data?.map(u => u.project_name).filter(p => p) || [])];
            console.log('- Projets trouvés:', projects);
            
            // Test spécifique pour PADIAP
            const padiapAgents = data.data?.filter(u => u.project_name === 'PADIAP') || [];
            console.log(`🎯 Agents PADIAP trouvés: ${padiapAgents.length}`);
            if (padiapAgents.length > 0) {
                console.log('Agents PADIAP:', padiapAgents.map(a => ({name: a.name, email: a.email})));
            }
            
            // Tester le filtrage par projet
            if (projects.length > 0) {
                console.log(`📊 Test du filtrage pour le projet "${projects[0]}":`);
                const filteredResponse = await fetch(`/api/users?project=${encodeURIComponent(projects[0])}`, {
                    headers: {
                        'Authorization': `Bearer ${getAuthToken()}`
                    }
                });
                
                if (filteredResponse.ok) {
                    const filteredData = await filteredResponse.json();
                    const filteredAgents = filteredData.data || [];
                    console.log(`✅ ${filteredAgents.length} agents trouvés pour "${projects[0]}"`);
                    console.log('Agents:', filteredAgents.map(a => ({name: a.name, project: a.project_name})));
                } else {
                    console.error('❌ Erreur filtrage par projet:', filteredResponse.status);
                    const errorText = await filteredResponse.text();
                    console.error('- Détails:', errorText);
                }
            }
        } else {
            console.error('❌ Erreur endpoint /api/users:', response.status, response.statusText);
            const errorText = await response.text();
            console.error('- Détails:', errorText);
        }
    } catch (error) {
        console.error('❌ Erreur test endpoint:', error);
    }
};

// Fonction de test spécifique pour PADIAP
window.testPadiapFilter = async function() {
    try {
        console.log('🔍 Test spécifique du filtre PADIAP...');
        
        // 1. Récupérer tous les agents
        const allResponse = await fetch('/api/users', {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        if (allResponse.ok) {
            const allData = await allResponse.json();
            const allAgents = allData.data || [];
            const padiapAll = allAgents.filter(a => a.project_name === 'PADIAP');
            console.log(`📊 Total agents: ${allAgents.length}`);
            console.log(`🎯 PADIAP dans tous les agents: ${padiapAll.length}`);
            
            // 2. Récupérer avec filtre PADIAP
            const filteredResponse = await fetch('/api/users?project=PADIAP', {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`
                }
            });
            
            if (filteredResponse.ok) {
                const filteredData = await filteredResponse.json();
                const filteredAgents = filteredData.data || [];
                console.log(`🎯 PADIAP avec filtre: ${filteredAgents.length}`);
                
                // Comparaison
                if (padiapAll.length !== filteredAgents.length) {
                    console.error('❌ INCOHÉRENCE DÉTECTÉE!');
                    console.error(`- Attendu: ${padiapAll.length} agents PADIAP`);
                    console.error(`- Reçu: ${filteredAgents.length} agents PADIAP`);
                    console.error(`- Différence: ${padiapAll.length - filteredAgents.length} agents manquants`);
                    
                    // Afficher les agents manquants
                    const missingAgents = padiapAll.filter(a1 => 
                        !filteredAgents.some(a2 => a1.id === a2.id)
                    );
                    if (missingAgents.length > 0) {
                        console.log('🔍 Agents PADIAP manquants dans le filtrage:');
                        missingAgents.forEach(agent => {
                            console.log(`  ❌ ${agent.name} (${agent.email})`);
                        });
                    }
                } else {
                    console.log('✅ Filtrage PADIAP fonctionne correctement');
                }
            } else {
                console.error('❌ Erreur filtre PADIAP:', filteredResponse.status);
            }
        } else {
            console.error('❌ Erreur récupération tous les agents:', allResponse.status);
        }
    } catch (error) {
        console.error('❌ Erreur test PADIAP:', error);
    }
};

// Test d'observation complet du système de planification consolidée
window.observePlanningSystem = async function() {
    try {
        console.log('🔍 === OBSERVATION COMPLÈTE DU SYSTÈME DE PLANIFICATION CONSOLIDÉE ===');
        console.log('📅 Date et heure:', new Date().toLocaleString());
        console.log('🌐 URL:', window.location.href);
        console.log('👤 Utilisateur:', localStorage.getItem('userEmail') || 'Non connecté');
        
        // ========================================
        // 1. ÉTAT DE L'INTERFACE UTILISATEUR
        // ========================================
        console.log('\n📋 1. ÉTAT DE L\'INTERFACE UTILISATEUR');
        
        const elements = {
            projectFilter: document.getElementById('projectFilter'),
            startDate: document.getElementById('startDate'),
            endDate: document.getElementById('endDate'),
            periodType: document.getElementById('periodType'),
            agentSelectionCard: document.getElementById('agentSelectionCard'),
            statsCard: document.getElementById('statsCard'),
            ganttChart: document.getElementById('ganttChart'),
            applyFiltersBtn: document.querySelector('button[onclick="applyFilters()"]'),
            resetFiltersBtn: document.querySelector('button[onclick="resetFilters()"]'),
            generatePlanningBtn: document.querySelector('button[onclick="generateConsolidatedPlanning()"]')
        };
        
        console.log('🔍 Éléments DOM:');
        Object.entries(elements).forEach(([key, element]) => {
            console.log(`  ${key}: ${element ? '✅ Présent' : '❌ Manquant'}`);
            if (element && element.value !== undefined) {
                console.log(`    Valeur: "${element.value}"`);
            }
            if (element && element.style) {
                console.log(`    Display: ${element.style.display || 'default'}`);
            }
        });
        
        // ========================================
        // 2. TEST DE CONNEXION ET AUTHENTIFICATION
        // ========================================
        console.log('\n📋 2. TEST DE CONNEXION ET AUTHENTIFICATION');
        
        const jwt = getAuthToken();
        const user = localStorage.getItem('user');
        
        console.log('🔑 État authentification:');
        console.log(`  JWT: ${jwt ? '✅ Présent' : '❌ Manquant'}`);
        console.log(`  User: ${user ? '✅ Présent' : '❌ Manquant'}`);
        console.log(`  JWT Length: ${jwt ? jwt.length : 0}`);
        
        if (jwt) {
            try {
                const jwtPayload = JSON.parse(atob(jwt.split('.')[1]));
                console.log('  JWT Payload:', {
                    id: jwtPayload.id,
                    email: jwtPayload.email,
                    role: jwtPayload.role,
                    exp: new Date(jwtPayload.exp * 1000).toLocaleString()
                });
            } catch (e) {
                console.log('  ❌ JWT invalide:', e.message);
            }
        }
        
        // ========================================
        // 3. TEST DES ENDPOINTS API
        // ========================================
        console.log('\n📋 3. TEST DES ENDPOINTS API');
        
        if (!jwt) {
            console.log('❌ Pas de JWT - tests API annulés');
            return;
        }
        
        const headers = { 'Authorization': `Bearer ${jwt}` };
        
        // Test 1: /api/profile
        console.log('\n🔍 Test /api/profile...');
        try {
            const profileResponse = await fetch('/api/profile', { headers });
            console.log(`  Status: ${profileResponse.status} ${profileResponse.statusText}`);
            if (profileResponse.ok) {
                const profile = await profileResponse.json();
                console.log('  ✅ Profile:', {
                    id: profile.id,
                    email: profile.email,
                    role: profile.role
                });
            } else {
                console.log('  ❌ Erreur:', await profileResponse.text());
            }
        } catch (e) {
            console.log('  ❌ Exception:', e.message);
        }
        
        // Test 2: /api/users (sans filtre)
        console.log('\n🔍 Test /api/users (sans filtre)...');
        try {
            const usersResponse = await fetch('/api/users', { headers });
            console.log(`  Status: ${usersResponse.status} ${usersResponse.statusText}`);
            if (usersResponse.ok) {
                const usersData = await usersResponse.json();
                const users = usersData.data || [];
                console.log(`  ✅ ${users.length} utilisateurs trouvés`);
                
                // Analyse des projets
                const projects = [...new Set(users.map(u => u.project_name).filter(p => p))];
                console.log('  📁 Projets:', projects);
                
                // Analyse PADIAP
                const padiapUsers = users.filter(u => u.project_name === 'PADIAP');
                console.log(`  🎯 PADIAP: ${padiapUsers.length} utilisateurs`);
                
                if (padiapUsers.length > 0) {
                    console.log('  🔍 Utilisateurs PADIAP:');
                    padiapUsers.slice(0, 5).forEach((user, i) => {
                        console.log(`    ${i+1}. ${user.name} (${user.email}) - ID: ${user.id}`);
                    });
                    if (padiapUsers.length > 5) {
                        console.log(`    ... et ${padiapUsers.length - 5} autres`);
                    }
                }
            } else {
                console.log('  ❌ Erreur:', await usersResponse.text());
            }
        } catch (e) {
            console.log('  ❌ Exception:', e.message);
        }
        
        // Test 3: /api/users (avec filtre PADIAP)
        console.log('\n🔍 Test /api/users?project=PADIAP...');
        try {
            const padiapResponse = await fetch('/api/users?project=PADIAP', { headers });
            console.log(`  Status: ${padiapResponse.status} ${padiapResponse.statusText}`);
            if (padiapResponse.ok) {
                const padiapData = await padiapResponse.json();
                const padiapUsers = padiapData.data || [];
                console.log(`  ✅ ${padiapUsers.length} utilisateurs PADIAP avec filtre`);
            } else {
                console.log('  ❌ Erreur:', await padiapResponse.text());
            }
        } catch (e) {
            console.log('  ❌ Exception:', e.message);
        }
        
        // Test 4: /api/planifications (sans filtre)
        console.log('\n🔍 Test /api/planifications (sans filtre)...');
        try {
            const plansResponse = await fetch('/api/planifications', { headers });
            console.log(`  Status: ${plansResponse.status} ${plansResponse.statusText}`);
            if (plansResponse.ok) {
                const plansData = await plansResponse.json();
                const plans = plansData.data || plansData || [];
                console.log(`  ✅ ${plans.length} planifications totales`);
                
                if (plans.length > 0) {
                    // Analyse des dates
                    const dates = [...new Set(plans.map(p => p.date))].sort();
                    console.log(`  📅 Période: ${dates[0]} → ${dates[dates.length-1]}`);
                    console.log(`  📅 Jours avec planifications: ${dates.length}`);
                    
                    // Analyse des projets
                    const planProjects = [...new Set(plans.map(p => p.project_name).filter(p => p))];
                    console.log('  📁 Projets avec planifications:', planProjects);
                    
                    // Analyse PADIAP
                    const padiapPlans = plans.filter(p => p.project_name === 'PADIAP');
                    const padiapAgents = [...new Set(padiapPlans.map(p => p.user_id))];
                    console.log(`  🎯 PADIAP: ${padiapAgents.length} agents, ${padiapPlans.length} planifications`);
                    
                    if (padiapAgents.length > 0) {
                        console.log('  🔍 Dernières planifications PADIAP:');
                        padiapPlans.slice(-5).forEach((plan, i) => {
                            console.log(`    ${plan.date}: user_id ${plan.user_id} - ${plan.activities || 'N/A'}`);
                        });
                    }
                } else {
                    console.log('  ⚠️ Aucune planification trouvée');
                }
            } else {
                console.log('  ❌ Erreur:', await plansResponse.text());
            }
        } catch (e) {
            console.log('  ❌ Exception:', e.message);
        }
        
        // Test 5: /api/planifications (avec dates actuelles)
        console.log('\n🔍 Test /api/planifications (avec dates actuelles)...');
        const currentStartDate = elements.startDate?.value;
        const currentEndDate = elements.endDate?.value;
        
        if (currentStartDate && currentEndDate) {
            try {
                const weekPlansResponse = await fetch(`/api/planifications?from=${currentStartDate}&to=${currentEndDate}`, { headers });
                console.log(`  Status: ${weekPlansResponse.status} ${weekPlansResponse.statusText}`);
                if (weekPlansResponse.ok) {
                    const weekPlansData = await weekPlansResponse.json();
                    const weekPlans = weekPlansData.data || weekPlansData || [];
                    console.log(`  ✅ ${weekPlans.length} planifications pour la période ${currentStartDate} → ${currentEndDate}`);
                    
                    const weekPadiapPlans = weekPlans.filter(p => p.project_name === 'PADIAP');
                    const weekPadiapAgents = [...new Set(weekPadiapPlans.map(p => p.user_id))];
                    console.log(`  🎯 PADIAP cette période: ${weekPadiapAgents.length} agents, ${weekPadiapPlans.length} planifications`);
                } else {
                    console.log('  ❌ Erreur:', await weekPlansResponse.text());
                }
            } catch (e) {
                console.log('  ❌ Exception:', e.message);
            }
        } else {
            console.log('  ⚠️ Dates non définies');
        }
        
        // ========================================
        // 4. ÉTAT DES VARIABLES GLOBALES
        // ========================================
        console.log('\n📋 4. ÉTAT DES VARIABLES GLOBALES');
        
        console.log('🔍 Variables JavaScript:');
        console.log(`  agents: ${typeof agents} (${agents ? agents.length : 'undefined'} éléments)`);
        console.log(`  selectedAgents: ${typeof selectedAgents} (${selectedAgents ? selectedAgents.length : 'undefined'} éléments)`);
        console.log(`  consolidatedPlanning: ${typeof consolidatedPlanning} (${consolidatedPlanning ? consolidatedPlanning.length : 'undefined'} éléments)`);
        console.log(`  projectsLoaded: ${typeof projectsLoaded} (valeur: ${projectsLoaded})`);
        console.log(`  pageInitialized: ${typeof pageInitialized} (valeur: ${pageInitialized})`);
        
        // ========================================
        // 5. TEST DES FONCTIONS DISPONIBLES
        // ========================================
        console.log('\n📋 5. TEST DES FONCTIONS DISPONIBLES');
        
        const functions = [
            'loadProjects', 'applyFilters', 'resetFilters', 'loadAgents',
            'displayAgents', 'generateConsolidatedPlanning', 'createGanttChart',
            'diagnosePlanningAgents', 'testPadiapPlanning', 'testDirectEndpoint',
            'testDatesAndPlans', 'fullDiagnostic'
        ];
        
        console.log('🔍 Fonctions disponibles:');
        functions.forEach(funcName => {
            const exists = typeof window[funcName] === 'function';
            console.log(`  ${funcName}: ${exists ? '✅' : '❌'}`);
        });
        
        // ========================================
        // 6. SIMULATION DES ACTIONS UTILISATEUR
        // ========================================
        console.log('\n📋 6. SIMULATION DES ACTIONS UTILISATEUR');
        
        console.log('🔍 Simulation de la séquence normale:');
        console.log('  1. 📋 Vérifier les projets...');
        if (elements.projectFilter && elements.projectFilter.options.length > 1) {
            console.log('    ✅ Projets chargés dans le filtre');
            console.log(`    📁 Options: ${Array.from(elements.projectFilter.options).map(o => o.value).join(', ')}`);
        } else {
            console.log('    ❌ Pas de projets dans le filtre');
        }
        
        console.log('  2. 🎯 Appliquer les filtres...');
        if (elements.projectFilter?.value && elements.startDate?.value && elements.endDate?.value) {
            console.log(`    ✅ Filtres prêts: ${elements.projectFilter.value}, ${elements.startDate.value} → ${elements.endDate.value}`);
        } else {
            console.log('    ❌ Filtres incomplets');
        }
        
        console.log('  3. 👥 Charger les agents...');
        if (agents && agents.length > 0) {
            console.log(`    ✅ ${agents.length} agents chargés`);
        } else {
            console.log('    ❌ Aucun agent chargé');
        }
        
        console.log('  4. 📊 Générer le planning...');
        if (consolidatedPlanning && consolidatedPlanning.length > 0) {
            console.log(`    ✅ Planning consolidé généré pour ${consolidatedPlanning.length} agents`);
        } else {
            console.log('    ❌ Planning non généré');
        }
        
        // ========================================
        // 7. RÉSUMÉ ET RECOMMANDATIONS
        // ========================================
        console.log('\n📋 7. RÉSUMÉ ET RECOMMANDATIONS');
        
        console.log('🎯 ÉTAT ACTUEL DU SYSTÈME:');
        console.log(`  🔐 Authentification: ${jwt ? '✅ OK' : '❌ Manquante'}`);
        console.log(`  👥 Agents disponibles: ${agents ? agents.length : '❌ Inconnu'}`);
        console.log(`  📋 Planifications: ${plans ? '✅ Disponibles' : '❌ Inconnues'}`);
        console.log(`  🎯 Filtre PADIAP: ${elements.projectFilter?.value === 'PADIAP' ? '✅ Sélectionné' : '❌ Non sélectionné'}`);
        
        console.log('\n🔧 ACTIONS RECOMMANDÉES:');
        
        if (!jwt) {
            console.log('  ❌ Connectez-vous d\'abord');
        } else if (!agents || agents.length === 0) {
            console.log('  🔧 Cliquez sur "Appliquer les Filtres" pour charger les agents');
        } else if (elements.projectFilter?.value !== 'PADIAP') {
            console.log('  🔧 Sélectionnez "PADIAP" dans le filtre projet');
        } else if (!currentStartDate || !currentEndDate) {
            console.log('  🔧 Vérifiez que les dates sont correctement définies');
        } else {
            console.log('  ✅ Le système semble prêt - lancez fullDiagnostic() pour plus de détails');
        }
        
        console.log('\n🔍 === FIN DE L\'OBSERVATION COMPLÈTE ===');
        console.log('💡 Pour un diagnostic détaillé, lancez: fullDiagnostic()');
        console.log('💡 Pour tester les dates, lancez: testDatesAndPlans()');
        console.log('💡 Pour tester PADIAP, lancez: testPadiapPlanning()');
        
    } catch (error) {
        console.error('❌ Erreur observation système:', error);
    }
};

// Test de diagnostic complet pour identifier tous les problèmes
window.fullDiagnostic = async function() {
    try {
        console.log('🔍 === DIAGNOSTIC COMPLET DU SYSTÈME ===');
        
        // 1. Test de connexion et authentification
        console.log('\n📋 1. TEST DE CONNEXION ET AUTHENTIFICATION');
        const jwt = getAuthToken();
        console.log('🔑 JWT présent:', !!jwt);
        
        if (!jwt) {
            console.error('❌ JWT manquant - connexion requise');
            return;
        }
        
        // 2. Test de l'endpoint /api/users
        console.log('\n📋 2. TEST DE L\'ENDPOINT /api/users');
        
        // Test sans filtre
        const allUsersResponse = await fetch('/api/users', {
            headers: { 'Authorization': `Bearer ${jwt}` }
        });
        
        if (allUsersResponse.ok) {
            const allUsersData = await allUsersResponse.json();
            const allUsers = allUsersData.data || [];
            console.log(`✅ ${allUsers.length} agents trouvés sans filtre`);
            
            // Analyse des projets
            const projects = [...new Set(allUsers.map(u => u.project_name).filter(p => p))];
            console.log('📁 Projets disponibles:', projects);
            
            // Analyse PADIAP
            const padiapAgents = allUsers.filter(u => u.project_name === 'PADIAP');
            console.log(`🎯 ${padiapAgents.length} agents PADIAP trouvés`);
            
            if (padiapAgents.length > 0) {
                console.log('🔍 Agents PADIAP:');
                padiapAgents.forEach((agent, index) => {
                    console.log(`  ${index + 1}. ${agent.name} (${agent.email}) - ID: ${agent.id}`);
                });
            }
            
            // Test avec filtre PADIAP
            console.log('\n📋 Test avec filtre PADIAP...');
            const padiapResponse = await fetch('/api/users?project=PADIAP', {
                headers: { 'Authorization': `Bearer ${jwt}` }
            });
            
            if (padiapResponse.ok) {
                const padiapData = await padiapResponse.json();
                const filteredPadiap = padiapData.data || [];
                console.log(`✅ ${filteredPadiap.length} agents PADIAP avec filtre`);
                
                if (padiapAgents.length !== filteredPadiap.length) {
                    console.error(`❌ INCOHÉRENCE: ${padiapAgents.length} vs ${filteredPadiap.length}`);
                }
            } else {
                console.error('❌ Erreur filtre PADIAP:', padiapResponse.status);
            }
            
        } else {
            console.error('❌ Erreur /api/users:', allUsersResponse.status);
            return;
        }
        
        // 3. Test de l'endpoint /api/planifications
        console.log('\n📋 3. TEST DE L\'ENDPOINT /api/planifications');
        
        // Test sans filtre de dates
        const allPlansResponse = await fetch('/api/planifications', {
            headers: { 'Authorization': `Bearer ${jwt}` }
        });
        
        if (allPlansResponse.ok) {
            const allPlansData = await allPlansResponse.json();
            const allPlans = allPlansData.data || allPlansData || [];
            console.log(`✅ ${allPlans.length} planifications totales trouvées`);
            
            if (allPlans.length > 0) {
                // Analyse des dates
                const planDates = [...new Set(allPlans.map(p => p.date))];
                const sortedDates = planDates.sort();
                console.log(`📅 Période des planifications: ${sortedDates[0]} → ${sortedDates[sortedDates.length - 1]}`);
                console.log(`📅 Nombre de jours avec planifications: ${sortedDates.length}`);
                
                // Analyse des projets dans les planifications
                const planProjects = [...new Set(allPlans.map(p => p.project_name).filter(p => p))];
                console.log('📁 Projets avec planifications:', planProjects);
                
                // Analyse PADIAP dans les planifications
                const padiapPlans = allPlans.filter(p => p.project_name === 'PADIAP');
                const padiapPlanAgents = [...new Set(padiapPlans.map(p => p.user_id))];
                console.log(`🎯 ${padiapPlanAgents.length} agents PADIAP avec planifications`);
                console.log(`🎯 ${padiapPlans.length} planifications PADIAP totales`);
                
                if (padiapPlanAgents.length > 0) {
                    console.log('🔍 Agents PADIAP avec planifications:');
                    padiapPlans.forEach(plan => {
                        const agent = allUsers.find(u => u.id === plan.user_id);
                        console.log(`  - ${plan.date}: ${agent?.name || 'Inconnu'} (ID: ${plan.user_id})`);
                    });
                }
                
                // Test avec filtre de dates (semaine du 02 mars)
                console.log('\n📋 Test avec filtre de dates (02-08 mars 2026)...');
                const weekPlansResponse = await fetch('/api/planifications?from=2026-03-02&to=2026-03-08', {
                    headers: { 'Authorization': `Bearer ${jwt}` }
                });
                
                if (weekPlansResponse.ok) {
                    const weekPlansData = await weekPlansResponse.json();
                    const weekPlans = weekPlansData.data || weekPlansData || [];
                    console.log(`✅ ${weekPlans.length} planifications trouvées pour la semaine du 02 mars`);
                    
                    const weekPadiapPlans = weekPlans.filter(p => p.project_name === 'PADIAP');
                    const weekPadiapAgents = [...new Set(weekPadiapPlans.map(p => p.user_id))];
                    console.log(`🎯 ${weekPadiapAgents.length} agents PADIAP pour cette semaine`);
                    
                    if (weekPadiapAgents.length === 0 && padiapPlanAgents.length > 0) {
                        console.warn('⚠️ Les agents PADIAP ont planifié mais pas dans cette semaine!');
                        
                        // Chercher les dates réelles des planifications PADIAP
                        const padiapDates = [...new Set(padiapPlans.map(p => p.date))].sort();
                        console.log('📅 Dates réelles des planifications PADIAP:');
                        padiapDates.forEach(date => {
                            const count = padiapPlans.filter(p => p.date === date).length;
                            console.log(`  - ${date}: ${count} planifications`);
                        });
                    }
                } else {
                    console.error('❌ Erreur planifications semaine:', weekPlansResponse.status);
                }
                
            } else {
                console.warn('⚠️ Aucune planification trouvée dans la base');
            }
        } else {
            console.error('❌ Erreur /api/planifications:', allPlansResponse.status);
        }
        
        // 4. Test de l'interface utilisateur
        console.log('\n📋 4. TEST DE L\'INTERFACE UTILISATEUR');
        
        const projectFilter = document.getElementById('projectFilter');
        const startDate = document.getElementById('startDate');
        const endDate = document.getElementById('endDate');
        
        console.log('🔍 État des filtres:');
        console.log(`  - Projet: "${projectFilter?.value || 'Non sélectionné'}"`);
        console.log(`  - Date début: "${startDate?.value || 'Non définie'}"`);
        console.log(`  - Date fin: "${endDate?.value || 'Non définie'}"`);
        
        // 5. Résumé du diagnostic
        console.log('\n📋 === RÉSUMÉ DU DIAGNOSTIC ===');
        console.log('✅ Connexion: OK');
        console.log('✅ Endpoint /api/users: OK');
        console.log('✅ Endpoint /api/planifications: OK');
        
        if (padiapAgents.length > 0) {
            console.log(`✅ Agents PADIAP disponibles: ${padiapAgents.length}`);
        } else {
            console.log('❌ Aucun agent PADIAP trouvé');
        }
        
        if (padiapPlanAgents.length > 0) {
            console.log(`✅ Agents PADIAP avec planifications: ${padiapPlanAgents.length}`);
        } else {
            console.log('❌ Aucun agent PADIAP avec planifications');
        }
        
        console.log('\n🎯 RECOMMANDATIONS:');
        if (padiapPlanAgents.length === 0) {
            console.log('- Vérifiez que les agents ont bien planifié des activités');
            console.log('- Vérifiez les dates des planifications');
        } else if (weekPadiapAgents.length === 0) {
            console.log('- Changez les dates pour inclure les périodes avec planifications');
            console.log('- Utilisez le bouton "Réinitialiser" pour ajuster les dates');
        }
        
        console.log('\n🔍 === FIN DU DIAGNOSTIC ===');
        
    } catch (error) {
        console.error('❌ Erreur diagnostic complet:', error);
    }
};

// Fonction de test pour vérifier les dates et planifications
window.testDatesAndPlans = async function() {
    try {
        console.log('🔍 Test des dates et planifications...');
        
        // 1. Vérifier les dates actuelles
        const startDate = document.getElementById('startDate').value;
        const endDate = document.getElementById('endDate').value;
        
        console.log('📅 Période actuelle:', { startDate, endDate });
        
        // 2. Tester avec différentes périodes
        const testPeriods = [
            { from: '2026-03-02', to: '2026-03-08', name: 'Semaine du 02 mars' },
            { from: '2026-03-01', to: '2026-03-31', name: 'Mars 2026' },
            { from: '2026-01-01', to: '2026-12-31', name: 'Année 2026' },
            { from: '2025-01-01', to: '2025-12-31', name: 'Année 2025' }
        ];
        
        for (const period of testPeriods) {
            console.log(`📋 Test période: ${period.name} (${period.from} → ${period.to})`);
            
            const response = await fetch(`/api/planifications?from=${period.from}&to=${period.to}`, {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`
                }
            });
            
            if (response.ok) {
                const data = await response.json();
                const plans = data.data || data;
                console.log(`  ✅ ${plans.length} planifications trouvées`);
                
                if (plans.length > 0) {
                    // Analyser les dates des planifications
                    const planDates = [...new Set(plans.map(p => p.date))];
                    console.log(`  📅 Dates des planifications: ${planDates.sort().join(', ')}`);
                    
                    // Analyser les projets
                    const projects = [...new Set(plans.map(p => p.project_name))];
                    console.log(`  📁 Projets: ${projects.join(', ')}`);
                    
                    // Analyser les agents PADIAP
                    const padiapPlans = plans.filter(p => p.project_name === 'PADIAP');
                    const padiapAgents = [...new Set(padiapPlans.map(p => p.user_id))];
                    console.log(`  🎯 PADIAP: ${padiapAgents.length} agents, ${padiapPlans.length} planifications`);
                    
                    // Si on trouve des planifications PADIAP, arrêter
                    if (padiapAgents.length > 0) {
                        console.log(`🎉 TROUVÉ! ${padiapAgents.length} agents PADIAP ont planifié dans ${period.name}`);
                        
                        // Afficher les détails
                        padiapPlans.forEach(plan => {
                            console.log(`    - ${plan.date}: user_id ${plan.user_id}`);
                        });
                        
                        return {
                            period: period.name,
                            totalPlans: plans.length,
                            padiapAgents: padiapAgents.length,
                            padiapPlans: padiapPlans.length,
                            dates: planDates
                        };
                    }
                }
            } else {
                console.log(`  ❌ Erreur: ${response.status}`);
            }
        }
        
        console.warn('⚠️ Aucune planification PADIAP trouvée dans aucune période testée');
        
        // 3. Vérifier s'il y a des planifications du tout
        console.log('📋 Test sans filtre de dates...');
        const allResponse = await fetch('/api/planifications', {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        if (allResponse.ok) {
            const allData = await allResponse.json();
            const allPlans = allData.data || allData;
            console.log(`📊 Total planifications dans la base: ${allPlans.length}`);
            
            if (allPlans.length > 0) {
                const allDates = [...new Set(allPlans.map(p => p.date))];
                const allProjects = [...new Set(allPlans.map(p => p.project_name))];
                
                console.log(`📅 Toutes les dates: ${allDates.sort().slice(0, 10).join(', ')}${allDates.length > 10 ? '...' : ''}`);
                console.log(`📁 Tous les projets: ${allProjects.join(', ')}`);
                
                // Chercher spécifiquement PADIAP
                const allPadiapPlans = allPlans.filter(p => p.project_name === 'PADIAP');
                const allPadiapAgents = [...new Set(allPadiapPlans.map(p => p.user_id))];
                
                console.log(`🎯 Total PADIAP: ${allPadiapAgents.length} agents, ${allPadiapPlans.length} planifications`);
                
                if (allPadiapAgents.length > 0) {
                    console.log('🔍 Détails des planifications PADIAP:');
                    allPadiapPlans.slice(0, 10).forEach(plan => {
                        console.log(`    - ${plan.date}: user_id ${plan.user_id} - ${plan.activities || 'N/A'}`);
                    });
                }
            } else {
                console.warn('⚠️ Aucune planification du tout dans la base!');
            }
        }
        
    } catch (error) {
        console.error('❌ Erreur test dates and plans:', error);
    }
};

// Fonction de test direct de l'endpoint pour identifier le problème
window.testDirectEndpoint = async function() {
    try {
        console.log('🔍 Test direct de l\'endpoint /api/users...');
        
        // Test 1: Sans filtre
        console.log('📡 Test 1: /api/users (sans filtre)');
        const response1 = await fetch('/api/users', {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        if (response1.ok) {
            const data1 = await response1.json();
            const allAgents = data1.data || [];
            console.log(`✅ ${allAgents.length} agents trouvés sans filtre`);
            
            // Compter les agents PADIAP
            const padiapAgents = allAgents.filter(a => a.project_name === 'PADIAP');
            console.log(`🎯 ${padiapAgents.length} agents PADIAP trouvés sans filtre`);
            
            // Test 2: Avec filtre PADIAP
            console.log('📡 Test 2: /api/users?project=PADIAP');
            const response2 = await fetch('/api/users?project=PADIAP', {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`
                }
            });
            
            if (response2.ok) {
                const data2 = await response2.json();
                const filteredAgents = data2.data || [];
                console.log(`✅ ${filteredAgents.length} agents trouvés avec filtre PADIAP`);
                
                // Comparaison
                if (padiapAgents.length !== filteredAgents.length) {
                    console.error('❌ INCOHÉRENCE DÉTECTÉE!');
                    console.error(`- Sans filtre: ${padiapAgents.length} agents PADIAP`);
                    console.error(`- Avec filtre: ${filteredAgents.length} agents PADIAP`);
                    console.error(`- Différence: ${padiapAgents.length - filteredAgents.length} agents manquants`);
                    
                    // Afficher les agents manquants
                    const missingAgents = padiapAgents.filter(agent1 => 
                        !filteredAgents.some(agent2 => agent1.id === agent2.id)
                    );
                    
                    if (missingAgents.length > 0) {
                        console.log('🔍 Agents PADIAP manquants avec le filtre:');
                        missingAgents.forEach(agent => {
                            console.log(`  ❌ ${agent.name} (${agent.email}) - project_name: "${agent.project_name}"`);
                        });
                    }
                } else {
                    console.log('✅ Le filtre PADIAP fonctionne correctement');
                }
                
                // Test 3: Vérifier les planifications
                console.log('📡 Test 3: Vérification des planifications...');
                const startDate = document.getElementById('startDate').value;
                const endDate = document.getElementById('endDate').value;
                
                const planResponse = await fetch(`/api/planifications?from=${startDate}&to=${endDate}`, {
                    headers: {
                        'Authorization': `Bearer ${getAuthToken()}`
                    }
                });
                
                if (planResponse.ok) {
                    const planData = await planResponse.json();
                    const plans = planData.data || [];
                    console.log(`📋 ${plans.length} planifications trouvées pour la période`);
                    
                    // Identifier les agents qui ont planifié
                    const planningAgentIds = new Set();
                    plans.forEach(plan => {
                        if (plan.user_id) planningAgentIds.add(plan.user_id);
                    });
                    
                    console.log(`🎯 ${planningAgentIds.size} agents distincts ont planifié`);
                    
                    // Vérifier les agents PADIAP qui ont planifié
                    const padiapWithPlans = padiapAgents.filter(agent => planningAgentIds.has(agent.id));
                    console.log(`🎯 ${padiapWithPlans.length} agents PADIAP ont planifié`);
                    
                    if (padiapWithPlans.length !== filteredAgents.length) {
                        console.warn('⚠️ Certains agents PADIAP avec planifications ne sont pas dans le filtre!');
                        
                        const missingPlanningAgents = padiapWithPlans.filter(agent => 
                            !filteredAgents.some(fa => fa.id === agent.id)
                        );
                        
                        if (missingPlanningAgents.length > 0) {
                            console.log('🔍 Agents PADIAP avec planifications mais manquants du filtre:');
                            missingPlanningAgents.forEach(agent => {
                                console.log(`  ❌ ${agent.name} (${agent.email}) - a planifié mais pas dans le filtre`);
                            });
                        }
                    }
                }
                
            } else {
                console.error('❌ Erreur avec filtre PADIAP:', response2.status);
            }
        } else {
            console.error('❌ Erreur sans filtre:', response1.status);
        }
        
    } catch (error) {
        console.error('❌ Erreur test direct endpoint:', error);
    }
};

// Fonction de diagnostic pour comparer les agents planifiés vs affichés
window.diagnosePlanningAgents = async function() {
    try {
        console.log('🔍 Diagnostic des agents planifiés vs affichés...');
        
        const startDate = document.getElementById('startDate').value;
        const endDate = document.getElementById('endDate').value;
        const projectFilter = document.getElementById('projectFilter').value;
        
        console.log('📋 Période analysée:', { startDate, endDate, project: projectFilter || 'Tous' });
        
        // 1. Récupérer tous les agents disponibles
        const allUsersResponse = await fetch('/api/users', {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        if (!allUsersResponse.ok) {
            console.error('❌ Erreur récupération tous les agents:', allUsersResponse.status);
            return;
        }
        
        const allUsersData = await allUsersResponse.json();
        const allAgents = allUsersData.data || [];
        console.log(`📊 Total agents disponibles: ${allAgents.length}`);
        
        // 2. Récupérer les planifications pour la période
        const planificationsResponse = await fetch(`/api/planifications?from=${startDate}&to=${endDate}`, {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        if (!planificationsResponse.ok) {
            console.error('❌ Erreur récupération planifications:', planificationsResponse.status);
            return;
        }
        
        const planificationsData = await planificationsResponse.json();
        const allPlanifications = planificationsData.data || [];
        console.log(`📋 Total planifications trouvées: ${allPlanifications.length}`);
        
        // 3. Identifier les agents qui ont planifié
        const agentsWithPlans = new Set();
        const planificationCounts = {};
        
        allPlanifications.forEach(plan => {
            if (plan.user_id) {
                agentsWithPlans.add(plan.user_id);
                planificationCounts[plan.user_id] = (planificationCounts[plan.user_id] || 0) + 1;
            }
        });
        
        console.log(`🎯 Agents qui ont planifié: ${agentsWithPlans.size}`);
        
        // 4. Détails des agents avec planifications
        const planningAgents = allAgents.filter(agent => agentsWithPlans.has(agent.id));
        console.log('📋 Agents avec planifications:');
        planningAgents.forEach(agent => {
            const planCount = planificationCounts[agent.id] || 0;
            console.log(`  ✅ ${agent.name} (${agent.email}) - ${agent.project_name} - ${planCount} planifications`);
        });
        
        // 5. Comparer avec les agents affichés dans le filtre
        const filteredAgents = projectFilter 
            ? allAgents.filter(a => a.project_name === projectFilter)
            : allAgents;
            
        const filteredWithPlans = filteredAgents.filter(agent => agentsWithPlans.has(agent.id));
        
        console.log(`📊 Agents affichés dans le filtre: ${filteredAgents.length}`);
        console.log(`📊 Agents affichés AVEC planifications: ${filteredWithPlans.length}`);
        
        // 6. Identifier les agents manquants
        const missingAgents = planningAgents.filter(agent => 
            !filteredAgents.some(fa => fa.id === agent.id)
        );
        
        if (missingAgents.length > 0) {
            console.warn(`⚠️ ${missingAgents.length} agents avec planifications ne sont pas affichés:`);
            missingAgents.forEach(agent => {
                console.log(`  ❌ ${agent.name} (${agent.email}) - ${agent.project_name} - Problème de filtrage?`);
            });
        } else {
            console.log('✅ Tous les agents avec planifications sont affichés');
        }
        
        // 7. Analyse par projet
        const projectAnalysis = {};
        planningAgents.forEach(agent => {
            const project = agent.project_name || 'Non spécifié';
            if (!projectAnalysis[project]) {
                projectAnalysis[project] = [];
            }
            projectAnalysis[project].push(agent);
        });
        
        console.log('📊 Répartition par projet des agents avec planifications:');
        Object.entries(projectAnalysis).forEach(([project, agents]) => {
            console.log(`  📁 ${project}: ${agents.length} agents`);
            agents.forEach(agent => {
                console.log(`    - ${agent.name} (${agent.email})`);
            });
        });
        
        // 8. Vérifier le filtre projet actuel
        if (projectFilter) {
            const currentProjectAgents = planningAgents.filter(a => a.project_name === projectFilter);
            console.log(`🎯 Filtre actuel "${projectFilter}": ${currentProjectAgents.length} agents avec planifications`);
            
            if (currentProjectAgents.length !== filteredWithPlans.length) {
                console.error('❌ INCOHÉRENCE dans le filtrage par projet!');
            }
        }
        
        return {
            totalAgents: allAgents.length,
            agentsWithPlans: agentsWithPlans.size,
            filteredAgents: filteredAgents.length,
            filteredWithPlans: filteredWithPlans.length,
            missingAgents: missingAgents.length,
            projectAnalysis: projectAnalysis
        };
        
    } catch (error) {
        console.error('❌ Erreur diagnostic planning agents:', error);
    }
};

// Fonction de test pour vérifier PADIAP spécifiquement
window.testPadiapPlanning = async function() {
    try {
        console.log('🔍 Test spécifique PADIAP planning...');
        
        const startDate = document.getElementById('startDate').value;
        const endDate = document.getElementById('endDate').value;
        
        // Récupérer les planifications PADIAP
        const planResponse = await fetch(`/api/planifications?from=${startDate}&to=${endDate}`, {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        if (!planResponse.ok) {
            console.error('❌ Erreur planifications:', planResponse.status);
            return;
        }
        
        const plansData = await planResponse.json();
        const plans = plansData.data || [];
        
        // Récupérer les utilisateurs pour faire le lien
        const usersResponse = await fetch('/api/users', {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        const usersData = await usersResponse.json();
        const users = usersData.data || [];
        
        // Identifier les agents PADIAP avec planifications
        const padiapPlans = plans.filter(plan => {
            const agent = users.find(u => u.id === plan.user_id);
            return agent && agent.project_name === 'PADIAP';
        });
        
        const padiapAgentsWithPlans = new Set();
        padiapPlans.forEach(plan => {
            padiapAgentsWithPlans.add(plan.user_id);
        });
        
        console.log(`📊 Planifications PADIAP trouvées: ${padiapPlans.length}`);
        console.log(`🎯 Agents PADIAP avec planifications: ${padiapAgentsWithPlans.size}`);
        
        // Détails
        padiapAgentsWithPlans.forEach(agentId => {
            const agent = users.find(u => u.id === agentId);
            const agentPlans = padiapPlans.filter(p => p.user_id === agentId);
            console.log(`  ✅ ${agent?.name} (${agent?.email}) - ${agentPlans.length} planifications`);
        });
        
        // Comparer avec le filtre actuel
        const currentFilter = document.getElementById('projectFilter').value;
        console.log(`🔍 Filtre actuel: "${currentFilter}"`);
        
        if (currentFilter === 'PADIAP') {
            console.log('✅ Le filtre est bien sur PADIAP');
        } else {
            console.warn('⚠️ Le filtre n\'est pas sur PADIAP!');
        }
        
    } catch (error) {
        console.error('❌ Erreur test PADIAP planning:', error);
    }
};

// Fonction de diagnostic complet PADIAP via le serveur
window.checkPadiapDatabase = async function() {
    try {
        console.log('🔍 Diagnostic complet PADIAP via le serveur...');
        
        const response = await fetch('/api/users/padiap-check', {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            console.log('✅ Diagnostic PADIAP reçu:');
            
            const { diagnostic } = data;
            
            console.log(`📊 RÉSULTATS DU DIAGNOSTIC:`);
            console.log(`- Base directe: ${diagnostic.direct_database_count} agents PADIAP`);
            console.log(`- API filtrée: ${diagnostic.api_filtered_count} agents PADIAP`);
            console.log(`- Différence: ${diagnostic.discrepancy} agents`);
            
            if (diagnostic.discrepancy > 0) {
                console.error('❌ PROBLÈME DÉTECTÉ!');
                console.log(`🔍 ${diagnostic.discrepancy} agents PADIAP manquent dans le filtre!`);
                
                console.log('📋 Liste complète des agents PADIAP dans la base:');
                diagnostic.all_padiap_agents.forEach((agent, index) => {
                    console.log(`  ${index + 1}. ${agent.name} (${agent.email}) - Rôle: ${agent.role}`);
                });
                
                console.log('🔍 Variations du nom PADIAP trouvées:');
                Object.entries(diagnostic.variations_found).forEach(([variation, count]) => {
                    console.log(`  - "${variation}": ${count} agents`);
                });
                
                console.log('📋 Projets contenant PADIAP:');
                diagnostic.projects_with_padiap.forEach(project => {
                    console.log(`  - "${project}"`);
                });
            } else {
                console.log('✅ Le filtre PADIAP fonctionne correctement');
            }
            
            return data;
        } else {
            console.error('❌ Erreur diagnostic PADIAP:', response.status);
            const errorText = await response.text();
            console.error('- Détails:', errorText);
        }
    } catch (error) {
        console.error('❌ Erreur diagnostic PADIAP:', error);
    }
};

// Vérification que les fonctions sont bien chargées
console.log('🔍 Fonctions de diagnostic disponibles:');
console.log('- checkPadiapDatabase:', typeof window.checkPadiapDatabase);
console.log('- testPadiapFilter:', typeof window.testPadiapFilter);
console.log('- testUsersEndpoint:', typeof window.testUsersEndpoint);

// Fonction de test simple pour vérifier que tout est chargé
window.testFunctions = function() {
    console.log('🧪 Test des fonctions disponibles:');
    console.log('✅ checkPadiapDatabase disponible:', typeof window.checkPadiapDatabase === 'function');
    console.log('✅ testPadiapFilter disponible:', typeof window.testPadiapFilter === 'function');
    console.log('✅ testUsersEndpoint disponible:', typeof window.testUsersEndpoint === 'function');
    
    if (typeof window.checkPadiapDatabase === 'function') {
        console.log('🚀 Lancement du diagnostic PADIAP...');
        window.checkPadiapDatabase();
    } else {
        console.error('❌ La fonction checkPadiapDatabase n\'est pas encore chargée. Attendez que la page soit complètement chargée.');
    }
};

async function loadAgents() {
    try {
        showLoading(true);

        if (!getAuthToken()) {
            console.warn('Pas de token JWT (stockage bloqué ou session expirée)');
            alert('Session absente ou stockage bloqué par le navigateur.\n\n' +
                '• Reconnectez-vous depuis la page d\'accueil.\n' +
                '• Si le message persiste : désactivez la "Prévention au suivi" pour ce site, ou utilisez une fenêtre normale (pas privée).');
            return;
        }
        
        const projectFilter = document.getElementById('projectFilter').value.trim();
        const startDate = document.getElementById('startDate').value;
        const endDate = document.getElementById('endDate').value;
        
        console.log('🔍 Chargement des agents avec filtres:');
        console.log('- Projet:', projectFilter || 'Tous les projets');
        console.log('- Date début:', startDate);
        console.log('- Date fin:', endDate);
        
        // Quand un projet et des dates sont sélectionnés : charger les agents qui ont
        // au moins une planification enregistrée sur cette période pour ce projet
        // (au lieu de tous les agents du projet) → affiche bien les 19+ agents PADIAP
        if (projectFilter && startDate && endDate) {
            const agentsUrl = `/api/planifications/agents?from=${encodeURIComponent(startDate)}&to=${encodeURIComponent(endDate)}&project=${encodeURIComponent(projectFilter)}`;
            console.log('📡 Chargement par planifications enregistrées:', agentsUrl);
            
            const headers = { 'Authorization': 'Bearer ' + getAuthToken() };
            let response = await fetch(agentsUrl, { headers });
            
            // Si 404 (route absente sur un ancien serveur), repli sur /api/users par projet
            if (response.status === 404) {
                console.warn('⚠️ /api/planifications/agents non disponible (404), repli sur /api/users?project=...');
                const fallbackUrl = '/api/users?project=' + encodeURIComponent(projectFilter);
                response = await fetch(fallbackUrl, { headers });
            }
            
            if (response.ok) {
                const data = await response.json();
                agents = data.data || data;
                console.log(`✅ ${agents.length} agents chargés pour "${projectFilter}" (${startDate} → ${endDate})`);
            } else {
                const errText = await response.text();
                console.error('API agents:', response.status, errText);
                if (response.status === 401) {
                    alert('Session expirée ou non reconnue. Veuillez vous reconnecter depuis la page d\'accueil.');
                    return;
                }
                if (response.status === 403) {
                    alert('Accès refusé. Votre compte n\'a pas les droits pour accéder à la planification consolidée (superviseur ou admin requis).');
                    return;
                }
                if (response.status >= 500) {
                    alert('Erreur serveur (' + response.status + '). Réessayez dans quelques instants.');
                    return;
                }
                alert('Erreur ' + response.status + ' lors du chargement des agents.');
                return;
            }
        } else {
            // Pas de projet ou dates manquantes : comportement habituel (liste des agents du projet ou tous)
            let url = '/api/users';
            const params = new URLSearchParams();
            if (projectFilter) {
                params.append('project', projectFilter);
                console.log('🎯 Filtre projet appliqué:', projectFilter);
            }
            if (startDate) params.append('start_date', startDate);
            if (endDate) params.append('end_date', endDate);
            if (params.toString()) url += '?' + params.toString();
            
            console.log('📡 URL appelée:', url);
            
            const response = await fetch(url, {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`
                }
            });
            
            if (response.ok) {
                const data = await response.json();
                agents = data.data || data;
            } else {
                const errText = await response.text();
                console.error('API users:', response.status, errText);
                if (response.status === 401) {
                    alert('Session expirée ou non reconnue. Veuillez vous reconnecter depuis la page d\'accueil.');
                    return;
                }
                if (response.status === 403) {
                    alert('Accès refusé. Votre compte n\'a pas les droits pour accéder à cette liste (superviseur ou admin requis).');
                    return;
                }
                if (response.status >= 500) {
                    alert('Erreur serveur (' + response.status + '). Réessayez dans quelques instants.');
                    return;
                }
                alert('Erreur ' + response.status + ' lors du chargement des agents.');
                return;
            }
        }
        
        console.log(`✅ ${agents.length} agents chargés pour le projet "${projectFilter || 'Tous'}"`);
        
        // Lancer automatiquement le diagnostic si le nombre semble incorrect (sans projet/dates par planifications)
        if (!projectFilter || !startDate || !endDate) {
            if (agents.length < 19 && projectFilter === 'PADIAP') {
                console.warn('⚠️ Nombre d\'agents suspect, lancement du diagnostic automatique...');
                setTimeout(() => { diagnosePlanningAgents(); }, 1000);
            }
        }
        
        if (agents.length > 0) {
            console.log('📋 Analyse détaillée des agents:');
            const projectCounts = {};
            agents.forEach(agent => {
                const projectName = agent.project_name || 'Non spécifié';
                projectCounts[projectName] = (projectCounts[projectName] || 0) + 1;
                console.log(`  - ${agent.name} (${agent.email}) → ${projectName}`);
            });
            console.log('📊 Répartition par projet:', projectCounts);
        } else {
            console.warn('⚠️ Aucun agent trouvé!');
        }
        
        displayAgents();
        document.getElementById('agentSelectionCard').style.display = 'block';
        
        const applyFiltersBtn = document.querySelector('button[onclick="applyFilters()"]');
        if (applyFiltersBtn) {
            applyFiltersBtn.innerHTML = `<i class="fas fa-filter me-2"></i>Appliquer les Filtres (${agents.length})`;
        }
        
        console.log(`✅ ${agents.length} agents chargés`);
    } catch (error) {
        console.error('❌ Erreur chargement agents:', error);
        const isStorage = (error.name === 'SecurityError') || (String(error.message).toLowerCase().includes('storage'));
        if (isStorage || !getAuthToken()) {
            alert('Accès au stockage bloqué par le navigateur (prévention au suivi).\n\nReconnectez-vous ou désactivez la prévention au suivi pour ce site.');
        } else if (error.name === 'TypeError' && error.message && (error.message.includes('fetch') || error.message.includes('network'))) {
            alert('Connexion au serveur impossible. Vérifiez votre réseau ou que l\'application est bien démarrée.');
        } else if (error.name === 'SyntaxError') {
            alert('Réponse du serveur invalide. Réessayez ou reconnectez-vous.');
        } else {
            alert('Erreur lors du chargement des agents : ' + (error.message || 'vérifiez la connexion ou reconnectez-vous.'));
        }
    } finally {
        showLoading(false);
    }
}

function displayAgents() {
    const agentsList = document.getElementById('agentsList');
    agentsList.innerHTML = '';
    
    agents.forEach((agent, index) => {
        const agentDiv = document.createElement('div');
        agentDiv.className = 'agent-checkbox';
        agentDiv.innerHTML = `
            <div class="form-check">
                <input class="form-check-input" type="checkbox" id="agent-${agent.id}" value="${agent.id}">
                <label class="form-check-label" for="agent-${agent.id}">
                    <div class="agent-header">
                        <strong>${agent.name || agent.email}</strong>
                        <span class="badge bg-primary ms-2">${agent.project_name || 'Non spécifié'}</span>
                    </div>
                    <div class="agent-location mt-1">
                        <i class="fas fa-map-marker-alt text-danger me-1"></i>
                        <strong>${agent.commune_name || agent.commune || 'N/A'}</strong>
                        ${agent.arrondissement_name ? `<span class="text-muted ms-1">(${agent.arrondissement_name}</span>` : ''}
                        ${agent.village_name ? `<span class="text-muted">, ${agent.village_name})</span>` : agent.arrondissement_name ? ')' : ''}
                        <span class="text-muted ms-2">${agent.department_name || agent.departement || 'N/A'}</span>
                    </div>
                </label>
            </div>
        `;
        
        agentsList.appendChild(agentDiv);
        
        // Ajouter l'event listener pour la sélection
        const checkbox = agentDiv.querySelector('input[type="checkbox"]');
        checkbox.addEventListener('change', (e) => updateAgentSelection(e.target));
    });
}

function updateAgentSelection(checkbox) {
    const agentDiv = checkbox.closest('.agent-checkbox');
    const agentId = parseInt(checkbox.value);
    
    if (checkbox.checked) {
        agentDiv.classList.add('selected');
        selectedAgents.push(agents.find(a => a.id === agentId));
    } else {
        agentDiv.classList.remove('selected');
        selectedAgents = selectedAgents.filter(a => a.id !== agentId);
    }
    
    updateSelectedAgentsCount();
}

function updateSelectedAgentsCount() {
    document.getElementById('selectedAgentsCount').textContent = selectedAgents.length;
}

async function generateConsolidatedPlanning() {
    if (selectedAgents.length === 0) {
        alert('⚠️ Veuillez sélectionner au moins un agent');
        return;
    }
    
    try {
        showLoading(true);
        
        const startDate = document.getElementById('startDate').value;
        const endDate = document.getElementById('endDate').value;
        const periodType = document.getElementById('periodType').value;
        
        console.log('🔄 Génération planning consolidé', { 
            agentsCount: selectedAgents.length, 
            startDate, 
            endDate, 
            periodType 
        });
        
        // Récupérer les planifications pour chaque agent sélectionné
        const currentProject = document.getElementById('projectFilter')?.value || '';
        const planningPromises = selectedAgents.map(async agent => {
            const params = new URLSearchParams();
            params.append('agent_id', agent.id);
            params.append('from', startDate);
            params.append('to', endDate);
            
            // Si un projet est sélectionné, filtrer aussi côté API
            if (currentProject) {
                params.append('project_name', currentProject);
            }

            console.log(`🔍 Recherche planifications pour ${agent.name} (ID: ${agent.id})`);

            const response = await fetch(`/api/planifications?${params.toString()}`, {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`
                }
            });
            
            if (response.ok) {
                const planifications = await response.json();
                const planifsArray = Array.isArray(planifications) ? planifications : [];
                
                console.log(`📊 ${planifsArray.length} planifications trouvées pour ${agent.name}`);
                
                // Afficher un avertissement si l'agent n'a pas de planifications
                if (planifsArray.length === 0) {
                    console.log(`⚠️ Aucune planification trouvée pour ${agent.name} dans la période ${startDate} → ${endDate}`);
                }

                // Calculer le nombre total d'heures planifiées pour cet agent sur la période
                const totalHours = planifsArray.reduce((sum, p) => {
                    const startTime = p.planned_start_time || p.start_time || p.heure_debut || null;
                    const endTime = p.planned_end_time || p.end_time || p.heure_fin || null;
                    
                    if (!startTime || !endTime) return sum;
                    
                    const [sh, sm] = String(startTime).split(':').map(Number);
                    const [eh, em] = String(endTime).split(':').map(Number);
                    if (isNaN(sh) || isNaN(sm) || isNaN(eh) || isNaN(em)) return sum;
                    
                    const startMinutes = sh * 60 + sm;
                    const endMinutes = eh * 60 + em;
                    const diffMinutes = Math.max(0, endMinutes - startMinutes);
                    
                    return sum + diffMinutes / 60;
                }, 0);
                
                return {
                    agent: agent,
                    planifications: planifsArray,
                    totalHours: totalHours
                };
            } else {
                console.error(`❌ Erreur récupération planifications pour ${agent.name}:`, response.status);
                return {
                    agent: agent,
                    planifications: [],
                    totalHours: 0
                };
            }
        });
        
        const results = await Promise.all(planningPromises);
        consolidatedPlanning = results;
        
        // Analyser les résultats et afficher des statistiques
        const agentsAvecPlanifs = results.filter(r => r.planifications.length > 0).length;
        const agentsSansPlanifs = results.filter(r => r.planifications.length === 0).length;
        const totalPlanifs = results.reduce((sum, r) => sum + r.planifications.length, 0);
        const totalHoursAllAgents = results.reduce((sum, r) => sum + (r.totalHours || 0), 0);
        
        console.log(`📋 Résultats: ${agentsAvecPlanifs} agents avec planifications, ${agentsSansPlanifs} sans, ${totalPlanifs} planifications totales, ${totalHoursAllAgents.toFixed(1)}h planifiées`);
        
        // Afficher un message informatif si des agents n'ont pas de planifications
        if (agentsSansPlanifs > 0) {
            const agentsSansNoms = results
                .filter(r => r.planifications.length === 0)
                .map(r => r.agent.name)
                .join(', ');
            
            console.log(`⚠️ Agents sans planifications: ${agentsSansNoms}`);
            
            // Optionnel: afficher une notification à l'utilisateur
            const notification = document.createElement('div');
            notification.className = 'alert alert-warning alert-dismissible fade show';
            notification.innerHTML = `
                <strong><i class="fas fa-exclamation-triangle me-2"></i>Information:</strong> 
                ${agentsSansPlanifs} agent(s) n'ont pas de planifications pour cette période: 
                <em>${agentsSansNoms}</em>. 
                Vérifiez qu'ils ont bien créé leurs planifications individuelles.
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            `;
            
            // Insérer la notification avant le conteneur Gantt
            const ganttContainer = document.getElementById('ganttContainer');
            ganttContainer.parentNode.insertBefore(notification, ganttContainer);
        }
        
        // Mettre à jour les statistiques
        updateStatistics();
        
        // Générer le diagramme de Gantt
        generateGanttChart();
        
        // Mettre à jour le titre dynamique
        updatePlanningTitle();
        
        // Afficher les résultats
        document.getElementById('statsCard').style.display = 'block';
        document.getElementById('ganttContainer').style.display = 'block';
        document.getElementById('exportButtons').style.display = 'block';
        
        console.log(`✅ Planning consolidé généré pour ${selectedAgents.length} agents (${agentsAvecPlanifs} avec données)`);
        
    } catch (error) {
        console.error('❌ Erreur génération planning:', error);
        alert('⚠️ Erreur lors de la génération du planning consolidé: ' + error.message);
    } finally {
        showLoading(false);
    }
}

function updateStatistics() {
    const totalActivities = consolidatedPlanning.reduce((sum, p) => sum + p.planifications.length, 0);
    const totalHours = consolidatedPlanning.reduce((sum, p) => sum + (p.totalHours || 0), 0);
    const startDate = new Date(document.getElementById('startDate').value);
    const endDate = new Date(document.getElementById('endDate').value);
    const periodDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;
    const projects = [...new Set(selectedAgents.map(a => a.project_name).filter(p => p))];
    
    document.getElementById('totalActivitiesCount').textContent = totalActivities;
    document.getElementById('periodDaysCount').textContent = periodDays;
    document.getElementById('projectsCount').textContent = projects.length;

    const totalHoursElement = document.getElementById('totalHoursCount');
    const maxAgentElement = document.getElementById('maxHoursAgent');
    const minAgentElement = document.getElementById('minHoursAgent');

    if (totalHoursElement) {
        totalHoursElement.textContent = `${totalHours.toFixed(1)}h`;
    }

    // Déterminer l'agent qui a le plus et le moins planifié (sur ceux qui ont des heures > 0)
    const agentsWithHours = consolidatedPlanning.filter(p => (p.totalHours || 0) > 0);
    if (agentsWithHours.length > 0 && maxAgentElement && minAgentElement) {
        let maxAgent = agentsWithHours[0];
        let minAgent = agentsWithHours[0];

        agentsWithHours.forEach(p => {
            if (p.totalHours > maxAgent.totalHours) maxAgent = p;
            if (p.totalHours < minAgent.totalHours) minAgent = p;
        });

        const maxName = maxAgent.agent.name || maxAgent.agent.email || 'N/A';
        const minName = minAgent.agent.name || minAgent.agent.email || 'N/A';

        maxAgentElement.textContent = `Agent le plus planifié: ${maxName} (${maxAgent.totalHours.toFixed(1)}h)`;
        minAgentElement.textContent = `Agent le moins planifié: ${minName} (${minAgent.totalHours.toFixed(1)}h)`;
    } else {
        if (maxAgentElement) maxAgentElement.textContent = 'Agent le plus planifié: -';
        if (minAgentElement) minAgentElement.textContent = 'Agent le moins planifié: -';
    }
}

function updatePlanningTitle() {
    const projectSelect = document.getElementById('projectFilter');
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    
    const projectName = projectSelect.value || 'Tous projets';
    const projectNameElement = document.getElementById('projectName');
    const dateRangeElement = document.getElementById('dateRange');
    const agentCountElement = document.getElementById('agentCount');
    const currentDateTimeElement = document.getElementById('currentDateTime');
    
    // Mettre à jour le nom du projet avec style
    if (projectName === 'Tous projets') {
        projectNameElement.innerHTML = '<span class="text-secondary">Tous Projets</span>';
    } else {
        projectNameElement.innerHTML = `<span class="text-primary fw-bold">${projectName}</span>`;
    }
    
    // Mettre à jour la période
    if (startDate && endDate) {
        const start = new Date(startDate).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const end = new Date(endDate).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
        dateRangeElement.textContent = `Du ${start} au ${end}`;
    } else {
        dateRangeElement.textContent = 'Période non définie';
    }
    
    // Mettre à jour le nombre d'agents
    if (consolidatedPlanning && consolidatedPlanning.length > 0) {
        agentCountElement.textContent = `${consolidatedPlanning.length} agents`;
        agentCountElement.className = 'badge bg-success ms-2';
    } else {
        agentCountElement.textContent = '0 agent';
        agentCountElement.className = 'badge bg-secondary ms-2';
    }
    
    // Mettre à jour l'heure de génération
    const now = new Date();
    currentDateTimeElement.textContent = now.toLocaleString('fr-FR', { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function generateGanttChart() {
    const ganttChart = document.getElementById('ganttChart');
    const startDate = new Date(document.getElementById('startDate').value);
    const endDate = new Date(document.getElementById('endDate').value);
    
    // Créer l'en-tête du Gantt
    const headerHtml = createGanttHeader(startDate, endDate);
    
    // Créer les lignes pour chaque agent
    const rowsHtml = consolidatedPlanning.map((agentData, index) => {
        return createGanttRow(agentData, startDate, endDate, index);
    }).join('');
    
    ganttChart.innerHTML = `
        <div class="gantt-header">
            ${headerHtml}
        </div>
        <div class="gantt-body">
            ${rowsHtml}
        </div>
    `;
}

function createGanttHeader(startDate, endDate) {
    const days = [];
    const current = new Date(startDate);
    
    while (current <= endDate) {
        days.push(new Date(current));
        current.setDate(current.getDate() + 1);
    }
    
    // Calculer la largeur minimale pour chaque colonne de jour
    const dayWidth = Math.max(60, Math.floor(1200 / days.length)); // Minimum 60px, maximum basé sur 1200px total
    
    return `
        <div class="row g-0">
            <div class="col-2" style="min-width: 200px; max-width: 250px;"><strong>Agent</strong></div>
            <div class="col-10" style="min-width: ${dayWidth * days.length}px; overflow-x: auto;">
                <div class="row g-0" style="width: ${dayWidth * days.length}px;">
                    ${days.map(day => `
                        <div class="col" style="min-width: ${dayWidth}px; max-width: ${dayWidth}px; text-align: center; border: 1px solid #dee2e6; background-color: #f8f9fa; font-weight: bold; padding: 4px;">
                            <small>${day.getDate()}/${day.getMonth() + 1}</small>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
}

function createGanttRow(agentData, startDate, endDate, agentIndex) {
    const agent = agentData.agent;
    const planifications = agentData.planifications;
    
    // Calculer le nombre de jours et la largeur
    const days = [];
    const current = new Date(startDate);
    while (current <= endDate) {
        days.push(new Date(current));
        current.setDate(current.getDate() + 1);
    }
    
    const dayWidth = Math.max(60, Math.floor(1200 / days.length));
    
    // Créer les cellules pour chaque jour
    const dayCells = days.map(day => {
        const currentStr = day.toISOString().split('T')[0];
        const dayPlanifications = planifications.filter(p => p.date === currentStr);
        
        let dayContent = '';
        if (dayPlanifications.length > 0) {
            dayContent = dayPlanifications.map(p => {
                const activityName = p.activity_name || p.activity || 'Activité';
                const note = p.note || p.description || '';
                const displayText = note ? `${activityName} - ${note}` : activityName;
                
                return `
                    <div class="gantt-task agent-${(agentIndex % 5) + 1}" 
                         title="${displayText}"
                         style="font-size: 8px; line-height: 1.1; padding: 1px; margin: 1px 0; border-radius: 3px; cursor: pointer; white-space: normal; word-wrap: break-word;">
                        <strong>${activityName}</strong>
                        ${note ? `<br><small style="font-size: 7px;">${note}</small>` : ''}
                    </div>
                `;
            }).join('');
        }
        
        return `
            <div class="col" style="min-width: ${dayWidth}px; max-width: ${dayWidth}px; border: 1px solid #dee2e6; min-height: 50px; padding: 2px; vertical-align: top;">
                ${dayContent}
            </div>
        `;
    }).join('');
    
    return `
        <div class="row g-0 border-bottom">
            <div class="col-2" style="min-width: 200px; max-width: 250px; padding: 8px; border: 1px solid #dee2e6;">
                <div class="agent-gantt-header">
                    <strong style="font-size: 11px;">
                        ${agent.name || agent.email}
                        ${typeof agentData.totalHours === 'number' && agentData.totalHours > 0 ? ` (${agentData.totalHours.toFixed(1)}h)` : ''}
                    </strong>
                    <span class="badge bg-secondary ms-1" style="font-size: 9px;">${agent.project_name || 'N/A'}</span>
                </div>
                <div class="agent-gantt-location" style="font-size: 10px;">
                    <i class="fas fa-map-marker-alt text-danger"></i>
                    <strong>${agent.commune_name || agent.commune || 'N/A'}</strong>
                    <small class="text-muted"> (${agent.department_name || agent.departement || 'N/A'})</small>
                </div>
            </div>
            <div class="col-10" style="overflow-x: auto; min-width: ${dayWidth * days.length}px;">
                <div class="row g-0" style="width: ${dayWidth * days.length}px;">
                    ${dayCells}
                </div>
            </div>
        </div>
    `;
}

function zoomIn() {
    currentZoom = Math.min(currentZoom * 1.2, 3);
    applyZoom();
}

function zoomOut() {
    currentZoom = Math.max(currentZoom / 1.2, 0.5);
    applyZoom();
}

function resetZoom() {
    currentZoom = 1;
    applyZoom();
}

function applyZoom() {
    const ganttChart = document.getElementById('ganttChart');
    ganttChart.style.transform = `scale(${currentZoom})`;
    ganttChart.style.transformOrigin = 'top left';
}

function showLoading(show) {
    const spinner = document.getElementById('loadingSpinner');
    if (spinner) spinner.style.display = show ? 'block' : 'none';
}

async function exportToHTML() {
    try {
        showLoading(true);
        
        const startDate = new Date(document.getElementById('startDate').value);
        const endDate = new Date(document.getElementById('endDate').value);
        const projectSelect = document.getElementById('projectFilter');
        const projectName = projectSelect.value || 'Tous Projets';
        
        // Récupérer les valeurs de résumé actuellement affichées
        const selectedAgentsCount = document.getElementById('selectedAgentsCount')?.textContent || '0';
        const totalActivitiesCount = document.getElementById('totalActivitiesCount')?.textContent || '0';
        const periodDaysCount = document.getElementById('periodDaysCount')?.textContent || '0';
        const projectsCount = document.getElementById('projectsCount')?.textContent || '0';
        const totalHoursCount = document.getElementById('totalHoursCount')?.textContent || '0h';
        const maxHoursAgent = document.getElementById('maxHoursAgent')?.textContent || 'Agent le plus planifié: -';
        const minHoursAgent = document.getElementById('minHoursAgent')?.textContent || 'Agent le moins planifié: -';
        
        // Créer le contenu HTML
        let htmlContent = `
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Planning Consolidé ${projectName} - ${formatDate(startDate)} au ${formatDate(endDate)}</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet">
    <style>
        body { font-size: 12px; }
        .gantt-header { background-color: #f8f9fa; font-weight: bold; }
        .gantt-row { border-bottom: 1px solid #dee2e6; }
        .gantt-task { 
            padding: 4px; 
            margin: 2px 0; 
            border-radius: 4px; 
            font-size: 10px; 
            cursor: pointer;
        }
        .agent-1 { background-color: #ff6b6b; color: white; }
        .agent-2 { background-color: #4ecdc4; color: white; }
        .agent-3 { background-color: #45b7d1; color: white; }
        .agent-4 { background-color: #f9ca24; color: black; }
        .agent-5 { background-color: #6c5ce7; color: white; }
        .agent-info { padding: 8px; }
        .agent-name { font-weight: bold; margin-bottom: 4px; }
        .agent-location { font-size: 11px; color: #666; }
        .day-cell { 
            border: 1px solid #dee2e6; 
            min-height: 50px; 
            padding: 2px;
            vertical-align: top;
        }
        .header-cell {
            border: 1px solid #dee2e6;
            text-align: center;
            background-color: #e9ecef;
            font-weight: bold;
            padding: 4px;
        }
        .report-header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 2rem;
            text-align: center;
            margin-bottom: 2rem;
            border-radius: 8px;
        }
        .report-title {
            font-size: 2rem;
            font-weight: bold;
            margin-bottom: 0.5rem;
        }
        .report-subtitle {
            font-size: 1.1rem;
            opacity: 0.9;
        }
        @media print {
            body { font-size: 10px; }
            .no-print { display: none; }
        }
    </style>
</head>
<body>
    <div class="container-fluid">
        <div class="report-header">
            <div class="report-title">
                <i class="fas fa-calendar-alt me-2"></i>
                Planning Consolidé ${projectName}
            </div>
            <div class="report-subtitle">
                Du ${formatDate(startDate)} au ${formatDate(endDate)}
            </div>
            <div class="report-subtitle">
                <small>Généré le ${new Date().toLocaleString('fr-FR')}</small>
            </div>
        </div>
        
        <!-- Bande de résumé -->
        <div class="row text-center mb-4">
            <div class="col-md-2 col-6 mb-2">
                <h4>${selectedAgentsCount}</h4>
                <p class="mb-0">Agents sélectionnés</p>
            </div>
            <div class="col-md-2 col-6 mb-2">
                <h4>${totalActivitiesCount}</h4>
                <p class="mb-0">Activités planifiées</p>
            </div>
            <div class="col-md-2 col-6 mb-2">
                <h4>${periodDaysCount}</h4>
                <p class="mb-0">Jours dans la période</p>
            </div>
            <div class="col-md-2 col-6 mb-2">
                <h4>${projectsCount}</h4>
                <p class="mb-0">Projets concernés</p>
            </div>
            <div class="col-md-2 col-6 mb-2">
                <h4>${totalHoursCount}</h4>
                <p class="mb-0">Heures planifiées</p>
            </div>
            <div class="col-md-2 col-12 mb-2 text-start">
                <div><strong>${maxHoursAgent}</strong></div>
                <div><strong>${minHoursAgent}</strong></div>
            </div>
        </div>
        
        <table class="table table-bordered table-sm">
            <thead class="gantt-header">
                <tr>
                    <th style="width: 25%;">Agent</th>
        `;
        
        // Ajouter les en-têtes de jours
        const current = new Date(startDate);
        while (current <= endDate) {
            htmlContent += `<th class="header-cell" style="width: ${80/consolidatedPlanning.length}%;">${current.getDate()}/${current.getMonth() + 1}</th>`;
            current.setDate(current.getDate() + 1);
        }
        
        htmlContent += `
                </tr>
            </thead>
            <tbody>
        `;
        
        // Ajouter les lignes pour chaque agent
        consolidatedPlanning.forEach((agentData, index) => {
            const agent = agentData.agent;
            const planifications = agentData.planifications;
            
            htmlContent += `
                <tr class="gantt-row">
                    <td class="agent-info">
                        <div class="agent-name">${agent.name || agent.email}</div>
                        <div class="agent-location">
                            <i class="fas fa-map-marker-alt text-danger"></i>
                            <strong>${agent.commune_name || agent.commune || 'N/A'}</strong>
                            <small>(${agent.department_name || agent.departement || 'N/A'})</small>
                        </div>
                    </td>
            `;
            
            // Ajouter les cellules pour chaque jour
            const dayCurrent = new Date(startDate);
            while (dayCurrent <= endDate) {
                const currentStr = dayCurrent.toISOString().split('T')[0];
                const dayPlanifications = planifications.filter(p => p.date === currentStr);
                
                let dayContent = '';
                if (dayPlanifications.length > 0) {
                    dayContent = dayPlanifications.map(p => {
                        const activityName = p.activity_name || p.activity || 'Activité';
                        const note = p.note || p.description || '';
                        const displayText = note ? `${activityName} - ${note}` : activityName;
                        
                        return `
                            <div class="gantt-task agent-${(index % 5) + 1}" title="${displayText}">
                                <strong>${activityName.length > 20 ? activityName.substring(0, 20) + '...' : activityName}</strong>
                                ${note ? `<br><small>${note.length > 25 ? note.substring(0, 25) + '...' : note}</small>` : ''}
                            </div>
                        `;
                    }).join('');
                }
                
                htmlContent += `<td class="day-cell">${dayContent}</td>`;
                dayCurrent.setDate(dayCurrent.getDate() + 1);
            }
            
            htmlContent += '</tr>';
        });
        
        htmlContent += `
            </tbody>
        </table>
        
        <div class="row mt-4 no-print">
            <div class="col-12">
                <p class="text-center text-muted">
                    <small>Planning consolidé généré depuis l'application Presence CCR-B</small>
                </p>
            </div>
        </div>
    </div>
    
    <script>
        // Fonction d'impression automatique
        window.onload = function() {
            setTimeout(() => {
                window.print();
            }, 500);
        };
    </script>
</body>
</html>`;
        
        // Créer un blob et télécharger
        const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `planning-consolide-${formatDate(startDate)}-${formatDate(endDate)}.html`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        showLoading(false);
        
    } catch (error) {
        console.error('Erreur export HTML:', error);
        alert('Erreur lors de l\'export HTML: ' + error.message);
        showLoading(false);
    }
}

function formatDate(date) {
    return date.toLocaleDateString('fr-FR', { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric' 
    }).replace(/\//g, '-');
}

async function exportToExcel() {
    try {
        showLoading(true);
        
        // Préparer les données pour Excel
        const excelData = prepareExcelData();
        
        // Créer le workbook
        const wb = XLSX.utils.book_new();
        
        // Créer la feuille principale
        const ws = XLSX.utils.json_to_sheet(excelData);
        XLSX.utils.book_append_sheet(wb, ws, 'Planning Consolidé');
        
        // Créer une feuille par agent
        consolidatedPlanning.forEach(agentData => {
            const agentSheetData = prepareAgentSheetData(agentData);
            const agentWs = XLSX.utils.json_to_sheet(agentSheetData);
            XLSX.utils.book_append_sheet(wb, agentWs, agentData.agent.name || agentData.agent.email);
        });
        
        // Générer le fichier
        const fileName = `planning-consolidated-${new Date().toISOString().split('T')[0]}.xlsx`;
        XLSX.writeFile(wb, fileName);
        
        console.log('✅ Export Excel réussi');
    } catch (error) {
        console.error('❌ Erreur export Excel:', error);
        alert('⚠️ Erreur lors de l\'export Excel');
    } finally {
        showLoading(false);
    }
}

function prepareExcelData() {
    const data = [];
    const startDate = new Date(document.getElementById('startDate').value);
    const endDate = new Date(document.getElementById('endDate').value);
    
    // En-tête
    const headers = ['Agent', 'Projet', 'Département', 'Commune'];
    const current = new Date(startDate);
    while (current <= endDate) {
        headers.push(current.toLocaleDateString('fr-FR', { month: 'short', day: 'numeric' }));
        current.setDate(current.getDate() + 1);
    }
    data.push(headers);
    
    // Données pour chaque agent
    consolidatedPlanning.forEach(agentData => {
        const agent = agentData.agent;
        const planifications = agentData.planifications;
        const row = [
            agent.name || agent.email,
            agent.project_name || 'N/A',
            agent.department_name || agent.departement || 'N/A',
            agent.commune_name || agent.commune || 'N/A'
        ];
        
        // Ajouter les activités pour chaque jour
        const dayCurrent = new Date(startDate);
        while (dayCurrent <= endDate) {
            const currentStr = dayCurrent.toISOString().split('T')[0];
            const dayPlanifications = planifications.filter(p => p.date === currentStr);
            
            if (dayPlanifications.length > 0) {
                const activities = dayPlanifications.map(p => {
                    const activityName = p.activity_name || p.activity || 'Activité';
                    const note = p.note || p.description || '';
                    return note ? `${activityName} - ${note}` : activityName;
                });
                row.push(activities.join(', '));
            } else {
                row.push('');
            }
            
            dayCurrent.setDate(dayCurrent.getDate() + 1);
        }
        
        data.push(row);
    });
    
    return data;
}

function prepareAgentSheetData(agentData) {
    const data = [];
    const agent = agentData.agent;
    const planifications = agentData.planifications;
    
    // En-tête
    data.push(['Date', 'Activité', 'Note', 'Statut']);
    
    // Données
    planifications.forEach(planification => {
        data.push([
            planification.date,
            planification.activity_name || planification.activity || 'N/A',
            planification.note || planification.description || '',
            planification.status || 'Planifié'
        ]);
    });
    
    return data;
}

async function exportToPDF() {
    try {
        showLoading(true);
        
        const element = document.getElementById('ganttContainer');
        
        const pdfExportScale = 1.35;
        const pdfJpegQuality = 0.82;
        const pdfMaxCanvasWidthPx = 2800;

        let canvas = await html2canvas(element, {
            scale: pdfExportScale,
            useCORS: true,
            allowTaint: true,
            logging: false,
            backgroundColor: '#ffffff'
        });

        if (canvas.width > pdfMaxCanvasWidthPx) {
            const tw = pdfMaxCanvasWidthPx;
            const th = Math.max(1, Math.round(canvas.height * (tw / canvas.width)));
            const scaled = document.createElement('canvas');
            scaled.width = tw;
            scaled.height = th;
            const sctx = scaled.getContext('2d');
            sctx.imageSmoothingEnabled = true;
            sctx.imageSmoothingQuality = 'high';
            sctx.drawImage(canvas, 0, 0, tw, th);
            canvas = scaled;
        }

        const pdfMaxCanvasHeightPx = 10000;
        if (canvas.height > pdfMaxCanvasHeightPx) {
            const th = pdfMaxCanvasHeightPx;
            const tw = Math.max(1, Math.round(canvas.width * (th / canvas.height)));
            const scaled = document.createElement('canvas');
            scaled.width = tw;
            scaled.height = th;
            const sctx = scaled.getContext('2d');
            sctx.imageSmoothingEnabled = true;
            sctx.imageSmoothingQuality = 'high';
            sctx.drawImage(canvas, 0, 0, tw, th);
            canvas = scaled;
        }
        
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4',
            compress: true
        });
        
        const imgData = canvas.toDataURL('image/jpeg', pdfJpegQuality);
        const imgWidth = 297; // Largeur A4 en paysage
        const pageHeight = 210; // Hauteur A4
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let heightLeft = imgHeight;
        let position = 0;
        
        // Ajouter l'en-tête
        pdf.setFontSize(16);
        pdf.text('Planning Consolidé - Presence CCR-B', 20, 20);
        
        pdf.setFontSize(12);
        const periodText = `Période: ${document.getElementById('startDate').value} au ${document.getElementById('endDate').value}`;
        pdf.text(periodText, 20, 30);
        
        const agentsText = `Agents: ${selectedAgents.map(a => a.name || a.email).join(', ')}`;
        pdf.text(agentsText, 20, 40);
        
        // Ajouter l'image
        position = 50;
        pdf.addImage(imgData, 'JPEG', 20, position, imgWidth - 40, (imgHeight - 40));
        
        // Sauvegarder le PDF
        const fileName = `planning-consolidated-${new Date().toISOString().split('T')[0]}.pdf`;
        pdf.save(fileName);
        
        console.log('✅ Export PDF réussi');
    } catch (error) {
        console.error('❌ Erreur export PDF:', error);
        alert('⚠️ Erreur lors de l\'export PDF');
    } finally {
        showLoading(false);
    }
}
