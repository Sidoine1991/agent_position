#!/usr/bin/env node

/**
 * Utilitaire de Gestion des Archives
 * 
 * Ce script permet de :
 * - Lister les archives avec détails
 * - Supprimer les anciennes archives
 * - Vérifier l'intégrité des archives
 * - Nettoyer l'espace disque
 */

const fs = require('fs');
const path = require('path');

const ARCHIVE_DIR = path.join(__dirname, 'archives');

/**
 * Liste toutes les archives avec leurs détails
 */
function listArchivesDetailed() {
  if (!fs.existsSync(ARCHIVE_DIR)) {
    console.log('❌ Aucun dossier d\'archivage trouvé');
    return [];
  }
  
  const files = fs.readdirSync(ARCHIVE_DIR)
    .filter(file => file.endsWith('.json') && file.startsWith('archive_'))
    .map(file => {
      const filePath = path.join(ARCHIVE_DIR, file);
      const stats = fs.statSync(filePath);
      
      let archiveInfo = null;
      try {
        const content = fs.readFileSync(filePath, 'utf8');
        const archive = JSON.parse(content);
        archiveInfo = {
          tables: Object.keys(archive.tables || {}).length,
          totalRecords: archive.metadata?.total_records || 0,
          createdAt: archive.metadata?.created_at,
          version: archive.metadata?.version
        };
      } catch (e) {
        // Ignorer les erreurs de parsing
      }
      
      return {
        name: file,
        path: filePath,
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
 * Affiche la liste détaillée des archives
 */
function displayArchivesDetailed() {
  const archives = listArchivesDetailed();
  
  if (archives.length === 0) {
    console.log('❌ Aucune archive trouvée');
    return;
  }
  
  console.log('\n📁 Archives disponibles:');
  console.log('═'.repeat(100));
  
  let totalSize = 0;
  
  archives.forEach((archive, index) => {
    const latest = archive.isLatest ? ' ⭐ DERNIÈRE' : '';
    console.log(`\n${index + 1}. ${archive.name}${latest}`);
    console.log(`   📅 Date: ${archive.date.toLocaleString()}`);
    console.log(`   💾 Taille: ${archive.sizeMB} MB`);
    
    if (archive.info) {
      console.log(`   📊 Tables: ${archive.info.tables}`);
      console.log(`   📦 Enregistrements: ${archive.info.totalRecords.toLocaleString()}`);
      if (archive.info.createdAt) {
        console.log(`   🕐 Créée le: ${new Date(archive.info.createdAt).toLocaleString()}`);
      }
      if (archive.info.version) {
        console.log(`   🔢 Version: ${archive.info.version}`);
      }
    }
    
    totalSize += archive.size;
  });
  
  console.log('\n' + '─'.repeat(100));
  console.log(`📊 Total: ${archives.length} archives | Taille totale: ${(totalSize / (1024 * 1024)).toFixed(2)} MB`);
  console.log('═'.repeat(100));
  
  return archives;
}

/**
 * Vérifie l'intégrité d'une archive
 */
function verifyArchive(archivePath) {
  try {
    console.log(`\n🔍 Vérification de l'archive: ${path.basename(archivePath)}`);
    
    if (!fs.existsSync(archivePath)) {
      console.error('❌ Fichier non trouvé');
      return false;
    }
    
    const content = fs.readFileSync(archivePath, 'utf8');
    const archive = JSON.parse(content);
    
    // Vérifier la structure
    if (!archive.metadata) {
      console.error('❌ Structure invalide: metadata manquant');
      return false;
    }
    
    if (!archive.tables) {
      console.error('❌ Structure invalide: tables manquant');
      return false;
    }
    
    // Vérifier chaque table
    const tables = Object.keys(archive.tables);
    let validTables = 0;
    let totalRecords = 0;
    
    console.log(`\n📋 Vérification de ${tables.length} tables...`);
    
    for (const table of tables) {
      const data = archive.tables[table];
      if (Array.isArray(data)) {
        validTables++;
        totalRecords += data.length;
        console.log(`  ✅ ${table}: ${data.length.toLocaleString()} enregistrements`);
      } else {
        console.log(`  ⚠️  ${table}: format invalide`);
      }
    }
    
    console.log(`\n✅ Archive valide`);
    console.log(`   Tables: ${validTables}/${tables.length}`);
    console.log(`   Enregistrements: ${totalRecords.toLocaleString()}`);
    
    return true;
  } catch (error) {
    console.error(`❌ Erreur lors de la vérification: ${error.message}`);
    return false;
  }
}

/**
 * Supprime les anciennes archives (garde les N plus récentes)
 */
function cleanupOldArchives(keepCount = 5) {
  const archives = listArchivesDetailed()
    .filter(a => !a.isLatest) // Ne pas supprimer latest_archive.json
    .sort((a, b) => b.date - a.date);
  
  if (archives.length <= keepCount) {
    console.log(`✅ Aucune archive à supprimer (${archives.length} archives, conservation de ${keepCount})`);
    return;
  }
  
  const toDelete = archives.slice(keepCount);
  const toKeep = archives.slice(0, keepCount);
  
  console.log(`\n🗑️  Nettoyage des anciennes archives...`);
  console.log(`📊 Conservation des ${keepCount} plus récentes`);
  console.log(`🗑️  Suppression de ${toDelete.length} archives`);
  
  console.log('\n📋 Archives à conserver:');
  toKeep.forEach((archive, index) => {
    console.log(`  ${index + 1}. ${archive.name} (${archive.sizeMB} MB)`);
  });
  
  console.log('\n🗑️  Archives à supprimer:');
  toDelete.forEach((archive, index) => {
    console.log(`  ${index + 1}. ${archive.name} (${archive.sizeMB} MB)`);
  });
  
  // Demander confirmation
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  rl.question('\n⚠️  Voulez-vous continuer la suppression ? (oui/non): ', (answer) => {
    rl.close();
    
    if (answer.toLowerCase() !== 'oui' && answer.toLowerCase() !== 'o' && answer.toLowerCase() !== 'yes' && answer.toLowerCase() !== 'y') {
      console.log('❌ Suppression annulée');
      return;
    }
    
    let deletedCount = 0;
    let freedSpace = 0;
    
    toDelete.forEach(archive => {
      try {
        fs.unlinkSync(archive.path);
        deletedCount++;
        freedSpace += archive.size;
        console.log(`  ✅ Supprimé: ${archive.name}`);
      } catch (error) {
        console.error(`  ❌ Erreur lors de la suppression de ${archive.name}: ${error.message}`);
      }
    });
    
    console.log(`\n✅ Nettoyage terminé`);
    console.log(`   Archives supprimées: ${deletedCount}`);
    console.log(`   Espace libéré: ${(freedSpace / (1024 * 1024)).toFixed(2)} MB`);
  });
}

/**
 * Affiche les statistiques globales
 */
function showStatistics() {
  const archives = listArchivesDetailed();
  
  if (archives.length === 0) {
    console.log('❌ Aucune archive trouvée');
    return;
  }
  
  let totalSize = 0;
  let totalRecords = 0;
  let totalTables = 0;
  const dates = [];
  
  archives.forEach(archive => {
    totalSize += archive.size;
    if (archive.info) {
      totalRecords += archive.info.totalRecords || 0;
      totalTables = Math.max(totalTables, archive.info.tables || 0);
      if (archive.info.createdAt) {
        dates.push(new Date(archive.info.createdAt));
      }
    }
  });
  
  const oldestDate = dates.length > 0 ? new Date(Math.min(...dates)) : null;
  const newestDate = dates.length > 0 ? new Date(Math.max(...dates)) : null;
  
  console.log('\n📊 Statistiques des Archives');
  console.log('═'.repeat(60));
  console.log(`📁 Nombre d'archives: ${archives.length}`);
  console.log(`💾 Taille totale: ${(totalSize / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`📦 Total d'enregistrements: ${totalRecords.toLocaleString()}`);
  console.log(`📋 Tables par archive: ${totalTables}`);
  if (oldestDate) {
    console.log(`📅 Plus ancienne archive: ${oldestDate.toLocaleString()}`);
  }
  if (newestDate) {
    console.log(`📅 Plus récente archive: ${newestDate.toLocaleString()}`);
  }
  console.log('═'.repeat(60));
}

// Gestion des arguments de ligne de commande
const args = process.argv.slice(2);

if (args.length === 0 || args[0] === 'list') {
  displayArchivesDetailed();
} else if (args[0] === 'verify') {
  if (!args[1]) {
    console.error('❌ Veuillez spécifier un fichier d\'archive');
    console.log('Usage: node manage_archives.js verify <fichier>');
    process.exit(1);
  }
  
  let archivePath = args[1];
  if (!fs.existsSync(archivePath)) {
    archivePath = path.join(ARCHIVE_DIR, args[1]);
  }
  
  verifyArchive(archivePath);
} else if (args[0] === 'cleanup') {
  const keepCount = parseInt(args[1]) || 5;
  cleanupOldArchives(keepCount);
} else if (args[0] === 'stats') {
  showStatistics();
} else if (args[0] === 'help' || args[0] === '--help' || args[0] === '-h') {
  console.log(`
🛠️  Utilitaire de Gestion des Archives - Presence CCR-B

Usage:
  node manage_archives.js [command] [options]

Commandes:
  list [ou vide]        Lister toutes les archives avec détails
  verify <fichier>      Vérifier l'intégrité d'une archive
  cleanup [nombre]      Supprimer les anciennes archives (garde les N plus récentes, défaut: 5)
  stats                 Afficher les statistiques globales
  help                  Afficher cette aide

Exemples:
  node manage_archives.js list
  node manage_archives.js verify archive_2024-01-15T10-30-00.json
  node manage_archives.js cleanup 10
  node manage_archives.js stats
  `);
} else {
  console.error('❌ Commande non reconnue. Utilisez "help" pour voir les commandes disponibles.');
  process.exit(1);
}

