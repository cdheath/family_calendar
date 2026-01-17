/**
 * Family Calendar - Events Module
 * Handles event CRUD operations
 */

const Events = {
    currentDate: null,
    currentEvents: [],
    searchTimeout: null,

    init() {
        this.bindEvents();
    },

    bindEvents() {
        // Event form submission
        document.getElementById('eventForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveEvent();
        });

        // Delete event button
        document.getElementById('deleteEventBtn').addEventListener('click', () => {
            this.deleteEvent();
        });

        // Add event to day button
        document.getElementById('addEventToDay').addEventListener('click', () => {
            this.closeModal('dayEventsModal');
            this.openAddEventModal(this.currentDate);
        });

        // Close buttons
        document.querySelectorAll('[data-close]').forEach(btn => {
            btn.addEventListener('click', () => {
                this.closeModal(btn.dataset.close);
            });
        });

        // Close modal on backdrop click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.classList.remove('active');
                }
            });
        });

        // Location search for events
        const locationInput = document.getElementById('eventLocation');
        locationInput.addEventListener('input', () => {
            clearTimeout(this.searchTimeout);
            this.searchTimeout = setTimeout(() => {
                this.searchLocation(locationInput.value);
            }, 300);
        });

        // Clear location data when input is cleared
        locationInput.addEventListener('change', () => {
            if (!locationInput.value) {
                document.getElementById('eventLocationData').value = '';
            }
        });
    },

    async searchLocation(query) {
        const container = document.getElementById('locationResults');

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
                        document.getElementById('eventLocation').value = cityData.name;
                        document.getElementById('eventLocationData').value = JSON.stringify({
                            name: cityData.name,
                            lat: cityData.lat,
                            lon: cityData.lon
                        });
                        container.classList.remove('active');
                    });
                });

                container.classList.add('active');
            } else {
                container.innerHTML = '<div class="location-result-item"><div class="city-detail">No results found</div></div>';
                container.classList.add('active');
            }
        } catch (error) {
            console.error('Failed to search locations:', error);
            container.classList.remove('active');
        }
    },

    showDayEvents(dateStr, events) {
        this.currentDate = dateStr;
        this.currentEvents = events;

        const modal = document.getElementById('dayEventsModal');
        const title = document.getElementById('dayEventsTitle');
        const list = document.getElementById('dayEventsList');

        // Format date for display
        const date = new Date(dateStr + 'T00:00:00');
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        title.textContent = date.toLocaleDateString('en-US', options);

        // Render events list
        if (events.length === 0) {
            list.innerHTML = '<div class="no-events">No events for this day</div>';
        } else {
            list.innerHTML = events.map(event => `
                <div class="day-event-item" data-id="${event.id}">
                    <div class="event-info">
                        <h4>${this.escapeHtml(event.title)}</h4>
                        <p>${event.time ? this.formatTime(event.time) : 'All day'}${event.duration ? ` - ${event.duration} min` : ''}</p>
                        ${event.location ? `<p>📍 ${this.escapeHtml(event.location.name)}</p>` : ''}
                        ${event.description ? `<p>${this.escapeHtml(event.description)}</p>` : ''}
                    </div>
                </div>
            `).join('');

            // Add click handlers to events
            list.querySelectorAll('.day-event-item').forEach(item => {
                item.addEventListener('click', () => {
                    const eventId = item.dataset.id;
                    const event = events.find(e => e.id === eventId);
                    if (event) {
                        this.closeModal('dayEventsModal');
                        this.openEditEventModal(event);
                    }
                });
            });
        }

        modal.classList.add('active');
    },

    openAddEventModal(dateStr) {
        const modal = document.getElementById('eventModal');
        const title = document.getElementById('eventModalTitle');
        const form = document.getElementById('eventForm');
        const deleteBtn = document.getElementById('deleteEventBtn');

        title.textContent = 'Add Event';
        deleteBtn.style.display = 'none';
        form.reset();

        document.getElementById('eventId').value = '';
        document.getElementById('eventDate').value = dateStr || Calendar.formatDate(new Date());
        document.getElementById('eventEndDate').value = '';
        document.getElementById('eventDuration').value = '60';
        document.getElementById('eventLocation').value = '';
        document.getElementById('eventLocationData').value = '';

        modal.classList.add('active');
    },

    openEditEventModal(event) {
        const modal = document.getElementById('eventModal');
        const title = document.getElementById('eventModalTitle');
        const deleteBtn = document.getElementById('deleteEventBtn');

        title.textContent = 'Edit Event';
        deleteBtn.style.display = 'block';

        document.getElementById('eventId').value = event.id;
        document.getElementById('eventTitle').value = event.title;
        document.getElementById('eventDate').value = event.date;
        document.getElementById('eventEndDate').value = event.end_date || '';
        document.getElementById('eventTime').value = event.time || '';
        document.getElementById('eventDuration').value = event.duration || 60;
        document.getElementById('eventDescription').value = event.description || '';

        // Handle location
        if (event.location) {
            document.getElementById('eventLocation').value = event.location.name || '';
            document.getElementById('eventLocationData').value = JSON.stringify(event.location);
        } else {
            document.getElementById('eventLocation').value = '';
            document.getElementById('eventLocationData').value = '';
        }

        modal.classList.add('active');
    },

    async saveEvent() {
        const id = document.getElementById('eventId').value;
        const locationDataStr = document.getElementById('eventLocationData').value;
        let location = null;

        if (locationDataStr) {
            try {
                location = JSON.parse(locationDataStr);
            } catch (e) {
                console.error('Invalid location data:', e);
            }
        }

        const eventData = {
            title: document.getElementById('eventTitle').value.trim(),
            date: document.getElementById('eventDate').value,
            end_date: document.getElementById('eventEndDate').value || '',
            time: document.getElementById('eventTime').value,
            duration: parseInt(document.getElementById('eventDuration').value) || 60,
            description: document.getElementById('eventDescription').value.trim(),
            location: location
        };

        if (!eventData.title || !eventData.date) {
            alert('Please fill in the required fields');
            return;
        }

        try {
            const url = id ? `/api/events/${id}` : '/api/events';
            const method = id ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(eventData)
            });

            if (response.ok) {
                this.closeModal('eventModal');
                Calendar.refresh();
            } else {
                const error = await response.json();
                alert(error.error || 'Failed to save event');
            }
        } catch (error) {
            console.error('Error saving event:', error);
            alert('Failed to save event');
        }
    },

    async deleteEvent() {
        const id = document.getElementById('eventId').value;
        if (!id) return;

        if (!confirm('Are you sure you want to delete this event?')) {
            return;
        }

        try {
            const response = await fetch(`/api/events/${id}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                this.closeModal('eventModal');
                Calendar.refresh();
            } else {
                alert('Failed to delete event');
            }
        } catch (error) {
            console.error('Error deleting event:', error);
            alert('Failed to delete event');
        }
    },

    closeModal(modalId) {
        document.getElementById(modalId).classList.remove('active');
    },

    formatTime(time) {
        if (!time) return '';
        const [hours, minutes] = time.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const hour12 = hour % 12 || 12;
        return `${hour12}:${minutes} ${ampm}`;
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// Initialize events module when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    Events.init();
});
