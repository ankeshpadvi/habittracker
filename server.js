const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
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
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/habit-finance-tracker', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
})
.then(() => {
    console.log('✅ Connected to MongoDB successfully');
})
.catch((error) => {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
});

// User Schema
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    lastSync: { type: Date, default: Date.now }
});

// Habit Schema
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

// Transaction Schema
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

// Budget Schema
const budgetSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    food: { type: Number, default: 5000 },
    transport: { type: Number, default: 2000 },
    utilities: { type: Number, default: 3000 },
    entertainment: { type: Number, default: 2000 },
    lastModified: { type: Date, default: Date.now }
});

// Savings Goal Schema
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
const User = mongoose.model('User', userSchema);
const Habit = mongoose.model('Habit', habitSchema);
const Transaction = mongoose.model('Transaction', transactionSchema);
const Budget = mongoose.model('Budget', budgetSchema);
const SavingsGoal = mongoose.model('SavingsGoal', savingsGoalSchema);

// Helper function to get or create user (for demo purposes, using a default user)
async function getOrCreateDefaultUser() {
    let user = await User.findOne({ username: 'demo_user' });
    if (!user) {
        user = new User({
            username: 'demo_user',
            email: 'demo@example.com',
            password: 'demo_password' // In production, this should be hashed
        });
        await user.save();
    }
    return user;
}

// API Routes

// Sync all data for a user
app.post('/api/sync/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const { habits, transactions, budgets, savingsGoals, lastSync } = req.body;

        // Verify user exists
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Sync habits
        if (habits) {
            for (const habit of habits) {
                await Habit.findOneAndUpdate(
                    { userId, id: habit.id },
                    { ...habit, userId, lastModified: new Date() },
                    { upsert: true, new: true }
                );
            }
        }

        // Sync transactions
        if (transactions) {
            for (const transaction of transactions) {
                await Transaction.findOneAndUpdate(
                    { userId, id: transaction.id },
                    { ...transaction, userId },
                    { upsert: true, new: true }
                );
            }
        }

        // Sync budgets
        if (budgets) {
            await Budget.findOneAndUpdate(
                { userId },
                { ...budgets, userId },
                { upsert: true, new: true }
            );
        }

        // Sync savings goals
        if (savingsGoals) {
            for (const goal of savingsGoals) {
                await SavingsGoal.findOneAndUpdate(
                    { userId, id: goal.id },
                    { ...goal, userId },
                    { upsert: true, new: true }
                );
            }
        }

        // Update last sync time
        await User.findByIdAndUpdate(userId, { lastSync: new Date() });

        res.json({ 
            success: true, 
            message: 'Data synced successfully',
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
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Get all data
        const habits = await Habit.find({ userId, isActive: true }).sort({ createdAt: -1 });
        const transactions = await Transaction.find({ userId }).sort({ date: -1 });
        const budgets = await Budget.findOne({ userId });
        const savingsGoals = await SavingsGoal.find({ userId }).sort({ createdAt: -1 });

        res.json({
            habits,
            transactions,
            budgets: budgets || {},
            savingsGoals,
            lastSync: user.lastSync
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
            userId: user._id,
            username: user.username,
            email: user.email,
            createdAt: user.createdAt
        });
    } catch (error) {
        console.error('Default user error:', error);
        res.status(500).json({ error: 'Failed to get/create user', details: error.message });
    }
});

// Add specific endpoints for individual operations

// Habit endpoints
app.post('/api/habits/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const habit = new Habit({ ...req.body, userId });
        await habit.save();
        res.status(201).json(habit);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create habit', details: error.message });
    }
});

app.put('/api/habits/:userId/:habitId', async (req, res) => {
    try {
        const { userId, habitId } = req.params;
        const habit = await Habit.findOneAndUpdate(
            { userId, id: habitId },
            { ...req.body, lastModified: new Date() },
            { new: true }
        );
        res.json(habit);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update habit', details: error.message });
    }
});

app.delete('/api/habits/:userId/:habitId', async (req, res) => {
    try {
        const { userId, habitId } = req.params;
        await Habit.findOneAndUpdate(
            { userId, id: habitId },
            { isActive: false, lastModified: new Date() }
        );
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete habit', details: error.message });
    }
});

// Transaction endpoints
app.post('/api/transactions/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const transaction = new Transaction({ ...req.body, userId });
        await transaction.save();
        res.status(201).json(transaction);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create transaction', details: error.message });
    }
});

app.delete('/api/transactions/:userId/:transactionId', async (req, res) => {
    try {
        const { userId, transactionId } = req.params;
        await Transaction.findOneAndDelete({ userId, id: transactionId });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete transaction', details: error.message });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        timestamp: new Date(),
        mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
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
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📊 MongoDB connected: ${mongoose.connection.readyState === 1 ? 'Yes' : 'No'}`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, shutting down gracefully');
    await mongoose.connection.close();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('SIGINT received, shutting down gracefully');
    await mongoose.connection.close();
    process.exit(0);
});

module.exports = app;
