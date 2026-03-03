require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function analyzeImagesDetail() {
  console.log('🔍 ANALYSE DÉTAILLÉE DES IMAGES DANS LA BASE DE DONNÉES');
  console.log('='.repeat(70));
  
  try {
    // 1. Analyser les photos dans la table presences
    console.log('\n📸 1. ANALYSE DES PHOTOS DANS LA TABLE PRESENCES:');
    console.log('-'.repeat(50));
    
    const { data: presences, error: presencesError } = await supabase
      .from('presences')
      .select('id, user_id, photo_url, created_at')
      .not('photo_url', 'is', null)
      .order('created_at', { ascending: false });
    
    if (presencesError) {
      console.error('❌ Erreur presences:', presencesError.message);
      return;
    }
    
    console.log(`📊 ${presences.length} photo(s) trouvée(s) dans presences`);
    
    let storageUrls = 0;
    let externalUrls = 0;
    let invalidUrls = 0;
    let urlPatterns = {};
    
    presences.forEach((presence, index) => {
      const url = presence.photo_url;
      
      if (!url) {
        invalidUrls++;
        return;
      }
      
      // Analyser le type d'URL
      if (url.includes('storage.googleapis.com') || url.includes('supabase')) {
        storageUrls++;
      } else if (url.startsWith('http')) {
        externalUrls++;
      } else {
        invalidUrls++;
      }
      
      // Analyser les patterns d'URL
      const pattern = url.split('/')[0] + '//' + url.split('/')[2];
      urlPatterns[pattern] = (urlPatterns[pattern] || 0) + 1;
      
      // Afficher les 10 premiers exemples
      if (index < 10) {
        console.log(`   ${index + 1}. ID: ${presence.id} - User: ${presence.user_id}`);
        console.log(`      📸 URL: ${url.substring(0, 80)}${url.length > 80 ? '...' : ''}`);
        console.log(`      📅 Date: ${new Date(presence.created_at).toLocaleDateString('fr-FR')}`);
        console.log('');
      }
    });
    
    console.log(`📈 Répartition URLs presences:`);
    console.log(`   🗄️  URLs Storage: ${storageUrls}`);
    console.log(`   🌐 URLs Externes: ${externalUrls}`);
    console.log(`   ❌ URLs Invalides: ${invalidUrls}`);
    
    console.log(`\n🔗 Patterns d'URL détectés:`);
    Object.entries(urlPatterns).forEach(([pattern, count]) => {
      console.log(`   ${pattern}: ${count} fois`);
    });
    
    // 2. Analyser les photos dans la table checkins
    console.log('\n📍 2. ANALYSE DES PHOTOS DANS LA TABLE CHECKINS:');
    console.log('-'.repeat(50));
    
    const { data: checkins, error: checkinsError } = await supabase
      .from('checkins')
      .select('id, user_id, photo_url, created_at')
      .not('photo_url', 'is', null)
      .order('created_at', { ascending: false });
    
    if (checkinsError) {
      console.error('❌ Erreur checkins:', checkinsError.message);
      return;
    }
    
    console.log(`📊 ${checkins.length} photo(s) trouvée(s) dans checkins`);
    
    checkins.forEach((checkin, index) => {
      if (index < 5) {
        console.log(`   ${index + 1}. ID: ${checkin.id} - User: ${checkin.user_id}`);
        console.log(`      📸 URL: ${checkin.photo_url?.substring(0, 80)}${checkin.photo_url?.length > 80 ? '...' : ''}`);
        console.log(`      📅 Date: ${new Date(checkin.created_at).toLocaleDateString('fr-FR')}`);
        console.log('');
      }
    });
    
    // 3. Analyser les photos dans la table users
    console.log('\n👤 3. ANALYSE DES PHOTOS DANS LA TABLE USERS:');
    console.log('-'.repeat(50));
    
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('id, email, photo_path, created_at')
      .not('photo_path', 'is', null)
      .order('created_at', { ascending: false });
    
    if (usersError) {
      console.error('❌ Erreur users:', usersError.message);
      return;
    }
    
    console.log(`📊 ${users.length} photo(s) trouvée(s) dans users`);
    
    users.forEach((user, index) => {
      console.log(`   ${index + 1}. ID: ${user.id} - Email: ${user.email}`);
      console.log(`      📸 Photo: ${user.photo_path}`);
      console.log(`      📅 Date: ${new Date(user.created_at).toLocaleDateString('fr-FR')}`);
      console.log('');
    });
    
    // 4. Vérifier les fichiers dans les buckets
    console.log('\n🗂️  4. VÉRIFICATION DES FICHIERS DANS LES BUCKETS:');
    console.log('-'.repeat(50));
    
    // Bucket avatars
    try {
      const { data: avatarFiles } = await supabase.storage
        .from('avatars')
        .list('', { limit: 100 });
      
      console.log(`📁 Bucket avatars: ${avatarFiles?.length || 0} fichier(s)`);
      avatarFiles?.forEach(file => {
        console.log(`   📄 ${file.name} - ${formatBytes(file.metadata?.size || 0)}`);
      });
    } catch (error) {
      console.log(`❌ Erreur bucket avatars: ${error.message}`);
    }
    
    // Bucket photos
    try {
      const { data: photoFiles } = await supabase.storage
        .from('photos')
        .list('', { limit: 100 });
      
      console.log(`📁 Bucket photos: ${photoFiles?.length || 0} fichier(s)`);
      photoFiles?.forEach(file => {
        console.log(`   📄 ${file.name} - ${formatBytes(file.metadata?.size || 0)}`);
      });
    } catch (error) {
      console.log(`❌ Erreur bucket photos: ${error.message}`);
    }
    
    // 5. Résumé et recommandations
    console.log('\n' + '='.repeat(70));
    console.log('📊 RÉSUMÉ COMPLET DE L\'UTILISATION DU STOCKAGE');
    console.log('='.repeat(70));
    
    const totalImagesInDB = presences.length + checkins.length + users.length;
    const totalFilesInStorage = 5; // D'après l'analyse précédente
    
    console.log(`📸 Images dans la base de données: ${totalImagesInDB}`);
    console.log(`📁 Fichiers dans le storage: ${totalFilesInStorage}`);
    console.log(`🔗 Différence: ${totalImagesInDB - totalFilesInStorage} références non stockées`);
    
    console.log('\n💡 ANALYSE ET RECOMMANDATIONS:');
    console.log('-'.repeat(40));
    
    if (totalImagesInDB > totalFilesInStorage) {
      console.log('⚠️  INCOHÉRENCE DÉTECTÉE:');
      console.log(`   Plus de références d'images (${totalImagesInDB}) que de fichiers (${totalFilesInStorage})`);
      console.log('\n🔍 Causes possibles:');
      console.log('   • Images stockées avec des URLs externes');
      console.log('   • Fichiers supprimés du storage mais références restantes');
      console.log('   • URLs invalides ou cassées');
      console.log('   • Images dans d\'autres services (Cloudinary, etc.)');
    }
    
    if (storageUrls > 0) {
      console.log('\n✅ Images dans Supabase Storage:');
      console.log(`   ${storageUrls} images utilisent le storage Supabase`);
    }
    
    if (externalUrls > 0) {
      console.log('\n🌐 Images externes:');
      console.log(`   ${externalUrls} images utilisent des URLs externes`);
    }
    
    if (invalidUrls > 0) {
      console.log('\n❌ URLs problématiques:');
      console.log(`   ${invalidUrls} URLs sont invalides ou cassées`);
    }
    
    console.log('\n🎯 ACTIONS RECOMMANDÉES:');
    console.log('   1. Analyser les URLs externes pour comprendre leur provenance');
    console.log('   2. Nettoyer les références d\'images cassées');
    console.log('   3. Archiver les anciennes photos si nécessaire');
    console.log('   4. Mettre en place une politique de stockage unifiée');
    console.log('   5. Surveiller l\'utilisation mensuellement');
    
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

analyzeImagesDetail();
