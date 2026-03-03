require('dotenv').config();
const path = require('path');
const fs = require('fs').promises;
const { createClient } = require('@supabase/supabase-js');

// Charger les variables d'environnement
try {
  require('dotenv').config({ path: path.join(__dirname, '.env'), override: true });
  require('dotenv').config({ path: path.join(__dirname, 'web/.env'), override: false });
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_PROJECT_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
} catch { }

const supabaseUrlRaw = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseUrl = typeof supabaseUrlRaw === 'string'
  ? supabaseUrlRaw.trim().replace(/\/+$/, '')
  : '';
const supabaseKeyRaw = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY
  || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const supabaseKey = typeof supabaseKeyRaw === 'string' ? supabaseKeyRaw.trim() : '';

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('🔄 SAUVEGARDE DES TABLES EXISTANTES SUPABASE');
console.log('='.repeat(80));
console.log(`🔗 URL: ${supabaseUrl}`);
console.log(`🔑 Clé: ${supabaseKey ? '✅ Configurée' : '❌ Manquante'}`);

const BACKUP_DIR = `supabase_backup_existing_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}`;

async function ensureDirectoryExists(dirPath) {
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
  }
}

async function getExistingTables() {
  try {
    console.log('🔍 Détection des tables existantes...');
    
    // Méthode 1: Essayer information_schema
    let tables = [];
    
    try {
      const { data: schemaTables, error: schemaError } = await supabase
        .from('information_schema.tables')
        .select('table_name')
        .eq('table_schema', 'public')
        .eq('table_type', 'BASE TABLE')
        .neq('table_name', 'schema_migrations')
        .order('table_name');
      
      if (!schemaError && schemaTables) {
        tables = schemaTables.map(table => table.table_name);
        console.log(`✅ ${tables.length} tables trouvées via information_schema`);
      }
    } catch (e) {
      console.warn('⚠️  information_schema non accessible, essai alternatif...');
    }
    
    // Méthode 2: Vérifier chaque table potentielle
    if (tables.length === 0) {
      console.log('🔍 Test direct des tables potentielles...');
      const potentialTables = [
        'users', 'presences', 'presence_validations', 'projects', 'plannings',
        'weekly_summaries', 'permissions', 'notifications', 'checkins', 'reports',
        'user_sessions', 'audit_logs', 'auth_tokens', 'password_resets',
        'email_logs', 'system_settings', 'user_profiles', 'departments',
        'locations', 'tasks', 'task_assignments', 'leave_requests',
        'holidays', 'work_schedules', 'attendance_records', 'overtime_records',
        'performance_reviews', 'training_records', 'certifications',
        'equipment', 'equipment_assignments', 'maintenance_records',
        'incidents', 'incident_reports', 'safety_inspections',
        'documents', 'document_versions', 'document_categories',
        'messages', 'message_attachments', 'notifications_settings',
        'api_keys', 'access_logs', 'login_attempts', 'session_logs',
        'backup_logs', 'system_logs', 'error_logs', 'audit_trails',
        'user_preferences', 'user_roles', 'role_permissions',
        'project_members', 'project_phases', 'project_milestones',
        'time_entries', 'expense_reports', 'invoices', 'payments'
      ];
      
      for (const tableName of potentialTables) {
        try {
          const { data, error } = await supabase
            .from(tableName)
            .select('id')
            .limit(1);
          
          if (!error) {
            tables.push(tableName);
            console.log(`✅ Table trouvée: ${tableName}`);
          }
        } catch (e) {
          // Table n'existe pas, ignorer
        }
      }
    }
    
    // Méthode 3: Si toujours rien, utiliser les tables déjà exportées
    if (tables.length === 0) {
      console.log('📋 Utilisation des tables déjà connues...');
      tables = [
        'users', 'presences', 'presence_validations', 'projects', 'checkins',
        'permissions', 'notifications', 'user_sessions', 'reports', 'system_settings', 'messages'
      ];
    }
    
    console.log(`📊 Au total: ${tables.length} tables existantes`);
    return tables;
  } catch (error) {
    console.error('❌ Erreur détection tables:', error.message);
    return [];
  }
}

