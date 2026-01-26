# MongoDB Atlas Cloud Database Setup Guide

This guide will help you set up MongoDB Atlas (cloud database) for your Habit & Finance Tracker application.

## 🚀 Quick Setup (5 Minutes)

### Step 1: Create MongoDB Atlas Account

1. **Visit MongoDB Atlas**: https://www.mongodb.com/cloud/atlas
2. **Sign Up**: 
   - Click "Start Free" 
   - Sign up with Google, GitHub, or email
   - Verify your email address

### Step 2: Create Your First Cluster

1. **Build a Cluster**:
   - Click "Build a Cluster"
   - Select **M0 Sandbox** (FREE - 512MB)
   - Choose **Cloud Provider**: AWS (recommended)
   - Choose **Region**: Select nearest region (e.g., Mumbai, Singapore)
   - **Cluster Name**: `habit-tracker-cluster`
   - Click "Create Cluster"

### Step 3: Configure Network Access

1. **Add IP Address**:
   - Go to "Network Access" in left menu
   - Click "Add IP Address"
   - Select **"Allow Access from Anywhere"** (0.0.0.0/0)
   - Click "Confirm"

### Step 4: Create Database User

1. **Create User**:
   - Go to "Database Access" in left menu
   - Click "Add New Database User"
   - **Username**: `habittracker`
   - **Password**: Create strong password (save it!)
   - **Database User Privileges**: Read and write to any database
   - Click "Add User"

### Step 5: Get Connection String

1. **Get Connection Details**:
   - Go to "Clusters" → Click "Connect" on your cluster
   - Select **"Drivers"**
   - Copy the connection string

2. **Update Connection String**:
   Replace `<password>` with your actual password:
   ```
   mongodb+srv://habittracker:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/habit-finance-tracker?retryWrites=true&w=majority
   ```

### Step 6: Configure Your App

1. **Update .env file**:
   ```bash
   cp .env.example .env
   ```

2. **Edit .env**:
   ```env
   MONGODB_URI=mongodb+srv://habittracker:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/habit-finance-tracker?retryWrites=true&w=majority
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   PORT=3000
   FRONTEND_URL=http://localhost:8000
   ```

### Step 7: Start Your Application

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start Backend Server**:
   ```bash
   npm run dev
   ```

3. **Start Frontend**:
   ```bash
   python3 -m http.server 8000
   ```

4. **Open Application**:
   Visit `http://localhost:8000`

## 📱 Mobile Setup (Optional)

### MongoDB Atlas Mobile App

1. **Download App**: 
   - iOS: App Store
   - Android: Google Play Store

2. **Login**: Use your Atlas credentials
3. **Monitor**: View your database from mobile

## 🔧 Advanced Configuration

### Connection String Options

```env
# Standard Connection
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/dbname

# With SSL (Recommended)
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/dbname?ssl=true

# With Connection Pooling
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/dbname?maxPoolSize=10

# Full Production Setup
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/dbname?ssl=true&retryWrites=true&w=majority&maxPoolSize=10
```

### Environment Variables Explained

```env
# Database Connection
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/habit-finance-tracker

# Security
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRE=7d

# Server Configuration
PORT=3000
NODE_ENV=development

# CORS (Frontend URL)
FRONTEND_URL=http://localhost:8000

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

## 🛡️ Security Best Practices

### 1. Use Strong Passwords
```
Good: H@bitTr@cker2024!#$
Bad: password123
```

### 2. Limit IP Access (Production)
Instead of "Allow from Anywhere":
- Add your specific IP address
- Use VPN for additional security
- Regularly review allowed IPs

### 3. Enable Database Encryption
```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/dbname?ssl=true&authSource=admin
```

### 4. Regular Backups
- Atlas provides automatic backups
- Enable point-in-time recovery
- Test backup restoration

## 📊 Monitoring Your Cluster

### Atlas Dashboard Features

1. **Metrics Tab**:
   - CPU usage
   - Memory usage
   - Disk space
   - Network I/O

2. **Performance Advisor**:
   - Query optimization suggestions
   - Index recommendations
   - Slow query analysis

3. **Alerts**:
   - Set up email notifications
   - Monitor cluster health
   - Custom alert rules

### Free Tier Limitations

| Feature | M0 Free Tier | Paid Tiers |
|---------|---------------|------------|
| Storage | 512MB | Unlimited |
| RAM | Shared | Dedicated |
| Connections | 500 | Unlimited |
| Backups | Daily | Continuous |
| Support | Community | 24/7 |

## 🔍 Troubleshooting

### Common Issues

#### 1. Connection Timeout
```bash
# Error: "Connection timeout"
Solution: Check IP whitelist in Network Access
```

#### 2. Authentication Failed
```bash
# Error: "Authentication failed"
Solution: Verify username and password in connection string
```

#### 3. Network Access Denied
```bash
# Error: "Network access denied"
Solution: Add your IP to whitelist or use "Allow from Anywhere"
```

#### 4. Cluster Not Ready
```bash
# Error: "Cluster not available"
Solution: Wait for cluster to initialize (2-5 minutes)
```

### Debug Connection

```javascript
// Test connection in Node.js
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Connected to Atlas'))
  .catch(err => console.error('❌ Connection failed:', err));
