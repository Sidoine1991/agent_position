// ===== CLEAN MODERN ENHANCER - CCRB (NO LAYOUT DISRUPTION) =====

class CleanModernEnhancer {
  constructor() {
    this.init();
  }

  init() {
    // Attendre que le DOM soit chargé
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.enhanceExistingUI());
    } else {
      this.enhanceExistingUI();
    }
  }

  enhanceExistingUI() {
    this.enhanceNavbar();
    this.enhanceCards();
    this.enhanceButtons();
    this.enhanceForms();
    this.addAnimations();
    this.addMicroInteractions();
  }

  // Améliorer la navbar existante sans la remplacer
  enhanceNavbar() {
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;

    // Ajouter un fond moderne
    navbar.style.background = 'var(--background)';
    navbar.style.backdropFilter = 'blur(12px)';
    navbar.style.borderBottom = '1px solid var(--border)';
    navbar.style.boxShadow = 'var(--shadow-md)';
    navbar.style.borderRadius = '0 0 var(--radius-2xl) var(--radius-2xl)';
    navbar.style.position = 'sticky';
    navbar.style.top = '0';
    navbar.style.zIndex = '1000';

    // Améliorer les liens
    const navLinks = navbar.querySelectorAll('.navbar-link');
    navLinks.forEach(link => {
      link.style.position = 'relative';
      link.style.overflow = 'hidden';
      
      // Ajouter un effet de shine au survol
      link.addEventListener('mouseenter', function() {
        const shine = document.createElement('span');
        shine.style.cssText = `
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent);
          transition: left 0.6s;
        `;
        this.appendChild(shine);
        
        setTimeout(() => {
          shine.style.left = '100%';
        }, 10);
        
        setTimeout(() => {
          if (shine.parentNode) shine.remove();
        }, 600);
      });
    });

    // Améliorer le titre
    const title = navbar.querySelector('.navbar-title h1');
    if (title) {
      title.style.background = 'linear-gradient(135deg, var(--primary), #1e40af)';
      title.style.webkitBackgroundClip = 'text';
      title.style.webkitTextFillColor = 'transparent';
      title.style.backgroundClip = 'text';
      title.style.fontWeight = '700';
      title.style.fontSize = '24px';
    }
  }

  // Améliorer les cards existantes
  enhanceCards() {
    const cards = document.querySelectorAll('.card');
    cards.forEach((card, index) => {
      // Ajouter un délai d'animation
      card.style.animationDelay = `${index * 0.1}s`;
      card.classList.add('fade-in');
      
      // Ajouter un indicateur coloré en haut
      const indicator = document.createElement('div');
      indicator.style.cssText = `
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 4px;
        background: linear-gradient(90deg, var(--primary), var(--success), var(--warning));
        opacity: 0;
        transition: opacity var(--transition-base);
        border-radius: var(--radius-2xl) var(--radius-2xl) 0 0;
      `;
      card.style.position = 'relative';
      card.style.overflow = 'hidden';
      card.appendChild(indicator);
      
      card.addEventListener('mouseenter', () => {
        indicator.style.opacity = '1';
      });
      
      card.addEventListener('mouseleave', () => {
        indicator.style.opacity = '0';
      });
    });
  }

  // Améliorer les boutons existants
  enhanceButtons() {
    const buttons = document.querySelectorAll('.btn, button');
    buttons.forEach(button => {
      if (button.classList.contains('navbar-logout')) return; // Éviter les boutons de déconnexion
      
      // Ajouter un effet de ripple
      button.addEventListener('click', function(e) {
        const ripple = document.createElement('span');
        const rect = this.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const x = e.clientX - rect.left - size / 2;
        const y = e.clientY - rect.top - size / 2;
        
        ripple.style.cssText = `
          position: absolute;
          width: ${size}px;
          height: ${size}px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.6);
          left: ${x}px;
          top: ${y}px;
          pointer-events: none;
          transform: scale(0);
          animation: ripple 0.6s ease-out;
        `;
        
        this.style.position = 'relative';
        this.style.overflow = 'hidden';
        this.appendChild(ripple);
        
        setTimeout(() => ripple.remove(), 600);
      });
    });

    // Ajouter le style pour l'animation ripple
    if (!document.querySelector('#ripple-style')) {
      const style = document.createElement('style');
      style.id = 'ripple-style';
      style.textContent = `
        @keyframes ripple {
          to {
            transform: scale(4);
            opacity: 0;
          }
        }
      `;
      document.head.appendChild(style);
    }
  }

  // Améliorer les formulaires existants
  enhanceForms() {
    const formControls = document.querySelectorAll('.form-control, input, textarea, select');
    formControls.forEach(control => {
      // Améliorer le focus
      control.addEventListener('focus', () => {
        control.style.borderColor = 'var(--primary)';
        control.style.boxShadow = '0 0 0 3px rgba(3, 2, 19, 0.1)';
        control.style.background = 'var(--background)';
      });
      
      control.addEventListener('blur', () => {
        control.style.borderColor = 'var(--border)';
        control.style.boxShadow = 'none';
        control.style.background = 'var(--input-background)';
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

    // Observer les éléments qui n'ont pas encore d'animation
    document.querySelectorAll('.card, .circle-action, .btn').forEach(el => {
      if (!el.classList.contains('fade-in')) {
        observer.observe(el);
      }
    });
  }

  // Ajouter des micro-interactions
  addMicroInteractions() {
    // Effet de typewriter pour les titres
    document.querySelectorAll('h1, h2').forEach(title => {
      if (!title.dataset.animated) {
        title.dataset.animated = 'true';
        const text = title.textContent;
        title.textContent = '';
        title.style.opacity = '1';
        
        let i = 0;
        const typeWriter = () => {
          if (i < text.length) {
            title.textContent += text.charAt(i);
            i++;
            setTimeout(typeWriter, 30);
          }
        };
        
        setTimeout(typeWriter, 500);
      }
    });

    // Effet de compteur pour les nombres
    document.querySelectorAll('.stat-number, [data-count]').forEach(stat => {
      if (!stat.dataset.animated) {
        stat.dataset.animated = 'true';
        const target = parseInt(stat.textContent) || parseInt(stat.dataset.count);
        if (!isNaN(target)) {
          let current = 0;
          const increment = target / 50;
          
          const counter = () => {
            current += increment;
            if (current < target) {
              stat.textContent = Math.floor(current);
              requestAnimationFrame(counter);
            } else {
              stat.textContent = target;
            }
          };
          
          // Démarrer le compteur quand l'élément est visible
          const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
              if (entry.isIntersecting) {
                counter();
                observer.disconnect();
              }
            });
          });
          observer.observe(stat);
        }
      }
    });
  }

  // Ajouter une fonction de notification moderne
  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `modern-notification ${type}`;
    notification.innerHTML = `
      <div style="display: flex; align-items: center; gap: 12px;">
        <div style="font-size: 20px;">
          ${type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️'}
        </div>
        <div style="flex: 1;">
          <div style="font-weight: 600; color: var(--foreground); margin-bottom: 4px;">
            ${type === 'success' ? 'Succès' : type === 'error' ? 'Erreur' : type === 'warning' ? 'Attention' : 'Information'}
          </div>
          <div style="color: var(--muted-foreground); font-size: 14px;">
            ${message}
          </div>
        </div>
        <button onclick="this.parentElement.parentElement.remove()" style="background: none; border: none; font-size: 18px; cursor: pointer; color: var(--muted-foreground); padding: 4px; border-radius: 4px;">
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

  // Ajouter un indicateur de chargement global
  showLoading() {
    const existing = document.getElementById('global-loading');
    if (existing) return;
    
    const loadingOverlay = document.createElement('div');
    loadingOverlay.id = 'global-loading';
    loadingOverlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(255, 255, 255, 0.9);
      backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9999;
    `;
    
    loadingOverlay.innerHTML = `
      <div style="text-align: center;">
        <div class="loading-spinner"></div>
        <p style="margin-top: 16px; color: var(--foreground); font-weight: 500;">Chargement...</p>
      </div>
    `;
    
    document.body.appendChild(loadingOverlay);
  }

  hideLoading() {
    const loadingOverlay = document.getElementById('global-loading');
    if (loadingOverlay) {
      loadingOverlay.remove();
    }
  }
}

// Initialiser l'enhancer
const cleanModernEnhancer = new CleanModernEnhancer();

// Exporter pour utilisation globale
window.CleanModernEnhancer = CleanModernEnhancer;
window.showNotification = (message, type) => cleanModernEnhancer.showNotification(message, type);
window.showLoading = () => cleanModernEnhancer.showLoading();
window.hideLoading = () => cleanModernEnhancer.hideLoading();

// Ajouter des styles CSS supplémentaires
const additionalStyles = `
  @keyframes slideOutRight {
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
  
  .modern-notification {
    animation: slideInRight 0.3s ease-out;
  }
`;

const styleSheet = document.createElement('style');
styleSheet.textContent = additionalStyles;
document.head.appendChild(styleSheet);
