require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function checkVerificationCodes() {
  try {
    console.log('🔍 Vérification des codes de verification en attente...\n');
    
    // Récupérer les utilisateurs non vérifiés avec codes
    const { data: unverifiedUsers, error } = await supabase
      .from('users')
      .select('*')
      .eq('is_verified', false)
      .not('verification_code', 'is', null)
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error('❌ Erreur:', error.message);
      return;
    }
    
    console.log(`📊 Utilisateurs non vérifiés avec codes: ${unverifiedUsers.length}\n`);
    
    if (unverifiedUsers.length === 0) {
      console.log('✅ Tous les utilisateurs sont vérifiés !');
      return;
    }
    
    console.log('📋 LISTE DES UTILISATEURS EN ATTENTE DE VÉRIFICATION:');
    console.log('='.repeat(120));
    
    unverifiedUsers.forEach((user, index) => {
      console.log(`\n👤 Utilisateur ${index + 1}:`);
      console.log(`   ID: ${user.id}`);
      console.log(`   Nom: ${user.first_name || 'N/A'} ${user.last_name || user.name || 'N/A'}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   Rôle: ${user.role}`);
      console.log(`   Téléphone: ${user.phone || 'N/A'}`);
      console.log(`   Code de verification: ${user.verification_code}`);
      console.log(`   Code expire le: ${user.verification_expires || 'N/A'}`);
      console.log(`   Date creation: ${user.created_at}`);
      console.log(`   Statut: ${user.status || 'N/A'}`);
      console.log(`   Département: ${user.departement || 'N/A'}`);
      console.log(`   Commune: ${user.commune || 'N/A'}`);
      console.log(`   Village: ${user.village || 'N/A'}`);
      console.log(`   Projet: ${user.project_name || 'N/A'}`);
      
      // Vérifier si le code est expiré
      if (user.verification_expires) {
        const now = new Date();
        const expires = new Date(user.verification_expires);
        const isExpired = now > expires;
        console.log(`   Code expiré: ${isExpired ? '❌ Oui' : '✅ Non'}`);
        
        if (isExpired) {
          console.log(`   ⚠️  Ce code a expiré depuis ${Math.floor((now - expires) / (1000 * 60 * 60 * 24))} jours`);
        }
      }
      
      console.log('   ' + '-'.repeat(100));
    });
    
    // Vérifier aussi les utilisateurs sans code du tout
    const { data: noCodeUsers, error: noCodeError } = await supabase
      .from('users')
      .select('*')
      .eq('is_verified', false)
      .is('verification_code', 'null')
      .order('created_at', { ascending: false });
    
    if (!noCodeError && noCodeUsers.length > 0) {
      console.log('\n📋 UTILISATEURS SANS CODE DE VÉRIFICATION:');
      console.log('='.repeat(120));
      
      noCodeUsers.forEach((user, index) => {
        console.log(`\n👤 Utilisateur sans code ${index + 1}:`);
        console.log(`   ID: ${user.id}`);
        console.log(`   Nom: ${user.first_name || 'N/A'} ${user.last_name || user.name || 'N/A'}`);
        console.log(`   Email: ${user.email}`);
        console.log(`   Rôle: ${user.role}`);
        console.log(`   Date creation: ${user.created_at}`);
        console.log(`   Statut: ${user.status || 'N/A'}`);
        console.log('   ' + '-'.repeat(100));
      });
    }
    
    // Statistiques
    console.log('\n' + '='.repeat(120));
    console.log('📊 STATISTIQUES DE VÉRIFICATION');
    console.log('='.repeat(120));
    
    const totalUsers = 49; // D'après la vérification précédente
    const verifiedCount = totalUsers - unverifiedUsers.length - (noCodeUsers?.length || 0);
    const withCodeCount = unverifiedUsers.length;
    const withoutCodeCount = noCodeUsers?.length || 0;
    
    console.log(`✅ Utilisateurs vérifiés: ${verifiedCount}/${totalUsers} (${Math.round(verifiedCount/totalUsers*100)}%)`);
    console.log(`⏳ En attente avec code: ${withCodeCount}/${totalUsers} (${Math.round(withCodeCount/totalUsers*100)}%)`);
    console.log(`❌ Sans code: ${withoutCodeCount}/${totalUsers} (${Math.round(withoutCodeCount/totalUsers*100)}%)`);
    
    // Répartition par rôle des non vérifiés
    const unverifiedRoles = {};
    unverifiedUsers.forEach(user => {
      unverifiedRoles[user.role] = (unverifiedRoles[user.role] || 0) + 1;
    });
    
    if (Object.keys(unverifiedRoles).length > 0) {
      console.log('\n🎭 Non vérifiés par rôle:');
      Object.entries(unverifiedRoles).forEach(([role, count]) => {
        console.log(`   - ${role}: ${count}`);
      });
    }
    
    // Vérifier les codes expirés
    const expiredCodes = unverifiedUsers.filter(user => {
      if (!user.verification_expires) return false;
      return new Date() > new Date(user.verification_expires);
    });
    
    if (expiredCodes.length > 0) {
      console.log(`\n⏰ Codes expirés: ${expiredCodes.length}`);
      console.log('Ces utilisateurs ont besoin de nouveaux codes de verification.');
    }
    
  } catch (error) {
    console.error('❌ Erreur:', error.message);
  }
}

checkVerificationCodes();
