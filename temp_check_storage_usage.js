require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function checkStorageUsage() {
  console.log('📊 VÉRIFICATION DE L\'UTILISATION DU STOCKAGE SUPABASE');
  console.log('='.repeat(70));
  
  try {
    // 1. Lister tous les buckets
    console.log('\n🗂️  1. LISTE DES BUCKETS DE STOCKAGE:');
    const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets();
    
    if (bucketsError) {
      console.error('❌ Erreur récupération buckets:', bucketsError.message);
      return;
    }
    
    if (!buckets || buckets.length === 0) {
      console.log('ℹ️  Aucun bucket trouvé');
      return;
    }
    
    console.log(`✅ ${buckets.length} bucket(s) trouvé(s):`);
    buckets.forEach((bucket, index) => {
      console.log(`   ${index + 1}. 📁 ${bucket.name} - Créé: ${new Date(bucket.created_at).toLocaleDateString('fr-FR')}`);
    });
    
    let totalSize = 0;
    let totalFiles = 0;
    
    // 2. Analyser chaque bucket
    for (const bucket of buckets) {
      console.log(`\n📂 2. ANALYSE DU BUCKET: ${bucket.name}`);
      console.log('-'.repeat(50));
      
      try {
        // Lister tous les fichiers dans le bucket
        const { data: files, error: filesError } = await supabase.storage
          .from(bucket.name)
          .list('', { limit: 1000 });
        
        if (filesError) {
          console.error(`❌ Erreur listing ${bucket.name}:`, filesError.message);
          continue;
        }
        
        if (!files || files.length === 0) {
          console.log(`ℹ️  Bucket ${bucket.name} est vide`);
          continue;
        }
        
        console.log(`📊 ${files.length} fichier(s) trouvé(s) dans ${bucket.name}`);
        
        let bucketSize = 0;
        let fileDetails = [];
        
        // Analyser chaque fichier
        for (const file of files) {
          try {
            // Obtenir les métadonnées du fichier
            const { data: metadata } = await supabase.storage
              .from(bucket.name)
              .getPublicUrl(file.name);
            
            // Estimer la taille (si disponible)
            const fileSize = file.metadata?.size || 0;
            bucketSize += fileSize;
            
            fileDetails.push({
              name: file.name,
              size: fileSize,
              created: file.created_at,
              updated: file.updated_at,
              lastModified: file.last_modified
            });
            
            // Afficher les 10 plus gros fichiers
            if (fileDetails.length <= 10) {
              console.log(`   📄 ${file.name}`);
              console.log(`      📏 Taille: ${formatBytes(fileSize)}`);
              console.log(`      📅 Créé: ${new Date(file.created_at).toLocaleDateString('fr-FR')}`);
              console.log(`      🔄 Modifié: ${new Date(file.last_modified).toLocaleDateString('fr-FR')}`);
              console.log('');
            }
          } catch (fileError) {
            console.log(`   ⚠️  Erreur lecture fichier ${file.name}: ${fileError.message}`);
          }
        }
        
        totalSize += bucketSize;
        totalFiles += files.length;
        
        console.log(`📈 Résumé bucket ${bucket.name}:`);
        console.log(`   📁 Fichiers: ${files.length}`);
        console.log(`   📏 Taille totale: ${formatBytes(bucketSize)}`);
        console.log(`   📊 Taille moyenne: ${formatBytes(bucketSize / files.length)}`);
        
      } catch (bucketError) {
        console.error(`❌ Erreur analyse bucket ${bucket.name}:`, bucketError.message);
      }
    }
    
    // 3. Résumé global
    console.log('\n' + '='.repeat(70));
    console.log('📊 RÉSUMÉ GLOBAL DU STOCKAGE');
    console.log('='.repeat(70));
    console.log(`📁 Total buckets: ${buckets.length}`);
    console.log(`📄 Total fichiers: ${totalFiles}`);
    console.log(`📏 Taille totale: ${formatBytes(totalSize)}`);
    
    // 4. Analyse des tables avec images
    console.log('\n🗄️  3. ANALYSE DES IMAGES DANS LES TABLES:');
    console.log('-'.repeat(50));
    
    const tablesToCheck = ['presences', 'checkins', 'users'];
    let totalImagesInDB = 0;
    
    for (const tableName of tablesToCheck) {
      try {
        const { data: tableData, error: tableError } = await supabase
          .from(tableName)
          .select('*')
          .limit(100);
        
        if (tableError) {
          console.log(`⚠️  Erreur table ${tableName}: ${tableError.message}`);
          continue;
        }
        
        if (!tableData || tableData.length === 0) {
          console.log(`ℹ️  Table ${tableName}: vide`);
          continue;
        }
        
        // Chercher les colonnes potentielles d'images
        const columns = Object.keys(tableData[0]);
        const imageColumns = columns.filter(col => 
          col.toLowerCase().includes('photo') || 
          col.toLowerCase().includes('image') ||
          col.toLowerCase().includes('avatar') ||
          col.toLowerCase().includes('picture')
        );
        
        if (imageColumns.length > 0) {
          let imageCount = 0;
          tableData.forEach(row => {
            imageColumns.forEach(col => {
              if (row[col] && (row[col].startsWith('http') || row[col].includes('storage'))) {
                imageCount++;
              }
            });
          });
          
          totalImagesInDB += imageCount;
          console.log(`📊 ${tableName}: ${imageCount} image(s) trouvée(s)`);
          console.log(`   📋 Colonnes images: ${imageColumns.join(', ')}`);
        } else {
          console.log(`ℹ️  ${tableName}: aucune colonne image détectée`);
        }
        
      } catch (dbError) {
        console.log(`❌ Erreur analyse table ${tableName}: ${dbError.message}`);
      }
    }
    
    console.log(`\n📈 Total images dans la base de données: ${totalImagesInDB}`);
    
    // 5. Recommandations
    console.log('\n💡 RECOMMANDATIONS:');
    console.log('-'.repeat(30));
    
    if (totalSize > 100 * 1024 * 1024) { // > 100MB
      console.log('⚠️  Stockage élevé détecté - envisagez un nettoyage');
    }
    
    if (totalFiles > 1000) {
      console.log('⚠️  Nombre élevé de fichiers - envisagez l\'archivage');
    }
    
    if (totalImagesInDB > totalFiles) {
      console.log('⚠️  Plus de références d\'images que de fichiers - vérifiez les liens cassés');
    }
    
    console.log('✅ Pensez à nettoyer régulièrement les anciennes photos');
    console.log('✅ Utilisez l\'archivage pour les données anciennes');
    console.log('✅ Surveillez l\'utilisation mensuellement');
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

// Fonction pour formater les octets en unités lisibles
function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

checkStorageUsage();
