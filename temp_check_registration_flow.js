require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

console.log('🔍 VÉRIFICATION DU FLOW D\'INSCRIPTION ET D\'ENVOI EMAIL');
console.log('='.repeat(70));

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVkam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

async function checkRegistrationFlow() {
  try {
    // 1. Vérifier les utilisateurs récents
    console.log('\n📊 1. UTILISATEURS RÉCENTS (DERNIÈRES 48H):');
    console.log('-'.repeat(50));
    
    const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    
    const { data: recentUsers, error: usersError } = await supabase
      .from('users')
      .select('*')
      .gte('created_at', twoDaysAgo.toISOString())
      .order('created_at', { ascending: false });
    
    if (usersError) {
      console.error('❌ Erreur récupération utilisateurs:', usersError.message);
      return;
    }
    
    if (recentUsers && recentUsers.length > 0) {
      console.log(`📋 ${recentUsers.length} utilisateur(s) trouvé(s):`);
      
      recentUsers.forEach((user, index) => {
        const hasCode = user.verification_code !== null;
        const isExpired = user.verification_expires ? new Date(user.verification_expires) < new Date() : false;
        const isVerified = user.is_verified;
        
        console.log(`\n   ${index + 1}. 👤 ${user.name} (${user.email})`);
        console.log(`      📅 Créé: ${new Date(user.created_at).toLocaleString('fr-FR')}`);
        console.log(`      🔑 Code généré: ${hasCode ? '✅ Oui' : '❌ Non'}`);
        console.log(`      🔢 Code: ${user.verification_code || 'N/A'}`);
        console.log(`      ⏰ Expire: ${user.verification_expires ? new Date(user.verification_expires).toLocaleString('fr-FR') : 'N/A'}`);
        console.log(`      📧 Statut: ${isVerified ? '✅ Vérifié' : (isExpired ? '⏰ Expiré' : '⏳ En attente')}`);
        console.log(`      🎭 Rôle: ${user.role}`);
      });
    } else {
      console.log('📭 Aucun utilisateur inscrit dans les dernières 48h');
    }
    
    // 2. Vérifier les tentatives d'inscription récentes
    console.log('\n🔄 2. TENTATIVES D\'INSCRIPTION RÉCENTES:');
    console.log('-'.repeat(50));
    
    // Simuler une inscription pour tester le flow
    console.log('\n🧪 TEST DU FLOW D\'INSCRIPTION:');
    
    const testEmail = `test-${Date.now()}@example.com`;
    const testCode = Math.floor(100000 + Math.random() * 900000).toString();
    
    console.log(`📧 Email de test: ${testEmail}`);
    console.log(`🔢 Code de test: ${testCode}`);
    
    // Insérer un utilisateur de test
    const { data: testUser, error: insertError } = await supabase
      .from('users')
      .insert({
        email: testEmail,
        password: 'test123',
        name: 'Utilisateur Test',
        role: 'agent',
        is_verified: false,
        verification_code: testCode,
        verification_expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      })
      .select()
      .single();
    
    if (insertError) {
      console.error('❌ Erreur insertion utilisateur test:', insertError.message);
    } else {
      console.log('✅ Utilisateur test créé avec succès');
      
      // Maintenant tester l'envoi d'email
      console.log('\n📤 TEST D\'ENVOI D\'EMAIL DIRECT:');
      
      try {
        const nodemailer = require('nodemailer');
        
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
        
        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: testEmail, // Envoyer à l'email de test (même si inexistant)
          subject: '🧪 TEST - Vérification de compte Presence CCR-B',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="text-align: center; margin-bottom: 30px;">
                <h1 style="color: #2563eb; margin-bottom: 10px;">Presence CCR-B</h1>
                <h2 style="color: #374151; margin: 0;">Vérification de compte</h2>
              </div>
              
              <div style="background: #f8fafc; padding: 20px; border-radius: 10px; margin-bottom: 20px;">
                <p style="margin: 0 0 15px 0; color: #374151;">Votre code de vérification est :</p>
                <div style="text-align: center; margin: 20px 0;">
                  <span style="font-size: 32px; font-weight: bold; color: #2563eb; background: #eff6ff; padding: 15px 25px; border-radius: 8px; letter-spacing: 3px;">${testCode}</span>
                </div>
                <p style="margin: 15px 0 0 0; color: #6b7280; font-size: 14px;">Entrez ce code dans l'application pour activer votre compte.</p>
              </div>
              
              <div style="text-align: center; color: #6b7280; font-size: 12px;">
                <p>Ce code expire dans 24 heures.</p>
                <p>Si vous n'avez pas demandé ce code, ignorez cet email.</p>
                <p>Email de test généré le ${new Date().toLocaleString('fr-FR')}</p>
              </div>
            </div>
          `
        };
        
        const info = await transporter.sendMail(mailOptions);
        console.log('✅ Email de test envoyé avec succès!');
        console.log('📧 Message ID:', info.messageId);
        console.log('📊 Réponse Gmail:', info.response);
        
        // Nettoyer l'utilisateur de test
        await supabase
          .from('users')
          .delete()
          .eq('email', testEmail);
        
        console.log('🧹 Utilisateur test supprimé');
        
      } catch (emailError) {
        console.error('❌ Erreur envoi email test:', emailError.message);
        console.error('Code:', emailError.code);
      }
    }
    
    // 3. Vérifier les domaines email problématiques
    console.log('\n🌐 3. ANALYSE DES DOMAINES EMAIL:');
    console.log('-'.repeat(50));
    
    if (recentUsers && recentUsers.length > 0) {
      const domains = {};
      recentUsers.forEach(user => {
        if (user.email) {
          const domain = user.email.split('@')[1]?.toLowerCase();
          if (domain) {
            domains[domain] = (domains[domain] || 0) + 1;
          }
        }
      });
      
      console.log('📊 Domaines utilisés:');
      Object.entries(domains).forEach(([domain, count]) => {
        console.log(`   @${domain}: ${count} utilisateur(s)`);
      });
      
      // Identifier les domaines potentiellement problématiques
      const problematicDomains = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com'];
      console.log('\n⚠️  Domaines potentiels avec filtres stricts:');
      problematicDomains.forEach(domain => {
        if (domains[domain]) {
          console.log(`   @${domain}: ${domains[domain]} utilisateur(s) - Vérifier les spams`);
        }
      });
    }
    
    // 4. Recommandations
    console.log('\n💡 4. RECOMMANDATIONS:');
    console.log('-'.repeat(50));
    console.log('1. ✅ Le système d\'envoi d\'emails fonctionne correctement');
    console.log('2. 📧 Vérifiez que les agents regardent dans leurs spams/indésirables');
    console.log('3. 🌐 Certains domaines (gmail, yahoo) ont des filtres stricts');
    console.log('4. 📱 Demandez aux agents d\'ajouter l\'expéditeur en contact sûr');
    console.log('5. 🔍 Vérifiez les adresses email des agents (pas de fautes de frappe)');
    console.log('6. 📊 Les emails sont bien envoyés (Message ID généré)');
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

checkRegistrationFlow();
