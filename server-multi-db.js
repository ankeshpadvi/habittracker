// Multi-Database Server for Habit & Finance Tracker
// Supports both Railway PostgreSQL and Space Database

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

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

// Database connections
const { Pool } = require('pg');

// Railway PostgreSQL connection
const railwayPool = new Pool({
    host: process.env.POSTGRES_HOST,
    port: process.env.POSTGRES_PORT,
    database: process.env.POSTGRES_DATABASE,
    user: process.env.POSTGRES_USERNAME,
    password: process.env.POSTGRES_PASSWORD,
    ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : true,
    max: parseInt(process.env.POSTGRES_POOL_MAX) || 20,
    idleTimeoutMillis: parseInt(process.env.POSTGRES_IDLE_TIMEOUT) || 30000,
    connectionTimeoutMillis: 10000,
});

// Space Database connection
const spacePool = new Pool({
    host: process.env.SPACE_HOST,
    port: process.env.SPACE_PORT,
    database: process.env.SPACE_DATABASE,
    user: process.env.SPACE_USERNAME,
    password: process.env.SPACE_PASSWORD,
    ssl: process.env.SPACE_SSL === 'true' ? { rejectUnauthorized: false } : true,
    max: parseInt(process.env.SPACE_POOL_MAX) || 25,
    idleTimeoutMillis: parseInt(process.env.SPACE_IDLE_TIMEOUT) || 30000,
    connectionTimeoutMillis: 10000,
});

// Database manager
class DatabaseManager {
    constructor() {
        this.defaultDB = process.env.DEFAULT_DB || 'railway';
        this.enableSpaceDB = process.env.ENABLE_SPACE_DB === 'true';
        this.enableRailwayDB = process.env.ENABLE_RAILWAY_DB === 'true';
    }

    getPool(dbType = null) {
        if (dbType) {
            return dbType === 'space' ? spacePool : railwayPool;
        }
        return this.defaultDB === 'space' ? spacePool : railwayPool;
    }

    async query(dbType, text, params = []) {
        const pool = this.getPool(dbType);
        return await pool.query(text, params);
    }

    async getDatabaseInfo(dbType = null) {
        const pool = this.getPool(dbType);
        try {
            const result = await pool.query('SELECT version()');
            return {
                type: dbType || this.defaultDB,
                version: result.rows[0].version,
                connected: true,
                host: pool.options.host,
                database: pool.options.database
            };
        } catch (error) {
            return {
                type: dbType || this.defaultDB,
                connected: false,
                error: error.message
            };
        }
    }
}

const dbManager = new DatabaseManager();

// Test connections
async function testConnections() {
    console.log('🔍 Testing database connections...');
    
    if (dbManager.enableRailwayDB) {
        try {
            const railwayInfo = await dbManager.getDatabaseInfo('railway');
            console.log('✅ Railway PostgreSQL:', railwayInfo.connected ? 'Connected' : 'Failed');
        } catch (error) {
            console.log('❌ Railway PostgreSQL: Failed -', error.message);
        }
    }
    
    if (dbManager.enableSpaceDB) {
        try {
            const spaceInfo = await dbManager.getDatabaseInfo('space');
            console.log('🌌 Space Database:', spaceInfo.connected ? 'Connected' : 'Failed');
        } catch (error) {
            console.log('❌ Space Database: Failed -', error.message);
        }
    }
}

