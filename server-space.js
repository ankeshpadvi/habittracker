// Space Database Server for Habit & Finance Tracker
// Modern PostgreSQL with enhanced features

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const SpaceDatabase = require('./space-config');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:8000',
    credentials: true
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Initialize Space Database
const spaceDB = new SpaceDatabase();

// Connect to Space Database
spaceDB.connect()
    .then(() => {
        console.log('🌌 Space Database connected successfully');
    })
    .catch((error) => {
        console.error('❌ Space Database connection failed:', error);
        process.exit(1);
    });

// Helper function to get or create default user
async function getOrCreateDefaultUser() {
    try {
        // Check if user exists
        let user = await spaceDB.getUserByUsername('demo_user');
        
        if (!user) {
            // Create new user
            const hashedPassword = await bcrypt.hash('demo_password', 10);
            const result = await spaceDB.createUser({
                username: 'demo_user',
                email: 'demo@example.com',
                passwordHash: hashedPassword,
                preferences: {
                    theme: 'dark',
                    notifications: true,
                    currency: 'INR',
                    timezone: 'Asia/Kolkata'
                }
            });
            
            user = result.rows[0];
            console.log('✅ Created default user in Space Database');
        }
        
        return user;
    } catch (error) {
        console.error('Error getting/creating default user:', error);
        throw error;
    }
}

// API Routes

// Sync all data for a user
app.post('/api/sync/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const { habits, transactions, budgets, savingsGoals, lastSync } = req.body;

        // Verify user exists
        const user = await spaceDB.getUserById(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Sync habits
        if (habits && habits.length > 0) {
            for (const habit of habits) {
                try {
                    await spaceDB.createHabit({
                        userId,
                        habitId: habit.id,
                        name: habit.name,
                        description: habit.description || '',
                        category: habit.category,
                        color: habit.color || '#9333ea',
                        icon: habit.icon || '🎯',
                        difficulty: habit.difficulty || 'medium',
                        targetFrequency: habit.targetFrequency || 1,
                        frequencyUnit: habit.frequencyUnit || 'daily',
                        tags: habit.tags || []
                    });
                } catch (error) {
                    // Habit might already exist, try updating
                    await spaceDB.updateHabit(habit.id, {
                        name: habit.name,
                        category: habit.category,
                        completedDates: habit.completedDates || [],
                        streak: habit.streak || 0,
                        isActive: habit.isActive !== false
                    });
                }
            }
        }

        // Sync transactions
        if (transactions && transactions.length > 0) {
            for (const transaction of transactions) {
                try {
                    await spaceDB.createTransaction({
                        userId,
                        transactionId: transaction.id,
                        type: transaction.type,
                        amount: transaction.amount,
                        category: transaction.category,
                        subcategory: transaction.subcategory,
                        description: transaction.description,
                        tags: transaction.tags || [],
                        date: transaction.date,
                        month: transaction.month,
                        year: new Date(transaction.date).getFullYear(),
                        quarter: Math.ceil((new Date(transaction.date).getMonth() + 1) / 3),
                        isRecurring: transaction.isRecurring || false
                    });
                } catch (error) {
                    console.error('Error syncing transaction:', error);
                }
            }
        }

        // Sync budgets
        if (budgets) {
            for (const [category, amount] of Object.entries(budgets)) {
                try {
                    const startDate = new Date();
                    const endDate = new Date();
                    endDate.setMonth(endDate.getMonth() + 1);
                    
                    await spaceDB.createBudget({
                        userId,
                        category,
                        budgetAmount: amount,
                        periodType: 'monthly',
                        startDate,
                        endDate
                    });
                } catch (error) {
                    console.error('Error syncing budget:', error);
                }
            }
        }

        // Sync savings goals
        if (savingsGoals && savingsGoals.length > 0) {
            for (const goal of savingsGoals) {
                try {
                    await spaceDB.createSavingsGoal({
                        userId,
                        goalId: goal.id,
                        name: goal.name,
                        description: goal.description || '',
                        targetAmount: goal.target,
                        currentAmount: goal.current || 0,
                        deadline: goal.deadline,
                        priority: goal.priority || 'medium',
                        category: goal.category || 'general'
                    });
                } catch (error) {
                    console.error('Error syncing savings goal:', error);
                }
            }
        }

        res.json({ 
            success: true, 
            message: 'Data synced successfully with Space Database',
            syncTime: new Date()
        });

    } catch (error) {
        console.error('Sync error:', error);
        res.status(500).json({ error: 'Sync failed', details: error.message });
    }
});

