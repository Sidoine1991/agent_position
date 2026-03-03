require('dotenv').config();
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Charger les variables d'environnement
try {
  require('dotenv').config({ path: path.join(__dirname, '.env'), override: true });
  require('dotenv').config({ path: path.join(__dirname, 'web/.env'), override: false });
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_PROJECT_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
} catch { }

const supabaseUrlRaw = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseUrl = typeof supabaseUrlRaw === 'string'
  ? supabaseUrlRaw.trim().replace(/\/+$/, '')
  : '';
const supabaseKeyRaw = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY
  || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const supabaseKey = typeof supabaseKeyRaw === 'string' ? supabaseKeyRaw.trim() : '';

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('🔍 VÉRIFICATION DE FRANCKLIN - SUPERVISEUR PADIAP');
console.log('='.repeat(80));
console.log('Recherche de Francklin comme superviseur PADIAP');
console.log('='.repeat(80));

async function verifierFrancklinSuperviseur() {
  try {
    // 1. Récupérer tous les utilisateurs
    console.log('📋 Récupération de tous les utilisateurs...');
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (usersError) {
      console.error('❌ Erreur récupération utilisateurs:', usersError.message);
      return;
    }
    
    console.log(`✅ ${users.length} utilisateurs trouvés dans la base`);
    
    // 2. Rechercher Francklin avec différentes variations
    console.log('\n🔍 Recherche de Francklin...');
    
    const variationsFrancklin = [
      'francklin',
      'franklin',
      'franclin',
      'franklin'
    ];
    
    let francklinTrouve = null;
    
    // Chercher dans tous les noms
    for (const variation of variationsFrancklin) {
      const found = users.find(user => 
        user.name && user.name.toLowerCase().includes(variation)
      );
      if (found) {
        francklinTrouve = found;
        console.log(`✅ Trouvé avec variation "${variation}":`);
        break;
      }
    }
    
    // 3. Analyser si Francklin est trouvé
    if (francklinTrouve) {
      console.log('👤 INFORMATIONS DE FRANCKLIN:');
      console.log(`   Nom: ${francklinTrouve.name || 'N/A'}`);
      console.log(`   Email: ${francklinTrouve.email || 'N/A'}`);
      console.log(`   Téléphone: ${francklinTrouve.phone || 'N/A'}`);
      console.log(`   Rôle: ${francklinTrouve.role || 'N/A'}`);
      console.log(`   Validé: ${francklinTrouve.is_verified ? 'Oui' : 'Non'}`);
      console.log(`   Projet: ${francklinTrouve.project_name || 'N/A'}`);
      console.log(`   Département: ${francklinTrouve.departement || 'N/A'}`);
      console.log(`   Commune: ${francklinTrouve.commune || 'N/A'}`);
      console.log(`   Village: ${francklinTrouve.village || 'N/A'}`);
      console.log(`   Date inscription: ${francklinTrouve.created_at ? new Date(francklinTrouve.created_at).toLocaleDateString('fr-FR') : 'N/A'}`);
      
      // Vérifier s'il est superviseur/admin
      const estSuperviseur = francklinTrouve.role && (
        francklinTrouve.role.toLowerCase() === 'supervisor' || 
        francklinTrouve.role.toLowerCase() === 'admin'
      );
      
      console.log(`   🎭 Est superviseur/admin: ${estSuperviseur ? 'Oui' : 'Non'}`);
      
      // Vérifier s'il est lié à PADIAP
      const estPadiap = 
        (francklinTrouve.project_name && francklinTrouve.project_name.toLowerCase().includes('padiap')) ||
        (francklinTrouve.departement && francklinTrouve.departement.toLowerCase().includes('padiap')) ||
        (francklinTrouve.commune && francklinTrouve.commune.toLowerCase().includes('padiap')) ||
        (francklinTrouve.village && francklinTrouve.village.toLowerCase().includes('padiap')) ||
        (francklinTrouve.email && francklinTrouve.email.toLowerCase().includes('padiap'));
      
      console.log(`   🏢 Est lié à PADIAP: ${estPadiap ? 'Oui' : 'Non'}`);
      
      // Statut final
      const estSuperviseurPadiap = estSuperviseur && estPadiap;
      console.log(`   📊 Statut final: ${estSuperviseurPadiap ? '✅ Superviseur PADIAP confirmé' : '❌ Pas superviseur PADIAP'}`);
      
    } else {
      console.log('❌ Francklin NON trouvé dans la base de données');
      
      // Chercher des noms similaires
      console.log('\n🔍 Recherche de noms similaires...');
      const nomsSimilaires = users.filter(user => 
        user.name && (
          user.name.toLowerCase().includes('fran') ||
          user.name.toLowerCase().includes('frank') ||
          user.name.toLowerCase().includes('lin')
        )
      );
      
      if (nomsSimilaires.length > 0) {
        console.log('📝 Noms similaires trouvés:');
        nomsSimilaires.forEach((user, index) => {
          console.log(`${(index + 1).toString().padStart(2, ' ')}. ${user.name || 'N/A'} - ${user.email || 'N/A'} (${user.role || 'N/A'})`);
        });
      } else {
        console.log('📝 Aucun nom similaire trouvé');
      }
    }
    
    // 4. Analyser la situation actuelle des superviseurs PADIAP
    console.log('\n📊 SITUATION ACTUELLE DES SUPERVISEURS PADIAP:');
    
    const superviseursPadiap = users.filter(user => {
      const estSuperviseur = user.role && (
        user.role.toLowerCase() === 'supervisor' || 
        user.role.toLowerCase() === 'admin'
      );
      const estPadiap = 
        (user.project_name && user.project_name.toLowerCase().includes('padiap')) ||
        (user.departement && user.departement.toLowerCase().includes('padiap')) ||
        (user.commune && user.commune.toLowerCase().includes('padiap')) ||
        (user.village && user.village.toLowerCase().includes('padiap')) ||
        (user.email && user.email.toLowerCase().includes('padiap'));
      
      return estSuperviseur && estPadiap;
    });
    
    console.log(`👨‍💼 Superviseurs PADIAP trouvés: ${superviseursPadiap.length}`);
    
    if (superviseursPadiap.length > 0) {
      console.log('\n📋 LISTE DES SUPERVISEURS PADIAP:');
      superviseursPadiap.forEach((sup, index) => {
        const statut = sup.is_verified ? '✅ Validé' : '⏳ En attente';
        const estFrancklin = sup.name && sup.name.toLowerCase().includes('franck');
        const marque = estFrancklin ? ' 👉 CIBLE' : '';
        
        console.log(`${(index + 1).toString().padStart(2, ' ')}. ${sup.name || 'N/A'}${marque}`);
        console.log(`   📧 ${sup.email || 'N/A'}`);
        console.log(`   🎭 ${sup.role || 'N/A'} - ${statut}`);
        console.log(`   📅 ${sup.created_at ? new Date(sup.created_at).toLocaleDateString('fr-FR') : 'N/A'}`);
        console.log('');
      });
    }
    
    // 5. Générer le rapport
    const rapport = {
      date_verification: new Date().toISOString(),
      cible: 'Francklin - Superviseur PADIAP',
      resultat: {
        trouve: francklinTrouve !== null,
        informations: francklinTrouve || null,
        est_superviseur: francklinTrouve ? (
          francklinTrouve.role && (
            francklinTrouve.role.toLowerCase() === 'supervisor' || 
            francklinTrouve.role.toLowerCase() === 'admin'
          )
        ) : false,
        est_padiap: francklinTrouve ? (
          (francklinTrouve.project_name && francklinTrouve.project_name.toLowerCase().includes('padiap')) ||
          (francklinTrouve.departement && francklinTrouve.departement.toLowerCase().includes('padiap')) ||
          (francklinTrouve.commune && francklinTrouve.commune.toLowerCase().includes('padiap')) ||
          (francklinTrouve.village && francklinTrouve.village.toLowerCase().includes('padiap')) ||
          (francklinTrouve.email && francklinTrouve.email.toLowerCase().includes('padiap'))
        ) : false,
        statut_final: francklinTrouve ? null : 'Non trouvé'
      },
      superviseurs_padiap_actuels: superviseursPadiap.map(sup => ({
        nom: sup.name,
        email: sup.email,
        role: sup.role,
        valide: sup.is_verified,
        date_inscription: sup.created_at,
        est_francklin: sup.name && sup.name.toLowerCase().includes('franck')
      })),
      recommandations: []
    };
    
    // 6. Générer des recommandations
    if (!francklinTrouve) {
      rapport.recommandations.push('Francklin n\'est pas inscrit dans la plateforme');
      rapport.recommandations.push('Inviter Francklin à s\'inscrire comme superviseur PADIAP');
    } else if (!rapport.resultat.est_superviseur) {
      rapport.recommandations.push('Francklin est inscrit mais n\'a pas le rôle de superviseur');
      rapport.recommandations.push('Mettre à jour le rôle de Francklin vers superviseur/admin');
    } else if (!rapport.resultat.est_padiap) {
      rapport.recommandations.push('Francklin est superviseur mais n\'est pas lié au projet PADIAP');
      rapport.recommandations.push('Associer Francklin au projet PADIAP');
    } else if (!francklinTrouve.is_verified) {
      rapport.recommandations.push('Francklin est superviseur PADIAP mais son inscription n\'est pas validée');
      rapport.recommandations.push('Valider l\'inscription de Francklin');
    } else {
      rapport.recommandations.push('Francklin est correctement inscrit comme superviseur PADIAP validé');
    }
    
    if (superviseursPadiap.length < 2) {
      rapport.recommandations.push(`Il manque ${2 - superviseursPadiap.length} superviseur(s) pour atteindre l'objectif de 2`);
    }
    
    // 7. Sauvegarder le rapport
    const rapportFileName = `verification_francklin_superviseur_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}.json`;
    await require('fs').promises.writeFile(rapportFileName, JSON.stringify(rapport, null, 2));
    
    console.log(`\n💾 Rapport détaillé sauvegardé dans: ${rapportFileName}`);
    
    // 8. Afficher les recommandations
    if (rapport.recommandations.length > 0) {
      console.log('\n💡 RECOMMANDATIONS:');
      rapport.recommandations.forEach((rec, index) => {
        console.log(`${(index + 1).toString().padStart(2, ' ')}. ${rec}`);
      });
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('🎉 VÉRIFICATION TERMINÉE');
    console.log('='.repeat(80));
    
    return rapport;
    
  } catch (error) {
    console.error('❌ Erreur vérification:', error.message);
    throw error;
  }
}

// Exécuter la vérification
verifierFrancklinSuperviseur().catch(console.error);
