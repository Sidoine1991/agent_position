require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function explorePhotosBucket() {
  console.log('🔍 Exploration du bucket photos');
  console.log('='.repeat(40));
  
  try {
    // Explorer le dossier checkins
    console.log('\n📂 Exploration du dossier checkins:');
    
    const { data: checkinsContent, error: checkinsError } = await supabase.storage
      .from('photos')
      .list('checkins', { limit: 100 });
    
    if (checkinsError) {
      console.error('❌ Erreur checkins:', checkinsError);
      return;
    }
    
    console.log(`✅ ${checkinsContent.length} éléments trouvés dans checkins:`);
    
    for (const item of checkinsContent) {
      if (item.id) {
        // C'est un fichier
        console.log(`  📄 ${item.name} (${item.created_at}) - Taille: ${item.metadata?.size || 'unknown'}`);
      } else {
        // C'est un dossier
        console.log(`  📁 ${item.name}/ (dossier)`);
        
        // Explorer le sous-dossier
        await exploreSubfolder('checkins', item.name, 1);
      }
    }
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

async function exploreSubfolder(basePath, folderName, depth) {
  if (depth > 3) {
    console.log(`    📁 ${folderName}/ (profondeur max atteinte)`);
    return;
  }
  
  const fullPath = `${basePath}/${folderName}`;
  
  try {
    const { data: subContent, error: subError } = await supabase.storage
      .from('photos')
      .list(fullPath, { limit: 100 });
    
    if (subError) {
      console.log(`    ❌ Erreur ${folderName}:`, subError.message);
      return;
    }
    
    if (subContent.length === 0) {
      console.log(`    📁 ${folderName}/ (vide)`);
      return;
    }
    
    console.log(`    📁 ${folderName}/ (${subContent.length} éléments):`);
    
    for (const item of subContent) {
      if (item.id) {
        // C'est un fichier
        const date = new Date(item.created_at).toLocaleDateString('fr-FR');
        const size = item.metadata?.size ? `${(item.metadata.size / 1024 / 1024).toFixed(2)} MB` : 'unknown';
        console.log(`      📄 ${item.name} (${date}) - ${size}`);
        
        // Compter par mois
        const itemDate = new Date(item.created_at);
        const month = itemDate.getMonth() + 1;
        const year = itemDate.getFullYear();
        
        if (year === 2025 && (month === 10 || month === 11)) {
          console.log(`        🎯 CIBLE pour suppression!`);
        }
      } else {
        // C'est un sous-dossier
        console.log(`      📁 ${item.name}/`);
        await exploreSubfolder(fullPath, item.name, depth + 1);
      }
    }
    
  } catch (error) {
    console.log(`    ❌ Erreur exploration ${folderName}:`, error.message);
  }
}

explorePhotosBucket();
