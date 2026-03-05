// Diagnostic Planning Consolidée - Script Principal
class PlanningDiagnostic {
    constructor() {
        this.results = {
            totalAgents: 0,
            padiapAgents: 0,
            totalPlans: 0,
            padiapPlans: 0,
            agentsWithPlans: 0,
            issues: [],
            recommendations: []
        };
        this.jwt = localStorage.getItem('jwt');
        this.init();
    }
    
    init() {
        this.log('🔋 Initialisation du diagnostic...', 'info');
        this.checkAuth();
    }
    
    checkAuth() {
        if (!this.jwt) {
            this.log('❌ JWT manquant - redirection vers la page de connexion', 'error');
            this.results.issues.push('Utilisateur non connecté');
            this.updateRecommendations();
            return false;
        }
        
        try {
            const payload = JSON.parse(atob(this.jwt.split('.')[1]));
            this.log(`✅ Utilisateur connecté: ${payload.email} (${payload.role})`, 'success');
            return true;
        } catch (e) {
            this.log('❌ JWT invalide', 'error');
            this.results.issues.push('JWT invalide');
            return false;
        }
    }
    
    async runFullDiagnostic() {
        this.log('🚀 Lancement du diagnostic complet...', 'info');
        this.showLoading(true);
        this.clearResults();
        this.updateProgress(0);
        
        try {
            // Étape 1: Test de connexion
            this.updateProgress(10);
            await this.testConnection();
            
            // Étape 2: Test des agents
            this.updateProgress(30);
            await this.testAgents();
            
            // Étape 3: Test des planifications
            this.updateProgress(50);
            await this.testPlanifications();
            
            // Étape 4: Test PADIAP spécifique
            this.updateProgress(70);
            await this.testPadiap();
            
            // Étape 5: Analyse des incohérences
            this.updateProgress(85);
            await this.analyzeInconsistencies();
            
            // Étape 6: Génération des recommandations
            this.updateProgress(100);
            this.generateRecommendations();
            
            this.log('✅ Diagnostic terminé avec succès!', 'success');
            
        } catch (error) {
            this.log(`❌ Erreur during diagnostic: ${error.message}`, 'error');
            this.results.issues.push(`Erreur: ${error.message}`);
        } finally {
            this.showLoading(false);
            setTimeout(() => this.updateProgress(0), 2000);
        }
    }
    
    async testConnection() {
        this.log('🔍 Test de connexion au serveur...', 'info');
        
        try {
            const response = await fetch('/api/profile', {
                headers: { 'Authorization': `Bearer ${this.jwt}` }
            });
            
            if (response.ok) {
                const profile = await response.json();
                this.log(`✅ Connexion réussie - Profil: ${profile.email} (${profile.role})`, 'success');
                this.displayConnectionStatus(true, profile);
            } else {
                throw new Error(`Status: ${response.status}`);
            }
        } catch (error) {
            this.log(`❌ Erreur de connexion: ${error.message}`, 'error');
            this.results.issues.push('Erreur de connexion au serveur');
            this.displayConnectionStatus(false, null);
        }
    }
    
