/**
 * Family Calendar - Settings Module
 * Handles application settings including primary city
 */

const Settings = {
    data: null,
    searchTimeout: null,

    async init() {
        await this.loadSettings();
        this.bindEvents();
    },

    bindEvents() {
        // Settings button
        document.getElementById('settingsBtn').addEventListener('click', () => {
            this.openModal();
        });

        // Primary city search
        const searchInput = document.getElementById('primaryCitySearch');
        searchInput.addEventListener('input', () => {
            clearTimeout(this.searchTimeout);
            this.searchTimeout = setTimeout(() => {
                this.searchCity(searchInput.value, 'primaryCityResults');
            }, 300);
        });

        // Close results when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.location-input-wrapper')) {
                document.querySelectorAll('.location-results').forEach(el => {
                    el.classList.remove('active');
                });
            }
        });
    },

    async loadSettings() {
        try {
            const response = await fetch('/api/settings');
            this.data = await response.json();
        } catch (error) {
            console.error('Failed to load settings:', error);
            this.data = {
                primaryCity: { name: 'New York', lat: 40.7128, lon: -74.006 }
            };
        }
    },

    openModal() {
        const modal = document.getElementById('settingsModal');
        this.updatePrimaryCityDisplay();
        document.getElementById('primaryCitySearch').value = '';
        modal.classList.add('active');
    },

    updatePrimaryCityDisplay() {
        const container = document.getElementById('currentPrimaryCity');
        if (this.data && this.data.primaryCity) {
            const city = this.data.primaryCity;
            container.innerHTML = `
                <span class="city-icon">📍</span>
                <div class="city-info">
                    <div class="city-name">${this.escapeHtml(city.name)}</div>
                    <div class="city-coords">${city.lat.toFixed(4)}, ${city.lon.toFixed(4)}</div>
                </div>
            `;
        } else {
            container.innerHTML = '';
        }
    },

    async searchCity(query, resultsContainerId) {
        const container = document.getElementById(resultsContainerId);

        if (!query || query.length < 2) {
            container.classList.remove('active');
            return;
        }

        try {
            const response = await fetch(`/api/geocode?city=${encodeURIComponent(query)}`);
            const data = await response.json();

            if (data.results && data.results.length > 0) {
                container.innerHTML = data.results.map(city => `
                    <div class="location-result-item" data-city='${JSON.stringify(city)}'>
                        <div class="city-name">${this.escapeHtml(city.name)}</div>
                        <div class="city-detail">${this.escapeHtml([city.admin1, city.country].filter(Boolean).join(', '))}</div>
                    </div>
                `).join('');

                container.querySelectorAll('.location-result-item').forEach(item => {
                    item.addEventListener('click', () => {
                        const cityData = JSON.parse(item.dataset.city);
                        if (resultsContainerId === 'primaryCityResults') {
                            this.setPrimaryCity(cityData);
                        }
                        container.classList.remove('active');
                    });
                });

                container.classList.add('active');
            } else {
                container.innerHTML = '<div class="location-result-item"><div class="city-detail">No results found</div></div>';
                container.classList.add('active');
            }
        } catch (error) {
            console.error('Failed to search cities:', error);
            container.classList.remove('active');
        }
    },

    async setPrimaryCity(cityData) {
        try {
            const response = await fetch('/api/settings', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    primaryCity: {
                        name: cityData.name,
                        lat: cityData.lat,
                        lon: cityData.lon
                    }
                })
            });

            if (response.ok) {
                this.data = await response.json();
                this.updatePrimaryCityDisplay();
                document.getElementById('primaryCitySearch').value = '';

                // Clear all weather caches and refresh
                Weather.clearCache();
                Calendar.eventLocationWeather = {};
                Calendar.weather = {};

                // Fetch new weather and refresh calendar
                await Weather.fetchWeather();
                Calendar.refresh();
            }
        } catch (error) {
            console.error('Failed to update settings:', error);
            alert('Failed to save settings');
        }
    },

    getPrimaryCity() {
        return this.data?.primaryCity || { name: 'New York', lat: 40.7128, lon: -74.006 };
    },

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// Initialize settings module when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    Settings.init();
});
