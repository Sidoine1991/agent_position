// Script pour corriger directement les données géographiques dans la table users
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Configuration Supabase depuis les variables d'environnement
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Variables d\'environnement manquantes:');
    console.log('   Vérifiez que SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont définies dans .env');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Données correctes du CSV avec zones principales (plus grand nombre de producteurs)
const corrections = {
    // COLLINES
    "HOUEHOU MARCEL": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "KPAKPAZA", village: "YAWA" },
    "HOUEHOU Marcel": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "KPAKPAZA", village: "YAWA" },
    "AKOHONWE Jérôme": { departement: "COLLINES", commune: "BANTE", arrondissement: "BANTE", village: "LOUGBA" },
    "AKOHONWE Dognon Jérôme": { departement: "COLLINES", commune: "BANTE", arrondissement: "BANTE", village: "LOUGBA" },
    "AKPO Irénée": { departement: "COLLINES", commune: "BANTE", arrondissement: "PIRA", village: "IDI-OGOU" },
    "AKPO Kodjori Irénée": { departement: "COLLINES", commune: "BANTE", arrondissement: "PIRA", village: "IDI-OGOU" },
    "KASSO N'GOBI Marie": { departement: "COLLINES", commune: "BANTÈ", arrondissement: "GOUKA", village: "SAKO" },
    "Bake Marie KASSO N'GOBI": { departement: "COLLINES", commune: "BANTÈ", arrondissement: "GOUKA", village: "SAKO" },
    "AHAMIDE Samson": { departement: "COLLINES", commune: "DASSA-ZOUMÈ", arrondissement: "KPINGNI", village: "TOGON" },
    "DAHOU Gloria": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "KERE", village: "ODO-OTCHERE" },
    "DAHOU MAHOUGNON GLORIA": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "KERE", village: "ODO-OTCHERE" },
    "HOUNGNINOU Grâce": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "KERE", village: "ITAGUI" },
    "Grâce HOUNGNINOU": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "KERE", village: "ITAGUI" },
    "DJEGO Roland": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "LEMA", village: "lema centre" },
    "DJEGO ROLAND": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "LEMA", village: "lema centre" },
    "TAMEGNON Armand": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "SOCLOGBO", village: "DJIGBE" },
    "TAMEGNON NOUWAGNON ARMAND": { departement: "COLLINES", commune: "DASSA-ZOUME", arrondissement: "SOCLOGBO", village: "DJIGBE" },
    "ADIDEMIN Patrice": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "THIO", village: "AGOUAGON" },
    "DAGAN Solange": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "GOME", village: "GOME" },
    "DAGAN SENANMI VICTOIRE SOLANGE": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "GOME", village: "GOME" },
    "DOSSA Jacques": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "AKLAMKPA", village: "DJANMANDJI" },
    "SEMINVO JACQUES MARTIAL DOSSA": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "AKLAMKPA", village: "DJANMANDJI" },
    "HOUNDETE Marc": { departement: "COLLINES", commune: "GLAZOUE", arrondissement: "OUEDEME", village: "GOTO" },
    "ADIKPETO Judicael": { departement: "COLLINES", commune: "OUESSE", arrondissement: "ODOUGBA", village: "ODOUGBA" },
    "MEDESSE KADLEC JUDICAEL ADIKPETO": { departement: "COLLINES", commune: "OUESSE", arrondissement: "ODOUGBA", village: "ODOUGBA" },
    "ODAH Blanche": { departement: "COLLINES", commune: "OUESSE", arrondissement: "OUESSE CENTRE", village: "OUESSE AIZON" },
    "ODAH C.C. BLANCHE": { departement: "COLLINES", commune: "OUESSE", arrondissement: "OUESSE CENTRE", village: "OUESSE AIZON" },
    "TOSSA Darius": { departement: "COLLINES", commune: "OUESSE", arrondissement: "DJEGBE", village: "LOKOSSA" },
    "TOSSA ICOSSIAYE DARIUS RICARDO": { departement: "COLLINES", commune: "OUESSE", arrondissement: "DJEGBE", village: "LOKOSSA" },
    "EDAH Aubine": { departement: "COLLINES", commune: "SAVALOU", arrondissement: "LOGOZOHE", village: "BAME" },
    "Essoumba Aubine EDAH": { departement: "COLLINES", commune: "SAVALOU", arrondissement: "LOGOZOHE", village: "BAME" },
    "KOUTOULE Bertin": { departement: "COLLINES", commune: "SAVALOU", arrondissement: "DOUME", village: "BEBIANIE" },
    "KPOSSOU René": { departement: "COLLINES", commune: "SAVALOU", arrondissement: "GOBADA", village: "GOBADA" },
    "LAWIN Josiane": { departement: "COLLINES", commune: "SAVALOU", arrondissement: "KPATABA", village: "KOUTAGO" },
    "LAWIN YÉTONDE JOSIANE": { departement: "COLLINES", commune: "SAVALOU", arrondissement: "KPATABA", village: "KOUTAGO" },
    "BEHANZIN Emmanuel": { departement: "COLLINES", commune: "SAVE", arrondissement: "OKPARA", village: "KPADO (OKE OWO)" },
    "LASSISSI Fassilath": { departement: "COLLINES", commune: "SAVE", arrondissement: "SAKIN", village: "OUOGHI GARE" },
    "FASSILATH LASSISSI": { departement: "COLLINES", commune: "SAVE", arrondissement: "SAKIN", village: "OUOGHI GARE" },
    "ASSOGBA Calvi": { departement: "COLLINES", commune: "SAVÈ", arrondissement: "OFFÈ", village: "AYEDJOKO" },
    "ASSOGBA Adéba Lucrèce Calvi": { departement: "COLLINES", commune: "SAVÈ", arrondissement: "OFFÈ", village: "AYEDJOKO" },
    
    // ZOU
    "ASSOGBA Mireille": { departement: "ZOU", commune: "DJIDJA", arrondissement: "DJIDJA-CENTRE", village: "KPETEKI" },
    "KOTCHEDJO Lucien": { departement: "ZOU", commune: "DJIDJA", arrondissement: "AGOUNA", village: "ASSAN" },
    "KOTCHEDJO AKPO LUCIEN": { departement: "ZOU", commune: "DJIDJA", arrondissement: "AGOUNA", village: "ASSAN" },
    "YEBADOKPO Uriel": { departement: "ZOU", commune: "DJIDJA", arrondissement: "DAN", village: "ASSEGON/ DRIDJI" },
    "Uriel Charbel A YEBADOKPO": { departement: "ZOU", commune: "DJIDJA", arrondissement: "DAN", village: "ASSEGON/ DRIDJI" },
    
    // ATLANTIQUE (basé sur les codes numériques observés)
    "BEHANZIN EMMANUEL CHANCEL SEGBEDJI": { departement: "ATLANTIQUE", commune: "GBANLIN", arrondissement: "GBANLIN", village: "GBANLIN" },
    "HOUNDETE JACQUE": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "CAMP ZATO" },
    "HOUNDETE MARC": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "LOGBO" },
    "TAMEGNON NOUWAGNON ARMAND": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "YAMBOUAN" },
    "ASSOGBA Adéba Lucrèce Calvi": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "YAGBO" },
    "JADORE WITCHEDJI": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "GALATA-IGBERI" },
    "ADIDEMIN Patrice": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "IDJOU" },
    "LASSISSI Fassilath": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "ABÉSSOUHOUÉ" },
    "FASSILATH LASSISSI": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "ABÉSSOUHOUÉ" },
    "DOSSA Jacques": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "MINIFFI" },
    "DAHOU MAHOUGNON GLORIA": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "BADÉKPAROU" },
    "TOSSA ICOSSIAYE DARIUS RICARDO": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "NAOUDJI" },
    "KOUTOULE Bertin": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "GALATA" },
    "Essoumba Aubine EDAH": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "MAMATCHOKÉ" },
    "Grâce HOUNGNINOU": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "MALOMI" },
    "DAGAN SENANMI VICTOIRE SOLANGE": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "ABÈOKOUTA" },
    "AKOHONWE Dognon Jérôme": { departement: "ATLANTIQUE", commune: "ALLADA", arrondissement: "ALLADA", village: "PANÈ-GUÉA" },
    
    // MONO (basé sur les codes numériques observés)
    "Uriel Charbel A YEBADOKPO": { departement: "MONO", commune: "AVALI", arrondissement: "AVALI", village: "AVALI" },
    "ASSOGBA Mireille": { departement: "MONO", commune: "ABIGO", arrondissement: "ABIGO", village: "ABIGO" }
};

