// Script de diagnostic spécifique pour HOUNDETE Marc
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function diagnosticHoundeteMarc() {
    try {
        console.log('🔍 DIAGNOSTIC SPÉCIFIQUE: HOUNDETE Marc');
        console.log('========================================\n');
        
        // 1. Trouver HOUNDETE Marc dans la table users
        console.log('1️⃣ Recherche de HOUNDETE Marc dans la table users...');
        const { data: agents, error: agentsError } = await supabase
            .from('users')
            .select('*')
            .ilike('name', '%HOUNDETE%Marc%');
        
        if (agentsError) {
            console.error('❌ Erreur recherche agents:', agentsError);
            return;
        }
        
        console.log(`✅ ${agents.length} agent(s) trouvé(s) avec "HOUNDETE Marc":`);
        agents.forEach(agent => {
            console.log(`  📋 ID: ${agent.id}, Nom: "${agent.name}", Email: ${agent.email}, Projet: ${agent.project_name}`);
        });
        
        if (agents.length === 0) {
            console.log('❌ Aucun agent trouvé avec "HOUNDETE Marc"');
            return;
        }
        
        // 2. Vérifier les planifications pour chaque HOUNDETE Marc trouvé
        for (const agent of agents) {
            console.log(`\n2️⃣ Vérification des planifications pour ${agent.name} (ID: ${agent.id})...`);
            
            // Période récente (derniers 30 jours)
            const today = new Date();
            const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
            const fromDate = thirtyDaysAgo.toISOString().split('T')[0];
            const toDate = today.toISOString().split('T')[0];
            
            console.log(`   📅 Période analysée: ${fromDate} → ${toDate}`);
            
            // Rechercher par user_id
            const { data: planifsByUserId, error: planifsError1 } = await supabase
                .from('planifications')
                .select('*')
                .eq('user_id', agent.id)
                .gte('date', fromDate)
                .lte('date', toDate);
            
            if (planifsError1) {
                console.error(`   ❌ Erreur recherche par user_id:`, planifsError1);
            } else {
                console.log(`   ✅ ${planifsByUserId.length} planifications trouvées par user_id ${agent.id}:`);
                planifsByUserId.forEach(planif => {
                    console.log(`      📅 ${planif.date} - ${planif.activity || planif.activity_description || 'N/A'} - Projet: ${planif.project_name || 'N/A'}`);
                });
            }
            
            // Rechercher aussi par email (au cas où)
            const { data: planifsByEmail, error: planifsError2 } = await supabase
                .from('planifications')
                .select('*')
                .eq('email', agent.email)
                .gte('date', fromDate)
                .lte('date', toDate);
            
            if (planifsError2) {
                console.error(`   ❌ Erreur recherche par email:`, planifsError2);
            } else {
                if (planifsByEmail.length > 0) {
                    console.log(`   ⚠️ ${planifsByEmail.length} planifications trouvées par email ${agent.email} (user_id peut être incorrect):`);
                    planifsByEmail.forEach(planif => {
                        console.log(`      📅 ${planif.date} - user_id: ${planif.user_id} - ${planif.activity || planif.activity_description || 'N/A'}`);
                    });
                }
            }
            
            // Vérifier s'il y a des planifications avec un user_id différent mais le même email
            const { data: allPlanifsForEmail, error: allPlanifsError } = await supabase
                .from('planifications')
                .select('*')
                .eq('email', agent.email);
            
            if (!allPlanifsError && allPlanifsForEmail.length > 0) {
                console.log(`   📊 Toutes les planifications pour cet email (${allPlanifsForEmail.length}):`);
                const userIds = [...new Set(allPlanifsForEmail.map(p => p.user_id))];
                console.log(`   🔍 user_ids trouvés: ${userIds.join(', ')}`);
                
                userIds.forEach(userId => {
                    const count = allPlanifsForEmail.filter(p => p.user_id === userId).length;
                    console.log(`      • user_id ${userId}: ${count} planification(s)`);
                });
            }
        }
        
        // 3. Vérifier s'il y a des planifications avec des noms similaires
        console.log('\n3️⃣ Recherche de planifications avec des noms similaires...');
        const { data: similarPlanifs, error: similarError } = await supabase
            .from('planifications')
            .select('*')
            .or('name.ilike.%HOUNDETE%,name.ilike.%Marc%')
            .gte('date', fromDate)
            .lte('date', toDate);
        
        if (!similarError && similarPlanifs.length > 0) {
            console.log(`✅ ${similarPlanifs.length} planifications trouvées avec noms similaires:`);
            similarPlanifs.forEach(planif => {
                console.log(`   📅 ${planif.date} - Nom: "${planif.name || 'N/A'}", user_id: ${planif.user_id}, Projet: "${planif.project_name || 'N/A'}"`);
            });
        } else {
            console.log('   ❌ Aucune planification trouvée avec noms similaires');
        }
        
        // 4. Analyser spécifiquement le problème de project_name
        console.log('\n4️⃣ Analyse du problème de project_name pour HOUNDETE Marc...');
        const { data: houndetePlanifs, error: houndeteError } = await supabase
            .from('planifications')
            .select('*')
            .eq('user_id', 146)
            .gte('date', fromDate)
            .lte('date', toDate);
        
        if (!houndeteError && houndetePlanifs.length > 0) {
            console.log(`📊 Planifications de HOUNDETE Marc (ID: 146):`);
            houndetePlanifs.forEach(planif => {
                console.log(`   📅 ${planif.date} - project_name: "${planif.project_name}" - user_id: ${planif.user_id}`);
            });
            
            // Vérifier si project_name est vide ou ne correspond pas
            const emptyProjectNames = houndetePlanifs.filter(p => !p.project_name || p.project_name === 'N/A');
            if (emptyProjectNames.length > 0) {
                console.log(`\n⚠️ PROBLÈME IDENTIFIÉ: ${emptyProjectNames.length} planifications ont un project_name vide ou 'N/A'`);
                console.log('   Cela explique pourquoi elles n\'apparaissent pas quand on filtre par "PADIAP"');
                
                // Simulation du filtre utilisé dans le planning consolidé
                const filteredPlanifs = houndetePlanifs.filter(p => p.project_name === 'PADIAP');
                console.log(`   📊 Avec filtre project_name = 'PADIAP': ${filteredPlanifs.length} planifications trouvées`);
                
                const filteredPlanifsLike = houndetePlanifs.filter(p => p.project_name && p.project_name.toLowerCase().includes('padiap'));
                console.log(`   📊 Avec filtre project_name LIKE '%padiap%': ${filteredPlanifsLike.length} planifications trouvées`);
            }
        }
        
        console.log('\n🔧 CONCLUSIONS:');
        console.log('1. Vérifiez que HOUNDETE Marc utilise le bon user_id dans ses planifications');
        console.log('2. Vérifiez que les dates de planifications sont dans la période sélectionnée');
        console.log('3. Vérifiez que le project_name correspond bien au filtre sélectionné');
        console.log('4. Il peut y avoir une incohérence entre user_id et email');
        
    } catch (error) {
        console.error('❌ Erreur inattendue:', error);
    }
}

// Exécuter le diagnostic
diagnosticHoundeteMarc();
