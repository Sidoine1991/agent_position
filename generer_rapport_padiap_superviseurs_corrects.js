require('dotenv').config();
const path = require('path');
const fs = require('fs').promises;
const { createClient } = require('@supabase/supabase-js');

// Charger les variables d'environnement
try {
  require('dotenv').config({ path: path.join(__dirname, '.env'), override: true });
  require('dotenv').config({ path: path.join(__dirname, 'web/.env'), override: false });
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_PROJECT_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
} catch { }

const supabaseUrlRaw = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseUrl = typeof supabaseUrlRaw === 'string'
  ? supabaseUrlRaw.trim().replace(/\/+$/, '')
  : '';
const supabaseKeyRaw = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY
  || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const supabaseKey = typeof supabaseKeyRaw === 'string' ? supabaseKeyRaw.trim() : '';

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('📄 GÉNÉRATION RAPPORT PADIAP AVEC SUPERVISEURS CORRECTS');
console.log('='.repeat(80));

async function genererRapportSuperviseursCorrects() {
  try {
    // 1. Récupérer tous les utilisateurs
    console.log('📋 Récupération de tous les utilisateurs...');
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (usersError) {
      console.error('❌ Erreur récupération utilisateurs:', usersError.message);
      return;
    }
    
    console.log(`✅ ${users.length} utilisateurs trouvés dans la base`);
    
    // 2. Identifier les superviseurs PADIAP (Djossou Fulbert et Franklin)
    console.log('\n🔍 Identification des superviseurs PADIAP...');
    
    // Djossou Fulbert
    const djossouFulbert = users.find(user => 
      user.name && user.name.toLowerCase().includes('djossou') &&
      user.name.toLowerCase().includes('fulbert')
    );
    
    // Franklin (AGBO Phanus Franklin Donwedossin)
    const franklin = users.find(user => 
      user.name && user.name.toLowerCase().includes('franklin')
    );
    
    const superviseursPadiap = [];
    
    if (djossouFulbert) {
      superviseursPadiap.push({
        ...djossouFulbert,
        type_superviseur: 'Djossou Fulbert (Admin)'
      });
    }
    
    if (franklin) {
      superviseursPadiap.push({
        ...franklin,
        type_superviseur: 'AGBO Phanus Franklin Donwedossin'
      });
    }
    
    console.log(`✅ ${superviseursPadiap.length} superviseurs PADIAP identifiés`);
    
    // 3. Filtrer les agents PADIAP
    console.log('\n🔍 Filtrage des agents PADIAP...');
    
    const agentsPadiap = users.filter(user => {
      // Exclure les superviseurs
      const estSuperviseur = superviseursPadiap.some(sup => sup.id === user.id);
      if (estSuperviseur) return false;
      
      // Critères pour identifier les agents PADIAP
      const estAgent = user.role && user.role.toLowerCase() === 'agent';
      
      const hasPadiap = 
        (user.project_name && user.project_name.toLowerCase().includes('padiap')) ||
        (user.departement && user.departement.toLowerCase().includes('padiap')) ||
        (user.commune && user.commune.toLowerCase().includes('padiap')) ||
        (user.village && user.village.toLowerCase().includes('padiap')) ||
        (user.name && user.name.toLowerCase().includes('padiap')) ||
        (user.email && user.email.toLowerCase().includes('padiap'));
      
      return estAgent && hasPadiap;
    });
    
    console.log(`✅ ${agentsPadiap.length} agents PADIAP identifiés`);
    
    // 4. Calculer les statistiques
    const totalAttendus = 26; // 2 superviseurs + 24 agents
    const superviseursInscrits = superviseursPadiap.length;
    const agentsInscrits = agentsPadiap.length;
    const totalInscrits = superviseursInscrits + agentsInscrits;
    
    const superviseursValides = superviseursPadiap.filter(sup => sup.is_verified === true).length;
    const agentsValides = agentsPadiap.filter(agent => agent.is_verified === true).length;
    const totalValides = superviseursValides + agentsValides;
    
    const tauxGlobal = (totalValides / totalAttendus) * 100;
    const tauxSuperviseurs = (superviseursValides / 2) * 100; // 2 superviseurs attendus
    const tauxAgents = (agentsValides / 24) * 100; // 24 agents attendus
    const tauxCouverture = (totalInscrits / totalAttendus) * 100;
    
    console.log('\n📊 STATISTIQUES CALCULÉES:');
    console.log(`├── Taux global: ${tauxGlobal.toFixed(1)}%`);
    console.log(`├── Taux superviseurs: ${tauxSuperviseurs.toFixed(1)}%`);
    console.log(`├── Taux agents: ${tauxAgents.toFixed(1)}%`);
    console.log(`└── Taux couverture: ${tauxCouverture.toFixed(1)}%`);
    
    // 5. Générer le HTML avec superviseurs corrects
    console.log('\n📝 Génération du HTML avec superviseurs corrects...');
    
    const htmlContent = `
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Rapport Agents PADIAP - ${new Date().toLocaleDateString('fr-FR')}</title>
    <style>
        @page {
            size: A4;
            margin: 2cm;
        }
        body {
            font-family: Arial, sans-serif;
            font-size: 12px;
            line-height: 1.4;
            color: #333;
            margin: 0;
            padding: 0;
        }
        .header {
            text-align: center;
            border-bottom: 3px solid #2c3e50;
            padding-bottom: 20px;
            margin-bottom: 30px;
            background: #f8f9fa;
        }
        .header h1 {
            color: #2c3e50;
            margin: 0;
            font-size: 24px;
            font-weight: bold;
        }
        .header .subtitle {
            color: #7f8c8d;
            font-size: 14px;
            margin-top: 8px;
        }
        .stats-grid {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr 1fr;
            gap: 15px;
            margin-bottom: 30px;
        }
        .stat-box {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 15px;
            border-radius: 8px;
            text-align: center;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        .stat-box h3 {
            margin: 0 0 8px 0;
            font-size: 14px;
        }
        .stat-box .number {
            font-size: 28px;
            font-weight: bold;
            margin: 0;
        }
        .section-title {
            background: #2c3e50;
            color: white;
            padding: 12px 20px;
            font-size: 16px;
            font-weight: bold;
            margin: 30px 0 15px 0;
            border-radius: 6px;
        }
        .agents-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 20px;
        }
        .agent-card {
            background: #ffffff;
            border: 1px solid #e9ecef;
            border-radius: 8px;
            padding: 15px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.05);
            page-break-inside: avoid;
        }
        .agent-card.pending {
            border-left: 4px solid #ffc107;
        }
        .agent-card.validated {
            border-left: 4px solid #28a745;
        }
        .agent-name {
            font-size: 16px;
            font-weight: bold;
            color: #2c3e50;
            margin-bottom: 12px;
            padding-bottom: 8px;
            border-bottom: 1px solid #e9ecef;
        }
        .agent-details {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
            font-size: 11px;
        }
        .detail-item {
            display: flex;
            margin-bottom: 4px;
        }
        .detail-label {
            font-weight: bold;
            color: #6c757d;
            min-width: 80px;
            margin-right: 8px;
        }
        .detail-value {
            color: #495057;
            word-break: break-word;
        }
        .status-badge {
            display: inline-block;
            padding: 3px 8px;
            border-radius: 12px;
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
        }
        .status-validated {
            background: #28a745;
            color: white;
        }
        .status-pending {
            background: #ffc107;
            color: #212529;
        }
        .footer {
            text-align: center;
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #dee2e6;
            color: #6c757d;
            font-size: 11px;
        }
        .page-break {
            page-break-before: always;
        }
        @media print {
            body { font-size: 10px; }
            .agents-grid { grid-template-columns: 1fr; }
            .page-break { page-break-before: always; }
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>📊 RAPPORT DES AGENTS PADIAP</h1>
        <div class="subtitle">
            Projet d'Appui au Développement des Investissements Agricoles Productifs
        </div>
        <div class="subtitle">
            Niveau d'inscriptions des agents sur la plateforme de gestion de présences (Présences CCR-B)
        </div>
        <div class="subtitle">
            Généré le ${new Date().toLocaleDateString('fr-FR', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
        </div>
    </div>

    <div class="stats-grid">
        <div class="stat-box">
            <h3>👥 TOTAL ATTENDUS</h3>
            <div class="number">${totalAttendus}</div>
        </div>
        <div class="stat-box">
            <h3>✅ INSCRITS</h3>
            <div class="number">${totalInscrits}</div>
        </div>
        <div class="stat-box">
            <h3>✅ VALIDÉS</h3>
            <div class="number">${totalValides}</div>
        </div>
        <div class="stat-box">
            <h3>📈 TAUX GLOBAL</h3>
            <div class="number">${tauxGlobal.toFixed(1)}%</div>
        </div>
    </div>

    <div class="section-title">👨‍💼 SUPERVISEURS PADIAP (${superviseursInscrits})</div>
    <div class="agents-grid">
        ${superviseursPadiap.map(sup => `
            <div class="agent-card ${sup.is_verified ? 'validated' : 'pending'}">
                <div class="agent-name">${sup.type_superviseur}</div>
                <div class="agent-details">
                    <div class="detail-item">
                        <span class="detail-label">📧 Email:</span>
                        <span class="detail-value">${sup.email}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">🎭 Rôle:</span>
                        <span class="detail-value">${sup.role}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">✅ Validé:</span>
                        <span class="detail-value">${sup.is_verified ? 'Oui' : 'Non'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">📅 Date:</span>
                        <span class="detail-value">${sup.created_at ? new Date(sup.created_at).toLocaleDateString('fr-FR') : 'N/A'}</span>
                    </div>
                </div>
            </div>
        `).join('')}
    </div>

    <div class="page-break"></div>

    <div class="section-title">👥 AGENTS PADIAP (${agentsInscrits})</div>
    <div class="agents-grid">
        ${agentsPadiap.map(agent => `
            <div class="agent-card ${agent.is_verified ? 'validated' : 'pending'}">
                <div class="agent-name">${agent.name}</div>
                <div class="agent-details">
                    <div class="detail-item">
                        <span class="detail-label">📧 Email:</span>
                        <span class="detail-value">${agent.email}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">🎭 Rôle:</span>
                        <span class="detail-value">${agent.role}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">✅ Validé:</span>
                        <span class="detail-value">${agent.is_verified ? 'Oui' : 'Non'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">📅 Date:</span>
                        <span class="detail-value">${agent.created_at ? new Date(agent.created_at).toLocaleDateString('fr-FR') : 'N/A'}</span>
                    </div>
                </div>
            </div>
        `).join('')}
    </div>

    <div class="footer">
        <p><strong>Rapport généré automatiquement par le système Presence CCR-B</strong></p>
        <p>Date de génération: ${new Date().toLocaleString('fr-FR')}</p>
        <p>Projet: PADIAP - Projet d'Appui au Développement des Investissements Agricoles Productifs</p>
        <p>Plateforme: Présences CCR-B - Système de gestion des présences</p>
        <p><strong>Statistiques:</strong> Attendus: ${totalAttendus} | Inscrits: ${totalInscrits} | Validés: ${totalValides} | Taux: ${tauxGlobal.toFixed(1)}%</p>
    </div>
</body>
</html>`;

    // 6. Sauvegarder le fichier HTML
    const htmlFileName = `rapport_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}_superviseurs_corrects.html`;
    await fs.writeFile(htmlFileName, htmlContent);
    console.log(`✅ Fichier HTML généré: ${htmlFileName}`);
    
    // 7. Afficher le résumé
    console.log('\n' + '='.repeat(80));
    console.log('📊 RÉSUMÉ DES SUPERVISEURS CORRECTS');
    console.log('='.repeat(80));
    console.log(`👨‍💼 Superviseurs PADIAP identifiés: ${superviseursInscrits}`);
    
    superviseursPadiap.forEach((sup, index) => {
      const statut = sup.is_verified ? '✅ Validé' : '⏳ En attente';
      console.log(`${(index + 1).toString().padStart(2, ' ')}. ${sup.type_superviseur} - ${statut}`);
      console.log(`   📧 ${sup.email}`);
      console.log(`   🎭 ${sup.role}`);
      console.log('');
    });
    
    console.log(`👥 Agents PADIAP: ${agentsInscrits}`);
    console.log(`📈 Taux global: ${tauxGlobal.toFixed(1)}%`);
    
    console.log('\n💡 RECOMMANDATIONS:');
    console.log(`1. Recruter ${24 - agentsInscrits} agent(s) manquant(s)`);
    
    const nonValides = agentsPadiap.filter(agent => !agent.is_verified).length + 
                     superviseursPadiap.filter(sup => !sup.is_verified).length;
    if (nonValides > 0) {
      console.log(`2. Valider les ${nonValides} conseillers en attente de validation`);
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('🎉 GÉNÉRATION TERMINÉE');
    console.log('='.repeat(80));
    console.log(`📄 Rapport HTML avec superviseurs corrects: ${htmlFileName}`);
    console.log('🖨  Ouvrez le fichier dans un navigateur pour imprimer en PDF');
    
    return htmlFileName;
    
  } catch (error) {
    console.error('❌ Erreur génération rapport:', error.message);
    throw error;
  }
}

// Exécuter la génération
genererRapportSuperviseursCorrects().catch(console.error);
