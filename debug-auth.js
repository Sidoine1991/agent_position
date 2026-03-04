// Diagnostic script for authentication and API connectivity issues
// Run this in the browser console when experiencing "Impossible de charger les activités" error

(function() {
  console.log('🔍 === DIAGNOSTIC AUTHENTIFICATION ET API ===');

  // Check localStorage and sessionStorage
  console.log('📋 localStorage keys:', Object.keys(localStorage));
  console.log('📋 sessionStorage keys:', Object.keys(sessionStorage));

  // Check for JWT tokens
  const tokenCandidates = ['jwt', 'access_token', 'token', 'sb-access-token', 'sb:token'];
  let foundToken = null;

  for (const key of tokenCandidates) {
    const value = (localStorage.getItem(key) || '').trim();
    console.log(`🔎 localStorage.${key}:`, value ? `présent (${value.length} chars)` : 'absent');

    if (value && value.split('.').length >= 3) {
      try {
        const parts = value.split('.');
        const header = JSON.parse(atob(parts[0]));
        const payload = JSON.parse(atob(parts[1]));
        console.log('📄 Token structure:', {
          header,
          payload: {
            ...payload,
            exp: payload.exp ? new Date(payload.exp * 1000).toISOString() : 'no exp',
            iat: payload.iat ? new Date(payload.iat * 1000).toISOString() : 'no iat'
          }
        });

        if (payload.exp && payload.exp * 1000 < Date.now()) {
          console.warn('⚠️ Token expiré!');
        } else {
          foundToken = value;
          console.log('✅ Token valide trouvé dans localStorage.' + key);
        }
      } catch (e) {
        console.warn('⚠️ Erreur validation token:', e.message);
      }
    }
  }

  // Check window.jwt
  if (typeof window.jwt === 'string' && window.jwt.split('.').length >= 3) {
    console.log('✅ Token trouvé dans window.jwt');
    foundToken = window.jwt;
  }

  // Test API connectivity
  console.log('🌐 Test de connectivité API...');

  // Test 1: Basic API health check
  fetch('/api/test-server', { method: 'GET' })
    .then(response => {
      console.log('✅ /api/test-server:', response.status, response.ok);
      return response.json().catch(() => ({}));
    })
    .then(data => console.log('📊 Réponse /api/test-server:', data))
    .catch(error => console.error('❌ Erreur /api/test-server:', error));

  // Test 2: Supabase health check
  fetch('/api/supabase-health', { method: 'GET' })
    .then(response => {
      console.log('✅ /api/supabase-health:', response.status, response.ok);
      return response.json().catch(() => ({}));
    })
    .then(data => console.log('📊 Réponse /api/supabase-health:', data))
    .catch(error => console.error('❌ Erreur /api/supabase-health:', error));

  // Test 3: Test planifications endpoint (if token exists)
  if (foundToken) {
    console.log('🧪 Test endpoint /api/planifications...');
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + foundToken
    };

    fetch('/api/planifications?from=2024-01-01&to=2024-12-31', { headers })
      .then(response => {
        console.log('✅ /api/planifications:', response.status, response.ok);
        if (!response.ok) {
          console.warn('⚠️ Réponse non-OK:', response.status, response.statusText);
        }
        return response.json().catch(() => ({}));
      })
      .then(data => {
        console.log('📊 Réponse /api/planifications:', data);
        if (data.planifications) {
          console.log(`📈 ${data.planifications.length} activités trouvées`);
        }
      })
      .catch(error => console.error('❌ Erreur /api/planifications:', error));
  } else {
    console.warn('⚠️ Aucun token trouvé - impossible de tester les endpoints authentifiés');
  }

  // Check network connectivity
  console.log('📡 Test de connectivité réseau...');
  fetch('https://www.google.com', { method: 'HEAD', mode: 'no-cors' })
    .then(() => console.log('✅ Connexion internet OK'))
    .catch(() => console.warn('⚠️ Problème de connexion internet détecté'));

  console.log('🔍 === FIN DIAGNOSTIC ===');
  console.log('');
  console.log('📋 INSTRUCTIONS:');
  console.log('1. Si aucun token n\'est trouvé, reconnectez-vous à l\'application');
  console.log('2. Si le token est expiré, reconnectez-vous');
  console.log('3. Si les tests API échouent, vérifiez la configuration du serveur');
  console.log('4. Si la connexion internet pose problème, vérifiez votre réseau');

})();
