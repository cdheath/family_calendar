/**
 * Family Calendar - Weather Module
 * Integrates with Open-Meteo API for weather forecast
 */

const Weather = {
    data: null,
    lastFetch: null,
    cacheDuration: 30 * 60 * 1000, // 30 minutes in milliseconds

    init() {
        this.fetchWeather();
    },

    async fetchWeather() {
        // Check cache
        if (this.data && this.lastFetch && (Date.now() - this.lastFetch) < this.cacheDuration) {
            Calendar.setWeather(this.data);
            return;
        }

        // Try to get user's location
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => this.loadWeather(position.coords.latitude, position.coords.longitude),
                () => this.loadWeather(), // Use default location on error
                { timeout: 5000 }
            );
        } else {
            this.loadWeather(); // Use default location
        }
    },

    async loadWeather(lat = null, lon = null) {
        try {
            let url = '/api/weather';
            if (lat && lon) {
                url += `?lat=${lat}&lon=${lon}`;
            }

            const response = await fetch(url);
            if (response.ok) {
                this.data = await response.json();
                this.lastFetch = Date.now();
                Calendar.setWeather(this.data);
            }
        } catch (error) {
            console.error('Failed to fetch weather:', error);
        }
    },

    getWeatherIcon(code) {
        // WMO Weather interpretation codes
        // https://open-meteo.com/en/docs
        const icons = {
            0: '☀️',   // Clear sky
            1: '🌤️',  // Mainly clear
            2: '⛅',   // Partly cloudy
            3: '☁️',   // Overcast
            45: '🌫️', // Fog
            48: '🌫️', // Depositing rime fog
            51: '🌧️', // Light drizzle
            53: '🌧️', // Moderate drizzle
            55: '🌧️', // Dense drizzle
            56: '🌧️', // Light freezing drizzle
            57: '🌧️', // Dense freezing drizzle
            61: '🌧️', // Slight rain
            63: '🌧️', // Moderate rain
            65: '🌧️', // Heavy rain
            66: '🌧️', // Light freezing rain
            67: '🌧️', // Heavy freezing rain
            71: '🌨️', // Slight snow
            73: '🌨️', // Moderate snow
            75: '🌨️', // Heavy snow
            77: '🌨️', // Snow grains
            80: '🌦️', // Slight rain showers
            81: '🌦️', // Moderate rain showers
            82: '🌦️', // Violent rain showers
            85: '🌨️', // Slight snow showers
            86: '🌨️', // Heavy snow showers
            95: '⛈️', // Thunderstorm
            96: '⛈️', // Thunderstorm with slight hail
            99: '⛈️'  // Thunderstorm with heavy hail
        };

        return icons[code] || '🌡️';
    },

    getWeatherDescription(code) {
        const descriptions = {
            0: 'Clear sky',
            1: 'Mainly clear',
            2: 'Partly cloudy',
            3: 'Overcast',
            45: 'Foggy',
            48: 'Foggy',
            51: 'Light drizzle',
            53: 'Drizzle',
            55: 'Dense drizzle',
            56: 'Freezing drizzle',
            57: 'Freezing drizzle',
            61: 'Light rain',
            63: 'Rain',
            65: 'Heavy rain',
            66: 'Freezing rain',
            67: 'Freezing rain',
            71: 'Light snow',
            73: 'Snow',
            75: 'Heavy snow',
            77: 'Snow grains',
            80: 'Rain showers',
            81: 'Rain showers',
            82: 'Heavy showers',
            85: 'Snow showers',
            86: 'Heavy snow showers',
            95: 'Thunderstorm',
            96: 'Thunderstorm',
            99: 'Thunderstorm'
        };

        return descriptions[code] || 'Unknown';
    }
};

// Initialize weather module when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    Weather.init();
});
