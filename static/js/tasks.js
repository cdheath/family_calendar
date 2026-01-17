/**
 * Family Calendar - Tasks Module
 * Handles recurring tasks with deadlines
 */

const Tasks = {
    tasks: [],

    init() {
        this.bindEvents();
        this.loadTasks();
    },

    bindEvents() {
        // Add task button
        document.getElementById('addTaskBtn').addEventListener('click', () => {
            this.openAddTaskModal();
        });

        // Task form submission
        document.getElementById('taskForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveTask();
        });

        // Delete task button
        document.getElementById('deleteTaskBtn').addEventListener('click', () => {
            this.deleteTask();
        });
    },

    async loadTasks() {
        try {
            const response = await fetch('/api/tasks');
            this.tasks = await response.json();
            this.render();
        } catch (error) {
            console.error('Failed to load tasks:', error);
            this.tasks = [];
            this.render();
        }
    },

    render() {
        const container = document.getElementById('tasksList');

        if (this.tasks.length === 0) {
            container.innerHTML = '<div class="empty-state">No tasks yet. Add your first task!</div>';
            return;
        }

        // Sort tasks: incomplete first, then by deadline
        const sortedTasks = [...this.tasks].sort((a, b) => {
            if (a.completed !== b.completed) {
                return a.completed ? 1 : -1;
            }
            if (a.deadline && b.deadline) {
                return new Date(a.deadline) - new Date(b.deadline);
            }
            return a.deadline ? -1 : 1;
        });

        container.innerHTML = sortedTasks.map(task => this.createTaskHtml(task)).join('');

        // Bind checkbox events
        container.querySelectorAll('.task-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                e.stopPropagation();
                const taskId = checkbox.dataset.id;
                this.toggleTaskComplete(taskId, checkbox.checked);
            });
        });

        // Bind click events for editing
        container.querySelectorAll('.task-item').forEach(item => {
            item.addEventListener('click', (e) => {
                if (e.target.classList.contains('task-checkbox')) return;
                const taskId = item.dataset.id;
                const task = this.tasks.find(t => t.id === taskId);
                if (task) {
                    this.openEditTaskModal(task);
                }
            });
        });
    },

    createTaskHtml(task) {
        const isOverdue = this.isOverdue(task);
        const classes = ['task-item'];
        if (task.completed) classes.push('completed');
        if (isOverdue && !task.completed) classes.push('overdue');

        const recurrenceLabels = {
            'none': '',
            'daily': 'Daily',
            'weekly': 'Weekly',
            'monthly': 'Monthly'
        };

        return `
            <div class="${classes.join(' ')}" data-id="${task.id}">
                <input type="checkbox" class="task-checkbox" data-id="${task.id}" ${task.completed ? 'checked' : ''}>
                <div class="task-content">
                    <div class="task-title">${this.escapeHtml(task.title)}</div>
                    <div class="task-meta ${isOverdue && !task.completed ? 'overdue' : ''}">
                        ${task.deadline ? this.formatDeadline(task.deadline, isOverdue) : 'No deadline'}
                        ${task.recurrence && task.recurrence !== 'none' ? ` • ${recurrenceLabels[task.recurrence]}` : ''}
                    </div>
                </div>
            </div>
        `;
    },

    isOverdue(task) {
        if (!task.deadline || task.completed) return false;
        const deadline = new Date(task.deadline + 'T23:59:59');
        return deadline < new Date();
    },

    formatDeadline(deadline, isOverdue) {
        const date = new Date(deadline + 'T00:00:00');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const deadlineDate = new Date(deadline + 'T00:00:00');

        if (deadlineDate.getTime() === today.getTime()) {
            return isOverdue ? 'Overdue - Today' : 'Due today';
        } else if (deadlineDate.getTime() === tomorrow.getTime()) {
            return 'Due tomorrow';
        } else if (isOverdue) {
            const days = Math.floor((today - deadlineDate) / (1000 * 60 * 60 * 24));
            return `Overdue by ${days} day${days > 1 ? 's' : ''}`;
        } else {
            const options = { month: 'short', day: 'numeric' };
            return `Due ${date.toLocaleDateString('en-US', options)}`;
        }
    },

    async toggleTaskComplete(taskId, completed) {
        try {
            const response = await fetch(`/api/tasks/${taskId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ completed })
            });

            if (response.ok) {
                const updatedTask = await response.json();
                const index = this.tasks.findIndex(t => t.id === taskId);
                if (index !== -1) {
                    this.tasks[index] = updatedTask;
                }
                this.render();
            }
        } catch (error) {
            console.error('Error updating task:', error);
        }
    },

    openAddTaskModal() {
        const modal = document.getElementById('taskModal');
        const title = document.getElementById('taskModalTitle');
        const form = document.getElementById('taskForm');
        const deleteBtn = document.getElementById('deleteTaskBtn');

        title.textContent = 'Add Task';
        deleteBtn.style.display = 'none';
        form.reset();

        document.getElementById('taskId').value = '';

        modal.classList.add('active');
    },

    openEditTaskModal(task) {
        const modal = document.getElementById('taskModal');
        const title = document.getElementById('taskModalTitle');
        const deleteBtn = document.getElementById('deleteTaskBtn');

        title.textContent = 'Edit Task';
        deleteBtn.style.display = 'block';

        document.getElementById('taskId').value = task.id;
        document.getElementById('taskTitle').value = task.title;
        document.getElementById('taskDeadline').value = task.deadline || '';
        document.getElementById('taskRecurrence').value = task.recurrence || 'none';

        modal.classList.add('active');
    },

    async saveTask() {
        const id = document.getElementById('taskId').value;
        const taskData = {
            title: document.getElementById('taskTitle').value.trim(),
            deadline: document.getElementById('taskDeadline').value,
            recurrence: document.getElementById('taskRecurrence').value
        };

        if (!taskData.title) {
            alert('Please enter a task title');
            return;
        }

        try {
            const url = id ? `/api/tasks/${id}` : '/api/tasks';
            const method = id ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(taskData)
            });

            if (response.ok) {
                this.closeModal();
                this.loadTasks();
            } else {
                const error = await response.json();
                alert(error.error || 'Failed to save task');
            }
        } catch (error) {
            console.error('Error saving task:', error);
            alert('Failed to save task');
        }
    },

    async deleteTask() {
        const id = document.getElementById('taskId').value;
        if (!id) return;

        if (!confirm('Are you sure you want to delete this task?')) {
            return;
        }

        try {
            const response = await fetch(`/api/tasks/${id}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                this.closeModal();
                this.loadTasks();
            } else {
                alert('Failed to delete task');
            }
        } catch (error) {
            console.error('Error deleting task:', error);
            alert('Failed to delete task');
        }
    },

    closeModal() {
        document.getElementById('taskModal').classList.remove('active');
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// Initialize tasks module when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    Tasks.init();
});
