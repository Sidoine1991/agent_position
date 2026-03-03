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

// --- VOS INFOS (Copiées de votre fichier .env) ---
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://eoamsmtdspedumjmmeui.supabase.co'
// ATTENTION : Utilisez bien la SERVICE_ROLE_KEY (celle qui commence par eyJh... et finit par ...NmxcoYm_Y)
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'VOTRE_SUPABASE_SERVICE_ROLE_KEY_ICI' 

if (!SERVICE_KEY || SERVICE_KEY === 'VOTRE_SUPABASE_SERVICE_ROLE_KEY_ICI') {
  console.error('❌ ERREUR : Vous devez définir SUPABASE_SERVICE_ROLE_KEY dans votre fichier .env')
  console.error('')
  console.error('   Le script cherche automatiquement :')
  console.error('   1. nettoyage-supabase/.env (priorité)')
  console.error('   2. .env à la racine du projet')
  console.error('')
  console.error('   Assurez-vous que votre fichier .env contient :')
  console.error('   SUPABASE_URL=https://eoamsmtdspedumjmmeui.supabase.co')
  console.error('   SUPABASE_SERVICE_ROLE_KEY=votre_clé_ici')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

const BUCKET_NAME = 'photos'

async function cleanBucket() {
  console.log(`🚀 Démarrage du nettoyage du bucket : ${BUCKET_NAME}`)
  console.log(`📡 URL Supabase : ${SUPABASE_URL}`)
  console.log('')
  
  let totalDeleted = 0
  let keepGoing = true
  let iteration = 0

  while (keepGoing) {
    iteration++
    console.log(`\n--- Itération ${iteration} ---`)
    
    // 1. Lister les fichiers (on tente de contourner la restriction de lecture)
    const { data: files, error } = await supabase
      .storage
      .from(BUCKET_NAME)
      .list(null, { limit: 100 }) // On prend par paquets de 100

    if (error) {
      console.error("❌ Erreur lors de la lecture :", error.message)
      if (error.message.includes("quota") || error.message.includes("Quota") || error.message.includes("limit")) {
        console.log("⚠️ L'API refuse de lister les fichiers à cause du quota.")
        console.log("")
        console.log("SOLUTION ULTIME : Vous devez répondre à l'email du support Supabase pour demander un déblocage temporaire.")
        console.log("")
        console.log("Email type à envoyer :")
        console.log("---")
        console.log("Hello,")
        console.log("")
        console.log("I have identified that my 'photos' bucket is 2.8GB. I have the script ready to delete the files,")
        console.log("but the API restricts me from LISTING the files to delete them because of the quota hard-lock.")
        console.log("Can you please enable API access for 1 hour so I can run my cleanup script? I cannot afford Pro.")
        console.log("")
        console.log("Thank you.")
        console.log("---")
      }
      break
    }

    if (!files || files.length === 0) {
      console.log("✅ Le bucket semble vide (ou tous les fichiers accessibles sont supprimés).")
      keepGoing = false
      break
    }

    // 2. Préparer la suppression
    const fileNames = files.map(f => f.name)
    console.log(`📋 ${fileNames.length} fichiers trouvés`)
    console.log(`🗑️  Suppression en cours...`)

    // 3. Supprimer
    const { error: delError } = await supabase
      .storage
      .from(BUCKET_NAME)
      .remove(fileNames)

    if (delError) {
      console.error("❌ Erreur de suppression :", delError.message)
      keepGoing = false
    } else {
      totalDeleted += fileNames.length
      console.log(`✨ ${fileNames.length} fichiers supprimés (Total: ${totalDeleted})`)
    }
  }

  console.log('')
  console.log('='.repeat(50))
  console.log(`✅ Nettoyage terminé !`)
  console.log(`📊 Total de fichiers supprimés : ${totalDeleted}`)
  console.log('='.repeat(50))
  console.log('')
  console.log('⚠️  IMPORTANT :')
  console.log('   1. Attendez 24h que le dashboard Supabase se mette à jour')
  console.log('   2. Changez vos clés API Supabase immédiatement !')
  console.log('   3. Changez votre mot de passe Gmail si nécessaire !')
  console.log('')
}

cleanBucket().catch(error => {
  console.error('❌ Erreur fatale :', error)
  process.exit(1)
})