    async testAgents() {
        this.log('👥 Test des agents disponibles...', 'info');
        
        try {
            // Test sans filtre
            const allResponse = await fetch('/api/users', {
                headers: { 'Authorization': `Bearer ${this.jwt}` }
            });
            
            if (!allResponse.ok) {
                throw new Error(`Erreur /api/users: ${allResponse.status}`);
            }
            
            const allData = await allResponse.json();
            const allAgents = allData.data || [];
            this.results.totalAgents = allAgents.length;
            
            this.log(`✅ ${allAgents.length} agents trouvés au total`, 'success');
            
            // Analyse des projets
            const projects = [...new Set(allAgents.map(u => u.project_name).filter(p => p))];
            this.log(`📁 Projets disponibles: ${projects.join(', ')}`, 'info');
            
            // Test avec filtre PADIAP
            const padiapResponse = await fetch('/api/users?project=PADIAP', {
                headers: { 'Authorization': `Bearer ${this.jwt}` }
            });
            
            if (!padiapResponse.ok) {
                throw new Error(`Erreur /api/users?project=PADIAP: ${padiapResponse.status}`);
            }
            
            const padiapData = await padiapResponse.json();
            const padiapAgents = padiapData.data || [];
            this.results.padiapAgents = padiapAgents.length;
            
            this.log(`🎯 ${padiapAgents.length} agents PADIAP trouvés avec filtre`, 'success');
            
            // Vérification d'incohérence
            const expectedPadiap = allAgents.filter(u => u.project_name === 'PADIAP').length;
            if (expectedPadiap !== padiapAgents.length) {
                const discrepancy = expectedPadiap - padiapAgents.length;
                this.log(`⚠️ INCOHÉRENCE: ${expectedPadiap} attendus vs ${padiapAgents.length} reçus (${discrepancy} manquants)`, 'warning');
                this.results.issues.push(`${discrepancy} agents PADIAP manquants dans le filtre`);
            }
            
            this.displayAgentsResults(allAgents, padiapAgents);
            this.updateStats();
            
        } catch (error) {
            this.log(`❌ Erreur test agents: ${error.message}`, 'error');
            this.results.issues.push(`Erreur agents: ${error.message}`);
        }
    }
    
    async testPlanifications() {
        this.log('📅 Test des planifications...', 'info');
        
        try {
            // Test sans filtre
            const allResponse = await fetch('/api/planifications', {
                headers: { 'Authorization': `Bearer ${this.jwt}` }
            });
            
            if (!allResponse.ok) {
                throw new Error(`Erreur /api/planifications: ${allResponse.status}`);
            }
            
            const allData = await allResponse.json();
            const allPlans = allData.data || allData || [];
            this.results.totalPlans = allPlans.length;
            
            this.log(`✅ ${allPlans.length} planifications totales trouvées`, 'success');
            
            if (allPlans.length > 0) {
                // Analyse des dates
                const dates = [...new Set(allPlans.map(p => p.date))].sort();
                this.log(`📅 Période: ${dates[0]} → ${dates[dates.length-1]}`, 'info');
                
                // Analyse des agents avec planifications
                const agentsWithPlans = [...new Set(allPlans.map(p => p.user_id))];
                this.results.agentsWithPlans = agentsWithPlans.length;
                this.log(`👥 ${agentsWithPlans.length} agents distincts ont planifié`, 'info');
                
                // Analyse PADIAP
                const padiapPlans = allPlans.filter(p => p.project_name === 'PADIAP');
                const padiapAgents = [...new Set(padiapPlans.map(p => p.user_id))];
                this.results.padiapPlans = padiapPlans.length;
                
                this.log(`🎯 ${padiapAgents.length} agents PADIAP avec planifications (${padiapPlans.length} plans)`, 'success');
                
                this.displayPlanificationsResults(allPlans, padiapPlans);
            } else {
                this.log('⚠️ Aucune planification trouvée dans la base', 'warning');
                this.results.issues.push('Aucune planification disponible');
            }
            
            this.updateStats();
            
        } catch (error) {
            this.log(`❌ Erreur test planifications: ${error.message}`, 'error');
            this.results.issues.push(`Erreur planifications: ${error.message}`);
        }
    }
    
