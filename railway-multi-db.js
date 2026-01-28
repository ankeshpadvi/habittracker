// Multi-Database Setup for Railway
// Creates both Railway PostgreSQL and Space Database

const { Pool } = require('pg');

// Railway PostgreSQL Configuration
const railwayPool = new Pool({
    host: process.env.POSTGRES_HOST || 'turntable.proxy.rlwy.net',
    port: process.env.POSTGRES_PORT || 47384,
    database: process.env.POSTGRES_DATABASE || 'railway',
    user: process.env.POSTGRES_USERNAME || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'cPZGYjhqTyuItqRHDGoeVqEomiBIWEiU',
    ssl: { rejectUnauthorized: false }
});

// Space Database Configuration
const spacePool = new Pool({
    host: process.env.SPACE_HOST || 'turntable.proxy.rlwy.net',
    port: process.env.SPACE_PORT || 47384,
    database: process.env.SPACE_DATABASE || 'habit_tracker_space',
    user: process.env.SPACE_USERNAME || 'postgres',
    password: process.env.SPACE_PASSWORD || 'cPZGYjhqTyuItqRHDGoeVqEomiBIWEiU',
    ssl: { rejectUnauthorized: false }
});

async function createRailwayTables() {
    console.log('🚂 Creating Railway PostgreSQL tables...');
    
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
        
        // Railway indexes
        `CREATE INDEX IF NOT EXISTS idx_railway_habits_user_id ON habits(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_railway_habits_category ON habits(category)`,
        `CREATE INDEX IF NOT EXISTS idx_railway_transactions_user_id ON transactions(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_railway_transactions_date ON transactions(date)`,
        `CREATE INDEX IF NOT EXISTS idx_railway_transactions_month ON transactions(month)`
    ];

    for (const query of queries) {
        try {
            await railwayPool.query(query);
            console.log('✅ Railway query executed successfully');
        } catch (error) {
            console.error('❌ Railway query error:', error.message);
        }
    }
    
    console.log('🎉 Railway PostgreSQL tables created successfully!');
}

