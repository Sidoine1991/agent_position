#!/usr/bin/env node

/**
 * Script pour lister et supprimer les fichiers directement du bucket Storage
 * Utilise l'API Storage au lieu de l'API REST de la base de données
 */

const https = require('https');

// Configuration Supabase
const SUPABASE_URL = 'https://eoamsmtdspedumjmmeui.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y';

// Récupérer les arguments
const args = process.argv.slice(2);
const isDryRun = !args.includes('--confirm');
const year = 2025; // Octobre/Novembre 2025

console.log('🗑️  Suppression directe des fichiers du bucket Storage');
console.log('===============================================');
console.log(`📅 Période: Octobre et Novembre ${year}`);
console.log(`📦 Bucket: photos`);
console.log(`🔍 Mode: ${isDryRun ? 'DRY RUN (simulation)' : 'SUPPRESSION RÉELLE'}`);
console.log('');

/**
 * Requête HTTP avec promesse
 */
function makeRequest(options, data = null) {
    return new Promise((resolve, reject) => {
        const req = https.request(options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    const result = {
                        statusCode: res.statusCode,
                        headers: res.headers,
                        body: body ? JSON.parse(body) : null
                    };
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        resolve(result);
                    } else {
                        reject(new Error(`HTTP ${res.statusCode}: ${result.body?.message || body}`));
                    }
                } catch (e) {
                    reject(new Error(`Erreur de parsing: ${e.message}`));
                }
            });
        });
        
        req.on('error', reject);
        
        if (data) {
            req.write(JSON.stringify(data));
        }
        req.end();
    });
}

/**
 * Lister tous les fichiers dans un bucket
 */
async function listAllFiles(bucketName, path = '', allFiles = []) {
    const options = {
        hostname: 'eoamsmtdspedumjmmeui.supabase.co',
        port: 443,
        path: `/storage/v1/object/list/${bucketName}?path=${encodeURIComponent(path)}&limit=1000`,
        method: 'GET',
        headers: {
            'apikey': SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
        }
    };
    
    try {
        const result = await makeRequest(options);
        
        if (result.body && Array.isArray(result.body)) {
            for (const item of result.body) {
                if (item.id) { // C'est un fichier
                    allFiles.push({
                        name: item.name,
                        path: path ? `${path}/${item.name}` : item.name,
                        created_at: item.created_at,
                        updated_at: item.updated_at,
                        size: item.metadata?.size || 0
                    });
                } else if (item.name) { // C'est un dossier
                    await listAllFiles(bucketName, path ? `${path}/${item.name}` : item.name, allFiles);
                }
            }
        }
        
        return allFiles;
    } catch (error) {
        console.error(`❌ Erreur lors du listage de ${path}:`, error.message);
        return allFiles;
    }
}

/**
 * Vérifier si un fichier est dans la période octobre/novembre 2025
 */
function isInTargetPeriod(file) {
    const dateStr = file.created_at || file.updated_at;
    if (!dateStr) return false;
    
    const date = new Date(dateStr);
    const fileYear = date.getFullYear();
    const fileMonth = date.getMonth() + 1; // getMonth() retourne 0-11
    
    return fileYear === year && (fileMonth === 10 || fileMonth === 11);
}

/**
 * Supprimer un fichier
 */
async function deleteFile(filePath) {
    const options = {
        hostname: 'eoamsmtdspedumjmmeui.supabase.co',
        port: 443,
        path: `/storage/v1/object/photos/${encodeURIComponent(filePath)}`,
        method: 'DELETE',
        headers: {
            'apikey': SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
        }
    };
    
    try {
        const result = await makeRequest(options);
        return { success: true, path: filePath };
    } catch (error) {
        return { success: false, path: filePath, error: error.message };
    }
}

/**
 * Supprimer par lots
 */
