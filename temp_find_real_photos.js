require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function findRealPhotos() {
  console.log('🔍 Recherche des vraies photos');
  console.log('='.repeat(40));
  
  try {
    // Lister les premiers dossiers d'agents et trouver ceux avec des fichiers
    const { data: checkinsContent, error: checkinsError } = await supabase.storage
      .from('photos')
      .list('checkins', { limit: 50 });
    
    if (checkinsError) {
      console.error('❌ Erreur:', checkinsError);
      return;
    }
    
    console.log(`📊 ${checkinsContent.length} dossiers d'agents trouvés`);
    
    let agentsWithFiles = [];
    
    // Chercher les agents qui ont des fichiers
    for (const agentFolder of checkinsContent) {
      if (!agentFolder.id) { // C'est un dossier
        try {
          const { data: agentContent, error: agentError } = await supabase.storage
            .from('photos')
            .list(`checkins/${agentFolder.name}`, { limit: 10 });
          
          if (!agentError && agentContent.length > 0) {
            agentsWithFiles.push({
              agentId: agentFolder.name,
              fileCount: agentContent.length
            });
          }
        } catch (error) {
          // Ignorer les erreurs
        }
      }
    }
    
    console.log(`\n📂 ${agentsWithFiles.length} agents avec des fichiers:`);
    
    // Analyser les 5 premiers agents avec des fichiers
    for (let i = 0; i < Math.min(5, agentsWithFiles.length); i++) {
      const agent = agentsWithFiles[i];
      console.log(`\n🔍 Agent ${agent.agentId} (${agent.fileCount} fichiers):`);
      
      try {
        const { data: agentContent, error: agentError } = await supabase.storage
          .from('photos')
          .list(`checkins/${agent.agentId}`, { limit: 20 });
        
        if (agentError) {
          console.log(`  ❌ Erreur: ${agentError.message}`);
          continue;
        }
        
        for (const item of agentContent) {
          if (item.id) {
            const createdDate = new Date(item.created_at);
            const year = createdDate.getFullYear();
            const month = createdDate.getMonth() + 1;
            
            console.log(`    📄 ${item.name}`);
            console.log(`      📅 ${createdDate.toLocaleDateString('fr-FR')} (mois ${month}, année ${year})`);
            console.log(`      🕐 Timestamp: ${item.created_at}`);
            
            if (year === 2025 && (month === 10 || month === 11)) {
              console.log(`      🎯 CIBLE POUR SUPPRESSION!`);
            }
          }
        }
        
      } catch (error) {
        console.log(`  ❌ Erreur: ${error.message}`);
      }
    }
    
    if (agentsWithFiles.length > 10) {
      console.log(`\n... et ${agentsWithFiles.length - 10} autres agents avec des fichiers`);
    }
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

findRealPhotos();
