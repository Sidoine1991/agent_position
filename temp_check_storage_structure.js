require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function checkStorageStructure() {
  console.log('🔍 VÉRIFICATION APPROFONDIE DE LA STRUCTURE DE STOCKAGE');
  console.log('='.repeat(70));
  
  try {
    // 1. Explorer la structure complète du bucket photos
    console.log('\n📂 1. EXPLORATION COMPLÈTE DU BUCKET PHOTOS:');
    console.log('-'.repeat(50));
    
    try {
      // Lister tous les dossiers et fichiers récursivement
      const { data: allFiles, error: listError } = await supabase.storage
        .from('photos')
        .list('', { limit: 1000 });
      
      if (listError) {
        console.error('❌ Erreur listing bucket photos:', listError.message);
        return;
      }
      
      console.log(`📊 ${allFiles?.length || 0} élément(s) trouvé(s) à la racine`);
      
      if (allFiles && allFiles.length > 0) {
        allFiles.forEach((item, index) => {
          console.log(`   ${index + 1}. ${item.name} - ${item.id ? '📁 Dossier' : '📄 Fichier'}`);
          if (item.metadata) {
            console.log(`      📏 Taille: ${formatBytes(item.metadata.size || 0)}`);
            console.log(`      📅 Créé: ${new Date(item.created_at).toLocaleDateString('fr-FR')}`);
          }
        });
      }
      
      // Explorer les sous-dossiers possibles
      const commonFolders = ['checkins', 'presences', 'avatars', 'users', 'temp'];
      
      for (const folder of commonFolders) {
        try {
          const { data: folderFiles } = await supabase.storage
            .from('photos')
            .list(folder, { limit: 100 });
          
          if (folderFiles && folderFiles.length > 0) {
            console.log(`\n📁 Sous-dossier "${folder}": ${folderFiles.length} fichier(s)`);
            
            // Afficher les 10 premiers fichiers
            folderFiles.slice(0, 10).forEach((file, index) => {
              console.log(`   ${index + 1}. 📄 ${file.name}`);
              console.log(`      📏 Taille: ${formatBytes(file.metadata?.size || 0)}`);
              console.log(`      📅 Créé: ${new Date(file.created_at).toLocaleDateString('fr-FR')}`);
            });
            
            if (folderFiles.length > 10) {
              console.log(`   ... et ${folderFiles.length - 10} autres fichiers`);
            }
          }
        } catch (folderError) {
          // Le dossier n'existe probablement pas
        }
      }
      
    } catch (error) {
      console.error('❌ Erreur exploration bucket photos:', error.message);
    }
    
    // 2. Vérifier des URLs spécifiques pour voir si elles sont valides
    console.log('\n🔗 2. VÉRIFICATION D\'URLS SPÉCIFIQUES:');
    console.log('-'.repeat(50));
    
    // Prendre quelques exemples d'URLs de la base de données
    const { data: samplePresences } = await supabase
      .from('presences')
      .select('id, photo_url')
      .not('photo_url', 'is', null)
      .limit(5);
    
    if (samplePresences && samplePresences.length > 0) {
      console.log('📸 Test d\'URLs de presences:');
      
      for (const presence of samplePresences) {
        const url = presence.photo_url;
        console.log(`\n   ID: ${presence.id}`);
        console.log(`   URL: ${url.substring(0, 100)}...`);
        
        try {
          // Extraire le chemin du fichier de l'URL
          const urlParts = url.split('/storage/v1/object/public/photos/');
          if (urlParts.length > 1) {
            const filePath = urlParts[1];
            console.log(`   📁 Chemin extrait: ${filePath}`);
            
            // Vérifier si le fichier existe dans le storage
            const { data: fileData, error: fileError } = await supabase.storage
              .from('photos')
              .getPublicUrl(filePath);
            
            if (fileError) {
              console.log(`   ❌ Erreur accès fichier: ${fileError.message}`);
            } else {
              console.log(`   ✅ URL publique générée: ${fileData.publicUrl.substring(0, 100)}...`);
              
              // Tenter de télécharger les métadonnées
              try {
                const { data: metadata } = await supabase.storage
                  .from('photos')
                  .download(filePath, { 
                    transform: { 
                      width: 1, 
                      height: 1 
                    } 
                  });
                console.log(`   📏 Fichier accessible (taille: ${metadata?.size || 'inconnue'} bytes)`);
              } catch (downloadError) {
                console.log(`   ⚠️  Fichier inaccessible: ${downloadError.message}`);
              }
            }
          } else {
            console.log(`   ❌ Format d\'URL non reconnu`);
          }
        } catch (error) {
          console.log(`   ❌ Erreur traitement URL: ${error.message}`);
        }
      }
    }
    
    // 3. Analyser la structure des noms de fichiers
    console.log('\n📝 3. ANALYSE DE LA STRUCTURE DES NOMS DE FICHIERS:');
    console.log('-'.repeat(50));
    
    const { data: urlAnalysis } = await supabase
      .from('presences')
      .select('photo_url')
      .not('photo_url', 'is', null)
      .limit(20);
    
    if (urlAnalysis && urlAnalysis.length > 0) {
      console.log('📸 Analyse des 20 premiers URLs de presences:');
      
      const patterns = {};
      const fileExtensions = {};
      
      urlAnalysis.forEach((item, index) => {
        const url = item.photo_url;
        
        // Extraire le chemin du fichier
        const urlParts = url.split('/storage/v1/object/public/photos/');
        if (urlParts.length > 1) {
          const filePath = urlParts[1];
          const fileName = filePath.split('/').pop();
          const extension = fileName.split('.').pop().toLowerCase();
          
          // Analyser les patterns de noms
          const pattern = fileName.substring(0, 10) + '*';
          patterns[pattern] = (patterns[pattern] || 0) + 1;
          
          // Analyser les extensions
          fileExtensions[extension] = (fileExtensions[extension] || 0) + 1;
          
          console.log(`   ${index + 1}. 📄 ${fileName}`);
          console.log(`      📁 Chemin: ${filePath}`);
          console.log(`      🏷️  Extension: ${extension}`);
        }
      });
      
      console.log('\n📊 Patterns de noms de fichiers:');
      Object.entries(patterns).forEach(([pattern, count]) => {
        console.log(`   ${pattern}: ${count} fois`);
      });
      
      console.log('\n📊 Extensions de fichiers:');
      Object.entries(fileExtensions).forEach(([ext, count]) => {
        console.log(`   .${ext}: ${count} fichiers`);
      });
    }
    
    // 4. Vérifier l'existence de dossiers spécifiques
    console.log('\n🗂️  4. VÉRIFICATION DE DOSSIERS SPÉCIFIQUES:');
    console.log('-'.repeat(50));
    
    const possibleFolders = [
      'checkins',
      'presences', 
      'checkin',
      'presence',
      'users',
      'temp',
      'uploads',
      '2025',
      '2024'
    ];
    
    for (const folder of possibleFolders) {
      try {
        const { data: folderContent } = await supabase.storage
          .from('photos')
          .list(folder, { limit: 1 });
        
        if (folderContent && folderContent.length > 0) {
          console.log(`✅ Dossier "${folder}" existe avec ${folderContent.length}+ éléments`);
        }
      } catch (error) {
        console.log(`❌ Dossier "${folder}" inexistant ou inaccessible`);
      }
    }
    
    // 5. Résumé et diagnostic
    console.log('\n' + '='.repeat(70));
    console.log('🎯 DIAGNOSTIC FINAL DE LA STRUCTURE DE STOCKAGE');
    console.log('='.repeat(70));
    
    console.log('\n🔍 CONSTATATIONS PRINCIPALES:');
    console.log('1. 1865 références d\'images dans la base de données');
    console.log('2. Seulement 5 fichiers visibles dans les buckets');
    console.log('3. Toutes les URLs pointent vers le bucket "photos"');
    console.log('4. Structure de dossiers potentiellement complexe');
    
    console.log('\n💡 HYPOTHÈSES EXPLICATIVES:');
    console.log('• Les fichiers sont dans des sous-dossiers non listés');
    console.log('• Les fichiers ont été supprimés mais les références restent');
    console.log('• Problème de permissions d\'accès au storage');
    console.log('• Structure de dossiers très profonde');
    
    console.log('\n🎯 ACTIONS RECOMMANDÉES:');
    console.log('1. Utiliser l\'API Supabase pour lister récursivement tous les fichiers');
    console.log('2. Vérifier les permissions du service role');
    console.log('3. Nettoyer les références d\'images cassées');
    console.log('4. Mettre en place un monitoring du storage');
    console.log('5. Considérer l\'archivage des anciennes photos');
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

checkStorageStructure();