async function exportExistingTable(tableName) {
  try {
    console.log(`📤 Export: ${tableName}`);
    
    // Stratégie 1: Essayer select * avec limite
    let { data, error } = await supabase
      .from(tableName)
      .select('*')
      .limit(10000);
    
    if (error) {
      console.warn(`⚠️  Erreur select * pour ${tableName}: ${error.message}`);
      
      // Stratégie 2: Essayer de récupérer les colonnes d'abord
      try {
        const { data: columnsData, error: columnsError } = await supabase
          .from('information_schema.columns')
          .select('column_name')
          .eq('table_name', tableName)
          .eq('table_schema', 'public')
          .order('ordinal_position');
        
        if (!columnsError && columnsData && columnsData.length > 0) {
          const columns = columnsData.map(col => col.column_name).join(', ');
          const { data: specificData, error: specificError } = await supabase
            .from(tableName)
            .select(columns)
            .limit(10000);
          
          if (!specificError) {
            data = specificData;
            error = null;
            console.log(`✅ ${tableName}: export avec colonnes spécifiques`);
          }
        }
      } catch (e) {
        // Stratégie 3: Dernière tentative avec les colonnes de base
        try {
          const { data: basicData, error: basicError } = await supabase
            .from(tableName)
            .select('id, created_at, updated_at')
            .limit(10000);
          
          if (!basicError) {
            data = basicData;
            error = null;
            console.log(`✅ ${tableName}: export basique (id, created_at, updated_at)`);
          }
        } catch (basicErr) {
          console.warn(`❌ Toutes les tentatives échouées pour ${tableName}`);
        }
      }
    }
    
    if (error) {
      console.warn(`❌ Échec final export ${tableName}: ${error.message}`);
      return null;
    }
    
    const filePath = path.join(BACKUP_DIR, 'tables', `${tableName}.json`);
    await ensureDirectoryExists(path.dirname(filePath));
    
    const exportData = {
      table: tableName,
      export_date: new Date().toISOString(),
      record_count: data ? data.length : 0,
      data: data || [],
      export_method: 'existing_table',
      backup_version: '3.0.0',
      export_success: true
    };
    
    await fs.writeFile(filePath, JSON.stringify(exportData, null, 2));
    console.log(`✅ ${tableName}: ${data ? data.length : 0} enregistrements`);
    
    return exportData;
  } catch (error) {
    console.error(`❌ Erreur export ${tableName}:`, error.message);
    return null;
  }
}

async function createFinalSummary(allTables, exportResults) {
  try {
    console.log('📊 Création du résumé final...');
    
    const summary = {
      backup_info: {
        date: new Date().toISOString(),
        version: '3.0.0',
        project: 'Presence CCR-B',
        method: 'existing_tables_only'
      },
      statistics: {
        total_tables_found: allTables.length,
        successful_exports: exportResults.length,
        failed_exports: allTables.length - exportResults.length,
        total_records: exportResults.reduce((sum, table) => sum + (table.record_count || 0), 0)
      },
      tables_found: allTables,
      successful_exports: exportResults.map(r => ({
        table: r.table,
        records: r.record_count,
        method: r.export_method
      })),
      failed_exports: allTables.filter(table => !exportResults.find(r => r.table === table))
    };
    
    const filePath = path.join(BACKUP_DIR, 'backup_summary.json');
    await fs.writeFile(filePath, JSON.stringify(summary, null, 2));
    console.log('✅ Résumé créé');
    
    return summary;
  } catch (error) {
    console.error('❌ Erreur création résumé:', error.message);
    return null;
  }
}

