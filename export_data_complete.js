#!/usr/bin/env node

/**
 * Script pour exporter toutes les données Supabase (tables + médias) dans un dossier organisé
 * 
 * Ce script:
 * 1. Crée un dossier structuré pour l'export
 * 2. Exporte toutes les tables de la base de données Supabase vers JSON
 * 3. Copie tous les médias locaux dans le dossier
 * 
 * IMPORTANT: Les données exportées proviennent de Supabase (base de données cloud).
 * Assurez-vous que votre projet Supabase n'a pas dépassé son quota de stockage.
 * 
 * Usage:
 *   node export_data_complete.js [--output-dir <dir>]
 * 
 * Exemple:
 *   node export_data_complete.js --output-dir mon_export_supabase
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Erreur: SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis dans le fichier .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Parser les arguments
const args = process.argv.slice(2);
const outputDirArg = args.find(arg => arg.startsWith('--output-dir='))?.split('=')[1]
  || (args.includes('--output-dir') ? args[args.indexOf('--output-dir') + 1] : null);

// Créer le dossier de sortie principal
const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('.')[0].replace('T', '_');
const defaultOutputDir = `export_data_${timestamp}`;
const outputDir = outputDirArg || defaultOutputDir;

// Chemins des sous-dossiers
const tablesDir = path.join(outputDir, 'tables');
const mediaDir = path.join(outputDir, 'medias');
const sourceMediaDir = path.join(process.cwd(), 'Media');

console.log('📦 Export complet des données Supabase');
console.log('='.repeat(60));
console.log('📊 Source: Base de données Supabase (cloud)');
console.log(`📁 Dossier de sortie: ${outputDir}`);
console.log('='.repeat(60) + '\n');

/**
 * Crée la structure de dossiers
 */
function createDirectoryStructure() {
  console.log('📂 Création de la structure de dossiers...');
  
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  if (!fs.existsSync(tablesDir)) {
    fs.mkdirSync(tablesDir, { recursive: true });
  }
  
  if (!fs.existsSync(mediaDir)) {
    fs.mkdirSync(mediaDir, { recursive: true });
  }
  
  console.log(`   ✅ ${outputDir}`);
  console.log(`   ✅ ${tablesDir}`);
  console.log(`   ✅ ${mediaDir}\n`);
}

/**
 * Détecte toutes les tables de la base de données
 */
async function detectAllTables() {
  console.log('🔍 Détection des tables...');
  
  const knownTables = [
    'users', 'profiles', 'missions', 'checkins', 'presences',
    'planifications', 'permissions', 'checkin_validations',
    'projects', 'user_projects', 'departements', 'communes', 'villages',
    'app_settings', 'weekly_planning_summary', 'absences', 'reports',
    'conversations', 'messages', 'emergency_alerts', 'enriched_reports',
    'user_presence', 'validation_history', 'notifications'
  ];
  
  const existingTables = [];
  
  let quotaError = false;
  
  // Tester d'abord avec une requête simple pour détecter le quota
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .limit(1);
    
    if (error) {
      const errorStr = JSON.stringify(error).toLowerCase();
      if (errorStr.includes('exceed_storage_size_quota') || 
          errorStr.includes('quota') || 
          errorStr.includes('restricted')) {
        quotaError = true;
        console.log('❌ DÉTECTION: Quota de stockage Supabase dépassé');
        console.log('   Le service est restreint. Impossible d\'accéder aux données.\n');
      }
    }
  } catch (e) {
    const errorStr = String(e).toLowerCase();
    if (errorStr.includes('exceed_storage_size_quota') || 
        errorStr.includes('quota') || 
        errorStr.includes('restricted')) {
      quotaError = true;
      console.log('❌ DÉTECTION: Quota de stockage Supabase dépassé');
      console.log('   Le service est restreint. Impossible d\'accéder aux données.\n');
    }
  }
  
  if (quotaError) {
    console.log('⚠️  ERREUR CRITIQUE: Quota de stockage Supabase dépassé');
    console.log('   Le service Supabase est restreint et ne peut pas répondre aux requêtes.');
    console.log('\n📋 Actions requises pour résoudre le problème:');
    console.log('   1. Contactez le support Supabase: https://supabase.help');
    console.log('   2. Libérez de l\'espace dans votre projet Supabase:');
    console.log('      - Supprimez les anciennes données inutiles');
    console.log('      - Archivez les données non utilisées');
    console.log('      - Vérifiez les fichiers stockés dans Storage');
    console.log('   3. Ou mettez à niveau votre plan Supabase\n');
    return [];
  }
  
  // Si pas de problème de quota, continuer avec la détection normale
  for (const table of knownTables) {
    try {
      const { count, error } = await supabase
        .from(table)
        .select('*', { count: 'exact', head: true });
      
      if (!error) {
        existingTables.push({ name: table, count: count || 0 });
        console.log(`   ✓ ${table} (${count || 0} enregistrements)`);
      } else if (error.code !== 'PGRST116') {
        // PGRST116 = table n'existe pas (normal, on ignore)
        const errorStr = JSON.stringify(error).toLowerCase();
        if (errorStr.includes('quota') || errorStr.includes('restricted')) {
          quotaError = true;
          break;
        }
      }
    } catch (e) {
      // Ignorer les erreurs silencieusement si table n'existe pas
    }
  }
  
  console.log(`\n✅ ${existingTables.length} table(s) trouvée(s)\n`);
  return existingTables;
}

