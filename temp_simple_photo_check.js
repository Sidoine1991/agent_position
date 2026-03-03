require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function simplePhotoCheck() {
  console.log('🔍 Vérification simple des photos');
  console.log('='.repeat(40));
  
  try {
    // Vérifier un seul agent pour commencer
    console.log('\n📂 Agent 100:');
    
    const { data: agentContent, error: agentError } = await supabase.storage
      .from('photos')
      .list('checkins/100', { limit: 10 });
    
    if (agentError) {
      console.error('❌ Erreur:', agentError);
      return;
    }
    
    console.log(`📊 ${agentContent.length} fichiers trouvés:`);
    
    for (const item of agentContent) {
      console.log(`\n📄 Fichier: ${JSON.stringify(item, null, 2)}`);
      break; // Juste le premier fichier pour voir la structure
    }
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

simplePhotoCheck();
