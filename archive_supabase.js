#!/usr/bin/env node

/**
 * Système d'Archivage Complet Supabase
 * 
 * Ce script permet de :
 * - Détecter automatiquement toutes les tables de la base de données
 * - Sauvegarder toutes les données en bloc
 * - Organiser les archives par date
 * - Créer des sauvegardes compressées
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Variables d\'environnement manquantes');
  console.error('Assurez-vous d\'avoir SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans votre .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Configuration
const ARCHIVE_DIR = path.join(__dirname, 'archives');
const MAX_BATCH_SIZE = 1000; // Nombre d'enregistrements par lot lors de la sauvegarde

// Créer le dossier d'archivage s'il n'existe pas
if (!fs.existsSync(ARCHIVE_DIR)) {
  fs.mkdirSync(ARCHIVE_DIR, { recursive: true });
}

/**
 * Détecte automatiquement toutes les tables de la base de données
 */
async function detectAllTables() {
  try {
    console.log('🔍 Détection des tables de la base de données...');
    
    // Utiliser la vue information_schema pour lister toutes les tables
    const { data, error } = await supabase.rpc('exec_sql', {
      query: `
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
        ORDER BY table_name;
      `
    }).catch(async () => {
      // Si la fonction RPC n'existe pas, utiliser une requête directe via PostgREST
      // On va essayer de lister les tables en testant les tables connues
      const knownTables = [
        'users', 'profiles', 'missions', 'checkins', 'presences', 
        'planifications', 'permissions', 'checkin_validations',
        'projects', 'user_projects', 'departements', 'communes', 'villages',
        'app_settings', 'weekly_planning_summary', 'absences', 'reports',
        'conversations', 'messages', 'emergency_alerts', 'enriched_reports'
      ];
      
      const existingTables = [];
      for (const table of knownTables) {
        try {
          const { error } = await supabase.from(table).select('*').limit(1);
          if (!error) {
            existingTables.push(table);
          }
        } catch (e) {
          // Table n'existe pas ou erreur d'accès
        }
      }
      return { data: existingTables.map(t => ({ table_name: t })), error: null };
    });

    if (error) {
      console.warn('⚠️  Impossible de détecter automatiquement les tables, utilisation de la liste par défaut');
      // Liste par défaut des tables principales
      return [
        'users', 'profiles', 'missions', 'checkins', 'presences',
        'planifications', 'permissions', 'checkin_validations',
        'projects', 'user_projects', 'departements', 'communes', 'villages',
        'app_settings', 'weekly_planning_summary', 'absences', 'reports'
      ];
    }

    const tables = data.map(row => row.table_name || row.tableName || row);
    console.log(`✅ ${tables.length} tables détectées`);
    return tables;
  } catch (err) {
    console.warn('⚠️  Erreur lors de la détection automatique:', err.message);
    console.log('📋 Utilisation de la liste par défaut des tables...');
    // Liste par défaut des tables principales
    return [
      'users', 'profiles', 'missions', 'checkins', 'presences',
      'planifications', 'permissions', 'checkin_validations',
      'projects', 'user_projects', 'departements', 'communes', 'villages',
      'app_settings', 'weekly_planning_summary', 'absences', 'reports'
    ];
  }
}

/**
 * Sauvegarde une table avec pagination pour gérer les grandes tables
 */
