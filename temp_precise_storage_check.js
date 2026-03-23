const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://eoamsmtdspedumjmmeui.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkwMjcyMzksImV4cCI6MjA3NDYwMzIzOX0.5F1uBbPfMYNlGgFJI20jexPf_XmPLiEOEtCTO_zZDcw';

async function preciseStorageCheck() {
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    
    console.log('🔍 Vérification précise du stockage...\n');
    
    // Compter les photos par table avec une méthode plus robuste
    const tables = ['presences', 'checkins'];
    let totalPhotos = 0;
    let totalSize = 0;
    
    for (const tableName of tables) {
      console.log(`📋 Analyse de la table: ${tableName}`);
      
      try {
        // Méthode 1: Compter avec photo_url non null
        const { data: records, error: countError } = await supabase
          .from(tableName)
          .select('id, photo_url, created_at')
          .not('photo_url', 'is', null)
          .limit(1000);
        
        if (countError) {
          console.log(`   ❌ Erreur comptage: ${countError.message}`);
        } else {
          const count = records?.length || 0;
          console.log(`   📸 Photos trouvées: ${count}`);
          
          if (count > 0) {
            // Analyser les dates pour voir la distribution
            const dateCounts = {};
            records.forEach(record => {
              const date = new Date(record.created_at).toLocaleDateString('fr-FR');
              dateCounts[date] = (dateCounts[date] || 0) + 1;
            });
            
            console.log('   📅 Distribution par date:');
            Object.entries(dateCounts).forEach(([date, count]) => {
              console.log(`      📅 ${date}: ${count} photos`);
            });
            
            totalPhotos += count;
          }
        }
        
        // Méthode 2: Compter total des enregistrements
        const { data: allRecords, error: totalError } = await supabase
          .from(tableName)
          .select('id', { count: 'exact', head: true });
        
        if (totalError) {
          console.log(`   ❌ Erreur total: ${totalError.message}`);
        } else {
          console.log(`   📊 Total enregistrements: ${allRecords || 0}`);
        }
        
      } catch (e) {
        console.log(`   ❌ Exception: ${e.message}`);
      }
      
      console.log('');
    }
    
    // Résumé
    console.log('📊 RÉSUMÉ DU STOCKAGE:');
    console.log(`   📸 Total photos restantes: ${totalPhotos}`);
    console.log(`   💾 Taille estimée: ${(totalPhotos * 500 / 1024).toFixed(2)} MB (500 KB/photo)`);
    
    // Vérifier l'accès au stockage direct
    console.log('\n📦 Test du stockage direct...');
    try {
      const { data: files, error } = await supabase.storage.from('photos').list('', { limit: 100 });
      
      if (error) {
        console.log('   ❌ Erreur accès stockage:', error.message);
      } else {
        console.log(`   ✅ Fichiers dans le bucket: ${files?.length || 0}`);
        
        if (files && files.length > 0) {
          let actualSize = 0;
          files.forEach(file => {
            actualSize += file.metadata?.size || 0;
          });
          console.log(`   💾 Taille réelle (100 premiers): ${(actualSize / 1024 / 1024).toFixed(2)} MB`);
        }
      }
    } catch (e) {
      console.log('   ❌ Exception stockage:', e.message);
    }
    
    // Calcul de l'espace disponible
    const quotaLimitMB = 1024;
    const usedMB = totalPhotos * 500 / 1024; // Estimation
    const availableMB = quotaLimitMB - usedMB;
    
    console.log('\n📈 ÉTAT DU QUOTA:');
    console.log(`   📦 Quota total: ${quotaLimitMB} MB`);
    console.log(`   💾 Utilisé (estimé): ${usedMB.toFixed(2)} MB`);
    console.log(`   ✅ Disponible: ${availableMB.toFixed(2)} MB`);
    console.log(`   📊 Pourcentage utilisé: ${((usedMB / quotaLimitMB) * 100).toFixed(1)}%`);
    
    // Recommandations
    console.log('\n💡 RECOMMANDATIONS:');
    if (availableMB > 800) {
      console.log('   ✅ Espace très disponible - Pas d\'action nécessaire');
    } else if (availableMB > 500) {
      console.log('   ✅ Espace suffisant - Surveillance mensuelle recommandée');
    } else if (availableMB > 200) {
      console.log('   ⚠️  Espace limité - Prévoir nettoyage des anciennes données');
    } else {
      console.log('   🚨 Espace critique - Nettoyage immédiat requis');
    }
    
    // Suggestion de nettoyage si nécessaire
    if (totalPhotos > 0) {
      console.log('\n🗑️  SUGGESTION DE NETTOYAGE:');
      console.log('   • Photos les plus anciennes pourraient être archivées');
      console.log('   • Mettre en place une politique de rétention de 3 mois');
      console.log('   • Automatiser le nettoyage mensuel');
    }
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

preciseStorageCheck();