    async testPadiap() {
        this.log('🎯 Test spécifique PADIAP...', 'info');
        
        try {
            // Récupérer les dates actuelles de l'interface
            const startDate = '2026-03-02'; // Semaine du 02 mars
            const endDate = '2026-03-08';
            
            this.log(`📅 Test période: ${startDate} → ${endDate}`, 'info');
            
            // Test des planifications PADIAP pour cette période
            const weekResponse = await fetch(`/api/planifications?from=${startDate}&to=${endDate}`, {
                headers: { 'Authorization': `Bearer ${this.jwt}` }
            });
            
            if (!weekResponse.ok) {
                throw new Error(`Erreur planifications semaine: ${weekResponse.status}`);
            }
            
            const weekData = await weekResponse.json();
            const weekPlans = weekData.data || weekData || [];
            
            const weekPadiapPlans = weekPlans.filter(p => p.project_name === 'PADIAP');
            const weekPadiapAgents = [...new Set(weekPadiapPlans.map(p => p.user_id))];
            
            this.log(`📊 Semaine du 02 mars: ${weekPadiapAgents.length} agents PADIAP avec planifications`, 'info');
            
            if (weekPadiapAgents.length === 0 && this.results.padiapPlans > 0) {
                this.log('⚠️ Les agents PADIAP ont planifié mais pas dans cette semaine!', 'warning');
                this.results.issues.push('Les planifications PADIAP ne sont pas dans la semaine du 02 mars');
                
                // Chercher les dates réelles des planifications PADIAP
                const allResponse = await fetch('/api/planifications', {
                    headers: { 'Authorization': `Bearer ${this.jwt}` }
                });
                
                if (allResponse.ok) {
                    const allData = await allResponse.json();
                    const allPlans = allData.data || allData || [];
                    const padiapPlans = allPlans.filter(p => p.project_name === 'PADIAP');
                    const padiapDates = [...new Set(padiapPlans.map(p => p.date))].sort();
                    
                    this.log('📅 Dates réelles des planifications PADIAP:', 'info');
                    padiapDates.forEach(date => {
                        const count = padiapPlans.filter(p => p.date === date).length;
                        this.log(`  - ${date}: ${count} planifications`, 'info');
                    });
                    
                    this.displayPadiapDates(padiapDates, padiapPlans);
                }
            }
            
            this.displayPadiapResults(weekPadiapAgents, weekPadiapPlans);
            
        } catch (error) {
            this.log(`❌ Erreur test PADIAP: ${error.message}`, 'error');
            this.results.issues.push(`Erreur PADIAP: ${error.message}`);
        }
    }
    
    async analyzeInconsistencies() {
        this.log('🔍 Analyse des incohérences...', 'info');
        
        const inconsistencies = [];
        
        // Vérifier si le nombre d'agents PADIAP correspond
        if (this.results.padiapAgents > 0 && this.results.agentsWithPlans > 0) {
            if (this.results.padiapAgents < this.results.agentsWithPlans) {
                inconsistencies.push({
                    type: 'agents_missing',
                    description: `${this.results.agentsWithPlans - this.results.padiapAgents} agents avec planifications ne sont pas PADIAP`
                });
            }
        }
        
        // Vérifier si les planifications PADIAP correspondent aux agents
        if (this.results.padiapAgents > 0 && this.results.padiapPlans > 0) {
            const ratio = this.results.padiapPlans / this.results.padiapAgents;
            if (ratio < 1) {
                inconsistencies.push({
                    type: 'plans_missing',
                    description: `Ratio planifications/agents PADIAP: ${ratio.toFixed(2)} (devrait être ≥ 1)`
                });
            }
        }
        
        // Vérifier le problème principal: 13 vs 19
        if (this.results.padiapAgents === 13) {
            inconsistencies.push({
                type: 'main_issue',
                description: 'Problème principal: seulement 13 agents PADIAP affichés au lieu de 19 attendus'
            });
        }
        
        this.results.inconsistencies = inconsistencies;
        
        if (inconsistencies.length > 0) {
            this.log(`⚠️ ${inconsistencies.length} incohérences détectées:`, 'warning');
            inconsistencies.forEach(inc => {
                this.log(`  - ${inc.description}`, 'warning');
            });
        } else {
            this.log('✅ Aucune incohérence détectée', 'success');
        }
        
        this.displayInconsistencies(inconsistencies);
    }
    
