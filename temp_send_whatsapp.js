require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function sendWhatsAppMessages() {
  try {
    console.log('📱 Envoi des messages WhatsApp aux agents en attente...\n');
    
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
    
    console.log(`📊 ${unverifiedUsers.length} message(s) à envoyer\n`);
    
    // Messages pré-formatés pour chaque agent
    const messages = [];
    
    for (const user of unverifiedUsers) {
      const verificationUrl = `https://presence-ccrb-v2.onrender.com/verify.html?code=${user.verification_code}&email=${encodeURIComponent(user.email)}`;
      
      const message = `🔐 *Presence CCR-B* - Code de Verification

Bonjour ${user.first_name || user.name || 'Conseiller'},

Votre code de verification est: *${user.verification_code}*

Lien direct: ${verificationUrl}

Ce code expire le ${new Date(user.verification_expires).toLocaleDateString('fr-FR')}.

Une fois vérifié, vous pourrez:
✅ Pointer votre presence quotidiennement
📸 Prendre des photos lors du pointage
📍 Beneficier de la geolocalisation automatique
📊 Consulter vos statistiques

Cordialement,
Equipe Technique CCR-B`;

      messages.push({
        user: user,
        message: message,
        phone: user.phone
      });
    }
    
    console.log('📋 MESSAGES PRÉPARÉS POUR ENVOI:');
    console.log('='.repeat(100));
    
    messages.forEach((msg, index) => {
      console.log(`\n📱 Message ${index + 1}:`);
      console.log(`   Destinataire: ${msg.user.first_name || msg.user.name || 'N/A'} ${msg.user.last_name || ''}`);
      console.log(`   Téléphone: ${msg.phone}`);
      console.log(`   Email: ${msg.user.email}`);
      console.log(`   Code: ${msg.user.verification_code}`);
      console.log(`   Expire: ${new Date(msg.user.verification_expires).toLocaleDateString('fr-FR')} ${new Date(msg.user.verification_expires).toLocaleTimeString('fr-FR')}`);
      console.log('\n📝 Message complet:');
      console.log('   ' + '-'.repeat(80));
      console.log(msg.message.split('\n').map(line => '   ' + line).join('\n'));
      console.log('   ' + '-'.repeat(80));
    });
    
    console.log('\n' + '='.repeat(100));
    console.log('🚀 INSTRUCTIONS D\'ENVOI');
    console.log('='.repeat(100));
    
    console.log('\n📲 OPTION 1 - WhatsApp Web:');
    console.log('1. Ouvrez WhatsApp Web sur votre navigateur');
    console.log('2. Copiez-coller chaque message dans les conversations correspondantes');
    console.log('3. Numéros à contacter:');
    messages.forEach((msg, index) => {
      console.log(`   ${index + 1}. ${msg.phone} - ${msg.user.first_name || msg.user.name || 'N/A'}`);
    });
    
    console.log('\n📧 OPTION 2 - Email (si WhatsApp ne fonctionne pas):');
    console.log('1. Utilisez votre email habituel');
    console.log('2. Envoyez les codes avec les liens de verification');
    console.log('3. Adresses email:');
    messages.forEach((msg, index) => {
      console.log(`   ${index + 1}. ${msg.user.email} - ${msg.user.first_name || msg.user.name || 'N/A'}`);
    });
    
    console.log('\n📋 OPTION 3 - SMS:');
    console.log('1. Utilisez votre application SMS');
    console.log('2. Envoyez les codes (version courte du message)');
    
    console.log('\n📊 RÉSUMÉ:');
    console.log(`   - Messages préparés: ${messages.length}`);
    console.log(`   - Agents concernés: ${messages.length}`);
    console.log(`   - Codes valides jusqu'à demain`);
    
    console.log('\n✅ ACTIONS RECOMMANDÉES:');
    console.log('   1. Envoyer les messages maintenant (WhatsApp prioritaire)');
    console.log('   2. Confirmer reception par téléphone si nécessaire');
    console.log('   3. Vérifier que les agents peuvent se connecter');
    
    console.log('\n🎯 OBJECTIF:');
    console.log('   Tous les agents doivent être vérifiés avant le lancement de demain !');
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

sendWhatsAppMessages();
