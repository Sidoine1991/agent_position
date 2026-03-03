#!/usr/bin/env node

/**
 * Script de suppression des photos avec clé service role
 * Utilise la clé service role pour contourner les limitations de quota
 */

const https = require('https');

// Configuration Supabase avec clé service role
const SUPABASE_URL = 'https://eoamsmtdspedumjmmeui.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y';

// Récupérer les arguments
const args = process.argv.slice(2);
const isDryRun = !args.includes('--confirm');
const year = 2025; // Octobre/Novembre 2025

console.log('🗑️  Suppression des photos avec clé Service Role');
console.log('==========================================');
console.log(`📅 Période: Octobre et Novembre ${year}`);
console.log(`📦 Bucket: photos`);
console.log(`🔑 Authentification: Service Role (contourne quota)`);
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
 * Récupérer les enregistrements de presence_validations avec photos
 */
async function getPhotoRecords() {
    console.log('📋 Récupération des enregistrements avec photos...');
    
    const startDate = `${year}-10-01`;
    const endDate = `${year}-12-01`;
    
    const options = {
        hostname: 'eoamsmtdspedumjmmeui.supabase.co',
        port: 443,
        path: `/rest/v1/presence_validations?select=photo_url,checkin_timestamp&photo_url=not.null&checkin_timestamp=gte.${startDate}&checkin_timestamp=lt.${endDate}&order=checkin_timestamp`,
        method: 'GET',
        headers: {
            'apikey': SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal'
        }
    };
    
    try {
        const result = await makeRequest(options);
        console.log(`✅ ${result.body.length} enregistrements avec photos trouvés`);
        return result.body;
    } catch (error) {
        console.error('❌ Erreur lors de la récupération:', error.message);
        return [];
    }
}

/**
 * Extraire le chemin du fichier depuis photo_url
 */
function extractFilePath(photoUrl) {
    if (!photoUrl) return null;
    
    // Format: https://project.supabase.co/storage/v1/object/public/photos/path/to/file.jpg
    const match = photoUrl.match(/\/photos\/(.+)$/);
    return match ? match[1] : null;
}

/**
 * Supprimer un fichier du storage
 */
async function deleteFile(filePath) {
    const options = {
        hostname: 'eoamsmtdspedumjmmeui.supabase.co',
        port: 443,
        path: `/storage/v1/object/photos/${filePath}`,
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
 * Supprimer par lots de 5 fichiers (plus petit pour éviter les timeouts)
 */
async function deleteBatch(filePaths) {
    const results = [];
    
    for (const filePath of filePaths) {
        if (isDryRun) {
            console.log(`  📄 [DRY RUN] Supprimer: ${filePath}`);
            results.push({ success: true, path: filePath });
        } else {
            console.log(`  🗑️  Suppression: ${filePath}`);
            const result = await deleteFile(filePath);
            results.push(result);
            
            if (result.success) {
                console.log(`    ✅ Supprimé`);
            } else {
                console.log(`    ❌ Erreur: ${result.error}`);
            }
        }
        
        // Pause plus longue pour éviter le rate limiting
        await new Promise(resolve => setTimeout(resolve, 200));
    }
    
    return results;
}

/**
 * Fonction principale
 */
async function main() {
    try {
        // Récupérer les enregistrements
        const records = await getPhotoRecords();
        
        if (records.length === 0) {
            console.log('ℹ️  Aucune photo trouvée pour cette période');
            return;
        }
        
        // Afficher quelques exemples
        console.log('\n📝 Exemples de photos trouvées:');
        for (let i = 0; i < Math.min(5, records.length); i++) {
            const record = records[i];
            console.log(`  • ${record.checkin_timestamp}: ${record.photo_url}`);
        }
        if (records.length > 5) {
            console.log(`  ... et ${records.length - 5} autres`);
        }
        
        // Extraire les chemins des fichiers
        const filePaths = [];
        const duplicates = new Set();
        
        for (const record of records) {
            const filePath = extractFilePath(record.photo_url);
            if (filePath && !duplicates.has(filePath)) {
                filePaths.push(filePath);
                duplicates.add(filePath);
            }
        }
        
        console.log(`\n📁 ${filePaths.length} fichiers uniques à traiter`);
        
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
        
        for (let i = 0; i < filePaths.length; i += batchSize) {
            const batch = filePaths.slice(i, i + batchSize);
            console.log(`\n📦 Lot ${Math.floor(i/batchSize) + 1}/${Math.ceil(filePaths.length/batchSize)} (${batch.length} fichiers)`);
            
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
            if (i + batchSize < filePaths.length) {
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
            console.log('\n💡 Pour effectuer la suppression réelle, relancez avec: node delete_photos_service.js --confirm');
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
