// delete_bucket_files.js
// Script optimisé avec pagination par offset pour supprimer les fichiers d'un bucket
// Usage: node delete_bucket_files.js photos

const { createClient } = require('@supabase/supabase-js')
const path = require('path')
const fs = require('fs')

// Charger le .env local d'abord, sinon celui de la racine du projet
const localEnv = path.join(__dirname, '.env')
const rootEnv = path.join(__dirname, '..', '.env')

if (fs.existsSync(localEnv)) {
  require('dotenv').config({ path: localEnv })
  console.log('📁 Utilisation du fichier .env local')
} else if (fs.existsSync(rootEnv)) {
  require('dotenv').config({ path: rootEnv })
  console.log('📁 Utilisation du fichier .env de la racine du projet')
} else {
  require('dotenv').config()
  console.log('📁 Recherche du fichier .env...')
}

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://eoamsmtdspedumjmmeui.supabase.co'
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const bucketId = process.argv[2] || 'photos'

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ ERREUR : Vous devez définir SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans votre fichier .env')
  process.exit(1)
}

if (!bucketId) {
  console.error('❌ Usage: node delete_bucket_files.js <BUCKET_ID>')
  console.error('   Exemple: node delete_bucket_files.js photos')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
})

async function listFiles(prefix = '', pageSize = 1000, offset = 0) {
  // Supabase client list supports limit and offset.
  const { data, error } = await supabase.storage.from(bucketId).list(prefix, {
    limit: pageSize,
    offset,
  })
  if (error) throw error
  return data || []
}

async function deleteFiles(paths) {
  if (paths.length === 0) return
  const { error } = await supabase.storage.from(bucketId).remove(paths)
  if (error) throw error
}

(async () => {
  try {
    console.log('')
    console.log('='.repeat(60))
    console.log(`🚀 Démarrage du nettoyage du bucket : ${bucketId}`)
    console.log(`📡 URL Supabase : ${SUPABASE_URL}`)
    console.log('='.repeat(60))
    console.log('')
    
    const pageSize = 1000
    let offset = 0
    let totalDeleted = 0
    let iteration = 0

    while (true) {
      iteration++
      console.log(`\n--- Itération ${iteration} (offset: ${offset}) ---`)
      
      const files = await listFiles('', pageSize, offset)
      
      if (!files.length) {
        console.log('✅ Aucun fichier trouvé. Nettoyage terminé.')
        break
      }

      // Extract file names
      const paths = files.map((f) => f.name)
      console.log(`📋 ${paths.length} fichiers trouvés`)
      console.log(`🗑️  Suppression en cours...`)
      
      await deleteFiles(paths)
      totalDeleted += paths.length
      console.log(`✨ ${paths.length} fichiers supprimés (Total: ${totalDeleted})`)

      // If fewer than pageSize, done. Otherwise increase offset.
      if (files.length < pageSize) {
        console.log('✅ Tous les fichiers ont été traités.')
        break
      }
      offset += pageSize
    }

    console.log('')
    console.log('='.repeat(60))
    console.log(`✅ Nettoyage terminé !`)
    console.log(`📊 Total de fichiers supprimés : ${totalDeleted}`)
    console.log('='.repeat(60))
    console.log('')
    console.log('⚠️  IMPORTANT :')
    console.log('   1. Attendez 24h que le dashboard Supabase se mette à jour')
    console.log('   2. Changez vos clés API Supabase immédiatement !')
    console.log('   3. Changez votre mot de passe Gmail si nécessaire !')
    console.log('')
    
    process.exit(0)
  } catch (err) {
    console.error('')
    console.error('❌ Erreur lors de la suppression :', err.message || err)
    
    if (err.message && (err.message.includes('quota') || err.message.includes('Quota') || err.message.includes('restricted'))) {
      console.error('')
      console.error('⚠️  L\'API refuse l\'accès à cause du quota dépassé.')
      console.error('')
      console.error('SOLUTION : Contactez le support Supabase pour un déblocage temporaire.')
      console.error('Voir le fichier email-support.txt pour un message prêt à envoyer.')
    }
    
    process.exit(1)
  }
})()

