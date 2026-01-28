// Space Database Configuration Manager
// Modern PostgreSQL alternative with enhanced features

const { Pool } = require('pg');

class SpaceDatabase {
    constructor() {
        this.pool = null;
        this.isConnected = false;
        this.config = {
            host: process.env.SPACE_HOST || 'localhost',
            port: process.env.SPACE_PORT || 5432,
            database: process.env.SPACE_DATABASE || 'habit_tracker_space',
            user: process.env.SPACE_USERNAME || 'postgres',
            password: process.env.SPACE_PASSWORD || 'password',
            ssl: process.env.SPACE_SSL === 'true' ? { rejectUnauthorized: false } : false,
            max: parseInt(process.env.SPACE_POOL_MAX) || 25,
            idleTimeoutMillis: parseInt(process.env.SPACE_IDLE_TIMEOUT) || 30000,
            connectionTimeoutMillis: 10000,
        };
    }

    async connect() {
        try {
            console.log('🌌 Connecting to Space Database...');
            
            this.pool = new Pool(this.config);
            
            // Test connection
            const result = await this.pool.query('SELECT version()');
            console.log('✅ Space Database connected successfully');
            console.log(`📊 PostgreSQL Version: ${result.rows[0].version}`);
            
            this.isConnected = true;
            
            // Initialize database schema
            await this.initializeSchema();
            
            return true;
        } catch (error) {
            console.error('❌ Space Database connection failed:', error);
            this.isConnected = false;
            return false;
        }
    }

