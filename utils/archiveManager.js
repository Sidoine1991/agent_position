/**
 * Module de gestion d'archivage pour l'API
 * Permet d'exécuter les opérations d'archivage avec suivi de progression
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

// Stockage des états de progression (en mémoire, pour le développement)
// En production, utilisez Redis ou une base de données
const progressStore = new Map();

// Initialiser le client Supabase
let supabaseClient = null;
if (supabaseUrl && supabaseKey) {
  supabaseClient = createClient(supabaseUrl, supabaseKey);
}

/**
 * Crée une archive avec suivi de progression
 */
async function createArchiveWithProgress(archiveName = null, filters = null) {
  const jobId = `archive_${Date.now()}`;
  const progress = {
    jobId,
    status: 'running',
    currentStep: 'initialization',
    progress: 0,
    totalSteps: 0,
    currentStepName: '',
    completedSteps: [],
    errors: [],
    archivePath: null,
    startTime: new Date().toISOString(),
    endTime: null,
    details: {},
    filters: filters
  };
  
  progressStore.set(jobId, progress);
  
  // Si des filtres sont spécifiés, utiliser la sauvegarde avec filtres
  if (filters && (filters.dateFrom || filters.dateTo || filters.tables || filters.userId)) {
    executeFilteredArchiveAsync(jobId, archiveName, filters, progress);
  } else {
    // Sinon, utiliser le script standard
    executeArchiveAsync(jobId, archiveName, progress);
  }
  
  return jobId;
}

/**
 * Exécute l'archivage avec filtres de manière asynchrone
 */
async function executeFilteredArchiveAsync(jobId, archiveName, filters, progress) {
  try {
    progress.currentStepName = 'Début de l\'archivage avec filtres...';
    progressStore.set(jobId, progress);
    
    // Détecter les tables à sauvegarder
    const tables = filters.tables || await detectAllTables();
    progress.totalSteps = tables.length;
    progressStore.set(jobId, progress);
    
    const archiveDir = path.join(__dirname, '..', 'archives');
    if (!fs.existsSync(archiveDir)) {
      fs.mkdirSync(archiveDir, { recursive: true });
    }
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('.')[0];
    const archiveFileName = archiveName 
      ? `${archiveName.replace(/\.json$/, '')}_${timestamp}.json`
      : `archive_filtered_${timestamp}.json`;
    const archivePath = path.join(archiveDir, archiveFileName);
    
    const archive = {
      metadata: {
        created_at: new Date().toISOString(),
        supabase_url: supabaseUrl.replace(/\/$/, ''),
        version: '2.0.0',
        description: 'Archive filtrée de la base de données Presence CCR-B',
        tables_count: tables.length,
        archive_type: 'filtered_backup',
        filters: filters
      },
      tables: {},
      statistics: {}
    };
    
    let successCount = 0;
    let totalRecords = 0;
    
    for (let i = 0; i < tables.length; i++) {
      const table = tables[i];
      progress.currentStep = `backup_${table}`;
      progress.currentStepName = `Sauvegarde de ${table}...`;
      progress.progress = Math.floor((i / tables.length) * 90);
      progressStore.set(jobId, progress);
      
      try {
        const data = await backupTableWithFilters(table, filters);
        if (data !== null) {
          archive.tables[table] = data;
          archive.statistics[table] = {
            record_count: data.length
          };
          successCount++;
          totalRecords += data.length;
        }
      } catch (error) {
        progress.errors.push(`Erreur lors de la sauvegarde de ${table}: ${error.message}`);
        progressStore.set(jobId, progress);
      }
    }
    
    archive.metadata.total_records = totalRecords;
    archive.metadata.total_tables_backed_up = successCount;
    
    fs.writeFileSync(archivePath, JSON.stringify(archive, null, 2), 'utf8');
    
    progress.status = 'completed';
    progress.progress = 100;
    progress.archivePath = archivePath;
    progress.endTime = new Date().toISOString();
    progressStore.set(jobId, progress);
    
  } catch (error) {
    progress.status = 'failed';
    progress.errors.push(error.message);
    progress.endTime = new Date().toISOString();
    progressStore.set(jobId, progress);
  }
}

/**
 * Sauvegarde une table avec filtres
 */
