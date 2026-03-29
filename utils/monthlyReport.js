const MONTHS_FR = [
  'janvier',
  'fevrier',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'aout',
  'septembre',
  'octobre',
  'novembre',
  'decembre'
];

const RESULT_LABELS = {
  realise: 'Réalisé',
  realisee: 'Réalisé',
  'realise partiellement': 'Partiellement réalisé',
  partiellement_realise: 'Partiellement réalisé',
  en_cours: 'En cours',
  non_realise: 'Non réalisé',
  planifie: 'Planifié',
  planned: 'Planifié'
};

const ACTIVITY_STATUS_GROUPS = {
  realized: new Set(['realise', 'realisee', 'completed', 'complete', 'terminee', 'termine', 'fait', 'done']),
  notRealized: new Set(['non_realise', 'non_realisee', 'annule', 'annulee', 'cancelled', 'pas_fait', 'nonrealise']),
  inProgress: new Set(['en_cours', 'encours', 'in_progress', 'pending']),
  partiallyRealized: new Set(['partiellement_realise', 'partiellement_realisee', 'partially_completed', 'partially']),
  planned: new Set(['planifie', 'planifiee', 'planified', 'planifiees', 'planifie_en_cours'])
};

const GEMINI_MODEL = (typeof process !== 'undefined' && process.env && process.env.GEMINI_MODEL)
  ? process.env.GEMINI_MODEL
  : 'gemini-1.5-flash';
const MAX_ACTIVITIES_PREVIEW = 200;
const MAX_LOCATIONS = 6;
const MAX_PHOTOS = 50;

function normalizeStatusValue(value) {
  if (!value) return '';
  return String(value)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_');
}

function detectActivityStatus(rawValue) {
  const normalized = normalizeStatusValue(rawValue);
  if (!normalized) return 'unknown';
  if (ACTIVITY_STATUS_GROUPS.realized.has(normalized)) return 'realized';
  if (ACTIVITY_STATUS_GROUPS.notRealized.has(normalized)) return 'notRealized';
  if (ACTIVITY_STATUS_GROUPS.inProgress.has(normalized)) return 'inProgress';
  if (ACTIVITY_STATUS_GROUPS.partiallyRealized.has(normalized)) return 'partiallyRealized';
  if (ACTIVITY_STATUS_GROUPS.planned.has(normalized)) return 'planned';
  return 'unknown';
}

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function toNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

/** Jours attendus / mois : colonne `users.expected_days_per_month` (inscription). Défaut 20 — pas les jours ouvrés du calendrier (~22). */
function resolveExpectedDaysPerMonth(raw) {
  const n = Number(raw);
  if (Number.isFinite(n) && n > 0) return Math.min(31, Math.round(n));
  return 20;
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function pickNumber(...values) {
  for (const value of values) {
    const num = Number(value);
    if (Number.isFinite(num)) {
      return num;
    }
  }
  return null;
}

function buildMonthContext(monthValue) {
  const now = new Date();
  let year = now.getUTCFullYear();
  let monthIndex = now.getUTCMonth();

  if (typeof monthValue === 'string' && /^\d{4}-\d{2}$/.test(monthValue)) {
    const [y, m] = monthValue.split('-').map(Number);
    if (y >= 2000 && m >= 1 && m <= 12) {
      year = y;
      monthIndex = m - 1;
    }
  }

  const start = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));

  return {
    value: `${year}-${pad2(monthIndex + 1)}`,
    label: `${MONTHS_FR[monthIndex] || 'Mois'} ${year}`,
    start,
    end,
    startIso: start.toISOString(),
    endIso: end.toISOString()
  };
}

function countWorkingDays(startDate, endDate) {
  const cursor = new Date(startDate);
  const end = new Date(endDate);
  let total = 0;

  while (cursor <= end) {
    const day = cursor.getUTCDay();
    if (day >= 1 && day <= 5) {
      total += 1;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return total;
}

function startOfWeek(date) {
  const d = new Date(date);
  const day = d.getUTCDay();
  const diff = (day === 0 ? -6 : 1) - day;
  d.setUTCDate(d.getUTCDate() + diff);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function summarizeWeeklyDistribution(checkins = []) {
  const map = new Map();
  checkins.forEach(checkin => {
    const rawDate = checkin?.created_at || checkin?.start_time;
    if (!rawDate) return;
    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) return;
    const weekStart = startOfWeek(date);
    const key = weekStart.toISOString().split('T')[0];
    const existing = map.get(key) || { startDate: key, endDate: key, checkins: 0 };
    existing.checkins += 1;
    existing.endDate = new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    map.set(key, existing);
  });

  return Array.from(map.values())
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map((week, index) => ({
      weekLabel: `Semaine ${index + 1}`,
      startDate: week.startDate,
      endDate: week.endDate,
      checkins: week.checkins
    }));
}

function sanitizeAgent(agent) {
  if (!agent) return null;
  const fallbackName = [agent.first_name, agent.last_name].filter(Boolean).join(' ').trim();
  return {
    id: agent.id,
    name: agent.name || fallbackName || agent.email || `Agent ${agent.id}`,
    email: agent.email || null,
    role: agent.role || 'agent',
    phone: agent.phone || agent.telephone || null,
    departement: agent.departement || null,
    commune: agent.commune || null,
    arrondissement: agent.arrondissement || null,
    village: agent.village || null,
    project_name: agent.project_name || null,
    expected_days_per_month: agent.expected_days_per_month != null
      ? resolveExpectedDaysPerMonth(agent.expected_days_per_month)
      : null
  };
}

function mapObjectives(goals = []) {
  return goals.map(goal => {
    const target = toNumber(goal.target_value ?? goal.target ?? goal.objective_target);
    const current = toNumber(goal.progress_value ?? goal.current_value ?? goal.current ?? goal.completed_value);
    let progressPercent = 0;
    if (target > 0) {
      progressPercent = Math.min(100, Math.round((current / target) * 100));
    } else if (String(goal.status || '').toLowerCase() === 'completed') {
      progressPercent = 100;
    }

    return {
      id: goal.id,
      title: goal.title || 'Objectif',
      description: goal.description || '',
      status: goal.status || 'active',
      category: goal.category || goal.type || 'general',
      targetValue: target,
      currentValue: current,
      progressPercent,
      deadline: goal.target_date || goal.deadline || null
    };
  });
}

function summarizePresence(checkins, monthContext, missions = [], options = {}) {
  const quiet = Boolean(options.quiet);
  const totalCheckins = checkins.length;
  const workedDaysSet = new Set();
  let earliest = null;
  let latest = null;

  // Analyser les checkins pour les jours de présence
  checkins.forEach(checkin => {
    const rawDate = checkin?.created_at || checkin?.start_time;
    if (!rawDate) return;
    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) return;
    const dayKey = date.toISOString().split('T')[0];
    workedDaysSet.add(dayKey);
    if (!earliest || date < earliest) earliest = date;
    if (!latest || date > latest) latest = date;
  });

  // Calculer le temps terrain à partir des CHECKINS (prioritaire : durée réellement passée sur le terrain)
  let totalFieldTimeMinutesFromCheckins = 0;
  const checkinsByDayForTime = new Map(); // Map<dayKey, number[]>
  (checkins || []).forEach(checkin => {
    const rawDate = checkin?.created_at || checkin?.start_time;
    if (!rawDate) return;
    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) return;
    const dayKey = date.toISOString().split('T')[0];
    if (!checkinsByDayForTime.has(dayKey)) checkinsByDayForTime.set(dayKey, []);
    checkinsByDayForTime.get(dayKey).push(date.getTime());
  });

  // Pour chaque jour, calculer le temps entre premier et dernier checkin
  checkinsByDayForTime.forEach((timestamps) => {
    if (!Array.isArray(timestamps) || timestamps.length < 2) return;
    const minTime = Math.min(...timestamps);
    const maxTime = Math.max(...timestamps);
    const diffMinutes = (maxTime - minTime) / (1000 * 60);
    // Limiter à 14h max par jour pour éviter les erreurs de données
    totalFieldTimeMinutesFromCheckins += Math.min(diffMinutes, 14 * 60);
  });

  // Calculer le temps terrain à partir des MISSIONS (utilise duree_mission pré-calculée)
  let totalFieldTimeMinutesFromMissions = 0;
  let missionsCount = 0;
  let completedMissionsCount = 0;
  const missionDaysSet = new Set();

  // Nouveau : Grouper les missions par jour pour le détail quotidien
  const missionsByDay = new Map();

  (missions || []).forEach((mission, index) => {
    if (!quiet) {
      console.log(`🔍 DEBUG Mission ${index + 1}:`, {
        id: mission.id,
        agent_id: mission.agent_id,
        date_start: mission.date_start,
        date_end: mission.date_end,
        start_time: mission.start_time,
        end_time: mission.end_time,
        duree_mission: mission.duree_mission,
        status: mission.status
      });
    }

    // Utiliser duree_mission si disponible, sinon calculer depuis les horaires
    let missionHours = 0;
    
    if (mission.duree_mission && Number.isFinite(Number(mission.duree_mission))) {
      // Utiliser la durée pré-calculée
      missionHours = Number(mission.duree_mission);
      totalFieldTimeMinutesFromMissions += missionHours * 60;
      
      if (!quiet) {
        console.log(`⏱️ Mission ${index + 1} - Durée pré-calculée:`, {
          duree_mission: mission.duree_mission,
          missionHours,
          totalFieldTimeMinutesFromMissions
        });
      }
    } else {
      // Fallback: calculer manuellement si duree_mission n'est pas disponible
      const startTime = mission.start_time ? new Date(mission.start_time) : (mission.date_start ? new Date(mission.date_start) : null);
      const endTime = mission.end_time ? new Date(mission.end_time) : (mission.date_end ? new Date(mission.date_end) : null);
      
      if (startTime && endTime && endTime > startTime) {
        const diffMinutes = (endTime - startTime) / (1000 * 60);
        const cappedMinutes = Math.min(diffMinutes, 14 * 60);
        totalFieldTimeMinutesFromMissions += cappedMinutes;
        missionHours = cappedMinutes / 60;
        
        if (!quiet) {
          console.log(`⏱️ Mission ${index + 1} - Calcul manuel:`, {
            startTime: startTime.toISOString(),
            endTime: endTime.toISOString(),
            diffMinutes,
            missionHours,
            totalFieldTimeMinutesFromMissions
          });
        }
      }
    }

    missionsCount++;
    if (mission.status === 'completed') {
      completedMissionsCount++;
    }

    // Ajouter la mission au jour correspondant
    const dayKey = mission.date_start ? mission.date_start.split('T')[0] : null;
    if (dayKey) {
      missionDaysSet.add(dayKey);
      workedDaysSet.add(dayKey);

      // Initialiser le jour dans le Map si nécessaire
      if (!missionsByDay.has(dayKey)) {
        missionsByDay.set(dayKey, {
          date: dayKey,
          missions: [],
          totalHours: 0
        });
      }

      const dayData = missionsByDay.get(dayKey);
      if (dayData) {
        dayData.missions.push({
          id: mission.id,
          startTime: mission.start_time || mission.date_start,
          endTime: mission.end_time || mission.date_end,
          hours: missionHours,
          status: mission.status || 'active',
          commune: mission.commune || null,
          village: mission.village || null,
          arrondissement: mission.arrondissement || null,
          departement: mission.departement || null,
          note: mission.note || null
        });
        dayData.totalHours += missionHours;
      }
    }
  });

  // Choisir la source : PRIORITÉ AUX CHECKINS (qui existent vraiment)
  const totalFieldTimeMinutes = totalFieldTimeMinutesFromCheckins > 0
    ? totalFieldTimeMinutesFromCheckins
    : totalFieldTimeMinutesFromMissions;

  const fieldTimeHours = Math.round((totalFieldTimeMinutes / 60) * 10) / 10;

  if (!quiet) {
    console.log('🕐 DEBUG Temps terrain calculé:', {
      totalFieldTimeMinutesFromCheckins,
      totalFieldTimeMinutesFromMissions,
      totalFieldTimeMinutes,
      fieldTimeHours,
      missionsCount,
      checkinsCount: checkins.length,
      source: totalFieldTimeMinutesFromCheckins > 0 ? 'checkins' : 'missions',
      message: totalFieldTimeMinutesFromCheckins > 0 
        ? '✅ Temps calculé depuis les checkins' 
        : '⚠️ Pas de temps calculable (checkins ou missions vides)'
    });
  }

  // Jours distincts avec check-in ou mission (pas de || 1 : sinon 0 jour réel devenait 1 en synthèse)
  const daysWithPresence = workedDaysSet.size;
  const avgFieldTimePerDay =
    daysWithPresence > 0
      ? Math.round((fieldTimeHours / daysWithPresence) * 10) / 10
      : 0;

  const expectedDaysDenom = resolveExpectedDaysPerMonth(options.expectedDaysPerMonth);
  const workedDays = workedDaysSet.size;
  const presenceRate = expectedDaysDenom > 0
    ? Math.round((workedDays / expectedDaysDenom) * 1000) / 10
    : 0;
  const avgCheckinsPerDay = workedDays > 0
    ? Math.round((totalCheckins / workedDays) * 10) / 10
    : totalCheckins;

  // Convertir missionsByDay en tableau trié par date avec noms de jour en français
  const DAYS_FR = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const dailyMissions = Array.from(missionsByDay.values())
    .map(day => {
      const date = new Date(day.date + 'T00:00:00Z');
      const dayOfWeek = DAYS_FR[date.getUTCDay()];
      return {
        ...day,
        dayOfWeek
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    totalCheckins,
    workedDays,
    workingDays: expectedDaysDenom,
    presenceRate,
    averageCheckinsPerDay: avgCheckinsPerDay,
    fieldTimeHours,
    avgFieldTimePerDay,
    missionsCount,
    completedMissionsCount,
    daysWithMissions: missionDaysSet.size,
    daysWithPresence,
    firstEntry: earliest ? earliest.toISOString() : null,
    lastEntry: latest ? latest.toISOString() : null,
    weeklyDistribution: summarizeWeeklyDistribution(checkins),
    zones: summarizeZones(missions, checkins),
    dailyMissions  // Ajouter le détail quotidien des missions
  };
}

function summarizeZones(missions = [], checkins = []) {
  const communes = new Map();
  const villages = new Map();
  const locations = new Set();

  // Analyser les missions
  missions.forEach(mission => {
    if (mission.commune) {
      const name = String(mission.commune).trim();
      communes.set(name, (communes.get(name) || 0) + 1);
    }
    if (mission.village) {
      const name = String(mission.village).trim();
      villages.set(name, (villages.get(name) || 0) + 1);
    }
  });

  // Analyser les checkins pour les localisations
  checkins.forEach(checkin => {
    const locName = checkin.location_name || checkin.checkin_location_name || checkin.location;
    if (locName) {
      locations.add(String(locName).trim());
    }
    if (checkin.commune) {
      const name = String(checkin.commune).trim();
      communes.set(name, (communes.get(name) || 0) + 1);
    }
  });

  // Trier par fréquence
  const topCommunes = Array.from(communes.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  const topVillages = Array.from(villages.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, count]) => ({ name, count }));

  return {
    communesCount: communes.size,
    villagesCount: villages.size,
    locationsCount: locations.size,
    topCommunes,
    topVillages,
    locationsList: Array.from(locations).slice(0, 15)
  };
}

function summarizeActivities(planifications = [], checkins = []) {
  const list = (planifications || []).map(plan => ({
    id: plan.id,
    date: plan.date,
    description: plan.description_activite || plan.activity_name || plan.description || 'Activité non spécifiée',
    result: plan.resultat_journee || plan.status || 'planifie',
    observations: plan.observations || plan.result_details || '',
    project: plan.project_name || plan.project || null,
    planned_hours: plan.planned_hours || plan.estimated_hours || null,
    planned_start_time: plan.planned_start_time || null,
    planned_end_time: plan.planned_end_time || null
  }));

  // Calculer les jours planifiés (jours distincts avec des planifications)
  const plannedDaysSet = new Set();
  list.forEach(item => {
    if (item.date) {
      const dateStr = String(item.date).split('T')[0];
      if (dateStr) plannedDaysSet.add(dateStr);
    }
  });
  const plannedDays = plannedDaysSet.size;

  // Calculer les jours planifiés où l'agent était présent (basé sur les checkins)
  const presentDaysSet = new Set();
  (checkins || []).forEach(checkin => {
    const rawDate = checkin?.created_at || checkin?.start_time;
    if (!rawDate) return;
    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) return;
    presentDaysSet.add(date.toISOString().split('T')[0]);
  });

  // Calculer les heures planifiées totales et validées (seulement pour les jours présents)
  let totalPlannedHours = 0;
  let validatedPlannedHours = 0;

  list.forEach(item => {
    let hours = 0;
    if (item.planned_hours && Number.isFinite(Number(item.planned_hours))) {
      hours = Number(item.planned_hours);
    } else if (item.planned_start_time && item.planned_end_time && item.date) {
      try {
        const dateStr = String(item.date).split('T')[0];
        const start = new Date(`${dateStr}T${item.planned_start_time}`);
        const end = new Date(`${dateStr}T${item.planned_end_time}`);
        if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
          hours = Math.max(0, (end - start) / (1000 * 60 * 60));
        }
      } catch (e) {
        // Ignorer les erreurs de parsing
      }
    }

    if (hours > 0) {
      totalPlannedHours += hours;

      // Valider seulement si l'agent était présent ce jour-là
      const dateStr = String(item.date).split('T')[0];
      if (dateStr && presentDaysSet.has(dateStr)) {
        validatedPlannedHours += hours;
      }
    }
  });

  const statusCounters = {
    total: list.length,
    realized: 0,
    notRealized: 0,
    inProgress: 0,
    partiallyRealized: 0,
    planned: 0,
    unknown: 0
  };

  list.forEach(item => {
    const detected = detectActivityStatus(item.result);
    if (statusCounters[detected] !== undefined) {
      statusCounters[detected] += 1;
    } else {
      statusCounters.unknown += 1;
    }
  });

  const autoRemaining = Math.max(statusCounters.total - (
    statusCounters.realized +
    statusCounters.partiallyRealized +
    statusCounters.inProgress +
    statusCounters.notRealized +
    statusCounters.planned +
    statusCounters.unknown
  ), 0);

  if (statusCounters.notRealized === 0 && autoRemaining > 0) {
    statusCounters.notRealized = autoRemaining;
  }

  const breakdownMap = new Map();
  list.forEach(item => {
    const key = String(item.result || 'planifie').toLowerCase();
    breakdownMap.set(key, (breakdownMap.get(key) || 0) + 1);
  });

  const breakdown = Array.from(breakdownMap.entries())
    .map(([key, count]) => ({
      key,
      label: RESULT_LABELS[key] || key.replace(/_/g, ' '),
      count,
      percentage: list.length ? Math.round((count / list.length) * 1000) / 10 : 0
    }))
    .sort((a, b) => b.count - a.count);

  const executionRate = statusCounters.total > 0
    ? Math.round((statusCounters.realized / statusCounters.total) * 1000) / 10
    : 0;

  return {
    total: list.length,
    breakdown,
    list: list.slice(0, MAX_ACTIVITIES_PREVIEW),
    hasMore: list.length > MAX_ACTIVITIES_PREVIEW,
    plannedDays,
    totalPlannedHours: Math.round(totalPlannedHours * 10) / 10,
    validatedPlannedHours: Math.round(validatedPlannedHours * 10) / 10,
    performance: {
      executionRate,
      totalPlanned: statusCounters.total,
      realized: statusCounters.realized,
      notRealized: statusCounters.notRealized,
      inProgress: statusCounters.inProgress,
      partiallyRealized: statusCounters.partiallyRealized,
      plannedOnly: statusCounters.planned,
      withoutStatus: statusCounters.unknown
    }
  };
}