/**
 * Exporte une table vers JSON
 */
async function exportTableToJSON(tableName, outputPath) {
  try {
    console.log(`   📄 Export JSON: ${tableName}...`);
    
    const allData = [];
    let offset = 0;
    const batchSize = 1000;
    let hasMore = true;
    
    while (hasMore) {
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .range(offset, offset + batchSize - 1);
      
      if (error) {
        // Vérifier si c'est une erreur de quota
        if (error.message && error.message.includes('exceed_storage_size_quota')) {
          throw new Error('Quota de stockage Supabase dépassé - Service restreint');
        }
        throw error;
      }
      
      if (data && data.length > 0) {
        allData.push(...data);
        offset += batchSize;
        hasMore = data.length === batchSize;
        // Afficher la progression pour les grandes tables
        if (offset % 5000 === 0) {
          process.stdout.write(`   📊 ${offset} enregistrements exportés...\r`);
        }
      } else {
        hasMore = false;
      }
    }
    
    fs.writeFileSync(outputPath, JSON.stringify(allData, null, 2), 'utf8');
    
    return { success: true, count: allData.length };
  } catch (error) {
    const errorMsg = error.message || String(error);
    if (errorMsg.includes('exceed_storage_size_quota')) {
      console.error(`   ❌ Quota Supabase dépassé - Impossible d'exporter ${tableName}`);
      console.error(`      Contactez le support: https://supabase.help`);
    } else {
      console.error(`   ❌ Erreur lors de l'export JSON de ${tableName}:`, errorMsg);
    }
    return { success: false, error: errorMsg };
  }
}

/**
 * Copie récursivement les fichiers médias
 */
function copyMediaFiles(source, destination) {
  console.log('📸 Copie des fichiers médias...');
  
  if (!fs.existsSync(source)) {
    console.log(`   ⚠️  Le dossier source ${source} n'existe pas`);
    return { success: false, filesCopied: 0 };
  }
  
  let filesCopied = 0;
  let errors = 0;
  
  function copyRecursive(src, dest) {
    const entries = fs.readdirSync(src, { withFileTypes: true });
    
    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      
      try {
        if (entry.isDirectory()) {
          if (!fs.existsSync(destPath)) {
            fs.mkdirSync(destPath, { recursive: true });
          }
          copyRecursive(srcPath, destPath);
        } else {
          fs.copyFileSync(srcPath, destPath);
          filesCopied++;
          if (filesCopied % 10 === 0) {
            process.stdout.write(`   📁 ${filesCopied} fichiers copiés...\r`);
          }
        }
      } catch (error) {
        console.error(`   ❌ Erreur lors de la copie de ${entry.name}:`, error.message);
        errors++;
      }
    }
  }
  
  try {
    copyRecursive(source, destination);
    console.log(`\n   ✅ ${filesCopied} fichier(s) médias copié(s)`);
    if (errors > 0) {
      console.log(`   ⚠️  ${errors} erreur(s) lors de la copie`);
    }
    return { success: true, filesCopied, errors };
  } catch (error) {
    console.error(`   ❌ Erreur lors de la copie des médias:`, error.message);
    return { success: false, filesCopied, errors: errors + 1 };
  }
}

