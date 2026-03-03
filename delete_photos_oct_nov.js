#!/usr/bin/env node

/**
 * Script pour supprimer les photos sauvegardées sur Supabase Storage
 * pour les mois d'octobre et novembre
 * 
 * Usage:
 *   node delete_photos_oct_nov.js [année] [--dry-run]
 * 
 * Exemples:
 *   node delete_photos_oct_nov.js 2024        # Supprime les photos d'oct-nov 2024
 *   node delete_photos_oct_nov.js 2024 --dry-run  # Simulation sans suppression
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Configuration
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Erreur: SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis dans le fichier .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const BUCKET_NAME = 'photos';

// Récupérer les arguments de la ligne de commande
const args = process.argv.slice(2);

// Afficher l'aide si demandé
if (args.includes('--help') || args.includes('-h')) {
  console.log(`
Usage: node delete_photos_oct_nov.js [année] [--dry-run]

Arguments:
  année          Année pour laquelle supprimer les photos (défaut: année actuelle)
  --dry-run      Mode simulation: affiche ce qui sera supprimé sans supprimer réellement
  --help, -h     Afficher cette aide

Exemples:
  node delete_photos_oct_nov.js              # Supprime les photos d'oct-nov de l'année actuelle
  node delete_photos_oct_nov.js 2024         # Supprime les photos d'oct-nov 2024
  node delete_photos_oct_nov.js 2024 --dry-run  # Simulation pour oct-nov 2024

Note: Les photos sont identifiées par:
  - La date de création du fichier (created_at) OU
  - Le timestamp dans le nom du fichier (start_<timestamp>.jpg / end_<timestamp>.jpg)
  `);
  process.exit(0);
}

const isDryRun = args.includes('--dry-run');
const yearArg = args.find(arg => !arg.startsWith('--'));

// Déterminer l'année (défaut: année actuelle)
const targetYear = yearArg ? parseInt(yearArg, 10) : new Date().getFullYear();
if (isNaN(targetYear) || targetYear < 2000 || targetYear > 2100) {
  console.error(`❌ Année invalide: ${yearArg}`);
  console.error(`   L'année doit être entre 2000 et 2100`);
  process.exit(1);
}

// Dates de début et fin pour octobre et novembre
const startDate = new Date(`${targetYear}-10-01T00:00:00.000Z`);
const endDate = new Date(`${targetYear}-12-01T00:00:00.000Z`); // 1er décembre exclu

console.log('🗑️  Suppression des photos Supabase Storage');
console.log(`📅 Période: Octobre et Novembre ${targetYear}`);
console.log(`📦 Bucket: ${BUCKET_NAME}`);
if (isDryRun) {
  console.log('🔎 Mode simulation activé (--dry-run): aucune suppression réelle ne sera effectuée.\n');
} else {
  console.log('⚠️  Mode suppression réel: les fichiers seront définitivement supprimés.\n');
}

/**
 * Extrait le timestamp du nom de fichier
 * Format attendu: checkins/{userId}/{missionId}/start_{timestamp}.jpg
 * ou checkins/{userId}/{missionId}/end_{timestamp}.jpg
 */
function extractTimestampFromPath(filePath) {
  const match = filePath.match(/(?:start_|end_)(\d+)\.(jpg|jpeg|png|webp)$/i);
  if (match) {
    return parseInt(match[1], 10);
  }
  return null;
}

/**
 * Liste récursivement tous les fichiers dans le bucket
 */