function getLocationDescriptor(checkin) {
  if (!checkin) return null;

  // Extraire les coordonnées depuis différentes sources
  const lat = pickNumber(
    checkin.lat,
    checkin.latitude,
    checkin.location_lat,
    checkin.checkin_lat
  );
  const lon = pickNumber(
    checkin.lon,
    checkin.longitude,
    checkin.location_lng,
    checkin.checkin_lng
  );

  // Extraire le nom de la localisation depuis différentes sources
  const label = (
    checkin.location_name ||
    checkin.checkin_location_name ||
    checkin.address ||
    checkin.commune ||
    checkin.village ||
    checkin.note ||
    ''
  ).trim();

  if (label) {
    return {
      id: label.toLowerCase(),
      label,
      lat,
      lon,
      commune: checkin.commune || null,
      village: checkin.village || null,
      address: checkin.address || null
    };
  }

  if (lat !== null && lon !== null) {
    const roundedLat = lat.toFixed(3);
    const roundedLon = lon.toFixed(3);
    return {
      id: `${roundedLat}_${roundedLon}`,
      label: `Coordonnées ${roundedLat}, ${roundedLon}`,
      lat,
      lon,
      commune: checkin.commune || null,
      village: checkin.village || null,
      address: null
    };
  }

  return null;
}

function summarizeLocations(checkins = []) {
  const map = new Map();
  let locationsFound = 0;
  let locationsSkipped = 0;

  checkins.forEach(checkin => {
    const descriptor = getLocationDescriptor(checkin);
    if (!descriptor) {
      locationsSkipped++;
      return;
    }

    if (!map.has(descriptor.id)) {
      map.set(descriptor.id, {
        ...descriptor,
        visits: 0,
        name: descriptor.label
      });
    }
    map.get(descriptor.id).visits += 1;
    locationsFound++;
  });

  console.log(`📍 Localisations résumées: ${map.size} uniques trouvées, ${locationsSkipped} ignorées (${checkins.length} check-ins analysés)`);

  const sortedLocations = Array.from(map.values())
    .sort((a, b) => b.visits - a.visits)
    .slice(0, MAX_LOCATIONS);

  console.log(`📍 Localisations retournées: ${sortedLocations.length} (limite: ${MAX_LOCATIONS})`);

  return sortedLocations;
}

function summarizePhotos(checkins = []) {
  // Filtrer et dédupliquer les photos depuis checkins et presence_validations
  const uniquePhotos = new Map();
  let photosFound = 0;
  let photosSkipped = 0;

  console.log(`📸 Analyse de ${checkins.length} check-ins pour trouver des photos...`);

  checkins.forEach(checkin => {
    if (!checkin) {
      photosSkipped++;
      return;
    }

    // Essayer différents champs pour l'URL de la photo
    const rawPhotoUrl = checkin.photo_url ||
      checkin.photo_path ||
      checkin.photoUrl ||
      checkin.file_url ||
      checkin.imageUrl ||
      checkin.checkin_photo_url ||
      checkin.validation_photo_url;

    const photoUrl = normalizePhotoUrl(rawPhotoUrl);

    if (!photoUrl || photoUrl === 'null' || photoUrl === 'undefined') {
      photosSkipped++;
      return;
    }

    if (uniquePhotos.has(photoUrl)) {
      photosSkipped++;
      return;
    }

    // Extraire la date depuis différentes sources
    const rawDate = checkin.created_at ||
      checkin.start_time ||
      checkin.checkin_timestamp ||  // Ajout pour presence_validations
      checkin.taken_at ||
      checkin.validation_timestamp ||
      null;
    const parsedDate = rawDate ? new Date(rawDate) : null;

    // Extraire la localisation depuis différentes sources
    const locationLabel =
      checkin.location_name ||
      checkin.checkin_location_name ||
      checkin.validation_location_name ||
      checkin.address ||
      [checkin.commune, checkin.village].filter(Boolean).join(', ') ||
      'Localisation inconnue';

    // Extraire les coordonnées GPS
    const lat = pickNumber(
      checkin.lat,
      checkin.latitude,
      checkin.location_lat,
      checkin.checkin_lat,
      checkin.validation_lat
    );
    const lon = pickNumber(
      checkin.lon,
      checkin.longitude,
      checkin.location_lng,
      checkin.checkin_lng,
      checkin.validation_lng
    );

    uniquePhotos.set(photoUrl, {
      url: photoUrl,
      path: photoUrl,
      photoUrl: photoUrl,
      date: parsedDate && Number.isFinite(parsedDate.getTime()) ? parsedDate.toISOString() : rawDate,
      taken_at: parsedDate && Number.isFinite(parsedDate.getTime()) ? parsedDate.toISOString() : rawDate,
      note: checkin.note || checkin.notes || checkin.description || checkin.validation_note || checkin.validation_notes || 'Photo de terrain',
      caption: checkin.note || checkin.notes || checkin.description || checkin.validation_note || checkin.validation_notes || 'Photo de terrain',
      location: locationLabel,
      address: checkin.address || null,
      commune: checkin.commune || null,
      village: checkin.village || null,
      lat,
      lon,
      missionId: checkin.mission_id || checkin.missionId || null,
      checkinId: checkin.id || checkin.checkin_id || null
    });
    photosFound++;
  });

  console.log(`📸 Photos résumées: ${photosFound} trouvées, ${photosSkipped} ignorées (${checkins.length} check-ins analysés)`);

  // Convertir en tableau et trier par date (plus récent d'abord)
  const sortedPhotos = Array.from(uniquePhotos.values())
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, MAX_PHOTOS);

  console.log(`📸 Photos retournées: ${sortedPhotos.length} (limite: ${MAX_PHOTOS})`);

  // Si aucune photo trouvée, essayer de chercher dans d'autres sources
  if (sortedPhotos.length === 0) {
    console.log('⚠️ Aucune photo trouvée dans les check-ins, tentative de recherche étendue...');
  }

  return sortedPhotos;
}

function normalizePhotoUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // URL déjà complète
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  // URL storage absolue sans host
  if (trimmed.startsWith('/storage/v1/object/public/')) {
    const base = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
    return base ? `${base}${trimmed}` : trimmed;
  }

  // Chemin relatif vers bucket photos (cas fréquent: checkins/..../image.jpg)
  const base = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  if (base) {
    const cleanPath = trimmed.replace(/^\/+/, '');
    return `${base}/storage/v1/object/public/photos/${cleanPath}`;
  }

  return trimmed;
}

function isDateInMonthRange(dateValue, monthContext) {
  if (!dateValue || !monthContext?.startIso || !monthContext?.endIso) return false;
  const dateTs = new Date(dateValue).getTime();
  const startTs = new Date(monthContext.startIso).getTime();
  const endTs = new Date(monthContext.endIso).getTime();
  if (!Number.isFinite(dateTs) || !Number.isFinite(startTs) || !Number.isFinite(endTs)) return false;
  return dateTs >= startTs && dateTs <= endTs;
}

function selectMonthlyPhotos(photos = [], monthContext, maxPhotos = 2) {
  const safePhotos = Array.isArray(photos) ? photos : [];
  const monthlyPhotos = safePhotos.filter((photo) => {
    const photoDate = photo?.date || photo?.created_at || photo?.taken_at || photo?.timestamp;
    return isDateInMonthRange(photoDate, monthContext);
  });

  // Prioriser les photos du mois demandé; fallback sinon sur les plus récentes.
  const source = monthlyPhotos.length > 0 ? monthlyPhotos : safePhotos;
  return source.slice(0, maxPhotos);
}

