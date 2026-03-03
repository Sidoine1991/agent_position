// Script d'import optimisé pour les tables existantes
// Généré le: 2026-02-19T16:06:23.521Z
// Tables concernées: 11
// Version: 3.0.0

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs').promises;
const path = require('path');

// Configuration Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Veuillez configurer SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Ordre d'import optimisé pour les tables existantes
const importOrder = [
  'users', 'system_settings', 'projects', 'permissions',
  'presences', 'checkins', 'presence_validations',
  'notifications', 'user_sessions', 'reports', 'messages'
];

async function importTable(tableName) {
  try {
    console.log(`📥 Import: ${tableName}`);
    
    const filePath = path.join('./tables', `${tableName}.json`);
    
    try {
      const fileContent = await fs.readFile(filePath, 'utf8');
      const tableData = JSON.parse(fileContent);
      
      if (!tableData.data || tableData.data.length === 0) {
        console.log(`⚠️  Pas de données pour ${tableName}`);
        return { success: true, imported: 0, skipped: true };
      }
      
      // Import par lots optimisés
      const batchSize = 500;
      const batches = [];
      
      for (let i = 0; i < tableData.data.length; i += batchSize) {
        batches.push(tableData.data.slice(i, i + batchSize));
      }
      
      let totalImported = 0;
      let errorCount = 0;
      
      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        
        try {
          const { data, error } = await supabase
            .from(tableName)
            .insert(batch)
            .select();
          
          if (error) {
            console.error(`❌ Erreur batch ${i + 1}/${batches.length} ${tableName}:`, error.message);
            errorCount++;
            
            // Import ligne par ligne en cas d'erreur
            for (const row of batch) {
              try {
                const { data: singleData, error: singleError } = await supabase
                  .from(tableName)
                  .insert(row)
                  .select();
                
                if (!singleError && singleData) {
                  totalImported++;
                }
              } catch (singleErr) {
                // Ignorer les erreurs individuelles
              }
            }
          } else {
            totalImported += data.length;
            if (i % 5 === 0) {
              console.log(`✅ Progression ${tableName}: batch ${i + 1}/${batches.length} (${data.length} enregistrements)`);
            }
          }
        } catch (batchError) {
          console.error(`❌ Erreur batch ${i + 1} ${tableName}:`, batchError.message);
          errorCount++;
        }
        
        // Pause entre les batches
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      
      console.log(`📊 ${tableName}: ${totalImported} importés, ${errorCount} erreurs`);
      return { success: true, imported: totalImported, errors: errorCount };
      
    } catch (fileError) {
      if (fileError.code === 'ENOENT') {
        console.log(`⚠️  Fichier ${filePath} non trouvé, table ${tableName} ignorée`);
        return { success: true, imported: 0, skipped: true };
      }
      throw fileError;
    }
    
  } catch (error) {
    console.error(`❌ Erreur import ${tableName}:`, error.message);
    return { success: false, error: error.message };
  }
}

async function main() {
  console.log('🚀 DÉBUT IMPORT OPTIMISÉ');
  console.log('='.repeat(50));
  
  const existingTables = ['users', 'presences', 'presence_validations', 'projects', 'permissions', 'notifications', 'checkins', 'reports', 'user_sessions', 'system_settings', 'messages'];
  
  // Trier selon l'ordre d'import, puis ajouter les autres
  const sortedTables = [
    ...importOrder.filter(table => existingTables.includes(table)),
    ...existingTables.filter(table => !importOrder.includes(table))
  ];
  
  console.log(`📋 Ordre d'import: ${sortedTables.join(' -> ')}`);
  
  let totalImported = 0;
  let totalErrors = 0;
  let skippedTables = 0;
  
  for (const table of sortedTables) {
    const result = await importTable(table);
    
    if (result.success) {
      if (result.skipped) {
        skippedTables++;
      } else {
        totalImported += result.imported || 0;
        totalErrors += result.errors || 0;
      }
    } else {
      totalErrors++;
    }
    
    // Pause entre les tables
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  
  console.log('\n🎉 IMPORT TERMINÉ');
  console.log('='.repeat(50));
  console.log(`📊 Tables traitées: ${sortedTables.length}`);
  console.log(`📈 Total enregistrements: ${totalImported}`);
  console.log(`⚠️  Total erreurs: ${totalErrors}`);
  console.log(`⏭️  Tables ignorées: ${skippedTables}`);
  
  if (totalErrors > 0) {
    console.log('\n💡 Certaines erreurs sont normales (contraintes, doublons, etc.)');
  }
}

main().catch(console.error);