async function listAllFiles(bucketName, path = '', allFiles = []) {
  try {
    const { data, error } = await supabase.storage
      .from(bucketName)
      .list(path, {
        limit: 1000,
        offset: 0,
        sortBy: { column: 'name', order: 'asc' }
      });

    if (error) {
      // Vérifier si c'est une erreur de quota de stockage
      if (error.message && error.message.includes('exceed_storage_size_quota')) {
        const quotaError = new Error('QUOTA_EXCEEDED');
        quotaError.code = 'QUOTA_EXCEEDED';
        throw quotaError;
      }
      
      // Ignorer les erreurs pour les chemins vides (certains dossiers peuvent ne pas exister)
      if (!error.message.includes('not found') && !error.message.includes('No such file')) {
        console.error(`⚠️  Erreur lors de la liste dans ${path || 'racine'}:`, error.message);
      }
      return allFiles;
    }

    if (!data || data.length === 0) {
      return allFiles;
    }

    for (const item of data) {
      const itemPath = path ? `${path}/${item.name}` : item.name;
      
      // Vérifier si c'est un dossier (pas de id) ou un fichier
      // Les dossiers n'ont généralement pas de propriété id définie
      if (!item.id && item.name) {
        // C'est probablement un dossier, lister récursivement
        // Ignorer les dossiers spéciaux comme .emptyFolderPlaceholder
        if (!item.name.startsWith('.')) {
          await listAllFiles(bucketName, itemPath, allFiles);
        }
      } else {
        // C'est un fichier (a un id)
        // Filtrer les fichiers image uniquement
        const isImage = /\.(jpg|jpeg|png|webp|gif)$/i.test(item.name);
        if (isImage) {
          allFiles.push({
            name: item.name,
            path: itemPath,
            id: item.id,
            created_at: item.created_at,
            updated_at: item.updated_at,
            last_accessed_at: item.last_accessed_at,
            metadata: item.metadata
          });
        }
      }
    }

    return allFiles;
  } catch (error) {
    // Propager l'erreur de quota pour qu'elle soit gérée au niveau supérieur
    if (error.code === 'QUOTA_EXCEEDED' || error.message === 'QUOTA_EXCEEDED') {
      throw error;
    }
    console.error(`❌ Erreur lors de la liste récursive dans ${path}:`, error.message);
    return allFiles;
  }
}

/**
 * Détermine si un fichier doit être supprimé basé sur sa date
 */
function shouldDeleteFile(file) {
  // Méthode 1: Utiliser created_at si disponible
  if (file.created_at) {
    const fileDate = new Date(file.created_at);
    if (fileDate >= startDate && fileDate < endDate) {
      return { shouldDelete: true, reason: 'created_at', date: fileDate };
    }
  }

  // Méthode 2: Extraire le timestamp du nom de fichier
  const timestamp = extractTimestampFromPath(file.path);
  if (timestamp) {
    const fileDate = new Date(timestamp);
    if (fileDate >= startDate && fileDate < endDate) {
      return { shouldDelete: true, reason: 'filename_timestamp', date: fileDate };
    }
  }

  return { shouldDelete: false };
}

/**
 * Supprime un lot de fichiers
 */
async function deleteFiles(filePaths) {
  if (filePaths.length === 0) return { success: true, deleted: 0 };

  try {
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .remove(filePaths);

    if (error) {
      console.error(`❌ Erreur lors de la suppression:`, error.message);
      return { success: false, deleted: 0, error: error.message };
    }

    return { success: true, deleted: filePaths.length };
  } catch (error) {
    console.error(`❌ Exception lors de la suppression:`, error.message);
    return { success: false, deleted: 0, error: error.message };
  }
}

/**
 * Fonction principale
 */
