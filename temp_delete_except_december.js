#!/usr/bin/env node

/**
 * Script pour supprimer toutes les photos sauf celles de décembre 2025
 * 
 * Ce script:
 * 1. Conserve les photos de décembre 2025 (presences + checkins)
 * 2. Conserve toutes les photos de profil (users)
 * 3. Supprime les fichiers du Storage Supabase
 * 4. Met à jour la base de données pour mettre les URLs à NULL
 * 
 * Usage:
 *   node temp_delete_except_december.js [--dry-run]
 * 
 * Options:
 *   --dry-run    Affiche ce qui sera supprimé sans vraiment supprimer
 * 
 * ATTENTION: Cette action est irréversible!
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient('https://eoamsmtdspedumjmmeui.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y');

// Parser les arguments
const dryRun = process.argv.includes('--dry-run');

console.log('🗑️  Suppression des photos (sauf décembre 2025)');
console.log('='.repeat(60));
if (dryRun) {
  console.log('⚠️  MODE DRY-RUN: Aucune suppression réelle ne sera effectuée\n');
}
console.log('='.repeat(60) + '\n');

// Définir la période à conserver (décembre 2025)
const december2025Start = new Date(2025, 11, 1);
const december2025End = new Date(2025, 11, 31, 23, 59, 59);

/**
 * Parse le chemin Storage à partir d'une URL
 */
