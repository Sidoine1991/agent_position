// Script de diagnostic pour vérifier pourquoi certains agents n'ont pas de planifications dans le planning consolidé
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function diagnosticPlanningConsolide() {
    try {
        console.log('🔍 DIAGNOSTIC PLANNING CONSOLIDÉ');
        console.log('=====================================\n');
        
        // 1. Récupérer tous les agents PADIAP
        console.log('1️⃣ Récupération des agents PADIAP...');
        const { data: agents, error: agentsError } = await supabase
            .from('users')
            .select('*')
            .or('project_name.ilike.%PADIAP%,project_name.ilike.%PADAP%');
        
        if (agentsError) {
            console.error('❌ Erreur récupération agents:', agentsError);
            return;
        }
        
        console.log(`✅ ${agents.length} agents PADIAP trouvés`);
        
        // 2. Récupérer toutes les planifications pour une période récente
        console.log('\n2️⃣ Récupération des planifications récentes...');
        const today = new Date();
        const twoWeeksAgo = new Date(today.getTime() - 14 * 24 * 60 * 60 * 1000);
        const fromDate = twoWeeksAgo.toISOString().split('T')[0];
        const toDate = today.toISOString().split('T')[0];
        
        const { data: planifications, error: planifsError } = await supabase
            .from('planifications')
            .select('*')
            .gte('date', fromDate)
            .lte('date', toDate)
            .or('project_name.ilike.%PADIAP%,project_name.ilike.%PADAP%');
        
        if (planifsError) {
            console.error('❌ Erreur récupération planifications:', planifsError);
            return;
        }
        
        console.log(`✅ ${planifications.length} planifications trouvées pour la période ${fromDate} → ${toDate}`);
        
        // 3. Analyser quel agent a des planifications et lesquels n'en ont pas
        console.log('\n3️⃣ Analyse des planifications par agent...');
        
        const planifsByAgent = {};
        planifications.forEach(planif => {
            const userId = planif.user_id;
            if (!planifsByAgent[userId]) {
                planifsByAgent[userId] = [];
            }
            planifsByAgent[userId].push(planif);
        });
        
        console.log('\n📊 AGENTS AVEC PLANIFICATIONS:');
        let agentsAvecPlanifs = 0;
        agents.forEach(agent => {
            const agentPlanifs = planifsByAgent[agent.id] || [];
            if (agentPlanifs.length > 0) {
                agentsAvecPlanifs++;
                console.log(`  ✅ ${agent.name} (ID: ${agent.id}) - ${agentPlanifs.length} planifications`);
                agentPlanifs.forEach(planif => {
                    console.log(`    📅 ${planif.date} - ${planif.activity || planif.activity_description || 'N/A'}`);
                });
            }
        });
        
        console.log(`\n📊 AGENTS SANS PLANIFICATIONS:`);
        let agentsSansPlanifs = 0;
        agents.forEach(agent => {
            const agentPlanifs = planifsByAgent[agent.id] || [];
            if (agentPlanifs.length === 0) {
                agentsSansPlanifs++;
                console.log(`  ❌ ${agent.name} (ID: ${agent.id}) - ${agent.email}`);
            }
        });
        
        // 4. Vérifier les problèmes potentiels
        console.log('\n4️⃣ Vérification des problèmes potentiels...');
        
        // Vérifier les user_id null ou invalides
        const invalidPlanifs = planifications.filter(p => !p.user_id);
        if (invalidPlanifs.length > 0) {
            console.log(`⚠️  ${invalidPlanifs.length} planifications avec user_id null/invalid`);
        }
        
        // Vérifier les dates invalides
        const invalidDates = planifications.filter(p => !p.date);
        if (invalidDates.length > 0) {
            console.log(`⚠️  ${invalidDates.length} planifications avec date null/invalid`);
        }
        
        // Vérifier les projets qui ne correspondent pas
        const projectMismatch = planifications.filter(p => {
            const agent = agents.find(a => a.id === p.user_id);
            return agent && !agent.project_name?.toLowerCase().includes('padiap');
        });
        if (projectMismatch.length > 0) {
            console.log(`⚠️  ${projectMismatch.length} planifications avec projet ne correspondant pas à PADIAP`);
        }
        
        // 5. Résumé
        console.log('\n📋 RÉSUMÉ:');
        console.log(`  • Total agents PADIAP: ${agents.length}`);
        console.log(`  • Agents avec planifications: ${agentsAvecPlanifs}`);
        console.log(`  • Agents sans planifications: ${agentsSansPlanifs}`);
        console.log(`  • Total planifications: ${planifications.length}`);
        console.log(`  • Période analysée: ${fromDate} → ${toDate}`);
        
        if (agentsSansPlanifs > 0) {
            console.log('\n🔧 RECOMMANDATIONS:');
            console.log('  1. Vérifier que les agents sans planifications ont bien créé des planifications');
            console.log('  2. Vérifier les dates de planifications (période correcte)');
            console.log('  3. Vérifier que les user_id sont corrects dans la table planifications');
            console.log('  4. Vérifier que les project_name correspondent bien');
        }
        
    } catch (error) {
        console.error('❌ Erreur inattendue:', error);
    }
}

// Exécuter le diagnostic
diagnosticPlanningConsolide();
