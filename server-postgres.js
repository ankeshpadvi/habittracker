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

// PostgreSQL connection
const { Pool } = require('pg');

const pool = new Pool({
    host: process.env.POSTGRES_HOST || 'localhost',
    port: process.env.POSTGRES_PORT || 5432,
    database: process.env.POSTGRES_DATABASE || 'habit_tracker',
    user: process.env.POSTGRES_USERNAME || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'password',
    ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
    max: parseInt(process.env.POSTGRES_POOL_MAX) || 20,
    idleTimeoutMillis: parseInt(process.env.POSTGRES_IDLE_TIMEOUT) || 30000,
    connectionTimeoutMillis: 2000,
});

// Test PostgreSQL connection
pool.query('SELECT NOW()')
    .then(() => {
        console.log('✅ Connected to PostgreSQL successfully');
    })
    .catch((error) => {
        console.error('❌ PostgreSQL connection error:', error);
        process.exit(1);
    });

// Create tables if they don't exist
async function createTables() {
    const queries = [
        // Users table
        `CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            username VARCHAR(255) UNIQUE NOT NULL,
            email VARCHAR(255) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            last_sync TIMESTAMP WITH TIME ZONE
        )`,
        
        // Habits table
        `CREATE TABLE IF NOT EXISTS habits (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            habit_id INTEGER NOT NULL,
            name VARCHAR(255) NOT NULL,
            category VARCHAR(100) NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            completed_dates JSONB,
            streak INTEGER DEFAULT 0,
            is_active BOOLEAN DEFAULT TRUE,
            last_modified TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )`,
        
        // Transactions table
        `CREATE TABLE IF NOT EXISTS transactions (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            transaction_id INTEGER NOT NULL,
            type VARCHAR(20) NOT NULL CHECK (type IN ('income', 'expense')),
            amount DECIMAL(12,2) NOT NULL,
            category VARCHAR(100) NOT NULL,
            description TEXT NOT NULL,
            date DATE NOT NULL,
            month VARCHAR(7) NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )`,
        
        // Budgets table
        `CREATE TABLE IF NOT EXISTS budgets (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            food DECIMAL(10,2) DEFAULT 5000,
            transport DECIMAL(10,2) DEFAULT 2000,
            utilities DECIMAL(10,2) DEFAULT 3000,
            entertainment DECIMAL(10,2) DEFAULT 2000,
            last_modified TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )`,
        
        // Savings goals table
        `CREATE TABLE IF NOT EXISTS savings_goals (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            goal_id INTEGER NOT NULL,
            name VARCHAR(255) NOT NULL,
            target DECIMAL(12,2) NOT NULL,
            current DECIMAL(12,2) DEFAULT 0,
            deadline DATE NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )`,
        
        // Indexes for performance
        `CREATE INDEX IF NOT EXISTS idx_habits_user_id ON habits(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_habits_category ON habits(category)`,
        `CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date)`,
        `CREATE INDEX IF NOT EXISTS idx_transactions_month ON transactions(month)`
    ];

    for (const query of queries) {
        try {
            await pool.query(query);
        } catch (error) {
            console.error('Error creating table:', error);
        }
    }
    
    console.log('✅ PostgreSQL tables created/verified');
}

// Helper function to get or create default user
async function getOrCreateDefaultUser() {
    const client = await pool.connect();
    try {
        // Check if user exists
        const result = await client.query(
            'SELECT * FROM users WHERE username = $1',
            ['demo_user']
        );
        
        if (result.rows.length === 0) {
            // Create new user
            const hashedPassword = await bcrypt.hash('demo_password', 10);
            const insertResult = await client.query(
                'INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING *',
                ['demo_user', 'demo@example.com', hashedPassword]
            );
            
            console.log('✅ Created default user');
            return insertResult.rows[0];
        } else {
            return result.rows[0];
        }
    } finally {
        client.release();
    }
}

