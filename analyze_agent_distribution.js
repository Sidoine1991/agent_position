const fs = require('fs');
const path = require('path');

// Analyser le fichier CSV de répartition des agents PADIAP
function analyzeAgentDistribution() {
    const csvPath = path.join(__dirname, 'cahier_repartition_utf8.csv');
    
    if (!fs.existsSync(csvPath)) {
        console.error('❌ Fichier CSV non trouvé:', csvPath);
        return;
    }
    
    const content = fs.readFileSync(csvPath, 'utf8');
    const lines = content.split('\n').filter(line => line.trim());
    
    if (lines.length < 2) {
        console.error('❌ Fichier CSV vide ou invalide');
        return;
    }
    
    const headers = lines[0].split(';').map(h => h.trim());
    console.log('📋 En-têtes détectés:', headers);
    
    // Parser les données
    const agentData = {};
    
    for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(';').map(v => v.trim());
        
        if (values.length >= 7) {
            const agentName = values[0];
            const departement = values[1];
            const commune = values[2];
            const arrondissement = values[3];
            const village = values[4];
            const uca = values[5];
            const producteurs = parseInt(values[6]) || 0;
            
            if (!agentData[agentName]) {
                agentData[agentName] = [];
            }
            
            agentData[agentName].push({
                departement,
                commune,
                arrondissement,
                village,
                uca,
                producteurs
            });
        }
    }
    
    // Analyser chaque agent pour trouver sa zone principale
    const agentMainZones = {};
    
    Object.entries(agentData).forEach(([agentName, zones]) => {
        // Grouper par localisation (commune + arrondissement + village)
        const locationGroups = {};
        
        zones.forEach(zone => {
            const locationKey = `${zone.commune}_${zone.arrondissement}_${zone.village}`;
            
            if (!locationGroups[locationKey]) {
                locationGroups[locationKey] = {
                    departement: zone.departement,
                    commune: zone.commune,
                    arrondissement: zone.arrondissement,
                    village: zone.village,
                    totalProducteurs: 0,
                    ucas: []
                };
            }
            
            locationGroups[locationKey].totalProducteurs += zone.producteurs;
            if (zone.uca && zone.uca !== 'N/A') {
                locationGroups[locationKey].ucas.push(zone.uca);
            }
        });
        
        // Trouver la zone avec le plus grand nombre de producteurs
        let mainZone = null;
        let maxProducteurs = 0;
        
        Object.values(locationGroups).forEach(location => {
            if (location.totalProducteurs > maxProducteurs) {
                maxProducteurs = location.totalProducteurs;
                mainZone = location;
            }
        });
        
        if (mainZone) {
            agentMainZones[agentName] = {
                ...mainZone,
                totalZones: zones.length,
                allLocations: Object.keys(locationGroups).length
            };
        }
    });
    
    // Générer le rapport
    console.log('\n📊 ANALYSE DE LA RÉPARTITION DES AGENTS PADIAP');
    console.log('=' .repeat(60));
    
    Object.entries(agentMainZones).forEach(([agentName, mainZone]) => {
        console.log(`\n👤 ${agentName}`);
        console.log(`   🏘️  Commune principale: ${mainZone.commune}`);
        console.log(`   🏛️  Arrondissement: ${mainZone.arrondissement}`);
        console.log(`   🏡 Village: ${mainZone.village}`);
        console.log(`   🗺️  Département: ${mainZone.departement}`);
        console.log(`   👥 Producteurs (zone principale): ${mainZone.totalProducteurs}`);
        console.log(`   📍 Nombre total de zones: ${mainZone.totalZones}`);
        console.log(`   🌍 Localisations différentes: ${mainZone.allLocations}`);
        console.log(`   🏢 UCAs: ${mainZone.ucas.join(', ')}`);
    });
    
    // Statistiques générales
    const totalAgents = Object.keys(agentMainZones).length;
    const communes = [...new Set(Object.values(agentMainZones).map(z => z.commune))];
    const arrondissements = [...new Set(Object.values(agentMainZones).map(z => z.arrondissement))];
    const villages = [...new Set(Object.values(agentMainZones).map(z => z.village))];
    
    console.log('\n📈 STATISTIQUES GÉNÉRALES');
    console.log('=' .repeat(30));
    console.log(`👥 Total agents: ${totalAgents}`);
    console.log(`🏘️  Communes couvertes: ${communes.length}`);
    console.log(`🏛️  Arrondissements couverts: ${arrondissements.length}`);
    console.log(`🏡 Villages couverts: ${villages.length}`);
    
    console.log('\n🏘️  Liste des communes:');
    communes.sort().forEach(commune => {
        console.log(`   - ${commune}`);
    });
    
    // Générer le script de mise à jour pour la base de données
    console.log('\n🔧 GÉNÉRATION DU SCRIPT DE MISE À JOUR');
    console.log('=' .repeat(40));
    
    const updateScript = generateUpdateScript(agentMainZones);
    const scriptPath = path.join(__dirname, 'update_agents_geographic_data.js');
    fs.writeFileSync(scriptPath, updateScript);
    
    console.log(`✅ Script de mise à jour généré: ${scriptPath}`);
    console.log('📝 Exécutez ce script pour mettre à jour la table users');
    
    return {
        agentData,
        agentMainZones,
        statistics: {
            totalAgents,
            communes: communes.length,
            arrondissements: arrondissements.length,
            villages: villages.length
        }
    };
}