/**
 * Fonction principale
 */
async function main() {
  try {
    const startTime = Date.now();
    
    // Créer la structure de dossiers
    createDirectoryStructure();
    
    // Détecter toutes les tables
    const tables = await detectAllTables();
    
    // Exporter les tables seulement si elles sont trouvées
    let stats = {
      total: 0,
      success: 0,
      errors: 0,
      totalRecords: 0
    };
    
    if (tables.length > 0) {
    
      // Statistiques
      stats = {
        total: tables.length,
        success: 0,
        errors: 0,
        totalRecords: 0
      };
      
      // Exporter chaque table
      console.log('📤 Export des tables...\n');
      
      for (let i = 0; i < tables.length; i++) {
        const table = tables[i];
        const safeName = table.name.replace(/[^a-zA-Z0-9_-]/g, '_');
        
        console.log(`[${i + 1}/${tables.length}] ${table.name} (${table.count} enregistrements)`);
        
        const jsonPath = path.join(tablesDir, `${safeName}.json`);
        const result = await exportTableToJSON(table.name, jsonPath);
        if (result.success) {
          stats.success++;
          stats.totalRecords += result.count;
          console.log(`   ✅ JSON: ${result.count} enregistrements exportés`);
        } else {
          stats.errors++;
        }
        console.log();
      }
      
      // Créer un fichier de métadonnées
      const metadata = {
        export_date: new Date().toISOString(),
        supabase_url: supabaseUrl.replace(/\/$/, ''),
        tables_exported: tables.length,
        statistics: {
          total_tables: stats.total,
          successful_exports: stats.success,
          failed_exports: stats.errors,
          total_records: stats.totalRecords
        },
        tables: tables.map(t => ({
          name: t.name,
          record_count: t.count
        }))
      };
      
      const metadataPath = path.join(tablesDir, '_metadata.json');
      fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2), 'utf8');
      console.log('📋 Métadonnées sauvegardées dans _metadata.json\n');
    } else {
      console.log('⚠️  Aucune table trouvée, continuation avec l\'export des médias uniquement\n');
    }
    
    // Copier les médias
    console.log('\n📸 Export des médias...\n');
    const mediaResult = copyMediaFiles(sourceMediaDir, mediaDir);
    
    // Afficher le résumé
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log('\n' + '='.repeat(60));
    console.log('✅ Export terminé!');
    console.log('='.repeat(60));
    if (stats.total > 0) {
      console.log(`📊 Statistiques Tables:`);
      console.log(`   - Tables exportées: ${stats.success}/${stats.total}`);
      console.log(`   - Total d'enregistrements: ${stats.totalRecords.toLocaleString()}`);
      console.log(`   - Erreurs: ${stats.errors}`);
    } else {
      console.log(`📊 Statistiques Tables: Aucune table exportée (aucune table trouvée ou erreur de connexion)`);
    }
    console.log(`\n📸 Statistiques Médias:`);
    console.log(`   - Fichiers copiés: ${mediaResult.filesCopied}`);
    if (mediaResult.errors > 0) {
      console.log(`   - Erreurs: ${mediaResult.errors}`);
    }
    console.log(`\n⏱️  Durée totale: ${duration}s`);
    console.log(`\n📁 Fichiers sauvegardés dans: ${path.resolve(outputDir)}`);
    console.log(`   - Tables: ${tablesDir}`);
    console.log(`   - Médias: ${mediaDir}`);
    
  } catch (error) {
    console.error('\n❌ Erreur fatale:', error);
    process.exit(1);
  }
}

// Exécuter le script
main();

