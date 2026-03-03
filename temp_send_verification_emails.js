require('dotenv').config();
const nodemailer = require('nodemailer');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

// Configuration du transporteur email
const transporter = nodemailer.createTransporter({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 465,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

async function sendVerificationEmails() {
  try {
    console.log('📧 Envoi des emails de verification aux agents en attente...\n');
    
    // Récupérer les utilisateurs non vérifiés avec codes
    const { data: unverifiedUsers, error } = await supabase
      .from('users')
      .select('*')
      .eq('is_verified', false)
      .not('verification_code', 'is', null);
    
    if (error) {
      console.error('❌ Erreur:', error.message);
      return;
    }
    
    if (unverifiedUsers.length === 0) {
      console.log('✅ Aucun utilisateur en attente de verification !');
      return;
    }
    
    console.log(`📊 ${unverifiedUsers.length} utilisateur(s) en attente de verification\n`);
    
    let successCount = 0;
    let errorCount = 0;
    
    for (const user of unverifiedUsers) {
      try {
        console.log(`📧 Envoi à: ${user.email} (${user.first_name || user.name || 'N/A'})`);
        
        const verificationUrl = `https://presence-ccrb-v2.onrender.com/verify.html?code=${user.verification_code}&email=${encodeURIComponent(user.email)}`;
        
        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: user.email,
          subject: '🔐 Code de Verification - Plateforme Presence CCR-B',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
              <div style="background-color: #007bff; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center;">
                <h1 style="margin: 0; font-size: 24px;">🔐 Plateforme Presence CCR-B</h1>
                <p style="margin: 10px 0 0 0; font-size: 16px;">Verification de votre compte</p>
              </div>
              
              <div style="background-color: white; padding: 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                <p style="font-size: 16px; color: #333;">Bonjour <strong>${user.first_name || user.name || 'Conseiller'}</strong>,</p>
                
                <p style="font-size: 16px; color: #333; line-height: 1.6;">
                  Votre inscription sur la plateforme <strong>Presence CCR-B</strong> a été bien reçue. 
                  Pour activer votre compte, veuillez utiliser le code de verification ci-dessous :
                </p>
                
                <div style="background-color: #e7f3ff; border: 2px dashed #007bff; padding: 20px; text-align: center; margin: 25px 0; border-radius: 8px;">
                  <p style="margin: 0 0 10px 0; font-size: 14px; color: #666; text-transform: uppercase; letter-spacing: 1px;">Votre Code de Verification</p>
                  <h2 style="margin: 0; font-size: 32px; color: #007bff; letter-spacing: 3px; font-weight: bold;">${user.verification_code}</h2>
                </div>
                
                <p style="font-size: 16px; color: #333; line-height: 1.6;">
                  Ou cliquez directement sur le lien ci-dessous pour verifier votre compte :
                </p>
                
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${verificationUrl}" style="background-color: #007bff; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-size: 16px; font-weight: bold; display: inline-block;">
                    ✅ Verifier Mon Compte
                  </a>
                </div>
                
                <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; border-radius: 4px;">
                  <p style="margin: 0; font-size: 14px; color: #856404;">
                    <strong>⚠️ Important:</strong> Ce code expire le <strong>${new Date(user.verification_expires).toLocaleDateString('fr-FR')}</strong>. 
                    Pensez à verifier votre compte avant cette date.
                  </p>
                </div>
                
                <p style="font-size: 16px; color: #333; line-height: 1.6;">
                  Une fois votre compte vérifié, vous pourrez :
                </p>
                
                <ul style="color: #333; line-height: 1.8;">
                  <li>✅ Pointer votre presence quotidiennement</li>
                  <li>📸 Prendre des photos lors du pointage</li>
                  <li>📍 Beneficier de la geolocalisation automatique</li>
                  <li>📊 Consulter vos statistiques de presence</li>
                  <li>📱 Utiliser l'application mobile</li>
                </ul>
                
                <p style="font-size: 16px; color: #333; line-height: 1.6;">
                  Pour toute assistance technique, contactez notre equipe :
                </p>
                
                <p style="font-size: 16px; color: #333; margin: 20px 0;">
                  📧 Email: <a href="mailto:syebadokpo@gmail.com">syebadokpo@gmail.com</a><br>
                  📱 Telephone: +229 55 55 55 55
                </p>
                
                <div style="border-top: 1px solid #eee; padding-top: 20px; margin-top: 30px; text-align: center; color: #666; font-size: 14px;">
                  <p style="margin: 0;">Cordialement,</p>
                  <p style="margin: 5px 0 0 0;"><strong>L'Equipe Technique du CCR-B</strong></p>
                  <p style="margin: 10px 0 0 0; font-size: 12px;">
                    Plateforme de Gestion de Presence - CCR-B
                  </p>
                </div>
              </div>
            </div>
          `
        };
        
        const result = await transporter.sendMail(mailOptions);
        console.log(`   ✅ Email envoyé avec succès (Message ID: ${result.messageId})`);
        successCount++;
        
      } catch (emailError) {
        console.error(`   ❌ Erreur envoi email à ${user.email}:`, emailError.message);
        errorCount++;
      }
      
      // Pause entre les envois pour éviter les limites
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('📊 RÉSUMÉ D\'ENVOI');
    console.log('='.repeat(60));
    console.log(`✅ Emails envoyés avec succès: ${successCount}`);
    console.log(`❌ Erreurs d'envoi: ${errorCount}`);
    console.log(`📊 Total traité: ${unverifiedUsers.length}`);
    
    if (successCount > 0) {
      console.log('\n🎉 Les agents vont recevoir leurs codes de verification par email !');
      console.log('💡 Ils pourront ainsi verifier leurs comptes et commencer à utiliser la plateforme.');
    }
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

// Test de connexion email au démarrage
async function testEmailConnection() {
  try {
    console.log('🔧 Test de connexion au serveur email...');
    await transporter.verify();
    console.log('✅ Connexion email établie avec succès !\n');
    await sendVerificationEmails();
  } catch (error) {
    console.error('❌ Erreur de connexion email:', error.message);
    console.log('⚠️  Vérifiez votre configuration SMTP dans le fichier .env');
  }
}

testEmailConnection();
