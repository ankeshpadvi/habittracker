// Database Configuration Manager
// Supports MongoDB, PostgreSQL, and MySQL

const mongoose = require('mongoose');
const { Pool } = require('pg');
const mysql = require('mysql2/promise');

class DatabaseManager {
    constructor() {
        this.dbType = process.env.DB_TYPE || 'mongodb';
        this.connection = null;
        this.isConnected = false;
    }

    async connect() {
        try {
            console.log(`🔗 Connecting to ${this.dbType} database...`);
            
            switch (this.dbType) {
                case 'mongodb':
                    await this.connectMongoDB();
                    break;
                case 'postgresql':
                    await this.connectPostgreSQL();
                    break;
                case 'mysql':
                    await this.connectMySQL();
                    break;
                default:
                    throw new Error(`Unsupported database type: ${this.dbType}`);
            }
            
            this.isConnected = true;
            console.log(`✅ Connected to ${this.dbType} successfully`);
            return true;
        } catch (error) {
            console.error(`❌ Failed to connect to ${this.dbType}:`, error);
            this.isConnected = false;
            return false;
        }
    }

    async connectMongoDB() {
        const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/habit-finance-tracker';
        
        await mongoose.connect(mongoUri, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        
        this.connection = mongoose.connection;
        
        // Define MongoDB schemas
        this.defineMongoSchemas();
    }

    async connectPostgreSQL() {
        const pool = new Pool({
            host: process.env.POSTGRES_HOST || 'localhost',
            port: process.env.POSTGRES_PORT || 5432,
            database: process.env.POSTGRES_DATABASE || 'habit_tracker',
            user: process.env.POSTGRES_USERNAME || 'postgres',
            password: process.env.POSTGRES_PASSWORD || 'password',
            ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
            max: 20,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 2000,
        });

        this.connection = pool;
        
        // Test connection
        const client = await pool.connect();
        await client.query('SELECT NOW()');
        client.release();
        
        // Create tables if they don't exist
        await this.createPostgreSQLTables();
    }

    async connectMySQL() {
        this.connection = await mysql.createConnection({
            host: process.env.MYSQL_HOST || 'localhost',
            port: process.env.MYSQL_PORT || 3306,
            database: process.env.MYSQL_DATABASE || 'habit_tracker',
            user: process.env.MYSQL_USERNAME || 'root',
            password: process.env.MYSQL_PASSWORD || '',
            ssl: process.env.MYSQL_SSL === 'true' ? { rejectUnauthorized: false } : false,
            acquireTimeout: 60000,
            timeout: 60000,
            reconnect: true,
        });

        // Test connection
        await this.connection.execute('SELECT 1');
        
        // Create tables if they don't exist
        await this.createMySQLTables();
    }

    // MongoDB Schema Definitions
    defineMongoSchemas() {
        const userSchema = new mongoose.Schema({
            username: { type: String, required: true, unique: true },
            email: { type: String, required: true, unique: true },
            password: { type: String, required: true },
            createdAt: { type: Date, default: Date.now },
            lastSync: { type: Date, default: Date.now }
        });

        const habitSchema = new mongoose.Schema({
            userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
            id: { type: Number, required: true },
            name: { type: String, required: true },
            category: { type: String, required: true },
            createdAt: { type: Date, required: true },
            completedDates: [String],
            streak: { type: Number, default: 0 },
            isActive: { type: Boolean, default: true },
            lastModified: { type: Date, default: Date.now }
        });

        const transactionSchema = new mongoose.Schema({
            userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
            id: { type: Number, required: true },
            type: { type: String, required: true, enum: ['income', 'expense'] },
            amount: { type: Number, required: true },
            category: { type: String, required: true },
            description: { type: String, required: true },
            date: { type: Date, required: true },
            month: { type: String, required: true },
            createdAt: { type: Date, default: Date.now }
        });

        const budgetSchema = new mongoose.Schema({
            userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
            food: { type: Number, default: 5000 },
            transport: { type: Number, default: 2000 },
            utilities: { type: Number, default: 3000 },
            entertainment: { type: Number, default: 2000 },
            lastModified: { type: Date, default: Date.now }
        });

        const savingsGoalSchema = new mongoose.Schema({
            userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
            id: { type: Number, required: true },
            name: { type: String, required: true },
            target: { type: Number, required: true },
            current: { type: Number, default: 0 },
            deadline: { type: Date, required: true },
            createdAt: { type: Date, default: Date.now }
        });

        // Create models
        this.User = mongoose.model('User', userSchema);
        this.Habit = mongoose.model('Habit', habitSchema);
        this.Transaction = mongoose.model('Transaction', transactionSchema);
        this.Budget = mongoose.model('Budget', budgetSchema);
        this.SavingsGoal = mongoose.model('SavingsGoal', savingsGoalSchema);
    }

    // PostgreSQL Table Creation
    async createPostgreSQLTables() {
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
            await this.connection.query(query);
        }
    }

