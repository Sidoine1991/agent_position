#!/usr/bin/env node

/**
 * Système d'Import/Restauration d'Archive Supabase
 * 
 * Ce script permet de :
 * - Importer une archive complète dans Supabase
 * - Restaurer toutes les données dans les tables
 * - Gérer les conflits et les dépendances
 * - Vérifier l'intégrité des données
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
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
const MAX_BATCH_SIZE = 100; // Nombre d'enregistrements par lot lors de l'insertion
const CONFIRM_REQUIRED = true; // Demander confirmation avant restauration

/**
 * Crée une interface readline pour les questions
 */
function createReadlineInterface() {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
}

/**
 * Pose une question à l'utilisateur
 */
function askQuestion(rl, question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer);
    });
  });
}

/**
 * Liste toutes les archives disponibles
 */
function listArchives() {
  if (!fs.existsSync(ARCHIVE_DIR)) {
    console.log('❌ Aucun dossier d\'archivage trouvé');
    return [];
  }
  
  const files = fs.readdirSync(ARCHIVE_DIR)
    .filter(file => file.endsWith('.json') && file.startsWith('archive_'))
    .map(file => {
      const filePath = path.join(ARCHIVE_DIR, file);
      const stats = fs.statSync(filePath);
      return {
        name: file,
        path: filePath,
        size: stats.size,
        sizeMB: (stats.size / (1024 * 1024)).toFixed(2),
        date: stats.mtime,
        isLatest: file === 'latest_archive.json'
      };
    })
    .sort((a, b) => b.date - a.date);
  
  return files;
}

/**
 * Affiche la liste des archives disponibles
 */
function displayArchives() {
  const archives = listArchives();
  
  if (archives.length === 0) {
    console.log('❌ Aucune archive trouvée');
    return;
  }
  
  console.log('\n📁 Archives disponibles:');
  console.log('─'.repeat(80));
  archives.forEach((archive, index) => {
    const latest = archive.isLatest ? ' (DERNIÈRE)' : '';
    console.log(`  ${index + 1}. ${archive.name}${latest}`);
    console.log(`     Taille: ${archive.sizeMB} MB | Date: ${archive.date.toLocaleString()}`);
  });
  console.log('─'.repeat(80));
  
  return archives;
}

/**
 * Charge une archive depuis un fichier
 */
function loadArchive(archivePath) {
  try {
    if (!fs.existsSync(archivePath)) {
      throw new Error(`Fichier d'archive non trouvé: ${archivePath}`);
    }
    
    const fileContent = fs.readFileSync(archivePath, 'utf8');
    const archive = JSON.parse(fileContent);
    
    // Vérifier la structure de l'archive
    if (!archive.metadata || !archive.tables) {
      throw new Error('Format d\'archive invalide');
    }
    
    return archive;
  } catch (error) {
    console.error(`❌ Erreur lors du chargement de l'archive: ${error.message}`);
    throw error;
  }
}

/**
 * Restaure une table avec gestion des lots
 */
