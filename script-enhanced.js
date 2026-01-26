// IndexedDB setup for robust database storage
class HabitDatabase {
    constructor() {
        this.dbName = 'HabitTrackerDB';
        this.dbVersion = 1;
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };
            
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                
                if (!db.objectStoreNames.contains('habits')) {
                    const habitStore = db.createObjectStore('habits', { keyPath: 'id' });
                    habitStore.createIndex('category', 'category', { unique: false });
                    habitStore.createIndex('createdAt', 'createdAt', { unique: false });
                }
                
                if (!db.objectStoreNames.contains('completions')) {
                    const completionStore = db.createObjectStore('completions', { keyPath: 'id', autoIncrement: true });
                    completionStore.createIndex('habitId', 'habitId', { unique: false });
                    completionStore.createIndex('date', 'date', { unique: false });
                }
            };
        });
    }

    async saveHabits(habits) {
        const transaction = this.db.transaction(['habits'], 'readwrite');
        const store = transaction.objectStore('habits');
        
        for (const habit of habits) {
            store.put(habit);
        }
        
        return new Promise((resolve, reject) => {
            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error);
        });
    }

    async loadHabits() {
        const transaction = this.db.transaction(['habits'], 'readonly');
        const store = transaction.objectStore('habits');
        
        return new Promise((resolve, reject) => {
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
        });
    }

    async saveCompletion(habitId, date) {
        const transaction = this.db.transaction(['completions'], 'readwrite');
        const store = transaction.objectStore('completions');
        
        const completion = {
            habitId: habitId,
            date: date,
            timestamp: new Date().toISOString()
        };
        
        return new Promise((resolve, reject) => {
            const request = store.add(completion);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getCompletions(habitId, startDate, endDate) {
        const transaction = this.db.transaction(['completions'], 'readonly');
        const store = transaction.objectStore('completions');
        const index = store.index('habitId');
        
        return new Promise((resolve, reject) => {
            const request = index.getAll(habitId);
            request.onsuccess = () => {
                const completions = request.result || [];
                const filtered = completions.filter(c => {
                    const date = new Date(c.date);
                    return date >= startDate && date <= endDate;
                });
                resolve(filtered);
            };
            request.onerror = () => reject(request.error);
        });
    }
}

// Enhanced Habit Tracker with multiple views and analytics
class HabitTracker {
    constructor() {
        this.database = new HabitDatabase();
        this.habits = [];
        this.currentView = 'daily';
        this.currentWeekOffset = 0;
        this.currentMonthOffset = 0;
        this.charts = {};
        this.init();
    }

    async init() {
        try {
            await this.database.init();
            this.habits = await this.database.loadHabits();
            this.renderHabits();
            this.updateStatistics();
            this.setupEventListeners();
            this.renderWeeklyView();
            this.renderMonthlyView();
        } catch (error) {
            console.error('Database initialization failed:', error);
            // Fallback to localStorage
            this.habits = this.loadHabitsFromStorage();
        }
    }

    setupEventListeners() {
        const habitInput = document.getElementById('habitInput');
        habitInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                addHabit();
            }
        });
    }

    loadHabitsFromStorage() {
        const stored = localStorage.getItem('habits');
        return stored ? JSON.parse(stored) : [];
    }

    async saveHabits() {
        try {
            await this.database.saveHabits(this.habits);
        } catch (error) {
            console.error('Database save failed:', error);
            // Fallback to localStorage
            localStorage.setItem('habits', JSON.stringify(this.habits));
        }
        
        // Sync to MongoDB if available
        if (typeof mongoDBSync !== 'undefined' && mongoDBSync.userId) {
            mongoDBSync.syncAllData();
        }
    }

    async addHabit(name, category) {
        const habit = {
            id: Date.now(),
            name: name,
            category: category,
            createdAt: new Date().toISOString(),
            completedDates: [],
            streak: 0,
            isActive: true
        };
        
        this.habits.push(habit);
        await this.saveHabits();
        this.renderHabits();
        this.updateStatistics();
        this.renderWeeklyView();
        this.renderMonthlyView();
        return habit;
    }

    async toggleHabit(habitId) {
        const habit = this.habits.find(h => h.id === habitId);
        if (!habit) return;

        const today = new Date().toDateString();
        const index = habit.completedDates.indexOf(today);
        
        if (index > -1) {
            habit.completedDates.splice(index, 1);
        } else {
            habit.completedDates.push(today);
            await this.database.saveCompletion(habitId, today);
            this.updateStreak(habit);
        }
        
        await this.saveHabits();
        this.renderHabits();
        this.updateStatistics();
        this.renderWeeklyView();
        this.renderMonthlyView();
    }

    updateStreak(habit) {
        const dates = habit.completedDates.sort((a, b) => new Date(b) - new Date(a));
        let streak = 0;
        let currentDate = new Date();
        
        for (let i = 0; i < dates.length; i++) {
            const checkDate = new Date(dates[i]);
            const diffDays = Math.floor((currentDate - checkDate) / (1000 * 60 * 60 * 24));
            
            if (diffDays === streak) {
                streak++;
            } else {
                break;
            }
        }
        
        habit.streak = streak;
    }

    async deleteHabit(habitId) {
        this.habits = this.habits.filter(h => h.id !== habitId);
        await this.saveHabits();
        this.renderHabits();
        this.updateStatistics();
        this.renderWeeklyView();
        this.renderMonthlyView();
    }

    getCategoryIcon(category) {
        const icons = {
            health: '🏃',
            learning: '📚',
            productivity: '💼',
            personal: '🌟',
            other: '📌'
        };
        return icons[category] || '📌';
    }

    getCategoryColor(category) {
        const colors = {
            health: 'bg-green-100 text-green-800',
            learning: 'bg-blue-100 text-blue-800',
            productivity: 'bg-yellow-100 text-yellow-800',
            personal: 'bg-purple-100 text-purple-800',
            other: 'bg-gray-100 text-gray-800'
        };
        return colors[category] || 'bg-gray-100 text-gray-800';
    }

    renderHabits() {
        const habitsList = document.getElementById('habitsList');
        const emptyState = document.getElementById('emptyState');
        
        if (this.habits.length === 0) {
            habitsList.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }
        
        emptyState.style.display = 'none';
        
        habitsList.innerHTML = this.habits.map(habit => {
            const today = new Date().toDateString();
            const isCompletedToday = habit.completedDates.includes(today);
            const categoryIcon = this.getCategoryIcon(habit.category);
            const categoryColor = this.getCategoryColor(habit.category);
            
            return `
                <div class="habit-item bg-gray-50 rounded-lg p-4 flex items-center justify-between hover:shadow-md">
                    <div class="flex items-center space-x-3 flex-1">
                        <input 
                            type="checkbox" 
                            ${isCompletedToday ? 'checked' : ''} 
                            onchange="tracker.toggleHabit(${habit.id})"
                            class="checkbox-custom w-5 h-5 text-purple-600 rounded focus:ring-purple-500"
                        >
                        <div class="flex-1">
                            <h3 class="font-medium text-gray-800 ${isCompletedToday ? 'line-through opacity-60' : ''}">
                                ${habit.name}
                            </h3>
                            <div class="flex items-center space-x-2 mt-1">
                                <span class="category-icon">${categoryIcon}</span>
                                <span class="text-xs px-2 py-1 rounded-full ${categoryColor}">
                                    ${habit.category}
                                </span>
                                ${habit.streak > 0 ? `
                                    <span class="streak-badge text-xs px-2 py-1 bg-orange-100 text-orange-800 rounded-full">
                                        🔥 ${habit.streak} day streak
                                    </span>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                    <button 
                        onclick="tracker.deleteHabit(${habit.id})" 
                        class="delete-btn text-red-500 hover:text-red-700 ml-3"
                    >
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
        }).join('');
    }

    updateStatistics() {
        const today = new Date().toDateString();
        const completedToday = this.habits.filter(h => h.completedDates.includes(today)).length;
        const totalHabits = this.habits.length;
        const currentStreak = this.calculateCurrentStreak();
        
        document.getElementById('totalHabits').textContent = totalHabits;
        document.getElementById('completedToday').textContent = completedToday;
        document.getElementById('currentStreak').textContent = currentStreak;
    }

    calculateCurrentStreak() {
        if (this.habits.length === 0) return 0;
        
        const today = new Date();
        let streak = 0;
        
        for (let i = 0; i < 365; i++) {
            const checkDate = new Date(today);
            checkDate.setDate(checkDate.getDate() - i);
            const dateString = checkDate.toDateString();
            
            const allCompletedOnDay = this.habits.every(habit => 
                habit.completedDates.includes(dateString)
            );
            
            if (allCompletedOnDay) {
                streak++;
            } else if (i > 0) {
                break;
            }
        }
        
        return streak;
    }

    // Weekly View Methods
    renderWeeklyView() {
        const weeklyCalendar = document.getElementById('weeklyCalendar');
        const weekRange = document.getElementById('weekRange');
        
        if (!weeklyCalendar) return;
        
        const today = new Date();
        const currentWeekStart = new Date(today);
        currentWeekStart.setDate(today.getDate() - today.getDay() + (this.currentWeekOffset * 7));
        
        const weekEnd = new Date(currentWeekStart);
        weekEnd.setDate(currentWeekStart.getDate() + 6);
        
        weekRange.textContent = `${currentWeekStart.toLocaleDateString()} - ${weekEnd.toLocaleDateString()}`;
        
        let html = '<div class="font-semibold text-gray-600">Habit</div>';
        
        for (let i = 0; i < 7; i++) {
            const date = new Date(currentWeekStart);
            date.setDate(currentWeekStart.getDate() + i);
            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
            const isToday = date.toDateString() === today.toDateString();
            
            html += `<div class="text-center font-medium ${isToday ? 'bg-purple-100 rounded' : ''}">${dayName}<br>${date.getDate()}</div>`;
        }
        
        this.habits.forEach(habit => {
            const categoryIcon = this.getCategoryIcon(habit.category);
            html += `<div class="flex items-center space-x-2"><span>${categoryIcon}</span><span class="text-sm">${habit.name}</span></div>`;
            
            for (let i = 0; i < 7; i++) {
                const date = new Date(currentWeekStart);
                date.setDate(currentWeekStart.getDate() + i);
                const dateString = date.toDateString();
                const isCompleted = habit.completedDates.includes(dateString);
                const isToday = date.toDateString() === today.toDateString();
                
                html += `
                    <div class="text-center">
                        <button 
                            onclick="tracker.toggleHabitDate(${habit.id}, '${dateString}')" 
                            class="w-8 h-8 rounded-full ${isCompleted ? 'bg-green-500 text-white' : 'bg-gray-200'} ${isToday ? 'ring-2 ring-purple-500' : ''} hover:opacity-80 transition-all"
                        >
                            ${isCompleted ? '✓' : ''}
                        </button>
                    </div>
                `;
            }
        });
        
        weeklyCalendar.innerHTML = html;
    }

    async toggleHabitDate(habitId, dateString) {
        const habit = this.habits.find(h => h.id === habitId);
        if (!habit) return;

        const index = habit.completedDates.indexOf(dateString);
        
        if (index > -1) {
            habit.completedDates.splice(index, 1);
        } else {
            habit.completedDates.push(dateString);
            await this.database.saveCompletion(habitId, dateString);
            this.updateStreak(habit);
        }
        
        await this.saveHabits();
        this.renderHabits();
        this.updateStatistics();
        this.renderWeeklyView();
        this.renderMonthlyView();
    }

    // Monthly View Methods
    renderMonthlyView() {
        const monthlyCalendar = document.getElementById('monthlyCalendar');
        const currentMonth = document.getElementById('currentMonth');
        
        if (!monthlyCalendar) return;
        
        const today = new Date();
        const displayMonth = new Date(today.getFullYear(), today.getMonth() + this.currentMonthOffset, 1);
        
        currentMonth.textContent = displayMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        
        const firstDay = new Date(displayMonth.getFullYear(), displayMonth.getMonth(), 1);
        const lastDay = new Date(displayMonth.getFullYear(), displayMonth.getMonth() + 1, 0);
        const startDate = new Date(firstDay);
        startDate.setDate(startDate.getDate() - firstDay.getDay());
        
        let html = '';
        
        // Day headers
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        dayNames.forEach(day => {
            html += `<div class="text-center font-semibold text-gray-600">${day}</div>`;
        });
        
        // Calendar days
        for (let i = 0; i < 42; i++) {
            const currentDate = new Date(startDate);
            currentDate.setDate(startDate.getDate() + i);
            
            const isCurrentMonth = currentDate.getMonth() === displayMonth.getMonth();
            const isToday = currentDate.toDateString() === today.toDateString();
            const dateString = currentDate.toDateString();
            
            const completedCount = this.habits.filter(h => h.completedDates.includes(dateString)).length;
            const totalCount = this.habits.length;
            const completionRate = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;
            
            let bgColor = 'bg-gray-50';
            if (isCurrentMonth) {
                if (completionRate === 100) {
                    bgColor = 'bg-green-100';
                } else if (completionRate > 0) {
                    bgColor = 'bg-yellow-100';
                }
            }
            
            html += `
                <div class="border rounded p-2 min-h-[60px] ${bgColor} ${isToday ? 'ring-2 ring-purple-500' : ''} ${!isCurrentMonth ? 'opacity-50' : ''}">
                    <div class="text-sm font-medium">${currentDate.getDate()}</div>
                    ${totalCount > 0 ? `
                        <div class="text-xs mt-1">
                            <div class="text-green-600">${completedCount}/${totalCount}</div>
                            <div class="w-full bg-gray-200 rounded-full h-1 mt-1">
                                <div class="bg-green-500 h-1 rounded-full" style="width: ${completionRate}%"></div>
                            </div>
                        </div>
                    ` : ''}
                </div>
            `;
        }
        
        monthlyCalendar.innerHTML = html;
    }

    // Analytics View Methods
    renderAnalytics() {
        this.updateAnalyticsSummary();
        this.renderTrendChart();
        this.renderPerformanceChart();
        this.renderHeatMapChart();
        this.renderDayOfWeekChart();
        this.renderCategoryChart();
        this.renderCategorySuccessChart();
        this.renderCategoryTrendChart();
        this.renderStreakAnalysisChart();
        this.renderPredictionChart();
        this.generateInsights();
    }

    updateAnalyticsSummary() {
        const period = this.getCurrentPeriod();
        const analytics = this.calculateAnalytics(period);
        
        document.getElementById('overallCompletion').textContent = `${analytics.overallCompletion}%`;
        document.getElementById('bestDay').textContent = analytics.bestDay;
        document.getElementById('totalCompletions').textContent = analytics.totalCompletions;
        document.getElementById('avgDailyRate').textContent = `${analytics.avgDailyRate}%`;
    }

    renderCategoryChart() {
        const ctx = document.getElementById('categoryChart');
        if (!ctx) return;

        const categories = ['health', 'learning', 'productivity', 'personal', 'other'];
        const categoryData = {};
        
        categories.forEach(cat => {
            const categoryHabits = this.habits.filter(h => h.category === cat);
            const totalCompletions = categoryHabits.reduce((sum, habit) => sum + habit.completedDates.length, 0);
            categoryData[cat] = totalCompletions;
        });

        if (this.charts.category) {
            this.charts.category.destroy();
        }

        this.charts.category = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: categories.map(c => c.charAt(0).toUpperCase() + c.slice(1)),
                datasets: [{
                    data: Object.values(categoryData),
                    backgroundColor: [
                        'rgba(34, 197, 94, 0.8)',
                        'rgba(59, 130, 246, 0.8)',
                        'rgba(250, 204, 21, 0.8)',
                        'rgba(147, 51, 234, 0.8)',
                        'rgba(156, 163, 175, 0.8)'
                    ]
                }]
            },
            options: {
                responsive: true
            }
        });
    }

    updateAnalyticsPeriod(period) {
        // Update button styles
        document.querySelectorAll('.period-btn').forEach(btn => {
            btn.classList.remove('bg-purple-600', 'text-white');
            btn.classList.add('bg-gray-200', 'text-gray-700');
        });
        
        event.target.classList.remove('bg-gray-200', 'text-gray-700');
        event.target.classList.add('bg-purple-600', 'text-white');
        
        // Update period and refresh analytics
        switch(period) {
            case '7days':
                this.currentPeriod = 7;
                break;
            case '30days':
                this.currentPeriod = 30;
                break;
            case '90days':
                this.currentPeriod = 90;
                break;
            case 'all':
                this.currentPeriod = this.getAllTimeDays();
                break;
        }
        
        this.renderAnalytics();
    }

    getAllTimeDays() {
        if (this.habits.length === 0) return 30;
        
        const oldestDate = this.habits.reduce((oldest, habit) => {
            const habitDate = new Date(habit.createdAt);
            return habitDate < oldest ? habitDate : oldest;
        }, new Date());
        
        const today = new Date();
        return Math.floor((today - oldestDate) / (1000 * 60 * 60 * 24)) + 1;
    }

    getCurrentPeriod() {
        return this.currentPeriod || 30;
    }

    calculateAnalytics(days) {
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(endDate.getDate() - days);
        
        let totalCompletions = 0;
        let totalPossible = 0;
        const dayCompletions = {};
        const dayOfWeekData = {};
        
        for (let i = 0; i < days; i++) {
            const currentDate = new Date(startDate);
            currentDate.setDate(startDate.getDate() + i);
            const dateString = currentDate.toDateString();
            const dayOfWeek = currentDate.toLocaleDateString('en-US', { weekday: 'short' });
            
            const completedCount = this.habits.filter(h => h.completedDates.includes(dateString)).length;
            const possibleCount = this.habits.length;
            
            totalCompletions += completedCount;
            totalPossible += possibleCount;
            
            dayCompletions[dateString] = completedCount;
            
            if (!dayOfWeekData[dayOfWeek]) {
                dayOfWeekData[dayOfWeek] = { completed: 0, possible: 0 };
            }
            dayOfWeekData[dayOfWeek].completed += completedCount;
            dayOfWeekData[dayOfWeek].possible += possibleCount;
        }
        
        // Find best day
        let bestDay = '-';
        let bestCompletionRate = 0;
        for (const [day, data] of Object.entries(dayOfWeekData)) {
            const rate = data.possible > 0 ? (data.completed / data.possible) * 100 : 0;
            if (rate > bestCompletionRate) {
                bestCompletionRate = rate;
                bestDay = day;
            }
        }
        
        const overallCompletion = totalPossible > 0 ? Math.round((totalCompletions / totalPossible) * 100) : 0;
        const avgDailyRate = days > 0 ? Math.round((totalCompletions / days) / this.habits.length * 100) : 0;
        
        return {
            overallCompletion,
            bestDay,
            totalCompletions,
            avgDailyRate,
            dayCompletions,
            dayOfWeekData
        };
    }

    renderTrendChart() {
        const ctx = document.getElementById('trendChart');
        if (!ctx) return;

        const days = this.getCurrentPeriod();
        const labels = [];
        const completionRates = [];
        const movingAverage = [];
        
        for (let i = days - 1; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateString = date.toDateString();
            
            labels.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
            
            const completedCount = this.habits.filter(h => h.completedDates.includes(dateString)).length;
            const completionRate = this.habits.length > 0 ? (completedCount / this.habits.length) * 100 : 0;
            completionRates.push(completionRate);
            
            // Calculate 7-day moving average
            if (completionRates.length >= 7) {
                const last7 = completionRates.slice(-7);
                const avg = last7.reduce((a, b) => a + b, 0) / 7;
                movingAverage.push(avg);
            } else {
                movingAverage.push(null);
            }
        }

        if (this.charts.trend) {
            this.charts.trend.destroy();
        }

        this.charts.trend = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Daily Completion %',
                    data: completionRates,
                    borderColor: 'rgb(147, 51, 234)',
                    backgroundColor: 'rgba(147, 51, 234, 0.1)',
                    tension: 0.4
                }, {
                    label: '7-Day Average',
                    data: movingAverage,
                    borderColor: 'rgb(251, 146, 60)',
                    backgroundColor: 'rgba(251, 146, 60, 0.1)',
                    tension: 0.4,
                    borderDash: [5, 5]
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100
                    }
                }
            }
        });
    }

    renderPerformanceChart() {
        const ctx = document.getElementById('performanceChart');
        if (!ctx) return;

        const habitNames = this.habits.map(h => h.name.length > 15 ? h.name.substring(0, 15) + '...' : h.name);
        const completionRates = [];
        const streaks = [];
        
        this.habits.forEach(habit => {
            const days = this.getCurrentPeriod();
            let completedCount = 0;
            
            for (let i = 0; i < days; i++) {
                const date = new Date();
                date.setDate(date.getDate() - i);
                const dateString = date.toDateString();
                
                if (habit.completedDates.includes(dateString)) {
                    completedCount++;
                }
            }
            
            const completionRate = (completedCount / days) * 100;
            completionRates.push(completionRate);
            streaks.push(habit.streak);
        });

        if (this.charts.performance) {
            this.charts.performance.destroy();
        }

        this.charts.performance = new Chart(ctx, {
            type: 'radar',
            data: {
                labels: habitNames,
                datasets: [{
                    label: 'Completion Rate %',
                    data: completionRates,
                    borderColor: 'rgb(34, 197, 94)',
                    backgroundColor: 'rgba(34, 197, 94, 0.2)',
                    pointBackgroundColor: 'rgb(34, 197, 94)',
                    pointBorderColor: '#fff',
                    pointHoverBackgroundColor: '#fff',
                    pointHoverBorderColor: 'rgb(34, 197, 94)'
                }]
            },
            options: {
                responsive: true,
                scales: {
                    r: {
                        beginAtZero: true,
                        max: 100
                    }
                }
            }
        });
    }

    renderHeatMapChart() {
        const ctx = document.getElementById('heatMapChart');
        if (!ctx) return;

        const weeks = 4;
        const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const heatMapData = [];
        
        for (let week = weeks - 1; week >= 0; week--) {
            for (let day = 0; day < 7; day++) {
                const date = new Date();
                date.setDate(date.getDate() - (week * 7 + (6 - day)));
                const dateString = date.toDateString();
                
                const completedCount = this.habits.filter(h => h.completedDates.includes(dateString)).length;
                const completionRate = this.habits.length > 0 ? (completedCount / this.habits.length) : 0;
                
                heatMapData.push({
                    x: day,
                    y: weeks - 1 - week,
                    v: completionRate
                });
            }
        }

        if (this.charts.heatMap) {
            this.charts.heatMap.destroy();
        }

        this.charts.heatMap = new Chart(ctx, {
            type: 'bubble',
            data: {
                datasets: [{
                    label: 'Completion Rate',
                    data: heatMapData,
                    backgroundColor: heatMapData.map(d => {
                        const intensity = d.v;
                        if (intensity >= 0.8) return 'rgba(34, 197, 94, 0.8)';
                        if (intensity >= 0.6) return 'rgba(251, 146, 60, 0.8)';
                        if (intensity >= 0.4) return 'rgba(250, 204, 21, 0.8)';
                        if (intensity >= 0.2) return 'rgba(156, 163, 175, 0.8)';
                        return 'rgba(239, 68, 68, 0.8)';
                    })
                }]
            },
            options: {
                responsive: true,
                scales: {
                    x: {
                        type: 'category',
                        labels: daysOfWeek,
                        title: {
                            display: true,
                            text: 'Day of Week'
                        }
                    },
                    y: {
                        type: 'category',
                        labels: ['Week 4', 'Week 3', 'Week 2', 'Week 1'],
                        title: {
                            display: true,
                            text: 'Week'
                        }
                    }
                }
            }
        });
    }

    renderDayOfWeekChart() {
        const ctx = document.getElementById('dayOfWeekChart');
        if (!ctx) return;

        const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const completionRates = [];
        
        daysOfWeek.forEach(day => {
            const dayShort = day.substring(0, 3);
            let totalCompleted = 0;
            let totalPossible = 0;
            
            this.habits.forEach(habit => {
                habit.completedDates.forEach(dateString => {
                    const date = new Date(dateString);
                    if (date.toLocaleDateString('en-US', { weekday: 'long' }) === day) {
                        totalCompleted++;
                    }
                });
                totalPossible++;
            });
            
            const rate = totalPossible > 0 ? (totalCompleted / totalPossible) * 100 : 0;
            completionRates.push(rate);
        });

        if (this.charts.dayOfWeek) {
            this.charts.dayOfWeek.destroy();
        }

        this.charts.dayOfWeek = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: daysOfWeek.map(d => d.substring(0, 3)),
                datasets: [{
                    label: 'Completion Rate %',
                    data: completionRates,
                    backgroundColor: [
                        'rgba(239, 68, 68, 0.8)',
                        'rgba(34, 197, 94, 0.8)',
                        'rgba(34, 197, 94, 0.8)',
                        'rgba(34, 197, 94, 0.8)',
                        'rgba(34, 197, 94, 0.8)',
                        'rgba(251, 146, 60, 0.8)',
                        'rgba(156, 163, 175, 0.8)'
                    ]
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100
                    }
                }
            }
        });
    }

    renderCategorySuccessChart() {
        const ctx = document.getElementById('categorySuccessChart');
        if (!ctx) return;

        const categories = ['health', 'learning', 'productivity', 'personal', 'other'];
        const successRates = [];
        
        categories.forEach(category => {
            const categoryHabits = this.habits.filter(h => h.category === category);
            let totalCompletions = 0;
            let totalPossible = 0;
            
            categoryHabits.forEach(habit => {
                totalCompletions += habit.completedDates.length;
                totalPossible += this.getCurrentPeriod(); // days since creation or current period
            });
            
            const successRate = totalPossible > 0 ? (totalCompletions / totalPossible) * 100 : 0;
            successRates.push(successRate);
        });

        if (this.charts.categorySuccess) {
            this.charts.categorySuccess.destroy();
        }

        this.charts.categorySuccess = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: categories.map(c => c.charAt(0).toUpperCase() + c.slice(1)),
                datasets: [{
                    label: 'Success Rate %',
                    data: successRates,
                    backgroundColor: [
                        'rgba(34, 197, 94, 0.8)',
                        'rgba(59, 130, 246, 0.8)',
                        'rgba(250, 204, 21, 0.8)',
                        'rgba(147, 51, 234, 0.8)',
                        'rgba(156, 163, 175, 0.8)'
                    ]
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100
                    }
                }
            }
        });
    }

    renderCategoryTrendChart() {
        const ctx = document.getElementById('categoryTrendChart');
        if (!ctx) return;

        const categories = ['health', 'learning', 'productivity', 'personal', 'other'];
        const days = 7;
        const labels = [];
        
        for (let i = days - 1; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            labels.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
        }
        
        const datasets = categories.map((category, index) => {
            const data = [];
            const colors = [
                'rgb(34, 197, 94)',
                'rgb(59, 130, 246)',
                'rgb(250, 204, 21)',
                'rgb(147, 51, 234)',
                'rgb(156, 163, 175)'
            ];
            
            for (let i = days - 1; i >= 0; i--) {
                const date = new Date();
                date.setDate(date.getDate() - i);
                const dateString = date.toDateString();
                
                const categoryHabits = this.habits.filter(h => h.category === category);
                const completedCount = categoryHabits.filter(h => h.completedDates.includes(dateString)).length;
                const totalCount = categoryHabits.length;
                const rate = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;
                data.push(rate);
            }
            
            return {
                label: category.charAt(0).toUpperCase() + category.slice(1),
                data: data,
                borderColor: colors[index],
                backgroundColor: colors[index].replace('rgb', 'rgba').replace(')', ', 0.1)'),
                tension: 0.4
            };
        });

        if (this.charts.categoryTrend) {
            this.charts.categoryTrend.destroy();
        }

        this.charts.categoryTrend = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: datasets
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100
                    }
                }
            }
        });
    }

    renderStreakAnalysisChart() {
        const ctx = document.getElementById('streakAnalysisChart');
        if (!ctx) return;

        const habitNames = this.habits.map(h => h.name.length > 12 ? h.name.substring(0, 12) + '...' : h.name);
        const currentStreaks = this.habits.map(h => h.streak);
        const longestStreaks = this.habits.map(h => this.calculateLongestStreak(h));

        if (this.charts.streakAnalysis) {
            this.charts.streakAnalysis.destroy();
        }

        this.charts.streakAnalysis = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: habitNames,
                datasets: [{
                    label: 'Current Streak',
                    data: currentStreaks,
                    backgroundColor: 'rgba(251, 146, 60, 0.8)'
                }, {
                    label: 'Longest Streak',
                    data: longestStreaks,
                    backgroundColor: 'rgba(147, 51, 234, 0.8)'
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    }

    calculateLongestStreak(habit) {
        if (habit.completedDates.length === 0) return 0;
        
        const dates = habit.completedDates.map(d => new Date(d)).sort((a, b) => a - b);
        let longestStreak = 1;
        let currentStreak = 1;
        
        for (let i = 1; i < dates.length; i++) {
            const diffDays = Math.floor((dates[i] - dates[i-1]) / (1000 * 60 * 60 * 24));
            if (diffDays === 1) {
                currentStreak++;
                longestStreak = Math.max(longestStreak, currentStreak);
            } else {
                currentStreak = 1;
            }
        }
        
        return longestStreak;
    }

    renderPredictionChart() {
        const ctx = document.getElementById('predictionChart');
        if (!ctx) return;

        const days = 30;
        const historicalData = [];
        const predictedData = [];
        const labels = [];
        
        // Historical data (last 30 days)
        for (let i = 29; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateString = date.toDateString();
            
            labels.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
            
            const completedCount = this.habits.filter(h => h.completedDates.includes(dateString)).length;
            historicalData.push(completedCount);
        }
        
        // Simple prediction based on average and trend
        const avgCompletion = historicalData.reduce((a, b) => a + b, 0) / historicalData.length;
        const recentTrend = this.calculateTrend(historicalData.slice(-7));
        
        for (let i = 0; i < 7; i++) {
            const prediction = Math.max(0, avgCompletion + (recentTrend * i));
            predictedData.push(Math.round(prediction));
        }

        if (this.charts.prediction) {
            this.charts.prediction.destroy();
        }

        this.charts.prediction = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [...labels, ...Array(7).fill('').map((_, i) => `Day +${i + 1}`)],
                datasets: [{
                    label: 'Historical',
                    data: [...historicalData, ...Array(7).fill(null)],
                    borderColor: 'rgb(59, 130, 246)',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    tension: 0.4
                }, {
                    label: 'Predicted',
                    data: [...Array(30).fill(null), ...predictedData],
                    borderColor: 'rgb(239, 68, 68)',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    borderDash: [5, 5],
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    }

    calculateTrend(data) {
        if (data.length < 2) return 0;
        
        let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
        for (let i = 0; i < data.length; i++) {
            sumX += i;
            sumY += data[i];
            sumXY += i * data[i];
            sumX2 += i * i;
        }
        
        const n = data.length;
        const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
        return slope;
    }

    generateInsights() {
        const insights = [];
        const analytics = this.calculateAnalytics(this.getCurrentPeriod());
        
        // Best performing habit
        const bestHabit = this.habits.reduce((best, habit) => {
            const habitRate = this.getHabitCompletionRate(habit);
            const bestRate = best ? this.getHabitCompletionRate(best) : 0;
            return habitRate > bestRate ? habit : best;
        }, null);
        
        if (bestHabit) {
            insights.push(`🏆 Your best performing habit is "<strong>${bestHabit.name}</strong>" with ${Math.round(this.getHabitCompletionRate(bestHabit))}% completion rate.`);
        }
        
        // Improvement suggestion
        const worstHabit = this.habits.reduce((worst, habit) => {
            const habitRate = this.getHabitCompletionRate(habit);
            const worstRate = worst ? this.getHabitCompletionRate(worst) : 100;
            return habitRate < worstRate ? habit : worst;
        }, null);
        
        if (worstHabit && this.getHabitCompletionRate(worstHabit) < 50) {
            insights.push(`💡 Consider focusing on "<strong>${worstHabit.name}</strong>" - it has only ${Math.round(this.getHabitCompletionRate(worstHabit))}% completion rate.`);
        }
        
        // Streak insight
        const totalStreak = this.habits.reduce((sum, habit) => sum + habit.streak, 0);
        if (totalStreak > 0) {
            insights.push(`🔥 You're maintaining a total of <strong>${totalStreak}</strong> days across all habits. Keep it up!`);
        }
        
        // Day of week insight
        if (analytics.bestDay !== '-') {
            insights.push(`📅 Your most productive day is <strong>${analytics.bestDay}</strong>. Try scheduling important habits on this day.`);
        }
        
        // Overall progress
        if (analytics.overallCompletion >= 80) {
            insights.push(`⭐ Excellent! You're maintaining <strong>${analytics.overallCompletion}%</strong> overall completion rate.`);
        } else if (analytics.overallCompletion >= 60) {
            insights.push(`👍 Good progress! You're at <strong>${analytics.overallCompletion}%</strong> completion rate. Aim for consistency!`);
        } else {
            insights.push(`🎯 Room for improvement! Current completion rate is <strong>${analytics.overallCompletion}%</strong>. Focus on 1-2 key habits.`);
        }
        
        document.getElementById('insightsSummary').innerHTML = insights.join('<br><br>');
    }

    getHabitCompletionRate(habit) {
        const days = this.getCurrentPeriod();
        let completedCount = 0;
        
        for (let i = 0; i < days; i++) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateString = date.toDateString();
            
            if (habit.completedDates.includes(dateString)) {
                completedCount++;
            }
        }
        
        return (completedCount / days) * 100;
    }
}

// View switching functions
function switchView(view) {
    // Hide all views
    document.querySelectorAll('.view-content').forEach(v => v.classList.add('hidden'));
    
    // Show selected view
    document.getElementById(view + 'View').classList.remove('hidden');
    
    // Update button styles
    document.querySelectorAll('.view-btn').forEach(btn => {
        btn.classList.remove('bg-purple-600', 'text-white');
        btn.classList.add('bg-gray-200', 'text-gray-700');
    });
    
    document.getElementById(view + 'ViewBtn').classList.remove('bg-gray-200', 'text-gray-700');
    document.getElementById(view + 'ViewBtn').classList.add('bg-purple-600', 'text-white');
    
    // Render view-specific content
    if (view === 'weekly') {
        tracker.renderWeeklyView();
    } else if (view === 'monthly') {
        tracker.renderMonthlyView();
    } else if (view === 'analytics') {
        tracker.renderAnalytics();
    } else if (view === 'finance' && financeTracker) {
        financeTracker.updateFinanceSummary();
        financeTracker.renderTransactions();
        financeTracker.renderBudgetProgress();
        financeTracker.renderSavingsGoals();
        financeTracker.renderFinanceCharts();
    }
    
    tracker.currentView = view;
}

function navigateWeek(direction) {
    tracker.currentWeekOffset += direction;
    tracker.renderWeeklyView();
}

function navigateMonth(direction) {
    tracker.currentMonthOffset += direction;
    tracker.renderMonthlyView();
}

// Initialize the tracker
let tracker;

// Global function for button onclick
async function addHabit() {
    const input = document.getElementById('habitInput');
    const category = document.getElementById('categorySelect').value;
    const habitName = input.value.trim();
    
    if (habitName === '') {
        input.classList.add('border-red-500');
        setTimeout(() => {
            input.classList.remove('border-red-500');
        }, 2000);
        return;
    }
    
    await tracker.addHabit(habitName, category);
    input.value = '';
    input.focus();
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    tracker = new HabitTracker();
});
