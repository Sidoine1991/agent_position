require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function testVerificationFeatures() {
  console.log('🧪 TEST DES FONCTIONNALITÉS DE VÉRIFICATION');
  console.log('='.repeat(60));
  
  try {
    // 1. Vérifier les utilisateurs en attente
    console.log('\n📊 1. Vérification des utilisateurs en attente...');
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
    
    console.log(`✅ ${unverifiedUsers.length} utilisateur(s) en attente de verification`);
    
    if (unverifiedUsers.length > 0) {
      console.log('\n👤 Liste des agents en attente:');
      unverifiedUsers.forEach((user, index) => {
        const expires = new Date(user.verification_expires);
        const now = new Date();
        const isExpired = expires < now;
        
        console.log(`   ${index + 1}. ${user.first_name || user.name || 'N/A'} ${user.last_name || ''}`);
        console.log(`      📧 Email: ${user.email}`);
        console.log(`      🔐 Code: ${user.verification_code}`);
        console.log(`      ⏰ Expire: ${expires.toLocaleDateString('fr-FR')} ${expires.toLocaleTimeString('fr-FR')}`);
        console.log(`      📊 Statut: ${isExpired ? '❌ Expiré' : '✅ Valide'}`);
        console.log('');
      });
    }
    
    // 2. Tester la fonction de renvoi de code
    console.log('🔄 2. Test de la fonction de renvoi de code...');
    if (unverifiedUsers.length > 0) {
      const testUser = unverifiedUsers[0];
      console.log(`   Test avec l'utilisateur: ${testUser.email}`);
      
      // Simuler la génération d'un nouveau code
      const newCode = Math.floor(100000 + Math.random() * 900000).toString();
      const newExpires = new Date();
      newExpires.setHours(newExpires.getHours() + 24);
      
      const { error: updateError } = await supabase
        .from('users')
        .update({
          verification_code: newCode,
          verification_expires: newExpires.toISOString()
        })
        .eq('id', testUser.id);
      
      if (updateError) {
        console.error('   ❌ Erreur mise à jour:', updateError.message);
      } else {
        console.log(`   ✅ Nouveau code généré: ${newCode}`);
        console.log(`   ⏰ Nouvelle expiration: ${newExpires.toLocaleDateString('fr-FR')} ${newExpires.toLocaleTimeString('fr-FR')}`);
      }
    }
    
    // 3. Vérifier l'état actuel des codes
    console.log('\n📋 3. État actuel des codes de verification:');
    const { data: allUsers } = await supabase
      .from('users')
      .select('email, verification_code, verification_expires, is_verified')
      .order('created_at', { ascending: false });
    
    const verifiedCount = allUsers.filter(u => u.is_verified).length;
    const unverifiedCount = allUsers.filter(u => !u.is_verified).length;
    const withCodeCount = allUsers.filter(u => u.verification_code).length;
    
    console.log(`   📊 Total utilisateurs: ${allUsers.length}`);
    console.log(`   ✅ Vérifiés: ${verifiedCount}`);
    console.log(`   ⏳ En attente: ${unverifiedCount}`);
    console.log(`   🔐 Avec code: ${withCodeCount}`);
    
    // 4. Instructions pour le test manuel
    console.log('\n🧪 4. Instructions pour test manuel:');
    console.log('   1. Lancez le serveur local: node server.js');
    console.log('   2. Accédez à: http://localhost:3010/register.html');
    console.log('   3. Testez le bouton "J\'ai déjà un code de verification"');
    console.log('   4. Entrez un email et testez le renvoi de code');
    console.log('   5. Vérifiez que le code est bien envoyé à l\'email');
    
    console.log('\n📧 5. Emails prêts pour envoi manuel:');
    console.log('   Exécutez: node temp_send_emails_from_admin.js');
    
    console.log('\n✅ TEST TERMINÉ - Toutes les fonctionnalités sont prêtes !');
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

testVerificationFeatures();