async function createOptimizedMigrationScript(existingTables) {
  try {
    console.log('📜 Création du script de migration optimisé...');
    
    let migrationSQL = `-- Script de migration optimisé pour les tables existantes
-- Généré le: ${new Date().toISOString()}
-- Tables existantes: ${existingTables.length}
-- Version: 3.0.0

-- Désactiver les triggers temporaires
SET session_replication_role = replica;

`;

    // Pour chaque table existante, créer le SQL
    for (const tableName of existingTables) {
      try {
        console.log(`📝 Génération SQL pour: ${tableName}`);
        
        // Essayer de récupérer la structure depuis les données exportées
        const tableDataPath = path.join(BACKUP_DIR, 'tables', `${tableName}.json`);
        let tableStructure = null;
        
        try {
          const tableContent = await fs.readFile(tableDataPath, 'utf8');
          const tableData = JSON.parse(tableContent);
          
          if (tableData.data && tableData.data.length > 0) {
            // Analyser la structure depuis les données
            const sampleRecord = tableData.data[0];
            const columns = Object.keys(sampleRecord);
            
            migrationSQL += `\n-- Table: ${tableName} (basée sur les données existantes)\n`;
            migrationSQL += `CREATE TABLE IF NOT EXISTS ${tableName} (\n`;
            
            const columnDefinitions = columns.map((col, index) => {
              let def = `    ${col}`;
              
              // Détection simple des types
              if (col.includes('id') && columns.length === 1) {
                def += ' BIGINT PRIMARY KEY';
              } else if (col.includes('created_at') || col.includes('updated_at')) {
                def += ' TIMESTAMP WITH TIME ZONE DEFAULT NOW()';
              } else if (col.includes('email')) {
                def += ' TEXT UNIQUE';
              } else if (col.includes('password') || col.includes('hash')) {
                def += ' TEXT';
              } else if (col.includes('role')) {
                def += " TEXT CHECK (role IN ('admin', 'superviseur', 'agent'))";
              } else if (col.includes('is_') || col.includes('has_')) {
                def += ' BOOLEAN DEFAULT FALSE';
              } else if (col.includes('date')) {
                def += ' DATE';
              } else if (col.includes('time')) {
                def += ' TIME';
              } else if (col.includes('lat') || col.includes('lon')) {
                def += ' DECIMAL(10, 8)';
              } else if (col.includes('count') || col.includes('number') || col.includes('amount')) {
                def += ' INTEGER DEFAULT 0';
              } else {
                def += ' TEXT';
              }
              
              return def;
            });
            
            migrationSQL += columnDefinitions.join(',\n');
            migrationSQL += '\n);\n\n';
            tableStructure = { columns: columns };
          }
        } catch (e) {
          // Fichier non trouvé ou erreur de lecture
        }
        
        if (!tableStructure) {
          // Structure par défaut
          migrationSQL += `\n-- Table: ${tableName} (structure par défaut)\n`;
          migrationSQL += `CREATE TABLE IF NOT EXISTS ${tableName} (\n`;
          migrationSQL += `    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,\n`;
          migrationSQL += `    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),\n`;
          migrationSQL += `    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()\n`;
          migrationSQL += `);\n\n`;
        }
      } catch (error) {
        console.warn(`⚠️  Erreur génération SQL pour ${tableName}:`, error.message);
        migrationSQL += `\n-- Table: ${tableName} (erreur de génération)\n`;
        migrationSQL += `-- CREATE TABLE IF NOT EXISTS ${tableName} (...);\n\n`;
      }
    }
    
    // Réactiver les triggers
    migrationSQL += `\n-- Réactiver les triggers\n`;
    migrationSQL += `SET session_replication_role = DEFAULT;\n\n`;
    
    // Index pour les tables communes
    const commonTables = ['users', 'presences', 'presence_validations', 'projects', 'checkins'];
    for (const table of commonTables) {
      if (existingTables.includes(table)) {
        migrationSQL += `-- Index pour ${table}\n`;
        if (table === 'users') {
          migrationSQL += `CREATE INDEX IF NOT EXISTS idx_${table}_email ON ${table}(email);\n`;
          migrationSQL += `CREATE INDEX IF NOT EXISTS idx_${table}_role ON ${table}(role);\n`;
        } else if (table.includes('user')) {
          migrationSQL += `CREATE INDEX IF NOT EXISTS idx_${table}_user_id ON ${table}(user_id);\n`;
        } else {
          migrationSQL += `CREATE INDEX IF NOT EXISTS idx_${table}_created_at ON ${table}(created_at);\n`;
        }
        migrationSQL += '\n';
      }
    }
    
    const filePath = path.join(BACKUP_DIR, 'optimized_migration.sql');
    await fs.writeFile(filePath, migrationSQL);
    console.log('✅ Script de migration optimisé créé');
    
    return migrationSQL;
  } catch (error) {
    console.error('❌ Erreur création script migration:', error.message);
    return null;
  }
}

