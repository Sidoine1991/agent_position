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

console.log('🔍 VÉRIFICATION DES AGENTS MANQUANTS PADIAP');
console.log('='.repeat(80));
console.log('Recherche des 26 agents attendus vs agents inscrits');
console.log('='.repeat(80));

async function verifierAgentsManquants() {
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
      console.log('✅ Djossou Fulbert trouvé:');
      console.log(`   👤 Nom: ${djossouFulbert.name}`);
      console.log(`   📧 Email: ${djossouFulbert.email}`);
      console.log(`   🎭 Rôle: ${djossouFulbert.role}`);
      console.log(`   ✅ Validé: ${djossouFulbert.is_verified ? 'Oui' : 'Non'}`);
      console.log(`   📅 Inscription: ${djossouFulbert.created_at ? new Date(djossouFulbert.created_at).toLocaleDateString('fr-FR') : 'N/A'}`);
    } else {
      console.log('❌ Djossou Fulbert non trouvé dans la base');
    }
    
    // 3. Filtrer les agents PADIAP (incluant superviseurs)
    console.log('\n🔍 Filtrage des agents PADIAP...');
    
    const padiapAgents = users.filter(user => {
      const isAgent = user.role && (user.role.toLowerCase() === 'agent' || user.role.toLowerCase() === 'supervisor' || user.role.toLowerCase() === 'admin');
      const hasPadiap = 
        (user.project_name && user.project_name.toLowerCase().includes('padiap')) ||
        (user.departement && user.departement.toLowerCase().includes('padiap')) ||
        (user.commune && user.commune.toLowerCase().includes('padiap')) ||
        (user.village && user.village.toLowerCase().includes('padiap')) ||
        (user.name && user.name.toLowerCase().includes('padiap')) ||
        (user.email && user.email.toLowerCase().includes('padiap'));
      
      return isAgent && hasPadiap;
    });
    
    console.log(`✅ ${padiapAgents.length} agents PADIAP identifiés`);
    
    // 4. Analyser les rôles
    const superviseurs = padiapAgents.filter(agent => 
      agent.role && (agent.role.toLowerCase() === 'supervisor' || agent.role.toLowerCase() === 'admin')
    );
    const agents = padiapAgents.filter(agent => 
      agent.role && agent.role.toLowerCase() === 'agent'
    );
    
    console.log(`👥 Agents: ${agents.length}`);
    console.log(`👨‍💼 Superviseurs: ${superviseurs.length}`);
    console.log(`📊 Total PADIAP: ${padiapAgents.length}`);
    
    // 5. Calculer les agents manquants
    const totalAttendus = 26;
    const manquants = totalAttendus - padiapAgents.length;
    
    console.log('\n📊 BILAN DES INSCRIPTIONS:');
    console.log(`├── Agents attendus: ${totalAttendus}`);
    console.log(`├── Agents inscrits: ${padiapAgents.length}`);
    console.log(`├── Agents manquants: ${manquants}`);
    console.log(`└── Taux de couverture: ${((padiapAgents.length / totalAttendus) * 100).toFixed(1)}%`);
    
    // 6. Détail des agents PADIAP
    console.log('\n📋 DÉTAIL DES AGENTS PADIAP INSCRITS:');
    
    if (superviseurs.length > 0) {
      console.log('\n👨‍💼 SUPERVISEURS:');
      superviseurs.forEach((supervisor, index) => {
        console.log(`${(index + 1).toString().padStart(2, ' ')}. ${supervisor.name || 'N/A'} - ${supervisor.email || 'N/A'}`);
        console.log(`   🎭 Rôle: ${supervisor.role}`);
        console.log(`   ✅ Validé: ${supervisor.is_verified ? 'Oui' : 'Non'}`);
        console.log(`   📅 Inscription: ${supervisor.created_at ? new Date(supervisor.created_at).toLocaleDateString('fr-FR') : 'N/A'}`);
        console.log('');
      });
    }
    
    if (agents.length > 0) {
      console.log('\n👥 AGENTS:');
      agents.forEach((agent, index) => {
        console.log(`${(index + 1).toString().padStart(2, ' ')}. ${agent.name || 'N/A'} - ${agent.email || 'N/A'}`);
        console.log(`   🎭 Rôle: ${agent.role}`);
        console.log(`   ✅ Validé: ${agent.is_verified ? 'Oui' : 'Non'}`);
        console.log(`   📅 Inscription: ${agent.created_at ? new Date(agent.created_at).toLocaleDateString('fr-FR') : 'N/A'}`);
        console.log('');
      });
    }
    
    // 7. Générer un rapport détaillé
    const rapport = {
      date_verification: new Date().toISOString(),
      projet: 'PADIAP',
      statistiques: {
        total_attendus: totalAttendus,
        total_inscrits: padiapAgents.length,
        superviseurs_inscrits: superviseurs.length,
        agents_inscrits: agents.length,
        agents_manquants: manquants,
        taux_couverture: ((padiapAgents.length / totalAttendus) * 100).toFixed(1)
      },
      djossou_fulbert: djossouFulbert ? {
        trouve: true,
        nom: djossouFulbert.name,
        email: djossouFulbert.email,
        role: djossouFulbert.role,
        valide: djossouFulbert.is_verified,
        date_inscription: djossouFulbert.created_at
      } : {
        trouve: false
      },
      superviseurs: superviseurs.map(sup => ({
        nom: sup.name,
        email: sup.email,
        role: sup.role,
        valide: sup.is_verified,
        date_inscription: sup.created_at,
        projet: sup.project_name
      })),
      agents: agents.map(agent => ({
        nom: agent.name,
        email: agent.email,
        role: agent.role,
        valide: agent.is_verified,
        date_inscription: agent.created_at,
        projet: agent.project_name
      })),
      recommandations: []
    };
    
    // 8. Générer des recommandations
    if (manquants > 0) {
      rapport.recommandations.push(`Il manque ${manquants} agents sur les ${totalAttendus} attendus`);
      rapport.recommandations.push('Organiser une campagne d\'inscription pour les agents manquants');
    }
    
    if (superviseurs.length < 2) {
      rapport.recommandations.push(`Il manque ${2 - superviseurs.length} superviseur(s) sur les 2 attendus`);
    }
    
    const nonValides = padiapAgents.filter(agent => !agent.is_verified);
    if (nonValides.length > 0) {
      rapport.recommandations.push(`${nonValides.length} agents ont besoin de validation de leur inscription`);
    }
    
    // 9. Sauvegarder le rapport
    const rapportFileName = `verification_agents_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}.json`;
    await require('fs').promises.writeFile(rapportFileName, JSON.stringify(rapport, null, 2));
    
    console.log(`\n💾 Rapport détaillé sauvegardé dans: ${rapportFileName}`);
    
    // 10. Afficher les recommandations
    if (rapport.recommandations.length > 0) {
      console.log('\n💡 RECOMMANDATIONS:');
      rapport.recommandations.forEach((rec, index) => {
        console.log(`${(index + 1).toString().padStart(2, ' ')}. ${rec}`);
      });
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('🎉 VÉRIFICATION TERMINÉE');
    console.log('='.repeat(80));
    
    return rapport;
    
  } catch (error) {
    console.error('❌ Erreur vérification:', error.message);
    throw error;
  }
}

// Exécuter la vérification
verifierAgentsManquants().catch(console.error);
