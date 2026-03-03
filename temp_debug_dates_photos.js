require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function debugPhotoDates() {
  console.log('🔍 Débogage des dates des photos');
  console.log('='.repeat(40));
  
  try {
    // Explorer quelques dossiers connus pour avoir des photos
    const testAgents = ['505', '582', '724', '406', '464']; // Agents avec fichiers cibles identifiés avant
    
    for (const agentId of testAgents) {
      console.log(`\n📂 Agent ${agentId}:`);
      
      try {
        const { data: agentContent, error: agentError } = await supabase.storage
          .from('photos')
          .list(`checkins/${agentId}`, { limit: 50 });
        
        if (agentError) {
          console.log(`  ❌ Erreur: ${agentError.message}`);
          continue;
        }
        
        if (agentContent.length === 0) {
          console.log(`  📁 Dossier vide`);
          continue;
        }
        
        console.log(`  📊 ${agentContent.length} fichiers trouvés:`);
        
        for (const item of agentContent) {
          if (item.id) {
            const createdDate = new Date(item.created_at);
            const updatedDate = new Date(item.updated_at);
            
            console.log(`    📄 ${item.name}`);
            console.log(`      📅 Créé: ${item.created_at} -> ${createdDate.toLocaleDateString('fr-FR')} ${createdDate.getMonth() + 1}/${createdDate.getFullYear()}`);
            console.log(`      🔄 Modifié: ${item.updated_at} -> ${updatedDate.toLocaleDateString('fr-FR')} ${updatedDate.getMonth() + 1}/${updatedDate.getFullYear()}`);
            
            // Vérifier si c'est dans la période cible
            const createdYear = createdDate.getFullYear();
            const createdMonth = createdDate.getMonth() + 1;
            const updatedYear = updatedDate.getFullYear();
            const updatedMonth = updatedDate.getMonth() + 1;
            
            const isTargetCreated = createdYear === 2025 && (createdMonth === 10 || createdMonth === 11);
            const isTargetUpdated = updatedYear === 2025 && (updatedMonth === 10 || updatedMonth === 11);
            
            if (isTargetCreated || isTargetUpdated) {
              console.log(`      🎯 CIBLE! (créé: ${isTargetCreated}, modifié: ${isTargetUpdated})`);
            }
            
            console.log('');
          }
        }
        
      } catch (error) {
        console.log(`  ❌ Erreur: ${error.message}`);
      }
    }
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

debugPhotoDates();