async function buildProjectRanking(supabaseClient, targetAgentId, monthContext) {
  try {
    // Récupérer le projet de l'agent cible
    const { data: agentData } = await supabaseClient
      .from('users')
      .select('project_name')
      .eq('id', targetAgentId)
      .single();

    const agentProject = agentData?.project_name;
    if (!agentProject) {
      return [];
    }

    // Normaliseur de nom de projet (similaire au frontend)
    const normalizeProjectName = (value) => {
      if (!value) return '';
      return String(value)
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
    };
    const targetProjectKey = normalizeProjectName(agentProject);

    // Récupérer les utilisateurs avec un project_name non nul puis filtrer côté JS
    // pour supporter les variantes (espaces, majuscules, accents)
    const { data: projectAgents, error: projectAgentsError } = await supabaseClient
      .from('users')
      .select('id, name, first_name, last_name, project_name, role, expected_days_per_month')
      .not('project_name', 'is', null)
      .limit(1000);

    if (projectAgentsError) {
      console.error('Erreur récupération agents du projet:', projectAgentsError.message);
    }

    let rawProjectAgents = Array.isArray(projectAgents) ? projectAgents : [];

    // Filtrer en utilisant le project_name normalisé
    rawProjectAgents = rawProjectAgents.filter(user => {
      const key = normalizeProjectName(user.project_name);
      return key === targetProjectKey;
    });

    // 🔁 Étendre la liste avec les agents qui ont des planifications dans ce projet
    // même si leur champ users.project_name n'est pas correctement renseigné.
    try {
      const startDateOnly = monthContext.startIso.split('T')[0];
      const endDateOnly = monthContext.endIso.split('T')[0];

      const { data: planningAgents, error: planningError } = await supabaseClient
        .from('planifications')
        .select('agent_id, user_id, project_name')
        .not('project_name', 'is', null)
        .gte('date', startDateOnly)
        .lte('date', endDateOnly);

      if (planningError) {
        console.warn('Erreur récupération agents via planifications:', planningError.message);
      } else if (planningAgents && planningAgents.length > 0) {
        const existingIds = new Set(rawProjectAgents.map(a => a.id));
        const extraIds = new Set();

        planningAgents.forEach(row => {
          if (!row) return;
          // Vérifier aussi que le projet de la planification correspond (normalisé)
          const planProjectKey = normalizeProjectName(row.project_name);
          if (planProjectKey !== targetProjectKey) return;

          const candidateId = row.agent_id || row.user_id;
          if (candidateId && !existingIds.has(candidateId)) {
            extraIds.add(candidateId);
          }
        });

        if (extraIds.size > 0) {
          const extraIdList = Array.from(extraIds);
          const { data: extraUsers, error: extraUsersError } = await supabaseClient
            .from('users')
            .select('id, name, first_name, last_name, project_name, role, expected_days_per_month')
            .in('id', extraIdList);

          if (extraUsersError) {
            console.warn('Erreur récupération utilisateurs supplémentaires pour le projet:', extraUsersError.message);
          } else if (extraUsers && extraUsers.length > 0) {
            // Forcer project_name sur le projet de référence si manquant
            extraUsers.forEach(user => {
              if (!user.project_name) {
                user.project_name = agentProject;
              }
            });
            rawProjectAgents = rawProjectAgents.concat(extraUsers);
          }
        }
      }
    } catch (extendError) {
      console.warn('Erreur lors de l\'extension de la liste des agents du projet:', extendError.message || extendError);
    }

    // NE PAS FILTRER par rôle - inclure TOUS les utilisateurs du projet
    // Cela permet d'afficher tous les 24 agents de PARSAD
    const agentsToProcess = rawProjectAgents;

    console.log(`📊 Agents trouvés pour le projet "${agentProject}": ${rawProjectAgents.length} total (tous inclus dans le classement)`);

    if (!agentsToProcess || agentsToProcess.length === 0) {
      console.warn(`⚠️ Aucun agent trouvé pour le projet "${agentProject}"`);
      return [];
    }

    // Récupérer les statistiques de présence pour tous les agents du projet
    const agentStats = [];
    const startDateOnly = monthContext.startIso.split('T')[0];
    const endDateOnly = monthContext.endIso.split('T')[0];

    for (const agent of agentsToProcess) {
      try {
        // Récupérer les CHECKINS de l'agent pour calculer la présence
        // Utiliser start_time (date réelle de présence) pour les filtres de date
        const { data: checkins, error: checkinsError } = await supabaseClient
          .from('checkins')
          .select('id, user_id, start_time, end_time, created_at')
          .eq('user_id', agent.id)
          .gte('created_at', monthContext.startIso)
          .lte('created_at', monthContext.endIso)
          .limit(500);

        if (checkinsError) {
          console.warn(`Erreur récupération checkins pour agent ${agent.id}:`, checkinsError.message);
        }

        // Récupérer les MISSIONS de l'agent avec start_time et end_time pour calculer le temps terrain
        const { data: missions } = await supabaseClient
          .from('missions')
          .select('id, date_start, date_end, start_time, end_time, status, duration_minutes')
          .eq('agent_id', agent.id)
          .gte('date_start', startDateOnly)
          .lte('date_start', endDateOnly)
          .order('date_start', { ascending: true })
          .limit(500);

        // Récupérer les planifications
        const { data: planifications } = await supabaseClient
          .from('planifications')
          .select('date, description_activite, resultat_journee')
          .eq('user_id', agent.id)
          .gte('date', startDateOnly)
          .lte('date', endDateOnly)
          .limit(500);

        // Calculer les jours de présence à partir des CHECKINS
        const workedDaysSet = new Set();

        // Ajouter les jours de checkins (priorité: start_time > created_at)
        (checkins || []).forEach(checkin => {
          const rawDate = checkin.start_time || checkin.created_at;
          if (rawDate) {
            const date = new Date(rawDate);
            if (!Number.isNaN(date.getTime())) {
              const dayKey = date.toISOString().split('T')[0];
              workedDaysSet.add(dayKey);
            }
          }
        });

        // Calculer le temps terrain à partir des CHECKINS (prioritaire : durée réellement passée)
        let totalFieldTimeMinutesFromCheckins = 0;
        const checkinsByDayForTime = new Map(); // Map<dayKey, number[]>
        (checkins || []).forEach(checkin => {
          const rawDate = checkin.start_time || checkin.created_at;
          if (!rawDate) return;
          const date = new Date(rawDate);
          if (Number.isNaN(date.getTime())) return;
          const dayKey = date.toISOString().split('T')[0];
          if (!checkinsByDayForTime.has(dayKey)) checkinsByDayForTime.set(dayKey, []);
          checkinsByDayForTime.get(dayKey).push(date.getTime());
        });

        checkinsByDayForTime.forEach((timestamps) => {
          if (!Array.isArray(timestamps) || timestamps.length < 2) return;
          const minTime = Math.min(...timestamps);
          const maxTime = Math.max(...timestamps);
          const diffMinutes = (maxTime - minTime) / (1000 * 60);
          // Limiter à 14h max par jour
          totalFieldTimeMinutesFromCheckins += Math.min(diffMinutes, 14 * 60);
        });

        // Calculer le temps terrain à partir des MISSIONS (fallback)
        let totalFieldTimeMinutesFromMissions = 0;
        let missionsCount = 0;
        let completedMissionsCount = 0;

        (missions || []).forEach(mission => {
          // Utiliser date_start et date_end pour le temps terrain (les champs start_time/end_time sont souvent null)
          const startTime = mission.date_start ? new Date(mission.date_start) : null;
          const endTime = mission.date_end ? new Date(mission.date_end) : null;

          // Ajouter aussi les jours de missions aux jours travaillés
          if (startTime && !Number.isNaN(startTime.getTime())) {
            const dayKey = startTime.toISOString().split('T')[0];
            workedDaysSet.add(dayKey);
          }

          missionsCount++;
          if (mission.status === 'completed') {
            completedMissionsCount++;
          }

          // Calculer le temps terrain pour cette mission (date_start -> date_end)
          if (startTime && endTime && endTime > startTime) {
            const diffMinutes = (endTime - startTime) / (1000 * 60);
            // Limiter à 14h max par mission (pour éviter les erreurs de données)
            totalFieldTimeMinutesFromMissions += Math.min(diffMinutes, 14 * 60);
          } else if (mission.duration_minutes && Number.isFinite(Number(mission.duration_minutes))) {
            // Utiliser duration_minutes si disponible
            totalFieldTimeMinutesFromMissions += Math.min(Number(mission.duration_minutes), 14 * 60);
          }
        });
        const totalFieldTimeMinutes = totalFieldTimeMinutesFromCheckins > 0
          ? totalFieldTimeMinutesFromCheckins
          : totalFieldTimeMinutesFromMissions;

        const fieldTimeHours = Math.round((totalFieldTimeMinutes / 60) * 10) / 10;

        const daysWithPresence = workedDaysSet.size;
        const avgFieldTimePerDay =
          daysWithPresence > 0
            ? Math.round((fieldTimeHours / daysWithPresence) * 10) / 10
            : 0;

        const totalActivities = (planifications || []).length;
        const realizedActivities = (planifications || []).filter(p => {
          const result = String(p.resultat_journee || '').toLowerCase();
          return result.includes('réalis') || result.includes('realise') || result.includes('fait');
        }).length;

        const partiallyRealized = (planifications || []).filter(p => {
          const result = String(p.resultat_journee || '').toLowerCase();
          return result.includes('partiel');
        }).length;

        const inProgressActivities = (planifications || []).filter(p => {
          const result = String(p.resultat_journee || '').toLowerCase();
          return result.includes('cours');
        }).length;

        const withoutStatusActivities = (planifications || []).filter(p => {
          const result = String(p.resultat_journee || '').trim().toLowerCase();
          return !result || result === 'planifie' || result === 'planifié';
        }).length;

        const notRealized = Math.max(totalActivities - realizedActivities - partiallyRealized - inProgressActivities - withoutStatusActivities, 0);

        const agentName = agent.name || `${agent.first_name || ''} ${agent.last_name || ''}`.trim() || `Agent ${agent.id}`;

        // Dénominateur = jours attendus profil (inscription), pas les jours ouvrés du calendrier
        const workingDays = resolveExpectedDaysPerMonth(agent.expected_days_per_month);
        const presenceRate = workingDays > 0 ? (workedDaysSet.size / workingDays) * 100 : 0;

        // Calculer le taux d'exécution (TEP) (activités réalisées / activités planifiées)
        const executionRate = totalActivities > 0 ? (realizedActivities / totalActivities) * 100 : 0;

        console.log(`📊 Agent ${agent.id} (${agentName})`, {
          checkins: (checkins || []).length,
          workedDays: workedDaysSet.size,
          planifications: (planifications || []).length,
          totalActivities,
          realizedActivities,
          presenceRate: Math.round(presenceRate * 10) / 10,
          tep: Math.round(executionRate * 10) / 10,
          fieldTimeHours: Math.round(fieldTimeHours * 10) / 10,
          missions: (missions || []).length
        });

        // Normaliser le temps terrain (max 8h par jour considéré comme 100%)
        const maxFieldTimePerDay = 8;
        const maxFieldTime = maxFieldTimePerDay * workingDays;
        const fieldTimeRate = maxFieldTime > 0 ? Math.min((fieldTimeHours / maxFieldTime) * 100, 100) : 0;

        // Score composite: 70% présence + 15% exécution + 15% temps terrain
        const compositeScore = (presenceRate * 0.70) + (executionRate * 0.15) + (fieldTimeRate * 0.15);

        agentStats.push({
          agentId: agent.id,
          agentName,
          firstName: agent.first_name || '',
          lastName: agent.last_name || '',
          projectName: agent.project_name,
          workedDays: workedDaysSet.size,
          workingDays,
          presenceRate: Math.round(presenceRate * 10) / 10,
          totalActivities,
          total: totalActivities,
          realizedActivities,
          realized: realizedActivities,
          partially: partiallyRealized,
          notRealized: notRealized,
          tep: Math.round(executionRate * 10) / 10,
          executionRate: Math.round(executionRate * 10) / 10,
          fieldTimeHours,
          avgFieldTimePerDay,
          fieldTimeRate: Math.round(fieldTimeRate * 10) / 10,
          missionsCount,
          completedMissionsCount,
          compositeScore: Math.round(compositeScore * 10) / 10
        });
      } catch (error) {
        console.warn(`Erreur lors de la récupération des stats pour l'agent ${agent.id}:`, error.message);

        // IMPORTANT: Ajouter quand même l'agent avec des valeurs à 0
        // Cela garantit que TOUS les agents du projet apparaissent dans le classement
        const agentName = agent.name || `${agent.first_name || ''} ${agent.last_name || ''}`.trim() || `Agent ${agent.id}`;
        const workingDays = resolveExpectedDaysPerMonth(agent.expected_days_per_month);

        agentStats.push({
          agentId: agent.id,
          agentName,
          firstName: agent.first_name || '',
          lastName: agent.last_name || '',
          projectName: agent.project_name,
          workedDays: 0,
          workingDays,
          presenceRate: 0,
          totalActivities: 0,
          total: 0,
          realizedActivities: 0,
          realized: 0,
          partially: 0,
          notRealized: 0,
          tep: 0,
          executionRate: 0,
          fieldTimeHours: 0,
          avgFieldTimePerDay: 0,
          fieldTimeRate: 0,
          missionsCount: 0,
          completedMissionsCount: 0,
          compositeScore: 0
        });
      }
    }

    // Trier par score composite décroissant
    agentStats.sort((a, b) => {
      if (b.compositeScore !== a.compositeScore) {
        return b.compositeScore - a.compositeScore;
      }
      // En cas d'égalité, trier par taux de présence
      return b.presenceRate - a.presenceRate;
    });

    // Ajouter le rang
    agentStats.forEach((stat, index) => {
      stat.rank = index + 1;
    });

    // Log détaillé pour le débogage
    const agentsWithPresence = agentStats.filter(a => a.presenceRate > 0).length;
    const agentsWithFieldTime = agentStats.filter(a => a.fieldTimeHours > 0).length;
    console.log(`✅ Classement calculé pour ${agentStats.length} agents du projet "${agentProject}"`);
    console.log(`   - ${agentsWithPresence} agents avec présence > 0%`);
    console.log(`   - ${agentsWithFieldTime} agents avec temps terrain > 0h`);

    return agentStats;
  } catch (error) {
    console.warn('Erreur lors de la génération du classement:', error.message);
    return [];
  }
}