async function backupTableWithFilters(tableName, filters) {
  if (!supabaseClient) {
    throw new Error('Client Supabase non initialisé');
  }
  
  try {
    let query = supabaseClient.from(tableName).select('*');
    
    // Appliquer les filtres de date
    if (filters.dateFrom) {
      const dateFrom = new Date(filters.dateFrom);
      query = query.gte('created_at', dateFrom.toISOString());
    }
    
    if (filters.dateTo) {
      const dateTo = new Date(filters.dateTo);
      query = query.lte('created_at', dateTo.toISOString());
    }
    
    // Filtrer par user_id si spécifié
    if (filters.userId) {
      query = query.eq('user_id', filters.userId);
    }
    
    // Filtrer par agent_id si spécifié
    if (filters.agentId) {
      query = query.eq('agent_id', filters.agentId);
    }
    
    const { data, error } = await query;
    
    if (error) {
      if (error.code === 'PGRST116' || error.message.includes('does not exist')) {
        return null; // Table n'existe pas
      }
      throw error;
    }
    
    return data || [];
  } catch (error) {
    console.error(`Erreur lors de la sauvegarde de ${tableName}:`, error);
    throw error;
  }
}

/**
 * Détecte toutes les tables
 */
async function detectAllTables() {
  if (!supabaseClient) {
    return [
      'users', 'profiles', 'missions', 'checkins', 'presences',
      'planifications', 'permissions', 'checkin_validations',
      'projects', 'user_projects', 'departements', 'communes', 'villages',
      'app_settings', 'weekly_planning_summary', 'absences', 'reports'
    ];
  }
  
  const knownTables = [
    'users', 'profiles', 'missions', 'checkins', 'presences',
    'planifications', 'permissions', 'checkin_validations',
    'projects', 'user_projects', 'departements', 'communes', 'villages',
    'app_settings', 'weekly_planning_summary', 'absences', 'reports'
  ];
  
  const existingTables = [];
  for (const table of knownTables) {
    try {
      const { error } = await supabaseClient.from(table).select('*').limit(1);
      if (!error) {
        existingTables.push(table);
      }
    } catch (e) {
      // Table n'existe pas
    }
  }
  
  return existingTables;
}

/**
 * Exécute l'archivage de manière asynchrone
 */
function executeArchiveAsync(jobId, archiveName, progress) {
  const scriptPath = path.join(__dirname, '..', 'archive_supabase.js');
  const args = archiveName ? ['create', archiveName] : ['create'];
  
  const child = spawn('node', [scriptPath, ...args], {
    cwd: path.join(__dirname, '..'),
    stdio: ['pipe', 'pipe', 'pipe']
  });
  
  let output = '';
  let errorOutput = '';
  
  child.stdout.on('data', (data) => {
    output += data.toString();
    updateProgressFromOutput(jobId, data.toString());
  });
  
  child.stderr.on('data', (data) => {
    errorOutput += data.toString();
    const error = data.toString();
    const currentProgress = progressStore.get(jobId);
    if (currentProgress) {
      currentProgress.errors.push(error);
      progressStore.set(jobId, currentProgress);
    }
  });
  
  child.on('close', (code) => {
    const currentProgress = progressStore.get(jobId);
    if (currentProgress) {
      if (code === 0) {
        currentProgress.status = 'completed';
        currentProgress.progress = 100;
        currentProgress.endTime = new Date().toISOString();
        
        const archiveDir = path.join(__dirname, '..', 'archives');
        if (fs.existsSync(archiveDir)) {
          const files = fs.readdirSync(archiveDir)
            .filter(f => f.startsWith('archive_') && f.endsWith('.json'))
            .sort()
            .reverse();
          if (files.length > 0) {
            currentProgress.archivePath = path.join(archiveDir, files[0]);
          }
        }
      } else {
        currentProgress.status = 'failed';
        currentProgress.errors.push(`Process exited with code ${code}`);
      }
      progressStore.set(jobId, currentProgress);
    }
  });
}

/**
 * Met à jour la progression à partir de la sortie du script
 */
function updateProgressFromOutput(jobId, output) {
  const progress = progressStore.get(jobId);
  if (!progress) return;
  
  const lines = output.split('\n');
  
  for (const line of lines) {
    if (line.includes('Sauvegarde de la table:')) {
      const tableMatch = line.match(/table:\s*(\w+)/);
      if (tableMatch) {
        progress.currentStepName = `Sauvegarde de ${tableMatch[1]}`;
        progress.currentStep = `backup_${tableMatch[1]}`;
        progressStore.set(jobId, progress);
      }
    }
    
    if (line.includes('enregistrements sauvegardés')) {
      const countMatch = line.match(/(\d+)\s+enregistrements/);
      if (countMatch) {
        progress.details[progress.currentStep] = {
          records: parseInt(countMatch[1]),
          timestamp: new Date().toISOString()
        };
        progressStore.set(jobId, progress);
      }
    }
    
    if (line.includes('Archive créée avec succès')) {
      progress.currentStep = 'completed';
      progress.progress = 95;
      progressStore.set(jobId, progress);
    }
  }
}