    generateRecommendations() {
        this.log('💡 Génération des recommandations...', 'info');
        
        const recommendations = [];
        
        if (!this.jwt) {
            recommendations.push({
                priority: 'high',
                title: 'Connexion requise',
                description: 'Veuillez vous connecter pour accéder au diagnostic',
                action: 'Se connecter'
            });
        }
        
        if (this.results.issues.includes('Erreur de connexion au serveur')) {
            recommendations.push({
                priority: 'high',
                title: 'Vérifier le serveur',
                description: 'Le serveur ne répond pas. Vérifiez que le serveur est démarré.',
                action: 'Démarrer le serveur avec npm run dev'
            });
        }
        
        if (this.results.padiapAgents === 13) {
            recommendations.push({
                priority: 'high',
                title: 'Problème de filtrage PADIAP',
                description: 'Le filtre PADIAP ne retourne que 13 agents au lieu de 19. Vérifiez l\'endpoint /api/users?project=PADIAP',
                action: 'Corriger la requête SQL dans le backend'
            });
        }
        
        if (this.results.padiapPlans === 0 && this.results.padiapAgents > 0) {
            recommendations.push({
                priority: 'medium',
                title: 'Aucune planification PADIAP',
                description: 'Les agents PADIAP existent mais n\'ont pas de planifications. Vérifiez les dates ou demandez aux agents de planifier.',
                action: 'Vérifier les dates ou contacter les agents'
            });
        }
        
        if (this.results.totalPlans === 0) {
            recommendations.push({
                priority: 'medium',
                title: 'Aucune planification',
                description: 'Aucune planification trouvée dans la base. Les agents n\'ont peut-être pas encore planifié.',
                action: 'Demander aux agents de planifier leurs activités'
            });
        }
        
        this.results.recommendations = recommendations;
        this.displayRecommendations(recommendations);
        
        this.log(`✅ ${recommendations.length} recommandations générées`, 'success');
    }
    
    // Méthodes d'affichage
    displayConnectionStatus(success, profile) {
        const resultsSection = document.getElementById('resultsSection');
        const statusClass = success ? 'status-success' : 'status-error';
        const icon = success ? 'fa-check-circle' : 'fa-exclamation-circle';
        const title = success ? 'Connexion Réussie' : 'Erreur de Connexion';
        
        const html = `
            <div class="status-card ${statusClass}">
                <h5><i class="fas ${icon} me-2"></i>${title}</h5>
                ${success ? `
                    <p><strong>Email:</strong> ${profile.email}</p>
                    <p><strong>Rôle:</strong> ${profile.role}</p>
                    <p><strong>ID:</strong> ${profile.id}</p>
                ` : '<p>Impossible de se connecter au serveur</p>'}
            </div>
        `;
        
        resultsSection.innerHTML = html;
    }
    
