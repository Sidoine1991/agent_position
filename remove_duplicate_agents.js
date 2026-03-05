// Script pour identifier et supprimer les doublons d'agents
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function identifierEtSupprimerDoublons() {
    try {
        console.log('🔍 Recherche des doublons d\'agents PADIAP...');
        
        // Récupérer tous les agents PADIAP
        const { data: agents, error } = await supabase
            .from('users')
            .select('*')
            .or('project_name.ilike.%PADIAP%,project_name.ilike.%PADAP%,email.ilike.%padiap%,email.ilike.%padap%');
        
        if (error) {
            console.error('❌ Erreur récupération agents:', error);
            return;
        }
        
        console.log(`📊 ${agents.length} agents trouvés`);
        
        // Identifier les doublons par nom et email
        const doublons = {};
        const uniques = {};
        
        agents.forEach(agent => {
            const name = (agent.name || '').toLowerCase().trim();
            const email = (agent.email || '').toLowerCase().trim();
            
            // Vérifier les doublons par nom
            if (name) {
                if (!doublons[name]) {
                    doublons[name] = [];
                }
                doublons[name].push(agent);
            }
            
            // Vérifier les doublons par email
            if (email) {
                if (!doublons[email]) {
                    doublons[email] = [];
                }
                doublons[email].push(agent);
            }
        });
        
        // Afficher les doublons trouvés
        console.log('\n🔍 DOUBLONS TROUVÉS:');
        let totalDoublons = 0;
        
        Object.keys(doublons).forEach(key => {
            if (doublons[key].length > 1) {
                console.log(`\n📋 Doublon pour "${key}":`);
                doublons[key].forEach((agent, index) => {
                    console.log(`  ${index + 1}. ID: ${agent.id}, Nom: ${agent.name}, Email: ${agent.email}, Projet: ${agent.project_name}`);
                });
                totalDoublons += doublons[key].length - 1; // -1 car on garde le premier
            }
        });
        
        console.log(`\n📊 Total de doublons à supprimer: ${totalDoublons}`);
        
        if (totalDoublons > 0) {
            console.log('\n⚠️  ATTENTION: Ce script va supprimer les doublons.');
            console.log('   Seul le premier enregistrement de chaque doublon sera conservé.');
            console.log('   Les entrées avec les ID les plus bas seront conservées.');
            
            // Demander confirmation
            const readline = require('readline');
            const rl = readline.createInterface({
                input: process.stdin,
                output: process.stdout
            });
            
            rl.question('\n❓ Voulez-vous continuer avec la suppression des doublons? (oui/non): ', async (answer) => {
                if (answer.toLowerCase() === 'oui') {
                    await supprimerDoublons(doublons);
                } else {
                    console.log('❌ Opération annulée.');
                }
                rl.close();
            });
        } else {
            console.log('✅ Aucun doublon trouvé!');
        }
        
    } catch (error) {
        console.error('❌ Erreur inattendue:', error);
    }
}

async function supprimerDoublons(doublons) {
    try {
        console.log('\n🗑️  Suppression des doublons...');
        
        let supprimes = 0;
        
        for (const [key, agents] of Object.entries(doublons)) {
            if (agents.length > 1) {
                // Trier par ID (garder le plus petit)
                agents.sort((a, b) => a.id - b.id);
                
                // Garder le premier, supprimer les autres
                const aGarder = agents[0];
                const aSupprimer = agents.slice(1);
                
                console.log(`\n📋 "${key}":`);
                console.log(`  ✅ Gardé: ID ${aGarder.id} - ${aGarder.name} (${aGarder.email})`);
                
                for (const agent of aSupprimer) {
                    console.log(`  🗑️  Supprimé: ID ${agent.id} - ${agent.name} (${agent.email})`);
                    
                    const { error } = await supabase
                        .from('users')
                        .delete()
                        .eq('id', agent.id);
                    
                    if (error) {
                        console.error(`    ❌ Erreur suppression ID ${agent.id}:`, error);
                    } else {
                        supprimes++;
                    }
                }
            }
        }
        
        console.log(`\n✅ ${supprimes} doublons supprimés avec succès!`);
        
        // Vérification finale
        const { data: agentsRestants } = await supabase
            .from('users')
            .select('*')
            .or('project_name.ilike.%PADIAP%,project_name.ilike.%PADAP%');
        
        console.log(`📊 ${agentsRestants.length} agents restants après nettoyage`);
        
    } catch (error) {
        console.error('❌ Erreur lors de la suppression:', error);
    }
}

// Exécuter le script
identifierEtSupprimerDoublons();
