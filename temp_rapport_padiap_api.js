require('dotenv').config();

console.log('📊 RAPPORT AGENTS PADIAP (API REST)');
console.log('='.repeat(60));

async function rapportPADIAP() {
  try {
    // Appeler l'API pour récupérer les agents
    console.log('\n🔍 Récupération des agents...');
    
    const response = await fetch('http://localhost:3010/api/users', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    const allUsers = data.users || [];
    
    // Filtrer les agents PADIAP
    const padiapAgents = allUsers.filter(user => {
      const searchStr = `${user.name || ''} ${user.email || ''} ${user.departement || ''} ${user.commune || ''}`.toLowerCase();
      return searchStr.includes('padiap');
    });
    
    console.log(`📊 ${padiapAgents.length} agent(s) PADIAP trouvé(s) sur ${allUsers.length} total`);
    
    // Analyser les états
    const verified = padiapAgents.filter(u => u.is_verified);
    const unverified = padiapAgents.filter(u => !u.is_verified);
    
    console.log(`\n✅ Agents vérifiés: ${verified.length}`);
    console.log(`⏳ Agents en attente: ${unverified.length}`);
    
    // Détails
    if (verified.length > 0) {
      console.log('\n✅ AGENTS VÉRIFIÉS:');
      verified.forEach((agent, i) => {
        console.log(`   ${i+1}. ${agent.name} (${agent.email})`);
      });
    }
    
    if (unverified.length > 0) {
      console.log('\n⏳ AGENTS EN ATTENTE:');
      unverified.forEach((agent, i) => {
        console.log(`   ${i+1}. ${agent.name} (${agent.email})`);
      });
    }
    
  } catch (error) {
    console.error('❌ Erreur:', error.message);
  }
}

rapportPADIAP();
