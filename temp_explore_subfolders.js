require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function exploreSubfolders() {
  console.log('🔍 Exploration des sous-dossiers');
  console.log('='.repeat(40));
  
  try {
    // Explorer le sous-dossier 1129 de l'agent 100
    console.log('\n📂 Agent 100 / Sous-dossier 1129:');
    
    const { data: subContent, error: subError } = await supabase.storage
      .from('photos')
      .list('checkins/100/1129', { limit: 50 });
    
    if (subError) {
      console.error('❌ Erreur:', subError);
      return;
    }
    
    console.log(`📊 ${subContent.length} éléments trouvés:`);
    
    for (const item of subContent) {
      console.log(`\n📄 ${JSON.stringify(item, null, 2)}`);
      
      if (item.id) {
        // C'est un fichier
        console.log(`  📁 Type: Fichier`);
        console.log(`  📅 Créé: ${item.created_at}`);
        console.log(`  🔄 Modifié: ${item.updated_at}`);
        
        if (item.created_at) {
          const createdDate = new Date(item.created_at);
          console.log(`  📆 Date: ${createdDate.toLocaleDateString('fr-FR')}`);
          console.log(`  📅 Mois: ${createdDate.getMonth() + 1}, Année: ${createdDate.getFullYear()}`);
          
          const year = createdDate.getFullYear();
          const month = createdDate.getMonth() + 1;
          
          if (year === 2025 && (month === 10 || month === 11)) {
            console.log(`  🎯 CIBLE POUR SUPPRESSION!`);
          }
        }
      } else {
        // C'est un dossier
        console.log(`  📁 Type: Dossier`);
      }
    }
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

exploreSubfolders();
