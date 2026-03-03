// ===== MINIMAL MODERN JS - CCRB (NETTOYAGE COMPLET) =====

class MinimalModernEnhancer {
  constructor() {
    this.init();
  }

  init() {
    // Attendre que le DOM soit chargé
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.applyMinimalModern());
    } else {
      this.applyMinimalModern();
    }
  }

  applyMinimalModern() {
    this.cleanExistingStyles();
    this.applyModernStyles();
    this.addMicroInteractions();
    this.fixGeoData();
  }

  // Nettoyer les styles existants qui causent des problèmes
  cleanExistingStyles() {
    // Supprimer les styles inline problématiques
    const problematicElements = document.querySelectorAll('.navbar, .carousel-container, .card, .circle-actions');
    problematicElements.forEach(el => {
      // Supprimer les styles inline qui pourraient causer des conflits
      el.removeAttribute('style');
    });

    // Supprimer les feuilles de style problématiques
    const problematicStyles = document.querySelectorAll('style');
    problematicStyles.forEach(style => {
      if (style.textContent.includes('margin: 0; padding: 0;') || 
          style.textContent.includes('.carousel-container {')) {
        style.remove();
      }
    });

    console.log('✅ Styles problématiques nettoyés');
  }

  // Appliquer les styles modernes de manière propre
  applyModernStyles() {
    this.styleNavbar();
    this.styleCarousel();
    this.styleCards();
    this.styleCircleActions();
    this.styleButtons();
  }

  styleNavbar() {
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;

    // Appliquer les styles directement
    Object.assign(navbar.style, {
      background: '#ffffff',
      borderBottom: '1px solid #e5e7eb',
      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
      backdropFilter: 'blur(12px)',
      borderRadius: '0 0 16px 16px',
      margin: '0',
      padding: '16px 24px',
      position: 'sticky',
      top: '0',
      zIndex: '1000',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      width: '100%'
    });

    // Styler le titre
    const title = navbar.querySelector('.navbar-title h1');
    if (title) {
      Object.assign(title.style, {
        background: 'linear-gradient(135deg, #030213, #1e40af)',
        webkitBackgroundClip: 'text',
        webkitTextFillColor: 'transparent',
        backgroundClip: 'text',
        fontWeight: '700',
        fontSize: '24px',
        margin: '0',
        color: 'transparent'
      });
    }

    // Styler les liens
    const navLinks = navbar.querySelectorAll('.navbar-link');
    navLinks.forEach(link => {
      Object.assign(link.style, {
        background: '#f9fafb',
        border: '1px solid #e5e7eb',
        borderRadius: '12px',
        color: '#030213',
        padding: '12px 20px',
        fontWeight: '500',
        fontSize: '14px',
        textDecoration: 'none',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px'
      });

      // Effet de survol
      link.addEventListener('mouseenter', () => {
        Object.assign(link.style, {
          background: '#030213',
          color: '#ffffff',
          transform: 'translateY(-2px)',
          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
        });
      });

      link.addEventListener('mouseleave', () => {
        Object.assign(link.style, {
          background: '#f9fafb',
          color: '#030213',
          transform: 'translateY(0)',
          boxShadow: 'none'
        });
      });
    });
  }

  styleCarousel() {
    const carousel = document.querySelector('.carousel-container');
    if (!carousel) return;

    Object.assign(carousel.style, {
      position: 'relative',
      width: '100%',
      maxWidth: '800px',
      height: '500px',
      margin: '24px auto',
      overflow: 'hidden',
      borderRadius: '16px',
      boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
      background: '#ffffff',
      border: '1px solid #e5e7eb',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center'
    });

    // Styler les items du carousel
    const items = carousel.querySelectorAll('.carousel-item');
    items.forEach(item => {
      Object.assign(item.style, {
        position: 'relative',
        minWidth: '100%',
        width: '100%',
        height: '100%',
        flexShrink: '0',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        background: '#f9fafb',
        margin: '0',
        padding: '0'
      });

      const img = item.querySelector('img');
      if (img) {
        Object.assign(img.style, {
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
          margin: '0',
          padding: '0'
        });
      }
    });
  }

  styleCards() {
    const cards = document.querySelectorAll('.card');
    cards.forEach((card, index) => {
      // Appliquer les styles de base
      Object.assign(card.style, {
        background: '#ffffff',
        border: '1px solid #e5e7eb',
        borderRadius: '16px',
        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        position: 'relative',
        overflow: 'hidden',
        margin: '16px 0',
        padding: '24px'
      });

      // Ajouter une animation d'entrée
      setTimeout(() => {
        card.style.opacity = '1';
        card.style.transform = 'translateY(0)';
      }, index * 100);

      // Effet de survol
      card.addEventListener('mouseenter', () => {
        Object.assign(card.style, {
          transform: 'translateY(-4px)',
          boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
        });
      });

      card.addEventListener('mouseleave', () => {
        Object.assign(card.style, {
          transform: 'translateY(0)',
          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
        });
      });

      // Styler les titres
      const title = card.querySelector('h2, h3');
      if (title) {
        Object.assign(title.style, {
          color: '#030213',
          fontWeight: title.tagName === 'H2' ? '700' : '600',
          fontSize: title.tagName === 'H2' ? '20px' : '16px',
          margin: '0 0 16px 0',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        });
      }

      // Styler les paragraphes
      const paragraphs = card.querySelectorAll('p');
      paragraphs.forEach(p => {
        Object.assign(p.style, {
          color: '#717182',
          fontSize: '14px',
          lineHeight: '1.6',
          margin: '0 0 16px 0'
        });
      });
    });
  }

  styleCircleActions() {
    const circleActions = document.querySelector('.circle-actions');
    if (!circleActions) return;

    Object.assign(circleActions.style, {
      display: 'flex',
      gap: '32px',
      flexWrap: 'wrap',
      justifyContent: 'center',
      padding: '32px 24px',
      margin: '24px 0'
    });

    const actions = circleActions.querySelectorAll('.circle-action');
    actions.forEach(action => {
      const icon = action.querySelector('.icon');
      const label = action.querySelector('.label');

      if (icon) {
        Object.assign(icon.style, {
          width: '80px',
          height: '80px',
          background: 'linear-gradient(135deg, #f9fafb, #e5e7eb)',
          border: '2px solid #e5e7eb',
          borderRadius: '16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '32px',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          position: 'relative',
          overflow: 'hidden'
        });
      }

      if (label) {
        Object.assign(label.style, {
          fontWeight: '600',
          fontSize: '14px',
          color: '#030213',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          textAlign: 'center'
        });
      }

      // Effet de survol
      action.addEventListener('mouseenter', () => {
        if (icon) {
          Object.assign(icon.style, {
            transform: 'translateY(-8px) scale(1.05)',
            borderColor: '#030213',
            boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
            background: 'linear-gradient(135deg, #030213, #1e40af)',
            color: '#ffffff'
          });
        }
        if (label) {
          Object.assign(label.style, {
            color: '#030213',
            transform: 'translateY(-2px)'
          });
        }
      });

      action.addEventListener('mouseleave', () => {
        if (icon) {
          Object.assign(icon.style, {
            transform: 'translateY(0) scale(1)',
            borderColor: '#e5e7eb',
            boxShadow: 'none',
            background: 'linear-gradient(135deg, #f9fafb, #e5e7eb)',
            color: ''
          });
        }
        if (label) {
          Object.assign(label.style, {
            color: '#030213',
            transform: 'translateY(0)'
          });
        }
      });
    });
  }

  styleButtons() {
    const buttons = document.querySelectorAll('.btn, button');
    buttons.forEach(button => {
      if (button.classList.contains('navbar-logout')) return;

      Object.assign(button.style, {
        background: 'linear-gradient(135deg, #030213, #1e40af)',
        color: '#ffffff',
        border: 'none',
        borderRadius: '12px',
        padding: '12px 24px',
        fontWeight: '600',
        fontSize: '14px',
        cursor: 'pointer',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        position: 'relative',
        overflow: 'hidden',
        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px'
      });

      // Effet de survol
      button.addEventListener('mouseenter', () => {
        Object.assign(button.style, {
          transform: 'translateY(-2px)',
          boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
        });
      });

      button.addEventListener('mouseleave', () => {
        Object.assign(button.style, {
          transform: 'translateY(0)',
          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
        });
      });
    });
  }

  // Ajouter des micro-interactions
  addMicroInteractions() {
    // Animation d'entrée pour les éléments
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.style.opacity = '1';
          entry.target.style.transform = 'translateY(0)';
        }
      });
    }, { threshold: 0.1 });

    // Observer les cards et autres éléments
    document.querySelectorAll('.card, .circle-action, .btn').forEach(el => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(20px)';
      el.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
      observer.observe(el);
    });
  }

  // Corriger les données géographiques
  fixGeoData() {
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
      console.log('✅ Données géographiques factices créées');
    }
  }

  // Fonction pour afficher des notifications
  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    Object.assign(notification.style, {
      position: 'fixed',
      top: '20px',
      right: '20px',
      background: '#ffffff',
      padding: '16px 24px',
      borderRadius: '12px',
      boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1)',
      borderLeft: `4px solid ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#030213'}`,
      zIndex: '10000',
      animation: 'slideInRight 0.3s ease-out',
      maxWidth: '400px'
    });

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

// Initialiser le minimal modern enhancer
const minimalModernEnhancer = new MinimalModernEnhancer();

// Exporter pour utilisation globale
window.MinimalModernEnhancer = MinimalModernEnhancer;
window.showNotification = (message, type) => minimalModernEnhancer.showNotification(message, type);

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
`;

const styleSheet = document.createElement('style');
styleSheet.textContent = animationStyles;
document.head.appendChild(styleSheet);
