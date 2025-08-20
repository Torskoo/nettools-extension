/**
 * NetTools Extension - Options Script
 * Gère la configuration et la sauvegarde des paramètres
 */

const actionsMap = {
  ping: (target) => `/ping/${target}`,
  traceroute: (target) => `/traceroute/${target}`,
  nmap: (target) => `/scan/${target}?ports=1-1024`,
  dns: (target) => `/dns/${target}`,
  whois: (target) => `/whois/${target}`,
  http: (target) => `/http-headers?url=${encodeURIComponent(target)}`,
  geoip: (target) => `/geoip/${target}`,
  subnet: (target) => `/subnet?cidr=${encodeURIComponent(target)}`
};

class NetToolsOptions {
  constructor() {
    // Éléments DOM
    this.elements = {
      configForm: document.getElementById('configForm'),
      apiUrl: document.getElementById('apiUrl'),
      apiKey: document.getElementById('apiKey'),
      toggleApiKey: document.getElementById('toggleApiKey'),
      testBtn: document.getElementById('testBtn'),
      saveBtn: document.getElementById('saveBtn'),
      statusMessage: document.getElementById('statusMessage'),
      statusIcon: document.getElementById('statusIcon'),
      statusText: document.getElementById('statusText')
    };

    this.isTestingConnection = false;
    this.init();
  }

  /**
   * Initialisation
   */
  async init() {
    await this.loadSavedConfig();
    this.setupEventListeners();
  }

  /**
   * Charge la configuration sauvegardée
   */
  async loadSavedConfig() {
    try {
      const result = await browser.storage.local.get(['apiUrl', 'apiKey']);
      
      if (result.apiUrl) {
        this.elements.apiUrl.value = result.apiUrl;
      }
      
      if (result.apiKey) {
        this.elements.apiKey.value = result.apiKey;
      }
      
      // Valider les champs après le chargement
      this.validateForm();
      
    } catch (error) {
      console.error('Erreur lors du chargement de la configuration:', error);
      this.showStatus('Erreur lors du chargement de la configuration', 'error');
    }
  }