    async initializeSchema() {
        console.log('🔧 Initializing Space Database schema...');
        
        const queries = [
            // Enable required extensions
            'CREATE EXTENSION IF NOT EXISTS "uuid-ossp"',
            'CREATE EXTENSION IF NOT EXISTS "pg_trgm"',
            'CREATE EXTENSION IF NOT EXISTS "btree_gin"',
            
            // Users table with enhanced features
            `CREATE TABLE IF NOT EXISTS users (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                username VARCHAR(255) UNIQUE NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                avatar_url VARCHAR(500),
                timezone VARCHAR(50) DEFAULT 'UTC',
                preferences JSONB DEFAULT '{}',
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                last_login TIMESTAMP WITH TIME ZONE,
                is_active BOOLEAN DEFAULT true,
                metadata JSONB DEFAULT '{}'
            )`,
            
            // Habits table with Space enhancements
            `CREATE TABLE IF NOT EXISTS habits (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                habit_id INTEGER NOT NULL,
                name VARCHAR(255) NOT NULL,
                description TEXT,
                category VARCHAR(100) NOT NULL,
                color VARCHAR(7) DEFAULT '#9333ea',
                icon VARCHAR(50) DEFAULT '🎯',
                difficulty VARCHAR(20) DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
                target_frequency INTEGER DEFAULT 1,
                frequency_unit VARCHAR(20) DEFAULT 'daily' CHECK (frequency_unit IN ('daily', 'weekly', 'monthly')),
                completed_dates JSONB DEFAULT '[]',
                streak_data JSONB DEFAULT '{"current": 0, "longest": 0, "last_completed": null}',
                is_active BOOLEAN DEFAULT true,
                is_public BOOLEAN DEFAULT false,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                completion_rate DECIMAL(5,2) DEFAULT 0.00,
                tags TEXT[],
                metadata JSONB DEFAULT '{}'
            )`,
            
            // Transactions table with financial features
            `CREATE TABLE IF NOT EXISTS transactions (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                transaction_id INTEGER NOT NULL,
                type VARCHAR(20) NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
                amount DECIMAL(12,2) NOT NULL,
                currency VARCHAR(3) DEFAULT 'INR',
                category VARCHAR(100) NOT NULL,
                subcategory VARCHAR(100),
                description TEXT NOT NULL,
                tags TEXT[],
                location VARCHAR(255),
                receipt_url VARCHAR(500),
                date DATE NOT NULL,
                month VARCHAR(7) NOT NULL,
                year INTEGER NOT NULL,
                quarter INTEGER NOT NULL,
                is_recurring BOOLEAN DEFAULT false,
                recurring_pattern JSONB,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                metadata JSONB DEFAULT '{}'
            )`,
            
            // Budgets table with advanced features
            `CREATE TABLE IF NOT EXISTS budgets (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                category VARCHAR(100) NOT NULL,
                budget_amount DECIMAL(12,2) NOT NULL,
                spent_amount DECIMAL(12,2) DEFAULT 0.00,
                period_type VARCHAR(20) DEFAULT 'monthly' CHECK (period_type IN ('weekly', 'monthly', 'quarterly', 'yearly')),
                start_date DATE NOT NULL,
                end_date DATE NOT NULL,
                alert_threshold DECIMAL(5,2) DEFAULT 80.00,
                is_active BOOLEAN DEFAULT true,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                metadata JSONB DEFAULT '{}'
            )`,
            
            // Savings goals with enhanced tracking
            `CREATE TABLE IF NOT EXISTS savings_goals (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                goal_id INTEGER NOT NULL,
                name VARCHAR(255) NOT NULL,
                description TEXT,
                target_amount DECIMAL(12,2) NOT NULL,
                current_amount DECIMAL(12,2) DEFAULT 0.00,
                currency VARCHAR(3) DEFAULT 'INR',
                deadline DATE,
                priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
                category VARCHAR(100),
                is_active BOOLEAN DEFAULT true,
                is_completed BOOLEAN DEFAULT false,
                completion_date DATE,
                auto_contribute BOOLEAN DEFAULT false,
                contribution_amount DECIMAL(12,2) DEFAULT 0.00,
                contribution_frequency VARCHAR(20) DEFAULT 'monthly',
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                metadata JSONB DEFAULT '{}'
            )`,
            
            // Analytics table for performance
            `CREATE TABLE IF NOT EXISTS analytics (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                metric_type VARCHAR(50) NOT NULL,
                metric_data JSONB NOT NULL,
                date DATE NOT NULL,
                period_type VARCHAR(20) NOT NULL,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            )`,
            
            // Create indexes for performance
            'CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)',
            'CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)',
            'CREATE INDEX IF NOT EXISTS idx_habits_user_id ON habits(user_id)',
            'CREATE INDEX IF NOT EXISTS idx_habits_category ON habits(category)',
            'CREATE INDEX IF NOT EXISTS idx_habits_active ON habits(is_active)',
            'CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id)',
            'CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date)',
            'CREATE INDEX IF NOT EXISTS idx_transactions_month ON transactions(month)',
            'CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category)',
            'CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type)',
            'CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON budgets(user_id)',
            'CREATE INDEX IF NOT EXISTS idx_budgets_period ON budgets(period_type)',
            'CREATE INDEX IF NOT EXISTS idx_savings_goals_user_id ON savings_goals(user_id)',
            'CREATE INDEX IF NOT EXISTS idx_savings_goals_active ON savings_goals(is_active)',
            'CREATE INDEX IF NOT EXISTS idx_analytics_user_date ON analytics(user_id, date)',
            
            // Create GIN indexes for JSONB
            'CREATE INDEX IF NOT EXISTS idx_habits_tags ON habits USING GIN(tags)',
            'CREATE INDEX IF NOT EXISTS idx_habits_metadata ON habits USING GIN(metadata)',
            'CREATE INDEX IF NOT EXISTS idx_transactions_tags ON transactions USING GIN(tags)',
            'CREATE INDEX IF NOT EXISTS idx_transactions_metadata ON transactions USING GIN(metadata)',
            'CREATE INDEX IF NOT EXISTS idx_users_preferences ON users USING GIN(preferences)',
            'CREATE INDEX IF NOT EXISTS idx_users_metadata ON users USING GIN(metadata)',
            
            // Full-text search indexes
            'CREATE INDEX IF NOT EXISTS idx_habits_name_search ON habits USING GIN(to_tsvector(\'english\', name))',
            'CREATE INDEX IF NOT EXISTS idx_transactions_description_search ON transactions USING GIN(to_tsvector(\'english\', description))'
        ];

        for (const query of queries) {
            try {
                await this.pool.query(query);
            } catch (error) {
                console.error(`Error executing query: ${query}`, error);
            }
        }
        
        console.log('✅ Space Database schema initialized');
    }

    // Enhanced query methods
    async query(text, params = []) {
        const start = Date.now();
        try {
            const result = await this.pool.query(text, params);
            const duration = Date.now() - start;
            
            if (process.env.NODE_ENV === 'development') {
                console.log(`🔍 Query executed in ${duration}ms`);
            }
            
            return result;
        } catch (error) {
            console.error('❌ Query failed:', error);
            throw error;
        }
    }

