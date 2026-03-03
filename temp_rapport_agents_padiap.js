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

console.log('📊 RAPPORT COMPLET DES AGENTS PADIAP');
console.log('='.repeat(80));
console.log('État des inscriptions et validations');
console.log('='.repeat(80));

console.log(`🔗 URL Supabase: ${supabaseUrl}`);
console.log(`🔑 Clé disponible: ${supabaseKey ? '✅ Oui' : '❌ Non'}`);

const supabase = createClient(supabaseUrl, supabaseKey);

async function rapportAgentsPADIAP() {
  try {
    // 1. Récupérer tous les agents (avec recherche PADIAP optionnelle)
    console.log('\n🔍 1. RECHERCHE DES AGENTS...');
    console.log('-'.repeat(50));
    
    // D'abord chercher spécifiquement PADIAP
    const { data: padiapUsers, error: padiapError } = await supabase
      .from('users')
      .select('*')
      .or('name.ilike.%PADIAP%,email.ilike.%padiap%,departement.ilike.%PADIAP%,commune.ilike.%PADIAP%')
      .order('created_at', { ascending: false });
    
    // Puis tous les agents pour comparaison
    const { data: allAgents, error: agentsError } = await supabase
      .from('users')
      .select('*')
      .eq('role', 'agent')
      .order('created_at', { ascending: false });
    
    if (padiapError || agentsError) {
      console.error('❌ Erreur récupération utilisateurs:', padiapError?.message || agentsError?.message);
      return;
    }
    
    const allUsers = padiapUsers.length > 0 ? padiapUsers : allAgents;
    const isPadiapSearch = padiapUsers.length > 0;
    
    if (!allUsers || allUsers.length === 0) {
      console.log('� Aucun agent trouvé dans la base de données');
      return;
    }
    
    console.log(`📊 ${allUsers.length} agent(s) trouvé(s) ${isPadiapSearch ? 'PADIAP' : 'au total'}`);
    
    if (isPadiapSearch && padiapUsers.length > 0) {
      console.log(`✅ Recherche PADIAP: ${padiapUsers.length} agent(s) trouvé(s)`);
    } else if (padiapUsers.length === 0) {
      console.log(`⚠️  Aucun agent PADIAP trouvé, affichage de tous les agents (${allAgents.length})`);
    }
    
    // 2. Analyser l'état de validation
    console.log('\n📈 2. ANALYSE DES ÉTATS DE VALIDATION');
    console.log('-'.repeat(50));
    
    const verified = allUsers.filter(u => u.is_verified === true);
    const unverified = allUsers.filter(u => u.is_verified === false);
    const withCode = allUsers.filter(u => u.verification_code !== null);
    const expiredCodes = allUsers.filter(u => {
      if (!u.verification_expires) return false;
      return new Date(u.verification_expires) < new Date();
    });
    
    console.log(`✅ Agents vérifiés (complètement inscrits): ${verified.length}`);
    console.log(`⏳ Agents en attente de validation: ${unverified.length}`);
    console.log(`🔢 Avec code de vérification généré: ${withCode.length}`);
    console.log(`⏰ Codes expirés: ${expiredCodes.length}`);
    
    // 3. Détail des agents vérifiés
    console.log('\n✅ 3. AGENTS VÉRIFIÉS (INSCRIPTION COMPLÈTE)');
    console.log('-'.repeat(50));
    
    if (verified.length > 0) {
      verified.forEach((agent, index) => {
        console.log(`\n   ${index + 1}. 📋 ${agent.name}`);
        console.log(`      📧 Email: ${agent.email}`);
        console.log(`      📱 Téléphone: ${agent.phone || 'Non renseigné'}`);
        console.log(`      🏢 Département: ${agent.departement || 'Non renseigné'}`);
        console.log(`      🌍 Commune: ${agent.commune || 'Non renseigné'}`);
        console.log(`      📅 Date d\'inscription: ${new Date(agent.created_at).toLocaleDateString('fr-FR')} à ${new Date(agent.created_at).toLocaleTimeString('fr-FR')}`);
        console.log(`      🎭 Rôle: ${agent.role}`);
        console.log(`      ✅ Statut: Compte activé et fonctionnel`);
      });
    } else {
      console.log('📭 Aucun agent PADIAP complètement vérifié');
    }
    
    // 4. Détail des agents en attente
    console.log('\n⏳ 4. AGENTS EN ATTENTE DE VALIDATION');
    console.log('-'.repeat(50));
    
    if (unverified.length > 0) {
      unverified.forEach((agent, index) => {
        const hasCode = agent.verification_code !== null;
        const isExpired = agent.verification_expires ? new Date(agent.verification_expires) < new Date() : false;
        const daysSinceCreation = Math.floor((new Date() - new Date(agent.created_at)) / (1000 * 60 * 60 * 24));
        
        console.log(`\n   ${index + 1}. 📝 ${agent.name}`);
        console.log(`      📧 Email: ${agent.email}`);
        console.log(`      📱 Téléphone: ${agent.phone || 'Non renseigné'}`);
        console.log(`      🏢 Département: ${agent.departement || 'Non renseigné'}`);
        console.log(`      🌍 Commune: ${agent.commune || 'Non renseigné'}`);
        console.log(`      📅 Date d\'inscription: ${new Date(agent.created_at).toLocaleDateString('fr-FR')} à ${new Date(agent.created_at).toLocaleTimeString('fr-FR')}`);
        console.log(`      ⏰ Jours depuis inscription: ${daysSinceCreation}`);
        console.log(`      🔢 Code généré: ${hasCode ? '✅ Oui' : '❌ Non'}`);
        if (hasCode) {
          console.log(`      🔢 Code: ${agent.verification_code}`);
          console.log(`      ⏰ Expire le: ${new Date(agent.verification_expires).toLocaleDateString('fr-FR')} à ${new Date(agent.verification_expires).toLocaleTimeString('fr-FR')}`);
          console.log(`      📊 Statut code: ${isExpired ? '⏰ Expiré' : '✅ Valide'}`);
        }
        console.log(`      🎯 Action requise: ${isExpired ? '🔄 Renvoyer le code' : '📧 Attendre validation ou renvoyer'}`);
      });
    } else {
      console.log('✅ Tous les agents PADIAP sont vérifiés');
    }
    
    // 5. Statistiques et tendances
    console.log('\n📊 5. STATISTIQUES DÉTAILLÉES');
    console.log('-'.repeat(50));
    
    const totalAgents = allUsers.length;
    const verificationRate = totalAgents > 0 ? ((verified.length / totalAgents) * 100).toFixed(1) : 0;
    const pendingRate = totalAgents > 0 ? ((unverified.length / totalAgents) * 100).toFixed(1) : 0;
    
    console.log(`📈 Taux de verification: ${verificationRate}%`);
    console.log(`⏳ Taux d\'attente: ${pendingRate}%`);
    
    // Analyse par date
    const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const lastMonth = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    const recentWeek = allUsers.filter(u => new Date(u.created_at) >= lastWeek);
    const recentMonth = allUsers.filter(u => new Date(u.created_at) >= lastMonth);
    
    console.log(`📅 Inscrits cette semaine: ${recentWeek.length}`);
    console.log(`📅 Inscrits ce mois: ${recentMonth.length}`);
    
    // 6. Actions recommandées
    console.log('\n🎯 6. ACTIONS RECOMMANDÉES');
    console.log('-'.repeat(50));
    
    if (expiredCodes.length > 0) {
      console.log(`🔄 ${expiredCodes.length} code(s) expiré(s) - Renvoyer les codes`);
      console.log('   Commande: node temp_resend_expired_codes.js');
    }
    
    if (unverified.length > 0) {
      console.log(`📧 ${unverified.length} agent(s) en attente - Contacter pour suivi`);
      console.log('   Options: Appel téléphonique ou email de rappel');
    }
    
    if (verificationRate < 50) {
      console.log('⚠️  Taux de verification faible - Vérifier le système email');
    }
    
    // 7. Export des données
    console.log('\n📋 7. RÉSUMÉ POUR EXPORT');
    console.log('-'.repeat(50));
    
    console.log('\n📊 TABLEAU RÉCAPITULATIF:');
    console.log('| Nom | Email | Téléphone | Statut | Date inscription | Action |');
    console.log('|-----|-------|-----------|--------|------------------|--------|');
    
    allUsers.forEach(agent => {
      const status = agent.is_verified ? '✅ Vérifié' : '⏳ En attente';
      const date = new Date(agent.created_at).toLocaleDateString('fr-FR');
      const action = agent.is_verified ? '✅ Aucune' : '📧 Rappel';
      
      console.log(`| ${agent.name} | ${agent.email} | ${agent.phone || 'N/A'} | ${status} | ${date} | ${action} |`);
    });
    
    console.log('\n✅ RAPPORT TERMINÉ');
    
  } catch (error) {
    console.error('❌ Erreur générale:', error.message);
  }
}

rapportAgentsPADIAP();
