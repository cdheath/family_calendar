#!/usr/bin/env python3
"""Family Calendar Application - Flask Backend"""

import json
import os
import uuid
from datetime import datetime, timedelta
from flask import Flask, jsonify, request, render_template
import requests

app = Flask(__name__)

# Data file paths
DATA_DIR = os.path.join(os.path.dirname(__file__), 'data')
EVENTS_FILE = os.path.join(DATA_DIR, 'events.json')
TASKS_FILE = os.path.join(DATA_DIR, 'tasks.json')
SETTINGS_FILE = os.path.join(DATA_DIR, 'settings.json')

# Default settings
DEFAULT_SETTINGS = {
    'primaryCity': {
        'name': 'New York',
        'lat': 40.7128,
        'lon': -74.006
    }
}

# Weather cache
weather_cache = {
    'data': None,
    'timestamp': None,
    'cache_duration': 1800  # 30 minutes in seconds
}


def load_json(filepath, default=None):
    """Load data from JSON file."""
    if default is None:
        default = []
    try:
        with open(filepath, 'r') as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def load_settings():
    """Load settings from JSON file."""
    return load_json(SETTINGS_FILE, DEFAULT_SETTINGS.copy())


def save_json(filepath, data):
    """Save data to JSON file."""
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, 'w') as f:
        json.dump(data, f, indent=2)


# Main route
@app.route('/')
def index():
    """Render main application page."""
    return render_template('index.html')


# Event API endpoints
@app.route('/api/events', methods=['GET'])
def get_events():
    """Get all events, optionally filtered by date range."""
    events = load_json(EVENTS_FILE)
    start_date = request.args.get('start')
    end_date = request.args.get('end')

    if start_date and end_date:
        events = [e for e in events if start_date <= e['date'] <= end_date]

    return jsonify(events)


@app.route('/api/events', methods=['POST'])
def create_event():
    """Create a new event."""
    data = request.json
    events = load_json(EVENTS_FILE)

    event = {
        'id': str(uuid.uuid4()),
        'title': data.get('title', ''),
        'date': data.get('date', ''),
        'end_date': data.get('end_date', ''),  # For multi-day events
        'time': data.get('time', ''),
        'duration': data.get('duration', 60),
        'description': data.get('description', ''),
        'location': data.get('location', None),  # City location with lat/lon
        'created_at': datetime.now().isoformat()
    }

    events.append(event)
    save_json(EVENTS_FILE, events)

    return jsonify(event), 201


@app.route('/api/events/<event_id>', methods=['PUT'])
def update_event(event_id):
    """Update an existing event."""
    data = request.json
    events = load_json(EVENTS_FILE)

    for i, event in enumerate(events):
        if event['id'] == event_id:
            events[i].update({
                'title': data.get('title', event['title']),
                'date': data.get('date', event['date']),
                'end_date': data.get('end_date', event.get('end_date', '')),
                'time': data.get('time', event['time']),
                'duration': data.get('duration', event['duration']),
                'description': data.get('description', event.get('description', '')),
                'location': data.get('location', event.get('location', None)),
                'updated_at': datetime.now().isoformat()
            })
            save_json(EVENTS_FILE, events)
            return jsonify(events[i])

    return jsonify({'error': 'Event not found'}), 404


@app.route('/api/events/<event_id>', methods=['DELETE'])
def delete_event(event_id):
    """Delete an event."""
    events = load_json(EVENTS_FILE)
    events = [e for e in events if e['id'] != event_id]
    save_json(EVENTS_FILE, events)
    return jsonify({'success': True})


# Task API endpoints
@app.route('/api/tasks', methods=['GET'])
def get_tasks():
    """Get all tasks with auto-reset for recurring tasks."""
    tasks = load_json(TASKS_FILE)
    updated = False
    now = datetime.now()

    for task in tasks:
        if task.get('completed') and task.get('recurrence') != 'none':
            completed_at = datetime.fromisoformat(task.get('completed_at', now.isoformat()))
            recurrence = task.get('recurrence')
            should_reset = False

            if recurrence == 'daily':
                should_reset = (now - completed_at).days >= 1
            elif recurrence == 'weekly':
                should_reset = (now - completed_at).days >= 7
            elif recurrence == 'monthly':
                should_reset = (now - completed_at).days >= 30

            if should_reset:
                task['completed'] = False
                task['completed_at'] = None
                # Update deadline based on recurrence
                if task.get('deadline'):
                    old_deadline = datetime.fromisoformat(task['deadline'])
                    if recurrence == 'daily':
                        new_deadline = old_deadline + timedelta(days=1)
                    elif recurrence == 'weekly':
                        new_deadline = old_deadline + timedelta(weeks=1)
                    elif recurrence == 'monthly':
                        new_deadline = old_deadline + timedelta(days=30)
                    task['deadline'] = new_deadline.isoformat()
                updated = True

    if updated:
        save_json(TASKS_FILE, tasks)

    return jsonify(tasks)