async function fetchMonthlyPermissions(supabaseClient, agentId, monthContext, options = {}) {
  const compact = options.compact === true;
  if (!supabaseClient || !Number.isFinite(agentId) || !monthContext) {
    if (!compact) console.warn('⚠️ fetchMonthlyPermissions - Paramètres invalides:', { agentId, monthContext });
    return { days: 0, details: [] };
  }

  try {
    const { start, end } = monthContext;
    const startIso = start.toISOString().split('T')[0];
    const endIso = end.toISOString().split('T')[0];

    if (!compact) {
      console.log('🔍 Recherche permissions pour:', {
        agentId,
        agentIdType: typeof agentId,
        agentIdNumber: Number(agentId),
        month: monthContext.value,
        startDate: startIso,
        endDate: endIso,
        start: start.toISOString(),
        end: end.toISOString()
      });
    }

    // Récupérer les permissions approuvées qui chevauchent le mois
    // Une permission chevauche le mois si: start_date <= mois_fin ET end_date >= mois_début
    // Utiliser agent_id (pas user_id) car la table permissions utilise agent_id
    // Le statut dans la table est 'approved' (pas 'approuvé')
    let data = [];
    let error = null;
    /** Rempli seulement si nécessaire pour les fallbacks (évite une requête « toutes les permissions » à chaque agent). */
    let allAgentPermsResult = null;

    if (!compact) {
      console.log('🔍 Recherche permissions avec critères:', {
        agentId: Number(agentId),
        status: 'approved',
        startDate: startIso,
        endDate: endIso,
        condition: `start_date <= ${endIso} AND end_date >= ${startIso}`
      });
    }

    // Essayer d'abord avec 'approved' (statut exact dans la table)
    let result = await supabaseClient
      .from('permissions')
      .select('id, start_date, end_date, status, agent_id, reason')
      .eq('agent_id', Number(agentId))
      .eq('status', 'approved')
      .lte('start_date', endIso)
      .gte('end_date', startIso);

    console.log('📋 Résultat requête permissions:', {
      error: result.error,
      count: result.data?.length || 0,
      data: result.data
    });

    if (result.error) {
      console.error('❌ Erreur avec statut "approved":', result.error);
      error = result.error;
    } else {
      data = result.data || [];
      console.log(`✅ ${data.length} permissions trouvées avec statut "approved"`);
    }

    // Si aucune permission trouvée, essayer sans filtre de statut pour voir toutes les permissions
    if (data.length === 0) {
      console.log('🔍 Aucune permission avec statut "approved", recherche de toutes les permissions...');

      result = await supabaseClient
        .from('permissions')
        .select('id, start_date, end_date, status, agent_id, reason')
        .eq('agent_id', Number(agentId))
        .lte('start_date', endIso)
        .gte('end_date', startIso);

      if (!result.error && result.data) {
        console.log(`📋 ${result.data.length} permissions trouvées (tous statuts):`, result.data.map(p => ({
          id: p.id,
          start: p.start_date,
          end: p.end_date,
          status: p.status
        })));

        // Filtrer manuellement pour les permissions approuvées
        data = result.data.filter(p => p.status === 'approved');
        console.log(`✅ ${data.length} permissions approuvées après filtrage`);
      }
    }

    // Si toujours rien, récupérer TOUTES les permissions de l'agent (sans filtre de date) pour debug
    if (data.length === 0) {
      if (!compact) {
        console.log('🔍 Aucune permission approuvée trouvée, récupération de TOUTES les permissions de l\'agent pour debug...');
      }

      allAgentPermsResult = await supabaseClient
        .from('permissions')
        .select('id, start_date, end_date, status, agent_id, reason')
        .eq('agent_id', Number(agentId));

      if (!compact) {
        console.log('📋 TOUTES les permissions de l\'agent (sans filtre de date):', {
          agentId: Number(agentId),
          count: allAgentPermsResult.data?.length || 0,
          error: allAgentPermsResult.error?.message || null,
          permissions: allAgentPermsResult.data?.map(p => ({
            id: p.id,
            agent_id: p.agent_id,
            start: p.start_date,
            end: p.end_date,
            status: p.status,
            reason: p.reason
          })) || []
        });
      }

      // Ensuite, vérifier celles qui chevauchent le mois
      if (!allAgentPermsResult.error && allAgentPermsResult.data) {
        const overlappingPerms = allAgentPermsResult.data.filter(p => {
          const pStart = new Date(p.start_date);
          const pEnd = new Date(p.end_date);
          return pStart <= end && pEnd >= start;
        });

        console.log('📋 Permissions qui chevauchent le mois:', {
          count: overlappingPerms.length,
          permissions: overlappingPerms.map(p => ({
            id: p.id,
            agent_id: p.agent_id,
            start: p.start_date,
            end: p.end_date,
            status: p.status,
            monthStart: startIso,
            monthEnd: endIso
          }))
        });

        // Si on trouve des permissions qui chevauchent mais qui n'ont pas été trouvées par la requête
        if (overlappingPerms.length > 0 && data.length === 0) {
          console.warn('⚠️ PROBLÈME: Des permissions chevauchent le mois mais n\'ont pas été trouvées par la requête Supabase!');
          console.warn('⚠️ Utilisation des permissions trouvées manuellement comme fallback');
          // Utiliser ces permissions comme fallback
          data = overlappingPerms;
        }
      }
    }

    // Si toujours rien trouvé, utiliser toutes les permissions de l'agent (requête large déjà faite au besoin)
    if (data.length === 0 && allAgentPermsResult?.data?.length > 0) {
      console.warn('⚠️ Aucune permission trouvée avec les filtres Supabase, vérification manuelle des chevauchements...');
      const manualOverlap = allAgentPermsResult.data.filter(p => {
        // Vérifier le statut
        const status = String(p.status || '').toLowerCase().trim();
        const isApproved = ['approved', 'approuvé', 'approuvée', 'accepté', 'acceptée'].includes(status);
        if (!isApproved) {
          console.log(`⚠️ Permission ignorée (statut non approuvé):`, {
            id: p.id,
            status: p.status,
            start: p.start_date,
            end: p.end_date
          });
          return false;
        }

        // Vérifier le chevauchement avec le mois
        const pStart = new Date(p.start_date);
        const pEnd = new Date(p.end_date);

        // S'assurer que les dates sont valides
        if (isNaN(pStart.getTime()) || isNaN(pEnd.getTime())) {
          console.warn(`⚠️ Dates invalides dans permission:`, p);
          return false;
        }

        // Vérifier le chevauchement: start_date <= mois_fin ET end_date >= mois_début
        const overlaps = pStart <= end && pEnd >= start;

        console.log(`🔍 Vérification chevauchement permission ${p.id}:`, {
          permission: { start: p.start_date, end: p.end_date },
          month: { start: startIso, end: endIso },
          pStart: pStart.toISOString(),
          pEnd: pEnd.toISOString(),
          monthEnd: end.toISOString(),
          monthStart: start.toISOString(),
          condition1: `${pStart.toISOString()} <= ${end.toISOString()} = ${pStart <= end}`,
          condition2: `${pEnd.toISOString()} >= ${start.toISOString()} = ${pEnd >= start}`,
          overlaps: overlaps
        });

        return overlaps;
      });

      if (manualOverlap.length > 0) {
        console.warn(`✅ Trouvé ${manualOverlap.length} permissions approuvées qui chevauchent le mois (calcul manuel)`);
        data = manualOverlap;
      } else {
        console.warn(`⚠️ Aucune permission approuvée ne chevauche le mois ${monthContext.value}`);
        console.warn(`📋 Permissions disponibles pour l'agent ${agentId}:`, allAgentPermsResult.data.map(p => {
          const pStart = new Date(p.start_date);
          const pEnd = new Date(p.end_date);
          const requestedYear = parseInt(monthContext.value.split('-')[0]);
          const requestedMonth = parseInt(monthContext.value.split('-')[1]);
          const pYear = pStart.getFullYear();
          const pMonth = pStart.getMonth() + 1;

          return {
            id: p.id,
            start: p.start_date,
            end: p.end_date,
            status: p.status,
            year: pYear,
            month: pMonth,
            requestedYear: requestedYear,
            requestedMonth: requestedMonth,
            sameMonth: pMonth === requestedMonth,
            sameYear: pYear === requestedYear,
            overlaps: pStart <= end && pEnd >= start,
            reason: p.reason
          };
        }));

        // Vérifier s'il y a des permissions pour le même mois mais année différente
        const requestedYear = parseInt(monthContext.value.split('-')[0]);
        const requestedMonth = parseInt(monthContext.value.split('-')[1]);
        const sameMonthPerms = allAgentPermsResult.data.filter(p => {
          const pStart = new Date(p.start_date);
          const pYear = pStart.getFullYear();
          const pMonth = pStart.getMonth() + 1;
          const status = String(p.status || '').toLowerCase().trim();
          const isApproved = ['approved', 'approuvé', 'approuvée', 'accepté', 'acceptée'].includes(status);
          return pMonth === requestedMonth && isApproved;
        });

        if (sameMonthPerms.length > 0) {
          console.warn(`⚠️ ATTENTION: ${sameMonthPerms.length} permission(s) trouvée(s) pour le mois ${requestedMonth} mais année différente (${sameMonthPerms[0].start_date.split('-')[0]} au lieu de ${requestedYear}):`, sameMonthPerms.map(p => ({
            id: p.id,
            start: p.start_date,
            end: p.end_date,
            year: new Date(p.start_date).getFullYear(),
            requestedYear: requestedYear
          })));
        }
      }
    }

    console.log('🔍 Requête permissions:', {
      agentId: Number(agentId),
      startDate: startIso,
      endDate: endIso,
      queryResult: data?.length || 0,
      permissionsFound: data
    });

    if (error && data.length === 0) {
      console.error('❌ Erreur Supabase lors de la récupération des permissions:', error);
      // Ne pas throw pour permettre de continuer avec data = []
    }

    console.log('📋 Permissions trouvées:', {
      count: data?.length || 0,
      permissions: data
    });

    // Filtrer pour ne garder que les permissions approuvées (avec différentes variantes)
    // Le statut dans la table est 'approved' (pas 'approuvé')
    const approvedStatuses = ['approved', 'approuvé', 'approuvée', 'accepté', 'acceptée'];
    const approvedPermissions = (data || []).filter(perm => {
      const status = String(perm.status || '').toLowerCase().trim();
      const isApproved = approvedStatuses.includes(status);
      if (!isApproved) {
        console.log(`⚠️ Permission non approuvée ignorée:`, {
          id: perm.id,
          status: perm.status,
          agent_id: perm.agent_id,
          start: perm.start_date,
          end: perm.end_date
        });
      }
      return isApproved;
    });

    console.log('📋 Permissions filtrées (approuvées uniquement):', {
      totalFound: data?.length || 0,
      approvedCount: approvedPermissions.length,
      approvedPermissions: approvedPermissions.map(p => ({
        id: p.id,
        agent_id: p.agent_id,
        start: p.start_date,
        end: p.end_date,
        status: p.status
      }))
    });

    // Si aucune permission approuvée trouvée mais qu'il y a des permissions, logger pour debug
    if (approvedPermissions.length === 0 && data && data.length > 0) {
      console.warn('⚠️ Aucune permission approuvée trouvée parmi les permissions récupérées:', {
        totalPermissions: data.length,
        statuses: [...new Set(data.map(p => p.status))],
        samplePermissions: data.slice(0, 3).map(p => ({
          id: p.id,
          agent_id: p.agent_id,
          status: p.status,
          start: p.start_date,
          end: p.end_date
        }))
      });
    }

    let totalDays = 0;
    const details = [];

    approvedPermissions.forEach(perm => {
      const permStart = new Date(perm.start_date);
      const permEnd = new Date(perm.end_date);

      // Vérifier que les dates sont valides
      if (isNaN(permStart.getTime()) || isNaN(permEnd.getTime())) {
        console.warn('⚠️ Date invalide dans permission:', perm);
        return;
      }

      // Calculer l'intersection avec le mois courant
      const effectiveStart = permStart < start ? start : permStart;
      const effectiveEnd = permEnd > end ? end : permEnd;

      if (effectiveStart <= effectiveEnd) {
        // Calculer le nombre de jours ouvrés uniquement (exclure dimanches et samedis)
        // Utiliser la même logique que countWorkingDays
        let days = 0;
        const current = new Date(effectiveStart);
        const endDate = new Date(effectiveEnd);

        // S'assurer que les dates sont en UTC pour la cohérence
        current.setUTCHours(0, 0, 0, 0);
        endDate.setUTCHours(23, 59, 59, 999);

        while (current <= endDate) {
          const dayOfWeek = current.getUTCDay();
          // Compter uniquement les jours ouvrés (lundi=1 à vendredi=5)
          if (dayOfWeek >= 1 && dayOfWeek <= 5) {
            days++;
          }
          current.setUTCDate(current.getUTCDate() + 1);
        }

        console.log('📅 Permission calculée (jours ouvrés uniquement):', {
          permissionId: perm.id,
          agentId: perm.agent_id,
          original: { start: perm.start_date, end: perm.end_date },
          effective: { start: effectiveStart.toISOString().split('T')[0], end: effectiveEnd.toISOString().split('T')[0] },
          days: days,
          totalCalendarDays: Math.ceil((effectiveEnd.getTime() - effectiveStart.getTime()) / (1000 * 60 * 60 * 24)) + 1
        });

        if (days > 0) {
          totalDays += days;
          details.push({
            id: perm.id,
            start: perm.start_date,
            end: perm.end_date,
            days: days,
            reason: perm.reason || null,
            status: perm.status
          });
        } else {
          console.warn('⚠️ Permission avec 0 jour ouvré calculé:', perm);
        }
      } else {
        console.log('ℹ️ Permission hors période:', {
          permissionId: perm.id,
          start: perm.start_date,
          end: perm.end_date,
          monthStart: startIso,
          monthEnd: endIso
        });
      }
    });

    console.log('✅ Total jours permissionnaires:', totalDays);

    return { days: totalDays, details };
  } catch (error) {
    console.error('❌ Erreur dans fetchMonthlyPermissions:', error.message || error);
    return { days: 0, details: [] };
  }
}

// ===== SYSTÈME DE BENCHMARKING INTELLIGENT =====

/**
 * Calcule les benchmarks de performance pour un agent
 */
function calculateAgentBenchmark(agentData, allAgentsData = []) {
  const benchmarks = {
    presence: {
      current: agentData.presenceRate || 0,
      percentile: 0,
      rank: 0,
      total: allAgentsData.length,
      topPerformers: [],
      average: 0
    },
    fieldTime: {
      current: agentData.fieldTimeHours || 0,
      percentile: 0,
      rank: 0,
      total: allAgentsData.length,
      topPerformers: [],
      average: 0
    },
    efficiency: {
      current: agentData.efficiencyHours || 0,
      percentile: 0,
      rank: 0,
      total: allAgentsData.length,
      topPerformers: [],
      average: 0
    },
    composite: {
      current: agentData.compositeScore || 0,
      percentile: 0,
      rank: 0,
      total: allAgentsData.length,
      topPerformers: [],
      average: 0
    }
  };

  if (allAgentsData.length === 0) return benchmarks;

  // Calculer les percentiles pour chaque indicateur
  ['presence', 'fieldTime', 'efficiency', 'composite'].forEach(metric => {
    const values = allAgentsData.map(agent => {
      switch(metric) {
        case 'presence': return agent.presenceRate || 0;
        case 'fieldTime': return agent.fieldTimeHours || 0;
        case 'efficiency': return agent.efficiencyHours || 0;
        case 'composite': return agent.compositeScore || 0;
        default: return 0;
      }
    }).sort((a, b) => b - a);

    const currentValue = benchmarks[metric].current;
    const rank = values.findIndex(v => v >= currentValue) + 1;
    const percentile = ((values.length - rank) / values.length) * 100;
    const average = values.reduce((sum, val) => sum + val, 0) / values.length;
    
    benchmarks[metric].rank = rank;
    benchmarks[metric].percentile = Math.round(percentile);
    benchmarks[metric].average = Math.round(average * 10) / 10;
    
    // Top 10% performers
    const topThreshold = Math.ceil(values.length * 0.1);
    benchmarks[metric].topPerformers = values.slice(0, topThreshold);
  });

  return benchmarks;
}

/**
 * Génère des recommandations basées sur le benchmarking
 */
function generateBenchmarkRecommendations(benchmarks, agentName) {
  const recommendations = [];

  // Analyse de chaque indicateur
  Object.entries(benchmarks).forEach(([metric, data]) => {
    const metricNames = {
      presence: 'Présence',
      fieldTime: 'Temps terrain',
      efficiency: 'Efficacité',
      composite: 'Performance globale'
    };

    const current = data.current;
    const percentile = data.percentile;
    const average = data.average;
    const name = metricNames[metric];

    if (percentile >= 80) {
      recommendations.push(`🏆 EXCELLENCE : Votre ${name.toLowerCase()} (${current}) est dans le top 20% ! Continuez sur cette voie.`);
    } else if (percentile >= 60) {
      recommendations.push(`✅ BON : Votre ${name.toLowerCase()} (${current}) est au-dessus de la moyenne (${average}).`);
    } else if (percentile >= 40) {
      recommendations.push(`⚠️ MOYEN : Votre ${name.toLowerCase()} (${current}) est proche de la moyenne (${average}).`);
    } else {
      recommendations.push(`📈 PROGRÈS : Votre ${name.toLowerCase()} (${current}) peut s'améliorer. La moyenne est ${average}.`);
    }
  });

  // Recommandations stratégiques basées sur les faiblesses
  const weakMetrics = Object.entries(benchmarks)
    .filter(([_, data]) => data.percentile < 50)
    .sort(([,a], [,b]) => a.percentile - b.percentile);

  if (weakMetrics.length > 0) {
    const weakest = weakMetrics[0][1];
    const metricName = weakMetrics[0][0];
    
    switch(metricName) {
      case 'presence':
        recommendations.push(`🎯 OBJECTIF PRIORITAIRE : Améliorez votre présence. Fixez-vous ${Math.round(average + 5)}% ce mois.`);
        break;
      case 'fieldTime':
        recommendations.push(`🎯 OBJECTIF PRIORITAIRE : Augmentez votre temps terrain. Visez ${Math.round(average + 2)}h par jour.`);
        break;
      case 'efficiency':
        recommendations.push(`🎯 OBJECTIF PRIORITAIRE : Optimisez votre efficacité. Ciblez ${Math.round(average + 0.5)}h par activité.`);
        break;
      case 'composite':
        recommendations.push(`🎯 OBJECTIF PRIORITAIRE : Améliorez votre performance globale. Focus sur les indicateurs faibles.`);
        break;
    }
  }

  // Message de motivation global
  const overallPercentile = benchmarks.composite.percentile;
  if (overallPercentile >= 80) {
    recommendations.push(`🌟 PERFORMANCE EXCEPTIONNELLE : ${agentName} fait partie des agents les plus performants !`);
  } else if (overallPercentile >= 60) {
    recommendations.push(`💪 PERFORMANCE SOLIDE : ${agentName} est dans la moitié supérieure des agents.`);
  } else {
    recommendations.push(`🚀 POTENTIEL DE CROISSANCE : ${agentName} a un grand potentiel d'amélioration !`);
  }

  return recommendations.slice(0, 6); // Limiter à 6 recommandations maximum
}

/**
 * Génère le plan d'action personnalisé
 */
function generatePersonalizedActionPlan(benchmarks, agentName, month) {
  const actionPlan = {
    title: `Plan d'Action Personnalisé - ${month}`,
    agentName,
    objectives: [],
    timeline: [],
    kpis: []
  };

  // Objectifs basés sur les faiblesses identifiées
  const weakMetrics = Object.entries(benchmarks)
    .filter(([_, data]) => data.percentile < 60)
    .sort(([,a], [,b]) => a.percentile - b.percentile);

  weakMetrics.forEach(([metric, data], index) => {
    const metricNames = {
      presence: 'Présence',
      fieldTime: 'Temps terrain',
      efficiency: 'Efficacité',
      composite: 'Performance globale'
    };

    const current = data.current;
    const target = data.average + (data.average * 0.1); // Cible : moyenne + 10%
    const metricName = metricNames[metric];

    actionPlan.objectives.push({
      id: index + 1,
      title: `Améliorer la ${metricName.toLowerCase()}`,
      current: current,
      target: Math.round(target * 10) / 10,
      priority: index === 0 ? 'HIGH' : 'MEDIUM',
      actions: getMetricActions(metric, current, target)
    });

    actionPlan.kpis.push({
      metric: metricName,
      current: current,
      target: Math.round(target * 10) / 10,
      unit: metric === 'efficiency' ? 'h/activité' : metric === 'presence' ? '%' : 'h'
    });
  });

  // Timeline sur 4 semaines
  const weeks = ['Semaine 1', 'Semaine 2', 'Semaine 3', 'Semaine 4'];
  actionPlan.timeline = weeks.map((week, index) => ({
    week,
    focus: index < actionPlan.objectives.length ? actionPlan.objectives[index].title : 'Consolidation',
    milestones: generateWeekMilestones(actionPlan.objectives, index)
  }));

  return actionPlan;
}

