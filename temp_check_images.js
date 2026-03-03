#!/usr/bin/env node

/**
 * Script pour vérifier les données images dans Supabase avant suppression
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Erreur: SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkImagesData() {
  try {
    console.log('🔍 Connexion à Supabase...');
    console.log(`URL: ${supabaseUrl}`);
    
    // Vérifier les tables avec des images
    console.log('\n📊 Vérification des données images...');
    
    // 1. presence_validations
    const { data: validations, error: validationsError } = await supabase
      .from('presence_validations')
      .select('id, photo_url, checkin_timestamp, agent_id')
      .not('photo_url', 'is', null)
      .limit(10);
    
    if (validationsError) {
      console.error('❌ Erreur presence_validations:', validationsError.message);
    } else {
      console.log(`\n📸 presence_validations: ${validations.length} photos trouvées (sur 10 premières)`);
      validations.forEach((row, i) => {
        console.log(`   ${i+1}. ID: ${row.id}, Agent: ${row.agent_id}, Date: ${row.checkin_timestamp}, URL: ${row.photo_url?.substring(0, 80)}...`);
      });
    }
    
    // 2. Vérifier le nombre total de photos
    const { count, error: countError } = await supabase
      .from('presence_validations')
      .select('id', { count: 'exact', head: true })
      .not('photo_url', 'is', null);
    
    if (countError) {
      console.error('❌ Erreur comptage:', countError.message);
    } else {
      console.log(`\n📊 Total des photos dans presence_validations: ${count}`);
    }
    
    // 3. Vérifier les buckets de stockage
    console.log('\n📦 Vérification des buckets de stockage...');
    try {
      const { data: buckets } = await supabase.storage.listBuckets();
      if (buckets && buckets.length > 0) {
        console.log('Buckets trouvés:');
        buckets.forEach(bucket => {
          console.log(`   - ${bucket.name} (public: ${bucket.public})`);
        });
      } else {
        console.log('Aucun bucket trouvé');
      }
    } catch (bucketError) {
      console.error('❌ Erreur buckets:', bucketError.message);
    }
    
    // 4. Vérifier les anciennes photos (plus de 30 jours)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const { data: oldPhotos, error: oldPhotosError } = await supabase
      .from('presence_validations')
      .select('id, photo_url, checkin_timestamp')
      .not('photo_url', 'is', null)
      .lt('checkin_timestamp', thirtyDaysAgo.toISOString())
      .limit(5);
    
    if (oldPhotosError) {
      console.error('❌ Erreur anciennes photos:', oldPhotosError.message);
    } else {
      console.log(`\n📅 Photos de plus de 30 jours: ${oldPhotos.length} exemples`);
      oldPhotos.forEach((row, i) => {
        console.log(`   ${i+1}. ID: ${row.id}, Date: ${row.checkin_timestamp}`);
      });
    }
    
  } catch (error) {
    console.error('❌ Erreur:', error.message);
    process.exit(1);
  }
}

checkImagesData();