async function createOptimizedImportScript(existingTables) {
  try {
    console.log('📥 Création du script d\'import optimisé...');
    
    const importScript = `// Script d'import optimisé pour les tables existantes
// Généré le: ${new Date().toISOString()}
// Tables concernées: ${existingTables.length}
// Version: 3.0.0

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs').promises;
const path = require('path');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Veuillez configurer SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Ordre d'import optimisé pour les tables existantes
const importOrder = [
  'users', 'system_settings', 'projects', 'permissions',
  'presences', 'checkins', 'presence_validations',
  'notifications', 'user_sessions', 'reports', 'messages'
];

async function importTable(tableName) {
  try {
    console.log(\`📥 Import: \${tableName}\`);
    
    const filePath = path.join('./tables', \`\${tableName}.json\`);
    
    try {
      const fileContent = await fs.readFile(filePath, 'utf8');
      const tableData = JSON.parse(fileContent);
      
      if (!tableData.data || tableData.data.length === 0) {
        console.log(\`⚠️  Pas de données pour \${tableName}\`);
        return { success: true, imported: 0, skipped: true };
      }
      
      // Import par lots optimisés
      const batchSize = 500;
      const batches = [];
      
      for (let i = 0; i < tableData.data.length; i += batchSize) {
        batches.push(tableData.data.slice(i, i + batchSize));
      }
      
      let totalImported = 0;
      let errorCount = 0;
      
      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        
        try {
          const { data, error } = await supabase
            .from(tableName)
            .insert(batch)
            .select();
          
          if (error) {
            console.error(\`❌ Erreur batch \${i + 1}/\${batches.length} \${tableName}:\`, error.message);
            errorCount++;
            
            // Import ligne par ligne en cas d'erreur
            for (const row of batch) {
              try {
                const { data: singleData, error: singleError } = await supabase
                  .from(tableName)
                  .insert(row)
                  .select();
                
                if (!singleError && singleData) {
                  totalImported++;
                }
              } catch (singleErr) {
                // Ignorer les erreurs individuelles
              }
            }
          } else {
            totalImported += data.length;
            if (i % 5 === 0) {
              console.log(\`✅ Progression \${tableName}: batch \${i + 1}/\${batches.length} (\${data.length} enregistrements)\`);
            }
          }
        } catch (batchError) {
          console.error(\`❌ Erreur batch \${i + 1} \${tableName}:\`, batchError.message);
          errorCount++;
        }
        
        // Pause entre les batches
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      
      console.log(\`📊 \${tableName}: \${totalImported} importés, \${errorCount} erreurs\`);
      return { success: true, imported: totalImported, errors: errorCount };
      
    } catch (fileError) {
      if (fileError.code === 'ENOENT') {
        console.log(\`⚠️  Fichier \${filePath} non trouvé, table \${tableName} ignorée\`);
        return { success: true, imported: 0, skipped: true };
      }
      throw fileError;
    }
    
  } catch (error) {
    console.error(\`❌ Erreur import \${tableName}:\`, error.message);
    return { success: false, error: error.message };
  }
}

async function main() {
  console.log('🚀 DÉBUT IMPORT OPTIMISÉ');
  console.log('='.repeat(50));
  
  const existingTables = [${existingTables.map(t => `'${t}'`).join(', ')}];
  
  // Trier selon l'ordre d'import, puis ajouter les autres
  const sortedTables = [
    ...importOrder.filter(table => existingTables.includes(table)),
    ...existingTables.filter(table => !importOrder.includes(table))
  ];
  
  console.log(\`📋 Ordre d'import: \${sortedTables.join(' -> ')}\`);
  
  let totalImported = 0;
  let totalErrors = 0;
  let skippedTables = 0;
  
  for (const table of sortedTables) {
    const result = await importTable(table);
    
    if (result.success) {
      if (result.skipped) {
        skippedTables++;
      } else {
        totalImported += result.imported || 0;
        totalErrors += result.errors || 0;
      }
    } else {
      totalErrors++;
    }
    
    // Pause entre les tables
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  
  console.log('\\n🎉 IMPORT TERMINÉ');
  console.log('='.repeat(50));
  console.log(\`📊 Tables traitées: \${sortedTables.length}\`);
  console.log(\`📈 Total enregistrements: \${totalImported}\`);
  console.log(\`⚠️  Total erreurs: \${totalErrors}\`);
  console.log(\`⏭️  Tables ignorées: \${skippedTables}\`);
  
  if (totalErrors > 0) {
    console.log('\\n💡 Certaines erreurs sont normales (contraintes, doublons, etc.)');
  }
}

main().catch(console.error);
`;

    const filePath = path.join(BACKUP_DIR, 'optimized_import.js');
    await fs.writeFile(filePath, importScript);
    console.log('✅ Script d\'import optimisé créé');
    
    return importScript;
  } catch (error) {
    console.error('❌ Erreur création script import:', error.message);
    return null;
  }
}

