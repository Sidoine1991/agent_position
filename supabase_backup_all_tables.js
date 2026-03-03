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

console.log('🔄 SAUVEGARDE COMPLÈTE DE TOUTES LES TABLES SUPABASE');
console.log('='.repeat(80));
console.log(`🔗 URL: ${supabaseUrl}`);
console.log(`🔑 Clé: ${supabaseKey ? '✅ Configurée' : '❌ Manquante'}`);

const BACKUP_DIR = `supabase_backup_all_tables_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}`;

async function ensureDirectoryExists(dirPath) {
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
  }
}

async function getAllTables() {
  try {
    console.log('🔍 Récupération de toutes les tables...');
    
    // Méthode 1: Utiliser information_schema
    const { data: tables, error } = await supabase
      .from('information_schema.tables')
      .select('table_name')
      .eq('table_schema', 'public')
      .eq('table_type', 'BASE TABLE')
      .neq('table_name', 'schema_migrations'); // Exclure les tables de migrations
    
    if (error) {
      console.warn('⚠️  Erreur information_schema, tentative alternative...');
      
      // Méthode 2: Essayer une requête SQL directe
      const { data: sqlResult, error: sqlError } = await supabase
        .rpc('exec_sql', { 
          sql: "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name != 'schema_migrations';" 
        });
      
      if (sqlError) {
        console.warn('⚠️  Erreur requête SQL, utilisation de la liste par défaut...');
        
        // Méthode 3: Liste par défaut des tables connues
        return [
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
      }
      
      return sqlResult.map(row => row.table_name);
    }
    
    const tableNames = tables.map(table => table.table_name);
    console.log(`✅ ${tableNames.length} tables trouvées`);
    
    return tableNames;
  } catch (error) {
    console.error('❌ Erreur récupération tables:', error.message);
    return [];
  }
}

async function exportTable(tableName) {
  try {
    console.log(`📤 Export de la table: ${tableName}`);
    
    // Essayer d'abord un select simple
    let { data, error } = await supabase
      .from(tableName)
      .select('*')
      .limit(50000); // Limiter pour éviter les timeouts
    
    if (error) {
      console.warn(`⚠️  Erreur export ${tableName}: ${error.message}`);
      
      // Essayer avec des colonnes spécifiques si le select * échoue
      try {
        const { data: columnsData, error: columnsError } = await supabase
          .from('information_schema.columns')
          .select('column_name')
          .eq('table_name', tableName)
          .eq('table_schema', 'public');
        
        if (!columnsError && columnsData && columnsData.length > 0) {
          const columns = columnsData.map(col => col.column_name).join(', ');
          const { data: specificData, error: specificError } = await supabase
            .from(tableName)
            .select(columns)
            .limit(50000);
          
          if (!specificError) {
            data = specificData;
            error = null;
          }
        }
      } catch (e) {
        // Ignorer les erreurs de la tentative de récupération des colonnes
      }
    }
    
    if (error) {
      console.warn(`❌ Échec export ${tableName}: ${error.message}`);
      return null;
    }
    
    const filePath = path.join(BACKUP_DIR, 'tables', `${tableName}.json`);
    await ensureDirectoryExists(path.dirname(filePath));
    
    const exportData = {
      table: tableName,
      export_date: new Date().toISOString(),
      record_count: data ? data.length : 0,
      data: data || [],
      export_method: 'select_all',
      backup_version: '2.0.0'
    };
    
    await fs.writeFile(filePath, JSON.stringify(exportData, null, 2));
    console.log(`✅ ${tableName}: ${data ? data.length : 0} enregistrements`);
    
    return exportData;
  } catch (error) {
    console.error(`❌ Erreur export ${tableName}:`, error.message);
    return null;
  }
}

async function exportTableSchema(tableName) {
  try {
    console.log(`📋 Export schéma: ${tableName}`);
    
    // Récupérer les informations détaillées sur les colonnes
    const { data: columns, error: columnsError } = await supabase
      .from('information_schema.columns')
      .select(`
        column_name,
        data_type,
        is_nullable,
        column_default,
        character_maximum_length,
        numeric_precision,
        numeric_scale,
        ordinal_position
      `)
      .eq('table_name', tableName)
      .eq('table_schema', 'public')
      .order('ordinal_position');
    
    if (columnsError) {
      console.warn(`⚠️  Impossible d'obtenir le schéma détaillé pour ${tableName}`);
      return null;
    }
    
    // Récupérer les contraintes de clés étrangères
    const { data: constraints, error: constraintsError } = await supabase
      .from('information_schema.table_constraints')
      .select(`
        constraint_name,
        constraint_type
      `)
      .eq('table_name', tableName)
      .eq('table_schema', 'public');
    
    // Récupérer les clés étrangères
    const { data: foreignKeys, error: foreignKeysError } = await supabase
      .from('information_schema.key_column_usage')
      .select(`
        column_name,
        referenced_table_name,
        referenced_column_name
      `)
      .eq('table_name', tableName)
      .eq('table_schema', 'public')
      .not('referenced_table_name', 'is', null);
    
    const schema = {
      table: tableName,
      export_date: new Date().toISOString(),
      columns: columns || [],
      constraints: constraints || [],
      foreign_keys: foreignKeys || [],
      backup_version: '2.0.0'
    };
    
    const filePath = path.join(BACKUP_DIR, 'schemas', `${tableName}_schema.json`);
    await ensureDirectoryExists(path.dirname(filePath));
    await fs.writeFile(filePath, JSON.stringify(schema, null, 2));
    
    return schema;
  } catch (error) {
    console.error(`❌ Erreur schéma ${tableName}:`, error.message);
    return null;
  }
}

async function createCompleteMigrationScript(allTables) {
  try {
    console.log('📜 Création du script de migration complet...');
    
    let migrationSQL = `-- Script de migration complet pour la base de données Presence CCR-B
-- Généré le: ${new Date().toISOString()}
-- Nombre de tables: ${allTables.length}
-- Utilisation: 
-- 1. Créer un nouveau projet Supabase
-- 2. Exécuter ce script dans l'éditeur SQL Supabase
-- 3. Importer les données avec le script d'import

-- Désactiver les triggers temporaires
SET session_replication_role = replica;

`;

    // Pour chaque table, créer le SQL de création
    for (const tableName of allTables) {
      try {
        console.log(`📝 Génération SQL pour: ${tableName}`);
        
        // Récupérer le schéma de la table
        const schemaFilePath = path.join(BACKUP_DIR, 'schemas', `${tableName}_schema.json`);
        let schema = null;
        
        try {
          const schemaContent = await fs.readFile(schemaFilePath, 'utf8');
          schema = JSON.parse(schemaContent);
        } catch (e) {
          // Si le schéma n'existe pas, utiliser une structure par défaut
          schema = { columns: [] };
        }
        
        if (schema && schema.columns && schema.columns.length > 0) {
          migrationSQL += `\n-- Table: ${tableName}\n`;
          migrationSQL += `CREATE TABLE IF NOT EXISTS ${tableName} (\n`;
          
          const columnDefinitions = schema.columns.map((col, index) => {
            let def = `    ${col.column_name} `;
            
            // Conversion des types de données
            switch (col.data_type.toUpperCase()) {
              case 'BIGINT':
                def += 'BIGINT';
                if (col.column_default && col.column_default.includes('nextval')) {
                  def += ' GENERATED ALWAYS AS IDENTITY';
                }
                break;
              case 'TEXT':
                def += 'TEXT';
                break;
              case 'VARCHAR':
              case 'CHARACTER VARYING':
                def += `VARCHAR(${col.character_maximum_length || 255})`;
                break;
              case 'TIMESTAMP WITH TIME ZONE':
                def += 'TIMESTAMP WITH TIME ZONE';
                if (col.column_default && col.column_default.includes('now()')) {
                  def += ' DEFAULT NOW()';
                }
                break;
              case 'DATE':
                def += 'DATE';
                break;
              case 'TIME':
                def += 'TIME';
                break;
              case 'DECIMAL':
              case 'NUMERIC':
                def += `DECIMAL(${col.numeric_precision || 10}, ${col.numeric_scale || 2})`;
                break;
              case 'INTEGER':
              case 'INT':
                def += 'INTEGER';
                break;
              case 'BOOLEAN':
              case 'BOOL':
                def += 'BOOLEAN';
                if (col.column_default) {
                  def += ` DEFAULT ${col.column_default}`;
                }
                break;
              case 'JSONB':
                def += 'JSONB';
                break;
              case 'UUID':
                def += 'UUID';
                break;
              default:
                def += col.data_type;
            }
            
            if (col.is_nullable === 'NO' && !col.column_default?.includes('nextval')) {
              def += ' NOT NULL';
            }
            
            if (col.column_default && !col.column_default.includes('nextval') && !col.column_default.includes('now()')) {
              def += ` DEFAULT ${col.column_default}`;
            }
            
            return def;
          });
          
          migrationSQL += columnDefinitions.join(',\n');
          migrationSQL += '\n);\n\n';
        } else {
          // Structure par défaut si le schéma n'est pas disponible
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
    
    // Index de base pour les tables communes
    const commonTables = ['users', 'presences', 'presence_validations', 'projects', 'plannings'];
    for (const table of commonTables) {
      if (allTables.includes(table)) {
        migrationSQL += `-- Index pour ${table}\n`;
        if (table === 'users') {
          migrationSQL += `CREATE INDEX IF NOT EXISTS idx_${table}_email ON ${table}(email);\n`;
          migrationSQL += `CREATE INDEX IF NOT EXISTS idx_${table}_role ON ${table}(role);\n`;
        } else {
          migrationSQL += `CREATE INDEX IF NOT EXISTS idx_${table}_user_id ON ${table}(user_id);\n`;
          migrationSQL += `CREATE INDEX IF NOT EXISTS idx_${table}_created_at ON ${table}(created_at);\n`;
        }
        migrationSQL += '\n';
      }
    }
    
    const filePath = path.join(BACKUP_DIR, 'complete_migration.sql');
    await fs.writeFile(filePath, migrationSQL);
    console.log('✅ Script de migration complet créé');
    
    return migrationSQL;
  } catch (error) {
    console.error('❌ Erreur création script migration:', error.message);
    return null;
  }
}

async function createCompleteImportScript(allTables) {
  try {
    console.log('📥 Création du script d\'import complet...');
    
    const importScript = `// Script d'import complet pour la base de données Presence CCR-B
// Généré le: ${new Date().toISOString()}
// Tables concernées: ${allTables.length}
// Prérequis: 
// 1. Avoir exécuté le script complete_migration.sql
// 2. Configurer les variables d'environnement Supabase
// 3. Exécuter: node complete_import.js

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

// Ordre d'import des tables pour respecter les contraintes de clés étrangères
const importOrder = [
  'users', 'departments', 'projects', 'locations', 'equipment',
  'user_profiles', 'permissions', 'user_roles', 'role_permissions',
  'tasks', 'project_members', 'project_phases', 'project_milestones',
  'plannings', 'presences', 'checkins', 'presence_validations',
  'weekly_summaries', 'notifications', 'reports', 'user_sessions',
  'audit_logs', 'auth_tokens', 'password_resets', 'email_logs',
  'system_settings', 'user_preferences', 'login_attempts', 'access_logs'
];

async function importTable(tableName) {
  try {
    console.log(\`📥 Import de la table: \${tableName}\`);
    
    const filePath = path.join('./tables', \`\${tableName}.json\`);
    
    try {
      const fileContent = await fs.readFile(filePath, 'utf8');
      const tableData = JSON.parse(fileContent);
      
      if (!tableData.data || tableData.data.length === 0) {
        console.log(\`⚠️  Pas de données à importer pour \${tableName}\`);
        return { success: true, imported: 0 };
      }
      
      // Importer les données par lots pour éviter les timeouts
      const batchSize = 1000;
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
            console.error(\`❌ Erreur import batch \${i + 1}/${batches.length} \${tableName}:\`, error.message);
            errorCount++;
            
            // Essayer d'importer ligne par ligne en cas d'erreur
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
            console.log(\`✅ Batch \${i + 1}/${batches.length} \${tableName}: \${data.length} enregistrements\`);
          }
        } catch (batchError) {
          console.error(\`❌ Erreur batch \${i + 1} \${tableName}:\`, batchError.message);
          errorCount++;
        }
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
  console.log('🚀 DÉBUT DE L\'IMPORT COMPLET');
  console.log('='.repeat(50));
  
  const allTables = [${allTables.map(t => `'${t}'`).join(', ')}];
  
  // Trier les tables selon l'ordre d'import
  const sortedTables = [
    ...importOrder.filter(table => allTables.includes(table)),
    ...allTables.filter(table => !importOrder.includes(table))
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
    
    // Pause entre les tables pour éviter la surcharge
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  console.log('\\n🎉 IMPORT TERMINÉ');
  console.log('='.repeat(50));
  console.log(\`📊 Tables traitées: \${sortedTables.length}\`);
  console.log(\`📈 Total enregistrements: \${totalImported}\`);
  console.log(\`⚠️  Total erreurs: \${totalErrors}\`);
  console.log(\`⏭️  Tables ignorées: \${skippedTables}\`);
  
  if (totalErrors > 0) {
    console.log('\\n⚠️  Certaines erreurs sont normales (doublons, contraintes, etc.)');
  }
}

main().catch(console.error);
`;

    const filePath = path.join(BACKUP_DIR, 'complete_import.js');
    await fs.writeFile(filePath, importScript);
    console.log('✅ Script d\'import complet créé');
    
    return importScript;
  } catch (error) {
    console.error('❌ Erreur création script import:', error.message);
    return null;
  }
}

async function createCompleteREADME(allTables, exportResults) {
  try {
    console.log('📖 Création du README complet...');
    
    const readme = `# Sauvegarde Complète - Toutes les Tables Supabase

**Date de sauvegarde:** ${new Date().toLocaleDateString('fr-FR')}  
**Version:** 2.0.0  
**Projet:** Presence CCR-B  
**Tables exportées:** ${allTables.length}  
**Total enregistrements:** ${exportResults.reduce((sum, table) => sum + (table?.record_count || 0), 0)}

## 📊 Statistiques d'Export

${allTables.map(tableName => {
  const result = exportResults.find(r => r?.table === tableName);
  const count = result?.record_count || 0;
  const status = result ? '✅' : '❌';
  return `- ${status} **${tableName}**: ${count} enregistrements`;
}).join('\n')}

## 📁 Structure du dossier

\`\`\`
supabase_backup_all_tables_${new Date().toISOString().split('T')[0]}/
├── 📄 config.json                    # Configuration du projet
├── 📄 complete_migration.sql          # Script SQL complet pour créer TOUTES les tables
├── 📄 complete_import.js             # Script pour importer TOUTES les données
├── 📄 README.md                     # Ce fichier
├── 📁 tables/                       # Données de toutes les tables (${allTables.length} fichiers)
│   ├── ${allTables.slice(0, 5).join('.json\n│   ├── ')}${allTables.length > 5 ? '.json' : ''}
${allTables.length > 5 ? '│   └── ... (' + (allTables.length - 5) + ' autres fichiers)' : ''}
└── 📁 schemas/                      # Schémas détaillés de toutes les tables
    ├── ${allTables.slice(0, 5).map(t => t + '_schema.json').join('\n    ├── ')}${allTables.length > 5 ? '\n    └── ... (' + (allTables.length - 5) + ' autres schémas)' : ''}
\`\`\`

## 🚀 Processus de Migration Complet

### Étape 1: Créer le nouveau projet Supabase
1. Connectez-vous à [Supabase](https://supabase.com)
2. Créez un nouveau projet
3. Notez l'URL et la clé service role

### Étape 2: Configurer l'environnement
1. Copiez ce dossier de sauvegarde
2. Créez un fichier \`.env\` avec:
   \`\`\`
   SUPABASE_URL=https://votre-nouveau-projet.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=votre_clé_service_role
   \`\`\`

### Étape 3: Créer TOUTES les tables
1. Allez dans l'éditeur SQL Supabase
2. Copiez-collez le contenu de \`complete_migration.sql\`
3. Exécutez le script (peut prendre plusieurs minutes)
4. Vérifiez que toutes les tables sont créées

### Étape 4: Importer TOUTES les données
1. Installez les dépendances: \`npm install @supabase/supabase-js dotenv\`
2. Exécutez: \`node complete_import.js\`
3. Suivez la progression dans la console

### Étape 5: Vérifier la migration
1. Vérifiez le nombre d'enregistrements par table
2. Testez les fonctionnalités clés de l'application
3. Mettez à jour la configuration de l'application

## 📋 Liste Complète des Tables

${allTables.map((tableName, index) => {
  const result = exportResults.find(r => r?.table === tableName);
  const count = result?.record_count || 0;
  return `${index + 1}. **${tableName}** - ${count} enregistrements`;
}).join('\n')}

## ⚠️ Notes Importantes

### Performance
- L'import peut prendre du temps pour les grosses tables
- Le script utilise des lots de 1000 enregistrements
- Des pauses sont ajoutées entre les tables pour éviter la surcharge

### Erreurs Possibles
- Certaines erreurs sont normales (doublons, contraintes)
- Le script continue même en cas d'erreurs partielles
- Vérifiez les logs pour identifier les problèmes

### Nettoyage Pré-Migration
- Pensez à nettoyer les données sensibles si nécessaire
- Vérifiez les formats de dates et nombres
- Assurez-vous que les clés étrangères sont valides

## 🔧 Personnalisation

### Modifier l'ordre d'import
Le fichier \`complete_import.js\` contient une variable \`importOrder\` qui définit l'ordre d'import des tables pour respecter les contraintes.

### Filtrer les tables
Vous pouvez modifier les scripts pour n'importer que certaines tables:
- Commentez les tables non désirées dans \`complete_migration.sql\`
- Retirez les tables du tableau \`allTables\` dans \`complete_import.js\`

## 🆘 Support

En cas de problème:
1. Vérifiez les logs d'erreur dans la console
2. Assurez-vous que les clés Supabase sont correctes
3. Vérifiez la connexion internet
4. Essayez d'importer table par table si nécessaire

---
*Généré automatiquement le ${new Date().toISOString()}*  
*Version complète avec ${allTables.length} tables*
`;

    const filePath = path.join(BACKUP_DIR, 'README.md');
    await fs.writeFile(filePath, readme);
    console.log('✅ README complet créé');
    
    return readme;
  } catch (error) {
    console.error('❌ Erreur création README:', error.message);
    return null;
  }
}

async function main() {
  try {
    console.log(`\n📁 Création du dossier de sauvegarde: ${BACKUP_DIR}`);
    await ensureDirectoryExists(BACKUP_DIR);
    
    // 1. Récupérer toutes les tables
    const allTables = await getAllTables();
    
    if (allTables.length === 0) {
      console.error('❌ Aucune table trouvée. Arrêt du processus.');
      return;
    }
    
    console.log(`\n📋 ${allTables.length} tables trouvées: ${allTables.join(', ')}`);
    
    // 2. Exporter la configuration
    const config = {
      export_date: new Date().toISOString(),
      supabase_url: supabaseUrl,
      project_name: 'Presence CCR-B',
      version: '2.0.0',
      environment: process.env.NODE_ENV || 'development',
      total_tables: allTables.length,
      tables: allTables,
      export_method: 'complete_all_tables',
      features: {
        authentication: true,
        real_time: true,
        storage: true,
        edge_functions: false,
        complete_backup: true
      }
    };
    
    const configPath = path.join(BACKUP_DIR, 'config.json');
    await fs.writeFile(configPath, JSON.stringify(config, null, 2));
    console.log('✅ Configuration exportée');
    
    // 3. Exporter les schémas de toutes les tables
    console.log('\n📋 Export des schémas de toutes les tables...');
    const schemaResults = [];
    for (const table of allTables) {
      const schema = await exportTableSchema(table);
      if (schema) schemaResults.push(schema);
    }
    
    // 4. Exporter les données de toutes les tables
    console.log('\n📤 Export des données de toutes les tables...');
    const exportResults = [];
    for (const table of allTables) {
      const result = await exportTable(table);
      if (result) exportResults.push(result);
      
      // Petite pause pour éviter la surcharge du serveur
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    // 5. Créer les scripts complets
    await createCompleteMigrationScript(allTables);
    await createCompleteImportScript(allTables);
    
    // 6. Créer le README complet
    await createCompleteREADME(allTables, exportResults);
    
    // 7. Résumé final
    console.log('\n🎉 SAUVEGARDE COMPLÈTE TERMINÉE');
    console.log('='.repeat(80));
    console.log(`📁 Dossier: ${BACKUP_DIR}`);
    console.log(`📊 Tables trouvées: ${allTables.length}`);
    console.log(`📋 Tables exportées: ${exportResults.length}`);
    console.log(`📈 Total enregistrements: ${exportResults.reduce((sum, table) => sum + (table.record_count || 0), 0)}`);
    console.log(`📋 Schémas exportés: ${schemaResults.length}`);
    
    console.log('\n📋 Fichiers créés:');
    console.log('  📄 config.json - Configuration complète');
    console.log('  📄 complete_migration.sql - Script SQL pour TOUTES les tables');
    console.log('  📄 complete_import.js - Script d\'import pour TOUTES les données');
    console.log('  📄 README.md - Documentation complète');
    console.log(`  📁 tables/ - Données des ${allTables.length} tables`);
    console.log(`  📁 schemas/ - Schémas des ${allTables.length} tables`);
    
    // Afficher les tables avec des erreurs
    const failedTables = allTables.filter(table => !exportResults.find(r => r.table === table));
    if (failedTables.length > 0) {
      console.log('\n⚠️  Tables non exportées:');
      failedTables.forEach(table => console.log(`  ❌ ${table}`));
    }
    
    console.log('\n✅ Sauvegarde complète de toutes les tables terminée !');
    console.log('🚀 Vous pouvez maintenant migrer TOUTE votre base de données vers n\'importe quel compte Supabase !');
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

main();