    displayAgentsResults(allAgents, padiapAgents) {
        const resultsSection = document.getElementById('resultsSection');
        let html = `
            <div class="status-card">
                <h5><i class="fas fa-users me-2"></i>Résultats des Agents</h5>
                <div class="row">
                    <div class="col-md-6">
                        <h6>📊 Statistiques</h6>
                        <p><strong>Total:</strong> ${allAgents.length} agents</p>
                        <p><strong>PADIAP:</strong> ${padiapAgents.length} agents</p>
                    </div>
                    <div class="col-md-6">
                        <h6>🎯 Agents PADIAP</h6>
                        <div style="max-height: 200px; overflow-y: auto;">
        `;
        
        padiapAgents.slice(0, 5).forEach(agent => {
            html += `
                <div class="agent-card">
                    <div class="agent-name">${agent.name}</div>
                    <div class="agent-email">${agent.email}</div>
                    <div class="agent-project">PADIAP</div>
                </div>
            `;
        });
        
        if (padiapAgents.length > 5) {
            html += `<p class="text-muted">... et ${padiapAgents.length - 5} autres</p>`;
        }
        
        html += `
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        resultsSection.innerHTML = html;
    }
    
    displayPlanificationsResults(allPlans, padiapPlans) {
        const resultsSection = document.getElementById('resultsSection');
        let html = `
            <div class="status-card">
                <h5><i class="fas fa-calendar me-2"></i>Résultats des Planifications</h5>
                <div class="row">
                    <div class="col-md-6">
                        <h6>📊 Statistiques</h6>
                        <p><strong>Total:</strong> ${allPlans.length} planifications</p>
                        <p><strong>PADIAP:</strong> ${padiapPlans.length} planifications</p>
                        <p><strong>Agents avec plans:</strong> ${this.results.agentsWithPlans}</p>
                    </div>
                    <div class="col-md-6">
                        <h6>📅 Dernières planifications PADIAP</h6>
                        <div style="max-height: 200px; overflow-y: auto;">
        `;
        
        padiapPlans.slice(-5).forEach(plan => {
            html += `
                <div class="agent-card">
                    <div class="agent-name">${plan.date}</div>
                    <div class="agent-email">Agent ID: ${plan.user_id}</div>
                    <div class="agent-project">${plan.activities || 'N/A'}</div>
                </div>
            `;
        });
        
        html += `
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        resultsSection.innerHTML = html;
    }
    
    displayPadiapResults(weekAgents, weekPlans) {
        const resultsSection = document.getElementById('resultsSection');
        
        const statusClass = weekAgents.length > 0 ? 'status-success' : 'status-warning';
        const icon = weekAgents.length > 0 ? 'fa-check-circle' : 'fa-exclamation-triangle';
        
        const html = `
            <div class="status-card ${statusClass}">
                <h5><i class="fas ${icon} me-2"></i>Résultats PADIAP (Semaine du 02 mars)</h5>
                <p><strong>Agents avec planifications:</strong> ${weekAgents.length}</p>
                <p><strong>Planifications totales:</strong> ${weekPlans.length}</p>
                ${weekAgents.length === 0 ? 
                    '<p class="text-warning">⚠️ Aucun agent PADIAP n\'a planifié cette semaine</p>' : 
                    '<p class="text-success">✅ Agents PADIAP ont planifié cette semaine</p>'
                }
            </div>
        `;
        
        resultsSection.innerHTML = html;
    }
    
    displayPadiapDates(dates, plans) {
        const resultsSection = document.getElementById('resultsSection');
        
        let html = `
            <div class="status-card status-info">
                <h5><i class="fas fa-calendar-alt me-2"></i>Dates des Planifications PADIAP</h5>
                <div class="row">
        `;
        
        dates.slice(0, 10).forEach(date => {
            const count = plans.filter(p => p.date === date).length;
            html += `
                <div class="col-md-6 col-lg-4">
                    <div class="agent-card">
                        <div class="agent-name">${date}</div>
                        <div class="agent-email">${count} planifications</div>
                    </div>
                </div>
            `;
        });
        
        if (dates.length > 10) {
            html += `<div class="col-12"><p class="text-muted">... et ${dates.length - 10} autres dates</p></div>`;
        }
        
        html += `
                </div>
            </div>
        `;
        
        resultsSection.innerHTML = html;
    }
    
    displayInconsistencies(inconsistencies) {
        if (inconsistencies.length === 0) return;
        
        const resultsSection = document.getElementById('resultsSection');
        
        let html = `
            <div class="status-card status-error">
                <h5><i class="fas fa-exclamation-triangle me-2"></i>Incohérences Détectées</h5>
        `;
        
        inconsistencies.forEach(inc => {
            html += `
                <div class="recommendation-card">
                    <div class="recommendation-title">${inc.type}</div>
                    <div>${inc.description}</div>
                </div>
            `;
        });
        
        html += `</div>`;
        resultsSection.innerHTML = html;
    }
    