async function backupTable(tableName) {
  try {
    console.log(`📊 Sauvegarde de la table: ${tableName}`);
    
    let allData = [];
    let offset = 0;
    let hasMore = true;
    
    while (hasMore) {
      const { data, error, count } = await supabase
        .from(tableName)
        .select('*', { count: 'exact' })
        .range(offset, offset + MAX_BATCH_SIZE - 1);
      
      if (error) {
        // Si c'est une erreur de table inexistante, on l'ignore
        if (error.code === 'PGRST116' || error.message.includes('does not exist')) {
          console.log(`  ⚠️  Table ${tableName} n'existe pas ou n'est pas accessible`);
          return null;
        }
        console.error(`  ❌ Erreur lors de la sauvegarde de ${tableName}:`, error.message);
        return null;
      }
      
      if (data && data.length > 0) {
        allData = allData.concat(data);
        offset += MAX_BATCH_SIZE;
        console.log(`  📦 ${allData.length} enregistrements récupérés...`);
      } else {
        hasMore = false;
      }
      
      // Si on a récupéré moins que le batch size, on a fini
      if (!data || data.length < MAX_BATCH_SIZE) {
        hasMore = false;
      }
    }
    
    console.log(`  ✅ ${tableName}: ${allData.length} enregistrements sauvegardés`);
    return allData;
  } catch (err) {
    console.error(`  ❌ Exception lors de la sauvegarde de ${tableName}:`, err.message);
    return null;
  }
}

/**
 * Crée une archive complète de la base de données
 */
