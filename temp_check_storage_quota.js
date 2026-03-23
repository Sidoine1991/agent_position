const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://eoamsmtdspedumjmmeui.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkwMjcyMzksImV4cCI6MjA3NDYwMzIzOX0.5F1uBbPfMYNlGgFJI20jexPf_XmPLiEOEtCTO_zZDcw';

async function checkCurrentStorageQuota() {
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    
    console.log('🔍 Vérification du quota de stockage actuel...\n');
    
    // Méthode 1: Essayer de lister les buckets pour voir si l'erreur de quota persiste
    console.log('📦 Test d\'accès aux buckets...');
    try {
      const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets();
      
      if (bucketsError) {
        console.log('❌ Erreur buckets:', bucketsError.message);
        
        if (bucketsError.message.includes('quota') || bucketsError.message.includes('storage')) {
          console.log('⚠️  PROBLÈME DE QUOTA TOUJOURS PRÉSENT !');
          console.log('   Message:', bucketsError.message);
        }
      } else {
        console.log('✅ Accès buckets OK');
        console.log('📁 Buckets disponibles:', buckets?.length || 0);
        
        buckets.forEach(bucket => {
          console.log(`   📦 ${bucket.name} (Public: ${bucket.public})`);
        });
      }
    } catch (e) {
      console.log('❌ Exception buckets:', e.message);
    }
    
    // Méthode 2: Tester l'accès au bucket photos
    console.log('\n📸 Test d\'accès au bucket photos...');
    try {
      const { data: files, error } = await supabase.storage.from('photos').list('', { limit: 1000 });
      
      if (error) {
        console.log('❌ Erreur accès photos:', error.message);
        
        if (error.message.includes('quota') || error.message.includes('storage')) {
          console.log('⚠️  PROBLÈME DE QUOTA DÉTECTÉ !');
          console.log('   Message:', error.message);
        }
      } else {
        console.log('✅ Accès bucket photos OK');
        console.log('📄 Fichiers trouvés (limit 1000):', files?.length || 0);
        
        if (files && files.length > 0) {
          let totalSize = 0;
          let fileTypes = {};
          
          files.forEach(file => {
            const size = file.metadata?.size || 0;
            totalSize += size;
            
            const ext = file.name.split('.').pop().toLowerCase();
            fileTypes[ext] = (fileTypes[ext] || 0) + 1;
          });
          
          console.log('💾 Taille totale (échantillon):', (totalSize / 1024 / 1024).toFixed(2), 'MB');
          console.log('📊 Types de fichiers:');
          Object.entries(fileTypes).forEach(([ext, count]) => {
            console.log(`   📄 ${ext}: ${count} fichiers`);
          });
        } else {
          console.log('📄 Bucket photos vide ou accès limité');
        }
      }
    } catch (e) {
      console.log('❌ Exception accès photos:', e.message);
    }
    
    // Méthode 3: Estimer le nombre total de photos dans la base de données
    console.log('\n📊 Estimation des photos dans la base de données...');
    
    const tables = ['presences', 'checkins'];
    let totalDbPhotos = 0;
    
    for (const tableName of tables) {
      try {
        // Compter les enregistrements avec photo_url non null
        const { data: count, error } = await supabase
          .from(tableName)
          .select('id', { count: 'exact', head: true })
          .not('photo_url', 'is', null);
        
        if (error) {
          console.log(`❌ Erreur comptage ${tableName}:`, error.message);
        } else {
          console.log(`📸 ${tableName}: ${count} photos en base`);
          totalDbPhotos += count || 0;
        }
      } catch (e) {
        console.log(`❌ Exception comptage ${tableName}:`, e.message);
      }
    }
    
    console.log(`\n📈 Total photos en base: ${totalDbPhotos}`);
    
    // Estimation de l'espace utilisé
    const estimatedSize = totalDbPhotos * 500 * 1024; // 500 KB par photo
    console.log(`💾 Espace estimé utilisé: ${(estimatedSize / 1024 / 1024).toFixed(2)} MB`);
    
    // Informations sur le quota Supabase gratuit
    console.log('\n💡 INFORMATIONS SUPABASE GRATUIT:');
    console.log('   📦 Stockage: 1 GB (1024 MB)');
    console.log('   📤 Transfert: 2 GB/mois');
    console.log('   👥 Utilisateurs: 50,000');
    console.log('   🗄️  Base de données: 500 MB');
    
    const estimatedUsedMB = estimatedSize / 1024 / 1024;
    const quotaLimitMB = 1024;
    const availableMB = quotaLimitMB - estimatedUsedMB;
    
    console.log('\n📊 ESTIMATION DE L\'ESPACE:');
    console.log(`   💾 Espace utilisé estimé: ${estimatedUsedMB.toFixed(2)} MB`);
    console.log(`   📦 Quota total: ${quotaLimitMB} MB`);
    console.log(`   ✅ Espace disponible estimé: ${availableMB.toFixed(2)} MB`);
    console.log(`   📈 Pourcentage utilisé: ${((estimatedUsedMB / quotaLimitMB) * 100).toFixed(1)}%`);
    
    if (availableMB > 100) {
      console.log('\n✅ ESPACE SUFFISANT - Pas d\'action immédiate requise');
    } else if (availableMB > 50) {
      console.log('\n⚠️  ESPACE LIMITÉ - Surveiller l\'utilisation');
    } else {
      console.log('\n🚨 ESPACE CRITIQUE - Nettoyage supplémentaire nécessaire');
    }
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

checkCurrentStorageQuota();