// Helper function to get or create default user
async function getOrCreateDefaultUser(dbType = null) {
    const pool = dbManager.getPool(dbType);
    
    try {
        // Check if user exists
        const result = await pool.query(
            'SELECT * FROM users WHERE username = $1',
            ['demo_user']
        );
        
        if (result.rows.length === 0) {
            // Create new user
            const hashedPassword = await bcrypt.hash('demo_password', 10);
            const insertResult = await pool.query(
                dbType === 'space' 
                    ? 'INSERT INTO users (username, email, password_hash, preferences) VALUES ($1, $2, $3, $4) RETURNING *'
                    : 'INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING *',
                dbType === 'space' 
                    ? ['demo_user', 'demo@example.com', hashedPassword, '{"theme": "dark", "notifications": true}']
                    : ['demo_user', 'demo@example.com', hashedPassword]
            );
            
            console.log(`✅ Created default user in ${dbType || dbManager.defaultDB} database`);
            return insertResult.rows[0];
        } else {
            return result.rows[0];
        }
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
        const { habits, transactions, budgets, savingsGoals, lastSync, database } = req.body;
        
        const dbType = database || dbManager.defaultDB;
        const pool = dbManager.getPool(dbType);

        // Verify user exists
        const userResult = await pool.query(
            'SELECT id FROM users WHERE id = $1',
            [userId]
        );
        
        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Sync habits
        if (habits && habits.length > 0) {
            for (const habit of habits) {
                if (dbType === 'space') {
                    // Space database sync with enhanced features
                    await pool.query(`
                        INSERT INTO habits (user_id, habit_id, name, description, category, color, icon, difficulty, target_frequency, frequency_unit, tags)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                        ON CONFLICT (user_id, habit_id) 
                        DO UPDATE SET 
                            name = EXCLUDED.name,
                            description = EXCLUDED.description,
                            category = EXCLUDED.category,
                            completed_dates = EXCLUDED.completed_dates,
                            streak_data = EXCLUDED.streak_data,
                            is_active = EXCLUDED.is_active
                    `, [
                        userId, habit.id, habit.name, habit.description || '', habit.category, 
                        habit.color || '#9333ea', habit.icon || '🎯', habit.difficulty || 'medium',
                        habit.targetFrequency || 1, habit.frequencyUnit || 'daily', habit.tags || []
                    ]);
                } else {
                    // Railway database sync
                    await pool.query(`
                        INSERT INTO habits (user_id, habit_id, name, category, created_at, completed_dates, streak, is_active, last_modified)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                        ON CONFLICT (user_id, habit_id) 
                        DO UPDATE SET 
                            name = EXCLUDED.name,
                            category = EXCLUDED.category,
                            completed_dates = EXCLUDED.completed_dates,
                            streak = EXCLUDED.streak,
                            is_active = EXCLUDED.is_active,
                            last_modified = EXCLUDED.last_modified
                    `, [
                        userId, habit.id, habit.name, habit.category, 
                        habit.createdAt, JSON.stringify(habit.completedDates || []), 
                        habit.streak || 0, habit.isActive !== false, new Date()
                    ]);
                }
            }
        }

        // Sync transactions
        if (transactions && transactions.length > 0) {
            for (const transaction of transactions) {
                if (dbType === 'space') {
                    // Space database sync with enhanced features
                    await pool.query(`
                        INSERT INTO transactions (user_id, transaction_id, type, amount, currency, category, subcategory, description, tags, location, date, month, year, quarter, is_recurring)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
                        ON CONFLICT (user_id, transaction_id) 
                        DO UPDATE SET 
                            type = EXCLUDED.type,
                            amount = EXCLUDED.amount,
                            category = EXCLUDED.category,
                            subcategory = EXCLUDED.subcategory,
                            description = EXCLUDED.description,
                            tags = EXCLUDED.tags,
                            location = EXCLUDED.location,
                            date = EXCLUDED.date,
                            month = EXCLUDED.month,
                            year = EXCLUDED.year,
                            quarter = EXCLUDED.quarter
                    `, [
                        userId, transaction.id, transaction.type, transaction.amount, 
                        transaction.currency || 'INR', transaction.category, transaction.subcategory,
                        transaction.description, transaction.tags || [], transaction.location || null,
                        transaction.date, transaction.month, new Date(transaction.date).getFullYear(),
                        Math.ceil((new Date(transaction.date).getMonth() + 1) / 3),
                        transaction.isRecurring || false
                    ]);
                } else {
                    // Railway database sync
                    await pool.query(`
                        INSERT INTO transactions (user_id, transaction_id, type, amount, category, description, date, month, created_at)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                        ON CONFLICT (user_id, transaction_id) 
                        DO UPDATE SET 
                            type = EXCLUDED.type,
                            amount = EXCLUDED.amount,
                            category = EXCLUDED.category,
                            description = EXCLUDED.description,
                            date = EXCLUDED.date,
                            month = EXCLUDED.month
                    `, [
                        userId, transaction.id, transaction.type, transaction.amount, 
                        transaction.category, transaction.description, 
                        transaction.date, transaction.month, transaction.createdAt
                    ]);
                }
            }
        }

        // Sync budgets
        if (budgets) {
            if (dbType === 'space') {
                // Space database budgets
                for (const [category, amount] of Object.entries(budgets)) {
                    await pool.query(`
                        INSERT INTO budgets (user_id, category, budget_amount, period_type, start_date, end_date)
                        VALUES ($1, $2, $3, $4, $5, $6)
                        ON CONFLICT (user_id, category) 
                        DO UPDATE SET 
                            budget_amount = EXCLUDED.budget_amount,
                            end_date = EXCLUDED.end_date
                    `, [
                        userId, category, amount, 'monthly',
                        new Date(), new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                    ]);
                }
            } else {
                // Railway database budgets
                await pool.query(`
                    INSERT INTO budgets (user_id, food, transport, utilities, entertainment, last_modified)
                    VALUES ($1, $2, $3, $4, $5, $6)
                    ON CONFLICT (user_id) 
                    DO UPDATE SET 
                        food = EXCLUDED.food,
                        transport = EXCLUDED.transport,
                        utilities = EXCLUDED.utilities,
                        entertainment = EXCLUDED.entertainment,
                        last_modified = EXCLUDED.last_modified
                `, [
                    userId, budgets.food || 5000, budgets.transport || 2000, 
                    budgets.utilities || 3000, budgets.entertainment || 2000, new Date()
                ]);
            }
        }

        // Sync savings goals
        if (savingsGoals && savingsGoals.length > 0) {
            for (const goal of savingsGoals) {
                if (dbType === 'space') {
                    // Space database goals with enhanced features
                    await pool.query(`
                        INSERT INTO savings_goals (user_id, goal_id, name, description, target_amount, current_amount, currency, deadline, priority, category, auto_contribute, contribution_amount, contribution_frequency)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
                        ON CONFLICT (user_id, goal_id) 
                        DO UPDATE SET 
                            name = EXCLUDED.name,
                            description = EXCLUDED.description,
                            target_amount = EXCLUDED.target_amount,
                            current_amount = EXCLUDED.current_amount,
                            deadline = EXCLUDED.deadline,
                            priority = EXCLUDED.priority,
                            category = EXCLUDED.category,
                            auto_contribute = EXCLUDED.auto_contribute,
                            contribution_amount = EXCLUDED.contribution_amount,
                            contribution_frequency = EXCLUDED.contribution_frequency
                    `, [
                        userId, goal.id, goal.name, goal.description || '', goal.target, 
                        goal.current || 0, goal.currency || 'INR', goal.deadline,
                        goal.priority || 'medium', goal.category || 'general',
                        goal.autoContribute || false, goal.contributionAmount || 0,
                        goal.contributionFrequency || 'monthly'
                    ]);
                } else {
                    // Railway database goals
                    await pool.query(`
                        INSERT INTO savings_goals (user_id, goal_id, name, target, current, deadline, created_at)
                        VALUES ($1, $2, $3, $4, $5, $6, $7)
                        ON CONFLICT (user_id, goal_id) 
                        DO UPDATE SET 
                            name = EXCLUDED.name,
                            target = EXCLUDED.target,
                            current = EXCLUDED.current,
                            deadline = EXCLUDED.deadline
                    `, [
                        userId, goal.id, goal.name, goal.target, 
                        goal.current || 0, goal.deadline, goal.createdAt
                    ]);
                }
            }
        }

        res.json({ 
            success: true, 
            message: `Data synced successfully with ${dbType} database`,
            database: dbType,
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
        const { database } = req.query;
        
        const dbType = database || dbManager.defaultDB;
        const pool = dbManager.getPool(dbType);

        // Verify user exists
        const userResult = await pool.query(
            'SELECT * FROM users WHERE id = $1',
            [userId]
        );
        
        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Get all data
        const habitsResult = await pool.query(
            dbType === 'space' 
                ? 'SELECT * FROM habits WHERE user_id = $1 AND is_active = true ORDER BY created_at DESC'
                : 'SELECT * FROM habits WHERE user_id = $1 AND is_active = true ORDER BY created_at DESC',
            [userId]
        );
        
        const transactionsResult = await pool.query(
            'SELECT * FROM transactions WHERE user_id = $1 ORDER BY date DESC',
            [userId]
        );
        
        const budgetsResult = await pool.query(
            dbType === 'space'
                ? 'SELECT * FROM budgets WHERE user_id = $1 AND is_active = true ORDER BY start_date DESC'
                : 'SELECT * FROM budgets WHERE user_id = $1',
            [userId]
        );
        
        const goalsResult = await pool.query(
            'SELECT * FROM savings_goals WHERE user_id = $1 AND is_active = true ORDER BY deadline ASC',
            [userId]
        );

        // Format data
        const habits = habitsResult.rows.map(row => {
            if (dbType === 'space') {
                return {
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
                };
            } else {
                return {
                    id: row.habit_id,
                    name: row.name,
                    category: row.category,
                    createdAt: row.created_at,
                    completedDates: row.completed_dates || [],
                    streak: row.streak || 0,
                    isActive: row.is_active
                };
            }
        });

        const transactions = transactionsResult.rows.map(row => {
            if (dbType === 'space') {
                return {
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
                };
            } else {
                return {
                    id: row.transaction_id,
                    type: row.type,
                    amount: parseFloat(row.amount),
                    category: row.category,
                    description: row.description,
                    date: row.date,
                    month: row.month,
                    createdAt: row.created_at
                };
            }
        });

        const budgets = {};
        if (dbType === 'space') {
            budgetsResult.rows.forEach(row => {
                budgets[row.category] = parseFloat(row.budget_amount);
            });
        } else {
            if (budgetsResult.rows.length > 0) {
                budgets.food = parseFloat(budgetsResult.rows[0].food);
                budgets.transport = parseFloat(budgetsResult.rows[0].transport);
                budgets.utilities = parseFloat(budgetsResult.rows[0].utilities);
                budgets.entertainment = parseFloat(budgetsResult.rows[0].entertainment);
            }
        }

        const savingsGoals = goalsResult.rows.map(row => {
            if (dbType === 'space') {
                return {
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
                };
            } else {
                return {
                    id: row.goal_id,
                    name: row.name,
                    target: parseFloat(row.target),
                    current: parseFloat(row.current),
                    deadline: row.deadline,
                    createdAt: row.created_at
                };
            }
        });

        res.json({
            habits,
            transactions,
            budgets,
            savingsGoals,
            database: dbType,
            lastSync: userResult.rows[0].last_login
        });

    } catch (error) {
        console.error('Get data error:', error);
        res.status(500).json({ error: 'Failed to retrieve data', details: error.message });
    }
});

// Get or create default user
app.get('/api/user/default', async (req, res) => {
    try {
        const { database } = req.query;
        const user = await getOrCreateDefaultUser(database);
        res.json({
            userId: user.id,
            username: user.username,
            email: user.email,
            database: database || dbManager.defaultDB,
            preferences: user.preferences || {},
            createdAt: user.created_at
        });
    } catch (error) {
        console.error('Default user error:', error);
        res.status(500).json({ error: 'Failed to get/create user', details: error.message });
    }
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
    try {
        const railwayInfo = dbManager.enableRailwayDB ? await dbManager.getDatabaseInfo('railway') : null;
        const spaceInfo = dbManager.enableSpaceDB ? await dbManager.getDatabaseInfo('space') : null;
        
        res.json({ 
            status: 'OK', 
            timestamp: new Date(),
            defaultDatabase: dbManager.defaultDB,
            databases: {
                railway: railwayInfo,
                space: spaceInfo
            }
        });
    } catch (error) {
        res.status(500).json({ 
            status: 'ERROR', 
            timestamp: new Date(),
            error: error.message 
        });
    }
});

// Database info endpoint
app.get('/api/databases', async (req, res) => {
    try {
        const railwayInfo = dbManager.enableRailwayDB ? await dbManager.getDatabaseInfo('railway') : null;
        const spaceInfo = dbManager.enableSpaceDB ? await dbManager.getDatabaseInfo('space') : null;
        
        res.json({
            service: 'Habit & Finance Tracker',
            defaultDatabase: dbManager.defaultDB,
            databases: {
                railway: railwayInfo,
                space: spaceInfo
            },
            features: [
                'Multi-Database Support',
                'Railway PostgreSQL',
                'Space Database',
                'Enhanced Features',
                'Mobile PWA Support',
                'Real-time Sync'
            ]
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get database info', details: error.message });
    }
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
async function startServer() {
    // Test connections
    await testConnections();
    
    app.listen(PORT, () => {
        console.log(`🚀 Multi-Database server running on port ${PORT}`);
        console.log(`🌍 Default Database: ${dbManager.defaultDB}`);
        console.log(`🚂 Railway PostgreSQL: ${dbManager.enableRailwayDB ? 'Enabled' : 'Disabled'}`);
        console.log(`🌌 Space Database: ${dbManager.enableSpaceDB ? 'Enabled' : 'Disabled'}`);
        console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
        console.log(`📱 Mobile Ready: Yes`);
    });
}

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, shutting down gracefully');
    await railwayPool.end();
    await spacePool.end();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('SIGINT received, shutting down gracefully');
    await railwayPool.end();
    await spacePool.end();
    process.exit(0);
});

// Start the server
startServer();

module.exports = app;
