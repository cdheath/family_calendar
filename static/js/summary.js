/**
 * Family Calendar - Summary Module
 * Handles monthly and annual summary views
 */

const Summary = {
    currentTab: 'monthly',
    currentYear: new Date().getFullYear(),
    currentMonth: new Date().getMonth() + 1,

    init() {
        this.bindEvents();
    },

    bindEvents() {
        // Summary button
        document.getElementById('summaryBtn').addEventListener('click', () => {
            this.openModal();
        });

        // Tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.switchTab(btn.dataset.tab);
            });
        });
    },

    openModal() {
        const modal = document.getElementById('summaryModal');
        modal.classList.add('active');
        this.loadSummary();
    },

    switchTab(tab) {
        this.currentTab = tab;

        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });

        this.loadSummary();
    },

    async loadSummary() {
        const content = document.getElementById('summaryContent');
        content.innerHTML = '<div class="loading">Loading...</div>';

        try {
            if (this.currentTab === 'monthly') {
                await this.loadMonthlySummary();
            } else {
                await this.loadAnnualSummary();
            }
        } catch (error) {
            console.error('Failed to load summary:', error);
            content.innerHTML = '<div class="empty-state">Failed to load summary</div>';
        }
    },

    async loadMonthlySummary() {
        const response = await fetch(`/api/summary/monthly?year=${this.currentYear}&month=${this.currentMonth}`);
        const data = await response.json();

        const content = document.getElementById('summaryContent');
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];

        content.innerHTML = `
            <div class="summary-nav">
                <button class="nav-btn" onclick="Summary.prevMonth()">&lt;</button>
                <h4>${monthNames[this.currentMonth - 1]} ${this.currentYear}</h4>
                <button class="nav-btn" onclick="Summary.nextMonth()">&gt;</button>
            </div>
            <div class="summary-stats">
                <div class="stat-card">
                    <div class="stat-value">${data.events_count}</div>
                    <div class="stat-label">Events</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${data.tasks_completed}</div>
                    <div class="stat-label">Tasks Done</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${data.completion_rate}%</div>
                    <div class="stat-label">Completion</div>
                </div>
            </div>
            <div class="chart-container">
                <h5>Task Completion</h5>
                <div class="chart-bar">
                    <div class="chart-label">Done</div>
                    <div class="chart-bar-bg">
                        <div class="chart-bar-fill" style="width: ${data.completion_rate}%"></div>
                    </div>
                    <div class="chart-value">${data.tasks_completed}/${data.tasks_total}</div>
                </div>
            </div>
        `;
    },

    async loadAnnualSummary() {
        const response = await fetch(`/api/summary/annual?year=${this.currentYear}`);
        const data = await response.json();

        const content = document.getElementById('summaryContent');
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        const maxEvents = Math.max(...data.monthly_data.map(m => m.events_count), 1);
        const maxTasks = Math.max(...data.monthly_data.map(m => m.tasks_completed), 1);

        content.innerHTML = `
            <div class="summary-nav">
                <button class="nav-btn" onclick="Summary.prevYear()">&lt;</button>
                <h4>${this.currentYear}</h4>
                <button class="nav-btn" onclick="Summary.nextYear()">&gt;</button>
            </div>
            <div class="summary-stats">
                <div class="stat-card">
                    <div class="stat-value">${data.total_events}</div>
                    <div class="stat-label">Total Events</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${data.total_tasks_completed}</div>
                    <div class="stat-label">Tasks Done</div>
                </div>
            </div>
            <div class="chart-container">
                <h5>Events by Month</h5>
                ${data.monthly_data.map((m, i) => `
                    <div class="chart-bar">
                        <div class="chart-label">${monthNames[i]}</div>
                        <div class="chart-bar-bg">
                            <div class="chart-bar-fill" style="width: ${(m.events_count / maxEvents) * 100}%"></div>
                        </div>
                        <div class="chart-value">${m.events_count}</div>
                    </div>
                `).join('')}
            </div>
            <div class="chart-container">
                <h5>Tasks Completed by Month</h5>
                ${data.monthly_data.map((m, i) => `
                    <div class="chart-bar">
                        <div class="chart-label">${monthNames[i]}</div>
                        <div class="chart-bar-bg">
                            <div class="chart-bar-fill" style="width: ${(m.tasks_completed / maxTasks) * 100}%; background: var(--success-color);"></div>
                        </div>
                        <div class="chart-value">${m.tasks_completed}</div>
                    </div>
                `).join('')}
            </div>
        `;
    },

    prevMonth() {
        this.currentMonth--;
        if (this.currentMonth < 1) {
            this.currentMonth = 12;
            this.currentYear--;
        }
        this.loadMonthlySummary();
    },

    nextMonth() {
        this.currentMonth++;
        if (this.currentMonth > 12) {
            this.currentMonth = 1;
            this.currentYear++;
        }
        this.loadMonthlySummary();
    },

    prevYear() {
        this.currentYear--;
        this.loadAnnualSummary();
    },

    nextYear() {
        this.currentYear++;
        this.loadAnnualSummary();
    }
};

// Initialize summary module when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    Summary.init();
});
