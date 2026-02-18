require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVkam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function testVerificationErrors() {
  console.log('🧪 TEST DES MESSAGES D\'ERREUR DE VÉRIFICATION');
  console.log('='.repeat(60));
  
  try {
    // 1. Tester avec un code invalide
    console.log('\n❌ 1. Test code invalide:');
    const response1 = await fetch('http://localhost:3010/api/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: 'test@example.com',
        code: '999999'
      })
    });
    
    const result1 = await response1.json();
    console.log('Status:', response1.status);
    console.log('Response:', JSON.stringify(result1, null, 2));
    
    // 2. Créer un utilisateur avec un code expiré pour le test
    console.log('\n⏰ 2. Création d\'un utilisateur avec code expiré:');
    const expiredCode = '123456';
    const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24h dans le passé
    
    // Insérer un utilisateur de test
    const { data: testUser, error: insertError } = await supabase
      .from('users')
      .insert({
        email: 'test-expired@example.com',
        password: 'test123',
        name: 'Test Expired',
        role: 'agent',
        is_verified: false,
        verification_code: expiredCode,
        verification_expires: expiredDate.toISOString()
      })
      .select()
      .single();
    
    if (insertError) {
      console.log('⚠️  Erreur insertion utilisateur test:', insertError.message);
    } else {
      console.log('✅ Utilisateur test créé:', testUser.email);
      
      // 3. Tester avec le code expiré
      console.log('\n⏰ 3. Test code expiré:');
      const response2 = await fetch('http://localhost:3010/api/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: 'test-expired@example.com',
          code: expiredCode
        })
      });
      
      const result2 = await response2.json();
      console.log('Status:', response2.status);
      console.log('Response:', JSON.stringify(result2, null, 2));
      
      // Nettoyer l'utilisateur de test
      await supabase
        .from('users')
        .delete()
        .eq('email', 'test-expired@example.com');
      
      console.log('🧹 Utilisateur test supprimé');
    }
    
    // 4. Tester avec un email inexistant
    console.log('\n📧 4. Test email inexistant:');
    const response3 = await fetch('http://localhost:3010/api/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: 'nonexistent@example.com',
        code: '123456'
      })
    });
    
    const result3 = await response3.json();
    console.log('Status:', response3.status);
    console.log('Response:', JSON.stringify(result3, null, 2));
    
    console.log('\n✅ TEST TERMINÉ - Vérifiez que les messages sont explicites');
    
  } catch (error) {
    console.error('❌ Erreur durant le test:', error.message);
    console.log('\n💡 Assurez-vous que le serveur local est démarré: node server.js');
  }
}

testVerificationErrors();
