// Finance Tracker Module
class FinanceTracker {
    constructor() {
        this.transactions = [];
        this.budgets = {};
        this.savingsGoals = [];
        this.charts = {};
        this.init();
    }

    async init() {
        await this.loadFinanceData();
        this.setupEventListeners();
        this.updateFinanceSummary();
        this.renderTransactions();
        this.renderBudgetProgress();
        this.renderSavingsGoals();
        this.renderFinanceCharts();
    }

    setupEventListeners() {
        // Transaction amount input validation
        document.getElementById('transactionAmount').addEventListener('input', (e) => {
            if (e.target.value < 0) e.target.value = 0;
        });

        // Enter key support for transaction form
        ['transactionAmount', 'transactionDescription'].forEach(id => {
            document.getElementById(id).addEventListener('keypress', (e) => {
                if (e.key === 'Enter') addTransaction();
            });
        });
    }

    async loadFinanceData() {
        // Load transactions
        const storedTransactions = localStorage.getItem('financeTransactions');
        this.transactions = storedTransactions ? JSON.parse(storedTransactions) : [];

        // Load budgets
        const storedBudgets = localStorage.getItem('financeBudgets');
        this.budgets = storedBudgets ? JSON.parse(storedBudgets) : {
            food: 5000,
            transport: 2000,
            utilities: 3000,
            entertainment: 2000
        };

        // Load savings goals
        const storedGoals = localStorage.getItem('financeGoals');
        this.savingsGoals = storedGoals ? JSON.parse(storedGoals) : [];

        // Populate budget inputs
        Object.keys(this.budgets).forEach(category => {
            const input = document.getElementById(`budget-${category}`);
            if (input) input.value = this.budgets[category];
        });
    }

    async saveFinanceData() {
        localStorage.setItem('financeTransactions', JSON.stringify(this.transactions));
        localStorage.setItem('financeBudgets', JSON.stringify(this.budgets));
        localStorage.setItem('financeGoals', JSON.stringify(this.savingsGoals));
        
        // Sync to MongoDB if available
        if (typeof mongoDBSync !== 'undefined' && mongoDBSync.userId) {
            mongoDBSync.syncAllData();
        }
    }

    addTransaction() {
        const type = document.getElementById('transactionType').value;
        const amount = parseFloat(document.getElementById('transactionAmount').value);
        const category = document.getElementById('transactionCategory').value;
        const description = document.getElementById('transactionDescription').value;

        if (!amount || amount <= 0) {
            document.getElementById('transactionAmount').classList.add('border-red-500');
            setTimeout(() => {
                document.getElementById('transactionAmount').classList.remove('border-red-500');
            }, 2000);
            return;
        }

        const transaction = {
            id: Date.now(),
            type: type,
            amount: amount,
            category: category,
            description: description || `${type} - ${category}`,
            date: new Date().toISOString(),
            month: new Date().toISOString().slice(0, 7) // YYYY-MM format
        };

        this.transactions.unshift(transaction);
        this.saveFinanceData();
        this.updateFinanceSummary();
        this.renderTransactions();
        this.renderBudgetProgress();
        this.renderFinanceCharts();

        // Clear form
        document.getElementById('transactionAmount').value = '';
        document.getElementById('transactionDescription').value = '';

        // Show success feedback
        this.showNotification('Transaction added successfully!', 'success');
    }

    deleteTransaction(transactionId) {
        this.transactions = this.transactions.filter(t => t.id !== transactionId);
        this.saveFinanceData();
        this.updateFinanceSummary();
        this.renderTransactions();
        this.renderBudgetProgress();
        this.renderFinanceCharts();
        this.showNotification('Transaction deleted', 'info');
    }

    updateFinanceSummary() {
        const currentMonth = new Date().toISOString().slice(0, 7);
        const monthlyTransactions = this.transactions.filter(t => t.month === currentMonth);
        
        const totalIncome = monthlyTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);
        