@app.route('/api/tasks', methods=['POST'])
def create_task():
    """Create a new task."""
    data = request.json
    tasks = load_json(TASKS_FILE)

    task = {
        'id': str(uuid.uuid4()),
        'title': data.get('title', ''),
        'deadline': data.get('deadline', ''),
        'recurrence': data.get('recurrence', 'none'),
        'completed': False,
        'completed_at': None,
        'created_at': datetime.now().isoformat()
    }

    tasks.append(task)
    save_json(TASKS_FILE, tasks)

    return jsonify(task), 201


@app.route('/api/tasks/<task_id>', methods=['PUT'])
def update_task(task_id):
    """Update a task."""
    data = request.json
    tasks = load_json(TASKS_FILE)

    for i, task in enumerate(tasks):
        if task['id'] == task_id:
            # Handle completion status
            if 'completed' in data:
                tasks[i]['completed'] = data['completed']
                if data['completed']:
                    tasks[i]['completed_at'] = datetime.now().isoformat()
                else:
                    tasks[i]['completed_at'] = None

            # Update other fields
            if 'title' in data:
                tasks[i]['title'] = data['title']
            if 'deadline' in data:
                tasks[i]['deadline'] = data['deadline']
            if 'recurrence' in data:
                tasks[i]['recurrence'] = data['recurrence']

            tasks[i]['updated_at'] = datetime.now().isoformat()
            save_json(TASKS_FILE, tasks)
            return jsonify(tasks[i])

    return jsonify({'error': 'Task not found'}), 404


@app.route('/api/tasks/<task_id>', methods=['DELETE'])
def delete_task(task_id):
    """Delete a task."""
    tasks = load_json(TASKS_FILE)
    tasks = [t for t in tasks if t['id'] != task_id]
    save_json(TASKS_FILE, tasks)
    return jsonify({'success': True})


# Settings API endpoints
@app.route('/api/settings', methods=['GET'])
def get_settings():
    """Get application settings."""
    settings = load_settings()
    return jsonify(settings)


@app.route('/api/settings', methods=['PUT'])
def update_settings():
    """Update application settings."""
    data = request.json
    settings = load_settings()

    if 'primaryCity' in data:
        settings['primaryCity'] = data['primaryCity']

    save_json(SETTINGS_FILE, settings)
    return jsonify(settings)


# Geocoding API endpoint
@app.route('/api/geocode', methods=['GET'])
def geocode_city():
    """Geocode a city name to coordinates using Open-Meteo geocoding API."""
    city = request.args.get('city', '')
    if not city:
        return jsonify({'error': 'City name required'}), 400

    try:
        url = f"https://geocoding-api.open-meteo.com/v1/search?name={city}&count=5&language=en&format=json"
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        data = response.json()

        results = []
        for result in data.get('results', []):
            results.append({
                'name': result.get('name'),
                'country': result.get('country', ''),
                'admin1': result.get('admin1', ''),  # State/Province
                'lat': result.get('latitude'),
                'lon': result.get('longitude')
            })

        return jsonify({'results': results})

    except requests.RequestException as e:
        return jsonify({'error': str(e)}), 500