async function main() {
  try {
    console.log(`\n📁 Création du dossier de sauvegarde: ${BACKUP_DIR}`);
    await ensureDirectoryExists(BACKUP_DIR);
    
    // 1. Détecter les tables existantes
    const existingTables = await getExistingTables();
    
    if (existingTables.length === 0) {
      console.error('❌ Aucune table existante trouvée. Arrêt du processus.');
      return;
    }
    
    console.log(`\n📋 ${existingTables.length} tables existantes: ${existingTables.join(', ')}`);
    
    // 2. Exporter les données des tables existantes
    console.log('\n📤 Export des données des tables existantes...');
    const exportResults = [];
    
    for (const table of existingTables) {
      const result = await exportExistingTable(table);
      if (result) {
        exportResults.push(result);
      }
      
      // Pause pour éviter la surcharge
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    // 3. Créer le résumé
    await createFinalSummary(existingTables, exportResults);
    
    // 4. Créer les scripts optimisés
    await createOptimizedMigrationScript(existingTables);
    await createOptimizedImportScript(existingTables);
    
    // 5. Résumé final
    console.log('\n🎉 SAUVEGARDE OPTIMISÉE TERMINÉE');
    console.log('='.repeat(80));
    console.log(`📁 Dossier: ${BACKUP_DIR}`);
    console.log(`📊 Tables existantes: ${existingTables.length}`);
    console.log(`📋 Tables exportées: ${exportResults.length}`);
    console.log(`📈 Total enregistrements: ${exportResults.reduce((sum, table) => sum + (table.record_count || 0), 0)}`);
    
    console.log('\n📋 Fichiers créés:');
    console.log('  📄 backup_summary.json - Résumé complet de la sauvegarde');
    console.log('  📄 optimized_migration.sql - Script SQL pour les tables existantes');
    console.log('  📄 optimized_import.js - Script d\'import optimisé');
    console.log(`  📁 tables/ - Données des ${existingTables.length} tables existantes`);
    
    console.log('\n✅ Sauvegarde optimisée terminée !');
    console.log('🚀 Seules les tables réellement existantes ont été sauvegardées !');
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

main();
