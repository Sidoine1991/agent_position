require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function checkDecember2025Photos() {
  try {
    console.log('🔍 Vérification des photos de décembre 2025...');
    
    // Définir les périodes pour décembre 2025
    const december2025Start = new Date(2025, 11, 1); // 1er décembre 2025
    const december2025End = new Date(2025, 11, 31, 23, 59, 59); // 31 décembre 2025
    
    console.log(`📅 Période décembre 2025: ${december2025Start.toISOString()} à ${december2025End.toISOString()}`);
    
    // Vérifier les photos dans presences
    console.log('\n📊 Table presences:');
    
    // Total des photos
    const { count: totalPresences } = await supabase
      .from('presences')
      .select('*', { count: 'exact', head: true })
      .not('photo_url', 'is', null);
    
    console.log(`   Total photos: ${totalPresences}`);
    
    // Photos de décembre 2025
    const { count: december2025Presences } = await supabase
      .from('presences')
      .select('*', { count: 'exact', head: true })
      .not('photo_url', 'is', null)
      .gte('created_at', december2025Start.toISOString())
      .lte('created_at', december2025End.toISOString());
    
    console.log(`   Photos décembre 2025: ${december2025Presences}`);
    console.log(`   Photos à supprimer (autres mois): ${totalPresences - december2025Presences}`);
    
    // Vérifier les photos dans checkins
    console.log('\n📊 Table checkins:');
    
    // Total des photos
    const { count: totalCheckins } = await supabase
      .from('checkins')
      .select('*', { count: 'exact', head: true })
      .not('photo_url', 'is', null);
    
    console.log(`   Total photos: ${totalCheckins}`);
    
    // Photos de décembre 2025
    const { count: december2025Checkins } = await supabase
      .from('checkins')
      .select('*', { count: 'exact', head: true })
      .not('photo_url', 'is', null)
      .gte('created_at', december2025Start.toISOString())
      .lte('created_at', december2025End.toISOString());
    
    console.log(`   Photos décembre 2025: ${december2025Checkins}`);
    console.log(`   Photos à supprimer (autres mois): ${totalCheckins - december2025Checkins}`);
    
    // Vérifier les photos dans users (on les garde toutes)
    console.log('\n📊 Table users:');
    const { count: totalUsers } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .not('photo_path', 'is', null);
    
    console.log(`   Photos profil: ${totalUsers} (conservées)`);
    
    // Résumé
    const totalToKeep = december2025Presences + december2025Checkins + totalUsers;
    const totalToDelete = (totalPresences - december2025Presences) + (totalCheckins - december2025Checkins);
    
    console.log('\n📋 RÉSUMÉ:');
    console.log(`   Photos à conserver (décembre 2025 + profils): ${totalToKeep}`);
    console.log(`   Photos à supprimer (autres mois): ${totalToDelete}`);
    console.log(`   Total photos concernées: ${totalPresences + totalCheckins + totalUsers}`);
    
    // Afficher quelques exemples de photos à supprimer
    console.log('\n🔍 Exemples de photos à supprimer:');
    
    const { data: examples } = await supabase
      .from('presences')
      .select('id, created_at, photo_url')
      .not('photo_url', 'is', null)
      .lt('created_at', december2025Start.toISOString())
      .limit(3);
    
    if (examples && examples.length > 0) {
      examples.forEach((ex, i) => {
        console.log(`   ${i+1}. ID: ${ex.id}, Date: ${ex.created_at}`);
        console.log(`      URL: ${ex.photo_url?.substring(0, 80)}...`);
      });
    }
    
    // Afficher quelques exemples de photos à conserver
    if (december2025Presences > 0 || december2025Checkins > 0) {
      console.log('\n✅ Exemples de photos à conserver (décembre 2025):');
      
      if (december2025Presences > 0) {
        const { data: keepExamples } = await supabase
          .from('presences')
          .select('id, created_at, photo_url')
          .not('photo_url', 'is', null)
          .gte('created_at', december2025Start.toISOString())
          .lte('created_at', december2025End.toISOString())
          .limit(2);
        
        if (keepExamples && keepExamples.length > 0) {
          keepExamples.forEach((ex, i) => {
            console.log(`   ${i+1}. ID: ${ex.id}, Date: ${ex.created_at}`);
            console.log(`      URL: ${ex.photo_url?.substring(0, 80)}...`);
          });
        }
      }
    }
    
  } catch (err) {
    console.error('❌ Erreur:', err.message);
  }
}

checkDecember2025Photos();
