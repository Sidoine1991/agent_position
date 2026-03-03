require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function directCheck() {
  try {
    console.log('🔍 Test de connexion directe...');
    
    // Essayer différentes tables connues
    const tablesToTry = ['users', 'presences', 'checkins', 'permissions', 'agents', 'validations'];
    
    for (const tableName of tablesToTry) {
      try {
        console.log(`\n📊 Test table: ${tableName}`);
        
        const { data, error, count } = await supabase
          .from(tableName)
          .select('*', { count: 'exact', head: true })
          .limit(1);
        
        if (error) {
          console.log(`   ❌ Erreur: ${error.message}`);
        } else {
          console.log(`   ✅ Table existe (${count} enregistrements)`);
          
          // Vérifier les colonnes si la table existe
          const { data: sample, error: sampleError } = await supabase
            .from(tableName)
            .select('*')
            .limit(1);
          
          if (!sampleError && sample && sample.length > 0) {
            const columns = Object.keys(sample[0]);
            const imageColumns = columns.filter(col => 
              col.includes('photo') || 
              col.includes('image') || 
              col.includes('url') ||
              col.includes('picture')
            );
            
            if (imageColumns.length > 0) {
              console.log(`   📸 Colonnes d'images: ${imageColumns.join(', ')}`);
              
              // Compter les enregistrements avec des images
              for (const imgCol of imageColumns) {
                const { count: imgCount } = await supabase
                  .from(tableName)
                  .select('*', { count: 'exact', head: true })
                  .not(imgCol, 'is', null);
                
                console.log(`      - ${imgCol}: ${imgCount} enregistrements avec données`);
              }
            }
          }
        }
      } catch (err) {
        console.log(`   ❌ Exception: ${err.message}`);
      }
    }
    
  } catch (err) {
    console.error('❌ Erreur:', err.message);
  }
}

directCheck();