function getMetricActions(metric, current, target) {
  const actions = {
    presence: [
      'Planifier des rappels quotidiens de check-in',
      'Définir des horaires fixes de début/fin de journée',
      'Anticiper les absences et planifier des récupérations'
    ],
    fieldTime: [
      'Optimiser les trajets entre missions',
      'Regrouper les missions par zone géographique',
      'Éviter les temps morts entre les activités'
    ],
    efficiency: [
      'Préparer les missions la veille',
      'Utiliser les outils de planification intelligents',
      'Prioriser les activités à fort impact'
    ],
    composite: [
      'Suivre régulièrement tous les indicateurs',
      'Demander du feedback aux superviseurs',
      'Partager les meilleures pratiques avec les collègues'
    ]
  };

  return actions[metric] || ['Améliorer la performance globale'];
}

function generateWeekMilestones(objectives, weekIndex) {
  const milestones = [];
  
  objectives.forEach((obj, index) => {
    if (index === weekIndex) {
      milestones.push(`Lancement : ${obj.title}`);
    } else if (index < weekIndex) {
      milestones.push(`Suivi : ${obj.title}`);
    } else {
      milestones.push(`Préparation : ${obj.title}`);
    }
  });

  return milestones;
}

function buildSuggestions({ presence, activities, objectives, photos }) {
  const suggestions = [];

  if ((presence?.presenceRate || 0) < 80) {
    suggestions.push('Améliorer la régularité des check-ins en planifiant des rappels quotidiens.');
  }

  const nonRealise = (activities?.breakdown || []).find(item => item.key.includes('non'));
  if (nonRealise && nonRealise.count > 0) {
    suggestions.push('Analyser les activités non réalisées pour ajuster les moyens ou la planification.');
  }

  const lowObjective = (objectives || []).find(obj => obj.progressPercent < 50);
  if (lowObjective) {
    suggestions.push(`Renforcer l\'accompagnement sur l\'objectif "${lowObjective.title}" pour accélérer la progression.`);
  }

  if (!photos || photos.length === 0) {
    suggestions.push('Ajouter davantage de preuves photo lors des check-ins pour enrichir les rapports.');
  }

  if (suggestions.length === 0) {
    suggestions.push('Poursuivre sur cette dynamique et documenter chaque mission avec le même niveau de rigueur.');
  }

  return suggestions.slice(0, 4);
}

function buildFallbackSummary(meta, presence, activities) {
  const agentName = meta?.agent?.name || 'Agent';
  const monthLabel = meta?.month?.label || '';
  const presenceLine = `${presence?.presenceRate || 0}% de présence (${presence?.workedDays || 0}/${presence?.workingDays || 0} jours ouvrés, ${presence?.totalCheckins || 0} check-ins).`;
  const activityBreakdown = (activities?.breakdown || [])
    .slice(0, 3)
    .map(item => `${item.label}: ${item.count}`)
    .join(', ') || 'Aucune activité consignée';
  return `${agentName} — Synthèse ${monthLabel}. ${presenceLine} Activités: ${activities?.total || 0} (${activityBreakdown}).`;
}

async function maybeGenerateAiSummary({ geminiApiKey, geminiModel, payload }) {
  if (!geminiApiKey || geminiApiKey.trim() === '') {
    return {
      text: null,
      status: 'missing_api_key',
      model: geminiModel || GEMINI_MODEL || 'gemini-1.5-flash',
      error: 'Clé API Gemini non configurée. Veuillez configurer votre clé API dans les paramètres.'
    };
  }

  // Utiliser le modèle spécifié par l'utilisateur ou la liste par défaut (uniquement Flash)
  const candidateModels = geminiModel
    ? [geminiModel]
    : Array.from(new Set([
      'gemini-1.5-flash',
      'gemini-1.5-flash-8b'
    ].filter(Boolean)));

  let lastError = null;

  for (const modelName of candidateModels) {
    let timeoutId = null;
    try {
      // Créer un timeout pour éviter les attentes infinies
      const controller = new AbortController();
      timeoutId = setTimeout(() => controller.abort(), 30000); // 30 secondes max

      // Sérialiser le payload de manière sécurisée
      let payloadText;
      try {
        payloadText = JSON.stringify(payload);
      } catch (stringifyError) {
        clearTimeout(timeoutId);
        throw new Error('Impossible de sérialiser les données pour l\'analyse IA: ' + (stringifyError.message || 'erreur inconnue'));
      }

      const response = await fetch(`https://generativelanguage.googleapis.com/v1/models/${modelName}:generateContent?key=${geminiApiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: [
                    'Tu es un expert en analyse de performance terrain pour le CCRB (Conseil de Concertation des Riziculteurs du Bénin).',
                    'Ta tâche est de rédiger un rapport mensuel professionnel, motivant et constructif pour un agent de terrain.',
                    'Le rapport doit être rédigé en français, à la troisième personne (parler de "l\'agent" ou utiliser son nom).',
                    '',
                    'Structure ta réponse en exactement 4 sections distinctes avec ces titres exacts :',
                    '1. CONTEXTE ET ACTIVITÉ',
                    '2. RÉALISATIONS MAJEURES',
                    '3. PREUVES ET OBSERVATIONS',
                    '4. RECOMMANDATIONS STRATÉGIQUES',
                    '',
                    'Contenu attendu pour chaque section :',
                    '- CONTEXTE : Résume le taux de présence, le volume d\'activité et la couverture géographique. Mentionne explicitement les permissions (congés, absences justifiées) si elles existent pour expliquer les absences.',
                    '- RÉALISATIONS : Mets en avant les succès (objectifs atteints, activités réalisées). Sois précis sur les chiffres.',
                    '- PREUVES : Commente la qualité du reporting (photos, descriptions, géolocalisation).',
                    '- RECOMMANDATIONS : Donne 3 conseils concrets et actionnables pour le mois prochain pour améliorer la performance.',
                    '',
                    'Voici les données brutes du mois :',
                    payloadText
                  ].join('\n')
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 2048,
            topP: 0.8,
            topK: 40
          }
        })
      });

      if (!response.ok) {
        if (timeoutId) clearTimeout(timeoutId);
        const errText = await response.text();
        console.error(`Gemini API error (${modelName}):`, errText);

        // Essayer de parser l'erreur JSON pour obtenir plus de détails
        let errorMessage = `HTTP ${response.status}`;
        try {
          const errorJson = JSON.parse(errText);
          if (errorJson.error?.message) {
            errorMessage = errorJson.error.message;
          } else if (errorJson.error) {
            errorMessage = String(errorJson.error);
          }
        } catch (parseError) {
          // Si ce n'est pas du JSON, utiliser le texte brut
          if (errText && errText.length < 200) {
            errorMessage = errText;
          }
        }

        throw new Error(errorMessage);
      }

      const data = await response.json();

      // Vérifier si l'API a retourné une erreur dans la réponse
      if (data.error) {
        if (timeoutId) clearTimeout(timeoutId);
        const errorMsg = data.error.message || String(data.error);
        console.error(`Gemini API returned error (${modelName}):`, errorMsg);
        throw new Error(errorMsg);
      }

      // Nettoyer le timeout en cas de succès
      if (timeoutId) clearTimeout(timeoutId);

      const text = data?.candidates?.[0]?.content?.parts
        ?.map(part => part.text || '')
        .join('\n')
        .trim();

      if (text) {
        return { text, status: 'ready', model: modelName };
      }

      // Réponse vide : essayer un autre modèle
      lastError = new Error('Réponse vide du modèle');
    } catch (error) {
      // S'assurer que le timeout est nettoyé même en cas d'erreur
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }

      lastError = error;
      const errorMsg = error.message || String(error);
      console.warn(`Impossible d'obtenir une réponse du modèle ${modelName}:`, errorMsg);

      // Si c'est une erreur réseau ou de timeout, ne pas essayer les autres modèles
      if (error.name === 'AbortError' || (error.name === 'TypeError' && error.message.includes('fetch'))) {
        console.error('Erreur réseau ou timeout détecté, arrêt des tentatives');
        break;
      }
    }
  }

  // Construire un message d'erreur détaillé
  let errorMessage = 'Erreur inconnue lors de la génération de l\'analyse IA';
  if (lastError) {
    if (lastError.name === 'AbortError') {
      errorMessage = 'Délai d\'attente dépassé (timeout). L\'API Gemini n\'a pas répondu dans les 30 secondes.';
    } else if (lastError.message) {
      errorMessage = lastError.message;
      // Ajouter des suggestions selon le type d'erreur
      if (errorMessage.includes('401') || errorMessage.includes('403')) {
        errorMessage += ' Vérifiez que votre clé API Gemini est valide et active.';
      } else if (errorMessage.includes('429')) {
        errorMessage += ' Trop de requêtes. Veuillez réessayer plus tard.';
      } else if (errorMessage.includes('400')) {
        errorMessage += ' Requête invalide. Vérifiez les données envoyées.';
      }
    }
  }

  return {
    text: null,
    status: 'error',
    model: candidateModels[0] || 'gemini-1.5-flash',
    error: errorMessage,
    aiSummaryError: errorMessage
  };
}

function buildPresenceSummaryFromViewRows(summaryRows, agent) {
  if (!summaryRows || summaryRows.length === 0) return null;
  const daysMap = new Map();
  for (const row of summaryRows) {
    const dayKey = String(row.date || row.ts || '').split('T')[0];
    if (!dayKey) continue;
    if (!daysMap.has(dayKey)) {
      daysMap.set(dayKey, {
        date: dayKey,
        isWorkingDay: row.is_working_day ?? true,
        isHoliday: row.is_holiday ?? false,
        planned: row.planned || 0,
        present: row.present || 0,
        permission: row.permission || 0
      });
    } else {
      const existing = daysMap.get(dayKey);
      existing.planned += row.planned || 0;
      existing.present += row.present || 0;
      existing.permission += row.permission || 0;
      existing.isWorkingDay = existing.isWorkingDay || (row.is_working_day ?? false);
      existing.isHoliday = existing.isHoliday || (row.is_holiday ?? false);
    }
  }

  const expectedDays = resolveExpectedDaysPerMonth(agent?.expected_days_per_month);
  let plannedDays = 0;
  let presentDays = 0;
  let permissionDays = 0;

  for (const [, day] of daysMap) {
    if (day.planned > 0) plannedDays += 1;
    if (day.present > 0) presentDays += 1;
    if (day.permission > 0) permissionDays += 1;
  }

  const presenceRate = expectedDays > 0
    ? Math.round((presentDays / expectedDays) * 100)
    : 0;

  return {
    expectedDays,
    plannedDays,
    presentDays,
    presenceRate,
    permissionDays
  };
}

/**
 * Agrégation multi-utilisateurs depuis report_presence_view (même règle que buildPresenceSummaryFromViewRows :
 * un jour compte comme présent si la somme des colonnes `present` pour ce jour > 0).
 * @returns {Map<number, number>} user_id -> nombre de jours présents
 */
function countPresentDaysPerUserFromReportView(rows) {
  const daysByUser = new Map();
  for (const row of rows || []) {
    const uid = row.user_id;
    if (uid == null || uid === '') continue;
    const uidNum = Number(uid);
    if (!Number.isFinite(uidNum)) continue;
    const dayKey = String(row.date || row.ts || '').split('T')[0];
    if (!dayKey) continue;
    if (!daysByUser.has(uidNum)) daysByUser.set(uidNum, new Map());
    const dm = daysByUser.get(uidNum);
    dm.set(dayKey, (dm.get(dayKey) || 0) + (Number(row.present) || 0));
  }
  const result = new Map();
  for (const [uidNum, dm] of daysByUser) {
    let presentDayCount = 0;
    for (const [, sumPresent] of dm) {
      if (sumPresent > 0) presentDayCount++;
    }
    result.set(uidNum, presentDayCount);
  }
  return result;
}

function mergeCheckinsWithValidations(checkinsData, validationsData) {
  if (!validationsData || validationsData.length === 0) return;
  const checkinsMap = new Map();
  checkinsData.forEach(checkin => {
    const dateKey = new Date(checkin.created_at || checkin.timestamp || checkin.checkin_time).toISOString();
    checkinsMap.set(dateKey, checkin);
  });

  validationsData.forEach(validation => {
    const validationDate = new Date(validation.checkin_timestamp).toISOString();
    const existingCheckin = checkinsMap.get(validationDate);

    if (existingCheckin) {
      if (!existingCheckin.photo_url && validation.photo_url) {
        existingCheckin.photo_url = validation.photo_url;
      }
      if (!existingCheckin.lat && validation.checkin_lat) {
        existingCheckin.lat = validation.checkin_lat;
      }
      if (!existingCheckin.lon && validation.checkin_lng) {
        existingCheckin.lon = validation.checkin_lng;
      }
      if (!existingCheckin.location_name && validation.checkin_location_name) {
        existingCheckin.location_name = validation.checkin_location_name;
      }
    } else {
      checkinsData.push({
        id: validation.id,
        user_id: validation.user_id,
        created_at: validation.checkin_timestamp,
        timestamp: validation.checkin_timestamp,
        checkin_time: validation.checkin_timestamp,
        lat: validation.checkin_lat,
        lon: validation.checkin_lng,
        location_name: validation.checkin_location_name,
        photo_url: validation.photo_url,
        note: validation.validation_notes,
        mission_id: null
      });
    }
  });

  checkinsData.sort(
    (a, b) =>
      new Date(a.created_at || a.timestamp || a.checkin_time) -
      new Date(b.created_at || b.timestamp || b.checkin_time)
  );
}

async function loadPlanificationsForMonth(supabaseClient, targetAgentId, monthContext, projectName) {
  let planificationsData = [];
  let planificationsError = null;
  const startDate = monthContext.startIso.split('T')[0];
  const endDate = monthContext.endIso.split('T')[0];

  try {
    if (!Number.isFinite(targetAgentId)) {
      console.warn('targetAgentId invalide pour les planifications:', targetAgentId);
      return { planificationsData, planificationsError };
    }
    try {
      let query = supabaseClient
        .from('planifications')
        .select('*')
        .eq('user_id', targetAgentId)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: true })
        .limit(1000);

      const resultByUserId = await query;

      console.log(`📋 Planifications trouvées pour agent ${targetAgentId} (user_id):`, {
        count: resultByUserId.data?.length || 0,
        period: `${startDate} à ${endDate}`,
        projectFilter: projectName || 'AUCUN',
        error: resultByUserId.error?.message || null
      });

      if (!resultByUserId.error && resultByUserId.data && resultByUserId.data.length > 0) {
        planificationsData = resultByUserId.data;
      } else {
        let queryByAgentId = supabaseClient
          .from('planifications')
          .select('*')
          .eq('agent_id', targetAgentId)
          .gte('date', startDate)
          .lte('date', endDate)
          .order('date', { ascending: true })
          .limit(1000);

        const resultByAgentId = await queryByAgentId;

        console.log(`📋 Planifications trouvées pour agent ${targetAgentId} (agent_id):`, {
          count: resultByAgentId.data?.length || 0,
          period: `${startDate} à ${endDate}`,
          projectFilter: projectName || 'AUCUN',
          error: resultByAgentId.error?.message || null
        });

        if (!resultByAgentId.error && resultByAgentId.data) {
          const combined = [
            ...(resultByUserId.data || []),
            ...(resultByAgentId.data || [])
          ];

          const uniqueMap = new Map();
          combined.forEach(item => {
            if (item && item.id) {
              uniqueMap.set(item.id, item);
            }
          });

          let merged = Array.from(uniqueMap.values())
            .sort((a, b) => {
              const dateA = new Date(a.date || 0);
              const dateB = new Date(b.date || 0);
              return dateA - dateB;
            });
          if (projectName) {
            const norm = v => String(v || '').trim().toLowerCase();
            const projNorm = norm(projectName);
            merged = merged.filter(p => norm(p.project_name) === projNorm);
            console.log(`📋 Filtre projet (JS) appliqué: "${projectName}" => ${merged.length} items`);
          }
          planificationsData = merged;
        } else if (resultByUserId.error) {
          if (!resultByAgentId.error && resultByAgentId.data) {
            planificationsData = resultByAgentId.data;
          } else {
            console.warn('Erreur récupération planifications par user_id:', resultByUserId.error);
            planificationsData = [];
          }
        } else {
          let onlyUser = resultByUserId.data || [];
          if (projectName) {
            const norm = v => String(v || '').trim().toLowerCase();
            const projNorm = norm(projectName);
            onlyUser = onlyUser.filter(p => norm(p.project_name) === projNorm);
            console.log(`📋 Filtre projet (JS,user) appliqué: "${projectName}" => ${onlyUser.length} items`);
          }
          planificationsData = onlyUser;
        }
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des planifications:', {
        message: error.message,
        code: error.code,
        details: error.details,
        targetAgentId,
        startDate,
        endDate
      });
      planificationsError = error;
      planificationsData = [];
    }

    if (planificationsError) {
      console.warn('Impossible de charger les planifications:', {
        message: planificationsError.message,
        code: planificationsError.code,
        details: planificationsError.details,
        hint: planificationsError.hint,
        targetAgentId,
        startDate,
        endDate
      });
    }
  } catch (error) {
    console.error('Erreur lors de la récupération des planifications:', {
      message: error.message,
      stack: error.stack,
      targetAgentId,
      monthContext: monthContext.value
    });
    planificationsError = error;
    planificationsData = [];
  }

  return { planificationsData, planificationsError };
}

