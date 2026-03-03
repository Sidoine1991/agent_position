require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function checkImages() {
  try {
    console.log('🔍 Connexion à Supabase...');
    
    // Vérifier les photos
    const { data: photos, error } = await supabase
      .from('presence_validations')
      .select('id, photo_url, checkin_timestamp, agent_id')
      .not('photo_url', 'is', null)
      .limit(5);
    
    if (error) {
      console.error('❌ Erreur:', error.message);
      return;
    }
    
    console.log('✅ Photos trouvées:', photos.length);
    photos.forEach((p, i) => {
      console.log(`   ${i+1}. ID: ${p.id}, Agent: ${p.agent_id}, Date: ${p.checkin_timestamp}`);
      console.log(`      URL: ${p.photo_url?.substring(0, 80)}...`);
    });
    
    // Compter le total
    const { count } = await supabase
      .from('presence_validations')
      .select('id', { count: 'exact', head: true })
      .not('photo_url', 'is', null);
    
    console.log(`📊 Total des photos dans la base: ${count}`);
    
  } catch (err) {
    console.error('❌ Erreur:', err.message);
  }
}

checkImages();