        const totalExpenses = monthlyTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);
        
        const balance = totalIncome - totalExpenses;
        const savingsRate = totalIncome > 0 ? Math.round((balance / totalIncome) * 100) : 0;

        document.getElementById('totalBalance').textContent = `₹${balance.toLocaleString('en-IN')}`;
        document.getElementById('monthlyIncome').textContent = `₹${totalIncome.toLocaleString('en-IN')}`;
        document.getElementById('monthlyExpenses').textContent = `₹${totalExpenses.toLocaleString('en-IN')}`;
        document.getElementById('savingsRate').textContent = `${savingsRate}%`;
    }

    renderTransactions() {
        const transactionsList = document.getElementById('transactionsList');
        const noTransactions = document.getElementById('noTransactions');

        if (this.transactions.length === 0) {
            transactionsList.style.display = 'none';
            noTransactions.style.display = 'block';
            return;
        }

        transactionsList.style.display = 'block';
        noTransactions.style.display = 'none';

        const recentTransactions = this.transactions.slice(0, 10);
        
        transactionsList.innerHTML = recentTransactions.map(transaction => {
            const isIncome = transaction.type === 'income';
            const icon = isIncome ? '📈' : '📉';
            const colorClass = isIncome ? 'text-green-600' : 'text-red-600';
            const sign = isIncome ? '+' : '-';
            
            return `
                <div class="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                    <div class="flex items-center space-x-3">
                        <span class="text-2xl">${icon}</span>
                        <div>
                            <p class="font-medium">${transaction.description}</p>
                            <p class="text-sm text-gray-500">${this.getCategoryIcon(transaction.category)} ${transaction.category} • ${new Date(transaction.date).toLocaleDateString()}</p>
                        </div>
                    </div>
                    <div class="flex items-center space-x-3">
                        <span class="${colorClass} font-bold">${sign}₹${transaction.amount.toLocaleString('en-IN')}</span>
                        <button onclick="financeTracker.deleteTransaction(${transaction.id})" class="text-red-500 hover:text-red-700">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    getCategoryIcon(category) {
        const icons = {
            salary: '💼',
            food: '🍔',
            transport: '🚗',
            utilities: '💡',
            entertainment: '🎬',
            shopping: '🛍️',
            health: '🏥',
            education: '📚',
            other: '📌'
        };
        return icons[category] || '📌';
    }

    saveBudgets() {
        const categories = ['food', 'transport', 'utilities', 'entertainment'];
        
        categories.forEach(category => {
            const input = document.getElementById(`budget-${category}`);
            const value = parseFloat(input.value) || 0;
            this.budgets[category] = value;
        });

        this.saveFinanceData();
        this.renderBudgetProgress();
        this.renderFinanceCharts();
        this.showNotification('Budgets saved successfully!', 'success');
    }

    renderBudgetProgress() {
        const budgetProgress = document.getElementById('budgetProgress');
        const currentMonth = new Date().toISOString().slice(0, 7);
        
        const monthlyExpenses = this.transactions
            .filter(t => t.type === 'expense' && t.month === currentMonth)
            .reduce((acc, t) => {
                acc[t.category] = (acc[t.category] || 0) + t.amount;
                return acc;
            }, {});

        let html = '';
        
        Object.keys(this.budgets).forEach(category => {
            const budget = this.budgets[category];
            const spent = monthlyExpenses[category] || 0;
            const percentage = budget > 0 ? Math.round((spent / budget) * 100) : 0;
            
            let progressColor = 'bg-green-500';
            if (percentage > 90) progressColor = 'bg-red-500';
            else if (percentage > 75) progressColor = 'bg-yellow-500';
            
            html += `
                <div class="space-y-1">
                    <div class="flex justify-between text-sm">
                        <span>${this.getCategoryIcon(category)} ${category}</span>
                        <span>₹${spent.toLocaleString('en-IN')} / ₹${budget.toLocaleString('en-IN')}</span>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-2">
                        <div class="${progressColor} h-2 rounded-full transition-all duration-300" style="width: ${Math.min(percentage, 100)}%"></div>
                    </div>
                    <p class="text-xs text-gray-500">${percentage}% used</p>
                </div>
            `;
        });
        
        budgetProgress.innerHTML = html;
    }

    addSavingsGoal() {
        const name = document.getElementById('goalName').value;
        const target = parseFloat(document.getElementById('goalTarget').value);
        const deadline = document.getElementById('goalDeadline').value;

        if (!name || !target || !deadline) {
            this.showNotification('Please fill all fields', 'error');
            return;
        }

        const goal = {
            id: Date.now(),
            name: name,
            target: target,
            current: 0,
            deadline: deadline,
            createdAt: new Date().toISOString()
        };

        this.savingsGoals.push(goal);
        this.saveFinanceData();
        this.renderSavingsGoals();
        this.renderFinanceCharts();

        // Clear form
        document.getElementById('goalName').value = '';
        document.getElementById('goalTarget').value = '';
        document.getElementById('goalDeadline').value = '';

        this.showNotification('Savings goal added!', 'success');
    }

    updateSavingsGoal(goalId, amount) {
        const goal = this.savingsGoals.find(g => g.id === goalId);
        if (goal) {
            goal.current = Math.min(goal.current + amount, goal.target);
            this.saveFinanceData();
            this.renderSavingsGoals();
            this.renderFinanceCharts();
        }
    }

    deleteSavingsGoal(goalId) {
        this.savingsGoals = this.savingsGoals.filter(g => g.id !== goalId);
        this.saveFinanceData();
        this.renderSavingsGoals();
        this.renderFinanceCharts();
    }

    renderSavingsGoals() {
        const savingsGoalsDiv = document.getElementById('savingsGoals');
        
        if (this.savingsGoals.length === 0) {
            savingsGoalsDiv.innerHTML = '<p class="text-gray-500">No savings goals yet.</p>';
            return;
        }

        savingsGoalsDiv.innerHTML = this.savingsGoals.map(goal => {
            const percentage = Math.round((goal.current / goal.target) * 100);
            const daysLeft = Math.ceil((new Date(goal.deadline) - new Date()) / (1000 * 60 * 60 * 24));
            const monthlyRequired = daysLeft > 0 ? Math.ceil((goal.target - goal.current) / (daysLeft / 30)) : 0;
            
            return `
                <div class="bg-gray-50 p-3 rounded-lg">
                    <div class="flex justify-between items-start mb-2">
                        <div>
                            <h4 class="font-medium">${goal.name}</h4>
                            <p class="text-sm text-gray-500">₹${goal.current.toLocaleString('en-IN')} / ₹${goal.target.toLocaleString('en-IN')}</p>
                        </div>
                        <button onclick="financeTracker.deleteSavingsGoal(${goal.id})" class="text-red-500 hover:text-red-700">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-2 mb-2">
                        <div class="bg-green-500 h-2 rounded-full" style="width: ${percentage}%"></div>
                    </div>
                    <div class="flex justify-between text-xs text-gray-500">
                        <span>${percentage}% complete</span>
                        <span>${daysLeft} days left</span>
                    </div>
                    <div class="mt-2 flex gap-2">
                        <input type="number" id="add-${goal.id}" placeholder="Add amount" class="flex-1 px-2 py-1 text-sm border rounded">
                        <button onclick="financeTracker.addToGoal(${goal.id})" class="px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700">
                            Add
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    addToGoal(goalId) {
        const input = document.getElementById(`add-${goalId}`);
        const amount = parseFloat(input.value);
        
        if (amount && amount > 0) {
            this.updateSavingsGoal(goalId, amount);
            input.value = '';
        }
    }

    renderFinanceCharts() {
        this.renderIncomeExpenseChart();
        this.renderSpendingChart();
        this.renderMonthlyTrendChart();
        this.renderBudgetChart();
        this.renderAdvancedAnalytics();
    }

    renderAdvancedAnalytics() {
        this.calculateFinancialHealth();
        this.renderCashFlowChart();
        this.renderExpenseForecastChart();
        this.renderSpendingPatternChart();
        this.renderFinancialRatiosChart();
        this.generateFinancialInsights();
    }

    calculateFinancialHealth() {
        const currentMonth = new Date().toISOString().slice(0, 7);
        const monthlyTransactions = this.transactions.filter(t => t.month === currentMonth);
        
        const income = monthlyTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);
        
        const expenses = monthlyTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);
        
        const savings = income - expenses;
        const savingsRate = income > 0 ? (savings / income) * 100 : 0;
        
        // Calculate financial health score (0-100)
        let healthScore = 0;
        
        // Savings rate component (40% of score)
        if (savingsRate >= 20) healthScore += 40;
        else if (savingsRate >= 10) healthScore += 30;
        else if (savingsRate >= 5) healthScore += 20;
        else if (savingsRate > 0) healthScore += 10;
        
        // Budget adherence component (30% of score)
        const budgetAdherence = this.calculateBudgetAdherence();
        healthScore += (budgetAdherence * 0.3);
        
        // Income stability component (20% of score)
        const incomeStability = this.calculateIncomeStability();
        healthScore += (incomeStability * 0.2);
        
        // Expense control component (10% of score)
        const expenseControl = this.calculateExpenseControl();
        healthScore += (expenseControl * 0.1);
        
        healthScore = Math.round(Math.min(100, Math.max(0, healthScore)));
        
        // Update UI
        document.getElementById('financialHealthScore').textContent = healthScore;
        
        let healthLabel = 'Poor';
        if (healthScore >= 80) healthLabel = 'Excellent';
        else if (healthScore >= 60) healthLabel = 'Good';
        else if (healthScore >= 40) healthLabel = 'Fair';
        
        document.getElementById('healthScoreLabel').textContent = healthLabel;
        
        // Calculate average daily spending
        const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
        const avgDailySpending = expenses / daysInMonth;
        document.getElementById('avgDailySpending').textContent = `₹${Math.round(avgDailySpending).toLocaleString('en-IN')}`;
        
        // Calculate spending trend
        const spendingTrend = this.calculateSpendingTrend();
        document.getElementById('spendingTrend').textContent = spendingTrend;
        
        // Calculate savings potential
        const savingsPotential = Math.max(0, income * 0.3 - expenses); // 30% of income as target
        document.getElementById('savingsPotential').textContent = `₹${Math.round(savingsPotential).toLocaleString('en-IN')}`;
    }

    calculateBudgetAdherence() {
        const currentMonth = new Date().toISOString().slice(0, 7);
        const expensesByCategory = {};
        
        this.transactions
            .filter(t => t.type === 'expense' && t.month === currentMonth)
            .forEach(t => {
                expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + t.amount;
            });
        
        let adherenceScore = 100;
        Object.keys(this.budgets).forEach(category => {
            const budget = this.budgets[category];
            const spent = expensesByCategory[category] || 0;
            
            if (budget > 0) {
                const overBudget = Math.max(0, spent - budget);
                adherenceScore -= (overBudget / budget) * 100;
            }
        });
        
        return Math.max(0, adherenceScore);
    }

    calculateIncomeStability() {
        const last6Months = [];
        for (let i = 5; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            const monthStr = date.toISOString().slice(0, 7);
            last6Months.push(monthStr);
        }
        
        const monthlyIncomes = last6Months.map(month => {
            return this.transactions
                .filter(t => t.type === 'income' && t.month === month)
                .reduce((sum, t) => sum + t.amount, 0);
        });
        
        const avgIncome = monthlyIncomes.reduce((a, b) => a + b, 0) / monthlyIncomes.length;
        const variance = monthlyIncomes.reduce((sum, income) => sum + Math.pow(income - avgIncome, 2), 0) / monthlyIncomes.length;
        const stdDev = Math.sqrt(variance);
        
        // Lower variance = higher stability
        const stabilityScore = Math.max(0, 100 - (stdDev / avgIncome) * 100);
        return stabilityScore;
    }

    calculateExpenseControl() {
        const last3Months = [];
        for (let i = 2; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            const monthStr = date.toISOString().slice(0, 7);
            last3Months.push(monthStr);
        }
        
        const monthlyExpenses = last3Months.map(month => {
            return this.transactions
                .filter(t => t.type === 'expense' && t.month === month)
                .reduce((sum, t) => sum + t.amount, 0);
        });
        
        // Check if expenses are increasing rapidly
        if (monthlyExpenses[2] > monthlyExpenses[0] * 1.2) {
            return 0; // Poor expense control
        } else if (monthlyExpenses[2] > monthlyExpenses[0] * 1.1) {
            return 50; // Fair expense control
        } else {
            return 100; // Good expense control
        }
    }

    calculateSpendingTrend() {
        const last30Days = [];
        for (let i = 29; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            last30Days.push(date.toDateString());
        }
        
        const dailySpending = last30Days.map(dateStr => {
            return this.transactions
                .filter(t => t.type === 'expense' && new Date(t.date).toDateString() === dateStr)
                .reduce((sum, t) => sum + t.amount, 0);
        });
        
        const firstWeek = dailySpending.slice(0, 7).reduce((a, b) => a + b, 0);
        const lastWeek = dailySpending.slice(-7).reduce((a, b) => a + b, 0);
        
        if (lastWeek > firstWeek * 1.2) return '📈 Increasing';
        if (lastWeek < firstWeek * 0.8) return '📉 Decreasing';
        return '➡️ Stable';
    }

    renderCashFlowChart() {
        const ctx = document.getElementById('cashFlowChart');
        if (!ctx) return;

        const last6Months = [];
        const cashFlowData = [];
        
        for (let i = 5; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            const monthStr = date.toISOString().slice(0, 7);
            const monthLabel = date.toLocaleDateString('en-US', { month: 'short' });
            
            last6Months.push(monthLabel);
            
            const monthTransactions = this.transactions.filter(t => t.month === monthStr);
            const income = monthTransactions
                .filter(t => t.type === 'income')
                .reduce((sum, t) => sum + t.amount, 0);
            const expenses = monthTransactions
                .filter(t => t.type === 'expense')
                .reduce((sum, t) => sum + t.amount, 0);
            
            cashFlowData.push(income - expenses);
        }

        if (this.charts.cashFlow) {
            this.charts.cashFlow.destroy();
        }

        this.charts.cashFlow = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: last6Months,
                datasets: [{
                    label: 'Net Cash Flow',
                    data: cashFlowData,
                    backgroundColor: cashFlowData.map(value => 
                        value >= 0 ? 'rgba(34, 197, 94, 0.8)' : 'rgba(239, 68, 68, 0.8)'
                    )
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

    renderExpenseForecastChart() {
        const ctx = document.getElementById('expenseForecastChart');
        if (!ctx) return;

        const last3Months = [];
        const expenseData = [];
        
        for (let i = 2; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            const monthStr = date.toISOString().slice(0, 7);
            const monthLabel = date.toLocaleDateString('en-US', { month: 'short' });
            
            last3Months.push(monthLabel);
            
            const expenses = this.transactions
                .filter(t => t.type === 'expense' && t.month === monthStr)
                .reduce((sum, t) => sum + t.amount, 0);
            
            expenseData.push(expenses);
        }
        
        // Simple linear forecast for next 3 months
        const forecastData = [];
        const trend = (expenseData[2] - expenseData[0]) / 2;
        
        for (let i = 1; i <= 3; i++) {
            const forecast = expenseData[2] + (trend * i);
            forecastData.push(Math.max(0, forecast));
        }

        if (this.charts.expenseForecast) {
            this.charts.expenseForecast.destroy();
        }

        this.charts.expenseForecast = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [...last3Months, 'Forecast +1', 'Forecast +2', 'Forecast +3'],
                datasets: [{
                    label: 'Actual Expenses',
                    data: [...expenseData, null, null, null],
                    borderColor: 'rgb(59, 130, 246)',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    tension: 0.4
                }, {
                    label: 'Forecast',
                    data: [null, null, null, ...forecastData],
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

    renderSpendingPatternChart() {
        const ctx = document.getElementById('spendingPatternChart');
        if (!ctx) return;

        const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const spendingByDay = daysOfWeek.map(() => 0);
        
        this.transactions
            .filter(t => t.type === 'expense')
            .forEach(t => {
                const dayOfWeek = new Date(t.date).toLocaleDateString('en-US', { weekday: 'long' });
                const dayIndex = daysOfWeek.indexOf(dayOfWeek);
                if (dayIndex !== -1) {
                    spendingByDay[dayIndex] += t.amount;
                }
            });

        if (this.charts.spendingPattern) {
            this.charts.spendingPattern.destroy();
        }

        this.charts.spendingPattern = new Chart(ctx, {
            type: 'radar',
            data: {
                labels: daysOfWeek.map(d => d.substring(0, 3)),
                datasets: [{
                    label: 'Spending Pattern',
                    data: spendingByDay,
                    borderColor: 'rgb(147, 51, 234)',
                    backgroundColor: 'rgba(147, 51, 234, 0.2)',
                    pointBackgroundColor: 'rgb(147, 51, 234)',
                    pointBorderColor: '#fff',
                    pointHoverBackgroundColor: '#fff',
                    pointHoverBorderColor: 'rgb(147, 51, 234)'
                }]
            },
            options: {
                responsive: true,
                scales: {
                    r: {
                        beginAtZero: true
                    }
                }
            }
        });
    }

    renderFinancialRatiosChart() {
        const ctx = document.getElementById('financialRatiosChart');
        if (!ctx) return;

        const currentMonth = new Date().toISOString().slice(0, 7);
        const monthlyTransactions = this.transactions.filter(t => t.month === currentMonth);
        
        const income = monthlyTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);
        
        const expenses = monthlyTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);
        
        const savings = income - expenses;
        
        // Calculate key financial ratios
        const savingsRate = income > 0 ? Math.round((savings / income) * 100) : 0;
        const expenseRate = income > 0 ? Math.round((expenses / income) * 100) : 0;
        const disposableIncome = income > 0 ? Math.round(((income - expenses * 0.8) / income) * 100) : 0; // Assuming 80% of expenses are essential
        
        const totalBudget = Object.values(this.budgets).reduce((sum, budget) => sum + budget, 0);
        const budgetUtilization = totalBudget > 0 ? Math.round((expenses / totalBudget) * 100) : 0;

        if (this.charts.financialRatios) {
            this.charts.financialRatios.destroy();
        }

        this.charts.financialRatios = new Chart(ctx, {
            type: 'polarArea',
            data: {
                labels: ['Savings Rate', 'Expense Rate', 'Disposable Income', 'Budget Utilization'],
                datasets: [{
                    data: [savingsRate, expenseRate, disposableIncome, budgetUtilization],
                    backgroundColor: [
                        'rgba(34, 197, 94, 0.8)',
                        'rgba(239, 68, 68, 0.8)',
                        'rgba(59, 130, 246, 0.8)',
                        'rgba(251, 146, 60, 0.8)'
                    ]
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

    generateFinancialInsights() {
        const insights = [];
        const currentMonth = new Date().toISOString().slice(0, 7);
        const monthlyTransactions = this.transactions.filter(t => t.month === currentMonth);
        
        const income = monthlyTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);
        
        const expenses = monthlyTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);
        
        const savings = income - expenses;
        const savingsRate = income > 0 ? (savings / income) * 100 : 0;
        
        // Savings insight
        if (savingsRate >= 20) {
            insights.push({
                icon: '🎯',
                title: 'Excellent Savings',
                description: `You're saving ${savingsRate.toFixed(1)}% of your income. Consider investing surplus funds.`,
                type: 'success'
            });
        } else if (savingsRate < 5) {
            insights.push({
                icon: '⚠️',
                title: 'Low Savings Rate',
                description: `Your savings rate is only ${savingsRate.toFixed(1)}%. Try to reduce expenses or increase income.`,
                type: 'warning'
            });
        }
        
        // Budget insight
        const budgetAdherence = this.calculateBudgetAdherence();
        if (budgetAdherence < 70) {
            insights.push({
                icon: '📊',
                title: 'Budget Overspending',
                description: 'You\'re exceeding your budget in several categories. Review your spending patterns.',
                type: 'warning'
            });
        }
        
        // Top spending category
        const expensesByCategory = {};
        monthlyTransactions
            .filter(t => t.type === 'expense')
            .forEach(t => {
                expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + t.amount;
            });
        
        const topCategory = Object.entries(expensesByCategory)
            .sort(([,a], [,b]) => b - a)[0];
        
        if (topCategory) {
            const [category, amount] = topCategory;
            const percentage = expenses > 0 ? (amount / expenses) * 100 : 0;
            
            insights.push({
                icon: '💡',
                title: 'Top Expense Category',
                description: `${category} accounts for ${percentage.toFixed(1)}% of your expenses (₹${amount.toLocaleString('en-IN')}).`,
                type: 'info'
            });
        }
        
        // Daily spending insight
        const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
        const avgDailySpending = expenses / daysInMonth;
        
        if (avgDailySpending > 2000) {
            insights.push({
                icon: '📈',
                title: 'High Daily Spending',
                description: `Your average daily spending is ₹${Math.round(avgDailySpending).toLocaleString('en-IN')}. Consider setting daily limits.`,
                type: 'warning'
            });
        }
        
        // Render insights
        const insightsContainer = document.getElementById('financialInsights');
        insightsContainer.innerHTML = insights.map(insight => `
            <div class="p-4 rounded-lg border ${
                insight.type === 'success' ? 'bg-green-50 border-green-200' :
                insight.type === 'warning' ? 'bg-yellow-50 border-yellow-200' :
                'bg-blue-50 border-blue-200'
            }">
                <div class="flex items-start space-x-3">
                    <span class="text-2xl">${insight.icon}</span>
                    <div>
                        <h4 class="font-medium ${
                            insight.type === 'success' ? 'text-green-800' :
                            insight.type === 'warning' ? 'text-yellow-800' :
                            'text-blue-800'
                        }">${insight.title}</h4>
                        <p class="text-sm ${
                            insight.type === 'success' ? 'text-green-600' :
                            insight.type === 'warning' ? 'text-yellow-600' :
                            'text-blue-600'
                        }">${insight.description}</p>
                    </div>
                </div>
            </div>
        `).join('');
    }

    renderIncomeExpenseChart() {
        const ctx = document.getElementById('incomeExpenseChart');
        if (!ctx) return;

        const currentMonth = new Date().toISOString().slice(0, 7);
        const monthlyTransactions = this.transactions.filter(t => t.month === currentMonth);
        
        const income = monthlyTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);
        
        const expenses = monthlyTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);

        if (this.charts.incomeExpense) {
            this.charts.incomeExpense.destroy();
        }

        this.charts.incomeExpense = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Income', 'Expenses'],
                datasets: [{
                    label: 'Amount (₹)',
                    data: [income, expenses],
                    backgroundColor: ['rgba(34, 197, 94, 0.8)', 'rgba(239, 68, 68, 0.8)']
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

    renderSpendingChart() {
        const ctx = document.getElementById('spendingChart');
        if (!ctx) return;

        const currentMonth = new Date().toISOString().slice(0, 7);
        const expensesByCategory = {};
        
        this.transactions
            .filter(t => t.type === 'expense' && t.month === currentMonth)
            .forEach(t => {
                expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + t.amount;
            });

        if (this.charts.spending) {
            this.charts.spending.destroy();
        }

        this.charts.spending = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(expensesByCategory).map(c => c.charAt(0).toUpperCase() + c.slice(1)),
                datasets: [{
                    data: Object.values(expensesByCategory),
                    backgroundColor: [
                        'rgba(239, 68, 68, 0.8)',
                        'rgba(59, 130, 246, 0.8)',
                        'rgba(250, 204, 21, 0.8)',
                        'rgba(147, 51, 234, 0.8)',
                        'rgba(34, 197, 94, 0.8)',
                        'rgba(251, 146, 60, 0.8)'
                    ]
                }]
            },
            options: {
                responsive: true
            }
        });
    }

    renderMonthlyTrendChart() {
        const ctx = document.getElementById('monthlyTrendChart');
        if (!ctx) return;

        const last6Months = [];
        const incomeData = [];
        const expenseData = [];
        
        for (let i = 5; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            const monthStr = date.toISOString().slice(0, 7);
            const monthLabel = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
            
            last6Months.push(monthLabel);
            
            const monthTransactions = this.transactions.filter(t => t.month === monthStr);
            const income = monthTransactions
                .filter(t => t.type === 'income')
                .reduce((sum, t) => sum + t.amount, 0);
            const expenses = monthTransactions
                .filter(t => t.type === 'expense')
                .reduce((sum, t) => sum + t.amount, 0);
            
            incomeData.push(income);
            expenseData.push(expenses);
        }

        if (this.charts.monthlyTrend) {
            this.charts.monthlyTrend.destroy();
        }

        this.charts.monthlyTrend = new Chart(ctx, {
            type: 'line',
            data: {
                labels: last6Months,
                datasets: [{
                    label: 'Income',
                    data: incomeData,
                    borderColor: 'rgb(34, 197, 94)',
                    backgroundColor: 'rgba(34, 197, 94, 0.1)',
                    tension: 0.4
                }, {
                    label: 'Expenses',
                    data: expenseData,
                    borderColor: 'rgb(239, 68, 68)',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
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

    renderBudgetChart() {
        const ctx = document.getElementById('budgetChart');
        if (!ctx) return;

        const currentMonth = new Date().toISOString().slice(0, 7);
        const expensesByCategory = {};
        
        this.transactions
            .filter(t => t.type === 'expense' && t.month === currentMonth)
            .forEach(t => {
                expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + t.amount;
            });

        const categories = Object.keys(this.budgets);
        const budgetData = categories.map(c => this.budgets[c]);
        const actualData = categories.map(c => expensesByCategory[c] || 0);

        if (this.charts.budget) {
            this.charts.budget.destroy();
        }

        this.charts.budget = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: categories.map(c => c.charAt(0).toUpperCase() + c.slice(1)),
                datasets: [{
                    label: 'Budget',
                    data: budgetData,
                    backgroundColor: 'rgba(59, 130, 246, 0.8)'
                }, {
                    label: 'Actual',
                    data: actualData,
                    backgroundColor: 'rgba(239, 68, 68, 0.8)'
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

    exportTransactions() {
        const transactions = this.transactions.slice(0, 50); // Export last 50 transactions
        const csvContent = [
            ['Date', 'Type', 'Category', 'Description', 'Amount', 'Currency', 'Location', 'Tags']
        ];
        
        transactions.forEach(transaction => {
            const tags = transaction.tags || [];
            const location = transaction.location || '';
            csvContent.push([
                new Date(transaction.date).toLocaleDateString('en-IN'),
                transaction.type,
                transaction.category,
                transaction.description,
                transaction.amount.toLocaleString('en-IN'),
                transaction.currency || 'INR',
                location,
                tags.join(';')
            ]);
        });
        
        const csvContentString = csvContent.map(row => row.join(',')).join('\n');
        
        const blob = new Blob([csvContentString], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `transactions_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);

        this.showNotification('Transactions exported successfully!', 'success');
    }

    downloadJSON() {
        const data = {
            transactions: this.transactions,
            budgets: this.budgets,
            savingsGoals: this.savingsGoals,
            lastUpdated: new Date().toISOString(),
            database: 'Railway PostgreSQL'
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `habit-tracker-data_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        window.URL.revokeObjectURL(url);

        this.showNotification('Data exported as JSON successfully!', 'success');
    }

    downloadPDF() {
        // Generate PDF content
        let pdfContent = 'Habit & Finance Tracker - Transaction Report\n\n';
        pdfContent += `Generated: ${new Date().toLocaleString('en-IN')}\n\n`;
        pdfContent += '=====================================\n\n';
        
        pdfContent += 'TRANSACTIONS\n';
        pdfContent += '====================================\n\n';
        
        this.transactions.forEach((transaction, index) => {
            pdfContent += `\n${index + 1}. ${transaction.description}\n`;
            pdfContent += `   Date: ${new Date(transaction.date).toLocaleDateString('en-IN')}\n`;
            pdfContent += `   Type: ${transaction.type}\n`;
            pdfContent += `   Amount: ₹${transaction.amount.toLocaleString('en-IN')}\n`;
            pdfContent += `   Category: ${transaction.category}\n`;
            if (transaction.location) {
                pdfContent += `   Location: ${transaction.location}\n`;
            }
            pdfContent += `Tags: ${(transaction.tags || []).join(', ')}\n`;
            pdfContent += '---\n';
        });
        
        pdfContent += '\nSUMMARY\n';
        pdfContent += '====================================\n';
        pdfContent += `Total Transactions: ${this.transactions.length}\n`;
        pdfContent += `Total Amount: ₹${this.transactions.reduce((sum, t) => sum + t.amount, 0).toLocaleString('en-IN')}\n`;
        
        if (this.budgets && Object.keys(this.budgets).length > 0) {
            pdfContent += '\nBUDGETS\n';
            pdfContent += '====================================\n';
            Object.entries(this.budgets).forEach(([category, amount]) => {
                pdfContent += `${category}: ₹${amount.toLocaleString('en-IN')}\n`;
            });
        }
        }
        
        if (this.savingsGoals && this.savingsGoals.length > 0) {
            pdfContent += '\nSAVINGS GOALS\n';
            pdfContent += '====================================\n';
            this.savingsGoals.forEach((goal, index) => {
                pdfContent += `${index + 1}. ${goal.name}\n`;
                pdfContent += `Target: ₹${goal.target.toLocaleString('en-IN')}\n`;
                pdfContent += `Current: ₹${goal.current.toLocaleString('en-IN')}\n`;
                pdfContent += `Deadline: ${goal.deadline}\n`;
                pdfContent += `Priority: ${goal.priority}\n`;
                pdfContent += `Status: ${goal.isCompleted ? 'Completed' : 'Active'}\n`;
                pdfContent += '---\n';
            });
        }
        
        const blob = new Blob([pdfContent], { type: 'text/plain' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `transactions_report_${new Date().toISOString().slice(0, 10)}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);

        this.showNotification('PDF report generated successfully!', 'success');
    }

    showNotification(message, type) {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 ${
            type === 'success' ? 'bg-green-500' : 
            type === 'error' ? 'bg-red-500' : 'bg-blue-500'
        } text-white`;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        // Auto-remove after 3 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 3000);
    }
}

// Global finance tracker instance
let financeTracker;

// Global functions for HTML onclick handlers
function addTransaction() {
    financeTracker.addTransaction();
}

function saveBudgets() {
    financeTracker.saveBudgets();
}

function addSavingsGoal() {
    financeTracker.addSavingsGoal();
}

function exportTransactions() {
    financeTracker.exportTransactions();
}

// Initialize finance tracker when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Initialize after a short delay to ensure main tracker is ready
    setTimeout(() => {
        financeTracker = new FinanceTracker();
    }, 100);
});
