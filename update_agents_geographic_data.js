// Script de mise à jour des données géographiques des agents PADIAP
// Généré automatiquement à partir du fichier CSV de répartition

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_PROJECT_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Variables d\'environnement SUPABASE_URL et SUPABASE_ANON_KEY requises');
    console.error('   Vérifiez vos variables: SUPABASE_URL, VITE_SUPABASE_URL, SUPABASE_ANON_KEY, VITE_SUPABASE_ANON_KEY');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Données extraites du fichier CSV
const agentGeographicData = {
  "AKOHONWE J�r�me": {
    "departement": "N/A",
    "commune": "BANTE",
    "arrondissement": "BANTE CENTRE",
    "village": "BASSON",
    "totalProducteurs": 44,
    "ucas": [
      "UCA 3 : OWODE",
      "UCA 4 : KANI IFE ARAWA"
    ],
    "totalZones": 7,
    "allLocations": 5
  },
  "AKPO Ir�n�e": {
    "departement": "COLLINES",
    "commune": "BANTE",
    "arrondissement": "PIRA",
    "village": "IDI-OGOU",
    "totalProducteurs": 55,
    "ucas": [
      "UCA 3 : IRE WOLE",
      "UCA 5 : EGBINYEWA"
    ],
    "totalZones": 6,
    "allLocations": 5
  },
  "KASSO N'GOBI Marie": {
    "departement": "COLLINES",
    "commune": "BANT�",
    "arrondissement": "GOUKA",
    "village": "GBEDJE",
    "totalProducteurs": 30,
    "ucas": [
      "UCA 2 : KASSOWOKPO"
    ],
    "totalZones": 5,
    "allLocations": 5
  },
  "AHAMIDE Samson": {
    "departement": "Collines",
    "commune": "Dassa-Zoum�",
    "arrondissement": "KPINGNI",
    "village": "TOGON",
    "totalProducteurs": 31,
    "ucas": [
      "UCA 3 : GLEGNON"
    ],
    "totalZones": 9,
    "allLocations": 8
  },
  "DAHOU Gloria": {
    "departement": "Collines",
    "commune": "DASSA-ZOUME",
    "arrondissement": "KERE",
    "village": "ODO-OTCHERE",
    "totalProducteurs": 33,
    "ucas": [
      "UCA 1 : IFEDOUN"
    ],
    "totalZones": 9,
    "allLocations": 9
  },
  "HOUNGNINOU Gr�ce": {
    "departement": "Collines",
    "commune": "DASSA-ZOUME",
    "arrondissement": "KERE",
    "village": "ITAGUI",
    "totalProducteurs": 28,
    "ucas": [
      "UCA 4 : IMANLE"
    ],
    "totalZones": 6,
    "allLocations": 6
  },
  "DJEGO Roland": {
    "departement": "Collines",
    "commune": "DASSA-ZOUME",
    "arrondissement": "LEMA",
    "village": "lema centre",
    "totalProducteurs": 43,
    "ucas": [
      "UCA 2 : ADJAGUN LUWI",
      "UCA 3 : ITCHEDOUN"
    ],
    "totalZones": 7,
    "allLocations": 6
  },
  "TAMEGNON Armand": {
    "departement": "COLLINES",
    "commune": "DASSA-ZOUME",
    "arrondissement": "SOCLOGBO",
    "village": "DJIGBE",
    "totalProducteurs": 25,
    "ucas": [
      "UCA 3 : GBEDOGO"
    ],
    "totalZones": 7,
    "allLocations": 7
  },
  "ASSOGBA Mireille": {
    "departement": "Zou",
    "commune": "Djidja",
    "arrondissement": "DJIDJA-CENTRE",
    "village": "KPETEKI",
    "totalProducteurs": 37,
    "ucas": [
      "UCA 3 : Nouwagnon"
    ],
    "totalZones": 7,
    "allLocations": 7
  },
  "KOTCHEDJO Lucien": {
    "departement": "Zou",
    "commune": "Djidja",
    "arrondissement": "AGOUNA",
    "village": "ASSAN",
    "totalProducteurs": 34,
    "ucas": [
      "UCA 2 : ALLOWANOU"
    ],
    "totalZones": 7,
    "allLocations": 7
  },
  "YEBADOKPO Uriel": {
    "departement": "Zou",
    "commune": "Djidja",
    "arrondissement": "DAN",
    "village": "ASSEGON/ DRIDJI",
    "totalProducteurs": 22,
    "ucas": [
      "UCA 2 : YANINGBO"
    ],
    "totalZones": 6,
    "allLocations": 6
  },
  "ADIDEMIN Patrice": {
    "departement": "COLLINES",
    "commune": "GLAZOUE",
    "arrondissement": "THIO",
    "village": "AGOUAGON",
    "totalProducteurs": 46,
    "ucas": [
      "UCA 4 : BELLE TOMATE"
    ],
    "totalZones": 8,
    "allLocations": 8
  },
  "DAGAN Solange": {
    "departement": "COLLINES",
    "commune": "GLAZOUE",
    "arrondissement": "SOKPONTA",
    "village": "AKOUEGBA",
    "totalProducteurs": 49,
    "ucas": [
      "UCA 3 : KADJOGBE",
      "UCA 4 : ITCHEDOUN"
    ],
    "totalZones": 6,
    "allLocations": 5
  },
  "DOSSA Jacques": {
    "departement": "COLLINES",
    "commune": "GLAZOUE",
    "arrondissement": "AKLAMKPA",
    "village": "DJANMANDJI",
    "totalProducteurs": 88,
    "ucas": [
      "UCA 1 : AYIDEKON",
      "UCA 2 : AYIDEKON",
      "UCA 3 : FEWANOU"
    ],
    "totalZones": 9,
    "allLocations": 7
  },
  "HOUEHOU Marcel": {
    "departement": "COLLINES",
    "commune": "Glazou�",
    "arrondissement": "Kpakpaza",
    "village": "Yawa",
    "totalProducteurs": 28,
    "ucas": [
      "UCA 1 : IREDE"
    ],
    "totalZones": 5,
    "allLocations": 5
  },
  "HOUNDETE Marc": {
    "departement": "COLLINES",
    "commune": "GLAZOUE",
    "arrondissement": "MAGOUMI",
    "village": "MONSO",
    "totalProducteurs": 43,
    "ucas": [
      "UCA 1 : ITCHEDOUN",
      "UCA 2 : TOJO-OKO"
    ],
    "totalZones": 5,
    "allLocations": 4
  },
  "ADIKPETO Judicael": {
    "departement": "COLLINES",
    "commune": "OUESSE",
    "arrondissement": "Odougba",
    "village": "Odougba",
    "totalProducteurs": 33,
    "ucas": [
      "UCA 4 : VINANSE"
    ],
    "totalZones": 6,
    "allLocations": 6
  },
  "ODAH Blanche": {
    "departement": "COLLINES",
    "commune": "OUESSE",
    "arrondissement": "OUESSE CENTRE",
    "village": "OUESSE AIZON",
    "totalProducteurs": 63,
    "ucas": [
      "UCA 3 : FIFAME",
      "UCA 4 : MAKPONDEHOU"
    ],
    "totalZones": 8,
    "allLocations": 7
  },
  "TOSSA Darius": {
    "departement": "COLLINES",
    "commune": "OUESSE",
    "arrondissement": "DJEGBE",
    "village": "LOKOSSA",
    "totalProducteurs": 41,
    "ucas": [
      "UCA 4 : DJEGBE-LOKOSSA"
    ],
    "totalZones": 6,
    "allLocations": 6
  },
  "EDAH Aubine": {
    "departement": "COLLINES",
    "commune": "SAVALOU",
    "arrondissement": "LOGOZOHE",
    "village": "BAME",
    "totalProducteurs": 34,
    "ucas": [
      "UCA 3 : DADONNOU- SOGBE",
      "UCA 5 : VINANSSOUDO"
    ],
    "totalZones": 6,
    "allLocations": 5
  },
  "KOUTOULE Bertin": {
    "departement": "COLLINES",
    "commune": "SAVALOU",
    "arrondissement": "DOUME",
    "village": "BEBIANIE",
    "totalProducteurs": 45,
    "ucas": [
      "UCA 2 : KAGBARAWA"
    ],
    "totalZones": 11,
    "allLocations": 10
  },
  "KPOSSOU R�ne": {
    "departement": "COLLINES",
    "commune": "SAVALOU",
    "arrondissement": "GOBADA",
    "village": "GOBADA",
    "totalProducteurs": 23,
    "ucas": [
      "PADIAP",
      "UCA 5 : FIFONSI"
    ],
    "totalZones": 11,
    "allLocations": 8
  },
  "LAWIN Josiane": {
    "departement": "COLLINES",
    "commune": "SAVALOU",
    "arrondissement": "OUESSE",
    "village": "AKETE",
    "totalProducteurs": 57,
    "ucas": [
      "UCA 1 : ADRAGNON",
      "UCA 2 : ALLOWANOU 1",
      "UCA 3 : ALLOWANOU 2"
    ],
    "totalZones": 8,
    "allLocations": 5
  },
  "BEHANZIN Emmanuel": {
    "departement": "COLLINES",
    "commune": "SAVE",
    "arrondissement": "OKPARA",
    "village": "KPADO (OKE OWO)",
    "totalProducteurs": 30,
    "ucas": [
      "UCA 4 : FIFA"
    ],
    "totalZones": 4,
    "allLocations": 4
  },
  "LASSISSI Fassilath": {
    "departement": "COLLINES",
    "commune": "SAVE",
    "arrondissement": "SAKIN",
    "village": "OUOGHI GARE",
    "totalProducteurs": 49,
    "ucas": [
      "UCA 1 : EKOGNON",
      "UCA 4 : ASSEKE"
    ],
    "totalZones": 9,
    "allLocations": 6
  },
  "ASSOGBA Calvi": {
    "departement": "COLLINES",
    "commune": "SAV�",
    "arrondissement": "OFF�",
    "village": "AYEDJOKO",
    "totalProducteurs": 46,
    "ucas": [
      "UCA 2 : ITCHEDOUN",
      "UCA 4 : KACHICHE"
    ],
    "totalZones": 12,
    "allLocations": 8
  }
};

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
        
        console.log(`📊 ${users.length} utilisateurs trouvés`);
        
        // Filtrer les agents PADIAP
        const padiapAgents = users.filter(user => 
            user.project_name === 'PADIAP' || 
            user.project_name === 'PADAP' ||
            user.email?.includes('padiap') ||
            user.email?.includes('padap')
        );
        
        console.log(`🎯 ${padiapAgents.length} agents PADIAP trouvés`);
        
        let updatedCount = 0;
        let notFoundCount = 0;
        
        // Mettre à jour chaque agent
        for (const agent of padiapAgents) {
            const agentName = agent.name;
            let geographicData = agentGeographicData[agentName];
            
            // Si pas trouvé directement, essayer la correspondance approchée
            if (!geographicData) {
                geographicData = findBestMatch(agentName, agentGeographicData);
            }
            
            if (geographicData) {
                console.log(`🔄 Mise à jour de ${agentName}...`);
                
                const { error: updateError } = await supabase
                    .from('users')
                    .update({
                        departement: geographicData.departement,
                        commune: geographicData.commune,
                        arrondissement: geographicData.arrondissement,
                        village: geographicData.village
                    })
                    .eq('id', agent.id);
                
                if (updateError) {
                    console.error(`❌ Erreur mise à jour ${agentName}:`, updateError);
                } else {
                    console.log(`✅ ${agentName} mis à jour:`);
                    console.log(`   🏘️  Commune: ${geographicData.commune}`);
                    console.log(`   🏛️  Arrondissement: ${geographicData.arrondissement}`);
                    console.log(`   🏡 Village: ${geographicData.village}`);
                    console.log(`   🗺️  Département: ${geographicData.departement}`);
                    updatedCount++;
                }
            } else {
                console.log(`⚠️  Données géographiques non trouvées pour: ${agentName}`);
                notFoundCount++;
            }
        }
        
        console.log('\n📊 RÉSULTATS DE LA MISE À JOUR');
        console.log('=' .repeat(40));
        console.log(`✅ Agents mis à jour: ${updatedCount}`);
        console.log(`⚠️  Agents non trouvés: ${notFoundCount}`);
        console.log(`📈 Total agents PADIAP: ${padiapAgents.length}`);
        
        if (updatedCount > 0) {
            console.log('\n🎉 Mise à jour terminée avec succès!');
        } else {
            console.log('\n❌ Aucune mise à jour effectuée');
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
        .replace(/[\u0300-\u036f]/g, '') // Supprimer les accents
        .trim();
    
    for (const name of names) {
        const normalizedCsvName = name
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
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

// Exécuter la mise à jour
updateAgentGeographicData().then(() => {
    console.log('\n🏁 Script terminé');
    process.exit(0);
}).catch(error => {
    console.error('❌ Erreur fatale:', error);
    process.exit(1);
});
