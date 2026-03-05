// Script corrigé pour analyser le CSV et trouver les vraies zones principales
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

// Analyse du CSV pour trouver les zones principales (plus grand nombre de producteurs)
const csvData = [
    // AKOHONWE Jérôme - Maximum: 30 producteurs à LOUGBA
    { name: "AKOHONWE Jérôme", dept: "COLLINES", commune: "BANTE", arr: "LOUGBA", village: "KOTAKPA", producteurs: 30 },
    // AKPO Irénée - Maximum: 40 producteurs à IDI-OGOU  
    { name: "AKPO Irénée", dept: "COLLINES", commune: "BANTE", arr: "PIRA", village: "IDI-OGOU", producteurs: 40 },
    // KASSO N'GOBI Marie - Maximum: 30 producteurs à SAKO
    { name: "KASSO N'GOBI Marie", dept: "COLLINES", commune: "BANTÈ", arr: "GOUKA", village: "SAKO", producteurs: 30 },
    // AHAMIDE Samson - Maximum: 31 producteurs à TOGON
    { name: "AHAMIDE Samson", dept: "COLLINES", commune: "Dassa-Zoumè", arr: "KPINGNI", village: "TOGON", producteurs: 31 },
    // DAHOU Gloria - Maximum: 33 producteurs à ODO-OTCHERE
    { name: "DAHOU Gloria", dept: "COLLINES", commune: "DASSA-ZOUME", arr: "KERE", village: "ODO-OTCHERE", producteurs: 33 },
    // HOUNGNINOU Grâce - Maximum: 28 producteurs à ITAGUI
    { name: "HOUNGNINOU Grâce", dept: "COLLINES", commune: "DASSA-ZOUME", arr: "KERE", village: "ITAGUI", producteurs: 28 },
    // DJEGO Roland - Maximum: 23 producteurs à lema centre
    { name: "DJEGO Roland", dept: "COLLINES", commune: "DASSA-ZOUME", arr: "LEMA", village: "lema centre", producteurs: 23 },
    // TAMEGNON Armand - Maximum: 25 producteurs à DJIGBE
    { name: "TAMEGNON Armand", dept: "COLLINES", commune: "DASSA-ZOUME", arr: "SOCLOGBO", village: "DJIGBE", producteurs: 25 },
    // ASSOGBA Mireille - Maximum: 37 producteurs à KPETEKI
    { name: "ASSOGBA Mireille", dept: "ZOU", commune: "Djidja", arr: "DJIDJA-CENTRE", village: "KPETEKI", producteurs: 37 },
    // KOTCHEDJO Lucien - Maximum: 34 producteurs à ASSAN
    { name: "KOTCHEDJO Lucien", dept: "ZOU", commune: "Djidja", arr: "AGOUNA", village: "ASSAN", producteurs: 34 },
    // YEBADOKPO Uriel - Maximum: 22 producteurs à ASSEGON/ DRIDJI
    { name: "YEBADOKPO Uriel", dept: "ZOU", commune: "Djidja", arr: "DAN", village: "ASSEGON/ DRIDJI", producteurs: 22 },
    // ADIDEMIN Patrice - Maximum: 46 producteurs à AGOUAGON
    { name: "ADIDEMIN Patrice", dept: "COLLINES", commune: "GLAZOUE", arr: "THIO", village: "AGOUAGON", producteurs: 46 },
    // DAGAN Solange - Maximum: 30 producteurs à AKOUEGBA
    { name: "DAGAN Solange", dept: "COLLINES", commune: "GLAZOUE", arr: "SOKPONTA", village: "AKOUEGBA", producteurs: 30 },
    // DOSSA Jacques - Maximum: 48 producteurs à DJANMANDJI
    { name: "DOSSA Jacques", dept: "COLLINES", commune: "GLAZOUE", arr: "AKLAMKPA", village: "DJANMANDJI", producteurs: 48 },
    // HOUEHOU Marcel - Maximum: 28 producteurs à Yawa
    { name: "HOUEHOU Marcel", dept: "COLLINES", commune: "Glazoué", arr: "Kpakpaza", village: "Yawa", producteurs: 28 },
    // HOUNDETE Marc - Maximum: 29 producteurs à GOTO
    { name: "HOUNDETE Marc", dept: "COLLINES", commune: "GLAZOUE", arr: "OUEDEME", village: "GOTO", producteurs: 29 },
    // ADIKPETO Judicael - Maximum: 33 producteurs à Odougba
    { name: "ADIKPETO Judicael", dept: "COLLINES", commune: "OUESSE", arr: "Odougba", village: "Odougba", producteurs: 33 },
    // ODAH Blanche - Maximum: 38 producteurs à OUESSE AIZON
    { name: "ODAH Blanche", dept: "COLLINES", commune: "OUESSE", arr: "OUESSE CENTRE", village: "OUESSE AIZON", producteurs: 38 },
    // TOSSA Darius - Maximum: 41 producteurs à LOKOSSA
    { name: "TOSSA Darius", dept: "COLLINES", commune: "OUESSE", arr: "DJEGBE", village: "LOKOSSA", producteurs: 41 },
    // EDAH Aubine - Maximum: 25 producteurs à LOZIN
    { name: "EDAH Aubine", dept: "COLLINES", commune: "SAVALOU", arr: "KPATABA", village: "LOZIN", producteurs: 25 },
    // KOUTOULE Bertin - Maximum: 45 producteurs à BEBIANIE
    { name: "KOUTOULE Bertin", dept: "COLLINES", commune: "SAVALOU", arr: "DOUME", village: "BEBIANIE", producteurs: 45 },
    // KPOSSOU René - Maximum: 22 producteurs à GOBADA
    { name: "KPOSSOU René", dept: "COLLINES", commune: "SAVALOU", arr: "GOBADA", village: "GOBADA", producteurs: 22 },
    // LAWIN Josiane - Maximum: 44 producteurs à KOUTAGO
    { name: "LAWIN Josiane", dept: "COLLINES", commune: "SAVALOU", arr: "KPATABA", village: "KOUTAGO", producteurs: 44 },
    // BEHANZIN Emmanuel - Maximum: 30 producteurs à KPADO (OKE OWO)
    { name: "BEHANZIN Emmanuel", dept: "COLLINES", commune: "SAVE", arr: "OKPARA", village: "KPADO (OKE OWO)", producteurs: 30 },
    // LASSISSI Fassilath - Maximum: 25 producteurs à OUOGHI GARE
    { name: "LASSISSI Fassilath", dept: "COLLINES", commune: "SAVE", arr: "SAKIN", village: "OUOGHI GARE", producteurs: 25 },
    // ASSOGBA Calvi - Maximum: 29 producteurs à AYEDJOKO
    { name: "ASSOGBA Calvi", dept: "COLLINES", commune: "SAVÈ", arr: "OFFÈ", village: "AYEDJOKO", producteurs: 29 },
    // KPOSSOU René - Maximum: 22 producteurs à GOBADA (JADORE WITCHEDJI = KPOSSOU REINE)
    { name: "KPOSSOU René", dept: "COLLINES", commune: "SAVALOU", arr: "GOBADA", village: "GOBADA", producteurs: 22 }
];