    displayRecommendations(recommendations) {
        const recommendationsSection = document.getElementById('recommendationsSection');
        
        if (recommendations.length === 0) {
            recommendationsSection.innerHTML = `
                <div class="status-card status-success">
                    <h5><i class="fas fa-check-circle me-2"></i>Excellent!</h5>
                    <p>Aucun problème détecté. Le système fonctionne correctement.</p>
                </div>
            `;
            return;
        }
        
        let html = `
            <div class="status-card">
                <h5><i class="fas fa-lightbulb me-2"></i>Recommandations</h5>
        `;
        
        recommendations.forEach(rec => {
            const priorityClass = rec.priority === 'high' ? 'status-error' : 
                                 rec.priority === 'medium' ? 'status-warning' : 'status-info';
            
            html += `
                <div class="recommendation-card ${priorityClass}">
                    <div class="recommendation-title">
                        ${rec.priority === 'high' ? '🔴' : rec.priority === 'medium' ? '🟡' : '🔵'} 
                        ${rec.title}
                    </div>
                    <div>${rec.description}</div>
                    <div class="mt-2">
                        <strong>Action:</strong> ${rec.action}
                    </div>
                </div>
            `;
        });
        
        html += `</div>`;
        recommendationsSection.innerHTML = html;
    }
    
    // Méthodes utilitaires
    updateStats() {
        document.getElementById('totalAgents').textContent = this.results.totalAgents;
        document.getElementById('padiapAgents').textContent = this.results.padiapAgents;
        document.getElementById('totalPlans').textContent = this.results.totalPlans;
        document.getElementById('padiapPlans').textContent = this.results.padiapPlans;
    }
    
    updateProgress(percent) {
        const progressBar = document.getElementById('diagnosticProgress');
        progressBar.style.width = `${percent}%`;
        progressBar.textContent = `${percent}%`;
    }
    
    showLoading(show) {
        const spinner = document.getElementById('loadingSpinner');
        if (show) {
            spinner.classList.add('active');
        } else {
            spinner.classList.remove('active');
        }
    }
    
    clearResults() {
        document.getElementById('resultsSection').innerHTML = '';
        document.getElementById('recommendationsSection').innerHTML = '';
        this.results = {
            totalAgents: 0,
            padiapAgents: 0,
            totalPlans: 0,
            padiapPlans: 0,
            agentsWithPlans: 0,
            issues: [],
            recommendations: []
        };
        this.updateStats();
    }
    
    log(message, type = 'info') {
        const logOutput = document.getElementById('logOutput');
        const timestamp = new Date().toLocaleTimeString();
        const logClass = `log-${type}`;
        
        const logEntry = document.createElement('div');
        logEntry.className = logClass;
        logEntry.textContent = `[${timestamp}] ${message}`;
        
        logOutput.appendChild(logEntry);
        logOutput.scrollTop = logOutput.scrollHeight;
        
        // Limiter le nombre de logs
        const logs = logOutput.children;
        if (logs.length > 100) {
            logOutput.removeChild(logs[0]);
        }
    }
    
    clearLogs() {
        document.getElementById('logOutput').innerHTML = '<div class="log-info">🔋 Logs effacés...</div>';
    }
    