function parseStoragePath(photoUrl) {
  try {
    const u = new URL(photoUrl);
    const parts = u.pathname.split('/').filter(Boolean);
    const objIdx = parts.indexOf('object');
    if (objIdx >= 0 && parts.length > objIdx + 2) {
      const bucket = parts[objIdx + 2];
      const path = parts.slice(objIdx + 3).join('/');
      return { bucket, path };
    }
    if (parts.length >= 2) {
      return { bucket: parts[0], path: parts.slice(1).join('/') };
    }
  } catch (e) {
    const cleaned = photoUrl.replace(/^\/+/, '');
    const parts = cleaned.split('/').filter(Boolean);
    if (parts[0] === 'object' && parts[2]) {
      return { bucket: parts[2], path: parts.slice(3).join('/') };
    }
    if (parts[0] === 'public' && parts[1]) {
      return { bucket: parts[1], path: parts.slice(2).join('/') };
    }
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
  const url = `https://eoamsmtdspedumjmmeui.supabase.co/storage/v1/object/${encodeURIComponent(bucket)}/${encodeURI(path)}`;
  const response = await fetch(url, {
    method: 'DELETE',
    headers: {
      'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y',
      'apikey': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y',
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
    
    let totalToDelete = 0;
    let totalToKeep = 0;
    const allPhotosToDelete = [];
    
    // 1. Traiter la table presences
    console.log('📊 Table presences:');
    
    // Photos à supprimer (autres mois)
    const { data: presencesToDelete, error: presencesError } = await supabase
      .from('presences')
      .select('id, photo_url, created_at')
      .not('photo_url', 'is', null)
      .or(`created_at.lt.${december2025Start.toISOString()},created_at.gt.${december2025End.toISOString()}`);
    
    if (presencesError) {
      console.error('❌ Erreur presences:', presencesError.message);
      return;
    }
    
    totalToDelete += presencesToDelete.length;
    allPhotosToDelete.push(...presencesToDelete.map(p => ({...p, table: 'presences'})));
    
    // Photos à conserver (décembre 2025)
    const { count: presencesToKeep } = await supabase
      .from('presences')
      .select('*', { count: 'exact', head: true })
      .not('photo_url', 'is', null)
      .gte('created_at', december2025Start.toISOString())
      .lte('created_at', december2025End.toISOString());
    
    totalToKeep += presencesToKeep || 0;
    
    console.log(`   Photos à supprimer: ${presencesToDelete.length}`);
    console.log(`   Photos à conserver (décembre 2025): ${presencesToKeep}`);
    
    // 2. Traiter la table checkins
    console.log('\n📊 Table checkins:');
    
    // Photos à supprimer (autres mois)
    const { data: checkinsToDelete, error: checkinsError } = await supabase
      .from('checkins')
      .select('id, photo_url, created_at')
      .not('photo_url', 'is', null)
      .or(`created_at.lt.${december2025Start.toISOString()},created_at.gt.${december2025End.toISOString()}`);
    
    if (checkinsError) {
      console.error('❌ Erreur checkins:', checkinsError.message);
      return;
    }
    
    totalToDelete += checkinsToDelete.length;
    allPhotosToDelete.push(...checkinsToDelete.map(c => ({...c, table: 'checkins'})));
    
    // Photos à conserver (décembre 2025)
    const { count: checkinsToKeep } = await supabase
      .from('checkins')
      .select('*', { count: 'exact', head: true })
      .not('photo_url', 'is', null)
      .gte('created_at', december2025Start.toISOString())
      .lte('created_at', december2025End.toISOString());
    
    totalToKeep += checkinsToKeep || 0;
    
    console.log(`   Photos à supprimer: ${checkinsToDelete.length}`);
    console.log(`   Photos à conserver (décembre 2025): ${checkinsToKeep}`);
    
    // 3. Traiter la table users (on conserve tout)
    console.log('\n📊 Table users:');
    const { count: usersPhotos } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .not('photo_path', 'is', null);
    
    totalToKeep += usersPhotos || 0;
    console.log(`   Photos profil: ${usersPhotos} (conservées)`);
    
    // Résumé
    console.log('\n📋 RÉSUMÉ:');
    console.log(`   Photos à supprimer: ${totalToDelete}`);
    console.log(`   Photos à conserver: ${totalToKeep}`);
    console.log(`   Total concernées: ${totalToDelete + totalToKeep}`);
    
    if (dryRun) {
      console.log('\n🔍 MODE DRY-RUN - Exemples de photos qui seraient supprimées:');
      allPhotosToDelete.slice(0, 10).forEach((photo, index) => {
        console.log(`   ${index + 1}. ${photo.table} ID: ${photo.id}, Date: ${photo.created_at}`);
        console.log(`      URL: ${photo.photo_url?.substring(0, 80)}...`);
      });
      if (allPhotosToDelete.length > 10) {
        console.log(`   ... et ${allPhotosToDelete.length - 10} autres`);
      }
      console.log(`\n💡 Pour vraiment supprimer, relancez sans --dry-run`);
      return;
    }
    
    // Pour vraiment supprimer, vous devez modifier cette variable
    const CONFIRM_DELETE = true; // Activé pour la suppression réelle
    
    if (!CONFIRM_DELETE) {
      console.log(`\n⚠️  ATTENTION: Vous êtes sur le point de supprimer ${totalToDelete} photo(s)!`);
      console.log('   Cette action est IRRÉVERSIBLE.\n');
      console.log('   Pour vraiment supprimer:');
      console.log('   1. Ouvrez le fichier temp_delete_except_december.js');
      console.log('   2. Changez CONFIRM_DELETE de false à true');
      console.log('   3. Relancez le script\n');
      console.log('   OU utilisez --dry-run pour voir ce qui sera supprimé.\n');
      return;
    }
    
    // Suppression réelle
    console.log('\n🗑️  Suppression en cours...');
    
    let successCount = 0;
    let errorCount = 0;
    
    for (let i = 0; i < allPhotosToDelete.length; i++) {
      const photo = allPhotosToDelete[i];
      const photoUrl = photo.photo_url;
      
      if (!photoUrl) {
        errorCount++;
        continue;
      }
      
      const parsed = parseStoragePath(photoUrl);
      if (!parsed) {
        console.log(`   ⚠️  Impossible de parser l'URL: ${photoUrl}`);
        errorCount++;
        continue;
      }
      
      try {
        if ((i + 1) % 10 === 0) {
          process.stdout.write(`   📊 ${i + 1}/${allPhotosToDelete.length} photos traitées...\r`);
        }
        
        // Supprimer l'objet du Storage
        const delRes = await deleteObject(parsed.bucket, parsed.path);
        
        if (delRes.status === 204 || delRes.status === 200) {
          // Mettre à jour la base de données
          const updateData = photo.table === 'users' ? { photo_path: null } : { photo_url: null };
          const { error: updateError } = await supabase
            .from(photo.table)
            .update(updateData)
            .eq('id', photo.id);
          
          if (!updateError) {
            successCount++;
          } else {
            console.log(`   ❌ Erreur mise à jour DB ${photo.table} ID ${photo.id}: ${updateError.message}`);
            errorCount++;
          }
        } else if (delRes.status === 404) {
          // Objet non trouvé - nettoyer quand même la DB
          const updateData = photo.table === 'users' ? { photo_path: null } : { photo_url: null };
          const { error: updateError } = await supabase
            .from(photo.table)
            .update(updateData)
            .eq('id', photo.id);
          
          if (!updateError) {
            console.log(`   ⚠️  Objet non trouvé (404) - DB nettoyée pour ${photo.table} ID ${photo.id}`);
          } else {
            console.log(`   ❌ Erreur mise à jour DB ${photo.table} ID ${photo.id}: ${updateError.message}`);
            errorCount++;
          }
        } else {
          const text = await delRes.text();
          console.log(`   ❌ Erreur suppression Storage ${photo.table} ID ${photo.id}: ${delRes.status} ${text}`);
          errorCount++;
        }
      } catch (e) {
        console.log(`   ❌ Exception ${photo.table} ID ${photo.id}: ${e.message}`);
        errorCount++;
      }
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ Suppression terminée!');
    console.log('='.repeat(60));
    console.log(`📊 Statistiques:`);
    console.log(`   - Total traité: ${allPhotosToDelete.length}`);
    console.log(`   - Supprimées avec succès: ${successCount}`);
    console.log(`   - Erreurs: ${errorCount}`);
    console.log(`   - Photos conservées (décembre 2025 + profils): ${totalToKeep}`);
    
  } catch (error) {
    console.error('\n❌ Erreur fatale:', error.message);
    process.exit(1);
  }
}

// Exécuter le script
main();
