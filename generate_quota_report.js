#!/usr/bin/env node

/**
 * Script pour générer un rapport des photos à supprimer
 * À fournir au support Supabase pour déblocage du quota
 */

const fs = require('fs');
const path = require('path');

console.log('📋 Génération du rapport pour le support Supabase');
console.log('==========================================');

// Créer le rapport
const report = {
    project: 'eoamsmtdspedumjmmeui.supabase.co',
    issue: 'Storage quota exceeded - Need to delete photos from October/November 2025',
    requested_action: 'Please temporarily lift storage restrictions to allow deletion of old photos',
    target_period: 'October 2025 - November 2025',
    bucket: 'photos',
    estimated_files: 'Unknown (quota prevents listing)',
    urgency: 'HIGH - Cannot access storage to free up space',
    contact_email: 'project owner',
    generated_at: new Date().toISOString(),
    steps_requested: [
        '1. Temporarily lift storage quota restrictions',
        '2. Allow access to Storage API for listing files',
        '3. Allow deletion of files from October/November 2025',
        '4. Re-apply quota after cleanup is complete'
    ],
    technical_details: {
        service_role_key_available: true,
        api_endpoint: 'https://eoamsmtdspedumjmmeui.supabase.co',
        bucket_name: 'photos',
        target_path_pattern: 'checkins/*/*/*2025-10* OR checkins/*/*/*2025-11*'
    }
};

// Sauvegarder le rapport
const reportPath = path.join(__dirname, 'supabase_quota_report.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

console.log('✅ Rapport généré:', reportPath);
console.log('\n📄 Contenu du rapport:');
console.log(JSON.stringify(report, null, 2));

console.log('\n📧 Message à copier pour le support Supabase:');
console.log('='.repeat(50));
console.log(`
Subject: URGENT - Storage quota exceeded - Need temporary access for cleanup

Dear Supabase Support,

Our project (eoamsmtdspedumjmmeui.supabase.co) has exceeded its storage quota and we cannot access the Storage API to free up space.

We need to delete photos from October and November 2025 from the "photos" bucket, but the quota restriction prevents us from:

1. Listing files in the bucket
2. Deleting old files to free up space
3. Accessing the Storage API at all

Could you please:
1. Temporarily lift the storage quota restrictions for our project
2. Allow us to access the Storage API for a few hours
3. We will immediately delete the old photos (Oct/Nov 2025) to free up space
4. You can then re-apply the quota restrictions

This is urgent as it blocks our entire application functionality.

Technical details:
- Project: eoamsmtdspedumjmmeui.supabase.co
- Bucket: photos
- Target files: checkins/*/2025-10/* and checkins/*/2025-11/*
- We have service role key ready for deletion

Thank you for your prompt assistance.
`);
console.log('='.repeat(50));

console.log('\n📋 Étapes suivantes:');
console.log('1. Copiez le message ci-dessus');
console.log('2. Envoyez-le à https://supabase.help');
console.log('3. Une fois le quota débloqué, exécutez: node delete_photos_storage.js --confirm');