```

### Connection Test Script

```bash
# Create test file
node -e "
const mongoose = require('mongoose');
mongoose.connect('your-connection-string')
  .then(() => console.log('✅ Atlas connection successful'))
  .catch(err => console.error('❌ Connection failed:', err.message));
"
```

## 🚀 Production Deployment

### Upgrade from Free Tier

When you're ready for production:

1. **Scale Up**: M10+ cluster for better performance
2. **Enable Backups**: Continuous backup protection
3. **Add Monitoring**: Advanced monitoring and alerts
4. **Multi-Region**: Global distribution for low latency

### Connection Pooling

```env
# Production connection string
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/dbname?ssl=true&retryWrites=true&w=majority&maxPoolSize=20&minPoolSize=5
```

### Environment-Specific Configs

```env
# Development (.env.development)
MONGODB_URI=mongodb+srv://dev-user:password@cluster-dev.mongodb.net/habit-tracker-dev

# Production (.env.production)
MONGODB_URI=mongodb+srv://prod-user:password@cluster-prod.mongodb.net/habit-tracker-prod
```

## 📈 Scaling Your Application

### When to Upgrade

- **Storage > 400MB**: Upgrade to M10+
- **High Traffic**: M20+ for better performance
- **Multiple Users**: M30+ for concurrent connections
- **Global Users**: Multi-region clusters

### Performance Optimization

1. **Add Indexes**:
```javascript
// Server.js - Add these indexes
db.habits.createIndex({userId: 1, id: 1});
db.transactions.createIndex({userId: 1, date: -1});
db.budgets.createIndex({userId: 1});
```

2. **Use Aggregation Pipelines**:
```javascript
// Example: Get monthly spending
db.transactions.aggregate([
  {$match: {userId: ObjectId("..."), type: "expense"}},
  {$group: {_id: "$month", total: {$sum: "$amount"}}},
  {$sort: {_id: -1}}
]);
```

## 🆘 Support Resources

### MongoDB Documentation
- Official Docs: https://docs.mongodb.com/manual/
- Atlas Docs: https://docs.atlas.mongodb.com/
- Node.js Driver: https://mongodb.github.io/node-mongodb-native/

### Community Support
- MongoDB Community: https://www.mongodb.com/community
- Stack Overflow: https://stackoverflow.com/questions/tagged/mongodb
- Reddit: r/MongoDB

### MongoDB University
- Free Courses: https://university.mongodb.com/
- M001: MongoDB Basics
- M220JS: MongoDB for Node.js

## 🎉 Success Checklist

- [x] MongoDB Atlas account created
- [x] Free M0 cluster created
- [x] Network access configured
- [x] Database user created
- [x] Connection string obtained
- [x] .env file configured
- [x] Dependencies installed
- [x] Backend server running
- [x] Frontend accessible
- [x] Data syncing to Atlas

Your Habit & Finance Tracker is now running with MongoDB Atlas cloud database! 🎊

## 📞 Need Help?

If you encounter any issues:
1. Check the MongoDB Atlas status page
2. Review your connection string
3. Verify IP whitelist settings
4. Check your .env configuration
5. Look at server console logs

Happy tracking! 🚀
