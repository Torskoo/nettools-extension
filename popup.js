/**
 * NetTools Extension - Popup Script
 * Gère l'interface utilisateur et les interactions avec l'API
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

class NetToolsPopup {
  constructor() {
    this.config = null;
    this.isRequestInProgress = false;
    
    // Éléments DOM
    this.elements = {
      targetInput: document.getElementById('targetInput'),
      inputValidation: document.getElementById('inputValidation'),
      statusSection: document.getElementById('statusSection'),
      statusIndicator: document.getElementById('statusIndicator'),
      loadingSpinner: document.getElementById('loadingSpinner'),
      statusText: document.getElementById('statusText'),
      resultsSection: document.getElementById('resultsSection'),
      resultsContent: document.getElementById('resultsContent'),
      configError: document.getElementById('configError'),
      settingsBtn: document.getElementById('settingsBtn'),
      openSettings: document.getElementById('openSettings'),
      clearResults: document.getElementById('clearResults')
    };

    this.init();
  }

  /**
   * Initialisation de l'extension
   */
  async init() {
    await this.loadConfig();
    this.setupEventListeners();
    this.checkConfiguration();
  }

  /**
   * Charge la configuration depuis le storage
   */
  async loadConfig() {
    try {
      const result = await browser.storage.local.get(['apiUrl', 'apiKey']);
      this.config = {
        apiUrl: result.apiUrl || '',
        apiKey: result.apiKey || ''
      };
    } catch (error) {
      console.error('Erreur lors du chargement de la configuration:', error);
      this.config = { apiUrl: '', apiKey: '' };
    }
  }

  /**
   * Configure les écouteurs d'événements
   */
  setupEventListeners() {
    // Validation en temps réel de l'input
    this.elements.targetInput.addEventListener('input', () => {
      this.validateInput();
    });

    // Boutons d'action
    const actionButtons = document.querySelectorAll('.action-btn');
    actionButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const action = e.currentTarget.dataset.action;
        this.executeAction(action);
      });
    });

    // Bouton paramètres
    this.elements.settingsBtn.addEventListener('click', () => {
      this.openOptions();
    });

    // Bouton ouvrir paramètres (depuis l'erreur de config)
    this.elements.openSettings.addEventListener('click', () => {
      this.openOptions();
    });

    // Bouton effacer résultats
    this.elements.clearResults.addEventListener('click', () => {
      this.clearResults();
    });

    // Touche Entrée pour déclencher une action
    this.elements.targetInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !this.isRequestInProgress) {
        // Déclenche l'action par défaut (ping)
        this.executeAction('ping');
      }
    });
  }

  /**
   * Vérifie si la configuration est complète
   */
  checkConfiguration() {
    const isConfigured = this.config.apiUrl && this.config.apiKey;
    
    if (!isConfigured) {
      this.elements.configError.style.display = 'block';
      // Désactive les boutons d'action
      const actionButtons = document.querySelectorAll('.action-btn');
      actionButtons.forEach(btn => btn.disabled = true);
    } else {
      this.elements.configError.style.display = 'none';
      const actionButtons = document.querySelectorAll('.action-btn');
      actionButtons.forEach(btn => btn.disabled = false);
    }
  }

  /**
   * Valide l'entrée utilisateur (URL ou IP)
   */
  validateInput() {
    const input = this.elements.targetInput.value.trim();
    const validation = this.elements.inputValidation;
    
    if (!input) {
      this.elements.targetInput.className = 'target-input';
      validation.textContent = '';
      validation.className = 'input-validation';
      return false;
    }

    // Validation URL
    if (this.isValidUrl(input)) {
      this.elements.targetInput.className = 'target-input valid';
      validation.textContent = '✓ URL valide';
      validation.className = 'input-validation valid';
      return true;
    }

    // Validation IP
    if (this.isValidIP(input)) {
      this.elements.targetInput.className = 'target-input valid';
      validation.textContent = '✓ Adresse IP valide';
      validation.className = 'input-validation valid';
      return true;
    }

    // Validation hostname
    if (this.isValidHostname(input)) {
      this.elements.targetInput.className = 'target-input valid';
      validation.textContent = '✓ Nom d\'hôte valide';
      validation.className = 'input-validation valid';
      return true;
    }

    // Invalide
    this.elements.targetInput.className = 'target-input invalid';
    validation.textContent = '⚠ Format invalide (URL, IP ou nom d\'hôte requis)';
    validation.className = 'input-validation invalid';
    return false;
  }

  /**
   * Vérifie si une chaîne est une URL valide
   */
  isValidUrl(string) {
    try {
      new URL(string);
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * Vérifie si une chaîne est une adresse IP valide (IPv4 ou IPv6)
   */
  isValidIP(string) {
    // IPv4
    const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    if (ipv4Regex.test(string)) return true;

    // IPv6 (basique)
    const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
    if (ipv6Regex.test(string)) return true;

    return false;
  }

  /**
   * Vérifie si une chaîne est un nom d'hôte valide
   */
  isValidHostname(string) {
    const hostnameRegex = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
    return hostnameRegex.test(string);
  }

  /**
   * Exécute une action réseau
   */
  async executeAction(action) {
    if (this.isRequestInProgress) return;
    
    const target = this.elements.targetInput.value.trim();
    if (!target || !this.validateInput()) {
      this.showStatus('Veuillez saisir une URL ou adresse IP valide', 'error');
      return;
    }

    // Vérification de la configuration
    if (!this.config.apiUrl || !this.config.apiKey) {
      this.showStatus('Configuration API manquante', 'error');
      return;
    }

    this.isRequestInProgress = true;
    this.showLoading(`Exécution ${action}...`);

    try {
      const result = await this.callAPI(action, target);
      this.showResult(action, target, result);
      this.showStatus(`${action} terminé avec succès`, 'success');
    } catch (error) {
      console.error(`Erreur lors de l'exécution de ${action}:`, error);
      this.showResult(action, target, null, error.message);
      this.showStatus(`Erreur lors de l'exécution de ${action}`, 'error');
    } finally {
      this.isRequestInProgress = false;
      this.hideLoading();
    }
  }

  /**
   * Effectue un appel à l'API externe
   */
  async callAPI(action, target) {
    const url = `${this.config.apiUrl.replace(/\/$/, '')}/${action}`;
    
    const requestBody = {
      target: target,
      timestamp: new Date().toISOString()
    };

    const response = await fetch(`${this.config.apiUrl.replace(/\/$/, '')}${actionsMap[action](target)}`, {
        method: "GET",
        headers: { "X-API-KEY": this.config.apiKey }
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Affiche le statut de chargement
   */
  showLoading(message) {
    this.elements.statusSection.style.display = 'block';
    this.elements.loadingSpinner.style.display = 'block';
    this.elements.statusText.textContent = message;
  }

  /**
   * Cache le statut de chargement
   */
  hideLoading() {
    this.elements.loadingSpinner.style.display = 'none';
  }

  /**
   * Affiche un message de statut
   */
  showStatus(message, type = 'info') {
    this.elements.statusSection.style.display = 'block';
    this.elements.statusText.textContent = message;
    
    // Masquer automatiquement après 3 secondes si c'est un succès
    if (type === 'success') {
      setTimeout(() => {
        this.elements.statusSection.style.display = 'none';
      }, 3000);
    }
  }

  /**
   * Affiche le résultat d'une action
   */
  showResult(action, target, result, error = null) {
    this.elements.resultsSection.style.display = 'block';
    
    const timestamp = new Date().toLocaleString('fr-FR');
    let resultHtml = '';

    if (error) {
      resultHtml = `<div class="result-error">
        <strong>${action.toUpperCase()} - ${target}</strong><br>
        <small>${timestamp}</small><br><br>
        <strong>Erreur:</strong> ${error}
      </div>`;
    } else {
      let output = '';
      if (result && result.output) {
        output = result.output;
      } else if (result) {
        output = JSON.stringify(result, null, 2);
      }

      resultHtml = `<div class="result-success">
        <strong>${action.toUpperCase()} - ${target}</strong><br>
        <small>${timestamp}</small><br><br>
        ${output}
      </div>`;
    }

    // Ajouter au début des résultats
    this.elements.resultsContent.innerHTML = resultHtml + this.elements.resultsContent.innerHTML;
  }

  /**
   * Efface les résultats
   */
  clearResults() {
    this.elements.resultsContent.innerHTML = '';
    this.elements.resultsSection.style.display = 'none';
  }

  /**
   * Ouvre la page des options
   */
  openOptions() {
    browser.runtime.openOptionsPage();
  }
}

// Initialisation quand le DOM est chargé
document.addEventListener('DOMContentLoaded', () => {
  new NetToolsPopup();
});