/**
 * Supprime des données avec filtres
 */
async function deleteDataWithFilters(filters) {
  if (!supabaseClient) {
    throw new Error('Client Supabase non initialisé');
  }
  
  const results = {};
  const tables = filters.tables || await detectAllTables();
  
  for (const table of tables) {
    try {
      let query = supabaseClient.from(table).delete();
      
      // Appliquer les filtres
      if (filters.dateFrom) {
        const dateFrom = new Date(filters.dateFrom);
        query = query.gte('created_at', dateFrom.toISOString());
      }
      
      if (filters.dateTo) {
        const dateTo = new Date(filters.dateTo);
        query = query.lte('created_at', dateTo.toISOString());
      }
      
      if (filters.userId) {
        query = query.eq('user_id', filters.userId);
      }
      
      if (filters.agentId) {
        query = query.eq('agent_id', filters.agentId);
      }
      
      // Compter d'abord les enregistrements à supprimer
      let countQuery = supabaseClient.from(table).select('*', { count: 'exact', head: true });
      
      if (filters.dateFrom) {
        const dateFrom = new Date(filters.dateFrom);
        countQuery = countQuery.gte('created_at', dateFrom.toISOString());
      }
      
      if (filters.dateTo) {
        const dateTo = new Date(filters.dateTo);
        countQuery = countQuery.lte('created_at', dateTo.toISOString());
      }
      
      if (filters.userId) {
        countQuery = countQuery.eq('user_id', filters.userId);
      }
      
      if (filters.agentId) {
        countQuery = countQuery.eq('agent_id', filters.agentId);
      }
      
      const { count } = await countQuery;
      
      // Supprimer les enregistrements
      const { error, data } = await query;
      
      if (error) {
        results[table] = { success: false, error: error.message, deleted: 0 };
      } else {
        results[table] = { success: true, deleted: count || 0 };
      }
    } catch (error) {
      results[table] = { success: false, error: error.message, deleted: 0 };
    }
  }
  
  return results;
}

/**
 * Restaure une archive avec suivi de progression
 */
async function restoreArchiveWithProgress(archivePath, options = {}) {
  // Résoudre le chemin si c'est un chemin relatif
  const resolvedPath = archivePath.startsWith('/') || archivePath.match(/^[A-Z]:/) 
    ? archivePath 
    : path.join(__dirname, '..', archivePath);
  
  const jobId = `restore_${Date.now()}`;
  const progress = {
    jobId,
    status: 'running',
    currentStep: 'initialization',
    progress: 0,
    totalSteps: 0,
    currentStepName: 'Initialisation...',
    completedSteps: [],
    errors: [],
    archivePath: resolvedPath,
    startTime: new Date().toISOString(),
    endTime: null,
    details: {}
  };
  
  progressStore.set(jobId, progress);
  
  // Exécuter la restauration en arrière-plan
  executeRestoreAsync(jobId, resolvedPath, options, progress);
  
  return jobId;
}

/**
 * Exécute la restauration de manière asynchrone
 */
function executeRestoreAsync(jobId, archivePath, options, progress) {
  const scriptPath = path.join(__dirname, '..', 'import_archive.js');
  // Utiliser le chemin absolu pour éviter les problèmes
  const args = ['restore', path.resolve(archivePath)];
  
  if (options.noConfirm) {
    args.push('--no-confirm');
  }
  if (options.noClear) {
    args.push('--no-clear');
  }
  
  const child = spawn('node', [scriptPath, ...args], {
    cwd: path.join(__dirname, '..'),
    stdio: ['pipe', 'pipe', 'pipe']
  });
  
  let output = '';
  let errorOutput = '';
  
  child.stdout.on('data', (data) => {
    output += data.toString();
    updateRestoreProgressFromOutput(jobId, data.toString());
  });
  
  child.stderr.on('data', (data) => {
    errorOutput += data.toString();
    const currentProgress = progressStore.get(jobId);
    if (currentProgress) {
      currentProgress.errors.push(data.toString());
      progressStore.set(jobId, currentProgress);
    }
  });
  
  child.on('close', (code) => {
    const currentProgress = progressStore.get(jobId);
    if (currentProgress) {
      if (code === 0) {
        currentProgress.status = 'completed';
        currentProgress.progress = 100;
        currentProgress.endTime = new Date().toISOString();
      } else {
        currentProgress.status = 'failed';
        currentProgress.errors.push(`Process exited with code ${code}`);
      }
      progressStore.set(jobId, currentProgress);
    }
  });
}

/**
 * Met à jour la progression de restauration
 */
