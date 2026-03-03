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

console.log('📊 RAPPORT COMPLET DES AGENTS PADIAP');
console.log('='.repeat(80));
console.log('État des inscriptions et validations au', new Date().toLocaleDateString('fr-FR'));
console.log('='.repeat(80));

console.log(`🔗 URL Supabase: ${supabaseUrl}`);
console.log(`🔑 Clé disponible: ${supabaseKey ? '✅ Oui' : '❌ Non'}`);

async function generatePadiapReport() {
  try {
    // 1. Récupérer tous les utilisateurs
    console.log('\n📋 Récupération des utilisateurs...');
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (usersError) {
      console.error('❌ Erreur récupération utilisateurs:', usersError.message);
      return;
    }
    
    console.log(`✅ ${users.length} utilisateurs trouvés`);
    
    // 2. Filtrer les agents PADIAP
    console.log('\n🔍 Filtrage des agents PADIAP...');
    
    const padiapAgents = users.filter(user => {
      // Critères pour identifier les agents PADIAP
      const isAgent = user.role && user.role.toLowerCase() === 'agent';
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
    
    // 3. Analyser l'état de validation
    console.log('\n📊 Analyse des états de validation...');
    
    const validatedAgents = padiapAgents.filter(agent => agent.is_verified === true);
    const nonValidatedAgents = padiapAgents.filter(agent => agent.is_verified !== true);
    
    console.log(`✅ ${validatedAgents.length} agents avec inscription validée`);
    console.log(`⏳ ${nonValidatedAgents.length} agents en attente de validation`);
    
    // 4. Récupérer les présences pour analyse complémentaire
    console.log('\n📅 Récupération des données de présence...');
    
    const { data: presences, error: presencesError } = await supabase
      .from('presences')
      .select('*')
      .in('user_id', padiapAgents.map(agent => agent.id));
    
    if (presencesError) {
      console.warn('⚠️  Erreur récupération présences:', presencesError.message);
    } else {
      console.log(`✅ ${presences.length} enregistrements de présence trouvés`);
    }
    
    // 5. Récupérer les validations de présence
    const { data: validations, error: validationsError } = await supabase
      .from('presence_validations')
      .select('*')
      .in('presence_id', presences ? presences.map(p => p.id) : []);
    
    if (validationsError) {
      console.warn('⚠️  Erreur récupération validations:', validationsError.message);
    } else {
      console.log(`✅ ${validations.length} validations de présence trouvées`);
    }
    
    // 6. Générer le rapport détaillé
    console.log('\n📝 Génération du rapport détaillé...');
    
    const rapport = {
      date_rapport: new Date().toISOString(),
      projet: 'PADIAP',
      statistiques_generales: {
        total_agents_padiap: padiapAgents.length,
        agents_valides: validatedAgents.length,
        agents_en_attente: nonValidatedAgents.length,
        taux_validation: padiapAgents.length > 0 ? ((validatedAgents.length / padiapAgents.length) * 100).toFixed(1) : 0
      },
      details_agents: padiapAgents.map(agent => {
        // Calculer les statistiques de présence pour cet agent
        const agentPresences = presences ? presences.filter(p => p.user_id === agent.id) : [];
        const agentValidations = validations ? validations.filter(v => 
          agentPresences.some(p => p.id === v.presence_id)
        ) : [];
        
        const totalPresences = agentPresences.length;
        const validatedPresences = agentValidations.length;
        const tauxValidationPresence = totalPresences > 0 ? ((validatedPresences / totalPresences) * 100).toFixed(1) : 0;
        
        return {
          id: agent.id,
          nom: agent.name || 'N/A',
          email: agent.email || 'N/A',
          telephone: agent.phone || 'N/A',
          role: agent.role || 'N/A',
          projet: agent.project_name || 'N/A',
          departement: agent.departement || 'N/A',
          commune: agent.commune || 'N/A',
          village: agent.village || 'N/A',
          inscription_validee: agent.is_verified || false,
          code_verification: agent.verification_code || 'N/A',
          date_inscription: agent.created_at ? new Date(agent.created_at).toLocaleDateString('fr-FR') : 'N/A',
          date_expiration_code: agent.verification_expires ? new Date(agent.verification_expires).toLocaleDateString('fr-FR') : 'N/A',
          statistiques_presence: {
            total_presences: totalPresences,
            presences_validees: validatedPresences,
            taux_validation_presence: `${tauxValidationPresence}%`,
            premiere_presence: agentPresences.length > 0 ? new Date(Math.min(...agentPresences.map(p => new Date(p.start_time)))).toLocaleDateString('fr-FR') : 'N/A',
            derniere_presence: agentPresences.length > 0 ? new Date(Math.max(...agentPresences.map(p => new Date(p.start_time)))).toLocaleDateString('fr-FR') : 'N/A'
          },
          superviseur: agent.supervisor_id || 'N/A',
          coordonnees_gps: {
            latitude: agent.reference_lat || 'N/A',
            longitude: agent.reference_lon || 'N/A',
            rayon_tolerance: agent.tolerance_radius_meters || 'N/A'
          }
        };
      }),
      resume_par_statut: {
        agents_complets_inscrits: validatedAgents.map(agent => ({
          nom: agent.name,
          email: agent.email,
          date_validation: agent.created_at,
          projet: agent.project_name
        })),
        agents_en_attente_validation: nonValidatedAgents.map(agent => ({
          nom: agent.name,
          email: agent.email,
          date_inscription: agent.created_at,
          code_envoye: agent.verification_code ? 'Oui' : 'Non',
          projet: agent.project_name
        }))
      }
    };
    
    // 7. Afficher le rapport dans la console
    console.log('\n' + '='.repeat(80));
    console.log('📊 RÉSUMÉ DU RAPPORT PADIAP');
    console.log('='.repeat(80));
    
    console.log(`\n🎯 STATISTIQUES GÉNÉRALES:`);
    console.log(`├── Agents PADIAP totaux: ${rapport.statistiques_generales.total_agents_padiap}`);
    console.log(`├── Inscriptions validées: ${rapport.statistiques_generales.agents_valides}`);
    console.log(`├── En attente de validation: ${rapport.statistiques_generales.agents_en_attente}`);
    console.log(`└── Taux de validation: ${rapport.statistiques_generales.taux_validation}%`);
    
    console.log(`\n✅ AGENTS AVEC INSCRIPTION VALIDÉE (${validatedAgents.length}):`);
    if (validatedAgents.length > 0) {
      validatedAgents.forEach((agent, index) => {
        console.log(`${(index + 1).toString().padStart(2, ' ')}. ${agent.name || 'N/A'} - ${agent.email || 'N/A'}`);
        console.log(`   📧 Email: ${agent.email || 'N/A'}`);
        console.log(`   📱 Téléphone: ${agent.phone || 'N/A'}`);
        console.log(`   🏢 Projet: ${agent.project_name || 'N/A'}`);
        console.log(`   📍 Localisation: ${agent.commune || 'N/A'}, ${agent.departement || 'N/A'}`);
        console.log(`   📅 Inscription: ${agent.created_at ? new Date(agent.created_at).toLocaleDateString('fr-FR') : 'N/A'}`);
        console.log('');
      });
    } else {
      console.log('   Aucun agent avec inscription validée trouvée');
    }
    
    console.log(`\n⏳ AGENTS EN ATTENTE DE VALIDATION (${nonValidatedAgents.length}):`);
    if (nonValidatedAgents.length > 0) {
      nonValidatedAgents.forEach((agent, index) => {
        console.log(`${(index + 1).toString().padStart(2, ' ')}. ${agent.name || 'N/A'} - ${agent.email || 'N/A'}`);
        console.log(`   📧 Email: ${agent.email || 'N/A'}`);
        console.log(`   📱 Téléphone: ${agent.phone || 'N/A'}`);
        console.log(`   🔢 Code envoyé: ${agent.verification_code || 'Non'}`);
        console.log(`   ⏰ Expiration: ${agent.verification_expires ? new Date(agent.verification_expires).toLocaleDateString('fr-FR') : 'N/A'}`);
        console.log(`   🏢 Projet: ${agent.project_name || 'N/A'}`);
        console.log(`   📍 Localisation: ${agent.commune || 'N/A'}, ${agent.departement || 'N/A'}`);
        console.log(`   📅 Inscription: ${agent.created_at ? new Date(agent.created_at).toLocaleDateString('fr-FR') : 'N/A'}`);
        console.log('');
      });
    } else {
      console.log('   Aucun agent en attente de validation');
    }
    
    // 8. Sauvegarder le rapport en fichier JSON
    const rapportFilePath = `rapport_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}.json`;
    await require('fs').promises.writeFile(rapportFilePath, JSON.stringify(rapport, null, 2));
    
    console.log(`\n💾 Rapport détaillé sauvegardé dans: ${rapportFilePath}`);
    
    // 9. Générer un rapport CSV pour Excel
    const csvHeader = 'ID,Nom,Email,Telephone,Role,Projet,Departement,Commune,Village,Inscription Validee,Code Verification,Date Inscription,Date Expiration,Total Presences,Presences Validees,Taux Validation Presence,Superviseur,Latitude,Longitude,Rayon Tolerance\n';
    
    const csvData = rapport.details_agents.map(agent => {
      return [
        agent.id,
        `"${agent.nom}"`,
        `"${agent.email}"`,
        `"${agent.telephone}"`,
        `"${agent.role}"`,
        `"${agent.projet}"`,
        `"${agent.departement}"`,
        `"${agent.commune}"`,
        `"${agent.village}"`,
        agent.inscription_validee,
        `"${agent.code_verification}"`,
        `"${agent.date_inscription}"`,
        `"${agent.date_expiration_code}"`,
        agent.statistiques_presence.total_presences,
        agent.statistiques_presence.presences_validees,
        `"${agent.statistiques_presence.taux_validation_presence}"`,
        `"${agent.superviseur}"`,
        agent.coordonnees_gps.latitude,
        agent.coordonnees_gps.longitude,
        agent.coordonnees_gps.rayon_tolerance
      ].join(',');
    }).join('\n');
    
    const csvContent = csvHeader + csvData;
    const csvFilePath = `rapport_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}.csv`;
    await require('fs').promises.writeFile(csvFilePath, csvContent, 'utf8');
    
    console.log(`📊 Rapport CSV sauvegardé dans: ${csvFilePath}`);
    
    console.log('\n' + '='.repeat(80));
    console.log('🎉 RAPPORT PADIAP TERMINÉ AVEC SUCCÈS');
    console.log('='.repeat(80));
    
    return rapport;
    
  } catch (error) {
    console.error('❌ Erreur génération rapport:', error.message);
    throw error;
  }
}

// Exécuter le rapport
generatePadiapReport().catch(console.error);
