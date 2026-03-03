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

console.log('📄 GÉNÉRATION DU RAPPORT PADIAP EN PDF');
console.log('='.repeat(80));

async function generatePDFReport() {
  try {
    // Récupérer les données du rapport existant
    console.log('📋 Lecture du rapport JSON existant...');
    
    const rapportFiles = await fs.readdir('.').then(files => 
      files.filter(f => f.startsWith('rapport_padiap_') && f.endsWith('.json'))
    );
    
    if (rapportFiles.length === 0) {
      console.error('❌ Aucun rapport PADIAP trouvé. Veuillez exécuter rapport_agents_padiap_complet.js d\'abord.');
      return;
    }
    
    const latestReport = rapportFiles.sort().pop();
    console.log(`📄 Utilisation du rapport: ${latestReport}`);
    
    const rapportContent = await fs.readFile(latestReport, 'utf8');
    const rapport = JSON.parse(rapportContent);
    
    // Générer le contenu HTML pour le PDF
    console.log('📝 Génération du contenu HTML...');
    
    const htmlContent = `
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Rapport Agents PADIAP - ${new Date().toLocaleDateString('fr-FR')}</title>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            margin: 0;
            padding: 20px;
            background-color: #f5f5f5;
            color: #333;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: white;
            padding: 30px;
            border-radius: 10px;
            box-shadow: 0 0 20px rgba(0,0,0,0.1);
        }
        .header {
            text-align: center;
            border-bottom: 3px solid #2c3e50;
            padding-bottom: 20px;
            margin-bottom: 30px;
        }
        .header h1 {
            color: #2c3e50;
            margin: 0;
            font-size: 28px;
        }
        .header .subtitle {
            color: #7f8c8d;
            font-size: 16px;
            margin-top: 10px;
        }
        .stats-container {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        .stat-card {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 20px;
            border-radius: 10px;
            text-align: center;
            box-shadow: 0 4px 15px rgba(102, 126, 234, 0.3);
        }
        .stat-card h3 {
            margin: 0 0 10px 0;
            font-size: 18px;
        }
        .stat-card .number {
            font-size: 36px;
            font-weight: bold;
            margin: 0;
        }
        .section {
            margin-bottom: 40px;
        }
        .section h2 {
            color: #2c3e50;
            border-bottom: 2px solid #3498db;
            padding-bottom: 10px;
            margin-bottom: 20px;
        }
        .agent-card {
            background: #f8f9fa;
            border: 1px solid #e9ecef;
            border-radius: 8px;
            padding: 20px;
            margin-bottom: 15px;
            border-left: 4px solid #28a745;
        }
        .agent-card.pending {
            border-left-color: #ffc107;
        }
        .agent-name {
            font-size: 18px;
            font-weight: bold;
            color: #2c3e50;
            margin-bottom: 10px;
        }
        .agent-info {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 10px;
            margin-top: 15px;
        }
        .info-item {
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .info-label {
            font-weight: bold;
            color: #6c757d;
            min-width: 80px;
        }
        .info-value {
            color: #495057;
        }
        .status-badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 12px;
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
            font-size: 14px;
        }
        .page-break {
            page-break-before: always;
        }
        @media print {
            body { padding: 0; }
            .container { box-shadow: none; border-radius: 0; }
            .page-break { page-break-before: always; }
        }
    </style>
</head>
<body>
    <div class="container">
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

        <div class="stats-container">
            <div class="stat-card">
                <h3>👥 Total Agents</h3>
                <div class="number">${rapport.statistiques_generales.total_agents_padiap}</div>
            </div>
            <div class="stat-card">
                <h3>✅ Validés</h3>
                <div class="number">${rapport.statistiques_generales.agents_valides}</div>
            </div>
            <div class="stat-card">
                <h3>⏳ En Attente</h3>
                <div class="number">${rapport.statistiques_generales.agents_en_attente}</div>
            </div>
            <div class="stat-card">
                <h3>📈 Taux Validation</h3>
                <div class="number">${rapport.statistiques_generales.taux_validation}%</div>
            </div>
        </div>

        <div class="section">
            <h2>✅ AGENTS AVEC INSCRIPTION VALIDÉE (${rapport.statistiques_generales.agents_valides})</h2>
            ${rapport.resume_par_statut.agents_complets_inscrits.map(agent => `
                <div class="agent-card">
                    <div class="agent-name">${agent.nom}</div>
                    <div class="agent-info">
                        <div class="info-item">
                            <span class="info-label">📧 Email:</span>
                            <span class="info-value">${agent.email}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">📱 Téléphone:</span>
                            <span class="info-value">${agent.telephone || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">🏢 Projet:</span>
                            <span class="info-value">${agent.projet || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">📅 Date:</span>
                            <span class="info-value">${agent.date_validation || new Date().toLocaleDateString('fr-FR')}</span>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>

        <div class="page-break"></div>

        <div class="section">
            <h2>⏳ AGENTS EN ATTENTE DE VALIDATION (${rapport.statistiques_generales.agents_en_attente})</h2>
            ${rapport.resume_par_statut.agents_en_attente_validation.map(agent => `
                <div class="agent-card pending">
                    <div class="agent-name">${agent.nom}</div>
                    <div class="agent-info">
                        <div class="info-item">
                            <span class="info-label">📧 Email:</span>
                            <span class="info-value">${agent.email}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">📱 Téléphone:</span>
                            <span class="info-value">${agent.telephone || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">🔢 Code:</span>
                            <span class="info-value">${agent.code_envoye}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">⏰ Expiration:</span>
                            <span class="info-value">${agent.date_inscription}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">🏢 Projet:</span>
                            <span class="info-value">${agent.projet || 'N/A'}</span>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>

        <div class="footer">
            <p>Rapport généré automatiquement par le système Presence CCR-B</p>
            <p>Date de génération: ${new Date().toLocaleString('fr-FR')}</p>
            <p>Projet: PADIAP - Programme d'Appui au Développement de l'Inclusion et de l'Autonomie des Personnes</p>
        </div>
    </div>
</body>
</html>`;

    // Sauvegarder le fichier HTML
    const htmlFileName = `rapport_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}.html`;
    await fs.writeFile(htmlFileName, htmlContent);
    console.log(`✅ Fichier HTML généré: ${htmlFileName}`);

    // Utiliser Puppeteer pour générer le PDF
    console.log('📄 Génération du PDF avec Puppeteer...');
    
    try {
      const puppeteer = require('puppeteer');
      const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
      
      const page = await browser.newPage();
      await page.goto(`file://${path.resolve(htmlFileName)}`, {
        waitUntil: 'networkidle0'
      });
      
      const pdfFileName = `rapport_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}.pdf`;
      
      await page.pdf({
        path: pdfFileName,
        format: 'A4',
        printBackground: true,
        margin: {
          top: '20mm',
          right: '20mm',
          bottom: '20mm',
          left: '20mm'
        }
      });
      
      await browser.close();
      
      console.log(`✅ PDF généré avec succès: ${pdfFileName}`);
      
      // Nettoyer le fichier HTML temporaire
      await fs.unlink(htmlFileName);
      console.log(`🗑️ Fichier HTML temporaire supprimé`);
      
      return pdfFileName;
      
    } catch (puppeteerError) {
      console.warn('⚠️  Puppeteer non disponible, tentative avec html-pdf...');
      
      // Alternative: html-pdf
      try {
        const htmlPdf = require('html-pdf');
        
        const pdfFileName = `rapport_padiap_${new Date().toISOString().replace(/[:.]/g, '-').split('T')[0]}.pdf`;
        
        return new Promise((resolve, reject) => {
          htmlPdf.create(htmlContent, {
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
              console.error('❌ Erreur génération PDF:', err);
              reject(err);
            } else {
              console.log(`✅ PDF généré avec html-pdf: ${pdfFileName}`);
              resolve(pdfFileName);
            }
          });
        });
        
      } catch (htmlPdfError) {
        console.warn('⚠️  html-pdf non disponible, génération HTML uniquement...');
        
        // Dernière alternative: garder le HTML
        console.log(`📄 Rapport disponible en HTML: ${htmlFileName}`);
        console.log('💡 Pour convertir en PDF, ouvrez le fichier dans un navigateur et imprimez en PDF');
        return htmlFileName;
      }
    }
    
  } catch (error) {
    console.error('❌ Erreur génération PDF:', error.message);
    throw error;
  }
}

// Vérifier les dépendances et exécuter
async function main() {
  try {
    // Vérifier si les dépendances sont disponibles
    const dependencies = ['puppeteer', 'html-pdf'];
    let availableMethod = null;
    
    for (const dep of dependencies) {
      try {
        require.resolve(dep);
        availableMethod = dep;
        console.log(`✅ ${dep} disponible`);
        break;
      } catch (e) {
        console.log(`⚠️  ${dep} non disponible`);
      }
    }
    
    if (!availableMethod) {
      console.log('📦 Installation des dépendances...');
      console.log('💡 Exécutez: npm install puppeteer html-pdf');
      console.log('Ou: npm install puppeteer');
    }
    
    await generatePDFReport();
    
  } catch (error) {
    console.error('❌ Erreur:', error.message);
  }
}

main();