async function buildAgentMonthlyReport({
  supabaseClient,
  agentId,
  monthValue,
  projectName,  // Nouveau: filtre par projet
  includeAiSummary = true,
  geminiApiKey,
  geminiModel,
  requester,
  /** 'synthesis' : rapport allégé pour la synthèse globale (mêmes métriques tableau, sans classement projet / bench / photos lourdes). */
  mode = 'full'
}) {
  const isSynthesis = mode === 'synthesis';
  if (!isSynthesis) {
    console.log(`🚀 DEBUG: buildAgentMonthlyReport started for Agent ${agentId} (Month: ${monthValue})`);
  }
  try {
    if (!supabaseClient) {
      throw createHttpError(500, 'Supabase non configuré');
    }

    const requesterId = Number(requester?.id || requester?.user_id || requester?.userId);
    if (!Number.isFinite(requesterId)) {
      throw createHttpError(401, 'Authentification requise');
    }

    const normalizedRole = String(requester?.role || '').toLowerCase();
    const privileged = ['admin', 'supervisor', 'superviseur'];
    const targetAgentId = Number(agentId || requesterId);
    if (!Number.isFinite(targetAgentId)) {
      throw createHttpError(400, 'agentId invalide');
    }

    // Permettre à tous les utilisateurs authentifiés d'accéder aux rapports de tous les agents
    // Plus de restriction basée sur le rôle - tous les utilisateurs peuvent voir tous les rapports
    // if (!privileged.includes(normalizedRole) && targetAgentId !== requesterId) {
    //   throw createHttpError(403, 'Accès refusé pour ce rapport');
    // }

    const monthContext = buildMonthContext(monthValue);

    // Récupérer l'agent avec gestion d'erreur
    let agent = null;
    let agentError = null;
    try {
      const agentResult = await supabaseClient
        .from('users')
        .select('id, email, name, first_name, last_name, role, phone, departement, commune, arrondissement, village, project_name, expected_days_per_month')
        .eq('id', targetAgentId)
        .single();

      if (agentResult.error) {
        agentError = agentResult.error;
        console.warn('Erreur récupération agent:', agentError.message);
      } else {
        agent = agentResult.data;
      }
    } catch (error) {
      console.error('Erreur lors de la récupération de l\'agent:', error.message || error);
      agentError = error;
    }

    if (!agent) {
      agent = {
        id: targetAgentId,
        email: 'unknown@example.com',
        name: `Agent ${targetAgentId}`,
        first_name: 'Agent',
        last_name: String(targetAgentId),
        role: 'agent',
        project_name: projectName || null
      };
    }

    if (!isSynthesis) {
      console.log('🔍 Filtre projet:', {
        requestedProject: projectName,
        agentProject: agent.project_name,
        willFilterByProject: !!projectName
      });
    }

    if (agentError || !agent) {
      throw createHttpError(404, 'Agent introuvable');
    }

    let goalsData = [];
    if (!isSynthesis) {
      const goalsResult = await supabaseClient
        .from('personal_goals')
        .select('id, title, description, status, category, target_value, progress_value, target_date, type')
        .eq('user_id', targetAgentId)
        .order('created_at', { ascending: false })
        .limit(10);
      goalsData = goalsResult.data || [];
      if (goalsResult.error) {
        console.warn('Impossible de charger les objectifs:', goalsResult.error.message);
      }
    }

    // Données du mois en parallèle (checkins, validations, planifications, vue présence, permissions, missions)
    let checkinsData = [];
    let checkinsError = null;
    let presenceValidationsData = [];
    let planificationsData = [];
    let planificationsError = null;
    let presenceSummary = null;
    let missionsData = [];

    if (!Number.isFinite(targetAgentId)) {
      throw createHttpError(400, 'agentId invalide');
    }

    const missionStartDate = monthContext.startIso.split('T')[0];
    const missionEndDate = monthContext.endIso.split('T')[0];
    const [yearStr, monthStr] = String(monthContext.value || '').split('-');
    const yearNum = parseInt(yearStr, 10);
    const monthNum = parseInt(monthStr, 10);
    const presenceRangeStart = new Date(Date.UTC(yearNum, monthNum - 1, 1, 0, 0, 0, 0));
    const presenceRangeEnd = new Date(Date.UTC(yearNum, monthNum, 0, 23, 59, 59, 999));
    const presenceStartStr = presenceRangeStart.toISOString();
    const presenceEndStr = presenceRangeEnd.toISOString();

    const [
      checkinsRes,
      validationsRes,
      planRes,
      presenceViewRes,
      permissionsDataLoaded,
      missionsRes
    ] = await Promise.all([
      supabaseClient
        .from('checkins')
        .select('id, user_id, start_time, end_time, created_at, photo_url, lat, lon, address, notes')
        .eq('user_id', targetAgentId)
        .gte('created_at', monthContext.startIso)
        .lte('created_at', monthContext.endIso)
        .order('created_at', { ascending: true })
        .limit(500),
      supabaseClient
        .from('presence_validations')
        .select('id, user_id, checkin_timestamp, checkin_lat, checkin_lng, checkin_location_name, photo_url, reference_lat, reference_lng, distance_from_reference_m, validation_status, validation_notes')
        .eq('user_id', targetAgentId)
        .gte('checkin_timestamp', monthContext.startIso)
        .lte('checkin_timestamp', monthContext.endIso)
        .order('checkin_timestamp', { ascending: true })
        .limit(500),
      loadPlanificationsForMonth(supabaseClient, targetAgentId, monthContext, projectName),
      supabaseClient
        .from('report_presence_view')
        .select('*')
        .eq('user_id', targetAgentId)
        .gte('ts', presenceStartStr)
        .lte('ts', presenceEndStr)
        .order('ts', { ascending: true }),
      fetchMonthlyPermissions(supabaseClient, targetAgentId, monthContext, { compact: isSynthesis }),
      supabaseClient
        .from('missions')
        .select('id, date_start, date_end, start_time, end_time, status, agent_id, duree_mission')
        .eq('agent_id', targetAgentId)
        .gte('date_start', missionStartDate)
        .lte('date_start', missionEndDate)
        .order('date_start', { ascending: true })
        .limit(500)
    ]);

    if (!isSynthesis) {
      console.log(`🔍 DEBUG: Checkins query result:`, {
        count: checkinsRes.data ? checkinsRes.data.length : null,
        error: checkinsRes.error ? checkinsRes.error.message : 'none',
        targetAgentId,
        start: monthContext.startIso,
        end: monthContext.endIso
      });
    }

    checkinsError = checkinsRes.error || null;
    if (!checkinsError && checkinsRes.data) {
      checkinsData = checkinsRes.data;
      if (!isSynthesis) {
        console.log(`🔍 DEBUG: checkins fetched for agent ${targetAgentId}: ${checkinsData.length} items.`);
        if (checkinsData.length > 0) {
          console.log(`🔍 DEBUG: First checkin: ${JSON.stringify(checkinsData[0])}`);
          console.log(`🔍 DEBUG: Last checkin: ${JSON.stringify(checkinsData[checkinsData.length - 1])}`);
        }
      }
    } else if (checkinsError) {
      console.warn('Erreur récupération checkins:', {
        error: checkinsRes.error?.message,
        code: checkinsRes.error?.code,
        targetAgentId
      });
    }

    if (!validationsRes.error && validationsRes.data) {
      presenceValidationsData = validationsRes.data;
      mergeCheckinsWithValidations(checkinsData, validationsRes.data);
    } else if (validationsRes.error) {
      console.warn('Erreur récupération presence_validations:', validationsRes.error.message);
    }

    if (checkinsError && checkinsData.length === 0) {
      console.warn('Aucun checkin récupéré, utilisation d\'un tableau vide:', {
        error: checkinsError.message || checkinsError,
        targetAgentId
      });
      checkinsData = [];
    }

    planificationsData = planRes.planificationsData;
    planificationsError = planRes.planificationsError;

    if (presenceViewRes.error) {
      console.warn('Erreur récupération report_presence_view:', presenceViewRes.error.message);
    } else if (presenceViewRes.data && presenceViewRes.data.length > 0) {
      presenceSummary = buildPresenceSummaryFromViewRows(presenceViewRes.data, agent);
      if (!isSynthesis) {
        console.log('✅ Récapitulatif présence (report_presence_view):', presenceSummary);
      }
    }

    let permissionDays = 0;
    let permissionsData = { days: 0, details: [] };

    if (!isSynthesis) {
      console.log('🔍 Début récupération permissions:', {
        agentId: targetAgentId,
        month: monthContext.value,
        startIso: monthContext.startIso,
        endIso: monthContext.endIso
      });
    }

    try {
      permissionsData = permissionsDataLoaded || { days: 0, details: [] };
      permissionDays = permissionsData.days || 0;

      if (!isSynthesis) {
        console.log('✅ Permissions récupérées:', {
          agentId: targetAgentId,
          month: monthContext.value,
          days: permissionDays,
          detailsCount: permissionsData.details?.length || 0,
          details: permissionsData.details
        });
      }

      if (presenceSummary && presenceSummary.permissionDays !== undefined) {
        const summaryPermissionDays = presenceSummary.permissionDays || 0;
        if (permissionDays !== summaryPermissionDays && !isSynthesis) {
          console.log(`⚠️ Différence détectée entre permissions (summary: ${summaryPermissionDays}, récupérées: ${permissionDays}). Utilisation des permissions récupérées.`);
        }
      }

      if (permissionDays === 0 && permissionsData.details && permissionsData.details.length > 0) {
        console.warn('⚠️ permissionDays est 0 mais des détails existent, recalcul...');
        permissionDays = permissionsData.details.reduce((sum, d) => sum + (d.days || 0), 0);
        console.log(`✅ Recalcul: ${permissionDays} jours`);
      }
    } catch (error) {
      console.error('❌ Erreur lors de la récupération des jours permissionnaires:', error.message || error);
      console.error('Stack:', error.stack);
      if (presenceSummary && presenceSummary.permissionDays !== undefined) {
        permissionDays = presenceSummary.permissionDays || 0;
        console.log(`⚠️ Utilisation des permissions depuis presenceSummary: ${permissionDays} jours`);
      } else {
        permissionDays = 0;
        permissionsData = { days: 0, details: [] };
      }
    }

    if (!isSynthesis) {
      console.log('📊 Permissions finales avant intégration:', {
        permissionDays,
        detailsCount: permissionsData.details?.length || 0,
        details: permissionsData.details
      });
    }

    if (!isSynthesis) {
      // Fonction de test manuel pour calculer le temps terrain
      function testFieldTimeCalculation() {
        console.log('🧪 TEST MANUEL: Calcul temps terrain...');
        const testMission1 = {
          id: 1,
          start_time: '2026-03-24T08:00:00Z',
          end_time: '2026-03-24T16:30:00Z',
          status: 'completed'
        };
        const startTime1 = new Date(testMission1.start_time);
        const endTime1 = new Date(testMission1.end_time);
        const diffMinutes1 = (endTime1 - startTime1) / (1000 * 60);
        console.log('🧪 TEST 1 - Mission complète:', { diffMinutes: diffMinutes1,
          hours: diffMinutes1 / 60 });
        const testMission2 = {
          id: 2,
          date_start: '2026-03-24',
          date_end: '2026-03-24',
          start_time: null,
          end_time: null,
          status: 'completed'
        };
        const startTime2 = testMission2.date_start ? new Date(testMission2.date_start) : null;
        const endTime2 = testMission2.date_end ? new Date(testMission2.date_end) : null;
        console.log('🧪 TEST 2 - Mission dates seulement:', {
          mission: testMission2,
          startTime: startTime2,
          endTime: endTime2,
          hasValidTime: startTime2 && endTime2 && endTime2 > startTime2
        });
      }
      testFieldTimeCalculation();

      try {
        console.log('🧪 TEST: Vérification table missions...');
        const { data: testMissions, error: testError } = await supabaseClient
          .from('missions')
          .select('count')
          .limit(1);
        console.log('🧪 TEST Résultat:', {
          hasData: testMissions && testMissions.length > 0,
          error: testError?.message,
          testMissions
        });
      } catch (testErr) {
        console.warn('🧪 TEST Erreur:', testErr.message);
      }
    }

    try {
      if (!isSynthesis) {
        console.log('🔍 Recherche missions pour:', {
          agentId: targetAgentId,
          startDate: missionStartDate,
          endDate: missionEndDate,
          month: monthContext.value
        });
      }
      if (missionsRes.error) {
        console.warn('Erreur récupération missions:', missionsRes.error.message);
      } else {
        missionsData = missionsRes.data || [];
        if (!isSynthesis) {
          console.log('✅ Missions récupérées:', {
            agentId: targetAgentId,
            count: missionsData.length,
            month: monthContext.value,
            sampleMission: missionsData[0] ? {
              id: missionsData[0].id,
              date_start: missionsData[0].date_start,
              date_end: missionsData[0].date_end,
              start_time: missionsData[0].start_time,
              end_time: missionsData[0].end_time,
              duree_mission: missionsData[0].duree_mission
            } : null
          });
        }
      }
    } catch (error) {
      console.warn('Erreur lors de la récupération des missions:', error.message || error);
      missionsData = [];
    }

    if (!isSynthesis && missionsData.length === 0) {
      console.log('⚠️ Aucune mission trouvée, test avec requête plus large...');
      try {
        const { data: allMissions, error: allError } = await supabaseClient
          .from('missions')
          .select('id, agent_id, date_start, start_time, end_time, status')
          .eq('agent_id', targetAgentId)
          .limit(5);
        if (!allError && allMissions) {
          console.log('🔍 Toutes les missions de l\'agent (debug):', allMissions.map(m => ({
            id: m.id,
            date_start: m.date_start,
            start_time: m.start_time,
            end_time: m.end_time,
            status: m.status
          })));
        }
      } catch (debugError) {
        console.warn('Erreur debug missions:', debugError.message);
      }
    }

    // Récupérer une photo de terrain depuis presence_validations pour enrichir le rapport
    // IMPORTANT: Toujours filtrer par user_id pour s'assurer que la photo appartient à l'agent concerné
    // Récupérer une photo de terrain pour enrichir le rapport
    // PRIORITÉ: Checkins du mois courant -> Checkins mois précédent
    // Source: table 'checkins' (comme indiqué dans la demande)
    let fieldPhoto = null;
    let fieldPhotos = [];
    if (isSynthesis) {
      fieldPhoto = null;
      fieldPhotos = [];
    } else try {
      console.log('📸 Recherche photo de terrain pour agent:', {
        agentId: targetAgentId,
        month: monthContext.value
      });

      // 1. Chercher dans les checkins du MOIS COURANT (déjà récupérés dans checkinsData)
      const currentMonthPhotos = checkinsData
        .filter(c => c.photo_url)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      if (currentMonthPhotos.length > 0) {
        fieldPhotos = currentMonthPhotos.map(p => ({
          url: p.photo_url,
          date: p.created_at,
          location: p.location_name || p.address || p.commune || p.village || null
        }));
        console.log(`✅ ${currentMonthPhotos.length} photos trouvées dans les checkins du mois courant`);
      } else {
        // 2. Fallback: Chercher dans les checkins du MOIS ANTÉRIEUR
        // "c'est lorsque l'agent n'a pas de photo pour le mois en cours que tu chois une photo du mois antérieur"
        console.log('⚠️ Aucune photo mois courant, recherche mois antérieur dans checkins...');

        // On regarde jusqu'à 2 mois en arrière pour être sûr de trouver quelque chose si le mois précédent est vide aussi
        // mais le tri par date nous donnera la plus récente (donc mois antérieur)
        const fallbackStartDate = new Date(monthContext.start);
        fallbackStartDate.setMonth(fallbackStartDate.getMonth() - 2);

        const { data: previousPhotos, error: prevError } = await supabaseClient
          .from('checkins')
          .select('photo_url, created_at, departement, commune, village, address, note')
          .eq('user_id', targetAgentId)
          .lt('created_at', monthContext.startIso)
          .gte('created_at', fallbackStartDate.toISOString())
          .not('photo_url', 'is', null)
          .order('created_at', { ascending: false })
          .limit(5);

        if (!prevError && previousPhotos && previousPhotos.length > 0) {
          fieldPhotos = previousPhotos.map(p => ({
            url: p.photo_url,
            date: p.created_at,
            location: p.address || p.commune || p.village || null,
            isFallback: true
          }));
          console.log(`✅ ${previousPhotos.length} photos trouvées dans les mois antérieurs (fallback)`);
        } else {
          console.log('ℹ️ Aucune photo trouvée dans les mois antérieurs');

          // 3. Dernier recours: presence_validations (si existant)
          // ... (On pourrait ajouter ça si besoin, mais la consigne insiste sur checkins)
        }
      }

      fieldPhoto = fieldPhotos[0] || null;

    } catch (photoError) {
      console.warn('Erreur lors de la récupération des photos terrain:', photoError.message || photoError);
      fieldPhoto = null;
      fieldPhotos = [];
    }

    // Classement projet : très coûteux (tous les agents du projet × requêtes). Inutile pour la synthèse globale.
    let projectRanking = [];
    if (!isSynthesis) {
      try {
        projectRanking = await buildProjectRanking(supabaseClient, targetAgentId, monthContext);
      } catch (error) {
        console.warn('Erreur lors de la génération du classement:', error.message || error);
        projectRanking = [];
      }
    }

    // Traiter les données avec gestion d'erreur pour chaque étape
    let objectives = [];
    let presence = { totalCheckins: 0, workedDays: 0, workingDays: 0, presenceRate: 0 };
    let activities = { total: 0, breakdown: [], list: [], plannedDays: 0, totalPlannedHours: 0, validatedPlannedHours: 0, performance: {} };
    let locations = [];
    let photos = [];
    let sanitizedAgent = null;
    let suggestions = [];
    let fallbackSummary = '';

    try {
      objectives = mapObjectives(goalsData || []);
    } catch (error) {
      console.warn('Erreur lors du mapping des objectifs:', error.message || error);
      objectives = [];
    }

    try {
      if (presenceSummary) {
        // Source de vérité: même agrégat que le récapitulatif mensuel (/reports.html).
        // On conserve le calcul local pour les métriques complémentaires (checkins, temps terrain, etc.)
        presence = summarizePresence(checkinsData || [], monthContext, missionsData || [], {
          quiet: isSynthesis,
          expectedDaysPerMonth: agent?.expected_days_per_month
        });
        presence.workingDays = Number.isFinite(presenceSummary.expectedDays)
          ? presenceSummary.expectedDays
          : presence.workingDays;
        presence.workedDays = Number.isFinite(presenceSummary.presentDays)
          ? presenceSummary.presentDays
          : presence.workedDays;
        presence.presenceRate = Number.isFinite(presenceSummary.presenceRate)
          ? presenceSummary.presenceRate
          : presence.presenceRate;
        presence.plannedDays = Number.isFinite(presenceSummary.plannedDays)
          ? presenceSummary.plannedDays
          : (presence.plannedDays || 0);
      } else {
        if (!isSynthesis) {
          console.log('ℹ️ Aucune présence agrégée (report_presence_view), utilisation du calcul local summarizePresence');
        }
        presence = summarizePresence(checkinsData || [], monthContext, missionsData || [], {
          quiet: isSynthesis,
          expectedDaysPerMonth: agent?.expected_days_per_month
        });
      }
      // Ajouter les jours permissionnaires au résumé de présence (quelle que soit la source)
      presence.permissionDays = permissionDays || 0;
      // Ajouter aussi les détails des permissions pour l'affichage dans le rapport
      presence.permissionDetails = permissionsData.details || [];
      // Dénominateur = profil utilisateur (défaut 20), pas les jours ouvrés calendaire (~22).
      presence.workingDays = resolveExpectedDaysPerMonth(agent?.expected_days_per_month);
      if (presence.workingDays > 0 && Number.isFinite(Number(presence.workedDays))) {
        const w = Number(presence.workedDays);
        if (w >= 0) {
          presence.presenceRate = Math.round((w / presence.workingDays) * 1000) / 10;
        }
      }
      if (!isSynthesis) {
        console.log('📊 Résumé de présence calculé (DEBUG):', {
          source: presenceSummary ? 'report_presence_view + summarizePresence' : 'summarizePresence',
          checkinsDataCount: checkinsData.length,
          totalCheckins: presence.totalCheckins,
          workedDays: presence.workedDays,
          presenceRate: presence.presenceRate,
          days: Array.from(presence.workedDaysSet || []).join(', '),
          permissionDays: presence.permissionDays,
          fieldTimeHours: presence.fieldTimeHours,
          avgFieldTimePerDay: presence.avgFieldTimePerDay,
          missionsCount: presence.missionsCount
        });

        if (permissionDays > 0) {
          console.log('✅ Jours permissionnaires intégrés dans le rapport:', {
            totalDays: permissionDays,
            detailsCount: permissionsData.details?.length || 0,
            details: permissionsData.details
          });
        } else {
          console.warn('⚠️ Aucun jour permissionnaire trouvé pour cet agent ce mois-ci');
        }
      }

      // Harmoniser le classement de projet avec les métriques de présence de l'agent audité
      // IMPORTANT: Utiliser TOUJOURS les valeurs de presence pour l'agent filtré, même si elles sont > 0
      // car elles sont calculées différemment (summarizePresence) et sont plus fiables
      if (Array.isArray(projectRanking) && projectRanking.length > 0) {
        projectRanking = projectRanking.map(entry => {
          if (entry.agentId === targetAgentId) {
            // Pour l'agent filtré, TOUJOURS utiliser les valeurs de presence si disponibles
            // même si elles sont différentes de celles calculées dans buildProjectRanking
            const updatedEntry = {
              ...entry,
              presenceRate: Number.isFinite(presence.presenceRate)
                ? presence.presenceRate
                : (entry.presenceRate || 0),
              workingDays: Number.isFinite(presence.workingDays) ? presence.workingDays : entry.workingDays
            };

            // Pour le temps terrain, utiliser la valeur de presence si elle est > 0
          // IMPORTANT: ne jamais retomber sur le classement (planifié) si le temps terrain réel calculé vaut 0.
          // Ainsi, "Temps Terrain" reflète bien la somme des durées réellement passées sur les jours de présence,
          // et n'affiche pas le temps planifié quand les missions/checkins ne permettent pas de calculer.
          updatedEntry.fieldTimeHours = Number.isFinite(presence.fieldTimeHours)
            ? presence.fieldTimeHours
            : 0;
          updatedEntry.avgFieldTimePerDay = Number.isFinite(presence.avgFieldTimePerDay)
            ? presence.avgFieldTimePerDay
            : 0;

            return updatedEntry;
          }
          return entry;
        });
      }
    } catch (error) {
      console.warn('Erreur lors du résumé de présence:', error.message || error);
      presence = {
        totalCheckins: 0,
        workedDays: 0,
        workingDays: 0,
        presenceRate: 0,
        permissionDays: permissionDays || 0,
        fieldTimeHours: 0,
        avgFieldTimePerDay: 0,
        missionsCount: 0
      };
    }

    try {
      activities = summarizeActivities(planificationsData || [], checkinsData || []);
    } catch (error) {
      console.warn('Erreur lors du résumé des activités:', error.message || error);
      activities = { total: 0, breakdown: [], list: [], plannedDays: 0, totalPlannedHours: 0, validatedPlannedHours: 0, performance: {} };
    }

    if (!isSynthesis) {
      try {
        locations = summarizeLocations(checkinsData || []);
      } catch (error) {
        console.warn('Erreur lors du résumé des lieux:', error.message || error);
        locations = [];
      }
    }

    try {
      if (isSynthesis) {
        photos = [];
      } else {
      // PRIORITÉ: Chercher les photos dans presence_validations (où elles sont vraiment stockées)
      console.log('📸 Recherche prioritaire des photos dans presence_validations...');
      const { data: presenceValidations, error: validationsError } = await supabaseClient
        .from('presence_validations')
        .select('photo_url, checkin_timestamp, checkin_location_name, checkin_lat, checkin_lng, user_id, validation_notes')
        .eq('user_id', targetAgentId)
        .gte('checkin_timestamp', monthContext.startIso)
        .lte('checkin_timestamp', monthContext.endIso)
        .not('photo_url', 'is', null)
        .not('photo_url', 'eq', '')
        .order('checkin_timestamp', { ascending: false })
        .limit(50);

      if (!validationsError && presenceValidations && presenceValidations.length > 0) {
        console.log(`✅ ${presenceValidations.length} photos trouvées dans presence_validations pour le mois courant`);
        
        // Transformer les données de presence_validations au format attendu par summarizePhotos
        const formattedValidations = presenceValidations.map(validation => ({
          photo_url: validation.photo_url,
          created_at: validation.checkin_timestamp,
          location_name: validation.checkin_location_name,
          lat: validation.checkin_lat,
          lon: validation.checkin_lng,
          user_id: validation.user_id,
          validation_note: validation.validation_notes || validation.validation_note || null,
          validation_notes: validation.validation_notes || validation.validation_note || null,
          note: validation.validation_notes || validation.validation_note || null
        }));
        
        photos = summarizePhotos(formattedValidations);
      } else {
        console.log('⚠️ Aucune photo trouvée dans presence_validations pour ce mois, recherche étendue...');
        
        // Recherche étendue: essayer sans filtre de date pour trouver les photos les plus récentes
        const { data: recentValidations, error: recentError } = await supabaseClient
          .from('presence_validations')
          .select('photo_url, checkin_timestamp, checkin_location_name, checkin_lat, checkin_lng, user_id, validation_notes')
          .eq('user_id', targetAgentId)
          .not('photo_url', 'is', null)
          .not('photo_url', 'eq', '')
          .order('checkin_timestamp', { ascending: false })
          .limit(10);

        if (!recentError && recentValidations && recentValidations.length > 0) {
          console.log(`✅ ${recentValidations.length} photos récentes trouvées (fallback)`);
          const formattedRecent = recentValidations.map(validation => ({
            photo_url: validation.photo_url,
            created_at: validation.checkin_timestamp,
            location_name: validation.checkin_location_name,
            lat: validation.checkin_lat,
            lon: validation.checkin_lng,
            user_id: validation.user_id,
            validation_note: validation.validation_notes || validation.validation_note || null,
            validation_notes: validation.validation_notes || validation.validation_note || null,
            note: validation.validation_notes || validation.validation_note || null,
            isFallback: true
          }));
          
          photos = summarizePhotos(formattedRecent);
        } else {
          // Fallback option 3: Chercher dans les checkins du mois courant
          console.log('⚠️ Aucun résultat presence_validations, recherche dans les checkins du mois...');
          photos = summarizePhotos(checkinsData || []);

          // Fallback option 2: si toujours vide, chercher 1-2 photos des mois antérieurs
          if (!Array.isArray(photos) || photos.length === 0) {
            console.log('⚠️ Aucune photo checkins du mois, recherche des photos checkins des mois antérieurs...');
            const { data: olderCheckins, error: olderCheckinsError } = await supabaseClient
              .from('checkins')
              .select('id, user_id, created_at, photo_url, lat, lon, address, notes')
              .eq('user_id', targetAgentId)
              .lt('created_at', monthContext.startIso)
              .not('photo_url', 'is', null)
              .not('photo_url', 'eq', '')
              .order('created_at', { ascending: false })
              .limit(20);

            if (!olderCheckinsError && olderCheckins && olderCheckins.length > 0) {
              const formattedOlderCheckins = olderCheckins.map((checkin) => ({
                ...checkin,
                note: checkin.notes || 'Photo de terrain',
                isFallback: true
              }));
              photos = summarizePhotos(formattedOlderCheckins);
            } else {
              console.log('ℹ️ Aucune photo trouvée dans les checkins des mois antérieurs.');
            }
          }

          // Fallback additionnel: photos provenant des présences du mois courant
          if (!Array.isArray(photos) || photos.length === 0) {
            console.log('⚠️ Recherche additionnelle dans presences (mois courant)...');
            const { data: presencesPhotosCurrentMonth, error: presencesCurrentMonthError } = await supabaseClient
              .from('presences')
              .select('id, user_id, created_at, photo_url, location_name, location_lat, location_lng, notes')
              .eq('user_id', targetAgentId)
              .gte('created_at', monthContext.startIso)
              .lte('created_at', monthContext.endIso)
              .not('photo_url', 'is', null)
              .not('photo_url', 'eq', '')
              .order('created_at', { ascending: false })
              .limit(20);

            if (!presencesCurrentMonthError && presencesPhotosCurrentMonth && presencesPhotosCurrentMonth.length > 0) {
              const formattedPresencesCurrentMonth = presencesPhotosCurrentMonth.map((presence) => ({
                photo_url: presence.photo_url,
                created_at: presence.created_at,
                location_name: presence.location_name,
                lat: presence.location_lat,
                lon: presence.location_lng,
                user_id: presence.user_id,
                note: presence.notes || 'Photo de présence',
                isFallback: true
              }));
              photos = summarizePhotos(formattedPresencesCurrentMonth);
            }
          }

          // Dernier fallback: photos de présences des mois antérieurs
          if (!Array.isArray(photos) || photos.length === 0) {
            console.log('⚠️ Recherche additionnelle dans presences (mois antérieurs)...');
            const { data: presencesPhotos, error: presencesError } = await supabaseClient
              .from('presences')
              .select('id, user_id, created_at, photo_url, location_name, location_lat, location_lng, notes')
              .eq('user_id', targetAgentId)
              .lt('created_at', monthContext.startIso)
              .not('photo_url', 'is', null)
              .not('photo_url', 'eq', '')
              .order('created_at', { ascending: false })
              .limit(20);

            if (!presencesError && presencesPhotos && presencesPhotos.length > 0) {
              const formattedPresences = presencesPhotos.map((presence) => ({
                photo_url: presence.photo_url,
                created_at: presence.created_at,
                location_name: presence.location_name,
                lat: presence.location_lat,
                lon: presence.location_lng,
                user_id: presence.user_id,
                note: presence.notes || 'Photo de présence',
                isFallback: true
              }));
              photos = summarizePhotos(formattedPresences);
            }
          }
        }
      }
      }
    } catch (error) {
      console.error('Erreur lors de la recherche des photos:', error);
      // Fallback final
      photos = summarizePhotos(checkinsData || []);
    }

    if (!isSynthesis) {
      photos = selectMonthlyPhotos(photos, monthContext, 2);
    }

    try {
      sanitizedAgent = sanitizeAgent(agent);
    } catch (error) {
      console.warn('Erreur lors de la sanitization de l\'agent:', error.message || error);
      sanitizedAgent = {
        id: targetAgentId,
        name: agent?.name || agent?.first_name || `Agent ${targetAgentId}`,
        email: agent?.email || null,
        role: agent?.role || 'agent'
      };
    }

    try {
      suggestions = isSynthesis
        ? []
        : buildSuggestions({ presence, activities, objectives, photos });
    } catch (error) {
      console.warn('Erreur lors de la génération des suggestions:', error.message || error);
      suggestions = isSynthesis
        ? []
        : ['Poursuivre sur cette dynamique et documenter chaque mission avec le même niveau de rigueur.'];
    }

    // ===== SYSTÈME DE BENCHMARKING INTELLIGENT =====
    let benchmarkData = null;
    let benchmarkRecommendations = [];
    let actionPlan = null;

    if (!isSynthesis) try {
      // Récupérer les données de tous les agents pour le benchmarking
      console.log('📊 Récupération des données pour benchmarking...');
      const { data: allAgentsMonthlyData, error: benchmarkError } = await supabaseClient
        .from('report_presence_view')
        .select('*')
        .eq('month', monthContext.value);

      if (!benchmarkError && allAgentsMonthlyData && allAgentsMonthlyData.length > 0) {
        console.log(`✅ Données benchmarking récupérées pour ${allAgentsMonthlyData.length} agents`);
        
        // Préparer les données de l'agent actuel
        const currentAgentData = {
          presenceRate: presence.presenceRate || 0,
          fieldTimeHours: presence.fieldTimeHours || 0,
          efficiencyHours: activities?.total > 0 ? (presence.fieldTimeHours || 0) / activities.total : 0,
          compositeScore: 0 // Sera calculé plus tard
        };

        // Calculer le score composite (moyenne pondérée)
        const weights = { presence: 0.3, fieldTime: 0.3, efficiency: 0.4 };
        currentAgentData.compositeScore = 
          (currentAgentData.presenceRate * weights.presence) +
          (Math.min(currentAgentData.fieldTimeHours * 5, 100) * weights.fieldTime) + // Normaliser sur 100
          (Math.min(currentAgentData.efficiencyHours * 25, 100) * weights.efficiency); // Normaliser sur 100

        // Préparer les données de tous les agents
        const allAgentsData = allAgentsMonthlyData.map(agent => ({
          presenceRate: agent.presence_rate || 0,
          fieldTimeHours: agent.field_time_hours || 0,
          efficiencyHours: agent.activities_total > 0 ? (agent.field_time_hours || 0) / agent.activities_total : 0,
          compositeScore: 0
        }));

        // Calculer les scores composites pour tous les agents
        allAgentsData.forEach(agent => {
          agent.compositeScore = 
            (agent.presenceRate * weights.presence) +
            (Math.min(agent.fieldTimeHours * 5, 100) * weights.fieldTime) +
            (Math.min(agent.efficiencyHours * 25, 100) * weights.efficiency);
        });

        // Calculer les benchmarks
        benchmarkData = calculateAgentBenchmark(currentAgentData, allAgentsData);
        
        // Générer les recommandations basées sur le benchmarking
        benchmarkRecommendations = generateBenchmarkRecommendations(benchmarkData, sanitizedAgent.name);
        
        // Générer le plan d'action personnalisé
        actionPlan = generatePersonalizedActionPlan(benchmarkData, sanitizedAgent.name, monthContext.label);

        console.log('🎯 Benchmarking calculé:', {
          agentName: sanitizedAgent.name,
          compositePercentile: benchmarkData.composite.percentile,
          recommendationsCount: benchmarkRecommendations.length,
          objectivesCount: actionPlan.objectives.length
        });

      } else {
        console.warn('⚠️ Impossible de récupérer les données de benchmarking:', benchmarkError?.message);
      }
    } catch (error) {
      console.warn('❌ Erreur lors du calcul du benchmarking:', error.message || error);
    }

    try {
      fallbackSummary = isSynthesis
        ? ''
        : buildFallbackSummary({ agent: sanitizedAgent, month: monthContext }, presence, activities);
    } catch (error) {
      console.warn('Erreur lors de la génération du résumé de secours:', error.message || error);
      fallbackSummary = isSynthesis
        ? ''
        : `${sanitizedAgent?.name || 'Agent'} — Synthèse ${monthContext.label}.`;
    }

    const aiPayload = {
      agent: sanitizedAgent,
      month: { label: monthContext.label, value: monthContext.value },
      presence: {
        presenceRate: presence.presenceRate,
        totalCheckins: presence.totalCheckins,
        workedDays: presence.workedDays,
        workingDays: presence.workingDays,
        permissionDays: presence.permissionDays || 0,
        permissionDetails: permissionsData.details
      },
      keyObjectives: objectives.slice(0, 5),
      highlightedActivities: activities.list.slice(0, 8),
      topLocations: locations.slice(0, 5),
      photoEvidence: photos.slice(0, 2)
    };

    let aiSummary;
    if (includeAiSummary) {
      try {
        aiSummary = await maybeGenerateAiSummary({ geminiApiKey, geminiModel, payload: aiPayload });
      } catch (error) {
        // En cas d'erreur inattendue, continuer sans l'analyse IA
        console.error('Erreur inattendue lors de la génération de l\'analyse IA:', error);
        aiSummary = {
          text: null,
          status: 'error',
          model: GEMINI_MODEL || 'gemini-1.5-flash',
          error: error.message || 'Erreur inattendue lors de la génération de l\'analyse IA'
        };
      }
    } else {
      aiSummary = { text: null, status: 'disabled', model: GEMINI_MODEL };
    }

    // Log de diagnostic avant le retour
    console.log('Rapport mensuel généré avec succès:', {
      agentId: targetAgentId,
      agentName: sanitizedAgent?.name,
      month: monthContext.value,
      checkinsCount: checkinsData?.length || 0,
      planificationsCount: planificationsData?.length || 0,
      goalsCount: goalsData?.length || 0,
      presenceRate: presence?.presenceRate,
      activitiesTotal: activities?.total || 0,
      permissionDays: presence?.permissionDays || 0,
      permissionDetailsCount: permissionsData?.details?.length || 0,
      permissionDetails: permissionsData?.details,
      fieldTimeHours: presence?.fieldTimeHours,
      avgFieldTimePerDay: presence?.avgFieldTimePerDay,
      missionsCount: presence?.missionsCount
    });

    return {
      success: true,
      meta: {
        agent: sanitizedAgent,
        month: {
          value: monthContext.value,
          label: monthContext.label,
          start: monthContext.startIso,
          end: monthContext.endIso
        }
      },
      objectives,
      presence,
      activities,
      locations,
      photos,
      fieldPhoto,
      fieldPhotos,
      projectRanking,
      fieldTimeHours: presence.fieldTimeHours || 0,
      dailyMissions: presence.dailyMissions || [],  // Nouveau : détail quotidien
      comments: {
        aiSummary: aiSummary.text,
        aiSummaryStatus: aiSummary.status,
        aiModel: aiSummary.model,
        aiSummaryError: aiSummary.error || aiSummary.aiSummaryError,
        fallbackSummary,
        suggestions,
        benchmarkRecommendations,
        actionPlan
      },
      benchmarking: {
        data: benchmarkData,
        recommendations: benchmarkRecommendations,
        actionPlan: actionPlan
      },
      dataSources: {
        goals: goalsData?.length || 0,
        checkins: checkinsData?.length || 0,
        planifications: planificationsData?.length || 0,
        missions: missionsData?.length || 0
      }
    };
  } catch (error) {
    // Gestion d'erreur globale pour éviter que toute erreur non gérée fasse planter le serveur
    console.error('Erreur globale dans buildAgentMonthlyReport:', {
      message: error.message,
      stack: error.stack,
      name: error.name,
      statusCode: error.statusCode,
      agentId,
      monthValue
    });

    // Si c'est déjà une erreur HTTP, la relancer
    if (error.statusCode) {
      throw error;
    }

    // Sinon, créer une erreur HTTP 500
    throw createHttpError(500, error.message || 'Erreur lors de la génération du rapport mensuel');
  }
}

