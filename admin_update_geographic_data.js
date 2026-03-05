// Script pour créer un endpoint d'administration pour mettre à jour les données géographiques
// À ajouter dans server.js

// Endpoint pour mettre à jour les données géographiques des agents PADIAP
app.post('/api/admin/update-agents-geographic-data', authenticateToken, async (req, res) => {
    try {
        // Vérifier que l'utilisateur est admin ou superadmin
        const userRole = req.user?.role?.toLowerCase();
        if (!['admin', 'superadmin'].includes(userRole)) {
            return res.status(403).json({ error: 'Accès réservé aux administrateurs' });
        }

        // Données extraites du fichier CSV
        const agentGeographicData = {
            "AKOHONWE Jérôme": {
                "departement": "N/A",
                "commune": "BANTE",
                "arrondissement": "BANTE",
                "village": "LOUGBA",
                "totalProducteurs": 30,
                "totalZones": 8,
                "allLocations": 4
            },
            "AKPO Irénée": {
                "departement": "COLLINES",
                "commune": "BANTE",
                "arrondissement": "PIRA",
                "village": "IDI-OGOU",
                "totalProducteurs": 40,
                "totalZones": 6,
                "allLocations": 3
            },
            "KASSO N'GOBI Marie": {
                "departement": "COLLINES",
                "commune": "BANTÉ",
                "arrondissement": "GOUKA",
                "village": "SAKO",
                "totalProducteurs": 30,
                "totalZones": 5,
                "allLocations": 4
            },
            "AHAMIDE Samson": {
                "departement": "COLLINES",
                "commune": "DASSA",
                "arrondissement": "PAOUIGNAN",
                "village": "GBOWELE",
                "totalProducteurs": 2,
                "totalZones": 5,
                "allLocations": 4
            },
            "DAHOU Gloria": {
                "departement": "Collines",
                "commune": "DASSA-ZOUME",
                "arrondissement": "KERE",
                "village": "ODO-OTCHERE",
                "totalProducteurs": 33,
                "totalZones": 9,
                "allLocations": 5
            },
            "HOUNGNINOU Grâce": {
                "departement": "Collines",
                "commune": "DASSA-ZOUME",
                "arrondissement": "KERE",
                "village": "ITAGUI",
                "totalProducteurs": 28,
                "totalZones": 6,
                "allLocations": 6
            },
            "DJEGO Roland": {
                "departement": "Collines",
                "commune": "DASSA-ZOUME",
                "arrondissement": "LEMA",
                "village": "lema centre",
                "totalProducteurs": 43,
                "totalZones": 7,
                "allLocations": 6
            },
            "TAMEGNON Armand": {
                "departement": "COLLINES",
                "commune": "DASSA-ZOUME",
                "arrondissement": "SOCLOGBO",
                "village": "DJIGBE",
                "totalProducteurs": 25,
                "totalZones": 7,
                "allLocations": 7
            },
            "ASSOGBA Mireille": {
                "departement": "Zou",
                "commune": "Djidja",
                "arrondissement": "DJIDJA-CENTRE",
                "village": "KPETEKI",
                "totalProducteurs": 37,
                "totalZones": 7,
                "allLocations": 7
            },
            "KOTCHEDJO Lucien": {
                "departement": "Zou",
                "commune": "Djidja",
                "arrondissement": "AGOUNA",
                "village": "ASSAN",
                "totalProducteurs": 34,
                "totalZones": 7,
                "allLocations": 7
            },
            "YEBADOKPO Uriel": {
                "departement": "Zou",
                "commune": "Djidja",
                "arrondissement": "DAN",
                "village": "ASSEGON/ DRIDJI",
                "totalProducteurs": 22,
                "totalZones": 6,
                "allLocations": 6
            },
            "ADIDEMIN Patrice": {
                "departement": "COLLINES",
                "commune": "GLAZOUE",
                "arrondissement": "THIO",
                "village": "AGOUAGON",
                "totalProducteurs": 46,
                "totalZones": 8,
                "allLocations": 8
            },
            "DAGAN Solange": {
                "departement": "COLLINES",
                "commune": "GLAZOUE",
                "arrondissement": "SOKPONTA",
                "village": "AKOUEGBA",
                "totalProducteurs": 49,
                "totalZones": 6,
                "allLocations": 5
            },
            "DOSSA Jacques": {
                "departement": "COLLINES",
                "commune": "GLAZOUE",
                "arrondissement": "AKLAMKPA",
                "village": "DJANMANDJI",
                "totalProducteurs": 88,
                "totalZones": 9,
                "allLocations": 7
            },
            "HOUEHOU Marcel": {
                "departement": "COLLINES",
                "commune": "Glazoué",
                "arrondissement": "Kpakpaza",
                "village": "Yawa",
                "totalProducteurs": 28,
                "totalZones": 5,
                "allLocations": 5
            },
            "HOUNDETE Marc": {
                "departement": "COLLINES",
                "commune": "GLAZOUE",
                "arrondissement": "MAGOUMI",
                "village": "MONSO",
                "totalProducteurs": 43,
                "totalZones": 5,
                "allLocations": 4
            },
            "ADIKPETO Judicael": {
                "departement": "COLLINES",
                "commune": "OUESSE",
                "arrondissement": "Odougba",
                "village": "Odougba",
                "totalProducteurs": 33,
                "totalZones": 6,
                "allLocations": 6
            },
            "ODAH Blanche": {
                "departement": "COLLINES",
                "commune": "OUESSE",
                "arrondissement": "OUESSE CENTRE",
                "village": "OUESSE AIZON",
                "totalProducteurs": 63,
                "totalZones": 8,
                "allLocations": 7
            },
            "TOSSA Darius": {
                "departement": "COLLINES",
                "commune": "OUESSE",
                "arrondissement": "DJEGBE",
                "village": "LOKOSSA",
                "totalProducteurs": 41,
                "totalZones": 6,
                "allLocations": 6
            },
            "EDAH Aubine": {
                "departement": "COLLINES",
                "commune": "SAVALOU",
                "arrondissement": "LOGOZOHE",
                "village": "BAME",
                "totalProducteurs": 34,
                "totalZones": 6,
                "allLocations": 5
            },
            "KOUTOULE Bertin": {
                "departement": "COLLINES",
                "commune": "SAVALOU",
                "arrondissement": "DOUME",
                "village": "BEBIANIE",
                "totalProducteurs": 45,
                "totalZones": 11,
                "allLocations": 10
            },
            "KPOSSOU René": {
                "departement": "COLLINES",
                "commune": "SAVALOU",
                "arrondissement": "GOBADA",
                "village": "GOBADA",
                "totalProducteurs": 23,
                "totalZones": 11,
                "allLocations": 8
            },
            "LAWIN Josiane": {
                "departement": "COLLINES",
                "commune": "SAVALOU",
                "arrondissement": "OUESSE",
                "village": "AKETE",
                "totalProducteurs": 57,
                "totalZones": 8,
                "allLocations": 5
            },
            "BEHANZIN Emmanuel": {
                "departement": "COLLINES",
                "commune": "SAVE",
                "arrondissement": "OKPARA",
                "village": "KPADO (OKE OWO)",
                "totalProducteurs": 30,
                "totalZones": 4,
                "allLocations": 4
            },
            "LASSISSI Fassilath": {
                "departement": "COLLINES",
                "commune": "SAVE",
                "arrondissement": "SAKIN",
                "village": "OUOGHI GARE",
                "totalProducteurs": 49,
                "totalZones": 9,
                "allLocations": 6
            },
            "ASSOGBA Calvi": {
                "departement": "COLLINES",
                "commune": "SAVÉ",
                "arrondissement": "OFFÈ",
                "village": "AYEDJOKO",
                "totalProducteurs": 46,
                "totalZones": 12,
                "allLocations": 8
            }
        };

        // Fonction pour faire correspondre les noms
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

        // Récupérer tous les utilisateurs
        const { data: users, error: fetchError } = await supabase
            .from('users')
            .select('id, name, email, project_name');
        
        if (fetchError) {
            console.error('❌ Erreur récupération utilisateurs:', fetchError);
            return res.status(500).json({ error: 'Erreur récupération utilisateurs', details: fetchError });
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
        const updateResults = [];
        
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
                    updateResults.push({
                        agent: agentName,
                        status: 'error',
                        error: updateError.message
                    });
                } else {
                    console.log(`✅ ${agentName} mis à jour:`);
                    console.log(`   🏘️  Commune: ${geographicData.commune}`);
                    console.log(`   🏛️  Arrondissement: ${geographicData.arrondissement}`);
                    console.log(`   🏡 Village: ${geographicData.village}`);
                    console.log(`   🗺️  Département: ${geographicData.departement}`);
                    updatedCount++;
                    updateResults.push({
                        agent: agentName,
                        status: 'success',
                        data: {
                            commune: geographicData.commune,
                            arrondissement: geographicData.arrondissement,
                            village: geographicData.village,
                            departement: geographicData.departement
                        }
                    });
                }
            } else {
                console.log(`⚠️  Données géographiques non trouvées pour: ${agentName}`);
                notFoundCount++;
                updateResults.push({
                    agent: agentName,
                    status: 'not_found'
                });
            }
        }
        
        console.log('\n📊 RÉSULTATS DE LA MISE À JOUR');
        console.log('='.repeat(40));
        console.log(`✅ Agents mis à jour: ${updatedCount}`);
        console.log(`⚠️  Agents non trouvés: ${notFoundCount}`);
        console.log(`📈 Total agents PADIAP: ${padiapAgents.length}`);
        
        const result = {
            success: true,
            message: 'Mise à jour terminée',
            statistics: {
                totalAgents: padiapAgents.length,
                updatedCount,
                notFoundCount
            },
            results: updateResults
        };
        
        if (updatedCount > 0) {
            console.log('\n🎉 Mise à jour terminée avec succès!');
            return res.json(result);
        } else {
            console.log('\n❌ Aucune mise à jour effectuée');
            return res.status(400).json({
                ...result,
                success: false,
                message: 'Aucune mise à jour effectuée'
            });
        }
        
    } catch (error) {
        console.error('❌ Erreur inattendue:', error);
        return res.status(500).json({ 
            error: 'Erreur inattendue', 
            details: error.message 
        });
    }
});
