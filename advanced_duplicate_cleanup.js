// Script avancé pour identifier et supprimer les doublons d'agents avec gestion des contraintes
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function identifierEtNettoyerDoublons() {
    try {
        console.log('🔍 Recherche approfondie des doublons d\'agents PADIAP...');
        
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
        
        // Identifier les doublons par similarité de noms
        const doublons = [];
        const traite = new Set();
        
        for (let i = 0; i < agents.length; i++) {
            if (traite.has(i)) continue;
            
            const agent1 = agents[i];
            const name1 = (agent1.name || '').toLowerCase().trim();
            const email1 = (agent1.email || '').toLowerCase().trim();
            
            const similaires = [agent1];
            traite.add(i);
            
            for (let j = i + 1; j < agents.length; j++) {
                if (traite.has(j)) continue;
                
                const agent2 = agents[j];
                const name2 = (agent2.name || '').toLowerCase().trim();
                const email2 = (agent2.email || '').toLowerCase().trim();
                
                // Vérifier similarité
                if (sontSimilaires(name1, name2, email1, email2)) {
                    similaires.push(agent2);
                    traite.add(j);
                }
            }
            
            if (similaires.length > 1) {
                doublons.push(similaires);
            }
        }
        
        console.log(`\n🔍 ${doublons.length} groupes de doublons trouvés:`);
        
        doublons.forEach((groupe, index) => {
            console.log(`\n📋 Groupe ${index + 1}:`);
            groupe.forEach((agent, i) => {
                console.log(`  ${i + 1}. ID: ${agent.id} - ${agent.name} (${agent.email})`);
            });
        });
        
        if (doublons.length > 0) {
            console.log('\n⚠️  ANALYSE DES DONNÉES LIÉES AVANT SUPPRESSION:');
            
            // Analyser les données liées pour chaque doublon
            for (const groupe of doublons) {
                console.log(`\n📊 Analyse du groupe: ${groupe[0].name}`);
                
                for (const agent of groupe) {
                    console.log(`\n  🔍 Agent ID ${agent.id}:`);
                    
                    // Vérifier les planifications
                    const { data: planifs } = await supabase
                        .from('planifications')
                        .select('count')
                        .eq('user_id', agent.id);
                    
                    // Vérifier les présences
                    const { data: presences } = await supabase
                        .from('presences')
                        .select('count')
                        .eq('user_id', agent.id);
                    
                    // Vérifier les checkins
                    const { data: checkins } = await supabase
                        .from('checkins')
                        .select('count')
                        .eq('user_id', agent.id);
                    
                    console.log(`    📋 Planifications: ${planifs?.length || 0}`);
                    console.log(`    ✅ Présences: ${presences?.length || 0}`);
                    console.log(`    📍 Checkins: ${checkins?.length || 0}`);
                }
            }
            
            console.log('\n❓ RECOMMANDATION:');
            console.log('   Il est préférable de fusionner les données plutôt que de supprimer.');
            console.log('   Voulez-vous créer un rapport de fusion? (oui/non)');
            
            const readline = require('readline');
            const rl = readline.createInterface({
                input: process.stdin,
                output: process.stdout
            });
            
            rl.question('❓ ', (answer) => {
                if (answer.toLowerCase() === 'oui') {
                    creerRapportFusion(doublons);
                } else {
                    console.log('❌ Opération annulée.');
                }
                rl.close();
            });
        } else {
            console.log('✅ Aucun doublon significatif trouvé!');
        }
        
    } catch (error) {
        console.error('❌ Erreur inattendue:', error);
    }
}

function sontSimilaires(name1, name2, email1, email2) {
    // Similarité exacte
    if (name1 === name2 && name1 !== '') return true;
    if (email1 === email2 && email1 !== '') return true;
    
    // Similarité partielle (même nom de famille)
    const parts1 = name1.split(' ');
    const parts2 = name2.split(' ');
    
    if (parts1.length > 1 && parts2.length > 1) {
        const surname1 = parts1[parts1.length - 1];
        const surname2 = parts2[parts2.length - 1];
        
        if (surname1 === surname2 && surname1.length > 3) {
            return true;
        }
    }
    
    // Similarité par parties communes
    if (name1.includes('houehou') && name2.includes('houehou')) return true;
    if (name1.includes('marcel') && name2.includes('marcel')) return true;
    
    return false;
}

function creerRapportFusion(doublons) {
    console.log('\n📄 CRÉATION DU RAPPORT DE FUSION...');
    
    let rapport = '# RAPPORT DE FUSION DES DOUBLONS D\'AGENTS\n\n';
    rapport += `Généré le: ${new Date().toLocaleString('fr-FR')}\n\n`;
    
    doublons.forEach((groupe, index) => {
        rapport += `## Groupe ${index + 1}: ${groupe[0].name}\n\n`;
        
        // Trier par ID (garder le plus petit comme principal)
        groupe.sort((a, b) => a.id - b.id);
        
        const principal = groupe[0];
        const secondaires = groupe.slice(1);
        
        rapport += `### Agent à conserver (ID: ${principal.id})\n`;
        rapport += `- **Nom**: ${principal.name}\n`;
        rapport += `- **Email**: ${principal.email}\n`;
        rapport += `- **Projet**: ${principal.project_name}\n`;
        rapport += `- **Département**: ${principal.departement}\n`;
        rapport += `- **Commune**: ${principal.commune}\n\n`;
        
        rapport += `### Agents à fusionner\n`;
        secondaires.forEach(agent => {
            rapport += `- **ID ${agent.id}**: ${agent.name} (${agent.email})\n`;
        });
        
        rapport += `\n### Actions recommandées\n`;
        rapport += `1. **Mettre à jour les références** dans les tables:\n`;
        rapport += `   - planifications: user_id ${secondaires.map(a => a.id).join(', ')} → ${principal.id}\n`;
        rapport += `   - presences: user_id ${secondaires.map(a => a.id).join(', ')} → ${principal.id}\n`;
        rapport += `   - checkins: user_id ${secondaires.map(a => a.id).join(', ')} → ${principal.id}\n`;
        rapport += `2. **Supprimer** les agents secondaires après migration\n\n`;
        
        rapport += `---\n\n`;
    });
    
    // Écrire le rapport dans un fichier
    const fs = require('fs');
    fs.writeFileSync('rapport_fusion_doublons.md', rapport);
    
    console.log('✅ Rapport créé: rapport_fusion_doublons.md');
    console.log('📋 Veuillez examiner le rapport et exécuter les manuellement les requêtes SQL.');
}

// Exécuter le script
identifierEtNettoyerDoublons();
