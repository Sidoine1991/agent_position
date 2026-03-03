#!/usr/bin/env node

/**
 * Script pour supprimer toutes les photos de présence stockées dans Supabase Storage
 * 
 * Ce script:
 * 1. Récupère toutes les entrées avec photo_url dans presence_validations
 * 2. Supprime les fichiers du Storage Supabase
 * 3. Met à jour la base de données pour mettre photo_url à NULL
 * 
 * Usage:
 *   node delete_all_photos.js [--dry-run] [--older-than-days <jours>]
 * 
 * Options:
 *   --dry-run          Affiche ce qui sera supprimé sans vraiment supprimer
 *   --older-than-days  Supprime seulement les photos plus anciennes que X jours
 * 
 * ATTENTION: Cette action est irréversible!
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Erreur: SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis dans le fichier .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Parser les arguments
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const olderThanDaysIndex = args.indexOf('--older-than-days');
const olderThanDays = olderThanDaysIndex >= 0 && args[olderThanDaysIndex + 1] 
  ? parseInt(args[olderThanDaysIndex + 1], 10) 
  : null;

console.log('🗑️  Suppression des photos de présence');
console.log('='.repeat(60));
if (dryRun) {
  console.log('⚠️  MODE DRY-RUN: Aucune suppression réelle ne sera effectuée\n');
}
if (olderThanDays) {
  console.log(`📅 Filtre: Photos de plus de ${olderThanDays} jours\n`);
}
console.log('='.repeat(60) + '\n');

/**
 * Parse le chemin Storage à partir d'une URL
 */
function parseStoragePath(photoUrl) {
  try {
    // Si c'est une URL complète de Supabase Storage
    const u = new URL(photoUrl);
    // Exemple: https://<project>.supabase.co/storage/v1/object/public/<bucket>/<path...>
    const parts = u.pathname.split('/').filter(Boolean);
    // Chercher "object" puis "public" puis bucket
    const objIdx = parts.indexOf('object');
    if (objIdx >= 0 && parts.length > objIdx + 2) {
      const bucket = parts[objIdx + 2];
      const path = parts.slice(objIdx + 3).join('/');
      return { bucket, path };
    }
    // Fallback: si path comme /<bucket>/<path...>
    if (parts.length >= 2) {
      return { bucket: parts[0], path: parts.slice(1).join('/') };
    }
  } catch (e) {
    // Pas une URL, essayer patterns relatifs
    const cleaned = photoUrl.replace(/^\/+/, '');
    const parts = cleaned.split('/').filter(Boolean);
    // Si commence par "object/public/<bucket>/..."
    if (parts[0] === 'object' && parts[2]) {
      return { bucket: parts[2], path: parts.slice(3).join('/') };
    }
    // Si commence par "public/<bucket>/..."
    if (parts[0] === 'public' && parts[1]) {
      return { bucket: parts[1], path: parts.slice(2).join('/') };
    }
    // Si commence par "<bucket>/..."
    if (parts.length >= 2) {
      return { bucket: parts[0], path: parts.slice(1).join('/') };
    }
  }
  return null;
}

/**
 * Supprime un objet du Storage
 */
async function deleteObject(bucket, path) {
  const url = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeURI(path)}`;
  const response = await fetch(url, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${supabaseKey}`,
      'apikey': supabaseKey,
    },
  });
  return response;
}

/**
 * Fonction principale
 */