function updateRestoreProgressFromOutput(jobId, output) {
  const progress = progressStore.get(jobId);
  if (!progress) return;
  
  const lines = output.split('\n');
  
  for (const line of lines) {
    if (line.includes('Restauration de la table:')) {
      const tableMatch = line.match(/table:\s*(\w+)/);
      if (tableMatch) {
        progress.currentStepName = `Restauration de ${tableMatch[1]}`;
        progress.currentStep = `restore_${tableMatch[1]}`;
        progressStore.set(jobId, progress);
      }
    }
    
    if (line.includes('enregistrements restaurés')) {
      const countMatch = line.match(/(\d+)\s+enregistrements/);
      if (countMatch) {
        progress.details[progress.currentStep] = {
          records: parseInt(countMatch[1]),
          timestamp: new Date().toISOString()
        };
        progressStore.set(jobId, progress);
      }
    }
    
    if (line.includes('RESTAURATION TERMINÉE')) {
      progress.currentStep = 'completed';
      progress.progress = 95;
      progressStore.set(jobId, progress);
    }
  }
}

/**
 * Récupère l'état de progression d'un job
 */
function getProgress(jobId) {
  return progressStore.get(jobId) || null;
}

/**
 * Liste toutes les archives disponibles
 */
function listArchives() {
  const archiveDir = path.join(__dirname, '..', 'archives');
  
  if (!fs.existsSync(archiveDir)) {
    return [];
  }
  
  const files = fs.readdirSync(archiveDir)
    .filter(file => file.endsWith('.json') && file.startsWith('archive_'))
    .map(file => {
      const filePath = path.join(archiveDir, file);
      const stats = fs.statSync(filePath);
      
      let archiveInfo = null;
      try {
        const content = fs.readFileSync(filePath, 'utf8');
        const archive = JSON.parse(content);
        archiveInfo = {
          tables: Object.keys(archive.tables || {}).length,
          totalRecords: archive.metadata?.total_records || 0,
          createdAt: archive.metadata?.created_at,
          version: archive.metadata?.version,
          description: archive.metadata?.description,
          filters: archive.metadata?.filters
        };
      } catch (e) {
        // Ignorer les erreurs de parsing
      }
      
      return {
        name: file,
        path: filePath,
        relativePath: `archives/${file}`,
        size: stats.size,
        sizeMB: (stats.size / (1024 * 1024)).toFixed(2),
        date: stats.mtime,
        isLatest: file === 'latest_archive.json',
        info: archiveInfo
      };
    })
    .sort((a, b) => b.date - a.date);
  
  return files;
}

/**
 * Vérifie l'intégrité d'une archive
 */
function verifyArchive(archivePath) {
  try {
    // Résoudre le chemin si c'est un chemin relatif
    const resolvedPath = archivePath.startsWith('/') || archivePath.match(/^[A-Z]:/) 
      ? archivePath 
      : path.join(__dirname, '..', archivePath);
    
    if (!fs.existsSync(resolvedPath)) {
      return { valid: false, error: 'Fichier non trouvé' };
    }
    
    const content = fs.readFileSync(resolvedPath, 'utf8');
    const archive = JSON.parse(content);
    
    if (!archive.metadata || !archive.tables) {
      return { valid: false, error: 'Structure invalide' };
    }
    
    const tables = Object.keys(archive.tables);
    let validTables = 0;
    let totalRecords = 0;
    
    for (const table of tables) {
      const data = archive.tables[table];
      if (Array.isArray(data)) {
        validTables++;
        totalRecords += data.length;
      }
    }
    
    return {
      valid: true,
      tables: validTables,
      totalRecords,
      metadata: archive.metadata
    };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

/**
 * Nettoie les anciennes archives
 */
function cleanupArchives(keepCount = 5) {
  const archives = listArchives()
    .filter(a => !a.isLatest)
    .sort((a, b) => b.date - a.date);
  
  if (archives.length <= keepCount) {
    return { deleted: 0, kept: archives.length };
  }
  
  const toDelete = archives.slice(keepCount);
  let deletedCount = 0;
  let freedSpace = 0;
  
  toDelete.forEach(archive => {
    try {
      fs.unlinkSync(archive.path);
      deletedCount++;
      freedSpace += archive.size;
    } catch (error) {
      console.error(`Erreur lors de la suppression de ${archive.name}:`, error.message);
    }
  });
  
  return {
    deleted: deletedCount,
    kept: keepCount,
    freedSpaceMB: (freedSpace / (1024 * 1024)).toFixed(2)
  };
}

module.exports = {
  createArchiveWithProgress,
  restoreArchiveWithProgress,
  getProgress,
  listArchives,
  verifyArchive,
  cleanupArchives,
  deleteDataWithFilters,
  detectAllTables
};
