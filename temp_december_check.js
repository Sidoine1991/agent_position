require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function checkDecemberPhotos() {
  try {
    console.log('🔍 Vérification des photos par mois...');
    
    // Définir les périodes
    const currentYear = new Date().getFullYear();
    const decemberStart = new Date(currentYear, 11, 1); // 1er décembre
    const decemberEnd = new Date(currentYear, 11, 31, 23, 59, 59); // 31 décembre
    
    console.log(`📅 Période décembre: ${decemberStart.toISOString()} à ${decemberEnd.toISOString()}`);
    
    // Vérifier les photos dans presences
    console.log('\n📊 Table presences:');
    
    // Total des photos
    const { count: totalPresences } = await supabase
      .from('presences')
      .select('*', { count: 'exact', head: true })
      .not('photo_url', 'is', null);
    
    console.log(`   Total photos: ${totalPresences}`);
    
    // Photos de décembre
    const { count: decemberPresences } = await supabase
      .from('presences')
      .select('*', { count: 'exact', head: true })
      .not('photo_url', 'is', null)
      .gte('created_at', decemberStart.toISOString())
      .lte('created_at', decemberEnd.toISOString());
    
    console.log(`   Photos décembre: ${decemberPresences}`);
    console.log(`   Photos à supprimer (autres mois): ${totalPresences - decemberPresences}`);
    
    // Vérifier les photos dans checkins
    console.log('\n📊 Table checkins:');
    
    // Total des photos
    const { count: totalCheckins } = await supabase
      .from('checkins')
      .select('*', { count: 'exact', head: true })
      .not('photo_url', 'is', null);
    
    console.log(`   Total photos: ${totalCheckins}`);
    
    // Photos de décembre
    const { count: decemberCheckins } = await supabase
      .from('checkins')
      .select('*', { count: 'exact', head: true })
      .not('photo_url', 'is', null)
      .gte('created_at', decemberStart.toISOString())
      .lte('created_at', decemberEnd.toISOString());
    
    console.log(`   Photos décembre: ${decemberCheckins}`);
    console.log(`   Photos à supprimer (autres mois): ${totalCheckins - decemberCheckins}`);
    
    // Vérifier les photos dans users
    console.log('\n📊 Table users:');
    
    // Total des photos
    const { count: totalUsers } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .not('photo_path', 'is', null);
    
    console.log(`   Total photos: ${totalUsers}`);
    
    // Pour les users, on va garder toutes les photos de profil (généralement pas datées)
    console.log(`   Photos profil: ${totalUsers} (conservées)`);
    
    // Résumé
    const totalToKeep = decemberPresences + decemberCheckins + totalUsers;
    const totalToDelete = (totalPresences - decemberPresences) + (totalCheckins - decemberCheckins);
    
    console.log('\n📋 RÉSUMÉ:');
    console.log(`   Photos à conserver: ${totalToKeep}`);
    console.log(`   Photos à supprimer: ${totalToDelete}`);
    console.log(`   Total photos concernées: ${totalPresences + totalCheckins + totalUsers}`);
    
    // Afficher quelques exemples de photos à supprimer
    console.log('\n🔍 Exemples de photos à supprimer:');
    
    const { data: examples } = await supabase
      .from('presences')
      .select('id, created_at, photo_url')
      .not('photo_url', 'is', null)
      .lt('created_at', decemberStart.toISOString())
      .limit(3);
    
    if (examples && examples.length > 0) {
      examples.forEach((ex, i) => {
        console.log(`   ${i+1}. ID: ${ex.id}, Date: ${ex.created_at}`);
        console.log(`      URL: ${ex.photo_url?.substring(0, 80)}...`);
      });
    }
    
  } catch (err) {
    console.error('❌ Erreur:', err.message);
  }
}

checkDecemberPhotos();
