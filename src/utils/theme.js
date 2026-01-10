// PageGrab Theme Manager - Handles dark/light mode switching

export const ThemeManager = {
  STORAGE_KEY: 'theme-preference',

  /**
   * Initialize theme on page load
   */
  async init() {
    const preference = await this.getPreference();
    this.apply(preference);
    this.watchSystemChanges();
    return preference;
  },

  /**
   * Get stored theme preference
   * @returns {Promise<'auto'|'light'|'dark'>}
   */
  async getPreference() {
    try {
      const result = await chrome.storage.local.get(this.STORAGE_KEY);
      return result[this.STORAGE_KEY] || 'auto';
    } catch {
      return 'auto';
    }
  },

  /**
   * Save theme preference
   * @param {'auto'|'light'|'dark'} preference
   */
  async setPreference(preference) {
    try {
      await chrome.storage.local.set({ [this.STORAGE_KEY]: preference });
    } catch (error) {
      console.error('Failed to save theme preference:', error);
    }
    this.apply(preference);
  },

  /**
   * Resolve and apply theme to document
   * @param {'auto'|'light'|'dark'} preference
   */
  apply(preference) {
    const resolved = this.resolve(preference);
    document.documentElement.setAttribute('data-theme', resolved);

    // Update color-scheme for native elements
    document.documentElement.style.colorScheme = resolved;
  },

  /**
   * Resolve preference to actual theme
   * @param {'auto'|'light'|'dark'} preference
   * @returns {'light'|'dark'}
   */
  resolve(preference) {
    if (preference === 'auto') {
      return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    return preference;
  },

  /**
   * Get current resolved theme
   * @returns {'light'|'dark'}
   */
  getCurrentTheme() {
    return document.documentElement.getAttribute('data-theme') || 'dark';
  },

  /**
   * Watch for system theme changes (when preference is 'auto')
   */
  watchSystemChanges() {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: light)');

    mediaQuery.addEventListener('change', async () => {
      const preference = await this.getPreference();
      if (preference === 'auto') {
        this.apply('auto');
      }
    });
  },

  /**
   * Toggle between light and dark (ignores auto)
   */
  async toggle() {
    const current = this.getCurrentTheme();
    const next = current === 'dark' ? 'light' : 'dark';
    await this.setPreference(next);
    return next;
  }
};

export default ThemeManager;
