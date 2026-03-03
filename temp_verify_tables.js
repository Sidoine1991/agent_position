require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function verifyTables() {
  try {
    console.log('🔍 Vérification complète des tables dans Supabase...\n');
    
    // Essayer toutes les tables possibles de votre application
    const allTables = [
      'users', 'presences', 'checkins', 'permissions', 'agents', 
      'validations', 'presence_validations', 'projects', 'tasks',
      'reports', 'notifications', 'audit_logs', 'user_sessions',
      'departments', 'roles', 'user_roles', 'holidays', 'leaves'
    ];
    
    console.log('📋 Vérification de la présence des tables:\n');
    
    let foundTables = [];
    let missingTables = [];
    
    for (const tableName of allTables) {
      try {
        // Test simple pour voir si la table existe
        const { data, error, count } = await supabase
          .from(tableName)
          .select('*', { count: 'exact', head: true })
          .limit(1);
        
        if (error) {
          if (error.message.includes('does not exist') || error.message.includes('relation') || error.message.includes('not found')) {
            missingTables.push(tableName);
          } else {
            console.log(`⚠️  ${tableName}: Erreur inattendue - ${error.message}`);
            missingTables.push(tableName);
          }
        } else {
          foundTables.push({ name: tableName, count: count || 0 });
          console.log(`✅ ${tableName}: ${count || 0} enregistrements`);
        }
      } catch (err) {
        missingTables.push(tableName);
        console.log(`❌ ${tableName}: Exception - ${err.message}`);
      }
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('📊 RÉSUMÉ DES TABLES');
    console.log('='.repeat(60));
    
    if (foundTables.length > 0) {
      console.log(`\n✅ Tables trouvées (${foundTables.length}):`);
      foundTables.forEach(table => {
        console.log(`   - ${table.name} (${table.count} enregistrements)`);
      });
    }
    
    if (missingTables.length > 0) {
      console.log(`\n❌ Tables manquantes (${missingTables.length}):`);
      missingTables.forEach(table => {
        console.log(`   - ${table}`);
      });
    }
    
    // Vérification détaillée des tables principales
    const mainTables = ['users', 'presences', 'checkins', 'permissions'];
    const mainTablesFound = foundTables.filter(t => mainTables.includes(t.name));
    
    console.log('\n🎯 TABLES PRINCIPALES:');
    if (mainTablesFound.length === mainTables.length) {
      console.log('✅ Toutes les tables principales sont présentes!');
    } else {
      console.log(`⚠️  ${mainTables.length - mainTablesFound.length} table(s) principale(s) manquante(s)`);
    }
    
    // Vérifier les colonnes importantes des tables trouvées
    console.log('\n🔍 VÉRIFICATION DES COLONNES IMPORTANTES:');
    
    for (const table of foundTables) {
      if (mainTables.includes(table.name)) {
        try {
          const { data: sample, error: sampleError } = await supabase
            .from(table.name)
            .select('*')
            .limit(1);
          
          if (!sampleError && sample && sample.length > 0) {
            const columns = Object.keys(sample[0]);
            console.log(`\n📋 ${table.name} (${columns.length} colonnes):`);
            columns.forEach(col => {
              console.log(`   - ${col}`);
            });
          }
        } catch (e) {
          console.log(`   ⚠️  Impossible de vérifier les colonnes de ${table.name}`);
        }
      }
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ Vérification terminée');
    console.log('='.repeat(60));
    
  } catch (error) {
    console.error('❌ Erreur lors de la vérification:', error.message);
  }
}

verifyTables();
