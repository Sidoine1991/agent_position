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

console.log('📄 GÉNÉRATION RAPPORT PADIAP AVEC STATISTIQUES MISES À JOUR');
console.log('='.repeat(80));

async function genererRapportMAJ() {
  try {
    // 1. Récupérer les données d'analyse
    console.log('📋 Lecture des données d\'analyse...');
    
    const analyseFile = `analyse_taux_validation_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}.json`;
    const rapportContent = await fs.readFile(analyseFile, 'utf8');
    const analyse = JSON.parse(rapportContent);
    
    console.log(`✅ Analyse trouvée: ${analyseFile}`);
    
    // 2. Calculer les statistiques correctes
    const totalAttendus = 26; // 2 superviseurs + 24 agents
    const totalInscrits = analyse.situation_actuelle.total_inscrits;
    const superviseursInscrits = analyse.situation_actuelle.superviseurs_inscrits;
    const agentsInscrits = analyse.situation_actuelle.agents_inscrits;
    const superviseursValides = analyse.validations.superviseurs_valides;
    const agentsValides = analyse.validations.agents_valides;
    const totalValides = superviseursValides + agentsValides;
    
    // Calculer les taux corrects
    const tauxGlobal = (totalValides / totalAttendus) * 100;
    const tauxSuperviseurs = (superviseursValides / 2) * 100; // 2 superviseurs attendus
    const tauxAgents = (agentsValides / 24) * 100; // 24 agents attendus
    const tauxCouverture = (totalInscrits / totalAttendus) * 100;
    
    console.log('\n📊 STATISTIQUES CALCULÉES:');
    console.log(`├── Taux global: ${tauxGlobal.toFixed(1)}%`);
    console.log(`├── Taux superviseurs: ${tauxSuperviseurs.toFixed(1)}%`);
    console.log(`├── Taux agents: ${tauxAgents.toFixed(1)}%`);
    console.log(`└── Taux couverture: ${tauxCouverture.toFixed(1)}%`);
    
    // 3. Générer le HTML avec statistiques mises à jour
    console.log('\n📝 Génération du HTML mis à jour...');
    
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
        ${analyse.detail_superviseurs.map(sup => `
            <div class="agent-card validated">
                <div class="agent-name">${sup.nom}</div>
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
                        <span class="detail-value">${sup.valide ? 'Oui' : 'Non'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">📅 Date:</span>
                        <span class="detail-value">${sup.date_inscription ? new Date(sup.date_inscription).toLocaleDateString('fr-FR') : 'N/A'}</span>
                    </div>
                </div>
            </div>
        `).join('')}
    </div>

    <div class="page-break"></div>

    <div class="section-title">👥 AGENTS PADIAP (${agentsInscrits})</div>
    <div class="agents-grid">
        ${analyse.detail_agents.map(agent => `
            <div class="agent-card ${agent.valide ? 'validated' : 'pending'}">
                <div class="agent-name">${agent.nom}</div>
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
                        <span class="detail-value">${agent.valide ? 'Oui' : 'Non'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">📅 Date:</span>
                        <span class="detail-value">${agent.date_inscription ? new Date(agent.date_inscription).toLocaleDateString('fr-FR') : 'N/A'}</span>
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

    // 4. Sauvegarder le fichier HTML
    const htmlFileName = `rapport_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}_maj.html`;
    await fs.writeFile(htmlFileName, htmlContent);
    console.log(`✅ Fichier HTML généré: ${htmlFileName}`);
    
    // 5. Afficher le résumé
    console.log('\n' + '='.repeat(80));
    console.log('📊 RÉSUMÉ DES STATISTIQUES MISES À JOUR');
    console.log('='.repeat(80));
    console.log(`🎯 Structure attendue: ${totalAttendus} conseillers (2 superviseurs + 24 agents)`);
    console.log(`📋 Situation actuelle:`);
    console.log(`├── Superviseurs: ${superviseursInscrits}/2 (${tauxSuperviseurs.toFixed(1)}%)`);
    console.log(`├── Agents: ${agentsInscrits}/24 (${tauxAgents.toFixed(1)}%)`);
    console.log(`├── Total inscrits: ${totalInscrits}/${totalAttendus} (${tauxCouverture.toFixed(1)}%)`);
    console.log(`└── Total validés: ${totalValides}/${totalAttendus} (${tauxGlobal.toFixed(1)}%)`);
    
    console.log('\n💡 RECOMMANDATIONS:');
    console.log(`1. Recruter ${2 - superviseursInscrits} superviseur(s) manquant(s)`);
    console.log(`2. Recruter ${24 - agentsInscrits} agent(s) manquant(s)`);
    
    const nonValides = analyse.detail_agents.filter(agent => !agent.valide).length + 
                     analyse.detail_superviseurs.filter(sup => !sup.valide).length;
    if (nonValides > 0) {
      console.log(`3. Valider les ${nonValides} conseillers en attente de validation`);
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('🎉 GÉNÉRATION TERMINÉE');
    console.log('='.repeat(80));
    console.log(`📄 Rapport HTML mis à jour: ${htmlFileName}`);
    console.log('🖨  Ouvrez le fichier dans un navigateur pour imprimer en PDF');
    
    return htmlFileName;
    
  } catch (error) {
    console.error('❌ Erreur génération rapport:', error.message);
    throw error;
  }
}

// Exécuter la génération
genererRapportMAJ().catch(console.error);
