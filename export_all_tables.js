#!/usr/bin/env node

/**
 * Script pour exporter toutes les données des tables Supabase
 * 
 * Exporte chaque table vers un fichier JSON et CSV séparé
 * Crée une archive compressée avec tous les exports
 * 
 * Usage:
 *   node export_all_tables.js [--format json|csv|both] [--output-dir <dir>]
 * 
 * Exemples:
 *   node export_all_tables.js                    # Export JSON par défaut
 *   node export_all_tables.js --format csv      # Export CSV uniquement
 *   node export_all_tables.js --format both     # Export JSON et CSV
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

// Afficher l'aide si demandé (avant de parser les autres arguments)
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`
Usage: node export_all_tables.js [options]

Options:
  --format <format>     Format d'export: json, csv, ou both (défaut: json)
  --output-dir <dir>    Dossier de sortie (défaut: db_export_YYYY-MM-DD_HH-MM-SS)
  --help, -h            Afficher cette aide

Exemples:
  node export_all_tables.js
  node export_all_tables.js --format csv
  node export_all_tables.js --format both --output-dir mon_export
  `);
  process.exit(0);
}

// Parser les arguments
const formatArg = args.find(arg => arg.startsWith('--format='))?.split('=')[1] 
  || (args.includes('--format') ? args[args.indexOf('--format') + 1] : null)
  || 'json';
const outputDirArg = args.find(arg => arg.startsWith('--output-dir='))?.split('=')[1]
  || (args.includes('--output-dir') ? args[args.indexOf('--output-dir') + 1] : null);

// Formats supportés
const formats = {
  json: formatArg === 'json' || formatArg === 'both',
  csv: formatArg === 'csv' || formatArg === 'both'
};

if (!formats.json && !formats.csv) {
  console.error('❌ Format invalide. Utilisez: json, csv, ou both');
  process.exit(1);
}

// Créer le dossier de sortie
const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('.')[0].replace('T', '_');
const defaultOutputDir = `db_export_${timestamp}`;
const outputDir = outputDirArg || defaultOutputDir;

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

console.log('📦 Export des données Supabase');
console.log(`📁 Dossier de sortie: ${outputDir}`);
console.log(`📄 Formats: ${formats.json ? 'JSON' : ''}${formats.json && formats.csv ? ' + ' : ''}${formats.csv ? 'CSV' : ''}\n`);

/**
 * Détecte toutes les tables de la base de données
 */