// Générer le script de mise à jour pour la base de données
function generateUpdateScript(agentMainZones) {
    const script = `// Script de mise à jour des données géographiques des agents PADIAP
// Généré automatiquement à partir du fichier CSV de répartition

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Variables d\'environnement SUPABASE_URL et SUPABASE_SERVICE_KEY requises');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Données extraites du fichier CSV
const agentGeographicData = ${JSON.stringify(agentMainZones, null, 2)};

async function updateAgentGeographicData() {
    console.log('🔄 Début de la mise à jour des données géographiques...');
    
    try {
        // Récupérer tous les utilisateurs
        const { data: users, error: fetchError } = await supabase
            .from('users')
            .select('id, name, email, project_name');
        
        if (fetchError) {
            console.error('❌ Erreur récupération utilisateurs:', fetchError);
            return;
        }
        
        console.log(\`📊 \${users.length} utilisateurs trouvés\`);
        
        // Filtrer les agents PADIAP
        const padiapAgents = users.filter(user => 
            user.project_name === 'PADIAP' || 
            user.project_name === 'PADAP' ||
            user.email?.includes('padiap') ||
            user.email?.includes('padap')
        );
        
        console.log(\`🎯 \${padiapAgents.length} agents PADIAP trouvés\`);
        
        let updatedCount = 0;
        let notFoundCount = 0;
        
        // Mettre à jour chaque agent
        for (const agent of padiapAgents) {
            const agentName = agent.name;
            const geographicData = agentGeographicData[agentName];
            
            if (geographicData) {
                console.log(\`🔄 Mise à jour de \${agentName}...\`);
                
                const { error: updateError } = await supabase
                    .from('users')
                    .update({
                        departement: geographicData.departement,
                        commune: geographicData.commune,
                        arrondissement: geographicData.arrondissement,
                        village: geographicData.village,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', agent.id);
                
                if (updateError) {
                    console.error(\`❌ Erreur mise à jour \${agentName}:\`, updateError);
                } else {
                    console.log(\`✅ \${agentName} mis à jour:\`);
                    console.log(\`   🏘️  Commune: \${geographicData.commune}\`);
                    console.log(\`   🏛️  Arrondissement: \${geographicData.arrondissement}\`);
                    console.log(\`   🏡 Village: \${geographicData.village}\`);
                    console.log(\`   🗺️  Département: \${geographicData.departement}\`);
                    updatedCount++;
                }
            } else {
                console.log(\`⚠️  Données géographiques non trouvées pour: \${agentName}\`);
                notFoundCount++;
            }
        }
        
        console.log('\\n📊 RÉSULTATS DE LA MISE À JOUR');
        console.log('=' .repeat(40));
        console.log(\`✅ Agents mis à jour: \${updatedCount}\`);
        console.log(\`⚠️  Agents non trouvés: \${notFoundCount}\`);
        console.log(\`📈 Total agents PADIAP: \${padiapAgents.length}\`);
        
        if (updatedCount > 0) {
            console.log('\\n🎉 Mise à jour terminée avec succès!');
        } else {
            console.log('\\n❌ Aucune mise à jour effectuée');
        }
        
    } catch (error) {
        console.error('❌ Erreur inattendue:', error);
    }
}

// Fonction pour faire correspondre les noms (variation possible)
function findBestMatch(agentName, geographicData) {
    const names = Object.keys(geographicData);
    
    // Recherche exacte
    if (geographicData[agentName]) {
        return geographicData[agentName];
    }
    
    // Recherche partielle (ignorer casse, accents, etc.)
    const normalizedName = agentName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\\u0300-\\u036f]/g, '') // Supprimer les accents
        .trim();
    
    for (const name of names) {
        const normalizedCsvName = name
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\\u0300-\\u036f]/g, '')
            .trim();
        
        if (normalizedCsvName === normalizedName) {
            return geographicData[name];
        }
    }
    
    // Recherche par parties (nom de famille)
    const agentParts = normalizedName.split(' ');
    if (agentParts.length > 1) {
        const agentSurname = agentParts[agentParts.length - 1];
        
        for (const [csvName, data] of Object.entries(geographicData)) {
            const csvParts = csvName
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\\u0300-\\u036f]/g, '')
                .trim()
                .split(' ');
            
            if (csvParts.length > 1) {
                const csvSurname = csvParts[csvParts.length - 1];
                if (csvSurname === agentSurname) {
                    console.log(\`🔍 Correspondance trouvée par nom de famille: \${agentName} ↔ \${csvName}\`);
                    return data;
                }
            }
        }
    }
    
    return null;
}

// Exécuter la mise à jour
updateAgentGeographicData().then(() => {
    console.log('\\n🏁 Script terminé');
    process.exit(0);
}).catch(error => {
    console.error('❌ Erreur fatale:', error);
    process.exit(1);
});
`;
    
    return script;
}

// Exécuter l'analyse
if (require.main === module) {
    analyzeAgentDistribution();
}

module.exports = { analyzeAgentDistribution, generateUpdateScript };
