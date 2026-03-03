require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function showUsers() {
  try {
    console.log('👥 Contenu de la table users\n');
    
    // Récupérer tous les utilisateurs
    const { data: users, error } = await supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error('❌ Erreur:', error.message);
      return;
    }
    
    console.log(`📊 Total des utilisateurs: ${users.length}\n`);
    
    // Afficher les informations principales
    console.log('📋 LISTE DES UTILISATEURS:');
    console.log('='.repeat(120));
    
    users.forEach((user, index) => {
      console.log(`\n👤 Utilisateur ${index + 1}:`);
      console.log(`   ID: ${user.id}`);
      console.log(`   Nom: ${user.first_name || 'N/A'} ${user.last_name || user.name || 'N/A'}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   Rôle: ${user.role}`);
      console.log(`   Téléphone: ${user.phone || 'N/A'}`);
      console.log(`   Vérifié: ${user.is_verified ? '✅ Oui' : '❌ Non'}`);
      console.log(`   Statut: ${user.status || 'N/A'}`);
      console.log(`   Département: ${user.departement || 'N/A'}`);
      console.log(`   Commune: ${user.commune || 'N/A'}`);
      console.log(`   Village: ${user.village || 'N/A'}`);
      console.log(`   Projet: ${user.project_name || 'N/A'}`);
      console.log(`   Unité admin: ${user.admin_unit || 'N/A'}`);
      console.log(`   Superviseur ID: ${user.supervisor_id || 'N/A'}`);
      console.log(`   Photo: ${user.photo_path ? '✅ Oui' : '❌ Non'}`);
      console.log(`   Jours travaillés: ${user.days_worked || 0}`);
      console.log(`   En ligne: ${user.is_online ? '✅ Oui' : '❌ Non'}`);
      console.log(`   Dernière activité: ${user.last_activity || user.last_seen || 'N/A'}`);
      console.log(`   Date création: ${user.created_at}`);
      console.log(`   Contrat: ${user.contract_start_date || 'N/A'} → ${user.contract_end_date || 'N/A'}`);
      
      // Coordonnées GPS
      if (user.reference_lat && user.reference_lon) {
        console.log(`   📍 GPS: ${user.reference_lat}, ${user.reference_lon}`);
        console.log(`   📏 Rayon tolérance: ${user.tolerance_radius_meters || 100}m`);
      }
      
      console.log('   ' + '-'.repeat(100));
    });
    
    // Statistiques
    console.log('\n' + '='.repeat(120));
    console.log('📊 STATISTIQUES');
    console.log('='.repeat(120));
    
    const verifiedCount = users.filter(u => u.is_verified).length;
    const onlineCount = users.filter(u => u.is_online).length;
    const withPhotoCount = users.filter(u => u.photo_path).length;
    const withSupervisorCount = users.filter(u => u.supervisor_id).length;
    
    // Répartition par rôle
    const roles = {};
    users.forEach(user => {
      roles[user.role] = (roles[user.role] || 0) + 1;
    });
    
    // Répartition par département
    const departments = {};
    users.forEach(user => {
      if (user.departement) {
        departments[user.departement] = (departments[user.departement] || 0) + 1;
      }
    });
    
    console.log(`✅ Utilisateurs vérifiés: ${verifiedCount}/${users.length} (${Math.round(verifiedCount/users.length*100)}%)`);
    console.log(`🌐 Utilisateurs en ligne: ${onlineCount}/${users.length} (${Math.round(onlineCount/users.length*100)}%)`);
    console.log(`📸 Avec photo: ${withPhotoCount}/${users.length} (${Math.round(withPhotoCount/users.length*100)}%)`);
    console.log(`👨‍💼 Avec superviseur: ${withSupervisorCount}/${users.length} (${Math.round(withSupervisorCount/users.length*100)}%)`);
    
    console.log('\n🎭 Répartition par rôle:');
    Object.entries(roles).forEach(([role, count]) => {
      console.log(`   - ${role}: ${count} (${Math.round(count/users.length*100)}%)`);
    });
    
    console.log('\n🏢 Répartition par département:');
    Object.entries(departments).forEach(([dept, count]) => {
      console.log(`   - ${dept}: ${count} (${Math.round(count/users.length*100)}%)`);
    });
    
  } catch (error) {
    console.error('❌ Erreur:', error.message);
  }
}

showUsers();