async function deleteBatch(files) {
    const results = [];
    
    for (const file of files) {
        if (isDryRun) {
            console.log(`  📄 [DRY RUN] Supprimer: ${file.path} (${file.created_at})`);
            results.push({ success: true, path: file.path });
        } else {
            console.log(`  🗑️  Suppression: ${file.path}`);
            const result = await deleteFile(file.path);
            results.push(result);
            
            if (result.success) {
                console.log(`    ✅ Supprimé`);
            } else {
                console.log(`    ❌ Erreur: ${result.error}`);
            }
        }
        
        // Pause pour éviter le rate limiting
        await new Promise(resolve => setTimeout(resolve, 200));
    }
    
    return results;
}

/**
 * Fonction principale
 */
async function main() {
    try {
        console.log('📋 Listage de tous les fichiers dans le bucket photos...');
        
        // Lister tous les fichiers
        const allFiles = await listAllFiles('photos');
        
        console.log(`✅ ${allFiles.length} fichiers trouvés dans le bucket`);
        
        // Filtrer pour octobre/novembre 2025
        const targetFiles = allFiles.filter(file => isInTargetPeriod(file));
        
        if (targetFiles.length === 0) {
            console.log('ℹ️  Aucun fichier trouvé pour octobre/novembre 2025');
            
            // Afficher quelques exemples de dates pour débogage
            console.log('\n📝 Exemples de fichiers trouvés:');
            for (let i = 0; i < Math.min(5, allFiles.length); i++) {
                const file = allFiles[i];
                console.log(`  • ${file.path} (${file.created_at})`);
            }
            return;
        }
        
        console.log(`\n📁 ${targetFiles.length} fichiers à supprimer (octobre/novembre ${year})`);
        
        // Afficher quelques exemples
        console.log('\n📝 Exemples de fichiers à supprimer:');
        for (let i = 0; i < Math.min(5, targetFiles.length); i++) {
            const file = targetFiles[i];
            console.log(`  • ${file.path} (${file.created_at})`);
        }
        if (targetFiles.length > 5) {
            console.log(`  ... et ${targetFiles.length - 5} autres`);
        }
        
        if (!isDryRun) {
            console.log('\n⚠️  ATTENTION: Suppression réelle en cours!');
            console.log('   Appuyez Ctrl+C pour annuler...');
            await new Promise(resolve => setTimeout(resolve, 5000));
        }
        
        // Traiter par lots de 5
        const batchSize = 5;
        let totalProcessed = 0;
        let totalSuccess = 0;
        let totalErrors = 0;
        
        for (let i = 0; i < targetFiles.length; i += batchSize) {
            const batch = targetFiles.slice(i, i + batchSize);
            console.log(`\n📦 Lot ${Math.floor(i/batchSize) + 1}/${Math.ceil(targetFiles.length/batchSize)} (${batch.length} fichiers)`);
            
            const results = await deleteBatch(batch);
            
            for (const result of results) {
                totalProcessed++;
                if (result.success) {
                    totalSuccess++;
                } else {
                    totalErrors++;
                }
            }
            
            // Pause entre les lots
            if (i + batchSize < targetFiles.length) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
        
        // Résumé
        console.log('\n=====================================');
        console.log('📊 RÉSUMÉ DE L\'OPÉRATION:');
        console.log(`  • Total traité: ${totalProcessed}`);
        console.log(`  • Succès: ${totalSuccess}`);
        console.log(`  • Erreurs: ${totalErrors}`);
        console.log(`  • Mode: ${isDryRun ? 'DRY RUN' : 'SUPPRESSION RÉELLE'}`);
        
        if (isDryRun) {
            console.log('\n💡 Pour effectuer la suppression réelle, relancez avec: node delete_photos_storage.js --confirm');
        } else {
            console.log('\n✅ Opération terminée!');
        }
        
    } catch (error) {
        console.error('❌ Erreur fatale:', error.message);
        process.exit(1);
    }
}

// Exécuter
main();