# Weather API endpoint
@app.route('/api/weather', methods=['GET'])
def get_weather():
    """Get 7-day weather forecast from Open-Meteo API."""
    # Get default coordinates from settings
    settings = load_settings()
    primary_city = settings.get('primaryCity', DEFAULT_SETTINGS['primaryCity'])
    default_lat = str(primary_city.get('lat', 40.7128))
    default_lon = str(primary_city.get('lon', -74.006))

    lat = request.args.get('lat', default_lat)
    lon = request.args.get('lon', default_lon)

    # Check cache
    now = datetime.now()
    if (weather_cache['data'] and weather_cache['timestamp'] and
        (now - weather_cache['timestamp']).seconds < weather_cache['cache_duration']):
        return jsonify(weather_cache['data'])

    try:
        url = (
            f"https://api.open-meteo.com/v1/forecast?"
            f"latitude={lat}&longitude={lon}"
            f"&daily=temperature_2m_max,temperature_2m_min,weathercode"
            f"&temperature_unit=fahrenheit"
            f"&timezone=auto"
        )
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        data = response.json()

        # Format the response
        forecast = []
        daily = data.get('daily', {})
        dates = daily.get('time', [])
        temps_max = daily.get('temperature_2m_max', [])
        temps_min = daily.get('temperature_2m_min', [])
        weather_codes = daily.get('weathercode', [])

        for i in range(len(dates)):
            forecast.append({
                'date': dates[i],
                'temp_max': temps_max[i] if i < len(temps_max) else None,
                'temp_min': temps_min[i] if i < len(temps_min) else None,
                'weather_code': weather_codes[i] if i < len(weather_codes) else None
            })

        result = {'forecast': forecast, 'unit': data.get('daily_units', {}).get('temperature_2m_max', '°C')}

        # Update cache
        weather_cache['data'] = result
        weather_cache['timestamp'] = now

        return jsonify(result)

    except requests.RequestException as e:
        return jsonify({'error': str(e)}), 500


# Summary API endpoints
@app.route('/api/summary/monthly', methods=['GET'])
def get_monthly_summary():
    """Get monthly summary of events and tasks."""
    year = int(request.args.get('year', datetime.now().year))
    month = int(request.args.get('month', datetime.now().month))

    # Get date range for the month
    start_date = f"{year}-{month:02d}-01"
    if month == 12:
        end_date = f"{year + 1}-01-01"
    else:
        end_date = f"{year}-{month + 1:02d}-01"

    events = load_json(EVENTS_FILE)
    tasks = load_json(TASKS_FILE)

    # Filter events for the month
    month_events = [e for e in events if start_date <= e['date'] < end_date]

    # Count task completions (based on completed_at timestamp)
    tasks_completed = 0
    tasks_total = len(tasks)
    for task in tasks:
        if task.get('completed_at'):
            completed_date = task['completed_at'][:10]
            if start_date <= completed_date < end_date:
                tasks_completed += 1

    completion_rate = (tasks_completed / tasks_total * 100) if tasks_total > 0 else 0

    return jsonify({
        'year': year,
        'month': month,
        'events_count': len(month_events),
        'tasks_completed': tasks_completed,
        'tasks_total': tasks_total,
        'completion_rate': round(completion_rate, 1)
    })


@app.route('/api/summary/annual', methods=['GET'])
def get_annual_summary():
    """Get annual summary aggregated by month."""
    year = int(request.args.get('year', datetime.now().year))

    events = load_json(EVENTS_FILE)
    tasks = load_json(TASKS_FILE)

    monthly_data = []

    for month in range(1, 13):
        start_date = f"{year}-{month:02d}-01"
        if month == 12:
            end_date = f"{year + 1}-01-01"
        else:
            end_date = f"{year}-{month + 1:02d}-01"

        month_events = [e for e in events if start_date <= e['date'] < end_date]

        tasks_completed = 0
        for task in tasks:
            if task.get('completed_at'):
                completed_date = task['completed_at'][:10]
                if start_date <= completed_date < end_date:
                    tasks_completed += 1

        monthly_data.append({
            'month': month,
            'events_count': len(month_events),
            'tasks_completed': tasks_completed
        })

    total_events = sum(m['events_count'] for m in monthly_data)
    total_tasks_completed = sum(m['tasks_completed'] for m in monthly_data)

    return jsonify({
        'year': year,
        'monthly_data': monthly_data,
        'total_events': total_events,
        'total_tasks_completed': total_tasks_completed
    })


if __name__ == '__main__':
    # Ensure data directory exists
    os.makedirs(DATA_DIR, exist_ok=True)

    # Initialize empty JSON files if they don't exist
    for filepath in [EVENTS_FILE, TASKS_FILE]:
        if not os.path.exists(filepath):
            save_json(filepath, [])

    # Initialize settings file if it doesn't exist
    if not os.path.exists(SETTINGS_FILE):
        save_json(SETTINGS_FILE, DEFAULT_SETTINGS)

    app.run(host='0.0.0.0', port=5000, debug=True)
