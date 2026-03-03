require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function checkTables() {
  try {
    console.log('🔍 Vérification des tables disponibles...');
    
    // Lister les tables
    const { data: tables, error } = await supabase
      .from('pg_tables')
      .select('tablename')
      .eq('schemaname', 'public');
    
    if (error) {
      console.error('❌ Erreur:', error.message);
      return;
    }
    
    console.log('✅ Tables trouvées:');
    tables.forEach((table, i) => {
      console.log(`   ${i+1}. ${table.tablename}`);
    });
    
    // Vérifier les tables qui pourraient contenir des images
    const possibleImageTables = ['presences', 'checkins', 'validations', 'photos', 'media'];
    
    console.log('\n🔍 Vérification des tables avec potentiel d\'images:');
    for (const tableName of possibleImageTables) {
      const exists = tables.some(t => t.tablename === tableName);
      if (exists) {
        console.log(`   ✅ ${tableName} existe`);
        
        // Vérifier les colonnes
        const { data: columns, error: colError } = await supabase
          .from('information_schema.columns')
          .select('column_name, data_type')
          .eq('table_name', tableName)
          .eq('table_schema', 'public');
        
        if (!colError && columns) {
          const imageColumns = columns.filter(col => 
            col.column_name.includes('photo') || 
            col.column_name.includes('image') || 
            col.column_name.includes('url')
          );
          
          if (imageColumns.length > 0) {
            console.log(`      Colonnes d'images: ${imageColumns.map(c => c.column_name).join(', ')}`);
          }
        }
      } else {
        console.log(`   ❌ ${tableName} n'existe pas`);
      }
    }
    
  } catch (err) {
    console.error('❌ Erreur:', err.message);
  }
}

checkTables();