/**
 * Ligne de synthèse globale (alignée sur web/synthese-globale.html).
 * @param {object} report - Réponse complète de buildAgentMonthlyReport
 */
function synthesisRowFromMonthlyReport(report) {
  if (!report || report.success === false) return null;

  const agent = report.meta?.agent || {};
  const presence = report.presence || report.meta?.presence || {};
  const activities = report.activities || report.meta?.activities || {};

  const denomProfile = resolveExpectedDaysPerMonth(agent?.expected_days_per_month);

  let workedDays = 0;
  let workingDays = denomProfile;
  let presenceRate = 0;
  let fieldTimeHours = 0;
  let missionsCount = 0;
  let permissionDays = 0;

  const currentAgentId = String(agent.id != null ? agent.id : '');
  if (report.projectRanking && Array.isArray(report.projectRanking)) {
    const agentRankingEntry = report.projectRanking.find(
      (entry) => String(entry.agentId || entry.agent_id || entry.id) === currentAgentId
    );
    if (agentRankingEntry) {
      workedDays = Number(
        agentRankingEntry.workedDays ||
          agentRankingEntry.attendanceDays ||
          agentRankingEntry.presenceDays ||
          0
      );
      workingDays = Number(agentRankingEntry.workingDays || agentRankingEntry.totalWorkingDays || denomProfile);
      presenceRate = Number(agentRankingEntry.presenceRate || agentRankingEntry.presence_rate || 0);
      fieldTimeHours = Number(agentRankingEntry.fieldTimeHours || agentRankingEntry.field_time_hours || 0);
      missionsCount = Number(
        agentRankingEntry.missionsCount ||
          agentRankingEntry.missions_count ||
          agentRankingEntry.completedMissionsCount ||
          0
      );
    }
  }

  if (workedDays === 0 || presenceRate === 0) {
    const reportWorkedDays = Number(
      presence.workedDays != null && presence.workedDays !== ''
        ? presence.workedDays
        : presence.attendanceDays != null && presence.attendanceDays !== ''
          ? presence.attendanceDays
          : 0
    );
    const reportWorkingDays = Number(presence.workingDays || presence.totalWorkingDays || denomProfile);
    const reportPresenceRate = Number(presence.presenceRate || 0);

    if (reportWorkedDays > workedDays) {
      workedDays = reportWorkedDays;
    }
    if (reportWorkingDays > 0) {
      workingDays = reportWorkingDays;
    }
    if (reportPresenceRate > 0) {
      presenceRate = reportPresenceRate;
    }

    if (presenceRate === 0 && workingDays > 0 && workedDays > 0) {
      presenceRate = Math.round((workedDays / workingDays) * 1000) / 10;
    }
  }

  permissionDays = Number(presence.permissionDays || 0);

  if (fieldTimeHours === 0) {
    fieldTimeHours = Number(presence.fieldTimeHours || presence.fieldTime || 0);
  }
  if (missionsCount === 0) {
    missionsCount = Number(presence.missionsCount || presence.missions_count || 0);
  }

  // Colonne « jours attendus » : profil (défaut 20). Taux réel = jours présents / jours attendus (peut dépasser 100 %).
  workingDays = denomProfile;
  if (denomProfile > 0 && Number.isFinite(workedDays)) {
    presenceRate = Math.round((workedDays / denomProfile) * 1000) / 10;
  }

  const tepRate = Number(
    activities.performance?.executionRate || activities.tep || activities.performance?.tep || 0
  );
  const plannedTotal = Number(activities.total || 0);
  const realizedTotal = Number(activities.performance?.realized || activities.realized || 0);
  const partiallyRealizedTotal = Number(
    activities.performance?.partiallyRealized || activities.partiallyRealized || activities.partially_realized || 0
  );
  const inProgressTotal = Number(
    activities.performance?.inProgress || activities.inProgress || activities.in_progress || 0
  );
  const notRealizedTotal = Math.max(0, plannedTotal - (realizedTotal + partiallyRealizedTotal + inProgressTotal));

  let avgHoursPerMissionPerDay = 0;
  if (missionsCount > 0) {
    avgHoursPerMissionPerDay = fieldTimeHours / missionsCount;
  }

  // Score = 70% Présence + 15% TEP + 15% Terrain
  // Terrain normalisé comme sur agent-dashboard:
  // fieldTimeRate = min((fieldTimeHours / (8h * workingDays)) * 100, 100)
  const maxFieldTime = 8 * workingDays;
  const fieldTimeScore = maxFieldTime > 0
    ? Math.min((fieldTimeHours / maxFieldTime) * 100, 100)
    : 0;

  const compositeScore = Math.round(
    ((presenceRate * 0.70) + (tepRate * 0.15) + (fieldTimeScore * 0.15)) * 10
  ) / 10;

  return {
    agentId: agent.id,
    agentName:
      agent.name || `${agent.first_name || ''} ${agent.last_name || ''}`.trim() || agent.email,
    email: agent.email,
    project: agent.project_name || agent.project,
    presenceRate,
    workedDays,
    totalDays: workingDays,
    permissionDays,
    fieldTimeHours,
    missionsCount,
    avgHoursPerMissionPerDay,
    plannedTotal,
    realizedTotal,
    partiallyRealizedTotal,
    inProgressTotal,
    notRealizedTotal,
    tepRate,
    compositeScore,
    rank: null,
    error: false
  };
}