  /**
   * Configure les écouteurs d'événements
   */
  setupEventListeners() {
    // Soumission du formulaire
    this.elements.configForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveConfig();
    });

    // Bouton de test
    this.elements.testBtn.addEventListener('click', () => {
      this.testConnection();
    });

    // Basculer la visibilité de la clé API
    this.elements.toggleApiKey.addEventListener('click', () => {
      this.toggleApiKeyVisibility();
    });

    // Validation en temps réel
    this.elements.apiUrl.addEventListener('input', () => {
      this.validateForm();
    });

    this.elements.apiKey.addEventListener('input', () => {
      this.validateForm();
    });

    // Validation sur blur
    this.elements.apiUrl.addEventListener('blur', () => {
      this.validateUrl();
    });
  }

  /**
   * Valide le formulaire
   */
  validateForm() {
    const apiUrl = this.elements.apiUrl.value.trim();
    const apiKey = this.elements.apiKey.value.trim();
    
    // Activer/désactiver les boutons selon la validation
    const isFormValid = apiUrl && apiKey && this.isValidUrl(apiUrl);
    
    this.elements.saveBtn.disabled = !isFormValid;
    this.elements.testBtn.disabled = !isFormValid || this.isTestingConnection;
  }

  /**
   * Valide l'URL de l'API
   */
  validateUrl() {
    const url = this.elements.apiUrl.value.trim();
    const input = this.elements.apiUrl;
    
    if (!url) {
      input.classList.remove('valid-api', 'invalid-api');
      return;
    }

    if (this.isValidUrl(url)) {
      input.classList.add('valid-api');
      input.classList.remove('invalid-api');
    } else {
      input.classList.add('invalid-api');
      input.classList.remove('valid-api');
    }
  }

  /**
   * Vérifie si une URL est valide
   */
  isValidUrl(string) {
    try {
      const url = new URL(string);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch (_) {
      return false;
    }
  }

  /**
   * Bascule la visibilité de la clé API
   */
  toggleApiKeyVisibility() {
    const input = this.elements.apiKey;
    const isPassword = input.type === 'password';
    
    input.type = isPassword ? 'text' : 'password';
    
    // Mettre à jour l'icône
    const eyeIcon = this.elements.toggleApiKey.querySelector('.eye-icon');
    if (isPassword) {
      // Icône "œil barré" (masquer)
      eyeIcon.innerHTML = `
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
        <line x1="1" y1="1" x2="23" y2="23"></line>
      `;
    } else {
      // Icône "œil" (afficher)
      eyeIcon.innerHTML = `
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
        <circle cx="12" cy="12" r="3"></circle>
      `;
    }
  }

  /**
   * Teste la connexion à l'API
   */
  async testConnection() {
    if (this.isTestingConnection) return;

    const apiUrl = this.elements.apiUrl.value.trim();
    const apiKey = this.elements.apiKey.value.trim();

    if (!apiUrl || !apiKey) {
      this.showStatus('Veuillez renseigner l\'URL et la clé API', 'warning');
      return;
    }

    if (!this.isValidUrl(apiUrl)) {
      this.showStatus('URL de l\'API invalide', 'error');
      return;
    }

    this.isTestingConnection = true;
    this.elements.testBtn.disabled = true;
    
    // Afficher le statut de test en cours
    this.showStatus('Test de connexion en cours...', 'info');
    
    // Ajouter l'animation de chargement au bouton
    const btnIcon = this.elements.testBtn.querySelector('.btn-icon');
    btnIcon.classList.add('loading');

    try {
      // Tentative de connexion à l'API avec un endpoint de test
      const testUrl = `${apiUrl.replace(/\/$/, '')}/ping`;
      const action = 'ping'
      const target = '1.1.1.1'
      
      const response = await fetch(`${apiUrl.replace(/\/$/, '')}${actionsMap[action](target)}`, {
        method: "GET",
        headers: { "X-API-KEY": apiKey }
    });

      if (response.ok) {
        this.showStatus('✅ Connexion réussie ! L\'API répond correctement.', 'success');
        // Marquer l'URL comme valide
        this.elements.apiUrl.classList.add('valid-api');
        this.elements.apiUrl.classList.remove('invalid-api');
      } else {
        const errorText = await response.text().catch(() => 'Erreur inconnue');
        this.showStatus(`❌ Erreur HTTP ${response.status}: ${errorText || response.statusText}`, 'error');
      }

    } catch (error) {
      let errorMessage = '❌ Impossible de se connecter à l\'API';
      
      if (error.name === 'TimeoutError') {
        errorMessage = '⏱️ Timeout: L\'API met trop de temps à répondre';
      } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
        errorMessage = '🔗 Erreur de réseau: Vérifiez l\'URL et votre connexion';
      } else if (error.message) {
        errorMessage = `❌ ${error.message}`;
      }
      
      this.showStatus(errorMessage, 'error');
      console.error('Erreur lors du test de connexion:', error);
    } finally {
      this.isTestingConnection = false;
      this.elements.testBtn.disabled = false;
      btnIcon.classList.remove('loading');
      this.validateForm();
    }
  }

  /**
   * Sauvegarde la configuration
   */
  async saveConfig() {
    const apiUrl = this.elements.apiUrl.value.trim();
    const apiKey = this.elements.apiKey.value.trim();

    if (!apiUrl || !apiKey) {
      this.showStatus('Veuillez renseigner tous les champs', 'warning');
      return;
    }

    if (!this.isValidUrl(apiUrl)) {
      this.showStatus('URL de l\'API invalide', 'error');
      return;
    }

    try {
      // Désactiver le bouton pendant la sauvegarde
      this.elements.saveBtn.disabled = true;
      
      // Ajouter l'animation de chargement
      const btnIcon = this.elements.saveBtn.querySelector('.btn-icon');
      btnIcon.classList.add('loading');

      // Sauvegarder dans le storage sync de Firefox
      await browser.storage.local.set({
        apiUrl: apiUrl,
        apiKey: apiKey,
        lastUpdated: new Date().toISOString()
      });

      this.showStatus('✅ Configuration sauvegardée avec succès !', 'success');
      
      // Cacher le message après 3 secondes
      setTimeout(() => {
        this.hideStatus();
      }, 3000);

    } catch (error) {
      console.error('Erreur lors de la sauvegarde:', error);
      this.showStatus('❌ Erreur lors de la sauvegarde de la configuration', 'error');
    } finally {
      this.elements.saveBtn.disabled = false;
      const btnIcon = this.elements.saveBtn.querySelector('.btn-icon');
      btnIcon.classList.remove('loading');
    }
  }

  /**
   * Affiche un message de statut
   */
  showStatus(message, type = 'info') {
    this.elements.statusMessage.style.display = 'block';
    this.elements.statusMessage.className = `status-message ${type}`;
    this.elements.statusText.textContent = message;

    // Icône selon le type
    let iconHtml = '';
    switch (type) {
      case 'success':
        iconHtml = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
            <polyline points="22,4 12,14.01 9,11.01"></polyline>
          </svg>
        `;
        break;
      case 'error':
        iconHtml = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="15" y1="9" x2="9" y2="15"></line>
            <line x1="9" y1="9" x2="15" y2="15"></line>
          </svg>
        `;
        break;
      case 'warning':
        iconHtml = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
        `;
        break;
      default: // info
        iconHtml = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="16" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12.01" y2="8"></line>
          </svg>
        `;
    }

    this.elements.statusIcon.innerHTML = iconHtml;

    // Faire défiler vers le message si nécessaire
    this.elements.statusMessage.scrollIntoView({ 
      behavior: 'smooth', 
      block: 'nearest' 
    });
  }

  /**
   * Cache le message de statut
   */
  hideStatus() {
    this.elements.statusMessage.style.display = 'none';
  }

  /**
   * Réinitialise le formulaire
   */
  resetForm() {
    this.elements.configForm.reset();
    this.elements.apiUrl.classList.remove('valid-api', 'invalid-api');
    this.hideStatus();
    this.validateForm();
  }

  /**
   * Exporte la configuration (pour le debug)
   */
  async exportConfig() {
    try {
      const result = await browser.storage.local.get(['apiUrl', 'apiKey', 'lastUpdated']);
      const configData = {
        ...result,
        apiKey: result.apiKey ? '[MASQUÉ]' : '',
        exportDate: new Date().toISOString()
      };
      
      console.log('Configuration actuelle:', configData);
      return configData;
    } catch (error) {
      console.error('Erreur lors de l\'export de la configuration:', error);
      return null;
    }
  }
}

// Initialisation quand le DOM est chargé
document.addEventListener('DOMContentLoaded', () => {
  const options = new NetToolsOptions();
  
  // Exposer l'instance pour le debug (uniquement en développement)
  if (typeof window !== 'undefined') {
    window.netToolsOptions = options;
  }
});