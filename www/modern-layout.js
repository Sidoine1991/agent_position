// ===== MODERN LAYOUT SYSTEM - CCRB (INSPIRED BY AGENT POSITION) =====

class ModernLayoutManager {
  constructor() {
    this.sidebarOpen = true;
    this.mobileMenuOpen = false;
    this.init();
  }

  init() {
    this.createModernLayout();
    this.attachEventListeners();
    this.addAnimations();
  }

  createModernLayout() {
    // Vérifier si on est sur une page principale
    if (!this.shouldApplyLayout()) return;

    const body = document.body;
    const currentContent = body.innerHTML;

    // Créer le layout moderne
    body.innerHTML = `
      <div class="main-layout">
        <!-- Sidebar -->
        <aside class="sidebar" id="sidebar">
          <div class="sidebar-header">
            <div class="sidebar-logo">
              <div class="sidebar-logo-icon">CC</div>
              <div class="sidebar-logo-text">
                <div style="font-weight: 700; color: var(--foreground);">Presence CCRB</div>
                <div style="font-size: 12px; color: var(--muted-foreground);">Management System</div>
              </div>
            </div>
            <button class="header-button" onclick="modernLayout.toggleSidebar()">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 12h18M3 6h18M3 18h18"/>
              </svg>
            </button>
          </div>
          
          <nav class="sidebar-nav">
            <a href="/" class="nav-item ${this.isCurrentPage('/') ? 'active' : ''}">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="3" width="7" height="7"/>
                <rect x="14" y="3" width="7" height="7"/>
                <rect x="14" y="14" width="7" height="7"/>
                <rect x="3" y="14" width="7" height="7"/>
              </svg>
              <span class="nav-text">Dashboard</span>
            </a>
            
            <a href="/map.html" class="nav-item ${this.isCurrentPage('/map.html') ? 'active' : ''}">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                <circle cx="12" cy="10" r="3"/>
              </svg>
              <span class="nav-text">Carte</span>
            </a>
            
            <a href="/planning.html" class="nav-item ${this.isCurrentPage('/planning.html') ? 'active' : ''}">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              <span class="nav-text">Planning</span>
            </a>
            
            <a href="/agents.html" class="nav-item ${this.isCurrentPage('/agents.html') ? 'active' : ''}">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
              <span class="nav-text">Agents</span>
            </a>
            
            <a href="/reports.html" class="nav-item ${this.isCurrentPage('/reports.html') ? 'active' : ''}">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 20V10"/>
                <path d="M12 20V4"/>
                <path d="M6 20v-6"/>
              </svg>
              <span class="nav-text">Rapports</span>
            </a>
            
            <a href="/profile.html" class="nav-item ${this.isCurrentPage('/profile.html') ? 'active' : ''}">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
              <span class="nav-text">Profil</span>
            </a>
          </nav>
        </aside>

        <!-- Main Content -->
        <div class="main-content">
          <!-- Header -->
          <header class="main-header">
            <div class="header-left">
              <button class="header-button mobile-menu-toggle" onclick="modernLayout.toggleMobileMenu()">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3 12h18M3 6h18M3 18h18"/>
                </svg>
              </button>
              
              <div class="header-search">
                <svg class="header-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="11" cy="11" r="8"/>
                  <path d="m21 21-4.35-4.35"/>
                </svg>
                <input type="text" placeholder="Rechercher..." />
              </div>
            </div>

            <div class="header-right">
              <button class="header-button">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                <span class="notification-badge"></span>
              </button>
              
              <div class="user-menu">
                <div class="user-info">
                  <div class="user-name">Agent CCRB</div>
                  <div class="user-role">Agent</div>
                </div>
                <div class="user-avatar">AC</div>
              </div>
            </div>
          </header>

          <!-- Content Area -->
          <main class="content-area">
            <div class="page-header animate-in">
              <h1 class="page-title">${this.getPageTitle()}</h1>
              <p class="page-subtitle">${this.getPageSubtitle()}</p>
            </div>
            
            <!-- Contenu original -->
            <div class="original-content animate-fade-in">
              ${currentContent}
            </div>
          </main>
        </div>
      </div>

      <!-- Mobile overlay -->
      <div class="mobile-overlay" id="mobile-overlay" onclick="modernLayout.toggleMobileMenu()"></div>
    `;

    // Nettoyer le contenu original
    this.cleanupOriginalContent();
  }

  shouldApplyLayout() {
    // Ne pas appliquer sur les pages de login, register, etc.
    const excludePages = ['/login.html', '/register.html', '/admin.html'];
    return !excludePages.some(page => window.location.pathname.includes(page));
  }

  isCurrentPage(path) {
    return window.location.pathname === path || window.location.pathname.endsWith(path);
  }

  getPageTitle() {
    const titles = {
      '/': 'Dashboard',
      '/index.html': 'Dashboard',
      '/map.html': 'Carte',
      '/planning.html': 'Planning',
      '/agents.html': 'Agents',
      '/reports.html': 'Rapports',
      '/profile.html': 'Profil'
    };
    return titles[window.location.pathname] || 'Dashboard';
  }

  getPageSubtitle() {
    const subtitles = {
      '/': 'Vue d\'ensemble des activités',
      '/index.html': 'Vue d\'ensemble des activités',
      '/map.html': 'Positionnement des agents en temps réel',
      '/planning.html': 'Gestion des plannings et missions',
      '/agents.html': 'Gestion des agents et équipes',
      '/reports.html': 'Rapports et analyses',
      '/profile.html': 'Paramètres du profil'
    };
    return subtitles[window.location.pathname] || 'Vue d\'ensemble des activités';
  }