    // User management
    async createUser(userData) {
        const query = `
            INSERT INTO users (username, email, password_hash, avatar_url, timezone, preferences)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
        `;
        
        const values = [
            userData.username,
            userData.email,
            userData.passwordHash,
            userData.avatarUrl || null,
            userData.timezone || 'UTC',
            JSON.stringify(userData.preferences || {})
        ];
        
        return await this.query(query, values);
    }

    async getUserById(userId) {
        const query = 'SELECT * FROM users WHERE id = $1 AND is_active = true';
        const result = await this.query(query, [userId]);
        return result.rows[0] || null;
    }

    async getUserByUsername(username) {
        const query = 'SELECT * FROM users WHERE username = $1 AND is_active = true';
        const result = await this.query(query, [username]);
        return result.rows[0] || null;
    }

    // Habit management
    async createHabit(habitData) {
        const query = `
            INSERT INTO habits (user_id, habit_id, name, description, category, color, icon, difficulty, target_frequency, frequency_unit, tags)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            RETURNING *
        `;
        
        const values = [
            habitData.userId,
            habitData.habitId,
            habitData.name,
            habitData.description || null,
            habitData.category,
            habitData.color || '#9333ea',
            habitData.icon || '🎯',
            habitData.difficulty || 'medium',
            habitData.targetFrequency || 1,
            habitData.frequencyUnit || 'daily',
            habitData.tags || []
        ];
        
        return await this.query(query, values);
    }

    async getUserHabits(userId, includeInactive = false) {
        const query = includeInactive 
            ? 'SELECT * FROM habits WHERE user_id = $1 ORDER BY created_at DESC'
            : 'SELECT * FROM habits WHERE user_id = $1 AND is_active = true ORDER BY created_at DESC';
        
        return await this.query(query, [userId]);
    }

    async updateHabit(habitId, updates) {
        const fields = [];
        const values = [];
        let paramIndex = 1;

        for (const [key, value] of Object.entries(updates)) {
            if (key === 'tags' || key === 'metadata') {
                fields.push(`${key} = $${paramIndex}`);
                values.push(JSON.stringify(value));
            } else {
                fields.push(`${key} = $${paramIndex}`);
                values.push(value);
            }
            paramIndex++;
        }

        fields.push(`updated_at = NOW()`);
        values.push(habitId);

        const query = `UPDATE habits SET ${fields.join(', ')} WHERE id = $${paramIndex} RETURNING *`;
        return await this.query(query, values);
    }

    // Transaction management
    async createTransaction(transactionData) {
        const query = `
            INSERT INTO transactions (user_id, transaction_id, type, amount, currency, category, subcategory, description, tags, location, date, month, year, quarter, is_recurring)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
            RETURNING *
        `;
        
        const values = [
            transactionData.userId,
            transactionData.transactionId,
            transactionData.type,
            transactionData.amount,
            transactionData.currency || 'INR',
            transactionData.category,
            transactionData.subcategory || null,
            transactionData.description,
            transactionData.tags || [],
            transactionData.location || null,
            transactionData.date,
            transactionData.month,
            transactionData.year,
            transactionData.quarter,
            transactionData.isRecurring || false
        ];
        
        return await this.query(query, values);
    }

    async getUserTransactions(userId, filters = {}) {
        let query = 'SELECT * FROM transactions WHERE user_id = $1';
        const values = [userId];
        let paramIndex = 2;

        if (filters.type) {
            query += ` AND type = $${paramIndex}`;
            values.push(filters.type);
            paramIndex++;
        }

        if (filters.category) {
            query += ` AND category = $${paramIndex}`;
            values.push(filters.category);
            paramIndex++;
        }

        if (filters.startDate && filters.endDate) {
            query += ` AND date BETWEEN $${paramIndex} AND $${paramIndex + 1}`;
            values.push(filters.startDate, filters.endDate);
            paramIndex += 2;
        }

        query += ' ORDER BY date DESC';

        if (filters.limit) {
            query += ` LIMIT $${paramIndex}`;
            values.push(filters.limit);
        }

        return await this.query(query, values);
    }

    // Budget management
    async createBudget(budgetData) {
        const query = `
            INSERT INTO budgets (user_id, category, budget_amount, period_type, start_date, end_date, alert_threshold)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *
        `;
        
        const values = [
            budgetData.userId,
            budgetData.category,
            budgetData.budgetAmount,
            budgetData.periodType || 'monthly',
            budgetData.startDate,
            budgetData.endDate,
            budgetData.alertThreshold || 80
        ];
        
        return await this.query(query, values);
    }