// API Routes

// Sync all data for a user
app.post('/api/sync/:userId', async (req, res) => {
    const client = await pool.connect();
    try {
        const { userId } = req.params;
        const { habits, transactions, budgets, savingsGoals, lastSync } = req.body;

        // Verify user exists
        const userResult = await client.query(
            'SELECT id FROM users WHERE id = $1',
            [userId]
        );
        
        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Sync habits
        if (habits && habits.length > 0) {
            for (const habit of habits) {
                await client.query(`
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
                    habit.createdAt, JSON.stringify(habit.completedDates), 
                    habit.streak, habit.isActive, habit.lastModified || new Date()
                ]);
            }
        }

        // Sync transactions
        if (transactions && transactions.length > 0) {
            for (const transaction of transactions) {
                await client.query(`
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

        // Sync budgets
        if (budgets) {
            await client.query(`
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

        // Sync savings goals
        if (savingsGoals && savingsGoals.length > 0) {
            for (const goal of savingsGoals) {
                await client.query(`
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
                    goal.current, goal.deadline, goal.createdAt
                ]);
            }
        }

        // Update last sync time
        await client.query(
            'UPDATE users SET last_sync = $1 WHERE id = $2',
            [new Date(), userId]
        );

        res.json({ 
            success: true, 
            message: 'Data synced successfully',
            syncTime: new Date()
        });

    } catch (error) {
        console.error('Sync error:', error);
        res.status(500).json({ error: 'Sync failed', details: error.message });
    } finally {
        client.release();
    }
});

// Get all data for a user
app.get('/api/data/:userId', async (req, res) => {
    const client = await pool.connect();
    try {
        const { userId } = req.params;

        // Verify user exists
        const userResult = await client.query(
            'SELECT * FROM users WHERE id = $1',
            [userId]
        );
        
        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Get all data
        const habitsResult = await client.query(
            'SELECT * FROM habits WHERE user_id = $1 AND is_active = true ORDER BY created_at DESC',
            [userId]
        );
        
        const transactionsResult = await client.query(
            'SELECT * FROM transactions WHERE user_id = $1 ORDER BY date DESC',
            [userId]
        );
        
        const budgetsResult = await client.query(
            'SELECT * FROM budgets WHERE user_id = $1',
            [userId]
        );
        
        const goalsResult = await client.query(
            'SELECT * FROM savings_goals WHERE user_id = $1 ORDER BY created_at DESC',
            [userId]
        );

        // Format data
        const habits = habitsResult.rows.map(row => ({
            id: row.habit_id,
            name: row.name,
            category: row.category,
            createdAt: row.created_at,
            completedDates: row.completed_dates || [],
            streak: row.streak,
            isActive: row.is_active,
            lastModified: row.last_modified
        }));

        const transactions = transactionsResult.rows.map(row => ({
            id: row.transaction_id,
            type: row.type,
            amount: parseFloat(row.amount),
            category: row.category,
            description: row.description,
            date: row.date,
            month: row.month,
            createdAt: row.created_at
        }));

        const budgets = budgetsResult.rows.length > 0 ? {
            food: parseFloat(budgetsResult.rows[0].food),
            transport: parseFloat(budgetsResult.rows[0].transport),
            utilities: parseFloat(budgetsResult.rows[0].utilities),
            entertainment: parseFloat(budgetsResult.rows[0].entertainment)
        } : {};

        const savingsGoals = goalsResult.rows.map(row => ({
            id: row.goal_id,
            name: row.name,
            target: parseFloat(row.target),
            current: parseFloat(row.current),
            deadline: row.deadline,
            createdAt: row.created_at
        }));

        res.json({
            habits,
            transactions,
            budgets,
            savingsGoals,
            lastSync: userResult.rows[0].last_sync
        });

    } catch (error) {
        console.error('Get data error:', error);
        res.status(500).json({ error: 'Failed to retrieve data', details: error.message });
    } finally {
        client.release();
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
            createdAt: user.created_at
        });
    } catch (error) {
        console.error('Default user error:', error);
        res.status(500).json({ error: 'Failed to get/create user', details: error.message });
    }
});

