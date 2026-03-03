require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function checkStorageDirect() {
  console.log('🔍 Vérification directe du stockage Supabase');
  console.log('='.repeat(50));
  
  try {
    // 1. Lister les buckets
    console.log('\n📦 Buckets disponibles:');
    const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets();
    
    if (bucketsError) {
      console.error('❌ Erreur buckets:', bucketsError);
      return;
    }
    
    console.log('✅ Buckets trouvés:', buckets.map(b => b.name).join(', '));
    
    // 2. Pour chaque bucket, essayer de lister les fichiers
    for (const bucket of buckets) {
      console.log(`\n📂 Analyse du bucket "${bucket.name}":`);
      
      try {
        // Essayer différentes méthodes pour lister
        console.log('  📋 Tentative de listage...');
        
        // Méthode 1: list avec path vide
        const { data: files1, error: error1 } = await supabase.storage
          .from(bucket.name)
          .list('', { limit: 100 });
        
        if (error1) {
          console.log('  ❌ Méthode 1 échouée:', error1.message);
        } else {
          console.log(`  ✅ Méthode 1: ${files1.length} fichiers trouvés`);
          files1.slice(0, 5).forEach(file => {
            console.log(`    📄 ${file.name} (${file.created_at})`);
          });
        }
        
        // Méthode 2: list sans paramètres
        const { data: files2, error: error2 } = await supabase.storage
          .from(bucket.name)
          .list();
        
        if (error2) {
          console.log('  ❌ Méthode 2 échouée:', error2.message);
        } else {
          console.log(`  ✅ Méthode 2: ${files2.length} fichiers trouvés`);
          files2.slice(0, 5).forEach(file => {
            console.log(`    📄 ${file.name} (${file.created_at})`);
          });
        }
        
      } catch (bucketError) {
        console.error(`  ❌ Erreur bucket ${bucket.name}:`, bucketError.message);
      }
    }
    
    // 3. Vérifier les URLs publiques
    console.log('\n🌐 Test URLs publiques:');
    for (const bucket of buckets) {
      try {
        const { data: urlData } = supabase.storage
          .from(bucket.name)
          .getPublicUrl('test');
        console.log(`  ✅ URL publique ${bucket.name}: ${urlData.publicUrl}`);
      } catch (urlError) {
        console.log(`  ❌ URL publique ${bucket.name}: ${urlError.message}`);
      }
    }
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

checkStorageDirect();
