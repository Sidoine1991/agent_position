require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

// Récupérer les arguments
const args = process.argv.slice(2);
const isDryRun = !args.includes('--confirm');

console.log('🗑️  Suppression des photos Octobre/Novembre 2025 (VERSION CORRIGÉE)');
console.log('='.repeat(65));
console.log(`🔍 Mode: ${isDryRun ? 'DRY RUN (simulation)' : 'SUPPRESSION RÉELLE'}`);
console.log('');

async function findAndDeletePhotos() {
  try {
    console.log('📋 Recherche des fichiers à supprimer...');
    
    // Explorer le bucket photos
    const { data: checkinsContent, error: checkinsError } = await supabase.storage
      .from('photos')
      .list('checkins', { limit: 1000 });
    
    if (checkinsError) {
      console.error('❌ Erreur:', checkinsError);
      return;
    }
    
    let filesToDelete = [];
    let totalSize = 0;
    
    // Parcourir tous les dossiers d'agents
    for (const agentFolder of checkinsContent) {
      if (!agentFolder.id) { // C'est un dossier
        console.log(`\n🔍 Exploration agent ${agentFolder.name}:`);
        await exploreAgentFolder('checkins', agentFolder.name, filesToDelete, totalSize);
      }
    }
    
    console.log(`\n📊 ${filesToDelete.length} fichiers à supprimer (Octobre/Novembre 2025)`);
    console.log(`📏 Taille totale estimée: ${(totalSize / 1024 / 1024).toFixed(2)} MB`);
    
    if (filesToDelete.length === 0) {
      console.log('ℹ️  Aucun fichier trouvé pour la période cible');
      return;
    }
    
    // Afficher les 15 premiers fichiers
    console.log('\n📝 Exemples de fichiers à supprimer:');
    filesToDelete.slice(0, 15).forEach(file => {
      console.log(`  📄 ${file.path} (${file.date}) - ${(file.size / 1024 / 1024).toFixed(2)} MB`);
    });
    
    if (filesToDelete.length > 15) {
      console.log(`  ... et ${filesToDelete.length - 15} autres`);
    }
    
    if (!isDryRun) {
      console.log('\n⚠️  ATTENTION: Suppression réelle en cours!');
      console.log('   Appuyez Ctrl+C pour annuler...');
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      await deleteFiles(filesToDelete);
    } else {
      console.log('\n💡 Pour effectuer la suppression réelle, relancez avec: node delete_photos_oct_nov_2025_fixed.js --confirm');
    }
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

async function exploreAgentFolder(basePath, agentId, filesToDelete, totalSizeRef) {
  try {
    const { data: agentContent, error: agentError } = await supabase.storage
      .from('photos')
      .list(`${basePath}/${agentId}`, { limit: 100 });
    
    if (agentError) {
      console.log(`  ⚠️  Erreur dossier ${agentId}: ${agentError.message}`);
      return;
    }
    
    for (const item of agentContent) {
      if (!item.id) { // C'est un sous-dossier numérique
        await exploreSubfolder(basePath, agentId, item.name, filesToDelete, totalSizeRef);
      }
    }
  } catch (error) {
    console.log(`  ❌ Erreur exploration ${agentId}: ${error.message}`);
  }
}

async function exploreSubfolder(basePath, agentId, subfolderName, filesToDelete, totalSizeRef) {
  try {
    const { data: subContent, error: subError } = await supabase.storage
      .from('photos')
      .list(`${basePath}/${agentId}/${subfolderName}`, { limit: 100 });
    
    if (subError) {
      return;
    }
    
    for (const item of subContent) {
      if (item.id) {
        // C'est un fichier
        const itemDate = new Date(item.created_at);
        const year = itemDate.getFullYear();
        const month = itemDate.getMonth() + 1;
        
        if (year === 2025 && (month === 10 || month === 11)) {
          const filePath = `${basePath}/${agentId}/${subfolderName}/${item.name}`;
          const fileSize = item.metadata?.size || 0;
          
          filesToDelete.push({
            path: filePath,
            name: item.name,
            date: itemDate.toLocaleDateString('fr-FR'),
            size: fileSize,
            created_at: item.created_at
          });
          
          totalSizeRef.total += fileSize;
          
          console.log(`  🎯 ${filePath} (${itemDate.toLocaleDateString('fr-FR')}) - ${(fileSize / 1024 / 1024).toFixed(2)} MB`);
        }
      }
    }
  } catch (error) {
    // Ignorer les erreurs sur les sous-dossiers
  }
}

async function deleteFiles(files) {
  console.log('\n🗑️  Suppression des fichiers...');
  
  let success = 0;
  let errors = 0;
  let totalDeleted = 0;
  
  // Traiter par lots de 5
  const batchSize = 5;
  
  for (let i = 0; i < files.length; i += batchSize) {
    const batch = files.slice(i, i + batchSize);
    console.log(`\n📦 Lot ${Math.floor(i/batchSize) + 1}/${Math.ceil(files.length/batchSize)} (${batch.length} fichiers)`);
    
    for (const file of batch) {
      try {
        console.log(`  🗑️  ${file.path}`);
        
        const { error } = await supabase.storage
          .from('photos')
          .remove([file.path]);
        
        if (error) {
          console.log(`    ❌ Erreur: ${error.message}`);
          errors++;
        } else {
          console.log(`    ✅ Supprimé (${(file.size / 1024 / 1024).toFixed(2)} MB)`);
          success++;
          totalDeleted += file.size;
        }
        
        // Pause pour éviter le rate limiting
        await new Promise(resolve => setTimeout(resolve, 200));
        
      } catch (error) {
        console.log(`    ❌ Erreur: ${error.message}`);
        errors++;
      }
    }
    
    // Pause entre les lots
    if (i + batchSize < files.length) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
  // Résumé
  console.log('\n' + '='.repeat(65));
  console.log('📊 RÉSUMÉ DE LA SUPPRESSION:');
  console.log(`  • Fichiers traités: ${files.length}`);
  console.log(`  • Succès: ${success}`);
  console.log(`  • Erreurs: ${errors}`);
  console.log(`  • Espace libéré: ${(totalDeleted / 1024 / 1024).toFixed(2)} MB`);
  console.log(`  • Mode: SUPPRESSION RÉELLE`);
  console.log('\n✅ Opération terminée!');
}

findAndDeletePhotos();