// Get all data for a user
app.get('/api/data/:userId', async (req, res) => {
    try {
        const { userId } = req.params;

        // Verify user exists
        const user = await spaceDB.getUserById(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Get all data
        const habitsResult = await spaceDB.getUserHabits(userId);
        const transactionsResult = await spaceDB.getUserTransactions(userId);
        const budgetsResult = await spaceDB.getUserBudgets(userId);
        const savingsGoalsResult = await spaceDB.getUserSavingsGoals(userId);

        // Format data
        const habits = habitsResult.rows.map(row => ({
            id: row.habit_id,
            name: row.name,
            description: row.description,
            category: row.category,
            color: row.color,
            icon: row.icon,
            difficulty: row.difficulty,
            targetFrequency: row.target_frequency,
            frequencyUnit: row.frequency_unit,
            createdAt: row.created_at,
            completedDates: row.completed_dates || [],
            streak: row.streak_data ? row.streak_data.current : 0,
            isActive: row.is_active,
            tags: row.tags || []
        }));

        const transactions = transactionsResult.rows.map(row => ({
            id: row.transaction_id,
            type: row.type,
            amount: parseFloat(row.amount),
            currency: row.currency,
            category: row.category,
            subcategory: row.subcategory,
            description: row.description,
            tags: row.tags || [],
            location: row.location,
            date: row.date,
            month: row.month,
            createdAt: row.created_at
        }));

        const budgets = {};
        budgetsResult.rows.forEach(row => {
            budgets[row.category] = parseFloat(row.budget_amount);
        });

        const savingsGoals = savingsGoalsResult.rows.map(row => ({
            id: row.goal_id,
            name: row.name,
            description: row.description,
            target: parseFloat(row.target_amount),
            current: parseFloat(row.current_amount),
            currency: row.currency,
            deadline: row.deadline,
            priority: row.priority,
            category: row.category,
            isActive: row.is_active,
            isCompleted: row.is_completed
        }));

        res.json({
            habits,
            transactions,
            budgets,
            savingsGoals,
            lastSync: user.last_login
        });

    } catch (error) {
        console.error('Get data error:', error);
        res.status(500).json({ error: 'Failed to retrieve data', details: error.message });
    }
});

// Get or create default user
app.get('/api/user/default', async (req, res) => {
    try {
        const user = await getOrCreateDefaultUser();
        res.json({
            userId: user.id,
            username: user.username,
            email: user.email,
            preferences: user.preferences,
            createdAt: user.created_at
        });
    } catch (error) {
        console.error('Default user error:', error);
        res.status(500).json({ error: 'Failed to get/create user', details: error.message });
    }
});

// Search endpoints
app.get('/api/search/habits/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const { q: searchTerm } = req.query;
        
        if (!searchTerm) {
            return res.status(400).json({ error: 'Search term is required' });
        }

        const results = await spaceDB.searchHabits(userId, searchTerm);
        
        const habits = results.rows.map(row => ({
            id: row.habit_id,
            name: row.name,
            category: row.category,
            description: row.description,
            icon: row.icon,
            color: row.color
        }));

        res.json({ habits });
    } catch (error) {
        console.error('Search habits error:', error);
        res.status(500).json({ error: 'Search failed', details: error.message });
    }
});

app.get('/api/search/transactions/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const { q: searchTerm } = req.query;
        
        if (!searchTerm) {
            return res.status(400).json({ error: 'Search term is required' });
        }

        const results = await spaceDB.searchTransactions(userId, searchTerm);
        
        const transactions = results.rows.map(row => ({
            id: row.transaction_id,
            type: row.type,
            amount: parseFloat(row.amount),
            category: row.category,
            description: row.description,
            date: row.date
        }));

        res.json({ transactions });
    } catch (error) {
        console.error('Search transactions error:', error);
        res.status(500).json({ error: 'Search failed', details: error.message });
    }
});

// Analytics endpoints
app.get('/api/analytics/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const { metric, startDate, endDate } = req.query;
        
        if (!metric) {
            return res.status(400).json({ error: 'Metric type is required' });
        }

        const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const end = endDate || new Date().toISOString().split('T')[0];

        const results = await spaceDB.getAnalytics(userId, metric, start, end);
        
        res.json({
            metric,
            startDate: start,
            endDate: end,
            data: results.rows
        });
    } catch (error) {
        console.error('Analytics error:', error);
        res.status(500).json({ error: 'Analytics failed', details: error.message });
    }
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
    try {
        const health = await spaceDB.healthCheck();
        res.json(health);
    } catch (error) {
        res.status(500).json({ 
            status: 'ERROR', 
            timestamp: new Date(),
            database: 'space-postgresql',
            error: error.message 
        });
    }
});

// Performance metrics endpoint
app.get('/api/metrics', async (req, res) => {
    try {
        const metrics = await spaceDB.getPerformanceMetrics();
        res.json(metrics);
    } catch (error) {
        console.error('Metrics error:', error);
        res.status(500).json({ error: 'Failed to get metrics', details: error.message });
    }
});

// Space database info endpoint
app.get('/api/space', (req, res) => {
    res.json({
        service: 'Habit & Finance Tracker',
        database: 'Space PostgreSQL',
        environment: process.env.NODE_ENV || 'development',
        version: '1.0.0',
        features: [
            'Habit Tracking with Advanced Features',
            'Finance Management with Categories',
            'Full-Text Search',
            'Advanced Analytics',
            'JSONB Storage',
            'UUID Primary Keys',
            'Mobile PWA Support',
            'Real-time Sync',
            'Performance Optimization'
        ],
        enhancements: [
            'UUID Primary Keys',
            'JSONB for Complex Data',
            'Full-Text Search',
            'Advanced Indexing',
            'Performance Metrics',
            'Enhanced Security',
            'Timezone Support',
            'Multi-Currency Support'
        ]
    });
});

// Error handling middleware
app.use((error, req, res, next) => {
    console.error('Unhandled error:', error);
    res.status(500).json({ 
        error: 'Internal server error', 
        details: process.env.NODE_ENV === 'development' ? error.message : undefined 
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Start server
app.listen(PORT, () => {
    console.log(`🌌 Space Database server running on port ${PORT}`);
    console.log(`🗄️  Database: Space PostgreSQL`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`📱 Mobile Ready: Yes`);
    console.log(`🔍 Search Enabled: Yes`);
    console.log(`📊 Analytics Enabled: Yes`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, shutting down gracefully');
    await spaceDB.disconnect();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('SIGINT received, shutting down gracefully');
    await spaceDB.disconnect();
    process.exit(0);
});

module.exports = app;