// Add specific endpoints for individual operations

// Habit endpoints
app.post('/api/habits/:userId', async (req, res) => {
    const client = await pool.connect();
    try {
        const { userId } = req.params;
        const habit = req.body;
        
        const result = await client.query(`
            INSERT INTO habits (user_id, habit_id, name, category, created_at, completed_dates, streak, is_active, last_modified)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *
        `, [
            userId, habit.id, habit.name, habit.category, 
            habit.createdAt, JSON.stringify(habit.completedDates || []), 
            habit.streak || 0, habit.isActive !== false, new Date()
        ]);
        
        res.status(201).json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create habit', details: error.message });
    } finally {
        client.release();
    }
});

app.put('/api/habits/:userId/:habitId', async (req, res) => {
    const client = await pool.connect();
    try {
        const { userId, habitId } = req.params;
        const habitData = req.body;
        
        const result = await client.query(`
            UPDATE habits 
            SET name = $1, category = $2, completed_dates = $3, streak = $4, is_active = $5, last_modified = $6
            WHERE user_id = $7 AND habit_id = $8
            RETURNING *
        `, [
            habitData.name, habitData.category, JSON.stringify(habitData.completedDates || []), 
            habitData.streak || 0, habitData.isActive !== false, new Date(), userId, habitId
        ]);
        
        res.json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update habit', details: error.message });
    } finally {
        client.release();
    }
});

app.delete('/api/habits/:userId/:habitId', async (req, res) => {
    const client = await pool.connect();
    try {
        const { userId, habitId } = req.params;
        
        await client.query(
            'UPDATE habits SET is_active = false, last_modified = $1 WHERE user_id = $2 AND habit_id = $3',
            [new Date(), userId, habitId]
        );
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete habit', details: error.message });
    } finally {
        client.release();
    }
});

// Transaction endpoints
app.post('/api/transactions/:userId', async (req, res) => {
    const client = await pool.connect();
    try {
        const { userId } = req.params;
        const transaction = req.body;
        
        const result = await client.query(`
            INSERT INTO transactions (user_id, transaction_id, type, amount, category, description, date, month, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *
        `, [
            userId, transaction.id, transaction.type, transaction.amount, 
            transaction.category, transaction.description, transaction.date, 
            transaction.month, transaction.createdAt || new Date()
        ]);
        
        res.status(201).json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create transaction', details: error.message });
    } finally {
        client.release();
    }
});

app.delete('/api/transactions/:userId/:transactionId', async (req, res) => {
    const client = await pool.connect();
    try {
        const { userId, transactionId } = req.params;
        
        await client.query(
            'DELETE FROM transactions WHERE user_id = $1 AND transaction_id = $2',
            [userId, transactionId]
        );
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete transaction', details: error.message });
    } finally {
        client.release();
    }
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
    try {
        const result = await pool.query('SELECT NOW()');
        res.json({ 
            status: 'OK', 
            timestamp: new Date(),
            database: 'postgresql',
            connected: true,
            database_time: result.rows[0].now
        });
    } catch (error) {
        res.status(500).json({ 
            status: 'ERROR', 
            timestamp: new Date(),
            database: 'postgresql',
            connected: false,
            error: error.message 
        });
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

// Start server and create tables
async function startServer() {
    await createTables();
    
    app.listen(PORT, () => {
        console.log(`🚀 Server running on port ${PORT}`);
        console.log(`🗄️  Database: PostgreSQL`);
        console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
    });
}

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, shutting down gracefully');
    await pool.end();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('SIGINT received, shutting down gracefully');
    await pool.end();
    process.exit(0);
});

// Start the server
startServer();

module.exports = app;
