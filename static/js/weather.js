/**
 * Family Calendar - Weather Module
 * Integrates with Open-Meteo API for weather forecast
 */

const Weather = {
    primaryWeather: null,
    locationWeather: {},  // Cache for different locations
    lastFetch: null,
    cacheDuration: 30 * 60 * 1000, // 30 minutes in milliseconds

    init() {
        // Wait for settings to load first
        setTimeout(() => this.fetchWeather(), 500);
    },

    clearCache() {
        this.primaryWeather = null;
        this.locationWeather = {};
        this.lastFetch = null;
    },

    async fetchWeather() {
        // Check cache for primary weather
        if (this.primaryWeather && this.lastFetch && (Date.now() - this.lastFetch) < this.cacheDuration) {
            Calendar.setWeather(this.primaryWeather);
            return;
        }

        // Use primary city from settings
        const primaryCity = Settings.getPrimaryCity();
        await this.loadWeather(primaryCity.lat, primaryCity.lon);
    },

    async loadWeather(lat, lon) {
        try {
            const url = `/api/weather?lat=${lat}&lon=${lon}`;
            const response = await fetch(url);

            if (response.ok) {
                this.primaryWeather = await response.json();
                this.lastFetch = Date.now();
                Calendar.setWeather(this.primaryWeather);
            }
        } catch (error) {
            console.error('Failed to fetch weather:', error);
        }
    },

    async getWeatherForLocation(lat, lon) {
        const cacheKey = `${lat.toFixed(2)}_${lon.toFixed(2)}`;

        // Check location cache
        if (this.locationWeather[cacheKey]) {
            return this.locationWeather[cacheKey];
        }

        try {
            const url = `/api/weather?lat=${lat}&lon=${lon}`;
            const response = await fetch(url);

            if (response.ok) {
                const data = await response.json();
                this.locationWeather[cacheKey] = data;
                return data;
            }
        } catch (error) {
            console.error('Failed to fetch location weather:', error);
        }

        return null;
    },

    getWeatherForDate(dateStr, events = []) {
        // Check if there's a multi-day event with a location for this date
        const eventWithLocation = events.find(event => {
            if (!event.location) return false;

            // Check if this is a multi-day event covering this date
            const startDate = event.date;
            const endDate = event.end_date || event.date;

            return dateStr >= startDate && dateStr <= endDate;
        });

        if (eventWithLocation && eventWithLocation.location) {
            // Return location info so calendar can fetch weather for it
            return {
                useEventLocation: true,
                location: eventWithLocation.location,
                eventTitle: eventWithLocation.title
            };
        }

        // Use primary weather
        if (this.primaryWeather && this.primaryWeather.forecast) {
            const dayForecast = this.primaryWeather.forecast.find(f => f.date === dateStr);
            if (dayForecast) {
                return {
                    useEventLocation: false,
                    weather: dayForecast
                };
            }
        }

        return null;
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