async function main() {
  try {
    console.log('📂 Récupération de la liste des fichiers...');
    let allFiles;
    try {
      allFiles = await listAllFiles(BUCKET_NAME);
    } catch (error) {
      if (error.code === 'QUOTA_EXCEEDED' || error.message === 'QUOTA_EXCEEDED') {
        console.error('\n' + '='.repeat(60));
        console.error('❌ ERREUR: Quota de stockage Supabase dépassé!');
        console.error('='.repeat(60));
        console.error('\n   Le service Supabase est restreint et l\'accès au Storage est bloqué.');
        console.error('   Le script ne peut pas lister les fichiers tant que le quota n\'est pas résolu.\n');
        console.error('📋 Solutions possibles:');
        console.error('   1. Contactez le support Supabase: https://supabase.help');
        console.error('      → Expliquez que vous avez besoin d\'accéder au Storage pour supprimer des fichiers');
        console.error('   2. Libérez de l\'espace manuellement via le dashboard Supabase');
        console.error('      → Allez dans Storage > Bucket "photos" > Supprimez les fichiers anciens');
        console.error('   3. Passez à un plan Supabase supérieur (si nécessaire)');
        console.error('   4. Attendez la réinitialisation du quota (si applicable selon votre plan)\n');
        console.error('💡 Note: Une fois le quota résolu, vous pourrez relancer ce script:');
        console.error(`   node delete_photos_oct_nov.js ${targetYear} --dry-run\n`);
        process.exit(1);
      }
      throw error;
    }
    console.log(`✅ ${allFiles.length} fichier(s) trouvé(s) au total\n`);

    // Filtrer les fichiers à supprimer
    console.log('🔍 Filtrage des fichiers d\'octobre et novembre...');
    const filesToDelete = [];
    const stats = {
      byCreatedAt: 0,
      byFilename: 0,
      skipped: 0
    };

    for (const file of allFiles) {
      const result = shouldDeleteFile(file);
      if (result.shouldDelete) {
        filesToDelete.push({
          path: file.path,
          date: result.date,
          reason: result.reason
        });
        if (result.reason === 'created_at') stats.byCreatedAt++;
        else if (result.reason === 'filename_timestamp') stats.byFilename++;
      } else {
        stats.skipped++;
      }
    }

    console.log(`📊 Statistiques:`);
    console.log(`   - Fichiers à supprimer: ${filesToDelete.length}`);
    console.log(`     • Par date de création: ${stats.byCreatedAt}`);
    console.log(`     • Par timestamp dans le nom: ${stats.byFilename}`);
    console.log(`   - Fichiers conservés: ${stats.skipped}\n`);

    if (filesToDelete.length === 0) {
      console.log('✅ Aucun fichier à supprimer pour cette période.');
      return;
    }

    // Afficher un échantillon des fichiers à supprimer (max 10)
    console.log('📋 Échantillon des fichiers à supprimer (max 10):');
    filesToDelete.slice(0, 10).forEach((file, index) => {
      console.log(`   ${index + 1}. ${file.path} (${file.date.toISOString().split('T')[0]})`);
    });
    if (filesToDelete.length > 10) {
      console.log(`   ... et ${filesToDelete.length - 10} autre(s) fichier(s)\n`);
    } else {
      console.log();
    }

    if (isDryRun) {
      console.log('🔎 Mode simulation: aucune suppression effectuée.');
      console.log(`💡 Pour effectuer la suppression réelle, relancez sans l'option --dry-run`);
      return;
    }

    // Demander confirmation
    console.log('⚠️  ATTENTION: Cette opération est irréversible!');
    console.log(`   ${filesToDelete.length} fichier(s) seront définitivement supprimés.\n`);
    
    // En mode automatique (sans interaction), on peut utiliser une variable d'environnement
    // Pour cette version, on procède directement (peut être modifié pour ajouter une confirmation interactive)
    
    // Supprimer les fichiers par lots de 100 (limite recommandée de l'API Supabase)
    const BATCH_SIZE = 100;
    let totalDeleted = 0;
    let totalErrors = 0;
    const errorDetails = [];

    console.log(`🗑️  Suppression en cours (lots de ${BATCH_SIZE})...\n`);
    
    const totalBatches = Math.ceil(filesToDelete.length / BATCH_SIZE);
    
    for (let i = 0; i < filesToDelete.length; i += BATCH_SIZE) {
      const batch = filesToDelete.slice(i, i + BATCH_SIZE);
      const batchPaths = batch.map(f => f.path);
      const batchNum = Math.floor(i / BATCH_SIZE) + 1;
      
      process.stdout.write(`   [${batchNum}/${totalBatches}] Suppression de ${batch.length} fichier(s)... `);
      
      const result = await deleteFiles(batchPaths);
      if (result.success) {
        totalDeleted += result.deleted;
        console.log(`✅ ${result.deleted} fichier(s) supprimé(s)`);
      } else {
        totalErrors++;
        errorDetails.push({ batch: batchNum, error: result.error });
        console.log(`❌ Erreur: ${result.error}`);
      }
      
      // Petit délai entre les lots pour éviter de surcharger l'API
      if (i + BATCH_SIZE < filesToDelete.length) {
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }

    console.log(`\n${'='.repeat(60)}`);
    console.log(`✅ Suppression terminée!`);
    console.log(`   📊 Fichiers supprimés: ${totalDeleted}/${filesToDelete.length}`);
    if (totalErrors > 0) {
      console.log(`   ⚠️  Erreurs rencontrées: ${totalErrors} lot(s)`);
      if (errorDetails.length > 0 && errorDetails.length <= 5) {
        console.log(`   Détails des erreurs:`);
        errorDetails.forEach(detail => {
          console.log(`     - Lot ${detail.batch}: ${detail.error}`);
        });
      }
    }
    console.log(`   💾 Vérifiez l'espace libéré dans le dashboard Supabase`);
    console.log(`${'='.repeat(60)}`);

  } catch (error) {
    console.error('❌ Erreur fatale:', error);
    process.exit(1);
  }
}

// Exécuter le script
main();