// Créer un dictionnaire avec les zones principales
const zonesPrincipales = {};
csvData.forEach(agent => {
    zonesPrincipales[agent.name] = {
        departement: agent.dept,
        commune: agent.commune,
        arrondissement: agent.arr,
        village: agent.village
    };
});

// Ajouter correspondance explicite pour JADORE WITCHEDJI
zonesPrincipales["JADORE WITCHEDJI"] = zonesPrincipales["KPOSSOU René"];

async function corrigerAvecVraiesDonnees() {
    try {
        console.log('🔍 Récupération des agents PADIAP...');
        
        // Récupérer tous les agents PADIAP
        const { data: agents, error } = await supabase
            .from('users')
            .select('*')
            .or('project_name.ilike.%PADIAP%,project_name.ilike.%PADAP%,email.ilike.%padiap%,email.ilike.%padap%');
        
        if (error) {
            console.error('❌ Erreur récupération agents:', error);
            return;
        }
        
        console.log(`📊 ${agents.length} agents PADIAP trouvés`);
        
        let updatedCount = 0;
        let notFoundCount = 0;
        let foundByPartialCount = 0;
        
        for (const agent of agents) {
            const agentName = agent.name;
            let correction = zonesPrincipales[agentName];
            
            // Si pas trouvé exactement, essayer la recherche par parties
            if (!correction) {
                correction = findBestMatch(agentName, zonesPrincipales);
                if (correction) {
                    foundByPartialCount++;
                    console.log(`🔍 Correspondance partielle trouvée: ${agentName}`);
                }
            }
            
            if (correction) {
                const { error: updateError } = await supabase
                    .from('users')
                    .update({
                        departement: correction.departement,
                        commune: correction.commune,
                        arrondissement: correction.arrondissement,
                        village: correction.village
                    })
                    .eq('id', agent.id);
                
                if (updateError) {
                    console.error(`❌ Erreur mise à jour ${agentName}:`, updateError);
                } else {
                    console.log(`✅ ${agentName} mis à jour: ${correction.commune} (${correction.departement}) - ${correction.producteurs || 'N/A'} producteurs`);
                    updatedCount++;
                }
            } else {
                console.log(`⚠️  Aucune correspondance pour: ${agentName}`);
                notFoundCount++;
            }
        }
        
        console.log('\n📊 RÉSULTATS FINAUX:');
        console.log(`✅ Agents mis à jour: ${updatedCount}`);
        console.log(`🔍 Trouvés par recherche partielle: ${foundByPartialCount}`);
        console.log(`⚠️  Agents non trouvés: ${notFoundCount}`);
        console.log(`📈 Total agents: ${agents.length}`);
        
    } catch (error) {
        console.error('❌ Erreur inattendue:', error);
    }
}

// Fonction de recherche améliorée par nom/prénom
function findBestMatch(agentName, corrections) {
    const names = Object.keys(corrections);
    
    // Normaliser le nom de l'agent
    const normalizedAgent = agentName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
    
    const agentParts = normalizedAgent.split(' ').filter(p => p.length > 2);
    
    // Pour chaque nom dans le CSV
    for (const csvName of names) {
        const normalizedCsv = csvName
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim();
        
        const csvParts = normalizedCsv.split(' ').filter(p => p.length > 2);
        
        // Vérifier si au moins une partie correspond (nom ou prénom)
        for (const agentPart of agentParts) {
            for (const csvPart of csvParts) {
                if (agentPart === csvPart && csvPart.length > 3) {
                    console.log(`   -> Correspondance par partie: "${agentPart}" dans "${csvName}"`);
                    return corrections[csvName];
                }
            }
        }
    }
    
    return null;
}

// Exécuter la correction
corrigerAvecVraiesDonnees();