    async getUserBudgets(userId) {
        const query = 'SELECT * FROM budgets WHERE user_id = $1 AND is_active = true ORDER BY start_date DESC';
        return await this.query(query, [userId]);
    }

    // Savings goals
    async createSavingsGoal(goalData) {
        const query = `
            INSERT INTO savings_goals (user_id, goal_id, name, description, target_amount, current_amount, currency, deadline, priority, category, auto_contribute, contribution_amount, contribution_frequency)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
            RETURNING *
        `;
        
        const values = [
            goalData.userId,
            goalData.goalId,
            goalData.name,
            goalData.description || null,
            goalData.targetAmount,
            goalData.currentAmount || 0,
            goalData.currency || 'INR',
            goalData.deadline,
            goalData.priority || 'medium',
            goalData.category || null,
            goalData.autoContribute || false,
            goalData.contributionAmount || 0,
            goalData.contributionFrequency || 'monthly'
        ];
        
        return await this.query(query, values);
    }

    async getUserSavingsGoals(userId) {
        const query = 'SELECT * FROM savings_goals WHERE user_id = $1 AND is_active = true ORDER BY deadline ASC';
        return await this.query(query, [userId]);
    }

    // Analytics
    async saveAnalytics(userId, metricType, metricData, date, periodType) {
        const query = `
            INSERT INTO analytics (user_id, metric_type, metric_data, date, period_type)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `;
        
        return await this.query(query, [userId, metricType, JSON.stringify(metricData), date, periodType]);
    }

    async getAnalytics(userId, metricType, startDate, endDate) {
        const query = `
            SELECT * FROM analytics 
            WHERE user_id = $1 AND metric_type = $2 
            AND date BETWEEN $3 AND $4 
            ORDER BY date ASC
        `;
        
        return await this.query(query, [userId, metricType, startDate, endDate]);
    }

    // Full-text search
    async searchHabits(userId, searchTerm) {
        const query = `
            SELECT * FROM habits 
            WHERE user_id = $1 AND is_active = true 
            AND to_tsvector('english', name) @@ to_tsquery('english', $2)
            ORDER BY ts_rank(to_tsvector('english', name), to_tsquery('english', $2)) DESC
        `;
        
        return await this.query(query, [userId, searchTerm]);
    }

    async searchTransactions(userId, searchTerm) {
        const query = `
            SELECT * FROM transactions 
            WHERE user_id = $1 
            AND to_tsvector('english', description) @@ to_tsquery('english', $2)
            ORDER BY ts_rank(to_tsvector('english', description), to_tsquery('english', $2)) DESC
        `;
        
        return await this.query(query, [userId, searchTerm]);
    }

    // Health check
    async healthCheck() {
        try {
            const result = await this.query('SELECT version(), NOW() as current_time');
            return {
                status: 'healthy',
                database: 'space-postgresql',
                version: result.rows[0].version,
                timestamp: result.rows[0].current_time,
                connected: this.isConnected
            };
        } catch (error) {
            return {
                status: 'unhealthy',
                database: 'space-postgresql',
                error: error.message,
                connected: false
            };
        }
    }

    // Performance metrics
    async getPerformanceMetrics() {
        try {
            const queries = [
                'SELECT count(*) as total_users FROM users',
                'SELECT count(*) as total_habits FROM habits',
                'SELECT count(*) as total_transactions FROM transactions',
                'SELECT count(*) as total_budgets FROM budgets',
                'SELECT count(*) as total_savings_goals FROM savings_goals',
                'SELECT pg_size_pretty(pg_database_size(current_database())) as database_size'
            ];

            const results = await Promise.all(queries.map(q => this.query(q)));

            return {
                users: parseInt(results[0].rows[0].total_users),
                habits: parseInt(results[1].rows[0].total_habits),
                transactions: parseInt(results[2].rows[0].total_transactions),
                budgets: parseInt(results[3].rows[0].total_budgets),
                savingsGoals: parseInt(results[4].rows[0].total_savings_goals),
                databaseSize: results[5].rows[0].database_size
            };
        } catch (error) {
            console.error('Error getting performance metrics:', error);
            return null;
        }
    }

    async disconnect() {
        if (this.pool) {
            await this.pool.end();
            this.isConnected = false;
            console.log('🔌 Disconnected from Space Database');
        }
    }
}

module.exports = SpaceDatabase;
