require('dotenv').config();

console.log('🧪 TEST D\'INSCRIPTION RÉELLE AVEC ENVOI EMAIL');
console.log('='.repeat(60));

async function testRealRegistration() {
  try {
    // Simuler une inscription complète
    const testData = {
      name: 'Test Agent',
      email: `test-${Date.now()}@example.com`,
      phone: '+22912345678',
      role: 'agent',
      password: 'test123456'
    };
    
    console.log('\n📝 1. DONNÉES DE TEST:');
    console.log(`   Nom: ${testData.name}`);
    console.log(`   Email: ${testData.email}`);
    console.log(`   Téléphone: ${testData.phone}`);
    console.log(`   Rôle: ${testData.role}`);
    
    // Appeler l'endpoint d'inscription
    console.log('\n📤 2. APPEL DE L\'ENDPOINT D\'INSCRIPTION:');
    
    const response = await fetch('http://localhost:3010/api/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(testData)
    });
    
    const result = await response.json();
    
    console.log('📊 Status:', response.status);
    console.log('📋 Réponse:', JSON.stringify(result, null, 2));
    
    if (result.success) {
      console.log('\n✅ INSCRIPTION RÉUSSIE!');
      console.log('📧 Un email de vérification devrait avoir été envoyé');
      
      // Vérifier si l'utilisateur a été créé avec un code
      if (result.admin_flow) {
        console.log('👔 Flow admin - Email envoyé au super admin');
      } else {
        console.log('👤 Flow normal - Email envoyé à l\'agent');
      }
    } else {
      console.log('\n❌ INSCRIPTION ÉCHOUÉE:');
      console.log('Erreur:', result.message);
    }
    
    // Tester aussi le renvoi de code
    console.log('\n🔄 3. TEST RENVOI DE CODE:');
    
    const resendResponse = await fetch('http://localhost:3010/api/resend-code', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: testData.email
      })
    });
    
    const resendResult = await resendResponse.json();
    
    console.log('📊 Status Renvoi:', resendResponse.status);
    console.log('📋 Réponse Renvoi:', JSON.stringify(resendResult, null, 2));
    
    console.log('\n' + '='.repeat(60));
    console.log('🎯 CONCLUSION:');
    console.log('='.repeat(60));
    
    console.log('1. ✅ Le système d\'envoi d\'emails fonctionne (test précédent)');
    console.log('2. 🔍 Vérifiez les logs du serveur ci-dessus');
    console.log('3. 📧 Si "Email envoyé avec succès" apparaît, le problème est chez les agents');
    console.log('4. 📱 Demandez aux agents de vérifier:');
    console.log('   - Dossier spam/indésirables');
    console.log('   - Filtres anti-spam automatiques');
    console.log('   - Ajouter l\'expéditeur en contact sûr');
    
  } catch (error) {
    console.error('\n❌ ERREUR:', error.message);
    console.log('\n💡 Assurez-vous que le serveur est démarré: node server.js');
  }
}

testRealRegistration();