async function corrigerDonneesGeographiques() {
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
            let correction = corrections[agentName];
            
            // Si pas trouvé directement, essayer la correspondance approchée
            if (!correction) {
                correction = findBestMatch(agentName, corrections);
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
                    console.log(`✅ ${agentName} mis à jour: ${correction.commune} (${correction.departement})`);
                    updatedCount++;
                }
            } else {
                console.log(`⚠️  Aucune correction trouvée pour: ${agentName}`);
                notFoundCount++;
            }
        }
        
        console.log('\n📊 RÉSULTATS:');
        console.log(`✅ Agents mis à jour: ${updatedCount}`);
        console.log(`⚠️  Agents non trouvés: ${notFoundCount}`);
        console.log(`📈 Total agents: ${agents.length}`);
        
    } catch (error) {
        console.error('❌ Erreur inattendue:', error);
    }
}

// Fonction pour faire correspondre les noms
function findBestMatch(agentName, corrections) {
    const names = Object.keys(corrections);
    
    // Recherche exacte
    if (corrections[agentName]) {
        return corrections[agentName];
    }
    
    // Recherche partielle (ignorer casse, accents, etc.)
    const normalizedName = agentName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
    
    for (const name of names) {
        const normalizedCsvName = name
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim();
        
        if (normalizedCsvName === normalizedName) {
            return corrections[name];
        }
    }
    
    // Recherche par parties (nom de famille)
    const agentParts = normalizedName.split(' ');
    if (agentParts.length > 1) {
        const agentSurname = agentParts[agentParts.length - 1];
        
        for (const [csvName, data] of Object.entries(corrections)) {
            const csvParts = csvName
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .trim()
                .split(' ');
            
            if (csvParts.length > 1) {
                const csvSurname = csvParts[csvParts.length - 1];
                if (csvSurname === agentSurname) {
                    console.log(`🔍 Correspondance trouvée par nom de famille: ${agentName} ↔ ${csvName}`);
                    return data;
                }
            }
        }
    }
    
    return null;
}

// Exécuter la correction
corrigerDonneesGeographiques();
