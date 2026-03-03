require('dotenv').config();
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Charger les variables d'environnement
try {
  require('dotenv').config({ path: path.join(__dirname, '.env'), override: true });
  require('dotenv').config({ path: path.join(__dirname, 'web/.env'), override: false });
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_PROJECT_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
} catch { }

const supabaseUrlRaw = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseUrl = typeof supabaseUrlRaw === 'string'
  ? supabaseUrlRaw.trim().replace(/\/+$/, '')
  : '';
const supabaseKeyRaw = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY
  || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const supabaseKey = typeof supabaseKeyRaw === 'string' ? supabaseKeyRaw.trim() : '';

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('🔍 ANALYSE DÉTAILLÉE DU TAUX DE VALIDATION PADIAP');
console.log('='.repeat(80));
console.log('Analyse selon la structure: 26 conseillers (2 superviseurs + 24 agents)');
console.log('='.repeat(80));

async function analyserTauxValidation() {
  try {
    // 1. Récupérer tous les utilisateurs
    console.log('📋 Récupération de tous les utilisateurs...');
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (usersError) {
      console.error('❌ Erreur récupération utilisateurs:', usersError.message);
      return;
    }
    
    console.log(`✅ ${users.length} utilisateurs trouvés dans la base`);
    
    // 2. Identifier Djossou Fulbert (admin/superviseur)
    console.log('\n🔍 Recherche de Djossou Fulbert...');
    const djossouFulbert = users.find(user => 
      user.name && user.name.toLowerCase().includes('djossou') &&
      user.name.toLowerCase().includes('fulbert')
    );
    
    if (djossouFulbert) {
      console.log('✅ Djossou Fulbert trouvé (Admin/Superviseur):');
      console.log(`   👤 Nom: ${djossouFulbert.name}`);
      console.log(`   📧 Email: ${djossouFulbert.email}`);
      console.log(`   🎭 Rôle: ${djossouFulbert.role}`);
      console.log(`   ✅ Validé: ${djossouFulbert.is_verified ? 'Oui' : 'Non'}`);
    } else {
      console.log('❌ Djossou Fulbert non trouvé');
    }
    
    // 3. Filtrer les agents PADIAP selon les critères
    console.log('\n🔍 Filtrage des conseillers PADIAP...');
    
    const padiapUsers = users.filter(user => {
      // Critères pour identifier les conseillers PADIAP
      const isConseiller = user.role && (
        user.role.toLowerCase() === 'agent' || 
        user.role.toLowerCase() === 'supervisor' || 
        user.role.toLowerCase() === 'admin'
      );
      
      const hasPadiap = 
        (user.project_name && user.project_name.toLowerCase().includes('padiap')) ||
        (user.departement && user.departement.toLowerCase().includes('padiap')) ||
        (user.commune && user.commune.toLowerCase().includes('padiap')) ||
        (user.village && user.village.toLowerCase().includes('padiap')) ||
        (user.name && user.name.toLowerCase().includes('padiap')) ||
        (user.email && user.email.toLowerCase().includes('padiap'));
      
      return isConseiller && hasPadiap;
    });
    
    console.log(`✅ ${padiapUsers.length} conseillers PADIAP identifiés`);
    
    // 4. Catégoriser les conseillers
    const superviseurs = padiapUsers.filter(user => 
      user.role && (user.role.toLowerCase() === 'supervisor' || user.role.toLowerCase() === 'admin')
    );
    const agents = padiapUsers.filter(user => 
      user.role && user.role.toLowerCase() === 'agent'
    );
    
    console.log(`👨‍💼 Superviseurs: ${superviseurs.length}`);
    console.log(`👥 Agents: ${agents.length}`);
    console.log(`📊 Total conseillers: ${padiapUsers.length}`);
    
    // 5. Analyser les validations
    const superviseursValides = superviseurs.filter(sup => sup.is_verified === true);
    const agentsValides = agents.filter(agent => agent.is_verified === true);
    
    console.log('\n📊 ANALYSE DES VALIDATIONS:');
    console.log(`├── Superviseurs validés: ${superviseursValides.length}/${superviseurs.length}`);
    console.log(`├── Agents validés: ${agentsValides.length}/${agents.length}`);
    console.log(`└── Total validés: ${superviseursValides.length + agentsValides.length}/${padiapUsers.length}`);
    
    // 6. Calculer les taux selon la structure attendue
    const totalAttendus = 26; // 2 superviseurs + 24 agents
    const superviseursAttendus = 2;
    const agentsAttendus = 24;
    
    const tauxGlobal = ((superviseursValides.length + agentsValides.length) / totalAttendus) * 100;
    const tauxSuperviseurs = (superviseursValides.length / superviseursAttendus) * 100;
    const tauxAgents = (agentsValides.length / agentsAttendus) * 100;
    
    console.log('\n📈 TAUX DE VALIDATION (selon structure attendue):');
    console.log(`├── Taux global: ${tauxGlobal.toFixed(1)}% (${superviseursValides.length + agentsValides.length}/${totalAttendus})`);
    console.log(`├── Taux superviseurs: ${tauxSuperviseurs.toFixed(1)}% (${superviseursValides.length}/${superviseursAttendus})`);
    console.log(`└── Taux agents: ${tauxAgents.toFixed(1)}% (${agentsValides.length}/${agentsAttendus})`);
    
    // 7. Calculer les manquants
    const superviseursManquants = superviseursAttendus - superviseurs.length;
    const agentsManquants = agentsAttendus - agents.length;
    const totalManquants = totalAttendus - padiapUsers.length;
    
    console.log('\n❌ CONSEILLERS MANQUANTS:');
    console.log(`├── Superviseurs manquants: ${superviseursManquants}`);
    console.log(`├── Agents manquants: ${agentsManquants}`);
    console.log(`└── Total manquants: ${totalManquants}`);
    
    // 8. Détail des conseillers
    console.log('\n📋 DÉTAIL DES CONSEILLERS PADIAP:');
    
    if (superviseurs.length > 0) {
      console.log('\n👨‍💼 SUPERVISEURS:');
      superviseurs.forEach((supervisor, index) => {
        const statut = supervisor.is_verified ? '✅ Validé' : '⏳ En attente';
        console.log(`${(index + 1).toString().padStart(2, ' ')}. ${supervisor.name || 'N/A'} - ${statut}`);
        console.log(`   📧 ${supervisor.email || 'N/A'}`);
        console.log(`   📅 ${supervisor.created_at ? new Date(supervisor.created_at).toLocaleDateString('fr-FR') : 'N/A'}`);
        console.log('');
      });
    }
    
    if (agents.length > 0) {
      console.log('\n👥 AGENTS:');
      agents.forEach((agent, index) => {
        const statut = agent.is_verified ? '✅ Validé' : '⏳ En attente';
        console.log(`${(index + 1).toString().padStart(2, ' ')}. ${agent.name || 'N/A'} - ${statut}`);
        console.log(`   📧 ${agent.email || 'N/A'}`);
        console.log(`   📅 ${agent.created_at ? new Date(agent.created_at).toLocaleDateString('fr-FR') : 'N/A'}`);
        console.log('');
      });
    }
    
    // 9. Générer le rapport d'analyse
    const analyse = {
      date_analyse: new Date().toISOString(),
      projet: 'PADIAP',
      structure_attendue: {
        total_conseillers: totalAttendus,
        superviseurs: superviseursAttendus,
        agents: agentsAttendus
      },
      situation_actuelle: {
        total_inscrits: padiapUsers.length,
        superviseurs_inscrits: superviseurs.length,
        agents_inscrits: agents.length
      },
      validations: {
        superviseurs_valides: superviseursValides.length,
        agents_valides: agentsValides.length,
        total_valides: superviseursValides.length + agentsValides.length
      },
      taux_validation: {
        global: parseFloat(tauxGlobal.toFixed(1)),
        superviseurs: parseFloat(tauxSuperviseurs.toFixed(1)),
        agents: parseFloat(tauxAgents.toFixed(1))
      },
      manquants: {
        superviseurs_manquants: superviseursManquants,
        agents_manquants: agentsManquants,
        total_manquants: totalManquants
      },
      djossou_fulbert: djossouFulbert ? {
        nom: djossouFulbert.name,
        email: djossouFulbert.email,
        role: djossouFulbert.role,
        valide: djossouFulbert.is_verified,
        compte_comme_superviseur: true
      } : null,
      detail_superviseurs: superviseurs.map(sup => ({
        nom: sup.name,
        email: sup.email,
        role: sup.role,
        valide: sup.is_verified,
        date_inscription: sup.created_at
      })),
      detail_agents: agents.map(agent => ({
        nom: agent.name,
        email: agent.email,
        role: agent.role,
        valide: agent.is_verified,
        date_inscription: agent.created_at
      }))
    };
    
    // 10. Sauvegarder l'analyse
    const analyseFileName = `analyse_taux_validation_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}.json`;
    await require('fs').promises.writeFile(analyseFileName, JSON.stringify(analyse, null, 2));
    
    console.log(`\n💾 Analyse détaillée sauvegardée dans: ${analyseFileName}`);
    
    // 11. Recommandations
    console.log('\n💡 RECOMMANDATIONS:');
    
    if (superviseursManquants > 0) {
      console.log(`1. Recruter ${superviseursManquants} superviseur(s) manquant(s)`);
    }
    
    if (agentsManquants > 0) {
      console.log(`2. Recruter ${agentsManquants} agent(s) manquant(s)`);
    }
    
    const nonValides = padiapUsers.filter(user => !user.is_verified);
    if (nonValides.length > 0) {
      console.log(`3. Valider les ${nonValides.length} conseillers en attente de validation`);
    }
    
    if (tauxGlobal < 80) {
      console.log(`4. Taux de validation (${tauxGlobal.toFixed(1)}%) inférieur à 80% - Action requise`);
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('🎉 ANALYSE TERMINÉE');
    console.log('='.repeat(80));
    
    return analyse;
    
  } catch (error) {
    console.error('❌ Erreur analyse:', error.message);
    throw error;
  }
}

// Exécuter l'analyse
analyserTauxValidation().catch(console.error);