  cleanupOriginalContent() {
    // Supprimer les éléments dupliqués
    const originalContent = document.querySelector('.original-content');
    if (originalContent) {
      // Supprimer les navbars, headers originaux
      const originalNavbars = originalContent.querySelectorAll('.navbar, nav, header');
      originalNavbars.forEach(el => el.remove());
      
      // Supprimer les doublons de scripts
      const scripts = originalContent.querySelectorAll('script');
      scripts.forEach(script => {
        if (script.textContent.includes('ModernLayoutManager')) {
          script.remove();
        }
      });
    }
  }

  attachEventListeners() {
    // Gérer le redimensionnement
    window.addEventListener('resize', () => {
      if (window.innerWidth > 1024) {
        this.mobileMenuOpen = false;
        this.updateMobileMenu();
      }
    });

    // Gérer la recherche
    const searchInput = document.querySelector('.header-search input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.handleSearch(e.target.value);
      });
    }
  }

  addAnimations() {
    // Ajouter des animations d'entrée aux éléments
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('animate-in');
        }
      });
    }, { threshold: 0.1 });

    // Observer les cards et autres éléments
    document.querySelectorAll('.card, .stat-card, .chart-card').forEach(el => {
      observer.observe(el);
    });
  }

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
      sidebar.classList.toggle('collapsed');
    }
  }

  toggleMobileMenu() {
    this.mobileMenuOpen = !this.mobileMenuOpen;
    this.updateMobileMenu();
  }

  updateMobileMenu() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('mobile-overlay');
    
    if (sidebar) {
      if (this.mobileMenuOpen) {
        sidebar.classList.add('open');
        if (overlay) overlay.style.display = 'block';
      } else {
        sidebar.classList.remove('open');
        if (overlay) overlay.style.display = 'none';
      }
    }
  }

  handleSearch(query) {
    // Implémenter la logique de recherche
    console.log('Recherche:', query);
    // TODO: Implémenter la recherche réelle
  }

  // Méthodes pour mettre à jour l'interface
  updateUserInfo(user) {
    const userName = document.querySelector('.user-name');
    const userRole = document.querySelector('.user-role');
    const userAvatar = document.querySelector('.user-avatar');
    
    if (userName) userName.textContent = user.name || 'Agent CCRB';
    if (userRole) userRole.textContent = user.role || 'Agent';
    if (userAvatar) userAvatar.textContent = this.getInitials(user.name || 'AC');
  }

  getInitials(name) {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }

  showNotification(message, type = 'info') {
    // Créer une notification moderne
    const notification = document.createElement('div');
    notification.className = `modern-notification ${type}`;
    notification.innerHTML = `
      <div class="notification-content">
        <div class="notification-icon">
          ${this.getNotificationIcon(type)}
        </div>
        <div class="notification-text">
          <div class="notification-title">${this.getNotificationTitle(type)}</div>
          <div class="notification-message">${message}</div>
        </div>
        <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-suppression
    setTimeout(() => {
      if (notification.parentElement) {
        notification.remove();
      }
    }, 5000);
  }

  getNotificationIcon(type) {
    const icons = {
      success: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
      error: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
      warning: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
      info: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };
    return icons[type] || icons.info;
  }

  getNotificationTitle(type) {
    const titles = {
      success: 'Succès',
      error: 'Erreur',
      warning: 'Attention',
      info: 'Information'
    };
    return titles[type] || 'Information';
  }
}

// Styles pour les notifications
const notificationStyles = `
  .modern-notification {
    position: fixed;
    top: 20px;
    right: 20px;
    background: white;
    border-radius: 12px;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
    border-left: 4px solid var(--primary);
    z-index: 10000;
    animation: slideInRight 0.3s ease-out;
    max-width: 400px;
  }
  
  .modern-notification.success {
    border-left-color: var(--success);
  }
  
  .modern-notification.error {
    border-left-color: var(--danger);
  }
  
  .modern-notification.warning {
    border-left-color: var(--warning);
  }
  
  .notification-content {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 16px;
  }
  
  .notification-icon {
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--accent);
  }
  
  .notification-text {
    flex: 1;
  }
  
  .notification-title {
    font-weight: 600;
    color: var(--foreground);
    margin-bottom: 4px;
  }
  
  .notification-message {
    font-size: 14px;
    color: var(--muted-foreground);
  }
  
  .notification-close {
    background: none;
    border: none;
    font-size: 18px;
    cursor: pointer;
    color: var(--muted-foreground);
    padding: 0;
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
  }
  
  .notification-close:hover {
    background: var(--accent);
  }
  
  .mobile-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    z-index: 999;
    display: none;
  }
  
  @media (max-width: 1024px) {
    .mobile-menu-toggle {
      display: block !important;
    }
  }
  
  @media (min-width: 1025px) {
    .mobile-menu-toggle {
      display: none !important;
    }
  }
`;

// Ajouter les styles
const styleSheet = document.createElement('style');
styleSheet.textContent = notificationStyles;
document.head.appendChild(styleSheet);

// Initialiser le layout
let modernLayout;
if (typeof window !== 'undefined') {
  window.modernLayout = new ModernLayoutManager();
}

// Exporter pour utilisation globale
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModernLayoutManager;
}
