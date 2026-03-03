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

console.log('🔄 SAUVEGARDE COMPLÈTE DE LA BASE SUPABASE');
console.log('='.repeat(80));
console.log(`🔗 URL: ${supabaseUrl}`);
console.log(`🔑 Clé: ${supabaseKey ? '✅ Configurée' : '❌ Manquante'}`);

// Liste des tables principales à sauvegarder
const TABLES_TO_BACKUP = [
  'users',
  'presences',
  'presence_validations',
  'projects',
  'plannings',
  'weekly_summaries',
  'permissions',
  'notifications',
  'checkins',
  'reports',
  'user_sessions',
  'audit_logs'
];

// Créer le dossier de sauvegarde
const BACKUP_DIR = `supabase_backup_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}`;

async function ensureDirectoryExists(dirPath) {
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
  }
}

async function exportTable(tableName) {
  try {
    console.log(`📤 Export de la table: ${tableName}`);
    
    const { data, error } = await supabase
      .from(tableName)
      .select('*');
    
    if (error) {
      console.warn(`⚠️  Erreur export ${tableName}:`, error.message);
      return null;
    }
    
    const filePath = path.join(BACKUP_DIR, 'tables', `${tableName}.json`);
    await ensureDirectoryExists(path.dirname(filePath));
    
    const exportData = {
      table: tableName,
      export_date: new Date().toISOString(),
      record_count: data ? data.length : 0,
      data: data || []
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
    
    // Récupérer les informations sur les colonnes
    const { data: columns, error: columnsError } = await supabase
      .rpc('get_table_columns', { table_name: tableName });
    
    if (columnsError) {
      // Alternative: utiliser information_schema si la RPC n'existe pas
      const { data: schemaData, error: schemaError } = await supabase
        .from('information_schema.columns')
        .select('*')
        .eq('table_name', tableName);
      
      if (schemaError) {
        console.warn(`⚠️  Impossible d'obtenir le schéma pour ${tableName}`);
        return null;
      }
      
      const schema = {
        table: tableName,
        columns: schemaData,
        export_date: new Date().toISOString()
      };
      
      const filePath = path.join(BACKUP_DIR, 'schemas', `${tableName}_schema.json`);
      await ensureDirectoryExists(path.dirname(filePath));
      await fs.writeFile(filePath, JSON.stringify(schema, null, 2));
      
      return schema;
    }
    
    const schema = {
      table: tableName,
      columns: columns,
      export_date: new Date().toISOString()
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

async function exportConfiguration() {
  try {
    console.log('⚙️  Export de la configuration...');
    
    const config = {
      export_date: new Date().toISOString(),
      supabase_url: supabaseUrl,
      project_name: 'Presence CCR-B',
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      tables: TABLES_TO_BACKUP,
      features: {
        authentication: true,
        real_time: true,
        storage: true,
        edge_functions: false
      }
    };
    
    const filePath = path.join(BACKUP_DIR, 'config.json');
    await fs.writeFile(filePath, JSON.stringify(config, null, 2));
    console.log('✅ Configuration exportée');
    
    return config;
  } catch (error) {
    console.error('❌ Erreur export configuration:', error.message);
    return null;
  }
}

async function createMigrationScript() {
  try {
    console.log('📜 Création du script de migration...');
    
    const migrationScript = `-- Script de migration pour la base de données Presence CCR-B
-- Généré le: ${new Date().toISOString()}
-- Utilisation: 
-- 1. Créer un nouveau projet Supabase
-- 2. Exécuter ce script dans l'éditeur SQL Supabase
-- 3. Importer les données avec le script d'import

-- Création des tables principales

-- Table users
CREATE TABLE IF NOT EXISTS users (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'superviseur', 'agent')),
    phone TEXT,
    departement TEXT,
    commune TEXT,
    arrondissement TEXT,
    village TEXT,
    project_name TEXT,
    reference_lat DECIMAL(10, 8),
    reference_lon DECIMAL(11, 8),
    tolerance_radius_meters INTEGER DEFAULT 5000,
    expected_days_per_month INTEGER,
    expected_hours_per_month INTEGER,
    contract_start_date DATE,
    contract_end_date DATE,
    years_of_service DECIMAL(5, 2),
    supervisor_id BIGINT REFERENCES users(id),
    is_verified BOOLEAN DEFAULT FALSE,
    verification_code TEXT,
    verification_expires TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table presences
CREATE TABLE IF NOT EXISTS presences (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE,
    location_lat DECIMAL(10, 8),
    location_lng DECIMAL(11, 8),
    location_name TEXT,
    notes TEXT,
    photo_url TEXT,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
    checkin_type TEXT DEFAULT 'manual' CHECK (checkin_type IN ('manual', 'automatic', 'geofenced')),
    within_tolerance BOOLEAN DEFAULT TRUE,
    distance_from_reference_m DECIMAL(10, 2),
    tolerance_meters INTEGER DEFAULT 5000,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table presence_validations
CREATE TABLE IF NOT EXISTS presence_validations (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    presence_id BIGINT NOT NULL REFERENCES presences(id) ON DELETE CASCADE,
    validator_id BIGINT NOT NULL REFERENCES users(id),
    validation_type TEXT NOT NULL CHECK (validation_type IN ('supervisor', 'auto', 'admin')),
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    comments TEXT,
    photo_url TEXT,
    validation_time TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table projects
CREATE TABLE IF NOT EXISTS projects (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    name TEXT NOT NULL,
    description TEXT,
    start_date DATE,
    end_date DATE,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused', 'cancelled')),
    manager_id BIGINT REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table plannings
CREATE TABLE IF NOT EXISTS plannings (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id BIGINT REFERENCES projects(id),
    date DATE NOT NULL,
    start_time TIME,
    end_time TIME,
    task_type TEXT,
    location_name TEXT,
    location_lat DECIMAL(10, 8),
    location_lng DECIMAL(11, 8),
    notes TEXT,
    status TEXT DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'cancelled', 'modified')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table weekly_summaries
CREATE TABLE IF NOT EXISTS weekly_summaries (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    week_start DATE NOT NULL,
    week_end DATE NOT NULL,
    total_days INTEGER DEFAULT 0,
    total_hours DECIMAL(5, 2) DEFAULT 0,
    tasks_completed INTEGER DEFAULT 0,
    tasks_planned INTEGER DEFAULT 0,
    performance_score DECIMAL(5, 2) DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, week_start)
);

-- Table permissions
CREATE TABLE IF NOT EXISTS permissions (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    resource TEXT NOT NULL,
    action TEXT NOT NULL,
    granted BOOLEAN DEFAULT TRUE,
    granted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table notifications
CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'info' CHECK (type IN ('info', 'warning', 'error', 'success')),
    read BOOLEAN DEFAULT FALSE,
    data JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table checkins
CREATE TABLE IF NOT EXISTS checkins (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    location_lat DECIMAL(10, 8),
    location_lng DECIMAL(11, 8),
    location_name TEXT,
    photo_url TEXT,
    checkin_type TEXT DEFAULT 'checkin' CHECK (checkin_type IN ('checkin', 'checkout')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table reports
CREATE TABLE IF NOT EXISTS reports (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    report_type TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT,
    data JSONB,
    period_start DATE,
    period_end DATE,
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'rejected')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table user_sessions
CREATE TABLE IF NOT EXISTS user_sessions (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_token TEXT UNIQUE NOT NULL,
    device_info TEXT,
    ip_address INET,
    user_agent TEXT,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    user_id BIGINT REFERENCES users(id),
    action TEXT NOT NULL,
    table_name TEXT,
    record_id BIGINT,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour optimiser les performances
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_presences_user_id ON presences(user_id);
CREATE INDEX IF NOT EXISTS idx_presences_start_time ON presences(start_time);
CREATE INDEX IF NOT EXISTS idx_presence_validations_presence_id ON presence_validations(presence_id);
CREATE INDEX IF NOT EXISTS idx_plannings_user_id ON plannings(user_id);
CREATE INDEX IF NOT EXISTS idx_plannings_date ON plannings(date);
CREATE INDEX IF NOT EXISTS idx_weekly_summaries_user_id ON weekly_summaries(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_checkins_user_id ON checkins(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_user_id ON reports(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

-- RLS (Row Level Security) policies
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE presences ENABLE ROW LEVEL SECURITY;
ALTER TABLE presence_validations ENABLE ROW LEVEL SECURITY;
ALTER TABLE plannings ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;

-- Politiques RLS de base
CREATE POLICY "Users can view own profile" ON users FOR SELECT USING (auth.uid()::text = id::text);
CREATE POLICY "Users can update own profile" ON users FOR UPDATE USING (auth.uid()::text = id::text);

CREATE POLICY "Users can view own presences" ON presences FOR SELECT USING (auth.uid()::text = user_id::text);
CREATE POLICY "Users can insert own presences" ON presences FOR INSERT WITH CHECK (auth.uid()::text = user_id::text);
CREATE POLICY "Users can update own presences" ON presences FOR UPDATE USING (auth.uid()::text = user_id::text);

CREATE POLICY "Users can view own plannings" ON plannings FOR SELECT USING (auth.uid()::text = user_id::text);
CREATE POLICY "Users can insert own plannings" ON plannings FOR INSERT WITH CHECK (auth.uid()::text = user_id::text);
CREATE POLICY "Users can update own plannings" ON plannings FOR UPDATE USING (auth.uid()::text = user_id::text);

-- Fonctions et triggers pour updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_presences_updated_at BEFORE UPDATE ON presences FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_plannings_updated_at BEFORE UPDATE ON plannings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_weekly_summaries_updated_at BEFORE UPDATE ON weekly_summaries FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_permissions_updated_at BEFORE UPDATE ON permissions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_reports_updated_at BEFORE UPDATE ON reports FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
`;

    const filePath = path.join(BACKUP_DIR, 'migration.sql');
    await fs.writeFile(filePath, migrationScript);
    console.log('✅ Script de migration créé');
    
    return migrationScript;
  } catch (error) {
    console.error('❌ Erreur création script migration:', error.message);
    return null;
  }
}

async function createImportScript() {
  try {
    console.log('📥 Création du script d\'import...');
    
    const importScript = `// Script d'import des données pour la base de données Presence CCR-B
// Généré le: ${new Date().toISOString()}
// Prérequis: 
// 1. Avoir exécuté le script migration.sql
// 2. Configurer les variables d'environnement Supabase
// 3. Exécuter: node import_data.js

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

async function importTable(tableName) {
  try {
    console.log(\`📥 Import de la table: \${tableName}\`);
    
    const filePath = path.join('./tables', \`\${tableName}.json\`);
    const fileContent = await fs.readFile(filePath, 'utf8');
    const tableData = JSON.parse(fileContent);
    
    if (!tableData.data || tableData.data.length === 0) {
      console.log(\`⚠️  Pas de données à importer pour \${tableName}\`);
      return;
    }
    
    // Désactiver les triggers et contraintes temporairement
    await supabase.rpc('exec_sql', { 
      sql: \`ALTER TABLE \${tableName} DISABLE TRIGGER ALL;\` 
    });
    
    // Importer les données par lots
    const batchSize = 1000;
    const batches = [];
    
    for (let i = 0; i < tableData.data.length; i += batchSize) {
      batches.push(tableData.data.slice(i, i + batchSize));
    }
    
    let totalImported = 0;
    
    for (const batch of batches) {
      const { data, error } = await supabase
        .from(tableName)
        .insert(batch)
        .select();
      
      if (error) {
        console.error(\`❌ Erreur import batch \${tableName}:\`, error);
        continue;
      }
      
      totalImported += data.length;
    }
    
    // Réactiver les triggers
    await supabase.rpc('exec_sql', { 
      sql: \`ALTER TABLE \${tableName} ENABLE TRIGGER ALL;\` 
    });
    
    console.log(\`✅ \${tableName}: \${totalImported} enregistrements importés\`);
    
  } catch (error) {
    console.error(\`❌ Erreur import \${tableName}:\`, error.message);
  }
}

async function main() {
  const tables = [
    'users',
    'projects',
    'presences',
    'presence_validations',
    'plannings',
    'weekly_summaries',
    'permissions',
    'notifications',
    'checkins',
    'reports',
    'user_sessions',
    'audit_logs'
  ];
  
  for (const table of tables) {
    await importTable(table);
  }
  
  console.log('🎉 Import terminé !');
}

main().catch(console.error);
`;

    const filePath = path.join(BACKUP_DIR, 'import_data.js');
    await fs.writeFile(filePath, importScript);
    console.log('✅ Script d\'import créé');
    
    return importScript;
  } catch (error) {
    console.error('❌ Erreur création script import:', error.message);
    return null;
  }
}

async function createREADME() {
  try {
    console.log('📖 Création du README...');
    
    const readme = `# Sauvegarde Complète - Base de Données Presence CCR-B

**Date de sauvegarde:** ${new Date().toLocaleDateString('fr-FR')}  
**Version:** 1.0.0  
**Projet:** Presence CCR-B

## 📁 Structure du dossier

\`\`\`
supabase_backup_${new Date().toISOString().split('T')[0]}/
├── 📄 config.json              # Configuration du projet
├── 📄 migration.sql             # Script SQL pour créer les tables
├── 📄 import_data.js            # Script pour importer les données
├── 📄 README.md                # Ce fichier
├── 📁 tables/                  # Données des tables
│   ├── users.json
│   ├── presences.json
│   ├── presence_validations.json
│   ├── projects.json
│   ├── plannings.json
│   ├── weekly_summaries.json
│   ├── permissions.json
│   ├── notifications.json
│   ├── checkins.json
│   ├── reports.json
│   ├── user_sessions.json
│   └── audit_logs.json
└── 📁 schemas/                 # Schémas des tables
    ├── users_schema.json
    ├── presences_schema.json
    └── ...
\`\`\`

## 🚀 Comment migrer vers un nouveau compte Supabase

### Étape 1: Créer le nouveau projet
1. Connectez-vous à [Supabase](https://supabase.com)
2. Créez un nouveau projet
3. Notez l'URL et la clé service role

### Étape 2: Configurer l'environnement
1. Copiez ce dossier de sauvegarde
2. Créez un fichier \`.env\` avec:
   \`\`\`
   SUPABASE_URL=https://votre-projet.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=votre_clé_service_role
   \`\`\`

### Étape 3: Créer les tables
1. Allez dans l'éditeur SQL Supabase
2. Copiez-collez le contenu de \`migration.sql\`
3. Exécutez le script

### Étape 4: Importer les données
1. Installez les dépendances: \`npm install @supabase/supabase-js dotenv\`
2. Exécutez: \`node import_data.js\`

### Étape 5: Configurer l'application
1. Mettez à jour les variables d'environnement de votre application
2. Redémarrez le serveur

## 📊 Tables sauvegardées

- **users**: Utilisateurs et profils
- **presences**: Pointages et présences
- **presence_validations**: Validations des présences
- **projects**: Projets et activités
- **plannings**: Planifications des tâches
- **weekly_summaries**: Résumés hebdomadaires
- **permissions**: Permissions et droits d'accès
- **notifications**: Notifications système
- **checkins**: Pointages de début/fin
- **reports**: Rapports et analyses
- **user_sessions**: Sessions utilisateur
- **audit_logs**: Journal d'audit

## 🔧 Personnalisation

### Modifier les données avant import
Les fichiers JSON dans le dossier \`tables/\` peuvent être modifiés avant l'import:
- Supprimer des utilisateurs spécifiques
- Modifier des dates ou valeurs
- Nettoyer les données sensibles

### Adapter le schéma
Le fichier \`migration.sql\` peut être modifié pour:
- Ajouter de nouvelles colonnes
- Modifier des contraintes
- Ajouter des index supplémentaires

## ⚠️ Notes importantes

1. **Sauvegarde régulière**: Effectuez des sauvegardes périodiques
2. **Test avant migration**: Testez sur un environnement de développement
3. **Permissions**: Assurez-vous que les clés ont les droits nécessaires
4. **Performance**: Pour des grosses bases, importez par étapes

## 🆘 Support

En cas de problème:
1. Vérifiez les logs d'erreur dans la console
2. Assurez-vous que les clés Supabase sont correctes
3. Vérifiez la connexion internet

---
*Généré automatiquement le ${new Date().toISOString()}*
`;

    const filePath = path.join(BACKUP_DIR, 'README.md');
    await fs.writeFile(filePath, readme);
    console.log('✅ README créé');
    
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
    
    // Exporter la configuration
    await exportConfiguration();
    
    // Exporter les schémas
    console.log('\n📋 Export des schémas de tables...');
    for (const table of TABLES_TO_BACKUP) {
      await exportTableSchema(table);
    }
    
    // Exporter les données
    console.log('\n📤 Export des données des tables...');
    const exportResults = [];
    for (const table of TABLES_TO_BACKUP) {
      const result = await exportTable(table);
      if (result) {
        exportResults.push(result);
      }
    }
    
    // Créer les scripts de migration
    await createMigrationScript();
    await createImportScript();
    
    // Créer le README
    await createREADME();
    
    // Résumé
    console.log('\n🎉 SAUVEGARDE TERMINÉE');
    console.log('='.repeat(80));
    console.log(`📁 Dossier: ${BACKUP_DIR}`);
    console.log(`📊 Tables exportées: ${exportResults.length}`);
    console.log(`📈 Total enregistrements: ${exportResults.reduce((sum, table) => sum + (table.record_count || 0), 0)}`);
    console.log('\n📋 Fichiers créés:');
    console.log('  📄 config.json - Configuration du projet');
    console.log('  📄 migration.sql - Script de création des tables');
    console.log('  📄 import_data.js - Script d\'import des données');
    console.log('  📄 README.md - Documentation complète');
    console.log('  📁 tables/ - Données de toutes les tables');
    console.log('  📁 schemas/ - Schémas des tables');
    
    console.log('\n✅ Vous pouvez maintenant utiliser ce dossier pour migrer votre base vers n\'importe quel compte Supabase !');
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

main();
