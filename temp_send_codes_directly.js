require('dotenv').config();
const nodemailer = require('nodemailer');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

// Configuration du transporteur email
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT) || 465,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

async function sendCodesToAgents() {
  console.log('📧 ENVOI AUTOMATIQUE DES CODES DE VÉRIFICATION');
  console.log('='.repeat(60));
  
  try {
    // Récupérer les utilisateurs non vérifiés avec codes valides
    const { data: unverifiedUsers, error } = await supabase
      .from('users')
      .select('*')
      .eq('is_verified', false)
      .not('verification_code', 'is', null)
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error('❌ Erreur récupération utilisateurs:', error.message);
      return;
    }
    
    if (unverifiedUsers.length === 0) {
      console.log('✅ Aucun utilisateur en attente de verification !');
      return;
    }
    
    console.log(`📊 ${unverifiedUsers.length} agent(s) vont recevoir leur code par email\n`);
    
    let successCount = 0;
    let errorCount = 0;
    
    // Envoyer les emails un par un
    for (const user of unverifiedUsers) {
      try {
        const verificationUrl = `https://presence-ccrb-v2.onrender.com/verify.html?code=${user.verification_code}&email=${encodeURIComponent(user.email)}`;
        
        const emailContent = `
Bonjour ${user.first_name || user.name || 'Conseiller'},

Votre inscription sur la plateforme Presence CCRB a été bien reçue. Pour activer votre compte, veuillez utiliser le code de verification ci-dessous :

🔐 Votre Code de Verification: ${user.verification_code}

🔗 Lien direct de verification: ${verificationUrl}

⏰ Ce code expire le: ${new Date(user.verification_expires).toLocaleDateString('fr-FR')} à ${new Date(user.verification_expires).toLocaleTimeString('fr-FR')}

Une fois votre compte vérifié, vous pourrez :
✅ Pointer votre presence quotidiennement
📸 Prendre des photos lors du pointage
📍 Beneficier de la geolocalisation automatique
📊 Consulter vos statistiques de presence
📱 Utiliser l'application mobile

📝 Si vous avez fermé la fenêtre de verification, vous pouvez :
1. Retourner sur la page d'inscription
2. Cliquer sur "J'ai déjà un code de verification"
3. Entrer manuellement votre code: ${user.verification_code}

Pour toute assistance technique :
📧 Email: syebadokpo@gmail.com
📱 Telephone: +229 55 55 55 55

Cordialement,
L'Equipe Technique du CCR-B
Plateforme de Gestion de Presence - CCR-B
        `.trim();
        
        const mailOptions = {
          from: `"Presence CCR-B" <${process.env.EMAIL_USER}>`,
          to: user.email,
          subject: '🔐 Code de Verification - Plateforme Presence CCR-B',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
              <div style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 20px;">
                <h1 style="margin: 0; font-size: 28px; font-weight: 700;">🔐 Presence CCR-B</h1>
                <p style="margin: 10px 0 0 0; font-size: 18px; opacity: 0.9;">Code de Verification</p>
              </div>
              
              <div style="background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                <h2 style="color: #1f2937; margin-bottom: 20px;">Bonjour ${user.first_name || user.name || 'Conseiller'},</h2>
                
                <p style="color: #374151; line-height: 1.6; margin-bottom: 20px;">
                  Votre inscription sur la plateforme <strong>Presence CCRB</strong> a été bien reçue. Pour activer votre compte, veuillez utiliser le code de verification ci-dessous :
                </p>
                
                <div style="background: #f3f4f6; border: 2px dashed #d1d5db; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0;">
                  <p style="margin: 0 0 10px 0; color: #6b7280; font-size: 14px;">Votre Code de Verification:</p>
                  <div style="font-size: 32px; font-weight: 700; color: #2563eb; letter-spacing: 8px; font-family: monospace;">${user.verification_code}</div>
                </div>
                
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${verificationUrl}" style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; padding: 15px 30px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
                    🔗 Valider mon compte maintenant
                  </a>
                </div>
                
                <div style="background: #fff3cd; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 4px;">
                  <p style="margin: 0; color: #92400e; font-size: 14px;">
                    <strong>⏰ Important:</strong> Ce code expire le ${new Date(user.verification_expires).toLocaleDateString('fr-FR')} à ${new Date(user.verification_expires).toLocaleTimeString('fr-FR')}
                  </p>
                </div>
                
                <div style="margin: 30px 0; padding: 20px; background: #f8fafc; border-radius: 8px;">
                  <h3 style="color: #1f2937; margin-top: 0; margin-bottom: 15px;">🚀 Une fois vérifié, vous pourrez :</h3>
                  <ul style="color: #374151; line-height: 1.6; padding-left: 20px;">
                    <li>✅ Pointer votre presence quotidiennement</li>
                    <li>📸 Prendre des photos lors du pointage</li>
                    <li>📍 Beneficier de la geolocalisation automatique</li>
                    <li>📊 Consulter vos statistiques de presence</li>
                    <li>📱 Utiliser l'application mobile</li>
                  </ul>
                </div>
                
                <div style="background: #e0f2fe; border-left: 4px solid #0ea5e9; padding: 15px; margin: 20px 0; border-radius: 4px;">
                  <p style="margin: 0; color: #075985; font-size: 14px;">
                    <strong>💡 Astuce:</strong> Si vous avez fermé la fenêtre de verification, retournez sur la page d'inscription et cliquez sur "J'ai déjà un code de verification".
                  </p>
                </div>
                
                <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                  <p style="margin: 0; color: #6b7280; font-size: 14px;">
                    Pour toute assistance technique :<br>
                    📧 <a href="mailto:syebadokpo@gmail.com" style="color: #2563eb;">syebadokpo@gmail.com</a><br>
                    📱 <a href="tel:+22955555555" style="color: #2563eb;">+229 55 55 55 55</a>
                  </p>
                </div>
                
                <div style="text-align: center; margin-top: 30px; color: #9ca3af; font-size: 12px;">
                  <p style="margin: 0;">
                    Cordialement,<br>
                    <strong>L'Equipe Technique du CCR-B</strong><br>
                    Plateforme de Gestion de Presence
                  </p>
                </div>
              </div>
            </div>
          `
        };
        
        // Envoyer l'email
        await transporter.sendMail(mailOptions);
        
        console.log(`✅ Email envoyé à ${user.email} - Code: ${user.verification_code}`);
        successCount++;
        
        // Pause entre les envois pour éviter les limites
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (emailError) {
        console.error(`❌ Erreur envoi email à ${user.email}:`, emailError.message);
        errorCount++;
      }
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('📊 RÉSUMÉ D\'ENVOI AUTOMATIQUE');
    console.log('='.repeat(60));
    console.log(`✅ Emails envoyés avec succès: ${successCount}`);
    console.log(`❌ Erreurs d'envoi: ${errorCount}`);
    console.log(`📊 Total traité: ${unverifiedUsers.length}`);
    
    if (successCount > 0) {
      console.log('\n🎉 Les agents vont recevoir leurs codes de verification par email automatiquement !');
      console.log('💡 Ils pourront ainsi verifier leurs comptes et commencer à utiliser la plateforme.');
      console.log('🚀 La plateforme est prête pour le lancement de demain !');
    }
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  } finally {
    // Fermer le transporteur
    transporter.close();
  }
}

// Vérifier la connexion SMTP avant d'envoyer
async function verifySMTPConnection() {
  try {
    console.log('🔧 Vérification de la connexion SMTP...');
    await transporter.verify();
    console.log('✅ Connexion SMTP vérifiée avec succès');
    return true;
  } catch (error) {
    console.error('❌ Erreur connexion SMTP:', error.message);
    return false;
  }
}

// Exécuter le processus
async function main() {
  const isConnected = await verifySMTPConnection();
  if (isConnected) {
    await sendCodesToAgents();
  } else {
    console.log('❌ Impossible d\'envoyer les emails - Vérifiez la configuration SMTP');
  }
}

main();