async function main() {
  try {
    console.log('🔍 Recherche des photos à supprimer...\n');
    
    // Construire la requête
    let query = supabase
      .from('presence_validations')
      .select('id, photo_url, checkin_timestamp')
      .not('photo_url', 'is', null);
    
    // Appliquer le filtre de date si spécifié
    if (olderThanDays) {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
      query = query.lt('checkin_timestamp', cutoffDate.toISOString());
    }
    
    const { data: rows, error } = await query;
    
    if (error) {
      console.error('❌ Erreur lors de la récupération des données:', error.message);
      if (error.message.includes('exceed_storage_size_quota')) {
        console.error('\n⚠️  Quota de stockage Supabase dépassé');
        console.error('   Le service est restreint. Résolvez le quota avant de continuer.');
      }
      process.exit(1);
    }
    
    if (!rows || rows.length === 0) {
      console.log('✅ Aucune photo trouvée à supprimer');
      return;
    }
    
    console.log(`📊 ${rows.length} photo(s) trouvée(s)\n`);
    
    if (dryRun) {
      console.log('🔍 MODE DRY-RUN - Liste des photos qui seraient supprimées:\n');
      rows.slice(0, 10).forEach((row, index) => {
        console.log(`   ${index + 1}. ID: ${row.id}, URL: ${row.photo_url?.substring(0, 80)}...`);
      });
      if (rows.length > 10) {
        console.log(`   ... et ${rows.length - 10} autres`);
      }
      console.log(`\n💡 Pour vraiment supprimer, relancez sans --dry-run`);
      return;
    }
    
    // Pour vraiment supprimer, vous devez modifier cette variable
    const CONFIRM_DELETE = false; // Changez à true pour vraiment supprimer
    
    if (!CONFIRM_DELETE) {
      console.log(`⚠️  ATTENTION: Vous êtes sur le point de supprimer ${rows.length} photo(s)!`);
      console.log('   Cette action est IRRÉVERSIBLE.\n');
      console.log('   Pour vraiment supprimer:');
      console.log('   1. Ouvrez le fichier delete_all_photos.js');
      console.log('   2. Changez CONFIRM_DELETE de false à true (ligne ~150)');
      console.log('   3. Relancez le script\n');
      console.log('   OU utilisez --dry-run pour voir ce qui sera supprimé.\n');
      return;
    }
    
    const results = [];
    let successCount = 0;
    let errorCount = 0;
    
    console.log('🗑️  Suppression en cours...\n');
    
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const id = row.id;
      const photoUrl = row.photo_url;
      
      if (!photoUrl) {
        results.push({ id, photo_url: photoUrl, deleted: false, error: 'no photo_url' });
        errorCount++;
        continue;
      }
      
      const parsed = parseStoragePath(photoUrl);
      if (!parsed) {
        results.push({ id, photo_url: photoUrl, deleted: false, error: 'cannot parse bucket/path' });
        errorCount++;
        continue;
      }
      
      try {
        if ((i + 1) % 10 === 0) {
          process.stdout.write(`   📊 ${i + 1}/${rows.length} photos traitées...\r`);
        }
        
        // Supprimer l'objet du Storage
        const delRes = await deleteObject(parsed.bucket, parsed.path);
        
        if (delRes.status === 204 || delRes.status === 200) {
          // Mettre à jour la base de données
          const { error: updateError } = await supabase
            .from('presence_validations')
            .update({ photo_url: null, updated_at: new Date().toISOString() })
            .eq('id', id);
          
          if (!updateError) {
            results.push({ id, photo_url: photoUrl, deleted: true });
            successCount++;
          } else {
            results.push({ id, photo_url: photoUrl, deleted: false, error: `DB update failed: ${updateError.message}` });
            errorCount++;
          }
        } else if (delRes.status === 404) {
          // Objet non trouvé - nettoyer quand même la DB
          const { error: updateError } = await supabase
            .from('presence_validations')
            .update({ photo_url: null, updated_at: new Date().toISOString() })
            .eq('id', id);
          
          results.push({ id, photo_url: photoUrl, deleted: false, error: 'object not found (404) - DB cleared' });
          errorCount++;
        } else {
          const text = await delRes.text();
          results.push({ id, photo_url: photoUrl, deleted: false, error: `storage delete failed: ${delRes.status} ${text}` });
          errorCount++;
        }
      } catch (e) {
        results.push({ id, photo_url: photoUrl, deleted: false, error: `exception: ${e.message}` });
        errorCount++;
      }
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ Suppression terminée!');
    console.log('='.repeat(60));
    console.log(`📊 Statistiques:`);
    console.log(`   - Total traité: ${results.length}`);
    console.log(`   - Supprimées avec succès: ${successCount}`);
    console.log(`   - Erreurs: ${errorCount}`);
    
    if (errorCount > 0) {
      console.log(`\n⚠️  ${errorCount} erreur(s) détectée(s)`);
      console.log('   Les premières erreurs:');
      results.filter(r => !r.deleted).slice(0, 5).forEach(r => {
        console.log(`   - ID ${r.id}: ${r.error}`);
      });
    }
    
  } catch (error) {
    console.error('\n❌ Erreur fatale:', error.message);
    console.error(error);
    process.exit(1);
  }
}

// Exécuter le script
main();

