#!/usr/bin/env node

/**
 * Script de diagnostic pour tester la connexion Supabase et détecter les tables
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

console.log('🔍 Diagnostic de la connexion Supabase...\n');

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Variables d\'environnement manquantes');
  process.exit(1);
}

console.log(`✅ URL Supabase: ${supabaseUrl.substring(0, 30)}...`);
console.log(`✅ Clé service role: ${supabaseKey.substring(0, 20)}...\n`);

const supabase = createClient(supabaseUrl, supabaseKey);

async function diagnose() {
  try {
    console.log('1️⃣ Test de connexion basique...');
    
    // Test avec une table simple
    const testTables = ['users', 'profiles', 'checkins', 'missions'];
    
    for (const table of testTables) {
      try {
        const { data, error, count } = await supabase
          .from(table)
          .select('*', { count: 'exact', head: true })
          .limit(1);
        
        if (error) {
          if (error.code === 'PGRST116') {
            console.log(`   ❌ Table "${table}": n'existe pas`);
          } else {
            console.log(`   ⚠️  Table "${table}": erreur - ${error.message}`);
          }
        } else {
          console.log(`   ✅ Table "${table}": existe (${count || 0} enregistrements)`);
        }
      } catch (e) {
        console.log(`   ❌ Table "${table}": exception - ${e.message}`);
      }
    }
    
    console.log('\n2️⃣ Test avec une requête RPC (si disponible)...');
    try {
      // Essayer de lister les tables via une fonction RPC si elle existe
      const { data, error } = await supabase.rpc('exec_sql', {
        query: "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' LIMIT 5"
      });
      
      if (error) {
        console.log(`   ⚠️  RPC exec_sql non disponible: ${error.message}`);
      } else {
        console.log(`   ✅ RPC disponible, ${data?.length || 0} tables trouvées`);
        if (data && data.length > 0) {
          console.log('   Tables:', data.map(t => t.table_name || t).join(', '));
        }
      }
    } catch (e) {
      console.log(`   ⚠️  RPC non disponible: ${e.message}`);
    }
    
    console.log('\n3️⃣ Test avec une requête directe sur auth.users...');
    try {
      const { data, error } = await supabase.auth.admin.listUsers({ limit: 1 });
      if (error) {
        console.log(`   ⚠️  Accès auth.users: ${error.message}`);
      } else {
        console.log(`   ✅ Accès auth.users OK (${data?.users?.length || 0} utilisateurs testés)`);
      }
    } catch (e) {
      console.log(`   ⚠️  Accès auth.users: ${e.message}`);
    }
    
    console.log('\n✅ Diagnostic terminé');
    console.log('\n💡 Si aucune table n\'est détectée:');
    console.log('   - Vérifiez que les tables existent dans votre projet Supabase');
    console.log('   - Vérifiez que la clé SERVICE_ROLE_KEY a les bonnes permissions');
    console.log('   - Vérifiez les règles RLS (Row Level Security) si elles sont activées');
    
  } catch (error) {
    console.error('\n❌ Erreur lors du diagnostic:', error.message);
    console.error(error);
  }
}

diagnose();