async function restoreTable(tableName, data, options = {}) {
  const {
    clearFirst = true,
    skipIfEmpty = true,
    onProgress = null
  } = options;
  
  try {
    console.log(`\n📊 Restauration de la table: ${tableName}`);
    
    if (!data || data.length === 0) {
      if (skipIfEmpty) {
        console.log(`  ℹ️  Aucune donnée à restaurer pour ${tableName}`);
        return { success: true, inserted: 0, skipped: true };
      }
    }
    
    // Supprimer les données existantes si demandé
    if (clearFirst) {
      console.log(`  🗑️  Suppression des données existantes...`);
      const { error: deleteError } = await supabase
        .from(tableName)
        .delete()
        .neq('id', 0); // Supprimer tous les enregistrements
      
      if (deleteError) {
        // Si la suppression échoue, on continue quand même (peut-être que la table est vide)
        console.log(`  ⚠️  Avertissement lors de la suppression: ${deleteError.message}`);
      } else {
        console.log(`  ✅ Données existantes supprimées`);
      }
    }
    
    if (!data || data.length === 0) {
      return { success: true, inserted: 0, skipped: true };
    }
    
    // Insérer les données par lots
    let totalInserted = 0;
    const totalBatches = Math.ceil(data.length / MAX_BATCH_SIZE);
    
    console.log(`  📦 Insertion de ${data.length} enregistrements en ${totalBatches} lots...`);
    
    for (let i = 0; i < data.length; i += MAX_BATCH_SIZE) {
      const batch = data.slice(i, i + MAX_BATCH_SIZE);
      const batchNumber = Math.floor(i / MAX_BATCH_SIZE) + 1;
      
      const { error, data: insertedData } = await supabase
        .from(tableName)
        .insert(batch)
        .select();
      
      if (error) {
        console.error(`  ❌ Erreur lors de l'insertion du lot ${batchNumber}:`, error.message);
        
        // Essayer d'insérer un par un pour identifier les enregistrements problématiques
        if (batch.length > 1) {
          console.log(`  🔍 Tentative d'insertion individuelle pour identifier les problèmes...`);
          let successCount = 0;
          for (const record of batch) {
            const { error: singleError } = await supabase
              .from(tableName)
              .insert(record);
            if (!singleError) {
              successCount++;
            }
          }
          totalInserted += successCount;
          console.log(`  ⚠️  ${successCount}/${batch.length} enregistrements du lot ${batchNumber} insérés`);
        }
        
        return { success: false, inserted: totalInserted, error: error.message };
      }
      
      totalInserted += insertedData ? insertedData.length : batch.length;
      
      if (onProgress) {
        onProgress(batchNumber, totalBatches, totalInserted, data.length);
      } else {
        console.log(`  ✅ Lot ${batchNumber}/${totalBatches} inséré (${totalInserted}/${data.length})`);
      }
    }
    
    console.log(`  ✅ ${tableName}: ${totalInserted} enregistrements restaurés`);
    return { success: true, inserted: totalInserted };
    
  } catch (err) {
    console.error(`  ❌ Exception lors de la restauration de ${tableName}:`, err.message);
    return { success: false, inserted: 0, error: err.message };
  }
}

/**
 * Détermine l'ordre de restauration des tables en fonction des dépendances
 */
function getRestoreOrder(tables) {
  // Ordre suggéré pour éviter les problèmes de clés étrangères
  const priorityOrder = [
    'users',
    'profiles',
    'departements',
    'communes',
    'villages',
    'projects',
    'app_settings',
    'user_projects',
    'missions',
    'planifications',
    'checkins',
    'presences',
    'permissions',
    'checkin_validations',
    'absences',
    'reports',
    'weekly_planning_summary'
  ];
  
  // Trier les tables selon l'ordre de priorité
  const ordered = [];
  const remaining = [...tables];
  
  // Ajouter d'abord les tables dans l'ordre de priorité
  for (const priorityTable of priorityOrder) {
    const index = remaining.indexOf(priorityTable);
    if (index !== -1) {
      ordered.push(priorityTable);
      remaining.splice(index, 1);
    }
  }
  
  // Ajouter les tables restantes
  ordered.push(...remaining);
  
  return ordered;
}

/**
 * Restaure une archive complète
 */
