require('dotenv').config();
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Charger les variables d'environnement comme dans server.js
try {
  require('dotenv').config({ path: path.join(__dirname, '.env'), override: true });
  require('dotenv').config({ path: path.join(__dirname, 'web/.env'), override: false });
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_PROJECT_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
} catch { }

// Sanitizer les variables comme dans server.js
const supabaseUrlRaw = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseUrl = typeof supabaseUrlRaw === 'string'
  ? supabaseUrlRaw.trim().replace(/\/+$/, '')
  : '';
const supabaseKeyRaw = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY
  || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const supabaseKey = typeof supabaseKeyRaw === 'string' ? supabaseKeyRaw.trim() : '';

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('🔍 DEBUG DU FLOW D INSCRIPTION AGENT');
console.log('='.repeat(80));

async function debugRegisterFlow() {
  try {
    // 1. Vérifier la configuration email
    console.log('\n📧 1. CONFIGURATION EMAIL');
    console.log('-'.repeat(50));
    console.log(`EMAIL_USER: ${process.env.EMAIL_USER || '❌ NON DÉFINI'}`);
    console.log(`EMAIL_PASS: ${process.env.EMAIL_PASS ? '✅ DÉFINI' : '❌ NON DÉFINI'}`);
    console.log(`SEND_VERIFICATION_EMAIL: ${process.env.SEND_VERIFICATION_EMAIL || 'true (défaut)'}`);
    console.log(`NODE_ENV: ${process.env.NODE_ENV || 'development'}`);

    // 2. Simuler l'inscription d'un agent
    console.log('\n👤 2. SIMULATION INSCRIPTION AGENT');
    console.log('-'.repeat(50));
    
    const testAgent = {
      email: 'test.agent.' + Date.now() + '@example.com',
      password: 'test123456',
      name: 'Agent Test Debug',
      role: 'agent',
      phone: '+22912345678'
    };

    console.log(`📝 Création agent test: ${testAgent.email}`);

    // Vérifier si l'email existe déjà
    const { data: existingUser, error: checkError } = await supabase
      .from('users')
      .select('id')
      .eq('email', testAgent.email)
      .single();

    if (existingUser) {
      console.log('⚠️  Email de test existe déjà, suppression...');
      await supabase
        .from('users')
        .delete()
        .eq('email', testAgent.email);
    }

    // 3. Analyser la logique du serveur (lignes 3544-3556 de server.js)
    console.log('\n🔍 3. ANALYSE DE LA LOGIQUE SERVEUR');
    console.log('-'.repeat(50));
    
    const role_db = testAgent.role === 'supervisor' ? 'superviseur' : testAgent.role;
    console.log(`📋 Rôle normalisé: ${testAgent.role} -> ${role_db}`);
    
    const superAdmin = 'syebadokpo@gmail.com';
    const recipient = (role_db === 'admin') ? superAdmin : testAgent.email;
    console.log(`📧 Destinataire calculé: ${recipient}`);
    console.log(`🎯 Logique: ${role_db === 'admin' ? 'Admin -> Super Admin' : 'Agent -> Lui-même'}`);

    // 4. Créer l'utilisateur dans la base
    console.log('\n💾 4. CRÉATION UTILISATEUR EN BASE');
    console.log('-'.repeat(50));
    
    const bcrypt = require('bcrypt');
    const passwordHash = await bcrypt.hash(testAgent.password, 10);
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    console.log(`🔢 Code généré: ${verificationCode}`);
    console.log(`⏰ Expiration: ${verificationExpires.toISOString()}`);

    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert([{
        email: testAgent.email,
        password_hash: passwordHash,
        name: testAgent.name,
        role: role_db,
        phone: testAgent.phone,
        is_verified: false,
        verification_code: verificationCode,
        verification_expires: verificationExpires.toISOString()
      }])
      .select()
      .single();

    if (insertError) {
      console.error('❌ Erreur insertion:', insertError.message);
      return;
    }

    console.log('✅ Utilisateur créé en base avec ID:', newUser.id);

    // 5. Tester l'envoi d'email
    console.log('\n📧 5. TEST ENVOI EMAIL');
    console.log('-'.repeat(50));
    
    if ((process.env.SEND_VERIFICATION_EMAIL || 'true').toLowerCase() === 'true') {
      try {
        // Importer la fonction d'envoi depuis server.js
        const nodemailer = require('nodemailer');
        
        // Configuration du transporteur (comme dans server.js)
        const transporter = nodemailer.createTransport({
          host: process.env.EMAIL_HOST || 'smtp.gmail.com',
          port: parseInt(process.env.EMAIL_PORT) || 587,
          secure: process.env.EMAIL_SECURE === 'true',
          auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
          },
          tls: {
            rejectUnauthorized: false
          }
        });

        const mailOptions = {
          from: `"CCRB" <${process.env.EMAIL_USER}>`,
          to: recipient,
          subject: 'Vérification de compte Presence CCR-B',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <div style="background: #f4f4f4; padding: 20px; text-align: center;">
                <h2 style="color: #333;">Vérification de compte</h2>
              </div>
              <div style="padding: 20px;">
                <p><strong>Nouveau compte:</strong> ${testAgent.email}</p>
                <p>Veuillez utiliser le code suivant pour vérifier votre compte :</p>
                <div style="background: #f8f9fa; border: 1px solid #ddd; padding: 15px; margin: 20px 0; text-align: center; font-size: 24px; letter-spacing: 5px; font-weight: bold; color: #007bff;">
                  ${verificationCode}
                </div>
                <p>Ce code est valable pendant 24 heures.</p>
                <p>Si vous n'avez pas demandé cette vérification, veuillez ignorer cet email.</p>
              </div>
              <div style="background: #f4f4f4; padding: 10px; text-align: center; font-size: 12px; color: #666;">
                <p>Cet email a été envoyé automatiquement, merci de ne pas y répondre.</p>
              </div>
            </div>
          `
        };

        console.log(`📤 Envoi d'email à: ${recipient}`);
        console.log(`📧 Sujet: Vérification de compte Presence CCR-B`);
        
        await transporter.sendMail(mailOptions);
        console.log('✅ Email envoyé avec succès à:', recipient);
        
        // 6. Vérifier l'état final
        console.log('\n🎯 6. ÉTAT FINAL');
        console.log('-'.repeat(50));
        console.log(`✅ Agent créé: ${testAgent.email}`);
        console.log(`📧 Email envoyé à: ${recipient}`);
        console.log(`🔢 Code de vérification: ${verificationCode}`);
        console.log(`📊 Statut: En attente de validation`);
        
        // Nettoyer le test
        console.log('\n🧹 NETTOYAGE');
        console.log('-'.repeat(50));
        await supabase
          .from('users')
          .delete()
          .eq('email', testAgent.email);
        console.log('✅ Utilisateur de test supprimé');
        
      } catch (emailError) {
        console.error('❌ Erreur envoi email:', emailError.message);
        console.error('Code d erreur:', emailError.code);
        
        // Nettoyer même en cas d'erreur
        await supabase
          .from('users')
          .delete()
          .eq('email', testAgent.email);
        console.log('✅ Utilisateur de test supprimé malgré l erreur');
      }
    } else {
      console.log('❌ Envoi email désactivé (SEND_VERIFICATION_EMAIL != true)');
    }

  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

debugRegisterFlow();
