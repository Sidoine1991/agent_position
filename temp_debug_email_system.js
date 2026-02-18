require('dotenv').config();
const nodemailer = require('nodemailer');

console.log('🔍 DIAGNOSTIC COMPLET DU SYSTÈME EMAIL');
console.log('='.repeat(60));

// 1. Vérifier les variables d'environnement
console.log('\n📋 1. VARIABLES D\'ENVIRONNEMENT:');
console.log('EMAIL_USER:', process.env.EMAIL_USER ? '✅ Défini' : '❌ Manquant');
console.log('EMAIL_PASS:', process.env.EMAIL_PASS ? '✅ Défini' : '❌ Manquant');

if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
  console.log('\n❌ ERREUR: Configuration email incomplète');
  console.log('Veuillez vérifier votre fichier .env');
  process.exit(1);
}

// 2. Tester la connexion au service email
async function testEmailConnection() {
  console.log('\n🔌 2. TEST DE CONNEXION EMAIL:');
  
  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      },
      tls: {
        rejectUnauthorized: false
      }
    });
    
    console.log('📧 Transporteur créé avec succès');
    
    // Tester la connexion
    await transporter.verify();
    console.log('✅ Connexion au serveur Gmail réussie');
    
    return transporter;
  } catch (error) {
    console.error('❌ Erreur de connexion:', error.message);
    console.error('Code:', error.code);
    
    if (error.code === 'EAUTH') {
      console.log('\n💡 SOLUTION POSSIBLE:');
      console.log('- Vérifiez que le mot de passe Gmail est correct');
      console.log('- Utilisez un "App Password" si vous avez l\'authentification 2FA activée');
      console.log('- Allez sur: https://myaccount.google.com/apppasswords');
    }
    
    throw error;
  }
}

// 3. Tester l'envoi d'email
async function testEmailSending(transporter) {
  console.log('\n📤 3. TEST D\'ENVOI D\'EMAIL:');
  
  const testEmail = 'syebadokpo@gmail.com'; // Email de test
  const testCode = '123456';
  
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: testEmail,
    subject: '🧪 TEST - Vérification de compte Presence CCR-B',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="color: #2563eb; margin-bottom: 10px;">🧪 TEST EMAIL</h1>
          <h2 style="color: #374151; margin: 0;">Système de vérification</h2>
        </div>
        
        <div style="background: #f8fafc; padding: 20px; border-radius: 10px; margin-bottom: 20px;">
          <p style="margin: 0 0 15px 0; color: #374151;">Ceci est un email de test.</p>
          <p style="margin: 0 0 15px 0; color: #374151;">Code de test:</p>
          <div style="text-align: center; margin: 20px 0;">
            <span style="font-size: 32px; font-weight: bold; color: #2563eb; background: #eff6ff; padding: 15px 25px; border-radius: 8px; letter-spacing: 3px;">${testCode}</span>
          </div>
          <p style="margin: 15px 0 0 0; color: #6b7280; font-size: 14px;">Si vous recevez cet email, le système fonctionne correctement.</p>
        </div>
        
        <div style="text-align: center; color: #6b7280; font-size: 12px;">
          <p>Test effectué le ${new Date().toLocaleString('fr-FR')}</p>
        </div>
      </div>
    `
  };
  
  try {
    console.log(`📤 Envoi d'email de test à ${testEmail}...`);
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Email de test envoyé avec succès!');
    console.log('📧 Message ID:', info.messageId);
    console.log('📊 Réponse:', info.response);
    
    return true;
  } catch (error) {
    console.error('❌ Erreur lors de l\'envoi:', error.message);
    console.error('Code:', error.code);
    
    if (error.code === 'EENVELOPE') {
      console.log('\n💡 SOLUTION POSSIBLE:');
      console.log('- Vérifiez que l\'adresse email du destinataire est correcte');
      console.log('- Vérifiez que l\'adresse email de l\'expéditeur est correcte');
    }
    
    return false;
  }
}

// 4. Vérifier les logs récents d'envoi
async function checkRecentEmails() {
  console.log('\n📋 4. VÉRIFICATION DES ENVOIS RÉCENTS:');
  
  try {
    const { createClient } = require('@supabase/supabase-js');
    const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVkam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');
    
    // Récupérer les utilisateurs récents avec codes de vérification
    const { data: recentUsers, error } = await supabase
      .from('users')
      .select('email, verification_code, verification_expires, created_at, is_verified')
      .not('verification_code', 'is', null)
      .order('created_at', { ascending: false })
      .limit(10);
    
    if (error) {
      console.error('❌ Erreur récupération utilisateurs:', error.message);
      return;
    }
    
    if (recentUsers && recentUsers.length > 0) {
      console.log(`📊 ${recentUsers.length} utilisateurs récents avec codes de vérification:`);
      recentUsers.forEach((user, index) => {
        const expired = new Date(user.verification_expires) < new Date();
        console.log(`   ${index + 1}. ${user.email}`);
        console.log(`      Code: ${user.verification_code}`);
        console.log(`      Expire: ${new Date(user.verification_expires).toLocaleString('fr-FR')}`);
        console.log(`      Statut: ${user.is_verified ? '✅ Vérifié' : (expired ? '⏰ Expiré' : '⏳ En attente')}`);
        console.log('');
      });
    } else {
      console.log('📭 Aucun utilisateur récent avec code de vérification');
    }
    
  } catch (error) {
    console.error('❌ Erreur vérification utilisateurs:', error.message);
  }
}

// Fonction principale
async function main() {
  try {
    // Étape 1: Test de connexion
    const transporter = await testEmailConnection();
    
    // Étape 2: Test d'envoi
    const emailSent = await testEmailSending(transporter);
    
    // Étape 3: Vérification des utilisateurs récents
    await checkRecentEmails();
    
    // Résumé
    console.log('\n' + '='.repeat(60));
    console.log('🎯 RÉSUMÉ DU DIAGNOSTIC');
    console.log('='.repeat(60));
    
    if (emailSent) {
      console.log('✅ Le système d\'envoi d\'emails fonctionne correctement');
      console.log('💡 Si les agents ne reçoivent pas les emails, vérifiez:');
      console.log('   - Les dossiers spam/indésirables');
      console.log('   - Les adresses email des agents');
      console.log('   - Les filtres anti-spam de leur domaine');
    } else {
      console.log('❌ Le système d\'envoi d\'emails a des problèmes');
      console.log('💡 Vérifiez la configuration Gmail et les App Passwords');
    }
    
  } catch (error) {
    console.error('\n❌ ERREUR FATALE:', error.message);
  }
}

// Exécuter le diagnostic
main();
