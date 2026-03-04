(function () {
  const apiBase = '/api';
  let activities = [];
  let projects = [];
  let agents = [];
  let supervisors = [];
  let currentUser = null;
  let isAdmin = false;             // Admin strict
  let isSuperAdmin = false;        // Super admin (accès complet)
  let isSupervisor = false;    // Superviseur (doit voir tous les agents)
  let hasExtendedAccess = false;   // Admin ou superviseur (accès multi-agents)
  let currentUserId = null;
  let currentUserProject = null;
  let cachedActivityData = null; // Cache pour les données d'activités

  const normalizeProjectName = (name) => (name || '').toString().trim().toLowerCase();
  const formatProjectName = (name) => {
    const trimmed = (name || '').toString().trim();
    return trimmed || 'Non spécifié';
  };
  const getStatProjectSlug = (stat) => normalizeProjectName(stat?.normalized_project || stat?.project_name);

  const extractArrayFromResponse = (payload, preferredKeys = []) => {
    if (!payload) return [];
    if (Array.isArray(payload)) return payload;

    const candidateKeys = [
      ...preferredKeys,
      'items',
      'data',
      'results',
      'records',
      'rows',
      'planifications',
      'activities',
      'checkins',
      'validations',
      'agents',
      'users'
    ];

    for (const key of candidateKeys) {
      if (Array.isArray(payload?.[key])) {
        return payload[key];
      }
    }

    if (typeof payload === 'object') {
      const firstArray = Object.values(payload).find(Array.isArray);
      if (firstArray) return firstArray;
    }

    return [];
  };

  // Constantes pour l'authentification (déclarées au début)
  const DEFAULT_TOKEN_CANDIDATES = ['jwt', 'access_token', 'token', 'sb-access-token', 'sb:token'];

  // Initialisation
  document.addEventListener('DOMContentLoaded', () => {
    initializePage();
    setupEventListeners();
    // Charger automatiquement le suivi des activités au chargement
    setTimeout(() => {
      loadActivityFollowUp();
    }, 1000);

    // Ajouter l'écouteur pour le filtre projet du tableau de suivi
    const activityProjectFilter = document.getElementById('activity-project-filter');
    if (activityProjectFilter) {
      activityProjectFilter.addEventListener('change', () => {
        console.log('🔄 Filtre projet du tableau de suivi changé:', activityProjectFilter.value);
        loadActivityFollowUp();
      });
    }
  });

  /**
   * Recharge les activités du tableau d'évaluation et met à jour le suivi
   */
  async function reloadActivitiesAndFollowUp() {
    try {
      await loadActivities();
      displayActivityFollowUp(activities);
    } catch (error) {
      console.error('Erreur lors du rechargement:', error);
    }
  }

  /**
   * Charge le tableau de suivi des activités par agent (utilise les mêmes données que le tableau d'évaluation)
   */
  async function loadActivityFollowUp() {
    const tbody = document.getElementById('activity-follow-up-body');

    if (!tbody) {
      console.warn('Element activity-follow-up-body not found');
      return;
    }

    // Afficher le chargement
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="text-center py-4">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">Chargement...</span>
          </div>
        </td>
      </tr>
    `;

    try {
      // Utiliser les mêmes données que le tableau d'évaluation
      // Si les activités ne sont pas encore chargées, les charger d'abord
      if (activities.length === 0) {
        await loadActivities();
      }

      // Attendre un peu pour s'assurer que les activités sont chargées
      await new Promise(resolve => setTimeout(resolve, 100));

      // Afficher les données dans le tableau de suivi
      displayActivityFollowUp(activities);

    } catch (error) {
      console.error('Erreur lors du chargement du suivi des activités:', error);
      tbody.innerHTML = `
        <tr>
          <td colspan="9" class="text-center py-4">
            <div class="alert alert-danger">
              <i class="bi bi-exclamation-triangle-fill me-2"></i>
              Erreur lors du chargement: ${escapeHtml(error.message)}
            </div>
          </td>
        </tr>
      `;
    }
  }

  /**
   * Affiche les données de suivi des activités dans le tableau (utilise les données du tableau d'évaluation)
   */
  function displayActivityFollowUp(rawActivities) {
    const tbody = document.getElementById('activity-follow-up-body');
    const projectFilter = document.getElementById('project-filter');

    if (!tbody) {
      console.error('❌ tbody non trouvé');
      return;
    }

    console.log('🚀 Début displayActivityFollowUp avec:', {
      rawActivitiesCount: rawActivities ? rawActivities.length : 0,
      tbodyExists: !!tbody,
      projectFilterValue: projectFilter?.value
    });

    // Obtenir tous les agents du projet sélectionné
    let projectAgents = agents;
    if (projectFilter && projectFilter.value) {
      const normalizedSelectedProject = normalizeProjectName(projectFilter.value);
      projectAgents = agents.filter(agent => 
        normalizeProjectName(agent.project_name) === normalizedSelectedProject
      );
    }
    
    // Pour les non-superviseurs et non-superadmins, forcer le filtre sur leur projet et leur utilisateur
    if (!hasExtendedAccess && currentUserId) {
      const currentAgent = agents.find(a => a.id === currentUserId);
      if (currentAgent) {
        // Mettre à jour le filtre de projet avec le projet de l'agent
        if (projectFilter) {
          projectFilter.value = currentAgent.project_name || '';
          projectFilter.disabled = true; // Désactiver le filtre de projet
          projectFilter.title = 'Filtre de projet désactivé pour votre rôle';
        }
        
        // Désactiver le filtre d'agent
        const agentFilter = document.getElementById('agent-filter') || document.getElementById('agent-select');
        if (agentFilter) {
          agentFilter.value = currentUserId;
          agentFilter.disabled = true;
          agentFilter.title = 'Filtre d\'agent désactivé pour votre rôle';
        }

        // Mettre à jour le titre pour indiquer que seules les données personnelles sont affichées
        const titleElement = document.querySelector('h1, h2, h3, h4, h5, h6');
        if (titleElement) {
          titleElement.textContent = 'Mon suivi d\'activités';
        }
      }
    }

    // Pour les non-superviseurs et non-superadmins, ne garder que leur propre entrée
    if (!hasExtendedAccess && currentUserId) {
      projectAgents = projectAgents.filter(agent => agent.id === currentUserId);
    }

    // Définir selectedProject en fonction du filtre de projet
    const selectedProject = projectFilter ? projectFilter.value : null;
    
    console.log('📊 Agents du projet:', {
      selectedProject,
      totalAgents: projectAgents.length,
      agentsWithActivities: rawActivities ? rawActivities.length : 0,
      isAdmin,
      currentUserId
    });

    if (!projectAgents || projectAgents.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" class="text-center py-4">
            <div class="alert alert-info">
              <i class="bi bi-info-circle me-2"></i>
              ${!isAdmin && currentUserId ? 'Aucune activité planifiée pour le moment' : 'Aucun agent trouvé pour ce projet'}
            </div>
          </td>
        </tr>
      `;
      return;
    }

    // Grouper les activités par agent et calculer les statistiques
    let agentsStats = new Map();

    // Initialiser tous les agents du projet avec des statistiques vides
    projectAgents.forEach(agent => {
      const agentName = agent.name || `${agent.first_name || ''} ${agent.last_name || ''}`.trim() || agent.email;
      const projectDisplayName = formatProjectName(selectedProject || agent.project_name);
      const normalizedProject = normalizeProjectName(projectDisplayName);
      const agentKey = `${agentName}|${normalizedProject}`;

      agentsStats.set(agentKey, {
        agent_name: agentName,
        agent_id: agent.id,
        role: agent.role || 'agent',
        project_name: projectDisplayName,
        normalized_project: normalizedProject,
        total_activities: 0,
        realized_activities: 0,
        not_realized_activities: 0,
        in_progress_activities: 0,
        partially_realized_activities: 0,
        not_realized_list: [],
        has_activities: false,
        last_activity_date: null
      });
    });

    // Filtrer les activités selon le rôle
    let activitiesToProcess = [...(rawActivities || [])];
    
    // Pour les non-superviseurs et non-superadmins, ne garder que les activités de l'utilisateur
    if ((!isSupervisor && !isSuperAdmin) && currentUserId) {
      activitiesToProcess = activitiesToProcess.filter(activity => {
        const activityUserId = activity.user_id || activity.agent_id;
        return String(activityUserId) === String(currentUserId);
      });
      console.log(`🔒 Filtrage des activités pour l'utilisateur ${currentUserId}: ${activitiesToProcess.length} activités trouvées`);
    }

    // Appliquer TOUS les filtres sur les données BRUTES d'abord
    console.log('🔍 Application séquentielle des filtres sur les données brutes');

    // 1. Filtre par projet (si sélectionné)
    if (projectFilter && projectFilter.value) {
      const normalizedFilterProject = normalizeProjectName(projectFilter.value);
      console.log('🏗️ Filtrage par projet:', projectFilter.value);

      rawActivities = rawActivities.filter(activity => {
        const activityProject = activity.project_name || activity.agent?.project_name;
        return activityProject && normalizeProjectName(activityProject) === normalizedFilterProject;
      });

      console.log(`✅ Activités filtrées par projet: ${rawActivities.length} activités restantes`);
    }

    // 2. Filtre par agent (si admin/superviseur et agent sélectionné)
    if (hasExtendedAccess) {
      const agentFilter = document.getElementById('agent-filter') || document.getElementById('agent-select');
      if (agentFilter && agentFilter.value) {
        const selectedAgent = agents.find(a => a.id == agentFilter.value || a.email === agentFilter.value);
        if (selectedAgent) {
          console.log('🔍 Filtrage par agent sélectionné:', selectedAgent.name || selectedAgent.email);

          rawActivities = rawActivities.filter(activity => {
            const activityUserId = activity.user_id || activity.agent_id;
            const activityAgentId = activity.agent_id || activity.user_id;

            return String(activityUserId) === String(selectedAgent.id) ||
                   String(activityAgentId) === String(selectedAgent.id);
          });

          console.log(`✅ Activités filtrées pour l'agent ${selectedAgent.name || selectedAgent.email}: ${rawActivities.length} activités restantes`);
        }
      }
    }

    // 3. Filtre par superviseur (si admin/superviseur et superviseur sélectionné)
    if (hasExtendedAccess) {
      const supervisorFilter = document.getElementById('supervisor-filter');
      if (supervisorFilter && supervisorFilter.value) {
        const selectedSupervisorId = parseInt(supervisorFilter.value, 10);

        const subordinateAgents = agents.filter(agent => agent.supervisor_id === selectedSupervisorId);
        const subordinateAgentIds = subordinateAgents.map(agent => agent.id);

        console.log('🔍 Filtrage par superviseur sélectionné:', {
          supervisorId: selectedSupervisorId,
          subordinateAgents: subordinateAgents.length,
          agentIds: subordinateAgentIds
        });

        rawActivities = rawActivities.filter(activity => {
          const activityUserId = activity.user_id || activity.agent_id;
          const activityAgentId = activity.agent_id || activity.user_id;

          return subordinateAgentIds.includes(parseInt(activityUserId)) ||
                 subordinateAgentIds.includes(parseInt(activityAgentId));
        });

        console.log(`✅ Activités filtrées pour le superviseur: ${rawActivities.length} activités restantes`);
      }
    }

    // Maintenant recalculer les statistiques avec les données filtrées
    console.log('📊 Recalcul des statistiques avec les données filtrées');
    agentsStats = new Map();

    // Obtenir la liste des agents concernés par les activités filtrées
    const relevantAgentIds = new Set();
    rawActivities.forEach(activity => {
      const agentId = activity.user_id || activity.agent_id;
      if (agentId) relevantAgentIds.add(parseInt(agentId));
    });

    // Créer les statistiques pour les agents concernés
    const relevantAgents = agents.filter(agent => relevantAgentIds.has(agent.id));
    relevantAgents.forEach(agent => {
      const agentName = agent.name || `${agent.first_name || ''} ${agent.last_name || ''}`.trim() || agent.email;
      const projectDisplayName = formatProjectName(agent.project_name);
      const normalizedProject = normalizeProjectName(projectDisplayName);
      const agentKey = `${agentName}|${normalizedProject}`;

      agentsStats.set(agentKey, {
        agent_name: agentName,
        agent_id: agent.id,
        role: agent.role || 'agent',
        project_name: projectDisplayName,
        normalized_project: normalizedProject,
        total_activities: 0,
        realized_activities: 0,
        not_realized_activities: 0,
        in_progress_activities: 0,
        partially_realized_activities: 0,
        not_realized_list: [],
        has_activities: false,
        last_activity_date: null
      });
    });

    // Traiter les activités filtrées
    if (rawActivities.length > 0) {
      rawActivities.forEach(activity => {
        // Récupérer le nom de l'agent
        let agentName = 'Agent inconnu';
        let agentRole = 'agent';
        let projectName = activity.project_name || 'Non spécifié';

        // Si l'activité a des informations sur l'agent enrichies
        if (activity.agent) {
          agentName = activity.agent.name || `${activity.agent.first_name || ''} ${activity.agent.last_name || ''}`.trim() || activity.agent.email || `Agent ${activity.agent_id}`;
          agentRole = activity.agent.role || 'agent';
          projectName = activity.agent.project_name || activity.project_name || 'Non spécifié';
        } else if (activity.user_id || activity.agent_id) {
          const agent = agents.find(a => a.id === (activity.user_id || activity.agent_id));
          if (agent) {
            agentName = agent.name || `${agent.first_name || ''} ${agent.last_name || ''}`.trim() || agent.email;
            agentRole = agent.role || 'agent';
            projectName = agent.project_name || activity.project_name || 'Non spécifié';
          }
        }

        const projectDisplayName = formatProjectName(projectName);
        const normalizedProject = normalizeProjectName(projectDisplayName);
        const agentKey = `${agentName}|${normalizedProject}`;

        // Mettre à jour les statistiques si l'agent existe dans notre liste filtrée
        if (agentsStats.has(agentKey)) {
          const stats = agentsStats.get(agentKey);
          stats.project_name = projectDisplayName;
          stats.normalized_project = normalizedProject;
          stats.total_activities++;
          stats.has_activities = true;

          if (activity.date) {
            stats.last_activity_date = activity.date;
          }

          const statut = activity.resultat_journee;
          if (statut === 'realise') {
            stats.realized_activities++;
          } else if (statut === 'non_realise') {
            stats.not_realized_activities++;
            stats.not_realized_list.push({
              name: activity.description_activite || 'Activité non spécifiée',
              date: activity.date || 'Date non spécifiée',
              project: activity.project_name || projectName,
              id: activity.id
            });
          } else if (statut === 'en_cours') {
            stats.in_progress_activities++;
          } else if (statut === 'partiellement_realise') {
            stats.partially_realized_activities++;
          } else {
            stats.not_realized_activities++;
            stats.not_realized_list.push({
              name: activity.description_activite || 'Activité non spécifiée',
              date: activity.date || 'Date non spécifiée',
              project: activity.project_name || projectName,
              id: activity.id
            });
          }
        }
      });
    }

    // Extraire les projets uniques pour le filtre (tous les projets disponibles)
    const allProjects = [...new Set(agents.map(agent => agent.project_name).filter(p => p && p.trim()))];
    // Note: updateActivityProjectFilter() is already called in loadActivities(), so the activity filter should be populated

    // Les statistiques sont maintenant déjà filtrées selon tous les critères
    let filteredStats = Array.from(agentsStats.values());

    // Appliquer le filtre projet du tableau de suivi si sélectionné
    const activityProjectFilter = document.getElementById('activity-project-filter');
    if (activityProjectFilter && activityProjectFilter.value) {
      const selectedProject = normalizeProjectName(activityProjectFilter.value);
      filteredStats = filteredStats.filter(stats =>
        normalizeProjectName(stats.project_name) === selectedProject
      );
      console.log(`🏗️ Filtrage du tableau de suivi par projet: ${activityProjectFilter.value} (${filteredStats.length} agents restants)`);
    }

    console.log('📊 Statistiques finales après tous les filtres:', {
      totalAgents: filteredStats.length,
      totalActivities: rawActivities.length,
      filtersApplied: {
        project: projectFilter?.value || 'aucun',
        agent: hasExtendedAccess ? (document.getElementById('agent-filter')?.value || 'aucun') : 'non autorisé',
        supervisor: hasExtendedAccess ? (document.getElementById('supervisor-filter')?.value || 'aucun') : 'non autorisé'
      }
    });

    // Afficher quelques exemples de données filtrées pour vérifier
    if (filteredStats.length > 0) {
      console.log('📋 Exemples de statistiques filtrées:', filteredStats.slice(0, 3).map(s => ({
        agent: s.agent_name,
        project: s.project_name,
        totalActivities: s.total_activities
      })));
    }

    if (filteredStats.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" class="text-center py-4">
            <div class="alert alert-info">
              <i class="bi bi-info-circle me-2"></i>
              Aucune donnée trouvée pour le projet sélectionné
            </div>
          </td>
        </tr>
      `;
      return;
    }

    // Trier par nom d'agent
    filteredStats.sort((a, b) => a.agent_name.localeCompare(b.agent_name));

    const rows = filteredStats.map(stats => {
      // Calculer le taux d'exécution de la planification (TEP)
      const executionRate = calculateExecutionRate(stats.realized_activities, stats.total_activities);

      // Déterminer la classe de couleur pour le taux
      const executionRateClass = executionRate >= 80 ? 'text-success' : executionRate >= 60 ? 'text-warning' : 'text-danger';

      // Vérification de la cohérence des données
      const sumCategories = stats.realized_activities + stats.not_realized_activities + stats.in_progress_activities + stats.partially_realized_activities;
      const isConsistent = sumCategories === stats.total_activities;

      // Vérifier si l'agent a des activités
      const hasNoActivities = !stats.has_activities || stats.total_activities === 0;

      // Générer le message pour les agents sans activité
      const noActivityMessage = hasNoActivities ?
        `<div class="text-danger">
          <small><strong>Rien n'est planifié</strong></small>
          <br><small>depuis le ${new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</small>
        </div>` : '';

      return `
        <tr class="${hasNoActivities ? 'table-danger' : (!isConsistent ? 'table-warning' : '')}">
          <td>
            <div class="d-flex align-items-center">
              <div class="avatar-sm ${hasNoActivities ? 'bg-danger' : 'bg-primary'} text-white rounded-circle d-flex align-items-center justify-content-center me-2" style="width: 32px; height: 32px; font-size: 12px;">
                ${(stats.agent_name || 'Agent').charAt(0).toUpperCase()}
              </div>
              <div>
                <div class="fw-semibold ${hasNoActivities ? 'text-danger' : ''}">${escapeHtml(stats.agent_name || 'N/A')}</div>
                <small class="text-muted">${escapeHtml(stats.role || 'N/A')}</small>
                ${noActivityMessage}
                ${!isConsistent && !hasNoActivities ? '<br><small class="text-warning">⚠️ Incohérence</small>' : ''}
              </div>
            </div>
          </td>
          <td>
            <span class="badge ${hasNoActivities ? 'bg-danger' : 'bg-info'}">${escapeHtml(stats.project_name || 'N/A')}</span>
          </td>
          <td class="text-center">
            <span class="fw-bold ${hasNoActivities ? 'text-danger' : 'text-primary'}">${stats.total_activities || 0}</span>
            ${!isConsistent && !hasNoActivities ? `<br><small class="text-warning">Σ=${sumCategories}</small>` : ''}
          </td>
          <td class="text-center">
            <span class="fw-bold text-success">${stats.realized_activities || 0}</span>
          </td>
          <td class="text-center">
            <span class="fw-bold text-danger">${stats.not_realized_activities || 0}</span>
          </td>
          <td class="text-center">
            <span class="fw-bold text-warning">${stats.in_progress_activities || 0}</span>
          </td>
          <td class="text-center">
            <span class="fw-bold text-info">${stats.partially_realized_activities || 0}</span>
          </td>
          <td class="text-center">
            <span class="fw-bold ${executionRateClass}">${executionRate.toFixed(1)}%</span>
            <div class="progress mt-1" style="height: 4px;">
              <div class="progress-bar ${executionRate >= 80 ? 'bg-success' : executionRate >= 60 ? 'bg-warning' : 'bg-danger'}" 
                   style="width: ${executionRate}%"></div>
            </div>
          </td>
          <td>
            <div class="small">
              ${stats.not_realized_activities > 0 ?
          `<div class="mb-2">
                  <strong class="text-danger">📋 Activités non réalisées (${stats.not_realized_activities}):</strong>
                  ${stats.not_realized_list.map(item =>
            `<div class="mb-1 ms-2">
                      <div class="text-danger">• ${escapeHtml(item.name || 'N/A')}</div>
                      <div class="text-muted ms-2">📅 ${escapeHtml(item.date || 'N/A')} | 🏢 ${escapeHtml(item.project || 'N/A')}</div>
                    </div>`
          ).join('')}
                </div>` : ''
        }
              ${stats.partially_realized_activities > 0 ?
          `<div class="text-warning">
                  <strong>⚠️ ${stats.partially_realized_activities} activité(s) partiellement réalisée(s)</strong>
                </div>` : ''
        }
              ${stats.not_realized_activities === 0 && stats.partially_realized_activities === 0 ?
          '<span class="text-success">✅ Toutes activités réalisées</span>' : ''
        }
            </div>
          </td>
        </tr>
      `;
    }).join('');

    console.log('🎨 Génération du HTML terminée:', {
      rowsGenerated: rows.length > 0 ? 'OUI' : 'NON',
      rowsLength: rows.length,
      firstRowPreview: rows.substring(0, 100) + '...'
    });

    tbody.innerHTML = rows;

    // Ajouter la barre d'outils d'export pour le tableau principal
    addExportToolbar('activity-follow-up-body', filteredStats.length);

    // Ajouter le tableau récapitulatif avec classement TEP (utilisant les statistiques filtrées)
    displayTEPRanking(filteredStats);
  }

  /**
   * Ajoute une barre d'outils d'export pour un tableau
   */
  function addExportToolbar(tableId, statsCount) {
    const table = document.querySelector(`#${tableId}`).closest('table');
    if (!table) return;

    // Vérifier si la barre d'outils existe déjà
    const existingToolbar = table.parentNode.querySelector('.export-toolbar');
    if (existingToolbar) return;

    // Créer la barre d'outils
    const toolbar = document.createElement('div');
    toolbar.className = 'export-toolbar mb-2';
    toolbar.innerHTML = `
      <div class="d-flex justify-content-between align-items-center">
        <div class="text-muted small">
          <i class="fas fa-info-circle me-1"></i>
          Tableau de suivi des activités - ${statsCount || 0} agents affichés
        </div>
        <div class="btn-group" role="group">
          <button type="button" class="btn btn-outline-primary btn-sm" onclick="exportMainTableHTML()" title="Exporter ce tableau en HTML">
            <i class="fas fa-file-export me-1"></i>Exporter HTML
          </button>
          <button type="button" class="btn btn-outline-secondary btn-sm" onclick="exportAllTablesHTML()" title="Exporter tous les tableaux">
            <i class="fas fa-file-code me-1"></i>Tout exporter
          </button>
        </div>
      </div>
    `;

    // Insérer avant le tableau
    table.parentNode.insertBefore(toolbar, table);
  }

  /**
   * Affiche le tableau récapitulatif avec classement par TEP décroissant
   */
  function displayTEPRanking(filteredStats) {
    // Utiliser les statistiques filtrées passées en paramètre
    const completeStats = [...filteredStats];
    window.tepRankingStats = completeStats;

    // Trier par TEP décroissant
    const sortedByTEP = [...completeStats].sort((a, b) => {
      const tepA = calculateExecutionRate(a.realized_activities, a.total_activities);
      const tepB = calculateExecutionRate(b.realized_activities, b.total_activities);
      return tepB - tepA; // Décroissant
    });

    // Calculer le classement pondéré
    const weightedRanking = calculateWeightedRanking(completeStats);
    const sortedByWeighted = [...weightedRanking].sort((a, b) => b.weighted_score - a.weighted_score);

    // Obtenir tous les projets disponibles depuis la variable globale projects
    const availableProjects = [...new Set(projects.map(p => formatProjectName(p.name)))];

    console.log('🏆 Initialisation tableau TEP:', {
      totalAgents: completeStats.length,
      availableProjects,
      projectsInStats: [...new Set(completeStats.map(s => s.project_name))],
      agentsWithoutActivities: completeStats.filter(s => !s.has_activities).length
    });

    // Créer le HTML du tableau récapitulatif
    const rankingHTML = `
      <div class="card mt-5 border-0 shadow-lg">
        <div class="card-header bg-dark text-white">
          <div class="row align-items-center">
            <div class="card-header bg-gradient text-white">
          <div class="d-flex justify-content-between align-items-center">
            <div>
              <h5 class="mb-2">
                <i class="fas fa-trophy me-2 text-warning"></i>Classement des agents par Performance Pondérée
              </h5>
              <p class="mb-0 small">
                <i class="fas fa-chart-line me-1"></i>
                TEP = (Activités entièrement réalisées / Total planifié) × 100
                <br>
                <strong>Score pondéré</strong> = TEP × (log(activités) / log(max_activités_projet))
              </p>
            </div>
            <div class="d-flex gap-2">
              <button type="button" class="btn btn-outline-light btn-sm" onclick="switchRankingMode('weighted')" id="weighted-btn" title="Classement pondéré">
                <i class="fas fa-balance-scale me-1"></i>Pondéré
              </button>
              <button type="button" class="btn btn-outline-secondary btn-sm" onclick="switchRankingMode('tep')" id="tep-btn" title="Classement TEP pur">
                <i class="fas fa-percentage me-1"></i>TEP Pur
              </button>
              <button type="button" class="btn btn-outline-light btn-sm" onclick="exportTEPRankingHTML()" title="Exporter ce tableau">
                <i class="fas fa-download me-1"></i>Exporter
              </button>
            </div>
          </div>
        </div>
          </div>
        </div>
        <div class="card-body p-0">
          <!-- Filtre par projet pour le classement -->
          <div class="p-3 bg-light border-bottom">
            <div class="row align-items-center">
              <div class="col-md-4">
                <label for="ranking-project-filter" class="form-label fw-semibold mb-1">
                  <i class="fas fa-filter me-1"></i>Filtrer par projet
                </label>
                <select id="ranking-project-filter" class="form-select form-select-sm">
                  <option value="">Tous les projets</option>
                  ${availableProjects.map(project =>
      `<option value="${escapeHtml(project)}">${escapeHtml(project)}</option>`
    ).join('')}
                </select>
              </div>
              <div class="col-md-8">
                <div class="d-flex align-items-center justify-content-end h-100">
                  <small class="text-muted me-3">
                    <i class="fas fa-info-circle me-1"></i>
                    TEP = (Activités entièrement réalisées / Total planifié) × 100
                  </small>
                  <span id="ranking-count" class="badge bg-primary">
                    ${sortedByTEP.length} agents
                  </span>
                </div>
              </div>
            </div>
          </div>
          
          <div class="table-responsive">
            <table class="table table-hover mb-0">
              <thead class="table-dark">
                <tr>
                  <th class="text-center" style="width: 60px;">#</th>
                  <th>Agent</th>
                  <th class="text-center">Rôle</th>
                  <th class="text-center">Projet</th>
                  <th class="text-center">Total planifié</th>
                  <th class="text-center">Entièrement réalisé</th>
                  <th class="text-center">TEP (%)</th>
                  <th class="text-center">
                    <div class="d-flex flex-column align-items-center">
                      <span>Classement</span>
                      <small class="text-muted">Pondéré</small>
                    </div>
                  </th>
                  <th class="text-center">Performance</th>
                </tr>
              </thead>
              <tbody id="ranking-tbody">
                ${sortedByWeighted.map((stats, index) => {
      const tep = calculateExecutionRate(stats.realized_activities, stats.total_activities);
      const statsProjectSlug = getStatProjectSlug(stats);
      const rank = index + 1;
      const rankClass = rank <= 3 ? 'text-warning fw-bold' : '';
      const rankIcon = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank;

      // Trouver le classement TEP pour comparaison
      const tepRank = sortedByTEP.findIndex(s => s.agent_name === stats.agent_name && getStatProjectSlug(s) === statsProjectSlug) + 1;
      const rankChange = tepRank - rank;
      const rankChangeIcon = rankChange > 0 ? '📈' : rankChange < 0 ? '📉' : '➡️';
      const rankChangeClass = rankChange > 0 ? 'text-success' : rankChange < 0 ? 'text-danger' : 'text-muted';

      // Déterminer la performance basée sur le score pondéré
      let performanceBadge = '';
      let performanceClass = '';
      const weightedScore = stats.weighted_score || 0;

      if (weightedScore >= 80) {
        performanceBadge = '<span class="badge bg-success">Excellent</span>';
        performanceClass = 'table-success';
      } else if (weightedScore >= 60) {
        performanceBadge = '<span class="badge bg-info">Bon</span>';
        performanceClass = 'table-info';
      } else if (weightedScore >= 40) {
        performanceBadge = '<span class="badge bg-warning">Moyen</span>';
        performanceClass = 'table-warning';
      } else if (weightedScore >= 20) {
        performanceBadge = '<span class="badge bg-danger">Faible</span>';
        performanceClass = 'table-danger';
      } else {
        performanceBadge = '<span class="badge bg-secondary">Très faible</span>';
        performanceClass = 'table-secondary';
      }

      return `
                    <tr class="${performanceClass}" data-project="${escapeHtml(stats.project_name)}">
                      <td class="text-center">
                        <span class="${rankClass}">${rankIcon} ${rank}</span>
                      </td>
                      <td>
                        <div class="d-flex align-items-center">
                          <div class="avatar-sm bg-dark text-white rounded-circle d-flex align-items-center justify-content-center me-2" style="width: 28px; height: 28px; font-size: 10px;">
                            ${(stats.agent_name || 'A').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div class="fw-semibold">${escapeHtml(stats.agent_name || 'N/A')}</div>
                          </div>
                        </div>
                      </td>
                      <td class="text-center">
                        <small class="badge bg-dark">${escapeHtml(stats.role || 'N/A')}</small>
                      </td>
                      <td class="text-center">
                        <small class="badge bg-secondary">${escapeHtml(stats.project_name || 'N/A')}</small>
                      </td>
                      <td class="text-center">
                        <span class="fw-bold text-primary">${stats.total_activities || 0}</span>
                      </td>
                      <td class="text-center">
                        <span class="fw-bold text-success">${stats.realized_activities || 0}</span>
                      </td>
                      <td class="text-center">
                        <span class="fw-bold ${tep >= 80 ? 'text-success' : tep >= 60 ? 'text-warning' : 'text-danger'}">${tep.toFixed(1)}%</span>
                        <div class="progress mt-1" style="height: 3px;">
                          <div class="progress-bar ${tep >= 80 ? 'bg-success' : tep >= 60 ? 'bg-warning' : 'bg-danger'}" 
                               style="width: ${tep}%"></div>
                        </div>
                      </td>
                      <td class="text-center">
                        <div class="d-flex flex-column align-items-center">
                          <div class="${rankClass}">${rankIcon} ${rank}</div>
                          <small class="${rankChangeClass}" title="vs classement TEP">${rankChangeIcon} ${tepRank}</small>
                        </div>
                      </td>
                      <td class="text-center">
                        ${performanceBadge}
                      </td>
                    </tr>
                  `;
    }).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card-footer bg-dark text-white py-2">
          <small class="mb-0">
            <i class="fas fa-chart-line me-1"></i>
            Classement pondéré par performance (TEP × volume d'activités) | 
            <span id="ranking-summary">${completeStats.length} agents classés</span> | 
            <i class="fas fa-info-circle me-1"></i>
            Le classement pondéré corrige le biais du TEP pur en tenant compte du volume d'activités
          </small>
        </div>
      </div>
    `;

    // Ajouter le tableau après le tableau principal
    const mainTable = document.querySelector('#activity-follow-up-body').closest('table');
    if (mainTable) {
      // Supprimer l'ancien tableau s'il existe
      const existingRanking = document.getElementById('tep-ranking-table');
      if (existingRanking) {
        existingRanking.remove();
      }

      // Créer un conteneur pour le tableau
      const rankingContainer = document.createElement('div');
      rankingContainer.id = 'tep-ranking-table';
      rankingContainer.innerHTML = rankingHTML;

      // Insérer après le tableau principal
      mainTable.parentNode.insertBefore(rankingContainer, mainTable.nextSibling);

      // Ajouter l'événement de filtrage pour le classement
      const rankingFilter = document.getElementById('ranking-project-filter');
      if (rankingFilter) {
        rankingFilter.addEventListener('change', () => {
          filterRankingTable(window.tepRankingStats); // Utiliser les stats globales
        });
        // Appliquer le filtre initial (afficher tout)
        filterRankingTable(window.tepRankingStats);
      }
    }
  }

  /**
   * Filtre le tableau de classement par projet
   */
  function filterRankingTable(allStats) {
    // Utiliser les statistiques filtrées actuelles passées en paramètre
    const currentFilteredStats = window.tepRankingStats || allStats;

    const filter = document.getElementById('ranking-project-filter');
    const tbody = document.getElementById('ranking-tbody');
    const countBadge = document.getElementById('ranking-count');
    const summarySpan = document.getElementById('ranking-summary');

    if (!filter || !tbody) return;

    const selectedProject = filter.value;
    const normalizedSelectedProject = normalizeProjectName(selectedProject);

    console.log('🔍 Filtrage tableau TEP:', {
      selectedProject,
      totalStats: currentFilteredStats.length,
      availableProjects: [...new Set(currentFilteredStats.map(s => s.project_name))]
    });

    // Filtrer les stats
    const filteredStats = selectedProject ?
      currentFilteredStats.filter(s => getStatProjectSlug(s) === normalizedSelectedProject) :
      currentFilteredStats;

    console.log('📊 Résultat filtrage:', {
      filteredCount: filteredStats.length,
      filteredProjects: [...new Set(filteredStats.map(s => s.project_name))]
    });

    // Retrier selon le mode actuel
    const sortedStats = [...filteredStats].sort((a, b) => {
      const weightedA = a.weighted_score || 0;
      const weightedB = b.weighted_score || 0;
      return weightedB - weightedA;
    });

    // Mettre à jour le tableau
    updateRankingTable(sortedStats);

    // Mettre à jour les compteurs
    if (countBadge) countBadge.textContent = `${sortedStats.length} agents`;
    if (summarySpan) summarySpan.textContent = `${sortedStats.length} agents classés`;
  }

  /**
   * Bascule entre le mode de classement pondéré et TEP pur
   */
  function switchRankingMode(mode) {
    const weightedBtn = document.getElementById('weighted-btn');
    const tepBtn = document.getElementById('tep-btn');
    const allStats = window.tepRankingStats || [];

    // Mettre à jour les boutons
    if (mode === 'weighted') {
      weightedBtn.className = 'btn btn-outline-light btn-sm';
      tepBtn.className = 'btn btn-outline-secondary btn-sm';
    } else {
      weightedBtn.className = 'btn btn-outline-secondary btn-sm';
      tepBtn.className = 'btn btn-outline-light btn-sm';
    }

    // Filtrer selon le projet sélectionné
    const filter = document.getElementById('ranking-project-filter');
    const selectedProject = filter ? filter.value : '';
    const normalizedSelectedProject = normalizeProjectName(selectedProject);
    const filteredStats = selectedProject ?
      allStats.filter(s => getStatProjectSlug(s) === normalizedSelectedProject) :
      allStats;

    // Trier selon le mode
    let sortedStats;
    if (mode === 'weighted') {
      // Utiliser le classement pondéré
      const weightedRanking = calculateWeightedRanking(filteredStats);
      sortedStats = weightedRanking.sort((a, b) => b.weighted_score - a.weighted_score);
    } else {
      // Utiliser le classement TEP pur
      sortedStats = filteredStats.sort((a, b) => {
        const tepA = calculateExecutionRate(a.realized_activities, a.total_activities);
        const tepB = calculateExecutionRate(b.realized_activities, b.total_activities);
        return tepB - tepA;
      });
    }

    // Mettre à jour le tableau
    updateRankingTable(sortedStats, mode);

    console.log(`🔄 Basculement vers mode: ${mode}`, {
      totalAgents: sortedStats.length,
      mode: mode
    });
  }

  /**
   * Met à jour le tableau de classement
   */
  function updateRankingTable(sortedStats, mode = 'weighted') {
    const tbody = document.getElementById('ranking-tbody');
    if (!tbody) return;

    // Calculer les classements TEP pour comparaison
    const tepRanking = [...sortedStats].sort((a, b) => {
      const tepA = calculateExecutionRate(a.realized_activities, a.total_activities);
      const tepB = calculateExecutionRate(b.realized_activities, b.total_activities);
      return tepB - tepA;
    });

    const rows = sortedStats.map((stats, index) => {
      const tep = calculateExecutionRate(stats.realized_activities, stats.total_activities);
      const statsProjectSlug = getStatProjectSlug(stats);
      const rank = index + 1;
      const rankClass = rank <= 3 ? 'text-warning fw-bold' : '';
      const rankIcon = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank;

      // Trouver le classement TEP pour comparaison
      const tepRank = tepRanking.findIndex(s => s.agent_name === stats.agent_name && getStatProjectSlug(s) === statsProjectSlug) + 1;
      const rankChange = tepRank - rank;
      const rankChangeIcon = rankChange > 0 ? '📈' : rankChange < 0 ? '📉' : '➡️';
      const rankChangeClass = rankChange > 0 ? 'text-success' : rankChange < 0 ? 'text-danger' : 'text-muted';

      // Déterminer la performance
      let performanceBadge = '';
      let performanceClass = '';

      if (mode === 'weighted') {
        const weightedScore = stats.weighted_score || 0;
        if (weightedScore >= 70) {
          performanceBadge = '<span class="badge bg-success">Excellent</span>';
          performanceClass = 'table-success';
        } else if (weightedScore >= 50) {
          performanceBadge = '<span class="badge bg-info">Bon</span>';
          performanceClass = 'table-info';
        } else if (weightedScore >= 30) {
          performanceBadge = '<span class="badge bg-warning">Moyen</span>';
          performanceClass = 'table-warning';
        } else if (weightedScore >= 10) {
          performanceBadge = '<span class="badge bg-danger">Faible</span>';
          performanceClass = 'table-danger';
        } else {
          performanceBadge = '<span class="badge bg-secondary">Très faible</span>';
          performanceClass = 'table-secondary';
        }
      } else {
        // Mode TEP pur
        if (tep >= 90) {
          performanceBadge = '<span class="badge bg-success">Excellent</span>';
          performanceClass = 'table-success';
        } else if (tep >= 75) {
          performanceBadge = '<span class="badge bg-info">Bon</span>';
          performanceClass = 'table-info';
        } else if (tep >= 60) {
          performanceBadge = '<span class="badge bg-warning">Moyen</span>';
          performanceClass = 'table-warning';
        } else if (tep >= 40) {
          performanceBadge = '<span class="badge bg-danger">Faible</span>';
          performanceClass = 'table-danger';
        } else {
          performanceBadge = '<span class="badge bg-secondary">Très faible</span>';
          performanceClass = 'table-secondary';
        }
      }

      return `
        <tr class="${performanceClass}" data-project="${escapeHtml(stats.project_name)}">
          <td class="text-center">
            <span class="${rankClass}">${rankIcon}</span>
          </td>
          <td>
            <div class="d-flex align-items-center">
              <div class="avatar-sm bg-dark text-white rounded-circle d-flex align-items-center justify-content-center me-2" style="width: 28px; height: 28px; font-size: 10px;">
                ${(stats.agent_name || 'A').charAt(0).toUpperCase()}
              </div>
              <div>
                <div class="fw-semibold">${escapeHtml(stats.agent_name || 'N/A')}</div>
              </div>
            </div>
          </td>
          <td class="text-center">
            <small class="badge bg-dark">${escapeHtml(stats.role || 'N/A')}</small>
          </td>
          <td class="text-center">
            <small class="badge bg-secondary">${escapeHtml(stats.project_name || 'N/A')}</small>
          </td>
          <td class="text-center">
            <span class="fw-bold text-primary">${stats.total_activities || 0}</span>
          </td>
          <td class="text-center">
            <span class="fw-bold text-success">${stats.realized_activities || 0}</span>
          </td>
          <td class="text-center">
            <span class="fw-bold ${tep >= 80 ? 'text-success' : tep >= 60 ? 'text-warning' : 'text-danger'}">${tep.toFixed(1)}%</span>
            <div class="progress mt-1" style="height: 3px;">
              <div class="progress-bar ${tep >= 80 ? 'bg-success' : tep >= 60 ? 'bg-warning' : 'bg-danger'}" 
                   style="width: ${tep}%"></div>
            </div>
          </td>
          <td class="text-center">
            <div class="d-flex flex-column align-items-center">
              <div class="${rankClass}">#${rank}</div>
              ${mode === 'weighted' ? `<small class="${rankChangeClass}" title="vs classement TEP">${rankChangeIcon} ${tepRank}</small>` : ''}
            </div>
          </td>
          <td class="text-center">
            ${performanceBadge}
          </td>
        </tr>
      `;
    }).join('');

    tbody.innerHTML = rows;
  }

  /**
   * Exporte un tableau en HTML avec bonne résolution
   */
  function exportTableToHTML(tableElementOrSelector, title, filename) {
    try {
      console.log('Début export HTML pour:', title);

      let table;
      if (typeof tableElementOrSelector === 'string') {
        table = document.querySelector(tableElementOrSelector);
      } else {
        table = tableElementOrSelector;
      }

      if (!table) {
        console.error('Tableau non trouvé:', tableElementOrSelector);
        showErrorMessage('Tableau non trouvé');
        return;
      }

      console.log('Tableau trouvé, génération du HTML...');

      // Créer le contenu HTML
      const htmlContent = `
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
    <style>
        @media print {
            body { margin: 0.5cm; }
            .no-print { display: none !important; }
            .table { font-size: 12px; }
            .badge { font-size: 10px; }
        }
        @media screen {
            .container { max-width: 1400px; margin: 20px auto; }
            .table-responsive { max-height: 80vh; overflow-y: auto; }
        }
        .table th { background-color: #343a40; color: white; font-weight: bold; }
        .table td { vertical-align: middle; }
        .avatar-sm { width: 32px; height: 32px; font-size: 12px; }
        .progress { height: 4px; }
        .card { margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .header-title { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
            color: white; 
            padding: 20px; 
            margin-bottom: 20px; 
            border-radius: 8px;
            text-align: center;
        }
        .footer-info { 
            background-color: #f8f9fa; 
            padding: 15px; 
            margin-top: 20px; 
            border-radius: 8px;
            font-size: 11px;
            color: #6c757d;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header-title">
            <h1><i class="fas fa-chart-line me-2"></i>${title}</h1>
            <p class="mb-0">Généré le ${new Date().toLocaleDateString('fr-FR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })}</p>
        </div>
        
        ${generateTableHTML(table, title)}
        
        <div class="footer-info">
            <div class="row">
                <div class="col-md-6">
                    <i class="fas fa-info-circle me-1"></i>
                    <strong>Source:</strong> Système de Suivi des Activités CCRB
                </div>
                <div class="col-md-6 text-end">
                    <i class="fas fa-calendar me-1"></i>
                    Période: ${getCurrentPeriod()}
                </div>
            </div>
        </div>
    </div>
    
    <script>
        // Auto-print option
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('print') === 'true') {
            window.onload = function() {
                setTimeout(() => window.print(), 500);
            };
        }
    </script>
</body>
</html>`;

      console.log('HTML généré, création du blob...');

      // Créer un blob et télécharger
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      console.log('Export HTML réussi:', filename);
      showSuccessMessage(`Tableau "${title}" exporté avec succès`);
    } catch (error) {
      console.error('Erreur export HTML:', error);
      showErrorMessage('Erreur lors de l\'export HTML: ' + error.message);
    }
  }

  /**
   * Génère le HTML du tableau pour l'export
   */
  function generateTableHTML(tableElement, title) {
    try {
      console.log('Génération HTML du tableau:', title);

      let tableHTML = '';

      // Cloner le tableau pour le manipuler
      const clonedTable = tableElement.cloneNode(true);

      // Nettoyer et optimiser le tableau pour l'export
      const rows = clonedTable.querySelectorAll('tr');
      console.log('Nombre de lignes trouvées:', rows.length);

      rows.forEach(row => {
        // Supprimer les classes inutiles et les attributs d'événements
        row.removeAttribute('onclick');
        row.removeAttribute('onchange');

        // Nettoyer les cellules
        const cells = row.querySelectorAll('td, th');
        cells.forEach(cell => {
          // Supprimer les boutons et inputs
          const buttons = cell.querySelectorAll('button, input, select');
          buttons.forEach(btn => btn.remove());

          // Garder le texte important
          if (cell.textContent.trim() === '') {
            cell.innerHTML = '-';
          }
        });
      });

      // Créer la carte contenant le tableau
      tableHTML = `
      <div class="card">
        <div class="card-header bg-dark text-white">
          <h5 class="mb-0">${title}</h5>
        </div>
        <div class="card-body p-0">
          <div class="table-responsive">
            ${clonedTable.outerHTML}
          </div>
        </div>
      </div>
    `;

      console.log('HTML du tableau généré avec succès');
      return tableHTML;
    } catch (error) {
      console.error('Erreur dans generateTableHTML:', error);
      return `
      <div class="alert alert-danger">
        <h5>Erreur lors de la génération du tableau</h5>
        <p>Impossible de générer le HTML pour le tableau "${title}"</p>
        <p><strong>Erreur:</strong> ${error.message}</p>
      </div>
    `;
    }
  }

  /**
   * Obtient la période actuelle pour l'export
   */
  function getCurrentPeriod() {
    try {
      const monthSelect = document.getElementById('month-select');
      const yearSelect = document.getElementById('activity-year-selector');

      if (monthSelect && yearSelect) {
        const month = monthSelect.value;
        const year = yearSelect.value;
        if (month && year) {
          const date = new Date(year, month - 1);
          return date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
        }
      }

      return new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    } catch (error) {
      console.error('Erreur dans getCurrentPeriod:', error);
      return 'Période inconnue';
    }
  }

  /**
   * Exporte le tableau principal de suivi des activités
   */
  function exportMainTableHTML() {
    // Trouver le tableau contenant activity-follow-up-body
    const followUpTable = document.querySelector('#activity-follow-up-body').closest('table');
    if (!followUpTable) {
      console.error('Tableau de suivi non trouvé');
      showErrorMessage('Tableau de suivi non trouvé');
      return;
    }

    exportTableToHTML(
      followUpTable,
      'Tableau de Suivi des Activités - Détail par Agent',
      `suivi-activites-detail-${new Date().toISOString().split('T')[0]}.html`
    );
  }

  /**
   * Exporte le tableau récapitulatif TEP
   */
  function exportTEPRankingHTML() {
    const rankingTable = document.getElementById('tep-ranking-table');
    if (!rankingTable) {
      showErrorMessage('Tableau de classement TEP non trouvé');
      return;
    }

    // Créer un HTML spécial pour le classement TEP
    const rankingContent = rankingTable.querySelector('table');
    exportTableToHTML(
      rankingContent,
      'Classement des Agents par Taux d\'Exécution de la Planification (TEP)',
      `classement-tep-${new Date().toISOString().split('T')[0]}.html`
    );
  }

  /**
   * Exporte tout le contenu de la page (statistiques, tableaux, etc.)
   */
  function exportAllTablesHTML() {
    try {
      // Créer une copie de tout le contenu de la page
      const pageContent = document.querySelector('.container-fluid') || document.querySelector('main') || document.body;

      if (!pageContent) {
        showErrorMessage('Aucun contenu à exporter');
        return;
      }

      // Cloner le contenu pour le manipuler
      const clonedContent = pageContent.cloneNode(true);

      // Nettoyer le contenu pour l'export
      // Supprimer les boutons d'action non nécessaires
      const actionButtons = clonedContent.querySelectorAll('button[onclick*="export"], .btn-outline-secondary, .btn-light');
      actionButtons.forEach(btn => btn.remove());

      // Supprimer les inputs et selects inutiles
      const formControls = clonedContent.querySelectorAll('input, select');
      formControls.forEach(control => {
        // Remplacer les selects par leur texte sélectionné
        if (control.tagName === 'SELECT') {
          const selectedOption = control.options[control.selectedIndex];
          if (selectedOption) {
            const span = document.createElement('span');
            span.textContent = selectedOption.textContent;
            control.parentNode.replaceChild(span, control);
          }
        } else {
          control.remove();
        }
      });

      // Nettoyer les cellules vides dans les tableaux
      const tableCells = clonedContent.querySelectorAll('td, th');
      tableCells.forEach(cell => {
        if (cell.textContent.trim() === '') {
          cell.textContent = '-';
        }
      });

      // Créer le HTML complet avec tout le contenu
      const htmlContent = `
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Rapport Complet de Suivi des Activités - ${getCurrentPeriod()}</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
    <style>
        @media print {
            body { margin: 0.5cm; }
            .no-print { display: none !important; }
            .table { font-size: 11px; page-break-inside: avoid; }
            .card { page-break-inside: avoid; margin-bottom: 20px; }
            .badge { font-size: 9px; }
            .btn { display: none !important; }
        }
        @media screen {
            .container { max-width: 1400px; margin: 20px auto; }
        }
        .table th { background-color: #343a40; color: white; font-weight: bold; }
        .table td { vertical-align: middle; }
        .progress { height: 3px; }
        .card { margin-bottom: 30px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .header-title { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
            color: white; 
            padding: 20px; 
            border-radius: 8px; 
            margin-bottom: 30px;
        }
        .stat-item { 
            border: 1px solid #dee2e6; 
            border-radius: 8px; 
            padding: 15px; 
            text-align: center; 
            margin-bottom: 15px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header-title text-center">
            <h1><i class="fas fa-chart-line me-2"></i>Rapport Complet de Suivi des Activités</h1>
            <p class="mb-0">Généré le ${new Date().toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
            <p class="mb-0">Période: ${getCurrentPeriod()}</p>
        </div>
        
        ${clonedContent.innerHTML}
    </div>
</body>
</html>`;

      // Télécharger le fichier
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `rapport-complet-suivi-activites-${new Date().toISOString().split('T')[0]}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showSuccessMessage('Rapport complet exporté avec succès');
    } catch (error) {
      console.error('Erreur export complet:', error);
      showErrorMessage('Erreur lors de l\'export du rapport complet');
    }
  }

  /**
   * Formate la liste des activités non réalisées
   */
  function formatActivityList(activities) {
    if (!activities || activities.length === 0) {
      return '<span class="text-muted">Aucune</span>';
    }

    const maxItems = 3; // Limiter l'affichage à 3 éléments
    const displayItems = activities.slice(0, maxItems);
    const remainingCount = activities.length - maxItems;

    const listHtml = displayItems.map(activity => {
      const activityName = activity.name || activity.title || activity.description || activity.description_activite || 'Activité sans nom';
      const activityDate = activity.date ? ` (${formatShortDate(activity.date)})` : '';
      return `<div class="small">• ${escapeHtml(activityName)}${activityDate}</div>`;
    }).join('');

    if (remainingCount > 0) {
      return `
        ${listHtml}
        <div class="small text-muted">... et ${remainingCount} autre(s) activité(s)</div>
      `;
    }

    return listHtml;
  }

  /**
   * Formate une date courte
   */
  function formatShortDate(dateStr) {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    } catch (e) {
      return dateStr;
    }
  }

  /**
   * Échappe le HTML pour éviter les injections XSS
   */
  function escapeHtml(unsafe) {
    if (typeof unsafe !== 'string') return '';
    return unsafe
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Rendre les fonctions globales pour pouvoir les appeler depuis le HTML
  window.loadActivityFollowUp = loadActivityFollowUp;
  window.reloadActivitiesAndFollowUp = reloadActivitiesAndFollowUp;
  window.displayActivityFollowUp = displayActivityFollowUp;
  window.calculateExecutionRate = calculateExecutionRate;
  window.formatActivityList = formatActivityList;
  window.formatShortDate = formatShortDate;
  window.escapeHtml = escapeHtml;
  window.exportMainTableHTML = exportMainTableHTML;
  window.exportTEPRankingHTML = exportTEPRankingHTML;
  window.exportAllTablesHTML = exportAllTablesHTML;
  window.showSuccessMessage = showSuccessMessage;
  window.showErrorMessage = showErrorMessage;
  window.findToken = findToken;
  window.checkTodayPlanification = checkTodayPlanification;
  window.updatePresenceButtons = updatePresenceButtons;
  window.handlePresenceError = handlePresenceError;

  function initializePage() {
    // Vérifier si on est en mode reconnexion
    const isReauth = window.location.search.includes('reauth=true');

    // Débogage: afficher tous les tokens trouvés
    console.log('=== DÉBOGAGE AUTHENTIFICATION ===');
    console.log('localStorage keys:', Object.keys(localStorage));
    console.log('sessionStorage keys:', Object.keys(sessionStorage));

    // Vérifier l'authentification d'abord
    const token = findToken();
    console.log('Token trouvé:', token ? 'OUI' : 'NON');
    if (token) {
      console.log('Token length:', token.length);
      console.log('Token parts:', token.split('.').length);
      console.log('Token preview:', token.substring(0, 50) + '...');
    }

    if (!token) {
      console.warn('Aucun token trouvé - affichage du message d\'authentification');
      // Afficher le message d'erreur au lieu de rediriger immédiatement
      showAuthError();
      return;
    }

    if (isReauth) {
      console.log('Mode reconnexion: token trouvé, nettoyage de l\'URL...');
      // Nettoyer l'URL pour enlever le paramètre reauth
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, '', cleanUrl);
      // Afficher un message de bienvenue
      showSuccessMessage('Reconnexion réussie ! Vous pouvez continuer à utiliser l\'application.');
    }

    console.log('Token trouvé, initialisation de la page...');

    // Définir la date d'aujourd'hui par défaut
    const dateInput = document.getElementById('date-select');
    if (dateInput) {
      dateInput.value = currentDate;
    }

    // Continuer l'initialisation
    loadUserInfo();
    loadAgents();
    setupEventListeners();

    // Vérifier la planification du jour et mettre à jour les boutons
    updatePresenceButtons();

    // Charger automatiquement le suivi des activités au chargement
    setTimeout(() => {
      loadActivityFollowUp();
    }, 1000);
  }

  function setupEventListeners() {
    // Date input removed from filters; keep currentDate default for internal use if needed

    // Month selector
    const monthSelect = document.getElementById('month-select');
    if (monthSelect) {
      // Initialiser au mois courant
      const now = new Date();
      const monthValue = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      monthSelect.value = monthValue;
      monthSelect.addEventListener('change', () => {
        loadActivities();
      });
    }

    // Activity follow-up month selector (utilise le même sélecteur que le tableau d'évaluation)
    const activityMonthSelector = document.getElementById('activity-month-selector');
    if (activityMonthSelector) {
      // Initialiser au mois courant
      activityMonthSelector.value = new Date().getMonth() + 1;
      activityMonthSelector.addEventListener('change', () => {
        // Recharger les activités du tableau d'évaluation, puis mettre à jour le suivi
        loadActivities().then(() => {
          displayActivityFollowUp(activities);
        });
      });
    }

    // Activity follow-up year selector (utilise le même sélecteur que le tableau d'évaluation)
    const activityYearSelector = document.getElementById('activity-year-selector');
    if (activityYearSelector) {
      // Initialiser à l'année courante
      activityYearSelector.value = new Date().getFullYear();
      activityYearSelector.addEventListener('change', () => {
        // Recharger les activités du tableau d'évaluation, puis mettre à jour le suivi
        loadActivities().then(() => {
          displayActivityFollowUp(activities);
        });
      });
    }

    // Load activities button
    document.getElementById('load-activities').addEventListener('click', () => {
      loadActivities();
    });

    // MODIFIÉ: Supprimer tous les event listeners automatiques des filtres
    // Les filtres ne s'appliquent plus automatiquement au changement
    // L'utilisateur doit cliquer sur le bouton "Appliquer les filtres"

    // Bouton "Appliquer les filtres" - applique tous les filtres sélectionnés
    const applyFiltersBtn = document.getElementById('apply-filters-btn');
    if (applyFiltersBtn) {
      applyFiltersBtn.addEventListener('click', () => {
        console.log('🔍 Application de tous les filtres sélectionnés...');
        applyAllFiltersManually();
      });
    }

    // Fonction pour appliquer tous les filtres manuellement
    function applyAllFiltersManually() {
      console.log('📊 Mise à jour de l\'affichage avec les filtres sélectionnés');
      displayActivities(); // Mettre à jour le tableau d'évaluation
      displayActivityFollowUp(activities); // Mettre à jour le tableau de suivi
      updateStatistics();
      updateFilterIndicator();
    }

    // Sync offline data button
    const syncOfflineDataBtn = document.getElementById('sync-offline-data');
    if (syncOfflineDataBtn) {
      syncOfflineDataBtn.addEventListener('click', async () => {
        await syncOfflineData();
      });

      // Vérifier s'il y a des données en attente au chargement
      checkPendingData();
    }

    // SUPPRIMÉ: Event listeners automatiques pour les filtres
    // Les anciens listeners ont été supprimés pour que les filtres ne s'appliquent
    // que lorsque l'utilisateur clique sur "Appliquer les filtres"

    // Add activity row button
    document.getElementById('add-activity-row').addEventListener('click', () => {
      addNewActivityRow();
    });

    // Save all activities button
    document.getElementById('save-all-activities').addEventListener('click', () => {
      saveAllActivities();
    });

    // Download activity image button
    document.getElementById('download-activity-image').addEventListener('click', () => {
      downloadActivityImage();
    });

    // Clear filters button
    document.getElementById('clear-filters').addEventListener('click', () => {
      clearFilters();
    });

    // Track changes in table inputs
    document.addEventListener('change', (e) => {
      if (e.target.closest('#activities-table')) {
        const row = e.target.closest('tr[data-activity-id]');
        if (row && !row.classList.contains('activity-row-new')) {
          row.classList.remove('activity-row-saved');
          row.classList.add('activity-row-modified');
        }
      }
    });
  }

  // Charger les informations utilisateur et déterminer le rôle
  async function loadUserInfo() {
    try {
      const headers = await authHeaders();
      const res = await fetch(`${apiBase}/profile`, { headers });
      if (res.ok) {
        const data = await res.json();
        const user = data.user;

        // Stocker l'utilisateur courant pour les usages downstream (rôles, ids)
        currentUser = user;
        currentUserId = user.id;
        const roleLower = (user.role || '').toLowerCase();
        isSuperAdmin = roleLower === 'superadmin' || roleLower === 'super_admin';
        isAdmin = roleLower === 'admin' || isSuperAdmin;
        isSupervisor = roleLower === 'superviseur' || roleLower === 'supervisor';
        hasExtendedAccess = isAdmin || isSupervisor || isSuperAdmin;

        // Afficher le nom de l'utilisateur
        displayUserName(user);

        // Afficher le projet de l'utilisateur
        displayUserProject(user);

        console.log('Utilisateur:', user.email, 'Rôle:', user.role, {
          isAdmin,
          isSuperAdmin,
          isSupervisor,
          hasExtendedAccess,
          project: user.project_name
        });

        // Charger les agents si admin ou superviseur
        if (hasExtendedAccess) {
          await loadAgents();
          showAgentFilter();
          populateAgentFilter(); // Remplir le sélecteur d'agents
          populateSupervisorFilter(); // Remplir le sélecteur de superviseurs
        } else {
          hideAgentFilter();
        }

        // Charger le projet de l'agent
        await loadAgentProject(user);

        // Pour les agents non-admin, appliquer automatiquement le filtre de leur projet
        if (!hasExtendedAccess && user.project_name) {
          applyAgentProjectFilter(user.project_name);
        }

        // Charger les activités
        loadActivities();
      } else if (res.status === 401) {
        console.warn('Token expiré lors du chargement du profil');
        // Afficher un message d'erreur au lieu de rediriger immédiatement
        showAuthError();
        return;
      } else {
        throw new Error('Erreur lors du chargement du profil');
      }
    } catch (error) {
      console.error('Erreur chargement info utilisateur:', error);
      showAuthError();
    }
  }

  // Charger la liste des agents (admin/superviseur) ou restreindre à soi (agent)
  async function loadAgents() {
    try {
      const headers = await authHeaders();
      let loaded = false;
      // 1) Endpoint complet réservé admin/superviseur
      try {
        const res = await fetch(`${apiBase}/admin/agents`, { headers });
        if (res.ok) {
          const payload = await res.json();
          const list = extractArrayFromResponse(payload, ['agents']);
          if (Array.isArray(list) && list.length) {
            // Charger TOUS les utilisateurs (agents ET superviseurs)
            agents = list; // Ne pas filtrer par rôle
            loaded = true;
            console.log(`Chargé ${agents.length} utilisateurs (agents + superviseurs)`);
          }
        }
      } catch (e) {
        console.warn('Endpoint admin/agents non accessible:', e.message);
      }
      // 2) Endpoint public avec rôle
      if (!loaded) {
        try {
          const res = await fetch(`${apiBase}/agents`, { headers });
          if (res.ok) {
            const payload = await res.json();
            const list = extractArrayFromResponse(payload, ['agents']);
            if (Array.isArray(list) && list.length) {
              // Charger TOUS les utilisateurs (agents ET superviseurs)
              agents = list; // Ne pas filtrer par rôle
              loaded = true;
              console.log(`Chargé ${agents.length} utilisateurs via endpoint public`);
            }
          }
        } catch (e) {
          console.warn('Endpoint agents non accessible:', e.message);
        }
      }
      // 3) Endpoint users en fallback
      if (!loaded) {
        try {
          const res = await fetch(`${apiBase}/users`, { headers });
          if (res.ok) {
            const payload = await res.json();
            const list = extractArrayFromResponse(payload, ['users']);
            if (Array.isArray(list) && list.length) {
              // Charger TOUS les utilisateurs (agents ET superviseurs)
              agents = list; // Ne pas filtrer par rôle
              loaded = true;
              console.log(`Chargé ${agents.length} utilisateurs via endpoint users`);
            }
          }
        } catch (e) {
          console.warn('Endpoint users non accessible:', e.message);
        }
      }
      if (!loaded) {
        console.warn('Aucun endpoint de chargement des utilisateurs n\'a répondu');
        agents = [];
      }
      console.log('Utilisateurs chargés:', agents.length);

      // Remplir les filtres après chargement
      populateAgentFilter(); // Inclut maintenant agents ET superviseurs
      // populateSupervisorFilter(); // Supprimé - superviseurs inclus dans le filtre agent

      // Debug: Compter les agents par projet après chargement principal
      const projectCountsMain = {};
      agents.forEach(agent => {
        const project = agent.project_name || 'Non défini';
        projectCountsMain[project] = (projectCountsMain[project] || 0) + 1;
      });
      console.log('📊 Répartition principale des agents par projet:', projectCountsMain);
    } catch (error) {
      console.error('Erreur lors du chargement des agents:', error);
      agents = [];
    }
  }

  // Remplir le filtre des agents (inclut agents ET superviseurs)
  function populateAgentFilter() {
    try {
      // Remplir seulement le filtre agent (agent-filter)
      const agentSelects = [
        document.getElementById('agent-filter')
      ].filter(el => el !== null);

      if (agentSelects.length === 0) return;

      console.log('👥 Remplissage filtre agents/superviseurs:', agents.length, 'utilisateurs disponibles');

      // Séparer les agents et superviseurs
      const agentsOnly = agents.filter(a => {
        const role = (a.role || '').toLowerCase();
        return role === 'agent' || role === '';
      });

      const supervisors = agents.filter(a => {
        const role = (a.role || '').toLowerCase();
        return role === 'superviseur' || role === 'supervisor';
      });

      console.log(`   📊 ${agentsOnly.length} agents, ${supervisors.length} superviseurs`);

      // Vider les sélecteurs et reconstruire avec groupes
      agentSelects.forEach(select => {
        select.innerHTML = '<option value="">Tous les utilisateurs</option>';

        // Groupe Superviseurs
        if (supervisors.length > 0) {
          const supervisorGroup = document.createElement('optgroup');
          supervisorGroup.label = '👔 Superviseurs';
          supervisors.forEach(sup => {
            const option = document.createElement('option');
            option.value = sup.id || sup.email;
            const displayName = sup.name || `${sup.first_name || ''} ${sup.last_name || ''}`.trim() || sup.email;
            option.textContent = displayName;
            supervisorGroup.appendChild(option);
          });
          select.appendChild(supervisorGroup);
        }

        // Groupe Agents
        if (agentsOnly.length > 0) {
          const agentGroup = document.createElement('optgroup');
          agentGroup.label = '👤 Agents';
          agentsOnly.forEach(agent => {
            const option = document.createElement('option');
            option.value = agent.id || agent.email;
            const displayName = agent.name || `${agent.first_name || ''} ${agent.last_name || ''}`.trim() || agent.email;
            option.textContent = displayName;
            agentGroup.appendChild(option);
          });
          select.appendChild(agentGroup);
        }
      });

      console.log(`✅ Filtre rempli avec ${supervisors.length} superviseurs et ${agentsOnly.length} agents`);
    } catch (error) {
      console.error('❌ Erreur remplissage filtre agents:', error);
    }
  }

  // Remplir le filtre des superviseurs (admins et superviseurs)
  function populateSupervisorFilter() {
    try {
      const supervisorSelect = document.getElementById('supervisor-filter');
      if (!supervisorSelect) return;

      // Afficher le select pour les admins et superviseurs
      supervisorSelect.style.display = 'block';
      supervisorSelect.disabled = false;

      // Charger la liste des superviseurs depuis /users (rôle = 'superviseur' ou 'admin')
      (async () => {
        const uniqueSupervisors = new Map();
        try {
          const headers = await authHeaders();
          const res = await fetch(`${apiBase}/admin/agents`, { headers });
          if (res.ok) {
            const data = await res.json();
            const list = data?.data || data?.agents || [];
            
            // Ajouter l'utilisateur courant s'il est superviseur ou admin
            if (currentUser && (currentUser.role === 'superviseur' || currentUser.role === 'supervisor' || currentUser.role === 'admin')) {
              const key = currentUser.id || currentUser.email;
              if (key) {
                uniqueSupervisors.set(key, {
                  id: currentUser.id,
                  name: `${currentUser.first_name || ''} ${currentUser.last_name || ''}`.trim() || (currentUser.name || 'Moi'),
                  email: currentUser.email || ''
                });
              }
            }

            // Ajouter les autres superviseurs
            list.forEach(u => {
              const roleNorm = String(u.role || '').trim().toLowerCase();
              if (roleNorm === 'superviseur' || roleNorm === 'supervisor' || roleNorm === 'admin') {
                const key = u.id || u.email;
                if (key && !uniqueSupervisors.has(key)) {
                  uniqueSupervisors.set(key, {
                    id: u.id,
                    name: `${u.first_name || ''} ${u.last_name || ''}`.trim() || (u.name || 'Superviseur'),
                    email: u.email || ''
                  });
                }
              }
            });
          }
        } catch (error) {
          console.error('Erreur lors du chargement des superviseurs:', error);
        }

        supervisors = Array.from(uniqueSupervisors.values());

        // Trier les superviseurs par nom
        supervisors.sort((a, b) => a.name.localeCompare(b.name));

        // Peupler le select avec les superviseurs
        supervisorSelect.innerHTML = '<option value="">Tous les superviseurs</option>';
        supervisors.forEach(sup => {
          const opt = document.createElement('option');
          opt.value = sup.id;
          opt.textContent = sup.name;
          supervisorSelect.appendChild(opt);
        });

        // Sélectionner l'utilisateur courant par défaut si c'est un superviseur
        if (currentUser && (currentUser.role === 'superviseur' || currentUser.role === 'supervisor' || currentUser.role === 'admin')) {
          supervisorSelect.value = currentUser.id || '';
        }
      })();
    } catch (error) {
      console.error('Erreur dans populateSupervisorFilter:', error);
    }
  }

  // Afficher le filtre par agent
  function showAgentFilter() {
    const container = document.getElementById('agent-filter-container');
    if (container) {
      container.style.display = 'block';
    }
  }

  // Masquer le filtre par agent
  function hideAgentFilter() {
    const container = document.getElementById('agent-filter-container');
    if (container) {
      container.style.display = 'none';
    }
  }

  // Afficher le nom de l'utilisateur
  function displayUserName(user) {
    const displayElement = document.getElementById('user-display-name');
    if (displayElement) {
      const firstName = user.first_name || '';
      const lastName = user.last_name || '';
      const fullName = `${firstName} ${lastName}`.trim() || user.name || user.email;
      displayElement.textContent = fullName;
    }
  }

  // Afficher le projet de l'utilisateur
  function displayUserProject(user) {
    // Ne plus bloquer les filtres de projet - laisser les utilisateurs choisir
    const projectName = user.project_name || user.project || 'Projet non spécifié';

    // Stocker le projet pour référence si nécessaire
    currentUserProject = projectName;

    console.log('Projet utilisateur:', projectName, '- Filtres de projet disponibles pour tous');
  }

  // Charger les projets disponibles depuis la base de données
  async function loadAgentProject(user) {
    try {
      console.log('🔍 Chargement des projets pour tous les utilisateurs...');

      // Pour TOUS les utilisateurs (agents, superviseurs, admins), charger tous les projets disponibles
      const headers = await authHeaders();
      const res = await fetch(`${apiBase}/admin/agents`, { headers });

      if (res.ok) {
        const data = await res.json();
        const agents = data.data || data.agents || [];

        console.log(`📋 ${agents.length} agents chargés depuis la base`);

        // Debug: Compter les agents par projet
        const projectCounts = {};
        agents.forEach(agent => {
          const project = agent.project_name || 'Non défini';
          projectCounts[project] = (projectCounts[project] || 0) + 1;
        });
        console.log('📊 Répartition des agents par projet:', projectCounts);

        // Extraire les projets uniques depuis tous les agents
        const uniqueProjects = new Set();
        agents.forEach(agent => {
          if (agent.project_name && agent.project_name.trim() !== '') {
            uniqueProjects.add(agent.project_name.trim());
            console.log(`   - Agent: ${agent.name || agent.email}, Projet: ${agent.project_name}`);
          }
        });

        // Créer la liste des projets
        projects = Array.from(uniqueProjects).map((projectName, index) => ({
          id: index + 1,
          name: projectName,
          status: 'active'
        }));

        console.log('✅ Projets chargés depuis la base de données:', projects);
        console.log(`📊 Total: ${projects.length} projets trouvés`);

        updateProjectFilter();
        updateActivityProjectFilter();
      } else {
        console.error('❌ Erreur lors du chargement des agents:', res.status);
        // Utiliser les projets par défaut en cas d'erreur
        projects = [
          { id: 1, name: 'PARSAD', status: 'active' },
          { id: 2, name: 'DELTA MONO', status: 'active' },
          { id: 3, name: 'PAVBio', status: 'active' }
        ];
        console.log('🔄 Utilisation des projets par défaut:', projects);
        updateProjectFilter();
        updateActivityProjectFilter();
      }
    } catch (error) {
      console.error('❌ Erreur chargement projets:', error);
      // Utiliser les projets par défaut en cas d'erreur
      projects = [
        { id: 1, name: 'PARSAD', status: 'active' },
        { id: 2, name: 'DELTA MONO', status: 'active' },
        { id: 3, name: 'PAVBio', status: 'active' }
      ];
      console.log('🔄 Utilisation des projets par défaut:', projects);
      updateProjectFilter();
      updateActivityProjectFilter();
    }
  }

  function updateProjectFilter(uniqueProjects = null) {
    const select = document.getElementById('project-filter');
    if (!select) return;

    select.innerHTML = '<option value="">Tous les projets</option>';

    if (uniqueProjects) {
      // Utiliser les projets uniques fournis
      const normalizedUniqueProjects = [...new Set(uniqueProjects.map(p => normalizeProjectName(p)))];
      normalizedUniqueProjects.forEach(normalizedProject => {
        const formattedName = formatProjectName(normalizedProject);
        const option = document.createElement('option');
        option.value = formattedName;
        option.textContent = formattedName;
        select.appendChild(option);
      });
    } else {
      // Utiliser la liste projects globale
      const normalizedProjects = [...new Set(projects.map(p => normalizeProjectName(p.name)))];
      normalizedProjects.forEach(normalizedProject => {
        const formattedName = formatProjectName(normalizedProject);
        const option = document.createElement('option');
        option.value = formattedName;
        option.textContent = formattedName;
        select.appendChild(option);
      });
    }
  }

  // Mettre à jour le filtre de projets du tableau de suivi
  function updateActivityProjectFilter() {
    // Cibler spécifiquement le filtre du tableau de suivi
    const projectFilter = document.getElementById('activity-project-filter');
    if (!projectFilter) {
      console.warn('Élément activity-project-filter non trouvé');
      return;
    }

    console.log('🔄 Mise à jour du filtre activity-project-filter avec', activities.length, 'activités et', projects.length, 'projets');

    // Garder une référence à la valeur actuellement sélectionnée
    const currentValue = projectFilter.value;
    
    // Récupérer les projets uniques à partir des activités chargées
    const activityProjects = new Set();
    activities.forEach(activity => {
      const projectName = activity.project_name || activity.projects?.name || activity.project;
      if (projectName) {
        activityProjects.add(normalizeProjectName(projectName));
      }
    });
    
    // Ajouter également les projets déjà connus
    projects.forEach(project => {
      if (project.name) {
        activityProjects.add(normalizeProjectName(project.name));
      }
    });
    
    // Convertir le Set en tableau et trier
    const projectNames = Array.from(activityProjects).sort();
    
    console.log('📋 Projets trouvés pour activity-project-filter:', projectNames);
    console.log('🔢 Nombre total de projets uniques:', projectNames.length);
    
    // Sauvegarder l'état de sélection actuel
    const isExpanded = document.activeElement === projectFilter;
    
    // Reconstruire la liste des options
    projectFilter.innerHTML = '<option value="">Tous les projets</option>';
    
    // Ajouter chaque projet comme option
    projectNames.forEach(normalizedProjectName => {
      if (normalizedProjectName) { // Ne pas ajouter de valeurs vides
        const option = document.createElement('option');
        const displayName = formatProjectName(normalizedProjectName);
        option.value = displayName;
        option.textContent = displayName;
        console.log(`➕ Ajout option: "${displayName}" (normalized: "${normalizedProjectName}")`);
        // Si c'est le projet de l'utilisateur non-admin, le sélectionner par défaut
        if (!hasExtendedAccess && currentUserProject && normalizeProjectName(currentUserProject) === normalizedProjectName) {
          option.selected = true;
        }
        projectFilter.appendChild(option);
      }
    });
    
    // Restaurer la sélection précédente si elle existe toujours
    if (currentValue && projectNames.includes(normalizeProjectName(currentValue))) {
      projectFilter.value = formatProjectName(normalizeProjectName(currentValue));
    }
    
    // Si c'est un agent avec un projet spécifique, désactiver le filtre
    if (!hasExtendedAccess && currentUserProject) {
      projectFilter.disabled = true;
      projectFilter.title = 'Filtre de projet désactivé - Vous ne voyez que votre projet';
    } else {
      projectFilter.disabled = false;
      projectFilter.title = '';
    }
  }

  // Appliquer automatiquement le filtre projet pour un agent
  function applyAgentProjectFilter(projectName) {
    // Appliquer aux deux filtres de projet sur cette page
    const projectFilters = [
      document.getElementById('project-filter'),
      document.getElementById('activity-project-filter')
    ].filter(el => el !== null);

    projectFilters.forEach(projectFilter => {
      if (projectFilter && projectName) {
        projectFilter.value = projectName;
      }
    });

    // Masquer le filtre projet pour les agents (ils ne voient que leur projet)
    const projectFilterContainers = [
      document.getElementById('project-filter')?.closest('.col-md-6'),
      document.getElementById('activity-project-filter')?.parentElement
    ].filter(el => el !== null);

    projectFilterContainers.forEach(container => {
      if (container) {
        container.style.display = 'none';
      }
    });

    // Afficher le badge du projet de l'agent
    const agentProjectBadge = document.getElementById('agent-project-badge');
    const agentProjectName = document.getElementById('agent-project-name');
    if (agentProjectBadge && agentProjectName) {
      agentProjectName.textContent = projectName;
      agentProjectBadge.style.display = 'block';
    }
  }

  // Charger les activités pour une date donnée
  async function loadActivities() {
    try {
      const tbody = document.getElementById('activities-tbody');
      if (!tbody) {
        console.error('Element activities-tbody not found');
        return;
      }

      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="text-center text-muted py-4">
            <div class="spinner-border spinner-border-sm me-2" role="status"></div>
            Chargement des activités...
          </td>
        </tr>
      `;

      const headers = await authHeaders();

      // Construire la période: basé sur mois sélectionné (si présent), sinon semaine contenant currentDate
      const monthSelect = document.getElementById('month-select');
      let fromStr, toStr;
      if (monthSelect && monthSelect.value) {
        const [year, month] = monthSelect.value.split('-').map(Number);
        const fromDate = new Date(Date.UTC(year, month - 1, 1));
        const toDate = new Date(Date.UTC(year, month, 0)); // dernier jour du mois
        fromStr = fromDate.toISOString().slice(0, 10);
        toStr = toDate.toISOString().slice(0, 10);
      } else {
        const base = new Date(currentDate + 'T00:00:00');
        const day = base.getDay(); // 0=dimanche, 1=lundi
        const diffToMonday = ((day + 6) % 7); // nombre de jours depuis lundi
        const monday = new Date(base);
        monday.setDate(base.getDate() - diffToMonday);
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        fromStr = monday.toISOString().slice(0, 10);
        toStr = sunday.toISOString().slice(0, 10);
      }

      // Construire l'URL pour la période
      let url = `${apiBase}/planifications?from=${fromStr}&to=${toStr}`;
      
      // Pour les agents non-admin, filtrer directement leurs activités
      if (!hasExtendedAccess && currentUserId) {
        url += `&user_id=${currentUserId}`;
        console.log(`🔒 Chargement des activités pour l'agent ${currentUserId} uniquement`);
      }

      console.log('📡 Chargement des planifications:', { url, isAdmin, currentUserId });
      console.log('📅 Période:', fromStr, 'à', toStr);

      const res = await fetch(url, { headers });

      if (res.status === 401) {
        console.warn('Token expiré ou invalide lors du chargement des activités');
        showAuthError();
        return;
      }

      if (res.ok) {
        const data = await res.json();
        activities = extractArrayFromResponse(data, ['planifications', 'activities']);
        
        console.log(`📊 ${activities.length} activités chargées`, activities);

        // Enrichir les activités avec les informations des agents
        const agentMap = new Map(agents.map(a => [a.id, a]));
        activities = activities.map(activity => {
          // Ajouter les informations de l'agent à l'activité
          const agentId = activity.user_id || activity.agent_id;
          if (agentId && agentMap.has(agentId)) {
            activity.agent = agentMap.get(agentId);
            // S'assurer que project_name est défini pour le filtrage
            if (!activity.project_name && activity.agent?.project_name) {
              activity.project_name = activity.agent.project_name;
            }
          }
          return activity;
        });

        // Mettre à jour le filtre de projet avec les projets disponibles
        updateActivityProjectFilter();
        
        // Pour les agents non-admin, appliquer automatiquement le filtre de leur projet
        if (!hasExtendedAccess && currentUserProject) {
          const projectFilter = document.getElementById('project-filter') || document.getElementById('activity-project-filter');
          if (projectFilter) {
            projectFilter.value = currentUserProject;
            console.log(`🔍 Filtre projet appliqué automatiquement: ${currentUserProject}`);
          }
        }

        // Afficher les activités avec les filtres appliqués
        displayActivities();
        updateStatistics();
        updateFilterIndicator();
        
        // Mettre à jour le tableau de suivi des activités
        displayActivityFollowUp(activities);
      } else {
        throw new Error('Erreur lors du chargement des activités');
      }
    } catch (error) {
      console.error('Erreur chargement activités:', error);
      const tbody = document.getElementById('activities-tbody');
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="8" class="text-center py-4">
              <div class="alert alert-danger mb-0">
          <h6>Erreur de chargement</h6>
                <p class="mb-0">Impossible de charger les activités. Vérifiez votre connexion.</p>
        </div>
            </td>
          </tr>
      `;
      }
    }
  }

  // Afficher les activités dans le tableau
  function displayActivities() {
    const tbody = document.getElementById('activities-tbody');

    if (activities.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="text-center text-muted py-4">
            <div class="alert alert-info mb-0">
          <h6>Aucune activité planifiée</h6>
              <p class="mb-0">Aucune activité n'est planifiée pour cette date. Cliquez sur "Ajouter une activité" pour en créer une.</p>
        </div>
          </td>
        </tr>
      `;
      return;
    }

    const filteredActivities = filterActivities();

    // Vérifier si le filtre a retourné des résultats
    if (filteredActivities.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="text-center text-muted py-4">
            <div class="alert alert-warning mb-0">
              <h6>Aucune activité trouvée</h6>
              <p class="mb-0">Aucune activité ne correspond aux filtres sélectionnés. Essayez de modifier les filtres.</p>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    // Regrouper par date pour afficher toutes les journées planifiées de la semaine
    filteredActivities.sort((a, b) => String(a.date).localeCompare(String(b.date)));

    tbody.innerHTML = filteredActivities.map(activity => createActivityRow(activity)).join('');
  }

  // Créer une ligne d'activité dans le tableau
  function createActivityRow(activity) {
    const projectName = activity.projects?.name || activity.project_name || '';
    const startTime = activity.planned_start_time || '';
    const endTime = activity.planned_end_time || '';
    const description = activity.description_activite || '';
    const resultat = activity.resultat_journee || '';
    const observations = activity.observations || '';

    const activityProjectSlug = normalizeProjectName(activity.project_name);
    return `
      <tr data-activity-id="${activity.id}" class="activity-row">
        <td>
          <input type="date" class="form-control" value="${activity.date}" data-field="date">
        </td>
        <td>
          <input type="time" class="form-control" value="${startTime}" data-field="planned_start_time">
        </td>
        <td>
          <input type="time" class="form-control" value="${endTime}" data-field="planned_end_time">
        </td>
        <td>
          <select class="form-control" data-field="project_name">
            <option value="">Sélectionner un projet</option>
            ${projects && projects.length > 0 ? projects.map(project => {
      const projectDisplayName = formatProjectName(project.name);
      const projectSlug = normalizeProjectName(projectDisplayName);
      const isSelected = (activityProjectSlug && activityProjectSlug === projectSlug) ||
        (activity.project_id == project.id) ||
        (activity.isNew && project.id === 1); // Sélectionner le projet de l'agent par défaut pour les nouvelles activités
      return `<option value="${projectDisplayName}" ${isSelected ? 'selected' : ''}>${projectDisplayName}</option>`;
    }).join('') : ''}
            ${activity.project_name && !projects.some(p => normalizeProjectName(p.name) === activityProjectSlug) ?
        `<option value="${formatProjectName(activity.project_name)}" selected>${formatProjectName(activity.project_name)}</option>` : ''}
          </select>
        </td>
        <td>
          <textarea class="form-control observations-textarea" data-field="description_activite" placeholder="Description de l'activité">${description}</textarea>
        </td>
        <td>
          <select class="form-control status-select" data-field="resultat_journee">
            <option value="">Non évalué</option>
            <option value="realise" ${resultat === 'realise' ? 'selected' : ''}>Réalisé</option>
            <option value="partiellement_realise" ${resultat === 'partiellement_realise' ? 'selected' : ''}>Partiellement réalisé</option>
            <option value="non_realise" ${resultat === 'non_realise' ? 'selected' : ''}>Non réalisé</option>
            <option value="en_cours" ${resultat === 'en_cours' ? 'selected' : ''}>En cours</option>
          </select>
        </td>
        <td>
          <textarea class="form-control observations-textarea" data-field="observations" placeholder="Observations et motifs...">${observations}</textarea>
        </td>
        <td>
          <div class="btn-group-vertical btn-group-sm">
            <button type="button" class="btn btn-success btn-sm" onclick="saveActivityRow(${activity.id})" title="Enregistrer">
              <i class="fas fa-save"></i>
            </button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteActivityRow(${activity.id})" title="Supprimer">
              <i class="fas fa-trash"></i>
            </button>
              </div>
        </td>
      </tr>
    `;
  }

  // Ajouter une nouvelle ligne d'activité
  function addNewActivityRow() {
    const newActivity = {
      id: 'new_' + Date.now(),
      date: currentDate,
      planned_start_time: '',
      planned_end_time: '',
      project_name: projects[0]?.name || '', // Pré-remplir avec le projet de l'agent
      description_activite: '',
      resultat_journee: '',
      observations: '',
      isNew: true
    };

    activities.push(newActivity);
    displayActivities();

    // Marquer la ligne comme nouvelle
    const newRow = document.querySelector(`tr[data-activity-id="${newActivity.id}"]`);
    if (newRow) {
      newRow.classList.add('activity-row-new');
    }
  }

  // Sauvegarder une ligne d'activité
  async function saveActivityRow(activityId) {
    try {
      const row = document.querySelector(`tr[data-activity-id="${activityId}"]`);
      if (!row) return;

      const activityData = {};
      const inputs = row.querySelectorAll('input, select, textarea');

      inputs.forEach(input => {
        const field = input.getAttribute('data-field');
        if (field) {
          activityData[field] = input.value;
        }
      });

      const activity = activities.find(a => a.id == activityId);
      if (!activity) return;

      // Mettre à jour l'activité locale
      Object.assign(activity, activityData);

      const headers = await authHeaders();

      if (activity.isNew) {
        // Créer une nouvelle activité
        const res = await fetch(`${apiBase}/planifications`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            ...activityData,
            project_name: activityData.project_name || projects[0]?.name || 'Projet non spécifié'
          })
        });

        if (res.ok) {
          const result = await res.json();
          activity.id = result.data?.id || activityId;
          activity.isNew = false;
          row.setAttribute('data-activity-id', activity.id);
          row.classList.remove('activity-row-new');
          row.classList.add('activity-row-saved');
          showSuccessMessage('Activité créée avec succès');
        } else {
          // Si l'API échoue, sauvegarder en offline
          if (window.offlineManager) {
            await window.offlineManager.saveActivityOffline({
              ...activityData,
              project_name: activityData.project_name || projects[0]?.name || 'Projet non spécifié',
              user_id: currentUserId,
              date: activityData.date
            });
            activity.isNew = false;
            row.classList.remove('activity-row-new');
            row.classList.add('activity-row-saved');
            showSuccessMessage('Activité sauvegardée localement (hors-ligne)');
          } else {
            throw new Error('Erreur lors de la création');
          }
        }
      } else {
        // Mettre à jour une activité existante
        const res = await fetch(`${apiBase}/planifications/result`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            date: activityData.date,
            resultat_journee: activityData.resultat_journee,
            observations: activityData.observations
          })
        });

        if (res.ok) {
          row.classList.remove('activity-row-modified');
          row.classList.add('activity-row-saved');
          showSuccessMessage('Activité mise à jour avec succès');
        } else {
          throw new Error('Erreur lors de la mise à jour');
        }
      }

      updateStatistics();
    } catch (error) {
      console.error('Erreur sauvegarde activité:', error);
      showErrorMessage('Erreur lors de la sauvegarde');
    }
  }

  // Supprimer une ligne d'activité
  async function deleteActivityRow(activityId) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette activité ?')) {
      return;
    }

    try {
      const activity = activities.find(a => a.id == activityId);
      if (!activity) return;

      if (!activity.isNew) {
        // Supprimer de la base de données
        const headers = await authHeaders();
        const res = await fetch(`${apiBase}/planifications/${activityId}`, {
          method: 'DELETE',
          headers
        });

        if (!res.ok) {
          throw new Error('Erreur lors de la suppression');
        }
      }

      // Supprimer de la liste locale
      activities = activities.filter(a => a.id != activityId);
      displayActivities();
      updateStatistics();
      showSuccessMessage('Activité supprimée avec succès');
    } catch (error) {
      console.error('Erreur suppression activité:', error);
      showErrorMessage('Erreur lors de la suppression');
    }
  }

  // Sauvegarder toutes les activités
  async function saveAllActivities() {
    const rows = document.querySelectorAll('tr[data-activity-id]');
    let savedCount = 0;
    let errorCount = 0;

    for (const row of rows) {
      const activityId = row.getAttribute('data-activity-id');
      try {
        await saveActivityRow(activityId);
        savedCount++;
      } catch (error) {
        errorCount++;
      }
    }

    if (errorCount === 0) {
      showSuccessMessage(`${savedCount} activités sauvegardées avec succès`);
    } else {
      showErrorMessage(`${savedCount} sauvegardées, ${errorCount} erreurs`);
    }
  }



  // Filtrer les activités
  function filterActivities() {
    // Lire les valeurs de tous les filtres depuis les éléments du formulaire
    const projectFilterElement = document.getElementById('project-filter') || document.getElementById('activity-project-filter');
    const projectFilter = projectFilterElement ? projectFilterElement.value : '';

    const statusFilterElement = document.getElementById('status-filter');
    const statusFilter = statusFilterElement ? statusFilterElement.value : '';

    const supervisorFilterElement = document.getElementById('supervisor-filter');
    const supervisorFilter = supervisorFilterElement ? supervisorFilterElement.value : '';

    const weekFilterElement = document.getElementById('week-filter');
    const weekFilter = weekFilterElement ? weekFilterElement.value : '';

    const agentFilterElement = document.getElementById('agent-filter');
    const agentFilter = agentFilterElement ? agentFilterElement.value : '';

    console.log('🔍 Filtres lus depuis le formulaire (Évaluation des Activités):', {
      agentFilter: agentFilter || '(tous)',
      projectFilter: projectFilter || '(tous)',
      statusFilter: statusFilter || '(tous)',
      supervisorFilter: supervisorFilter || '(tous)',
      weekFilter: weekFilter || '(toutes)',
      totalActivities: activities.length,
      isAdmin: isAdmin,
      currentUserId: currentUserId,
      hasExtendedAccess: hasExtendedAccess
    });

    let filtered = [...activities];

    console.log('📊 Étape 1 - Activités initiales:', filtered.length);

    // Pour les agents non-admin, ne montrer que leurs propres activités
    if (!hasExtendedAccess && currentUserId) {
      filtered = filtered.filter(activity => {
        const activityAgentId = String(activity.user_id || activity.agent_id || '');
        return activityAgentId === String(currentUserId);
      });
      console.log(`🔒 Filtrage automatique pour l'agent ${currentUserId}: ${filtered.length} activités restantes`);
    }

    // Filtrer par agent (si sélectionné et utilisateur est admin/superviseur)
    if ((isAdmin || isSupervisorUser) && agentFilter) {
      console.log('👤 Filtrage par agent:', agentFilter);
      filtered = filtered.filter(activity => {
        const agentId = String(activity.user_id || activity.agent_id || '');
        return agentId === String(agentFilter);
      });
      console.log(`   Résultat: ${filtered.length} activités après filtre agent`);
    }
    
    // Filtrer par superviseur (si sélectionné et utilisateur est admin)
    if ((isAdmin || isSupervisorUser) && supervisorFilter) {
      console.log('👨‍💼 Filtrage par superviseur:', supervisorFilter);
      // Récupérer les agents sous la supervision du superviseur sélectionné
      const supervisedAgents = agents.filter(agent => 
        String(agent.supervisor_id) === String(supervisorFilter) || 
        String(agent.id) === String(supervisorFilter)
      );
      
      if (supervisedAgents.length > 0) {
        const supervisedAgentIds = supervisedAgents.map(a => String(a.id));
        filtered = filtered.filter(activity => {
          const agentId = String(activity.user_id || activity.agent_id || '');
          return supervisedAgentIds.includes(agentId) || 
                 agentId === String(supervisorFilter); // Inclure aussi le superviseur lui-même
        });
      } else if (supervisorFilter) {
        // Si c'est un superviseur qui se filtre lui-même
        filtered = filtered.filter(activity => {
          const agentId = String(activity.user_id || activity.agent_id || '');
          return agentId === String(supervisorFilter);
        });
      }
      console.log(`   Résultat: ${filtered.length} activités après filtre superviseur`);
    }

    // Filtrer par projet - utiliser le filtre sélectionné
    if (projectFilter) {
      console.log('🏗️ Filtrage par projet (Évaluation):', projectFilter);
      filtered = filtered.filter(activity => {
        // Essayer différentes propriétés possibles pour le nom du projet
        const activityProjectName = (
          activity.project_name || 
          activity.projects?.name || 
          activity.project || 
          (activity.projects && activity.projects[0]?.name) ||
          ''
        ).toString().trim();
        
        const match = activityProjectName === projectFilter;
        console.log(`   Projet activité: "${activityProjectName}" === "${projectFilter}" ? ${match}`);
        return match;
      });
      console.log(`   Résultat: ${filtered.length} activités après filtre projet`);
    }

    if (statusFilter) {
      if (statusFilter === 'sans_resultat') {
        filtered = filtered.filter(activity => !activity.resultat_journee);
      } else {
        filtered = filtered.filter(activity => activity.resultat_journee === statusFilter);
      }
    }

    // Filtrer par superviseur (admins uniquement)
    if ((isAdmin || isSupervisorUser) && supervisorFilter) {
      filtered = filtered.filter(activity => {
        const agent = activity.agent || {};
        const matchById = agent.supervisor_id && String(agent.supervisor_id) === String(supervisorFilter);
        const matchByActivity = activity.supervisor_id && String(activity.supervisor_id) === String(supervisorFilter);
        return matchById || matchByActivity;
      });
    }

    // Filtrer par semaine du mois (1..5) si sélectionnée
    if (weekFilter) {
      const targetWeek = parseInt(weekFilter, 10);
      filtered = filtered.filter(activity => {
        const d = new Date(String(activity.date) + 'T00:00:00');
        if (isNaN(d)) return false;
        // semaine du mois: 1 + floor((jour-1 + offset) / 7)
        const dayOfMonth = d.getUTCDate();
        const firstDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
        const offset = (firstDay.getUTCDay() + 6) % 7; // convertir dimanche=0 -> lundi=0
        const weekOfMonth = 1 + Math.floor((dayOfMonth - 1 + offset) / 7);
        return weekOfMonth === targetWeek;
      });
    }

    console.log('✅ Résultat final du filtrage (Évaluation):', filtered.length, 'activités');

    return filtered;
  }

  // Mettre à jour les statistiques
  function updateStatistics() {
    // Utiliser les activités filtrées pour les statistiques
    const filteredActivities = filterActivities();

    const stats = {
      realise: filteredActivities.filter(a => a.resultat_journee === 'realise').length,
      partiellement_realise: filteredActivities.filter(a => a.resultat_journee === 'partiellement_realise').length,
      non_realise: filteredActivities.filter(a => a.resultat_journee === 'non_realise').length,
      en_cours: filteredActivities.filter(a => a.resultat_journee === 'en_cours').length,
      sans_resultat: filteredActivities.filter(a => !a.resultat_journee).length,
      total: filteredActivities.length
    };

    // Mettre à jour les nombres
    document.getElementById('count-realise').textContent = stats.realise;
    document.getElementById('count-partiellement').textContent = stats.partiellement_realise;
    document.getElementById('count-non-realise').textContent = stats.non_realise;
    document.getElementById('count-en-cours').textContent = stats.en_cours;
    document.getElementById('count-sans-resultat').textContent = stats.sans_resultat;
    document.getElementById('count-total').textContent = stats.total;

    // Calculer les pourcentages
    const total = stats.total || 1; // Éviter la division par zéro
    const percentages = {
      realise: Math.round((stats.realise / total) * 100),
      partiellement: Math.round((stats.partiellement_realise / total) * 100),
      non_realise: Math.round((stats.non_realise / total) * 100),
      en_cours: Math.round((stats.en_cours / total) * 100),
      sans_resultat: Math.round((stats.sans_resultat / total) * 100)
    };

    // Mettre à jour les pourcentages
    document.getElementById('percent-realise').textContent = percentages.realise + '%';
    document.getElementById('percent-partiellement').textContent = percentages.partiellement + '%';
    document.getElementById('percent-non-realise').textContent = percentages.non_realise + '%';
    document.getElementById('percent-en-cours').textContent = percentages.en_cours + '%';
    document.getElementById('percent-sans-resultat').textContent = percentages.sans_resultat + '%';

    // Calculer la progression globale (réalisé + partiellement réalisé)
    const completed = stats.realise + stats.partiellement_realise;
    const globalProgress = Math.round((completed / total) * 100);

    // Mettre à jour la barre de progression
    const progressBar = document.getElementById('global-progress-bar');
    const progressText = document.getElementById('global-progress-text');

    if (progressBar) {
      progressBar.style.width = globalProgress + '%';
      progressBar.setAttribute('aria-valuenow', globalProgress);
    }

    if (progressText) {
      progressText.textContent = globalProgress + '% complété';
    }

    // Mettre à jour la date actuelle
    const dateBadge = document.getElementById('current-date-badge');
    if (dateBadge) {
      const today = new Date().toLocaleDateString('fr-FR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      dateBadge.textContent = today;
    }
  }

  // Utilitaires
  function getStatusClass(status) {
    const classes = {
      'realise': 'bg-success',
      'partiellement_realise': 'bg-primary',
      'non_realise': 'bg-danger',
      'en_cours': 'bg-warning'
    };
    return classes[status] || 'bg-secondary';
  }

  function getStatusText(status) {
    const texts = {
      'realise': 'Réalisé',
      'partiellement_realise': 'Partiellement réalisé',
      'non_realise': 'Non réalisé',
      'en_cours': 'En cours'
    };
    return texts[status] || 'Sans statut';
  }

  function showSuccessMessage(message) {
    // Créer une notification de succès
    const alert = document.createElement('div');
    alert.className = 'alert alert-success alert-dismissible fade show position-fixed';
    alert.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    alert.innerHTML = `
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    document.body.appendChild(alert);

    // Supprimer automatiquement après 3 secondes
    setTimeout(() => {
      if (alert.parentNode) {
        alert.remove();
      }
    }, 3000);
  }

  function showErrorMessage(message) {
    const alert = document.createElement('div');
    alert.className = 'alert alert-danger alert-dismissible fade show position-fixed';
    alert.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    alert.innerHTML = `
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    document.body.appendChild(alert);

    setTimeout(() => {
      if (alert.parentNode) {
        alert.remove();
      }
    }, 5000);
  }

  function showAuthError() {
    // Afficher un message d'erreur au lieu de rediriger immédiatement
    console.error('Erreur d\'authentification - token non trouvé ou invalide');

    // Afficher un message dans la page
    const activitiesTbody = document.getElementById('activities-tbody');
    const followUpTbody = document.getElementById('activity-follow-up-body');

    const errorMessage = `
      <div class="alert alert-warning">
        <h6>⚠️ Problème d'authentification</h6>
        <p class="mb-2">Votre session semble expirée. Veuillez vous reconnecter.</p>
        <div class="d-flex gap-2">
          <a href="/index.html" class="btn btn-primary btn-sm">Se reconnecter</a>
          <button class="btn btn-secondary btn-sm" onclick="location.reload()">Réessayer</button>
        </div>
      </div>
    `;

    if (activitiesTbody) {
      activitiesTbody.innerHTML = `<tr><td colspan="8" class="p-3">${errorMessage}</td></tr>`;
    }

    if (followUpTbody) {
      followUpTbody.innerHTML = `<tr><td colspan="9" class="p-3">${errorMessage}</td></tr>`;
    }

    // Ne plus rediriger automatiquement - laisser l'utilisateur choisir
  }

  /**
   * Vérifie si l'agent a une planification pour aujourd'hui
   */
  async function checkTodayPlanification() {
    try {
      const response = await fetch('/api/planifications/today/check', {
        headers: {
          'Authorization': `Bearer ${findToken()}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        return data.has_planification;
      } else {
        console.error('Erreur vérification planification:', response.status);
        return false;
      }
    } catch (error) {
      console.error('Erreur vérification planification:', error);
      return false;
    }
  }

  /**
   * Intercepte les erreurs de présence et affiche des messages conviviaux
   */
  function handlePresenceError(error, action) {
    if (error.code === 'NO_PLANIFICATION_FOUND') {
      showErrorMessage(`
        <div class="alert alert-warning">
          <i class="fas fa-exclamation-triangle me-2"></i>
          <strong>Impossible de ${action} votre présence</strong><br>
          <small>Vous n'avez pas de planification enregistrée pour aujourd'hui.</small><br>
          <small>Veuillez d'abord <a href="/planning.html" class="alert-link">remplir votre planification quotidienne</a> avant de pouvoir marquer votre présence.</small>
        </div>
      `);
    } else {
      showErrorMessage(`Erreur lors de ${action} la présence: ${error.message || 'Erreur inconnue'}`);
    }
  }

  /**
   * Affiche/masque les boutons de présence selon la planification
   */
  async function updatePresenceButtons() {
    const hasPlanification = await checkTodayPlanification();

    // Sélectionner tous les boutons de présence
    const presenceButtons = document.querySelectorAll('.presence-start-btn, .presence-end-btn, .checkin-btn');

    presenceButtons.forEach(button => {
      if (hasPlanification) {
        // Afficher le bouton si planification existe
        button.style.display = '';
        button.disabled = false;

        // Ajouter une indication positive
        if (!button.querySelector('.planification-indicator')) {
          const indicator = document.createElement('span');
          indicator.className = 'planification-indicator badge bg-success ms-2';
          indicator.style.fontSize = '0.7em';
          indicator.textContent = '✓ Planifié';
          button.appendChild(indicator);
        }
      } else {
        // Masquer ou désactiver le bouton si pas de planification
        button.style.display = 'none';
        button.disabled = true;

        // Afficher un message d'information
        const parent = button.parentNode;
        if (parent && !parent.querySelector('.no-planification-message')) {
          const message = document.createElement('div');
          message.className = 'no-planification-message alert alert-warning mt-2';
          message.innerHTML = `
            <i class="fas fa-exclamation-triangle me-2"></i>
            <strong>Pas de planification aujourd'hui</strong><br>
            <small>Veuillez d'abord enregistrer votre planification quotidienne pour pouvoir marquer votre présence.</small>
          `;
          parent.appendChild(message);
        }
      }
    });

    console.log(`Planification aujourd'hui: ${hasPlanification ? 'Oui' : 'Non'}`);
  }

  /**
   * Calcule le taux d'exécution de la planification (TEP)
   * TEP = (nombre d'activités entièrement réalisées / nombre total planifié) * 100
   */
  function calculateExecutionRate(realizedActivities, totalActivities) {
    if (!totalActivities || totalActivities === 0) {
      return 0;
    }
    return (realizedActivities / totalActivities) * 100;
  }

  /**
   * Calcule un classement pondéré qui prend en compte le TEP et le volume d'activités
   * Formule: Score pondéré = TEP × (log(activités_réalisées + 1) / log(max_activités_projet + 1)) × 100
   */
  function calculateWeightedRanking(stats) {
    // Grouper par projet pour trouver le maximum d'activités par projet
    const projectMaxActivities = new Map();

    stats.forEach(stat => {
      const project = stat.project_name;
      const currentMax = projectMaxActivities.get(project) || 0;
      projectMaxActivities.set(project, Math.max(currentMax, stat.total_activities));
    });

    // Calculer le score pondéré pour chaque agent
    return stats.map(stat => {
      const tep = calculateExecutionRate(stat.realized_activities, stat.total_activities);
      const maxActivitiesInProject = projectMaxActivities.get(stat.project_name) || 1;

      // Facteur de volume : pénalise les agents avec très peu d'activités
      // Utilise log pour éviter que les différences extrêmes ne dominent trop
      const volumeFactor = stat.total_activities > 0
        ? Math.log(stat.total_activities + 1) / Math.log(maxActivitiesInProject + 1)
        : 0;

      // Score pondéré : combine TEP et volume
      // Plus d'activités = plus de poids dans le classement
      const weightedScore = tep * volumeFactor;

      return {
        ...stat,
        tep: tep,
        volume_factor: volumeFactor,
        weighted_score: weightedScore,
        max_activities_project: maxActivitiesInProject
      };
    });
  }

  // Fonctions d'authentification (reprises de planning.js)

  function findToken() {
    console.log('Recherche du token JWT...');
    for (const key of DEFAULT_TOKEN_CANDIDATES) {
      const value = (localStorage.getItem(key) || '').trim();
      if (value && value.split('.').length >= 3) {
        console.log(`Token trouvé dans localStorage.${key}`);
        return value;
      }
    }
    if (typeof window.jwt === 'string' && window.jwt.split('.').length >= 3) {
      console.log('Token trouvé dans window.jwt');
      return window.jwt;
    }
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      const value = localStorage.getItem(key) || '';
      if (value.split('.').length >= 3 && value.length > 60) {
        console.log(`Token trouvé dans localStorage.${key}`);
        return value;
      }
    }
    console.log('Aucun token JWT trouvé');
    return null;
  }

  async function authHeaders() {
    const token = findToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = 'Bearer ' + token;
    return headers;
  }

  // Télécharger la page de suivi d'activité en image
  async function downloadActivityImage() {
    try {
      // Afficher un message de chargement
      const button = document.getElementById('download-activity-image');
      const originalText = button.innerHTML;
      button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Génération...';
      button.disabled = true;

      // Attendre un peu pour que tous les éléments soient rendus
      await new Promise(resolve => setTimeout(resolve, 500));

      // Capturer la zone principale (sans la navbar)
      const mainContent = document.querySelector('.container');

      // Forcer le rendu des éléments avant la capture
      const statsSection = mainContent.querySelector('.stats-horizontal');
      const tableSection = mainContent.querySelector('.table-editable');

      if (statsSection) {
        statsSection.style.transform = 'translateZ(0)';
        statsSection.style.willChange = 'transform';
      }

      if (tableSection) {
        tableSection.style.transform = 'translateZ(0)';
        tableSection.style.willChange = 'transform';
      }

      // Calculer les dimensions A3 (en pixels à 300 DPI)
      const A3_WIDTH = 3508; // Largeur A3 en pixels
      const A3_HEIGHT = 4961; // Hauteur A3 en pixels

      // Capturer tout le contenu avec dimensions A3
      const canvas = await html2canvas(mainContent, {
        backgroundColor: '#ffffff',
        scale: 2, // Scale réduit pour éviter les problèmes de mémoire
        useCORS: true,
        allowTaint: true,
        scrollX: 0,
        scrollY: 0,
        width: A3_WIDTH,
        height: A3_HEIGHT,
        logging: false,
        removeContainer: true,
        foreignObjectRendering: true,
        imageTimeout: 30000, // Timeout augmenté pour les grandes images
        onclone: function (clonedDoc) {
          // Améliorer la qualité des éléments clonés
          const clonedMain = clonedDoc.querySelector('.container');
          if (clonedMain) {
            // Forcer les dimensions A3
            clonedMain.style.width = A3_WIDTH + 'px';
            clonedMain.style.minHeight = A3_HEIGHT + 'px';
            clonedMain.style.overflow = 'visible';

            // Forcer le rendu des éléments flottants
            const statsSection = clonedMain.querySelector('.stats-horizontal');
            if (statsSection) {
              statsSection.style.position = 'relative';
              statsSection.style.zIndex = '10';
              statsSection.style.width = '100%';
            }

            // Améliorer la qualité du tableau
            const table = clonedMain.querySelector('.table-editable');
            if (table) {
              table.style.position = 'relative';
              table.style.zIndex = '10';
              table.style.backgroundColor = '#ffffff';
              table.style.width = '100%';
            }

            // Forcer le rendu des cartes
            const cards = clonedMain.querySelectorAll('.card');
            cards.forEach(card => {
              card.style.position = 'relative';
              card.style.zIndex = '5';
              card.style.backgroundColor = '#ffffff';
              card.style.width = '100%';
              card.style.marginBottom = '20px';
            });

            // Ajuster les colonnes pour le format A3
            const rows = clonedMain.querySelectorAll('.row');
            rows.forEach(row => {
              row.style.width = '100%';
              row.style.marginBottom = '15px';
            });

            // Ajuster le tableau pour qu'il s'étende sur toute la largeur
            const tableContainer = clonedMain.querySelector('.table-responsive');
            if (tableContainer) {
              tableContainer.style.width = '100%';
              tableContainer.style.overflow = 'visible';
            }
          }
        }
      });

      // Créer le lien de téléchargement
      const link = document.createElement('a');
      const today = new Date().toISOString().split('T')[0];
      const filename = `suivi-activite-${today}.png`;

      link.download = filename;
      link.href = canvas.toDataURL('image/png');

      // Déclencher le téléchargement
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Restaurer le bouton
      button.innerHTML = originalText;
      button.disabled = false;

      showSuccessMessage('Image téléchargée avec succès');
    } catch (error) {
      console.error('Erreur téléchargement image:', error);
      showErrorMessage('Erreur lors du téléchargement de l\'image');

      // Restaurer le bouton en cas d'erreur
      const button = document.getElementById('download-activity-image');
      button.innerHTML = '<i class="fas fa-download"></i> Télécharger en image';
      button.disabled = false;
    }
  }

  // Mettre à jour l'indicateur de filtres actifs
  function updateFilterIndicator() {
    const projectFilterElement = document.getElementById('project-filter');
    const projectFilter = projectFilterElement ? projectFilterElement.value : null;
    const statusFilter = document.getElementById('status-filter').value;
    const supervisorFilter = (document.getElementById('supervisor-filter') || {}).value || '';
    const activeFiltersDiv = document.getElementById('active-filters');
    const filterIndicator = document.getElementById('filter-indicator');

    // Pour les agents, ne pas afficher l'indicateur de filtres (ils ne voient que leur projet)
    if (!hasExtendedAccess) {
      activeFiltersDiv.style.display = 'none';
      return;
    }

    const activeFilters = [];

    if (projectFilter) {
      const projectName = projects.find(p => p.name === projectFilter)?.name || projectFilter;
      activeFilters.push(`Projet: ${projectName}`);
    }

    if (statusFilter) {
      const statusText = getStatusText(statusFilter);
      activeFilters.push(`Statut: ${statusText}`);
    }
    if (supervisorFilter) {
      const sup = supervisors.find(s => String(s.id) === String(supervisorFilter));
      const name = sup ? sup.name : supervisorFilter;
      activeFilters.push(`Superviseur: ${name}`);
    }

    if (activeFilters.length > 0) {
      activeFiltersDiv.style.display = 'block';
      filterIndicator.textContent = `Filtres actifs: ${activeFilters.join(', ')}`;
    } else {
      activeFiltersDiv.style.display = 'none';
    }
  }

  // Effacer tous les filtres
  function clearFilters() {
    // Pour les agents, ne pas permettre d'effacer le filtre projet
    if (!hasExtendedAccess) {
      document.getElementById('status-filter').value = '';
    } else {
      const projectFilterElement = document.getElementById('project-filter');
      if (projectFilterElement) {
        projectFilterElement.value = '';
      }
      document.getElementById('status-filter').value = '';
    }
    filterActivities();
    updateStatistics();
    updateFilterIndicator();
  }

  // Effacer les filtres du suivi d'activités
  function clearActivityFilters() {
    const projectFilter = document.getElementById('activity-project-filter');
    if (projectFilter) {
      projectFilter.value = '';
    }
    loadActivityFollowUp();
  }

  // Fonctions globales pour les boutons du tableau
  window.saveActivityRow = saveActivityRow;
  window.deleteActivityRow = deleteActivityRow;
  window.clearActivityFilters = clearActivityFilters;
  window.switchRankingMode = switchRankingMode;
  window.filterRankingTable = filterRankingTable;

  // Synchroniser les données en attente
  async function syncOfflineData() {
    const syncBtn = document.getElementById('sync-offline-data');
    if (!syncBtn) return;

    try {
      // Désactiver le bouton et montrer l'état de chargement
      syncBtn.disabled = true;
      syncBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i>Synchronisation...';

      // Vérifier si l'offline manager est disponible
      if (window.offlineManager) {
        console.log('🔄 Début de la synchronisation des données en attente...');

        // Vérifier les données avant synchronisation
        const unsyncedPresence = await window.offlineManager.getOfflineData('presence', { synced: false });
        const unsyncedMissions = await window.offlineManager.getOfflineData('missions', { synced: false });
        const unsyncedCheckins = await window.offlineManager.getOfflineData('checkins', { synced: false });

        console.log('📊 Données à synchroniser:', {
          presence: unsyncedPresence.length,
          missions: unsyncedMissions.length,
          checkins: unsyncedCheckins.length,
          total: unsyncedPresence.length + unsyncedMissions.length + unsyncedCheckins.length
        });

        // Afficher les détails des checkins à synchroniser
        if (unsyncedCheckins.length > 0) {
          console.log('📍 Checkins à synchroniser:', unsyncedCheckins.map(checkin => ({
            id: checkin.id,
            mission_id: checkin.mission_id,
            type: checkin.type,
            timestamp: checkin.timestamp,
            location: checkin.location
          })));
        }

        // Lancer la synchronisation
        await window.offlineManager.syncPendingData();

        // Attendre un peu pour que la synchronisation se termine
        await new Promise(resolve => setTimeout(resolve, 3000));

        // Vérifier les données après synchronisation
        const remainingPresence = await window.offlineManager.getOfflineData('presence', { synced: false });
        const remainingMissions = await window.offlineManager.getOfflineData('missions', { synced: false });
        const remainingCheckins = await window.offlineManager.getOfflineData('checkins', { synced: false });

        const totalRemaining = remainingPresence.length + remainingMissions.length + remainingCheckins.length;

        console.log('✅ Résultat de la synchronisation:', {
          presenceSynced: unsyncedPresence.length - remainingPresence.length,
          missionsSynced: unsyncedMissions.length - remainingMissions.length,
          checkinsSynced: unsyncedCheckins.length - remainingCheckins.length,
          remaining: totalRemaining
        });

        if (totalRemaining === 0) {
          syncBtn.innerHTML = '<i class="fas fa-check me-1"></i>Terminé';
          syncBtn.classList.remove('btn-warning');
          syncBtn.classList.add('btn-success');

          // Recharger les activités pour afficher les données synchronisées
          await loadActivities();
          displayActivityFollowUp(activities);

          // Message de succès détaillé
          const syncSummary = [];
          if (unsyncedPresence.length > 0) syncSummary.push(`${unsyncedPresence.length} présence(s)`);
          if (unsyncedMissions.length > 0) syncSummary.push(`${unsyncedMissions.length} mission(s)`);
          if (unsyncedCheckins.length > 0) syncSummary.push(`${unsyncedCheckins.length} checkin(s)`);
          if (unsyncedActivities.length > 0) syncSummary.push(`${unsyncedActivities.length} activité(s)`);

          showSuccessMessage(`Synchronisation réussie ! ${syncSummary.join(', ')} envoyée(s) vers Supabase.`);

          setTimeout(() => {
            syncBtn.innerHTML = '<i class="fas fa-sync me-1"></i>Synchroniser';
            syncBtn.classList.remove('btn-success');
            syncBtn.classList.add('btn-warning');
            syncBtn.disabled = false;
            checkPendingData(); // Revérifier après synchronisation
          }, 3000);
        } else {
          syncBtn.innerHTML = `<i class="fas fa-exclamation-triangle me-1"></i>${totalRemaining} en attente`;
          syncBtn.classList.remove('btn-warning');
          syncBtn.classList.add('btn-info');

          // Message d'erreur détaillé
          const errorSummary = [];
          if (remainingPresence.length > 0) errorSummary.push(`${remainingPresence.length} présence(s)`);
          if (remainingMissions.length > 0) errorSummary.push(`${remainingMissions.length} mission(s)`);
          if (remainingCheckins.length > 0) errorSummary.push(`${remainingCheckins.length} checkin(s)`);

          showErrorMessage(`${totalRemaining} éléments n'ont pas pu être synchronisés: ${errorSummary.join(', ')}. Vérifiez votre connexion.`);

          setTimeout(() => {
            syncBtn.innerHTML = '<i class="fas fa-sync me-1"></i>Synchroniser';
            syncBtn.classList.remove('btn-info');
            syncBtn.classList.add('btn-warning');
            syncBtn.disabled = false;
            checkPendingData(); // Revérifier après synchronisation
          }, 4000);
        }
      } else {
        console.warn('⚠️ Offline manager non disponible');
        syncBtn.innerHTML = '<i class="fas fa-exclamation-triangle me-1"></i>Indisponible';
        syncBtn.classList.remove('btn-warning');
        syncBtn.classList.add('btn-secondary');

        setTimeout(() => {
          syncBtn.innerHTML = '<i class="fas fa-sync me-1"></i>Synchroniser';
          syncBtn.classList.remove('btn-secondary');
          syncBtn.classList.add('btn-warning');
          syncBtn.disabled = false;
        }, 2000);

        showErrorMessage('Service de synchronisation indisponible');
      }
    } catch (error) {
      console.error('❌ Erreur lors de la synchronisation:', error);
      syncBtn.innerHTML = '<i class="fas fa-times me-1"></i>Erreur';
      syncBtn.classList.remove('btn-warning');
      syncBtn.classList.add('btn-danger');

      setTimeout(() => {
        syncBtn.innerHTML = '<i class="fas fa-sync me-1"></i>Synchroniser';
        syncBtn.classList.remove('btn-danger');
        syncBtn.classList.add('btn-warning');
        syncBtn.disabled = false;
        checkPendingData(); // Revérifier après erreur
      }, 2000);

      showErrorMessage('Erreur lors de la synchronisation: ' + error.message);
    }
  }

  /**
   * Met à jour le filtre de projet avec la liste des projets disponibles
   */
  function updateProjectFilter(uniqueProjects) {
    const projectFilter = document.getElementById('activity-project-filter');
    if (!projectFilter) return;

    // Sauvegarder la valeur sélectionnée actuelle
    const currentValue = projectFilter.value;

    // Vider le select (garder seulement l'option "Tous les projets")
    projectFilter.innerHTML = '<option value="">Tous les projets</option>';

    // Ajouter tous les projets disponibles
    if (uniqueProjects && uniqueProjects.length > 0) {
      uniqueProjects.forEach(project => {
        if (project && project.trim()) {
          const option = document.createElement('option');
          option.value = project.trim();
          option.textContent = project.trim();
          projectFilter.appendChild(option);
        }
      });
    }

    // Restaurer la valeur sélectionnée si elle existe encore
    if (currentValue && Array.from(projectFilter.options).some(opt => opt.value === currentValue)) {
      projectFilter.value = currentValue;
    }
  }

  // Vérifier s'il y a des données en attente de synchronisation
  async function checkPendingData() {
    const syncBtn = document.getElementById('sync-offline-data');
    if (!syncBtn || !window.offlineManager) return;

    try {
      const unsyncedPresence = await window.offlineManager.getOfflineData('presence', { synced: false });
      const unsyncedMissions = await window.offlineManager.getOfflineData('missions', { synced: false });
      const unsyncedCheckins = await window.offlineManager.getOfflineData('checkins', { synced: false });
      const unsyncedActivities = await window.offlineManager.getOfflineData('activities', { synced: false });

      const totalUnsynced = unsyncedPresence.length + unsyncedMissions.length + unsyncedCheckins.length + unsyncedActivities.length;

      if (totalUnsynced > 0) {
        // Afficher le nombre d'éléments en attente
        syncBtn.innerHTML = `<i class="fas fa-exclamation-circle me-1"></i>${totalUnsynced} à sync`;
        syncBtn.classList.remove('btn-warning');
        syncBtn.classList.add('btn-danger');

        console.log(`📊 ${totalUnsynced} éléments en attente de synchronisation:`, {
          presence: unsyncedPresence.length,
          missions: unsyncedMissions.length,
          checkins: unsyncedCheckins.length,
          activities: unsyncedActivities.length
        });
      } else {
        // Bouton normal
        syncBtn.innerHTML = '<i class="fas fa-sync me-1"></i>Synchroniser';
        syncBtn.classList.remove('btn-danger', 'btn-info');
        syncBtn.classList.add('btn-warning');
      }
    } catch (error) {
      console.error('Erreur lors de la vérification des données en attente:', error);
    }
  }

})();