    async testDirectPadiap() {
        this.log('🔍 Test Direct PADIAP (nouveau filtrage)...', 'info');
        
        try {
            // Test direct de l'endpoint /api/users avec le nouveau filtrage
            this.log('📡 Test /api/users?project=PADIAP avec nouveau filtrage...', 'info');
            
            const response = await fetch('/api/users?project=PADIAP', {
                headers: { 'Authorization': `Bearer ${this.jwt}` }
            });
            
            if (!response.ok) {
                throw new Error(`Erreur: ${response.status}`);
            }
            
            const data = await response.json();
            const padiapAgents = data.data || [];
            
            this.log(`✅ ${padiapAgents.length} agents PADIAP trouvés avec nouveau filtrage`, 'success');
            
            if (padiapAgents.length > 0) {
                this.log('🔍 Agents PADIAP trouvés:', 'info');
                padiapAgents.slice(0, 10).forEach((agent, i) => {
                    this.log(`  ${i+1}. ${agent.name} (${agent.email}) - project_name: "${agent.project_name}"`, 'info');
                });
                if (padiapAgents.length > 10) {
                    this.log(`  ... et ${padiapAgents.length - 10} autres`, 'info');
                }
            }
            
            // Mettre à jour les statistiques
            this.results.padiapAgents = padiapAgents.length;
            this.updateStats();
            
            // Afficher les résultats
            this.displayDirectPadiapResults(padiapAgents);
            
        } catch (error) {
            this.log(`❌ Erreur test direct PADIAP: ${error.message}`, 'error');
            this.results.issues.push(`Erreur direct PADIAP: ${error.message}`);
        }
    }
    
    displayDirectPadiapResults(agents) {
        const resultsSection = document.getElementById('resultsSection');
        
        const statusClass = agents.length >= 28 ? 'status-success' : 
                           agents.length >= 19 ? 'status-warning' : 'status-error';
        const icon = agents.length >= 28 ? 'fa-check-circle' : 
                    agents.length >= 19 ? 'fa-exclamation-triangle' : 'fa-times-circle';
        const title = agents.length >= 28 ? 'Succès - Tous les agents PADIAP trouvés' : 
                     agents.length >= 19 ? 'Partiel - Certains agents manquent' : 
                     'Échec - Peu d\'agents trouvés';
        
        const html = `
            <div class="status-card ${statusClass}">
                <h5><i class="fas ${icon} me-2"></i>${title}</h5>
                <p><strong>Agents PADIAP trouvés:</strong> ${agents.length}</p>
                <p><strong>Attendu:</strong> 28 agents</p>
                ${agents.length < 28 ? 
                    `<p class="text-warning">⚠️ Il manque ${28 - agents.length} agents</p>` : 
                    '<p class="text-success">✅ Tous les agents PADIAP sont trouvés!</p>'
                }
                <div class="mt-3">
                    <h6>Liste des agents:</h6>
                    <div style="max-height: 300px; overflow-y: auto;">
        `;
        
        agents.slice(0, 10).forEach(agent => {
            html += `
                <div class="agent-card">
                    <div class="agent-name">${agent.name}</div>
                    <div class="agent-email">${agent.email}</div>
                    <div class="agent-project">${agent.project_name}</div>
                </div>
            `;
        });
        
        if (agents.length > 10) {
            html += `<p class="text-muted">... et ${agents.length - 10} autres</p>`;
        }
        
        html += `
                    </div>
                </div>
            </div>
        `;
        
        resultsSection.innerHTML = html;
    }
    
    async testNewEndpoint() {
        this.log('🧪 Test Nouvel Endpoint (séparé)...', 'info');
        
        try {
            // Test du nouvel endpoint /api/test-padiap-fix
            this.log('📡 Test /api/test-padiap-fix...', 'info');
            
            const response = await fetch('/api/test-padiap-fix', {
                headers: { 'Authorization': `Bearer ${this.jwt}` }
            });
            
            if (!response.ok) {
                throw new Error(`Erreur: ${response.status}`);
            }
            
            const data = await response.json();
            
            this.log(`✅ ${data.padiap_agents} agents PADIAP trouvés avec nouvel endpoint`, 'success');
            this.log(`📊 ${data.total_users} utilisateurs totaux analysés`, 'info');
            
            if (data.variations) {
                this.log('🔍 Variations de project_name:', 'info');
                Object.entries(data.variations).forEach(([project, count]) => {
                    this.log(`  "${project}": ${count} agents`, 'info');
                });
            }
            
            // Mettre à jour les statistiques
            this.results.padiapAgents = data.padiap_agents;
            this.updateStats();
            
            // Afficher les résultats
            this.displayNewEndpointResults(data);
            
        } catch (error) {
            this.log(`❌ Erreur test nouvel endpoint: ${error.message}`, 'error');
            this.results.issues.push(`Erreur nouvel endpoint: ${error.message}`);
        }
    }
    
