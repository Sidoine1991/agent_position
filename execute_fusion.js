// Script pour fusionner les doublons selon le rapport généré
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function fusionnerDoublons() {
    try {
        console.log('🔧 FUSION DES DOUBLONS SELON LE RAPPORT...');
        
        // Données du rapport
        const agentPrincipal = { id: 177, name: 'HOUEHOU Marcel' };
        const agentSecondaire = { id: 180, name: 'HOUEHOU MARCEL' };
        
        console.log(`\n📋 Fusion de "${agentSecondaire.name}" (ID: ${agentSecondaire.id}) vers "${agentPrincipal.name}" (ID: ${agentPrincipal.id})`);
        
        // 1. Mettre à jour les planifications
        console.log('\n1️⃣ Mise à jour des planifications...');
        const { data: planifs, error: errorPlanifs } = await supabase
            .from('planifications')
            .select('*')
            .eq('user_id', agentSecondaire.id);
        
        if (errorPlanifs) {
            console.error('❌ Erreur récupération planifications:', errorPlanifs);
        } else {
            console.log(`📊 ${planifs.length} planifications trouvées`);
            
            for (const planif of planifs) {
                const { error } = await supabase
                    .from('planifications')
                    .update({ user_id: agentPrincipal.id })
                    .eq('id', planif.id);
                
                if (error) {
                    console.error(`❌ Erreur mise à jour planification ${planif.id}:`, error);
                } else {
                    console.log(`✅ Planification ${planif.id} mise à jour`);
                }
            }
        }
        
        // 2. Mettre à jour les présences
        console.log('\n2️⃣ Mise à jour des présences...');
        const { data: presences, error: errorPresences } = await supabase
            .from('presences')
            .select('*')
            .eq('user_id', agentSecondaire.id);
        
        if (errorPresences) {
            console.error('❌ Erreur récupération présences:', errorPresences);
        } else {
            console.log(`📊 ${presences.length} présences trouvées`);
            
            for (const presence of presences) {
                const { error } = await supabase
                    .from('presences')
                    .update({ user_id: agentPrincipal.id })
                    .eq('id', presence.id);
                
                if (error) {
                    console.error(`❌ Erreur mise à jour présence ${presence.id}:`, error);
                } else {
                    console.log(`✅ Présence ${presence.id} mise à jour`);
                }
            }
        }
        
        // 3. Mettre à jour les checkins
        console.log('\n3️⃣ Mise à jour des checkins...');
        const { data: checkins, error: errorCheckins } = await supabase
            .from('checkins')
            .select('*')
            .eq('user_id', agentSecondaire.id);
        
        if (errorCheckins) {
            console.error('❌ Erreur récupération checkins:', errorCheckins);
        } else {
            console.log(`📊 ${checkins.length} checkins trouvés`);
            
            for (const checkin of checkins) {
                const { error } = await supabase
                    .from('checkins')
                    .update({ user_id: agentPrincipal.id })
                    .eq('id', checkin.id);
                
                if (error) {
                    console.error(`❌ Erreur mise à jour checkin ${checkin.id}:`, error);
                } else {
                    console.log(`✅ Checkin ${checkin.id} mis à jour`);
                }
            }
        }
        
        // 4. Vérifier qu'il n'y a plus de références à l'agent secondaire
        console.log('\n4️⃣ Vérification des références restantes...');
        
        const { data: remainingPlanifs } = await supabase
            .from('planifications')
            .select('count')
            .eq('user_id', agentSecondaire.id);
        
        const { data: remainingPresences } = await supabase
            .from('presences')
            .select('count')
            .eq('user_id', agentSecondaire.id);
        
        const { data: remainingCheckins } = await supabase
            .from('checkins')
            .select('count')
            .eq('user_id', agentSecondaire.id);
        
        console.log(`📊 Références restantes - Planifications: ${remainingPlanifs?.length || 0}, Présences: ${remainingPresences?.length || 0}, Checkins: ${remainingCheckins?.length || 0}`);
        
        if ((remainingPlanifs?.length || 0) === 0 && (remainingPresences?.length || 0) === 0 && (remainingCheckins?.length || 0) === 0) {
            console.log('\n5️⃣ Suppression de l\'agent secondaire...');
            
            const { error } = await supabase
                .from('users')
                .delete()
                .eq('id', agentSecondaire.id);
            
            if (error) {
                console.error('❌ Erreur suppression agent:', error);
            } else {
                console.log(`✅ Agent ${agentSecondaire.name} (ID: ${agentSecondaire.id}) supprimé avec succès!`);
            }
        } else {
            console.log('\n⚠️  Impossible de supprimer l\'agent - il y a encore des références');
        }
        
        // 6. Vérification finale
        console.log('\n6️⃣ Vérification finale...');
        const { data: agentsRestants } = await supabase
            .from('users')
            .select('*')
            .or('project_name.ilike.%PADIAP%,project_name.ilike.%PADAP%');
        
        console.log(`📊 ${agentsRestants.length} agents restants après fusion`);
        
        // Vérifier s'il y a encore des doublons
        const noms = agentsRestants.map(a => a.name.toLowerCase().trim());
        const uniqueNoms = [...new Set(noms)];
        
        if (noms.length === uniqueNoms.length) {
            console.log('✅ Plus aucun doublon détecté!');
        } else {
            console.log('⚠️  Il reste encore des doublons potentiels');
        }
        
    } catch (error) {
        console.error('❌ Erreur inattendue:', error);
    }
}

// Exécuter la fusion
fusionnerDoublons();
