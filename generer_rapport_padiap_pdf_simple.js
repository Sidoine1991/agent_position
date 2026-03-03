require('dotenv').config();
const path = require('path');
const fs = require('fs').promises;

console.log('📄 GÉNÉRATION RAPPORT PADIAP PDF (VERSION SIMPLE)');
console.log('='.repeat(80));

async function generateSimplePDF() {
  try {
    // Lire le rapport JSON existant
    console.log('📋 Lecture du rapport JSON...');
    
    const rapportFiles = await fs.readdir('.').then(files => 
      files.filter(f => f.startsWith('rapport_padiap_') && f.endsWith('.json'))
    );
    
    if (rapportFiles.length === 0) {
      console.error('❌ Aucun rapport PADIAP trouvé.');
      return;
    }
    
    const latestReport = rapportFiles.sort().pop();
    console.log(`📄 Utilisation du rapport: ${latestReport}`);
    
    const rapportContent = await fs.readFile(latestReport, 'utf8');
    const rapport = JSON.parse(rapportContent);
    
    // Générer un HTML simple et stylisé
    console.log('📝 Génération du HTML...');
    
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
            <h3>👥 TOTAL AGENTS</h3>
            <div class="number">${rapport.statistiques_generales.total_agents_padiap}</div>
        </div>
        <div class="stat-box">
            <h3>✅ VALIDÉS</h3>
            <div class="number">${rapport.statistiques_generales.agents_valides}</div>
        </div>
        <div class="stat-box">
            <h3>⏳ EN ATTENTE</h3>
            <div class="number">${rapport.statistiques_generales.agents_en_attente}</div>
        </div>
        <div class="stat-box">
            <h3>📈 TAUX VALIDATION</h3>
            <div class="number">${rapport.statistiques_generales.taux_validation}%</div>
        </div>
    </div>

    <div class="section-title">✅ AGENTS AVEC INSCRIPTION VALIDÉE (${rapport.statistiques_generales.agents_valides})</div>
    <div class="agents-grid">
        ${rapport.resume_par_statut.agents_complets_inscrits.map(agent => `
            <div class="agent-card validated">
                <div class="agent-name">${agent.nom}</div>
                <div class="agent-details">
                    <div class="detail-item">
                        <span class="detail-label">📧 Email:</span>
                        <span class="detail-value">${agent.email}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">📱 Téléphone:</span>
                        <span class="detail-value">${agent.telephone || 'N/A'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">🏢 Projet:</span>
                        <span class="detail-value">${agent.projet || 'N/A'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">📅 Date:</span>
                        <span class="detail-value">${agent.date_validation || new Date().toLocaleDateString('fr-FR')}</span>
                    </div>
                </div>
            </div>
        `).join('')}
    </div>

    <div class="page-break"></div>

    <div class="section-title">⏳ AGENTS EN ATTENTE DE VALIDATION (${rapport.statistiques_generales.agents_en_attente})</div>
    <div class="agents-grid">
        ${rapport.resume_par_statut.agents_en_attente_validation.map(agent => `
            <div class="agent-card pending">
                <div class="agent-name">${agent.nom}</div>
                <div class="agent-details">
                    <div class="detail-item">
                        <span class="detail-label">📧 Email:</span>
                        <span class="detail-value">${agent.email}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">📱 Téléphone:</span>
                        <span class="detail-value">${agent.telephone || 'N/A'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">🔢 Code:</span>
                        <span class="detail-value">${agent.code_envoye}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">⏰ Expiration:</span>
                        <span class="detail-value">${agent.date_inscription}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">🏢 Projet:</span>
                        <span class="detail-value">${agent.projet || 'N/A'}</span>
                    </div>
                </div>
            </div>
        `).join('')}
    </div>

    <div class="footer">
        <p><strong>Rapport généré automatiquement par le système Presence CCR-B</strong></p>
        <p>Date de génération: ${new Date().toLocaleString('fr-FR')}</p>
        <p>Projet: PADIAP - Programme d'Appui au Développement de l'Inclusion et de l'Autonomie des Personnes</p>
        <p>Total agents: ${rapport.statistiques_generales.total_agents_padiap} | Validés: ${rapport.statistiques_generales.agents_valides} | En attente: ${rapport.statistiques_generales.agents_en_attente}</p>
    </div>
</body>
</html>`;

    // Sauvegarder le fichier HTML
    const htmlFileName = `rapport_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}_print.html`;
    await fs.writeFile(htmlFileName, htmlContent);
    console.log(`✅ Fichier HTML généré: ${htmlFileName}`);

    // Instructions pour convertir en PDF manuellement
    console.log('\n' + '='.repeat(80));
    console.log('📄 INSTRUCTIONS POUR CONVERTIR EN PDF:');
    console.log('='.repeat(80));
    console.log('1. Ouvrez le fichier HTML dans votre navigateur:');
    console.log(`   ${htmlFileName}`);
    console.log('2. Utilisez "Imprimer" ou "Exporter en PDF" dans le navigateur');
    console.log('3. Choisissez "Enregistrer au format PDF" comme destination');
    console.log('4. Le PDF sera généré avec la mise en forme professionnelle');
    
    // Alternative: Essayer avec html-pdf-simple
    try {
      console.log('\n🔄 Tentative de génération PDF automatique...');
      const HTMLToPDF = require('html-pdf-simple');
      
      const pdfFileName = `rapport_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}.pdf`;
      
      return new Promise((resolve, reject) => {
        HTMLToPDF.create(htmlContent, {
          format: 'A4',
          orientation: 'portrait',
          border: {
            top: '20mm',
            right: '20mm',
            bottom: '20mm',
            left: '20mm'
          }
        }).toFile(pdfFileName, (err, res) => {
          if (err) {
            console.error('❌ Erreur génération PDF automatique:', err.message);
            console.log('💡 Utilisez la méthode manuelle ci-dessus');
            resolve(htmlFileName);
          } else {
            console.log(`✅ PDF généré automatiquement: ${pdfFileName}`);
            resolve(pdfFileName);
          }
        });
      });
      
    } catch (pdfError) {
      console.log('⚠️  html-pdf-simple non disponible');
      console.log('💡 Utilisez la méthode manuelle avec le fichier HTML');
      return htmlFileName;
    }
    
  } catch (error) {
    console.error('❌ Erreur génération rapport:', error.message);
    throw error;
  }
}

// Fonction principale
async function main() {
  try {
    await generateSimplePDF();
    
    console.log('\n🎉 GÉNÉRATION TERMINÉE');
    console.log('='.repeat(80));
    console.log('📄 Le rapport est prêt pour être imprimé ou converti en PDF');
    console.log('🖨  Ouvrez le fichier HTML dans un navigateur pour imprimer');
    console.log('📱  Compatible avec tous les navigateurs modernes');
    
  } catch (error) {
    console.error('❌ Erreur:', error.message);
  }
}

main();