    displayNewEndpointResults(data) {
        const resultsSection = document.getElementById('resultsSection');
        
        const statusClass = data.padiap_agents >= 28 ? 'status-success' : 
                           data.padiap_agents >= 19 ? 'status-warning' : 'status-error';
        const icon = data.padiap_agents >= 28 ? 'fa-check-circle' : 
                    data.padiap_agents >= 19 ? 'fa-exclamation-triangle' : 'fa-times-circle';
        const title = data.padiap_agents >= 28 ? 'Succès - Tous les agents PADIAP trouvés' : 
                     data.padiap_agents >= 19 ? 'Partiel - Certains agents manquent' : 
                     'Échec - Peu d\'agents trouvés';
        
        let variationsHtml = '';
        if (data.variations) {
            variationsHtml = '<h6>Variations de project_name:</h6>';
            Object.entries(data.variations).forEach(([project, count]) => {
                variationsHtml += `<p><strong>"${project}"</strong>: ${count} agents</p>`;
            });
        }
        
        const html = `
            <div class="status-card ${statusClass}">
                <h5><i class="fas ${icon} me-2"></i>${title}</h5>
                <p><strong>Agents PADIAP trouvés:</strong> ${data.padiap_agents}</p>
                <p><strong>Total utilisateurs:</strong> ${data.total_users}</p>
                <p><strong>Attendu:</strong> 28 agents</p>
                ${data.padiap_agents < 28 ? 
                    `<p class="text-warning">⚠️ Il manque ${28 - data.padiap_agents} agents</p>` : 
                    '<p class="text-success">✅ Tous les agents PADIAP sont trouvés!</p>'
                }
                <div class="mt-3">
                    ${variationsHtml}
                    <h6>Liste des agents:</h6>
                    <div style="max-height: 300px; overflow-y: auto;">
        `;
        
        data.agents.slice(0, 10).forEach(agent => {
            html += `
                <div class="agent-card">
                    <div class="agent-name">${agent.name}</div>
                    <div class="agent-email">${agent.email}</div>
                    <div class="agent-project">${agent.project_name}</div>
                </div>
            `;
        });
        
        if (data.agents.length > 10) {
            html += `<p class="text-muted">... et ${data.agents.length - 10} autres</p>`;
        }
        
        html += `
                    </div>
                </div>
            </div>
        `;
        
        resultsSection.innerHTML = html;
    }
}

// Fonctions globales pour les boutons
let diagnostic;

function runFullDiagnostic() {
    if (!diagnostic) {
        diagnostic = new PlanningDiagnostic();
    }
    diagnostic.runFullDiagnostic();
}

function testAgents() {
    if (!diagnostic) {
        diagnostic = new PlanningDiagnostic();
    }
    diagnostic.testAgents();
}

function testPlanifications() {
    if (!diagnostic) {
        diagnostic = new PlanningDiagnostic();
    }
    diagnostic.testPlanifications();
}

function testPadiap() {
    if (!diagnostic) {
        diagnostic = new PlanningDiagnostic();
    }
    diagnostic.testPadiap();
}

function testDirectPadiap() {
    if (!diagnostic) {
        diagnostic = new PlanningDiagnostic();
    }
    diagnostic.testDirectPadiap();
}

function testNewEndpoint() {
    if (!diagnostic) {
        diagnostic = new PlanningDiagnostic();
    }
    diagnostic.testNewEndpoint();
}

// Initialisation au chargement de la page
document.addEventListener('DOMContentLoaded', function() {
    diagnostic = new PlanningDiagnostic();
});
