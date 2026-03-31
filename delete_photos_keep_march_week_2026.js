/**
 * Nettoie le bucket Storage `photos` en ne conservant que les images
 * dont `created_at` est dans une fenêtre donnée.
 *
 * Fenêtre par défaut (UTC):
 *   - keepStart: 2026-03-24T00:00:00Z
 *   - keepEnd:   2026-04-01T00:00:00Z (exclu)
 *
 * Usage:
 *   node delete_photos_keep_march_week_2026.js            (dry-run)
 *   node delete_photos_keep_march_week_2026.js --confirm (suppression réelle)
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("❌ Définissez `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` dans `.env`.");
  process.exit(1);
}

const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const BUCKET = 'photos';

const args = process.argv.slice(2);
const isDryRun = !args.includes('--confirm');

// Option A: garder la dernière semaine de mars 2026 = du 24/03 au 31/03 inclus (UTC)
const keepStart = new Date('2026-03-24T00:00:00.000Z');
const keepEnd = new Date('2026-04-01T00:00:00.000Z'); // exclu

function inKeepRange(dateValue) {
  if (!dateValue) return false;
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return false;
  return dt >= keepStart && dt < keepEnd;
}

function nowIso() {
  return new Date().toISOString().replace('T', ' ').replace('Z', 'Z');
}

const batchSize = 25; // petit pour limiter les erreurs / payload trop gros
let queue = [];

let seenFiles = 0;
let keptFiles = 0;
let deletedFiles = 0;
let keptFolders = 0;

let deletedBytes = 0;
let queuedBytes = 0;
let dryDeletedFiles = 0;
let dryDeletedBytes = 0;

let visitedFolders = 0;

async function flushQueue() {
  if (queue.length === 0) return;

  if (isDryRun) {
    // On vide quand même la queue en dry-run.
    const n = queue.length;
    const bytes = queuedBytes;
    queue = [];
    queuedBytes = 0;
    dryDeletedFiles += n;
    dryDeletedBytes += bytes;
    return;
  }

  const batch = queue;
  const bytes = queuedBytes;
  queue = [];
  queuedBytes = 0;

  const { error } = await sb.storage.from(BUCKET).remove(batch);
  if (error) {
    console.error(`❌ Erreur remove(${batch.length}) pour batch:`, error.message);
    // En cas d'erreur, on remet le batch dans la queue (comportement prudent).
    // Note: pour éviter boucle infinie, on abandonne après une ré-essai.
    queue = queue.concat(batch);
    queuedBytes = bytes; // approximation
    throw error;
  } else {
    deletedFiles += batch.length;
    deletedBytes += bytes;
    console.log(
      `[${nowIso()}] Supprimé batch: ${batch.length} files (total supprimés: ${deletedFiles}) (~${(bytes / 1024 / 1024).toFixed(2)} MB)`
    );
  }
}

async function walk(prefix) {
  visitedFolders += 1;
  if (visitedFolders % 50 === 0) {
    console.log(`[${nowIso()}] Folder progress: visitedFolders=${visitedFolders}, lastPrefix="${prefix}", seenFiles=${seenFiles}, keptFiles=${keptFiles}, queued=${queue.length}`);
  }

  const { data, error } = await sb.storage.from(BUCKET).list(prefix, { limit: 1000 });
  if (error) {
    console.error(`❌ LIST_ERR prefix="${prefix}":`, error.message);
    return;
  }

  for (const item of data || []) {
    const name = item.name;
    if (!name) continue;

    // Dans Storage list(), les dossiers n'ont pas `id`.
    if (!item.id) {
      // FOLDER
      keptFolders += 1;
      await walk(prefix ? `${prefix}/${name}` : name);
      continue;
    }

    // FILE
    seenFiles += 1;

    const filePath = prefix ? `${prefix}/${name}` : name;
    const createdAt = item.created_at || item.updated_at;
    const size = item.metadata?.size || 0;

    if (inKeepRange(createdAt)) {
      keptFiles += 1;
    } else {
      queue.push(filePath);
      queuedBytes += size;
    }

    if (seenFiles % 1000 === 0) {
      console.log(
        `[${nowIso()}] Progress: seen=${seenFiles}, kept=${keptFiles}, queued=${queue.length}, deleted=${deletedFiles}`
      );
    }

    if (queue.length >= batchSize) {
      await flushQueue();
    }
  }
}

async function main() {
  console.log('===============================================');
  console.log('🗑️  Nettoyage bucket Storage `photos` (keep last week March 2026)');
  console.log('===============================================');
  console.log(`Mode: ${isDryRun ? 'DRY RUN (simulation)' : 'SUPPRESSION RÉELLE'}`);
  console.log(`Keep range (UTC): [${keepStart.toISOString()} .. ${keepEnd.toISOString()})`);
  console.log(`Bucket: ${BUCKET} / prefix: checkins`);
  console.log('');

  try {
    await walk('checkins');
    await flushQueue();

    const keptAndDeleted = keptFiles + deletedFiles;
    console.log('-----------------------------------------------');
    console.log('📊 RÉSUMÉ');
    console.log(`Fichiers vus: ${seenFiles}`);
    console.log(`Fichiers conservés: ${keptFiles}`);
    const finalDeleted = isDryRun ? dryDeletedFiles : deletedFiles;
    const finalDeletedBytes = isDryRun ? dryDeletedBytes : deletedBytes;
    console.log(`Fichiers supprimés: ${finalDeleted}`);
    console.log(`Fichiers (kept+deleted): ${keptAndDeleted}`);
    console.log(`Bytes supprimés (~): ${(finalDeletedBytes / 1024 / 1024).toFixed(2)} MB`);
    console.log(`Fichiers en queue: ${queue.length}`);
  } catch (e) {
    console.error('❌ Abandon du script suite à une erreur:', e.message);
    process.exit(1);
  }
}

main();