function synthesisErrorRow(agent) {
  return {
    agentId: agent.id,
    agentName: agent.name || `${agent.first_name || ''} ${agent.last_name || ''}`.trim() || agent.email,
    email: agent.email,
    project: agent.project_name || agent.project,
    presenceRate: 0,
    workedDays: 0,
    totalDays: resolveExpectedDaysPerMonth(agent?.expected_days_per_month),
    permissionDays: 0,
    fieldTimeHours: 0,
    missionsCount: 0,
    avgHoursPerMissionPerDay: 0,
    plannedTotal: 0,
    realizedTotal: 0,
    partiallyRealizedTotal: 0,
    inProgressTotal: 0,
    notRealizedTotal: 0,
    tepRate: 0,
    compositeScore: 0,
    rank: null,
    error: true
  };
}

/**
 * Exécute une fonction async sur chaque élément avec au plus `limit` appels simultanés.
 */
async function mapWithConcurrency(items, limit, fn) {
  const arr = Array.isArray(items) ? items : [];
  if (arr.length === 0) return [];
  const results = new Array(arr.length);
  let next = 0;
  const cap = Math.max(1, Math.min(Number(limit) || 4, arr.length));
  async function worker() {
    while (true) {
      const i = next++;
      if (i >= arr.length) return;
      results[i] = await fn(arr[i], i);
    }
  }
  await Promise.all(Array.from({ length: cap }, () => worker()));
  return results;
}

module.exports = {
  buildAgentMonthlyReport,
  buildProjectRanking,
  synthesisRowFromMonthlyReport,
  synthesisErrorRow,
  mapWithConcurrency,
  countPresentDaysPerUserFromReportView
};

