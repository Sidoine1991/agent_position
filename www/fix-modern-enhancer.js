// ===== FIX MODERN ENHANCER - CCRB (CORRECTION DES PROBLÈMES) =====

class FixModernEnhancer {
  constructor() {
    this.init();
  }

  init() {
    // Attendre que le DOM soit chargé
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.fixUI());
    } else {
      this.fixUI();
    }
  }

  fixUI() {
    this.fixNavbar();
    this.fixCarousel();
    this.fixCards();
    this.fixCircleActions();
    this.fixButtons();
    this.addAnimations();
    this.fixGeoDataError();
  }

  // Corriger la navbar
  fixNavbar() {
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;

    // Appliquer les styles modernes
    navbar.style.background = '#ffffff';
    navbar.style.borderBottom = '1px solid #e5e7eb';
    navbar.style.boxShadow = '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)';
    navbar.style.backdropFilter = 'blur(12px)';
    navbar.style.borderRadius = '0 0 16px 16px';
    navbar.style.margin = '0';
    navbar.style.padding = '16px 24px';
    navbar.style.position = 'sticky';
    navbar.style.top = '0';
    navbar.style.zIndex = '1000';

    // Corriger le titre
    const title = navbar.querySelector('.navbar-title h1');
    if (title) {
      title.style.background = 'linear-gradient(135deg, #030213, #1e40af)';
      title.style.webkitBackgroundClip = 'text';
      title.style.webkitTextFillColor = 'transparent';
      title.style.backgroundClip = 'text';
      title.style.fontWeight = '700';
      title.style.fontSize = '24px';
      title.style.color = 'transparent';
    }

    // Corriger les liens
    const navLinks = navbar.querySelectorAll('.navbar-link');
    navLinks.forEach(link => {
      link.style.background = '#e9ebef';
      link.style.border = '1px solid #e5e7eb';
      link.style.borderRadius = '8px';
      link.style.color = '#030213';
      link.style.padding = '12px 20px';
      link.style.fontWeight = '500';
      link.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
      link.style.position = 'relative';
      link.style.overflow = 'hidden';
      link.style.textDecoration = 'none';

      // Effet de shine au survol
      link.addEventListener('mouseenter', function() {
        this.style.background = '#030213';
        this.style.color = '#ffffff';
        this.style.transform = 'translateY(-2px)';
        this.style.boxShadow = '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)';
      });

      link.addEventListener('mouseleave', function() {
        this.style.background = '#e9ebef';
        this.style.color = '#030213';
        this.style.transform = 'translateY(0)';
        this.style.boxShadow = 'none';
      });
    });
  }

  // Corriger le carousel
  fixCarousel() {
    const carousel = document.querySelector('.carousel-container');
    if (!carousel) return;

    carousel.style.position = 'relative';
    carousel.style.width = '100%';
    carousel.style.maxWidth = '800px';
    carousel.style.height = '500px';
    carousel.style.margin = '20px auto';
    carousel.style.overflow = 'hidden';
    carousel.style.borderRadius = '16px';
    carousel.style.boxShadow = '0 10px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)';
    carousel.style.background = '#ffffff';
    carousel.style.border = '1px solid #e5e7eb';
    carousel.style.display = 'flex';
    carousel.style.justifyContent = 'center';
    carousel.style.alignItems = 'center';
  }

  // Corriger les cards
  fixCards() {
    const cards = document.querySelectorAll('.card');
    cards.forEach((card, index) => {
      // Appliquer les styles modernes
      card.style.background = '#ffffff';
      card.style.border = '1px solid #e5e7eb';
      card.style.borderRadius = '16px';
      card.style.boxShadow = '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)';
      card.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
      card.style.position = 'relative';
      card.style.overflow = 'hidden';

      // Ajouter une animation d'entrée
      card.style.animationDelay = `${index * 0.1}s`;
      card.classList.add('fade-in');

      // Effet de survol
      card.addEventListener('mouseenter', () => {
        card.style.transform = 'translateY(-4px)';
        card.style.boxShadow = '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)';
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = 'translateY(0)';
        card.style.boxShadow = '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)';
      });

      // Corriger les titres
      const title = card.querySelector('h2');
      if (title) {
        title.style.color = '#030213';
        title.style.fontWeight = '700';
        title.style.marginBottom = '16px';
        title.style.display = 'flex';
        title.style.alignItems = 'center';
        title.style.gap = '8px';
      }
    });
  }

  // Corriger les actions circulaires
  fixCircleActions() {
    const circleActions = document.querySelector('.circle-actions');
    if (!circleActions) return;

    circleActions.style.display = 'flex';
    circleActions.style.gap = '24px';
    circleActions.style.flexWrap = 'wrap';
    circleActions.style.justifyContent = 'center';
    circleActions.style.padding = '32px';

    const actions = circleActions.querySelectorAll('.circle-action');
    actions.forEach(action => {
      const icon = action.querySelector('.icon');
      const label = action.querySelector('.label');

      if (icon) {
        icon.style.width = '80px';
        icon.style.height = '80px';
        icon.style.background = 'linear-gradient(135deg, #e9ebef, #f3f3f5)';
        icon.style.border = '2px solid #e5e7eb';
        icon.style.borderRadius = '16px';
        icon.style.display = 'flex';
        icon.style.alignItems = 'center';
        icon.style.justifyContent = 'center';
        icon.style.fontSize = '32px';
        icon.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
        icon.style.position = 'relative';
        icon.style.overflow = 'hidden';
      }

      if (label) {
        label.style.fontWeight = '600';
        label.style.fontSize = '14px';
        label.style.color = '#030213';
        label.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
      }

      // Effet de survol
      action.addEventListener('mouseenter', () => {
        if (icon) {
          icon.style.transform = 'translateY(-8px) scale(1.1)';
          icon.style.borderColor = '#030213';
          icon.style.boxShadow = '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)';
          icon.style.color = '#ffffff';
          icon.style.background = 'linear-gradient(135deg, #030213, #1e40af)';
        }
        if (label) {
          label.style.color = '#030213';
          label.style.transform = 'translateY(-2px)';
        }
      });

      action.addEventListener('mouseleave', () => {
        if (icon) {
          icon.style.transform = 'translateY(0) scale(1)';
          icon.style.borderColor = '#e5e7eb';
          icon.style.boxShadow = 'none';
          icon.style.color = '';
          icon.style.background = 'linear-gradient(135deg, #e9ebef, #f3f3f5)';
        }
        if (label) {
          label.style.color = '#030213';
          label.style.transform = 'translateY(0)';
        }
      });
    });
  }

  // Corriger les boutons
  fixButtons() {
    const buttons = document.querySelectorAll('.btn, button');
    buttons.forEach(button => {
      if (button.classList.contains('navbar-logout')) return; // Éviter les boutons de déconnexion

      button.style.background = 'linear-gradient(135deg, #030213, #1e40af)';
      button.style.color = '#ffffff';
      button.style.border = 'none';
      button.style.borderRadius = '8px';
      button.style.padding = '12px 24px';
      button.style.fontWeight = '600';
      button.style.fontSize = '14px';
      button.style.cursor = 'pointer';
      button.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
      button.style.position = 'relative';
      button.style.overflow = 'hidden';
      button.style.boxShadow = '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)';

      // Effet de survol
      button.addEventListener('mouseenter', () => {
        button.style.transform = 'translateY(-2px)';
        button.style.boxShadow = '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)';
      });

      button.addEventListener('mouseleave', () => {
        button.style.transform = 'translateY(0)';
        button.style.boxShadow = '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)';
      });
    });
  }

  // Ajouter des animations d'entrée
  addAnimations() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('fade-in');
        }
      });
    }, { threshold: 0.1 });

    // Observer les éléments
    document.querySelectorAll('.card, .circle-action, .btn').forEach(el => {
      if (!el.classList.contains('fade-in')) {
        observer.observe(el);
      }
    });
  }

  // Corriger l'erreur de données géographiques
  fixGeoDataError() {
    // Créer des données géographiques factices si elles n'existent pas
    if (!window.geoData) {
      window.geoData = {
        departements: [
          { id: 'atlantique', name: 'Atlantique' },
          { id: 'littoral', name: 'Littoral' },
          { id: 'oueme', name: 'Ouémé' }
        ],
        arrondissements: {
          'atlantique': [
            { id: 'abomey-calavi', name: 'Abomey-Calavi' },
            { id: 'allada', name: 'Allada' }
          ],
          'littoral': [
            { id: 'cotonou-1', name: 'Cotonou 1' },
            { id: 'cotonou-2', name: 'Cotonou 2' }
          ]
        },
        villages: {
          'abomey-calavi': [
            { id: 'village1', name: 'Village 1' },
            { id: 'village2', name: 'Village 2' }
          ]
        }
      };

      console.log('✅ Données géographiques factices créées pour éviter les erreurs');
    }
  }

  // Fonction pour afficher des notifications
  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: white;
      padding: 16px 24px;
      border-radius: 12px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
      border-left: 4px solid #030213;
      z-index: 10000;
      animation: slideInRight 0.3s ease-out;
      max-width: 400px;
    `;
    
    notification.innerHTML = `
      <div style="display: flex; align-items: center; gap: 12px;">
        <div style="font-size: 20px;">
          ${type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️'}
        </div>
        <div style="flex: 1;">
          <div style="font-weight: 600; color: #030213; margin-bottom: 4px;">
            ${type === 'success' ? 'Succès' : type === 'error' ? 'Erreur' : type === 'warning' ? 'Attention' : 'Information'}
          </div>
          <div style="color: #717182; font-size: 14px;">
            ${message}
          </div>
        </div>
        <button onclick="this.parentElement.parentElement.remove()" style="background: none; border: none; font-size: 18px; cursor: pointer; color: #717182; padding: 4px; border-radius: 4px;">
          ×
        </button>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-suppression après 5 secondes
    setTimeout(() => {
      if (notification.parentElement) {
        notification.style.animation = 'slideOutRight 0.3s ease-out';
        setTimeout(() => notification.remove(), 300);
      }
    }, 5000);
  }
}

// Initialiser le fix
const fixModernEnhancer = new FixModernEnhancer();

// Exporter pour utilisation globale
window.FixModernEnhancer = FixModernEnhancer;
window.showNotification = (message, type) => fixModernEnhancer.showNotification(message, type);

// Ajouter les styles d'animation
const animationStyles = `
  @keyframes slideInRight {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  
  @keyframes slideOutRight {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
  
  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: translateY(20px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
`;

const styleSheet = document.createElement('style');
styleSheet.textContent = animationStyles;
document.head.appendChild(styleSheet);