async function detectAllTables() {
  console.log('🔍 Détection des tables...');
  
  // Liste des tables connues à tester
  const knownTables = [
    'users', 'profiles', 'missions', 'checkins', 'presences',
    'planifications', 'permissions', 'checkin_validations',
    'projects', 'user_projects', 'departements', 'communes', 'villages',
    'app_settings', 'weekly_planning_summary', 'absences', 'reports',
    'conversations', 'messages', 'emergency_alerts', 'enriched_reports',
    'user_presence', 'validation_history', 'notifications'
  ];
  
  const existingTables = [];
  
  for (const table of knownTables) {
    try {
      // Tester si la table existe en essayant de récupérer le count
      const { count, error } = await supabase
        .from(table)
        .select('*', { count: 'exact', head: true });
      
      if (!error) {
        existingTables.push({ name: table, count: count || 0 });
        console.log(`   ✓ ${table} (${count || 0} enregistrements)`);
      }
    } catch (e) {
      // Table n'existe pas ou erreur d'accès
    }
  }
  
  // Essayer aussi de détecter via information_schema si possible
  try {
    const { data, error } = await supabase.rpc('exec_sql', {
      query: `
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
        AND table_name NOT LIKE 'pg_%'
        AND table_name NOT LIKE '_%'
        ORDER BY table_name;
      `
    });
    
    if (!error && data && Array.isArray(data)) {
      const detectedTables = data.map(row => row.table_name || row.tableName || row);
      // Ajouter les tables détectées qui ne sont pas déjà dans la liste
      for (const table of detectedTables) {
        if (!existingTables.find(t => t.name === table)) {
          try {
            const { count } = await supabase
              .from(table)
              .select('*', { count: 'exact', head: true });
            existingTables.push({ name: table, count: count || 0 });
            console.log(`   ✓ ${table} (${count || 0} enregistrements)`);
          } catch (e) {
            // Ignorer
          }
        }
      }
    }
  } catch (e) {
    // RPC n'existe pas, on continue avec la liste connue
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
    
    // Récupérer toutes les données par lots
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
        throw error;
      }
      
      if (data && data.length > 0) {
        allData.push(...data);
        offset += batchSize;
        hasMore = data.length === batchSize;
      } else {
        hasMore = false;
      }
    }
    
    // Écrire le fichier JSON
    fs.writeFileSync(outputPath, JSON.stringify(allData, null, 2), 'utf8');
    
    return { success: true, count: allData.length };
  } catch (error) {
    console.error(`   ❌ Erreur lors de l'export JSON de ${tableName}:`, error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Convertit un objet en ligne CSV
 */
function objectToCSVRow(obj, headers) {
  return headers.map(header => {
    const value = obj[header];
    if (value === null || value === undefined) {
      return '';
    }
    // Échapper les guillemets et les virgules
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }).join(',');
}

/**
 * Exporte une table vers CSV
 */
async function exportTableToCSV(tableName, outputPath) {
  try {
    console.log(`   📊 Export CSV: ${tableName}...`);
    
    // Récupérer toutes les données par lots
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
        throw error;
      }
      
      if (data && data.length > 0) {
        allData.push(...data);
        offset += batchSize;
        hasMore = data.length === batchSize;
      } else {
        hasMore = false;
      }
    }
    
    if (allData.length === 0) {
      // Créer un fichier CSV vide avec juste l'en-tête
      fs.writeFileSync(outputPath, '', 'utf8');
      return { success: true, count: 0 };
    }
    
    // Déterminer les en-têtes (toutes les clés de tous les objets)
    const headers = [...new Set(allData.flatMap(obj => Object.keys(obj)))];
    
    // Créer le contenu CSV
    const csvLines = [
      headers.join(','), // En-tête
      ...allData.map(obj => objectToCSVRow(obj, headers))
    ];
    
    // Écrire le fichier CSV
    fs.writeFileSync(outputPath, csvLines.join('\n'), 'utf8');
    
    return { success: true, count: allData.length };
  } catch (error) {
    console.error(`   ❌ Erreur lors de l'export CSV de ${tableName}:`, error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Crée une archive compressée
 */
function createArchive(sourceDir, archiveName) {
  try {
    console.log(`\n📦 Création de l'archive compressée...`);
    
    // Utiliser tar si disponible (Linux/Mac/Git Bash)
    try {
      execSync(`tar -czf "${archiveName}.tar.gz" -C "${path.dirname(sourceDir)}" "${path.basename(sourceDir)}"`, {
        stdio: 'inherit'
      });
      console.log(`✅ Archive créée: ${archiveName}.tar.gz`);
      return { success: true, archivePath: `${archiveName}.tar.gz` };
    } catch (e) {
      // Essayer avec PowerShell sur Windows
      try {
        const psCommand = `Compress-Archive -Path "${sourceDir}" -DestinationPath "${archiveName}.zip" -Force`;
        execSync(`powershell -Command "${psCommand}"`, { stdio: 'inherit' });
        console.log(`✅ Archive créée: ${archiveName}.zip`);
        return { success: true, archivePath: `${archiveName}.zip` };
      } catch (e2) {
        console.warn('⚠️  Impossible de créer une archive compressée automatiquement');
        console.warn('   Vous pouvez créer manuellement une archive du dossier:', sourceDir);
        return { success: false };
      }
    }
  } catch (error) {
    console.error('❌ Erreur lors de la création de l\'archive:', error.message);
    return { success: false };
  }
}

/**
 * Fonction principale
 */
async function main() {
  try {
    const startTime = Date.now();
    
    // Détecter toutes les tables
    const tables = await detectAllTables();
    
    if (tables.length === 0) {
      console.error('❌ Aucune table trouvée dans la base de données');
      process.exit(1);
    }
    
    // Statistiques
    const stats = {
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
      
      // Export JSON
      if (formats.json) {
        const jsonPath = path.join(outputDir, `${safeName}.json`);
        const result = await exportTableToJSON(table.name, jsonPath);
        if (result.success) {
          stats.success++;
          stats.totalRecords += result.count;
          console.log(`   ✅ JSON: ${result.count} enregistrements exportés`);
        } else {
          stats.errors++;
        }
      }
      
      // Export CSV
      if (formats.csv) {
        const csvPath = path.join(outputDir, `${safeName}.csv`);
        const result = await exportTableToCSV(table.name, csvPath);
        if (result.success) {
          console.log(`   ✅ CSV: ${result.count} enregistrements exportés`);
        } else {
          stats.errors++;
        }
      }
      
      console.log();
    }
    
    // Créer un fichier de métadonnées
    const metadata = {
      export_date: new Date().toISOString(),
      supabase_url: supabaseUrl.replace(/\/$/, ''),
      tables_exported: tables.length,
      format: formatArg,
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
    
    const metadataPath = path.join(outputDir, '_metadata.json');
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2), 'utf8');
    console.log('📋 Métadonnées sauvegardées dans _metadata.json\n');
    
    // Afficher le résumé
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log('='.repeat(60));
    console.log('✅ Export terminé!');
    console.log('='.repeat(60));
    console.log(`📊 Statistiques:`);
    console.log(`   - Tables exportées: ${stats.success}/${stats.total}`);
    console.log(`   - Total d'enregistrements: ${stats.totalRecords.toLocaleString()}`);
    console.log(`   - Erreurs: ${stats.errors}`);
    console.log(`   - Durée: ${duration}s`);
    console.log(`\n📁 Fichiers sauvegardés dans: ${path.resolve(outputDir)}`);
    
    // Proposer de créer une archive
    console.log(`\n💡 Pour créer une archive compressée:`);
    console.log(`   - Sur Linux/Mac: tar -czf ${outputDir}.tar.gz ${outputDir}`);
    console.log(`   - Sur Windows: Compress-Archive -Path "${outputDir}" -DestinationPath "${outputDir}.zip"`);
    
    // Essayer de créer l'archive automatiquement
    const archiveResult = createArchive(outputDir, outputDir);
    if (archiveResult.success) {
      console.log(`\n🎉 Archive créée: ${archiveResult.archivePath}`);
    }
    
  } catch (error) {
    console.error('\n❌ Erreur fatale:', error);
    process.exit(1);
  }
}

// Exécuter le script
main();

