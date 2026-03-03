require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function prepareEmailsForAdmin() {
  try {
    console.log('📧 Préparation des emails pour envoi depuis syebadokpo@gmail.com\n');
    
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
    
    if (unverifiedUsers.length === 0) {
      console.log('✅ Aucun utilisateur en attente !');
      return;
    }
    
    console.log(`📊 ${unverifiedUsers.length} email(s) à préparer pour envoi\n`);
    
    console.log('📋 EMAILS PRÉPARÉS POUR ENVOI MANUEL:');
    console.log('='.repeat(100));
    
    for (let i = 0; i < unverifiedUsers.length; i++) {
      const user = unverifiedUsers[i];
      const verificationUrl = `https://presence-ccrb-v2.onrender.com/verify.html?code=${user.verification_code}&email=${encodeURIComponent(user.email)}`;
      
      console.log(`\n📧 Email ${i + 1}:`);
      console.log(`   De: syebadokpo@gmail.com`);
      console.log(`   À: ${user.email}`);
      console.log(`   Sujet: 🔐 Code de Verification - Plateforme Presence CCR-B`);
      console.log(`   Agent: ${user.first_name || user.name || 'N/A'} ${user.last_name || ''}`);
      console.log(`   Code: ${user.verification_code}`);
      console.log(`   Expire: ${new Date(user.verification_expires).toLocaleDateString('fr-FR')} ${new Date(user.verification_expires).toLocaleTimeString('fr-FR')}`);
      
      const emailContent = `
Bonjour ${user.first_name || user.name || 'Conseiller'},

Votre inscription sur la plateforme Presence CCR-B a été bien reçue. Pour activer votre compte, veuillez utiliser le code de verification ci-dessous :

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
      
      console.log('\n📝 Contenu de l\'email:');
      console.log('   ' + '-'.repeat(80));
      console.log(emailContent.split('\n').map(line => '   ' + line).join('\n'));
      console.log('   ' + '-'.repeat(80));
      
      // Instructions d'envoi
      console.log(`\n🚀 Instructions d'envoi pour cet email:`);
      console.log(`   1. Connectez-vous à Gmail avec syebadokpo@gmail.com`);
      console.log(`   2. Cliquez sur "Nouveau message"`);
      console.log(`   3. Destinataire: ${user.email}`);
      console.log(`   4. Sujet: 🔐 Code de Verification - Plateforme Presence CCR-B`);
      console.log(`   5. Copiez-collez le contenu ci-dessus`);
      console.log(`   6. Envoyez l'email`);
    }
    
    console.log('\n' + '='.repeat(100));
    console.log('📊 RÉSUMÉ DES EMAILS À ENVOYER');
    console.log('='.repeat(100));
    
    console.log(`\n📧 Email expéditeur: syebadokpo@gmail.com`);
    console.log(`📊 Total emails: ${unverifiedUsers.length}`);
    console.log(`⏰ Urgence: Codes expirent demain (19 février 2026)`);
    
    console.log('\n👥 Liste des destinataires:');
    unverifiedUsers.forEach((user, index) => {
      console.log(`   ${index + 1}. ${user.email} - ${user.first_name || user.name || 'N/A'} (${user.verification_code})`);
    });
    
    console.log('\n✅ PLAN D\'ACTION:');
    console.log('   1. Envoyer les 4 emails maintenant');
    console.log('   2. Confirmer reception par téléphone si nécessaire');
    console.log('   3. Vérifier que les agents peuvent se connecter');
    console.log('   4. Préparer la formation de demain');
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

prepareEmailsForAdmin();