    // MySQL Table Creation
    async createMySQLTables() {
        const queries = [
            // Users table
            `CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(255) UNIQUE NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_sync TIMESTAMP NULL
            )`,
            
            // Habits table
            `CREATE TABLE IF NOT EXISTS habits (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                habit_id INT NOT NULL,
                name VARCHAR(255) NOT NULL,
                category VARCHAR(100) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                completed_dates JSON,
                streak INT DEFAULT 0,
                is_active BOOLEAN DEFAULT TRUE,
                last_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )`,
            
            // Transactions table
            `CREATE TABLE IF NOT EXISTS transactions (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                transaction_id INT NOT NULL,
                type ENUM('income', 'expense') NOT NULL,
                amount DECIMAL(12,2) NOT NULL,
                category VARCHAR(100) NOT NULL,
                description TEXT NOT NULL,
                date DATE NOT NULL,
                month VARCHAR(7) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )`,
            
            // Budgets table
            `CREATE TABLE IF NOT EXISTS budgets (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                food DECIMAL(10,2) DEFAULT 5000,
                transport DECIMAL(10,2) DEFAULT 2000,
                utilities DECIMAL(10,2) DEFAULT 3000,
                entertainment DECIMAL(10,2) DEFAULT 2000,
                last_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )`,
            
            // Savings goals table
            `CREATE TABLE IF NOT EXISTS savings_goals (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                goal_id INT NOT NULL,
                name VARCHAR(255) NOT NULL,
                target DECIMAL(12,2) NOT NULL,
                current DECIMAL(12,2) DEFAULT 0,
                deadline DATE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )`,
            
            // Indexes for performance
            `CREATE INDEX IF NOT EXISTS idx_habits_user_id ON habits(user_id)`,
            `CREATE INDEX IF NOT EXISTS idx_habits_category ON habits(category)`,
            `CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id)`,
            `CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date)`,
            `CREATE INDEX IF NOT EXISTS idx_transactions_month ON transactions(month)`
        ];

        for (const query of queries) {
            await this.connection.execute(query);
        }
    }

    // Universal query methods
    async query(sql, params = []) {
        if (!this.isConnected) {
            throw new Error('Database not connected');
        }

        switch (this.dbType) {
            case 'mongodb':
                return this.queryMongoDB(sql, params);
            case 'postgresql':
                return this.queryPostgreSQL(sql, params);
            case 'mysql':
                return this.queryMySQL(sql, params);
            default:
                throw new Error(`Unsupported database type: ${this.dbType}`);
        }
    }

    async queryPostgreSQL(sql, params) {
        const client = await this.connection.connect();
        try {
            const result = await client.query(sql, params);
            return result;
        } finally {
            client.release();
        }
    }

    async queryMySQL(sql, params) {
        const [rows] = await this.connection.execute(sql, params);
        return rows;
    }

    async queryMongoDB(sql, params) {
        // MongoDB doesn't use SQL, so this would need to be implemented
        // based on the specific query requirements
        throw new Error('MongoDB queries should be handled directly with Mongoose models');
    }

    async disconnect() {
        try {
            switch (this.dbType) {
                case 'mongodb':
                    await mongoose.disconnect();
                    break;
                case 'postgresql':
                    await this.connection.end();
                    break;
                case 'mysql':
                    await this.connection.end();
                    break;
            }
            
            this.isConnected = false;
            console.log(`🔌 Disconnected from ${this.dbType}`);
        } catch (error) {
            console.error(`❌ Error disconnecting from ${this.dbType}:`, error);
        }
    }

    async healthCheck() {
        try {
            switch (this.dbType) {
                case 'mongodb':
                    await mongoose.connection.db.admin().ping();
                    break;
                case 'postgresql':
                    await this.connection.query('SELECT 1');
                    break;
                case 'mysql':
                    await this.connection.execute('SELECT 1');
                    break;
            }
            return { status: 'healthy', database: this.dbType };
        } catch (error) {
            return { status: 'unhealthy', database: this.dbType, error: error.message };
        }
    }

    getDatabaseInfo() {
        return {
            type: this.dbType,
            connected: this.isConnected,
            connection: this.connection ? 'Active' : 'None'
        };
    }
}

module.exports = DatabaseManager;
