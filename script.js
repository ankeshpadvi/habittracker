class HabitTracker {
    constructor() {
        this.habits = this.loadHabits();
        this.init();
    }

    init() {
        this.renderHabits();
        this.updateStatistics();
        this.setupEventListeners();
    }

    setupEventListeners() {
        const habitInput = document.getElementById('habitInput');
        habitInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                addHabit();
            }
        });
    }

    loadHabits() {
        const stored = localStorage.getItem('habits');
        return stored ? JSON.parse(stored) : [];
    }

    saveHabits() {
        localStorage.setItem('habits', JSON.stringify(this.habits));
    }

    addHabit(name, category) {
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
        this.saveHabits();
        this.renderHabits();
        this.updateStatistics();
        return habit;
    }

    toggleHabit(habitId) {
        const habit = this.habits.find(h => h.id === habitId);
        if (!habit) return;

        const today = new Date().toDateString();
        const index = habit.completedDates.indexOf(today);
        
        if (index > -1) {
            habit.completedDates.splice(index, 1);
        } else {
            habit.completedDates.push(today);
            this.updateStreak(habit);
        }
        
        this.saveHabits();
        this.renderHabits();
        this.updateStatistics();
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

    deleteHabit(habitId) {
        this.habits = this.habits.filter(h => h.id !== habitId);
        this.saveHabits();
        this.renderHabits();
        this.updateStatistics();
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
}

// Initialize the tracker
let tracker;

// Global function for button onclick
function addHabit() {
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
    
    tracker.addHabit(habitName, category);
    input.value = '';
    input.focus();
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    tracker = new HabitTracker();
});
