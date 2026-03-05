// Script pour forcer les bonnes valeurs géographiques pour tous les agents PADIAP
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

// Données complètes et correctes pour tous les agents
const allAgentsData = {
    "HOUEHOU MARCEL": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "KPAKPAZA", village: "YAWA" },
    "HOUEHOU Marcel": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "KPAKPAZA", village: "YAWA" },
    "BEHANZIN EMMANUEL CHANCEL SEGBEDJI": { departement: "COLLINES", commune: "SAVE", arrondissement: "OKPARA", village: "KPADO (OKE OWO)" },
    "AKPO Kodjori Irénée": { departement: "COLLINES", commune: "BANTE", arrondissement: "PIRA", village: "IDI-OGOU" },
    "HOUNDETE JACQUE": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "OUEDEME", village: "GOTO" },
    "HOUNDETE MARC": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "OUEDEME", village: "GOTO" },
    "Bake Marie KASSO N'GOBI": { departement: "COLLINES", commune: "BANTÈ", arrondissement: "GOUKA", village: "SAKO" },
    "TAMEGNON NOUWAGNON ARMAND": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "SOCLOGBO", village: "DJIGBE" },
    "ASSOGBA Adéba Lucrèce Calvi": { departement: "ZOU", commune: "DJIDJA", arrondissement: "DJIDJA-CENTRE", village: "KPETEKI" },
    "ODAH C.C. BLANCHE": { departement: "COLLINES", commune: "OUESSE", arrondissement: "OUESSE CENTRE", village: "OUESSE AIZON" },
    "JADORE WITCHEDJI": { departement: "COLLINES", commune: "SAVALOU", arrondissement: "GOBADA", village: "GOBADA" },
    "MEDESSE KADLEC JUDICAEL ADIKPETO": { departement: "COLLINES", commune: "OUESSE", arrondissement: "ODOUGBA", village: "ODOUGBA" },
    "ADIDEMIN Patrice": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "THIO", village: "AGOUAGON" },
    "FASSILATH LASSISSI": { departement: "COLLINES", commune: "SAVE", arrondissement: "SAKIN", village: "OUOGHI GARE" },
    "SEMINVO JACQUES MARTIAL DOSSA": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "AKLAMKPA", village: "DJANMANDJI" },
    "DAHOU MAHOUGNON GLORIA": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "KERE", village: "ODO-OTCHERE" },
    "TOSSA ICOSSIAYE DARIUS RICARDO": { departement: "COLLINES", commune: "OUESSE", arrondissement: "DJEGBE", village: "LOKOSSA" },
    "KOUTOULE Bertin": { departement: "COLLINES", commune: "SAVALOU", arrondissement: "DOUME", village: "BEBIANIE" },
    "AHAMIDE SAMSON": { departement: "COLLINES", commune: "Dassa-Zoumè", arrondissement: "KPINGNI", village: "TOGON" },
    "KOTCHEDJO AKPO LUCIEN": { departement: "ZOU", commune: "DJIDJA", arrondissement: "AGOUNA", village: "ASSAN" },
    "Uriel Charbel A YEBADOKPO": { departement: "ZOU", commune: "DJIDJA", arrondissement: "DAN", village: "ASSEGON/ DRIDJI" },
    "Grâce HOUNGNINOU": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "KERE", village: "ITAGUI" },
    "DAGAN SENANMI VICTOIRE SOLANGE": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "SOKPONTA", village: "AKOUEGBA" },
    "AKOHONWE Dognon Jérôme": { departement: "COLLINES", commune: "BANTE", arrondissement: "BANTE", village: "LOUGBA" },
    "Essoumba Aubine EDAH": { departement: "COLLINES", commune: "SAVALOU", arrondissement: "KPATABA", village: "LOZIN" },
    "ASSOGBA Mireille": { departement: "ZOU", commune: "DJIDJA", arrondissement: "DJIDJA-CENTRE", village: "KPETEKI" },
    "LAWIN YÉTONDE JOSIANE": { departement: "COLLINES", commune: "SAVALOU", arrondissement: "KPATABA", village: "KOUTAGO" },
    "DJEGO ROLAND": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "LEMA", village: "lema centre" }
};

async function forcerMiseAJourComplete() {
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
        
        for (const agent of agents) {
            const agentName = agent.name;
            let correction = allAgentsData[agentName];
            
            // Si pas trouvé exactement, essayer la recherche par parties
            if (!correction) {
                correction = findBestMatch(agentName, allAgentsData);
            }
            
            if (correction) {
                // Forcer la mise à jour avec les bonnes valeurs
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
                    console.log(`✅ ${agentName} FORCÉ: ${correction.commune} (${correction.departement})`);
                    updatedCount++;
                }
            } else {
                console.log(`⚠️  Aucune correspondance pour: ${agentName}`);
                notFoundCount++;
            }
        }
        
        console.log('\n📊 RÉSULTATS FINAUX:');
        console.log(`✅ Agents mis à jour: ${updatedCount}`);
        console.log(`⚠️  Agents non trouvés: ${notFoundCount}`);
        console.log(`📈 Total agents: ${agents.length}`);
        
        // Vérification finale
        console.log('\n🔍 VÉRIFICATION DES DONNÉES...');
        const { data: verifyAgents } = await supabase
            .from('users')
            .select('name, departement, commune, arrondissement, village')
            .or('project_name.ilike.%PADIAP%,project_name.ilike.%PADAP%')
            .limit(5);
            
        verifyAgents.forEach(agent => {
            console.log(`📋 ${agent.name}: ${agent.commune || 'N/A'} (${agent.departement || 'N/A'})`);
        });
        
    } catch (error) {
        console.error('❌ Erreur inattendue:', error);
    }
}

// Fonction de recherche améliorée
function findBestMatch(agentName, corrections) {
    const names = Object.keys(corrections);
    
    // Normaliser le nom de l'agent
    const normalizedAgent = agentName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
    
    const agentParts = normalizedAgent.split(' ').filter(p => p.length > 2);
    
    // Pour chaque nom dans les corrections
    for (const csvName of names) {
        const normalizedCsv = csvName
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim();
        
        const csvParts = normalizedCsv.split(' ').filter(p => p.length > 2);
        
        // Vérifier si au moins une partie correspond
        for (const agentPart of agentParts) {
            for (const csvPart of csvParts) {
                if (agentPart === csvPart && csvPart.length > 3) {
                    console.log(`   -> Correspondance: "${agentPart}" dans "${csvName}"`);
                    return corrections[csvName];
                }
            }
        }
    }
    
    return null;
}

// Exécuter la correction forcée
forcerMiseAJourComplete();
