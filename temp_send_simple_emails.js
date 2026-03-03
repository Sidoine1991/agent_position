require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function generateVerificationCodes() {
  try {
    console.log('🔧 Génération des codes de verification pour les agents en attente...\n');
    
    // Récupérer les utilisateurs non vérifiés
    const { data: unverifiedUsers, error } = await supabase
      .from('users')
      .select('*')
      .eq('is_verified', false);
    
    if (error) {
      console.error('❌ Erreur:', error.message);
      return;
    }
    
    if (unverifiedUsers.length === 0) {
      console.log('✅ Aucun utilisateur en attente de verification !');
      return;
    }
    
    console.log(`📊 ${unverifiedUsers.length} utilisateur(s) en attente de verification\n`);
    
    // Générer de nouveaux codes pour ceux qui n'en ont pas
    let updatedCount = 0;
    
    for (const user of unverifiedUsers) {
      if (!user.verification_code) {
        const newCode = Math.floor(100000 + Math.random() * 900000).toString();
        const expires = new Date();
        expires.setHours(expires.getHours() + 24); // Expire dans 24h
        
        const { error: updateError } = await supabase
          .from('users')
          .update({
            verification_code: newCode,
            verification_expires: expires.toISOString()
          })
          .eq('id', user.id);
        
        if (!updateError) {
          console.log(`✅ Code généré pour ${user.email}: ${newCode}`);
          updatedCount++;
        } else {
          console.error(`❌ Erreur génération code pour ${user.email}:`, updateError.message);
        }
      } else {
        console.log(`ℹ️  ${user.email} a déjà un code: ${user.verification_code}`);
      }
    }
    
    if (updatedCount > 0) {
      console.log(`\n🎉 ${updatedCount} nouveau(x) code(s) généré(s) avec succès !`);
    }
    
    // Afficher les informations pour envoi manuel
    console.log('\n' + '='.repeat(80));
    console.log('📋 INSTRUCTIONS POUR ENVOI MANUEL DES EMAILS');
    console.log('='.repeat(80));
    
    const { data: usersWithCodes } = await supabase
      .from('users')
      .select('*')
      .eq('is_verified', false)
      .not('verification_code', 'is', null)
      .order('created_at', { ascending: false });
    
    console.log('\n📧 EMAILS À ENVOYER MANUELLEMENT :\n');
    
    usersWithCodes.forEach((user, index) => {
      const verificationUrl = `https://presence-ccrb-v2.onrender.com/verify.html?code=${user.verification_code}&email=${encodeURIComponent(user.email)}`;
      
      console.log(`\n👤 Agent ${index + 1}:`);
      console.log(`   Nom: ${user.first_name || user.name || 'N/A'} ${user.last_name || ''}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   Téléphone: ${user.phone || 'N/A'}`);
      console.log(`   Code: ${user.verification_code}`);
      console.log(`   Expire: ${new Date(user.verification_expires).toLocaleDateString('fr-FR')} ${new Date(user.verification_expires).toLocaleTimeString('fr-FR')}`);
      console.log(`   Lien verification: ${verificationUrl}`);
      console.log('   ' + '-'.repeat(80));
      
      // Message pré-formaté pour WhatsApp/SMS
      const whatsappMessage = `🔐 *Presence CCR-B* - Code de Verification\n\nBonjour ${user.first_name || user.name || 'Conseiller'},\n\nVotre code de verification est: *${user.verification_code}*\n\nLien direct: ${verificationUrl}\n\nCe code expire le ${new Date(user.verification_expires).toLocaleDateString('fr-FR')}.\n\nCordialement,\nEquipe Technique CCR-B`;
      
      console.log(`📱 Message WhatsApp/SMS pré-formaté:`);
      console.log(`${whatsappMessage}`);
      console.log('   ' + '-'.repeat(80));
    });
    
    console.log('\n📊 RÉSUMÉ:');
    console.log(`   - Total agents en attente: ${usersWithCodes.length}`);
    console.log(`   - Codes générés: ${updatedCount}`);
    console.log(`   - Emails à envoyer: ${usersWithCodes.length}`);
    
    console.log('\n💡 OPTIONS D\'ENVOI:');
    console.log('   1. Utiliser le message WhatsApp/SMS ci-dessus');
    console.log('   2. Copier-coller les codes dans vos emails');
    console.log('   3. Utiliser un service email externe avec les liens fournis');
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

generateVerificationCodes();