async function restoreArchive(archivePath, options = {}) {
  try {
    const {
      clearFirst = true,
      skipEmpty = true,
      confirm = CONFIRM_REQUIRED
    } = options;
    
    console.log('🚀 Début de la restauration Supabase...');
    console.log('─'.repeat(60));
    
    // Charger l'archive
    console.log(`\n📂 Chargement de l'archive: ${archivePath}`);
    const archive = loadArchive(archivePath);
    
    console.log('✅ Archive chargée avec succès');
    console.log(`📅 Date de l'archive: ${archive.metadata.created_at}`);
    console.log(`📝 Description: ${archive.metadata.description}`);
    console.log(`📊 Tables dans l'archive: ${Object.keys(archive.tables).length}`);
    console.log(`📦 Total d'enregistrements: ${archive.metadata.total_records?.toLocaleString() || 'N/A'}`);
    
    // Demander confirmation
    if (confirm) {
      const rl = createReadlineInterface();
      console.log('\n⚠️  ATTENTION: Cette opération va remplacer toutes les données existantes.');
      const answer = await askQuestion(rl, 'Voulez-vous continuer ? (oui/non): ');
      rl.close();
      
      if (answer.toLowerCase() !== 'oui' && answer.toLowerCase() !== 'o' && answer.toLowerCase() !== 'yes' && answer.toLowerCase() !== 'y') {
        console.log('❌ Restauration annulée par l\'utilisateur');
        process.exit(0);
      }
    }
    
    // Déterminer l'ordre de restauration
    const tables = Object.keys(archive.tables);
    const restoreOrder = getRestoreOrder(tables);
    
    console.log(`\n📋 Ordre de restauration (${restoreOrder.length} tables):`);
    restoreOrder.forEach((table, index) => {
      const count = archive.tables[table]?.length || 0;
      console.log(`  ${index + 1}. ${table} (${count.toLocaleString()} enregistrements)`);
    });
    
    // Restaurer chaque table
    const startTime = Date.now();
    const results = {};
    let successCount = 0;
    let totalInserted = 0;
    
    for (const table of restoreOrder) {
      const data = archive.tables[table];
      const result = await restoreTable(table, data, {
        clearFirst,
        skipIfEmpty: skipEmpty
      });
      
      results[table] = result;
      if (result.success) {
        successCount++;
        totalInserted += result.inserted;
      }
    }
    
    const totalDuration = Date.now() - startTime;
    
    // Afficher le résumé
    console.log('\n' + '═'.repeat(60));
    console.log('✅ RESTAURATION TERMINÉE');
    console.log('═'.repeat(60));
    console.log(`📊 Tables restaurées: ${successCount}/${tables.length}`);
    console.log(`📦 Total d'enregistrements insérés: ${totalInserted.toLocaleString()}`);
    console.log(`⏱️  Durée totale: ${formatDuration(totalDuration)}`);
    
    // Afficher les détails
    console.log('\n📋 Détails par table:');
    Object.entries(results).forEach(([table, result]) => {
      if (result.success) {
        const status = result.skipped ? '⏭️  Ignorée (vide)' : '✅ Réussie';
        console.log(`  ${status} ${table}: ${result.inserted.toLocaleString()} enregistrements`);
      } else {
        console.log(`  ❌ Échec ${table}: ${result.error || 'Erreur inconnue'}`);
      }
    });
    
    // Afficher les erreurs s'il y en a
    const failedTables = Object.entries(results).filter(([_, result]) => !result.success);
    if (failedTables.length > 0) {
      console.log('\n⚠️  Tables avec erreurs:');
      failedTables.forEach(([table, result]) => {
        console.log(`  - ${table}: ${result.error}`);
      });
    }
    
    return {
      success: successCount === tables.length,
      results,
      totalInserted,
      duration: totalDuration
    };
    
  } catch (error) {
    console.error('❌ Erreur lors de la restauration:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

/**
 * Formate une durée en millisecondes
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

if (args.length === 0 || args[0] === 'list') {
  displayArchives();
} else if (args[0] === 'restore') {
  let archivePath;
  
  if (args[1] === 'latest') {
    archivePath = path.join(ARCHIVE_DIR, 'latest_archive.json');
  } else if (args[1]) {
    // Vérifier si c'est un chemin complet ou juste un nom de fichier
    if (fs.existsSync(args[1])) {
      archivePath = args[1];
    } else {
      archivePath = path.join(ARCHIVE_DIR, args[1]);
    }
  } else {
    console.error('❌ Veuillez spécifier un fichier d\'archive');
    console.log('Usage: node import_archive.js restore <fichier>');
    console.log('       node import_archive.js restore latest');
    process.exit(1);
  }
  
  const options = {
    clearFirst: !args.includes('--no-clear'),
    skipEmpty: !args.includes('--include-empty'),
    confirm: !args.includes('--no-confirm')
  };
  
  restoreArchive(archivePath, options);
} else if (args[0] === 'help' || args[0] === '--help' || args[0] === '-h') {
  console.log(`
📥 Système d'Import/Restauration d'Archive - Presence CCR-B

Usage:
  node import_archive.js [command] [options]

Commandes:
  list                    Lister toutes les archives disponibles
  restore <fichier>       Restaurer une archive
  restore latest          Restaurer la dernière archive
  help                    Afficher cette aide

Options pour restore:
  --no-clear              Ne pas supprimer les données existantes avant restauration
  --include-empty         Inclure les tables vides
  --no-confirm            Ne pas demander de confirmation

Exemples:
  node import_archive.js list
  node import_archive.js restore latest
  node import_archive.js restore archive_2024-01-15T10-30-00.json
  node import_archive.js restore latest --no-confirm

⚠️  ATTENTION: La restauration remplace toutes les données existantes !
  `);
} else {
  console.error('❌ Commande non reconnue. Utilisez "help" pour voir les commandes disponibles.');
  process.exit(1);
}