async function createArchive(options = {}) {
  try {
    const {
      includeMetadata = true,
      compress = false,
      customName = null
    } = options;

    console.log('🚀 Début de l\'archivage Supabase...');
    console.log('📅 Date:', new Date().toISOString());
    console.log('─'.repeat(60));
    
    // Détecter toutes les tables
    const tables = await detectAllTables();
    
    if (tables.length === 0) {
      console.error('❌ Aucune table trouvée dans la base de données');
      process.exit(1);
    }
    
    console.log(`\n📋 Tables à archiver (${tables.length}):`);
    tables.forEach((table, index) => {
      console.log(`  ${index + 1}. ${table}`);
    });
    console.log('');
    
    // Créer le nom du fichier d'archive
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    const timeStr = new Date().toISOString().replace(/[:.]/g, '-').split('.')[0];
    const archiveName = customName || `archive_${timeStr}`;
    const archiveFileName = `${archiveName}.json`;
    const archivePath = path.join(ARCHIVE_DIR, archiveFileName);
    
    // Structure de l'archive
    const archive = {
      metadata: {
        created_at: new Date().toISOString(),
        supabase_url: supabaseUrl.replace(/\/$/, ''),
        version: '2.0.0',
        description: 'Archive complète de la base de données Presence CCR-B',
        tables_count: tables.length,
        archive_type: 'full_backup'
      },
      tables: {},
      statistics: {}
    };
    
    // Sauvegarder chaque table
    const startTime = Date.now();
    let successCount = 0;
    let totalRecords = 0;
    
    for (const table of tables) {
      const tableStartTime = Date.now();
      const data = await backupTable(table);
      
      if (data !== null) {
        archive.tables[table] = data;
        archive.statistics[table] = {
          record_count: data.length,
          backup_duration_ms: Date.now() - tableStartTime
        };
        successCount++;
        totalRecords += data.length;
      }
    }
    
    const totalDuration = Date.now() - startTime;
    
    // Ajouter les statistiques globales
    archive.metadata.total_records = totalRecords;
    archive.metadata.total_tables_backed_up = successCount;
    archive.metadata.backup_duration_ms = totalDuration;
    archive.metadata.backup_duration_formatted = formatDuration(totalDuration);
    
    // Sauvegarder le fichier
    console.log('\n💾 Écriture de l\'archive...');
    fs.writeFileSync(archivePath, JSON.stringify(archive, null, 2), 'utf8');
    
    const fileSize = fs.statSync(archivePath).size;
    const fileSizeMB = (fileSize / (1024 * 1024)).toFixed(2);
    
    console.log('✅ Archive créée avec succès !');
    console.log(`📁 Fichier: ${archivePath}`);
    console.log(`📦 Taille: ${fileSizeMB} MB`);
    
    // Créer un lien symbolique vers la dernière archive
    const latestArchivePath = path.join(ARCHIVE_DIR, 'latest_archive.json');
    if (fs.existsSync(latestArchivePath)) {
      fs.unlinkSync(latestArchivePath);
    }
    fs.copyFileSync(archivePath, latestArchivePath);
    console.log(`🔗 Lien vers la dernière archive: ${latestArchivePath}`);
    
    // Afficher le résumé
    console.log('\n📊 Résumé de l\'archivage:');
    console.log('─'.repeat(60));
    console.log(`✅ Tables sauvegardées: ${successCount}/${tables.length}`);
    console.log(`📊 Total d'enregistrements: ${totalRecords.toLocaleString()}`);
    console.log(`⏱️  Durée totale: ${formatDuration(totalDuration)}`);
    console.log(`💾 Taille du fichier: ${fileSizeMB} MB`);
    
    console.log('\n📋 Détails par table:');
    Object.entries(archive.statistics).forEach(([table, stats]) => {
      console.log(`  - ${table}: ${stats.record_count.toLocaleString()} enregistrements (${formatDuration(stats.backup_duration_ms)})`);
    });
    
    // Créer un fichier de résumé texte
    const summaryPath = path.join(ARCHIVE_DIR, `archive_summary_${timeStr}.txt`);
    const summary = generateSummary(archive, archivePath, fileSizeMB);
    fs.writeFileSync(summaryPath, summary, 'utf8');
    console.log(`\n📄 Résumé détaillé: ${summaryPath}`);
    
    return {
      archivePath,
      summaryPath,
      archive,
      fileSize,
      fileSizeMB
    };
    
  } catch (error) {
    console.error('❌ Erreur lors de l\'archivage:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

/**
 * Génère un résumé textuel de l'archive
 */
function generateSummary(archive, archivePath, fileSizeMB) {
  const lines = [
    '═'.repeat(60),
    'ARCHIVE COMPLÈTE DE LA BASE DE DONNÉES PRESENCE CCR-B',
    '═'.repeat(60),
    '',
    `Date de création: ${archive.metadata.created_at}`,
    `URL Supabase: ${archive.metadata.supabase_url}`,
    `Version de l'archive: ${archive.metadata.version}`,
    '',
    '─'.repeat(60),
    'STATISTIQUES GLOBALES',
    '─'.repeat(60),
    `Tables sauvegardées: ${archive.metadata.total_tables_backed_up}`,
    `Total d'enregistrements: ${archive.metadata.total_records.toLocaleString()}`,
    `Durée de l'archivage: ${archive.metadata.backup_duration_formatted}`,
    `Taille du fichier: ${fileSizeMB} MB`,
    '',
    '─'.repeat(60),
    'DÉTAILS PAR TABLE',
    '─'.repeat(60),
    ''
  ];
  
  Object.entries(archive.statistics).forEach(([table, stats]) => {
    lines.push(`${table}:`);
    lines.push(`  - Enregistrements: ${stats.record_count.toLocaleString()}`);
    lines.push(`  - Durée: ${formatDuration(stats.backup_duration_ms)}`);
    lines.push('');
  });
  
  lines.push('─'.repeat(60));
  lines.push(`Fichier d'archive: ${archivePath}`);
  lines.push('─'.repeat(60));
  
  return lines.join('\n');
}

/**
 * Formate une durée en millisecondes en format lisible
 */
function formatDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  
  if (hours > 0) {
    return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  } else {
    return `${seconds}s`;
  }
}

// Gestion des arguments de ligne de commande
const args = process.argv.slice(2);

if (args.length === 0 || args[0] === 'create') {
  const options = {};
  if (args[1]) {
    options.customName = args[1].replace(/\.json$/, '');
  }
  createArchive(options);
} else if (args[0] === 'help' || args[0] === '--help' || args[0] === '-h') {
  console.log(`
📦 Système d'Archivage Supabase - Presence CCR-B

Usage:
  node archive_supabase.js [command] [options]

Commandes:
  create [nom]     Créer une nouvelle archive (optionnel: nom personnalisé)
  help             Afficher cette aide

Exemples:
  node archive_supabase.js create
  node archive_supabase.js create backup_2024_janvier
  node archive_supabase.js help

Le fichier d'archive sera créé dans le dossier: ${ARCHIVE_DIR}
  `);
} else {
  console.error('❌ Commande non reconnue. Utilisez "help" pour voir les commandes disponibles.');
  process.exit(1);
}

