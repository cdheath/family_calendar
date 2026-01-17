/**
 * Family Calendar - Calendar Module
 * Handles calendar rendering and navigation
 */

const Calendar = {
    currentDate: new Date(),
    currentMonth: new Date().getMonth(),
    currentYear: new Date().getFullYear(),
    events: [],
    allEvents: [],  // All events for checking multi-day spans
    weather: {},
    eventLocationWeather: {},  // Weather cache for event locations

    init() {
        this.bindEvents();
        this.render();
        this.setupSwipeGestures();
    },

    bindEvents() {
        document.getElementById('prevMonth').addEventListener('click', () => this.previousMonth());
        document.getElementById('nextMonth').addEventListener('click', () => this.nextMonth());
    },

    setupSwipeGestures() {
        const calendarGrid = document.getElementById('calendarGrid');
        let touchStartX = 0;
        let touchEndX = 0;

        calendarGrid.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });

        calendarGrid.addEventListener('touchend', (e) => {
            touchEndX = e.changedTouches[0].screenX;
            this.handleSwipe(touchStartX, touchEndX);
        }, { passive: true });
    },

    handleSwipe(startX, endX) {
        const swipeThreshold = 50;
        const diff = startX - endX;

        if (Math.abs(diff) > swipeThreshold) {
            if (diff > 0) {
                this.nextMonth();
            } else {
                this.previousMonth();
            }
        }
    },

    previousMonth() {
        this.currentMonth--;
        if (this.currentMonth < 0) {
            this.currentMonth = 11;
            this.currentYear--;
        }
        this.render();
    },

    nextMonth() {
        this.currentMonth++;
        if (this.currentMonth > 11) {
            this.currentMonth = 0;
            this.currentYear++;
        }
        this.render();
    },

    async render() {
        this.updateHeader();
        await this.loadEvents();
        await this.loadAllEvents();
        this.renderGrid();
    },

    updateHeader() {
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        document.getElementById('currentMonth').textContent =
            `${monthNames[this.currentMonth]} ${this.currentYear}`;
    },

    async loadEvents() {
        const startDate = this.formatDate(new Date(this.currentYear, this.currentMonth, 1));
        const endDate = this.formatDate(new Date(this.currentYear, this.currentMonth + 1, 0));

        try {
            const response = await fetch(`/api/events?start=${startDate}&end=${endDate}`);
            this.events = await response.json();
        } catch (error) {
            console.error('Failed to load events:', error);
            this.events = [];
        }
    },

    async loadAllEvents() {
        // Load all events to check for multi-day events that might span into this month
        try {
            const response = await fetch('/api/events');
            this.allEvents = await response.json();
        } catch (error) {
            console.error('Failed to load all events:', error);
            this.allEvents = [];
        }
    },

    getEventsForDate(dateStr) {
        // Get events that start on this date OR multi-day events that span this date
        return this.allEvents.filter(event => {
            // Event starts on this date
            if (event.date === dateStr) return true;

            // Multi-day event spans this date
            if (event.end_date && event.date <= dateStr && event.end_date >= dateStr) {
                return true;
            }

            return false;
        });
    },

    renderGrid() {
        const grid = document.getElementById('calendarGrid');
        grid.innerHTML = '';

        const firstDay = new Date(this.currentYear, this.currentMonth, 1);
        const lastDay = new Date(this.currentYear, this.currentMonth + 1, 0);
        const startDayOfWeek = firstDay.getDay();
        const daysInMonth = lastDay.getDate();

        const today = new Date();
        const isCurrentMonth = today.getMonth() === this.currentMonth &&
                              today.getFullYear() === this.currentYear;

        // Previous month days
        const prevMonthLastDay = new Date(this.currentYear, this.currentMonth, 0).getDate();
        for (let i = startDayOfWeek - 1; i >= 0; i--) {
            const day = prevMonthLastDay - i;
            const cell = this.createDayCell(day, true);
            grid.appendChild(cell);
        }

        // Current month days
        for (let day = 1; day <= daysInMonth; day++) {
            const isToday = isCurrentMonth && day === today.getDate();
            const dateStr = this.formatDate(new Date(this.currentYear, this.currentMonth, day));
            const dayEvents = this.getEventsForDate(dateStr);
            const dayWeather = this.weather[dateStr];

            const cell = this.createDayCell(day, false, isToday, dayEvents, dayWeather, dateStr);
            grid.appendChild(cell);
        }

        // Next month days
        const totalCells = startDayOfWeek + daysInMonth;
        const remainingCells = totalCells <= 35 ? 35 - totalCells : 42 - totalCells;
        for (let day = 1; day <= remainingCells; day++) {
            const cell = this.createDayCell(day, true);
            grid.appendChild(cell);
        }
    },

    createDayCell(day, isOtherMonth, isToday = false, events = [], weather = null, dateStr = '') {
        const cell = document.createElement('div');
        cell.className = 'day-cell';

        if (isOtherMonth) {
            cell.classList.add('other-month');
        }
        if (isToday) {
            cell.classList.add('today');
        }

        // Day number
        const dayNumber = document.createElement('div');
        dayNumber.className = 'day-number';
        dayNumber.textContent = day;
        cell.appendChild(dayNumber);

        // Weather - check for event location weather first
        if (!isOtherMonth && dateStr) {
            const weatherInfo = Weather.getWeatherForDate(dateStr, events);

            if (weatherInfo) {
                if (weatherInfo.useEventLocation) {
                    // Fetch weather for event location
                    this.addEventLocationWeather(cell, weatherInfo, dateStr);
                } else if (weatherInfo.weather) {
                    // Use primary weather
                    const weatherDiv = document.createElement('div');
                    weatherDiv.className = 'day-weather';
                    weatherDiv.innerHTML = `
                        <span class="weather-icon">${Weather.getWeatherIcon(weatherInfo.weather.weather_code)}</span>
                        <span>${Math.round(weatherInfo.weather.temp_max)}°</span>
                    `;
                    cell.appendChild(weatherDiv);
                }
            } else if (weather) {
                // Fallback to passed weather data
                const weatherDiv = document.createElement('div');
                weatherDiv.className = 'day-weather';
                weatherDiv.innerHTML = `
                    <span class="weather-icon">${Weather.getWeatherIcon(weather.weather_code)}</span>
                    <span>${Math.round(weather.temp_max)}°</span>
                `;
                cell.appendChild(weatherDiv);
            }
        }

        // Events
        if (events.length > 0 && !isOtherMonth) {
            const eventsDiv = document.createElement('div');
            eventsDiv.className = 'day-events';

            if (events.length <= 2) {
                events.forEach(event => {
                    const preview = document.createElement('div');
                    preview.className = 'event-preview';
                    preview.textContent = event.title;
                    eventsDiv.appendChild(preview);
                });
            } else {
                for (let i = 0; i < 2; i++) {
                    const dot = document.createElement('span');
                    dot.className = 'event-dot';
                    eventsDiv.appendChild(dot);
                }
                const more = document.createElement('span');
                more.textContent = ` +${events.length - 2}`;
                more.style.fontSize = '0.7rem';
                eventsDiv.appendChild(more);
            }
            cell.appendChild(eventsDiv);
        }

        // Click handler
        if (!isOtherMonth) {
            cell.addEventListener('click', () => {
                Events.showDayEvents(dateStr, events);
            });
        }

        return cell;
    },

    async addEventLocationWeather(cell, weatherInfo, dateStr) {
        const location = weatherInfo.location;
        const cacheKey = `${location.lat.toFixed(2)}_${location.lon.toFixed(2)}_${dateStr}`;

        // Check cache first
        if (this.eventLocationWeather[cacheKey]) {
            this.renderLocationWeather(cell, this.eventLocationWeather[cacheKey], location.name);
            return;
        }

        // Fetch weather for this location
        const weatherData = await Weather.getWeatherForLocation(location.lat, location.lon);

        if (weatherData && weatherData.forecast) {
            const dayForecast = weatherData.forecast.find(f => f.date === dateStr);
            if (dayForecast) {
                this.eventLocationWeather[cacheKey] = dayForecast;
                this.renderLocationWeather(cell, dayForecast, location.name);
            }
        }
    },

    renderLocationWeather(cell, forecast, locationName) {
        const weatherDiv = document.createElement('div');
        weatherDiv.className = 'day-weather';
        weatherDiv.title = `Weather in ${locationName}`;
        weatherDiv.innerHTML = `
            <span class="weather-icon">${Weather.getWeatherIcon(forecast.weather_code)}</span>
            <span>${Math.round(forecast.temp_max)}°</span>
        `;
        // Insert after day number
        const dayNumber = cell.querySelector('.day-number');
        if (dayNumber && dayNumber.nextSibling) {
            cell.insertBefore(weatherDiv, dayNumber.nextSibling);
        } else {
            cell.appendChild(weatherDiv);
        }
    },

    formatDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    setWeather(weatherData) {
        this.weather = {};
        if (weatherData && weatherData.forecast) {
            weatherData.forecast.forEach(day => {
                this.weather[day.date] = day;
            });
        }
        this.renderGrid();
    },

    refresh() {
        this.render();
    }
};

// Initialize calendar when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    Calendar.init();
});