async function createSpaceTables() {
    console.log('🌌 Creating Space Database tables...');
    
    // First enable extensions
    const extensions = [
        'CREATE EXTENSION IF NOT EXISTS "uuid-ossp"',
        'CREATE EXTENSION IF NOT EXISTS "pg_trgm"',
        'CREATE EXTENSION IF NOT EXISTS "btree_gin"'
    ];
    
    for (const ext of extensions) {
        try {
            await spacePool.query(ext);
            console.log('✅ Extension created:', ext);
        } catch (error) {
            console.error('❌ Extension error:', error.message);
        }
    }
    
    const queries = [
        // Users table (Space enhanced)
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
        
        // Habits table (Space enhanced)
        `CREATE TABLE IF NOT EXISTS habits (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            habit_id INTEGER NOT NULL,
            name VARCHAR(255) NOT NULL,
            description TEXT,
            category VARCHAR(100) NOT NULL,
            color VARCHAR(7) DEFAULT '#9333ea',
            icon VARCHAR(50) DEFAULT '🎯',
            difficulty VARCHAR(20) DEFAULT 'medium',
            target_frequency INTEGER DEFAULT 1,
            frequency_unit VARCHAR(20) DEFAULT 'daily',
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
        
        // Transactions table (Space enhanced)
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
        
        // Budgets table (Space enhanced)
        `CREATE TABLE IF NOT EXISTS budgets (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            category VARCHAR(100) NOT NULL,
            budget_amount DECIMAL(12,2) NOT NULL,
            spent_amount DECIMAL(12,2) DEFAULT 0.00,
            period_type VARCHAR(20) DEFAULT 'monthly',
            start_date DATE NOT NULL,
            end_date DATE NOT NULL,
            alert_threshold DECIMAL(5,2) DEFAULT 80.00,
            is_active BOOLEAN DEFAULT true,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            metadata JSONB DEFAULT '{}'
        )`,
        
        // Savings goals table (Space enhanced)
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
            priority VARCHAR(20) DEFAULT 'medium',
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
        
        // Analytics table (Space only)
        `CREATE TABLE IF NOT EXISTS analytics (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            metric_type VARCHAR(50) NOT NULL,
            metric_data JSONB NOT NULL,
            date DATE NOT NULL,
            period_type VARCHAR(20) NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )`,
        
        // Space indexes
        `CREATE INDEX IF NOT EXISTS idx_space_users_username ON users(username)`,
        `CREATE INDEX IF NOT EXISTS idx_space_users_email ON users(email)`,
        `CREATE INDEX IF NOT EXISTS idx_space_habits_user_id ON habits(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_space_habits_category ON habits(category)`,
        `CREATE INDEX IF NOT EXISTS idx_space_habits_active ON habits(is_active)`,
        `CREATE INDEX IF NOT EXISTS idx_space_transactions_user_id ON transactions(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_space_transactions_date ON transactions(date)`,
        `CREATE INDEX IF NOT EXISTS idx_space_transactions_month ON transactions(month)`,
        `CREATE INDEX IF NOT EXISTS idx_space_transactions_category ON transactions(category)`,
        `CREATE INDEX IF NOT EXISTS idx_space_budgets_user_id ON budgets(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_space_savings_goals_user_id ON savings_goals(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_space_savings_goals_active ON savings_goals(is_active)`,
        
        // GIN indexes for JSONB
        `CREATE INDEX IF NOT EXISTS idx_space_habits_tags ON habits USING GIN(tags)`,
        `CREATE INDEX IF NOT EXISTS idx_space_habits_metadata ON habits USING GIN(metadata)`,
        `CREATE INDEX IF NOT EXISTS idx_space_transactions_tags ON transactions USING GIN(tags)`,
        `CREATE INDEX IF NOT EXISTS idx_space_transactions_metadata ON transactions USING GIN(metadata)`,
        `CREATE INDEX IF NOT EXISTS idx_space_users_preferences ON users USING GIN(preferences)`,
        `CREATE INDEX IF NOT EXISTS idx_space_users_metadata ON users USING GIN(metadata)`,
        
        // Full-text search indexes
        `CREATE INDEX IF NOT EXISTS idx_space_habits_name_search ON habits USING GIN(to_tsvector('english', name))`,
        `CREATE INDEX IF NOT EXISTS idx_space_transactions_description_search ON transactions USING GIN(to_tsvector('english', description))`
    ];

    for (const query of queries) {
        try {
            await spacePool.query(query);
            console.log('✅ Space query executed successfully');
        } catch (error) {
            console.error('❌ Space query error:', error.message);
        }
    }
    
    console.log('🎉 Space Database tables created successfully!');
}

async function createDefaultUsers() {
    console.log('👥 Creating default users...');
    
    // Create default user in Railway
    try {
        await railwayPool.query(`
            INSERT INTO users (username, email, password) 
            VALUES ('demo_user', 'demo@example.com', 'demo_password')
            ON CONFLICT (username) DO NOTHING
        `);
        console.log('✅ Default user created in Railway PostgreSQL');
    } catch (error) {
        console.error('❌ Railway user creation error:', error.message);
    }
    
    // Create default user in Space
    try {
        await spacePool.query(`
            INSERT INTO users (username, email, password_hash, preferences)
            VALUES ('demo_user', 'demo@example.com', 'demo_password_hash', '{"theme": "dark", "notifications": true}')
            ON CONFLICT (username) DO NOTHING
        `);
        console.log('✅ Default user created in Space Database');
    } catch (error) {
        console.error('❌ Space user creation error:', error.message);
    }
}

async function verifyDatabases() {
    console.log('🔍 Verifying both databases...');
    
    try {
        // Verify Railway
        const railwayResult = await railwayPool.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public' 
            ORDER BY table_name
        `);
        
        console.log('🚂 Railway PostgreSQL tables:');
        railwayResult.rows.forEach(row => {
            console.log(`  - ${row.table_name}`);
        });
        
        // Verify Space
        const spaceResult = await spacePool.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public' 
            ORDER BY table_name
        `);
        
        console.log('🌌 Space Database tables:');
        spaceResult.rows.forEach(row => {
            console.log(`  - ${row.table_name}`);
        });
        
        console.log('🎉 Both databases are ready!');
        
    } catch (error) {
        console.error('❌ Verification error:', error.message);
    }
}

async function main() {
    console.log('🚀 Creating Multi-Database Setup on Railway');
    console.log('==========================================');
    
    try {
        // Create Railway tables
        await createRailwayTables();
        
        // Create Space tables
        await createSpaceTables();
        
        // Create default users
        await createDefaultUsers();
        
        // Verify both databases
        await verifyDatabases();
        
        console.log('\n🎉 Multi-Database setup complete!');
        console.log('📱 Your habit tracker can now use both databases!');
        
    } catch (error) {
        console.error('❌ Setup failed:', error);
    } finally {
        await railwayPool.end();
        await spacePool.end();
    }
}

main().catch(console.error);
