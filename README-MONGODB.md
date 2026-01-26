# MongoDB Integration Setup Guide

This guide explains how to set up MongoDB integration for the Habit & Finance Tracker application.

## 🚀 Quick Start

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or cloud instance)
- npm or yarn

### Installation

1. **Install Dependencies**
   ```bash
   cd habittracker
   npm install
   ```

2. **Set Up Environment Variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` file with your configuration:
   ```
   MONGODB_URI=mongodb://localhost:27017/habit-finance-tracker
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   PORT=3000
   FRONTEND_URL=http://localhost:8000
   ```

3. **Start MongoDB Server**
   
   **Local MongoDB:**
   ```bash
   # Start MongoDB service
   sudo systemctl start mongod
   
   # Or run directly
   mongod --dbpath /path/to/your/db
   ```
   
   **MongoDB Atlas (Cloud):**
   - Create a free account at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
   - Create a new cluster
   - Get your connection string
   - Update `MONGODB_URI` in `.env`

4. **Start the Backend Server**
   ```bash
   # Development mode with auto-restart
   npm run dev
   
   # Production mode
   npm start
   ```

5. **Start the Frontend**
   ```bash
   # Using Python's built-in server
   python3 -m http.server 8000
   
   # Or using Node.js serve
   npx serve . -p 8000
   ```

## 📊 Database Schema

### Users Collection
```javascript
{
  _id: ObjectId,
  username: String,
  email: String,
  password: String, // Hashed in production
  createdAt: Date,
  lastSync: Date
}
```

### Habits Collection
```javascript
{
  _id: ObjectId,
  userId: ObjectId,
  id: Number, // Client-side ID
  name: String,
  category: String,
  createdAt: Date,
  completedDates: [String],
  streak: Number,
  isActive: Boolean,
  lastModified: Date
}
```

### Transactions Collection
```javascript
{
  _id: ObjectId,
  userId: ObjectId,
  id: Number, // Client-side ID
  type: String, // 'income' or 'expense'
  amount: Number,
  category: String,
  description: String,
  date: Date,
  month: String, // YYYY-MM format
  createdAt: Date
}
```

### Budgets Collection
```javascript
{
  _id: ObjectId,
  userId: ObjectId,
  food: Number,
  transport: Number,
  utilities: Number,
  entertainment: Number,
  lastModified: Date
}
```

### Savings Goals Collection
```javascript
{
  _id: ObjectId,
  userId: ObjectId,
  id: Number, // Client-side ID
  name: String,
  target: Number,
  current: Number,
  deadline: Date,
  createdAt: Date
}
```

## 🔄 Sync Architecture

### Offline-First Design
The application uses an offline-first architecture with intelligent synchronization:

1. **Local Storage**: All data is stored locally in IndexedDB/localStorage
2. **Background Sync**: Automatic sync to MongoDB every 5 minutes
3. **Conflict Resolution**: Server data takes precedence during conflicts
4. **Offline Queue**: Actions are queued when offline and processed when online

### Sync Process
```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Client App    │───▶│  Offline Queue   │───▶│   MongoDB       │
│ (Local Storage) │    │ (When Online)    │    │   Server        │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         ▲                        │                        │
         │                        ▼                        ▼
         │              ┌──────────────────┐    ┌─────────────────┐
         │              │  Sync Manager    │    │   REST API      │
         │              │ (Conflict Res.)  │    │   Endpoints     │
         │              └──────────────────┘    └─────────────────┘
         └───────────────────────────────────────────────────────────
```

## 🛡️ Security Features

### API Security
- **Helmet.js**: Security headers
- **CORS**: Cross-origin resource sharing protection
- **Rate Limiting**: 100 requests per 15 minutes
- **Input Validation**: Request size limits
- **Error Handling**: Sanitized error responses

### Data Protection
- **JWT Authentication**: Secure user sessions (in production)
- **Password Hashing**: bcrypt for password security
- **User Isolation**: Data separated by user ID
- **HTTPS Ready**: SSL/TLS support

## 📡 API Endpoints

### User Management
- `GET /api/user/default` - Get or create default user
- `POST /api/sync/:userId` - Sync all user data
- `GET /api/data/:userId` - Get all user data

### Habit Management
- `POST /api/habits/:userId` - Create new habit
- `PUT /api/habits/:userId/:habitId` - Update habit
- `DELETE /api/habits/:userId/:habitId` - Delete habit

### Transaction Management
- `POST /api/transactions/:userId` - Create transaction
- `DELETE /api/transactions/:userId/:transactionId` - Delete transaction

### System
- `GET /api/health` - Health check endpoint

## 🔧 Configuration

### Environment Variables
```bash
# Database
MONGODB_URI=mongodb://localhost:27017/habit-finance-tracker

# Security
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRE=7d

# Server
PORT=3000
NODE_ENV=development

# CORS
FRONTEND_URL=http://localhost:8000

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### MongoDB Atlas Setup
1. Create a free MongoDB Atlas account
2. Create a new cluster (M0 free tier)
3. Configure network access (add your IP)
4. Create a database user
5. Get connection string
6. Update `.env` with your connection string

Example Atlas connection:
```
MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/habit-finance-tracker?retryWrites=true&w=majority
```

## 🚀 Deployment

### Local Development
```bash
# Terminal 1 - Backend
npm run dev

# Terminal 2 - Frontend
python3 -m http.server 8000
```

### Production Deployment
```bash
# Install PM2 for process management
npm install -g pm2

# Start backend with PM2
pm2 start server.js --name "habit-tracker-api"

# Serve frontend with nginx or Apache
# Configure reverse proxy to API server
```

### Docker Deployment
```dockerfile
# Dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

```bash
# Build and run
docker build -t habit-tracker-api .
docker run -p 3000:3000 habit-tracker-api
```

## 🔍 Monitoring & Debugging

### Health Check
```bash
curl http://localhost:3000/api/health
```

### Logs
```bash
# PM2 logs
pm2 logs habit-tracker-api

# Docker logs
docker logs <container-id>
```

### MongoDB Queries
```javascript
// Connect to MongoDB shell
mongo habit-finance-tracker

// View all users
db.users.find().pretty()

// View user habits
db.habits.find({userId: ObjectId("...")}).pretty()

// View recent transactions
db.transactions.find().sort({createdAt: -1}).limit(10).pretty()
```

## 📈 Performance Optimization

### Database Indexes
```javascript
// Create indexes for better performance
db.habits.createIndex({userId: 1, id: 1})
db.transactions.createIndex({userId: 1, date: -1})
db.transactions.createIndex({userId: 1, month: 1})
db.budgets.createIndex({userId: 1})
db.savingsgoals.createIndex({userId: 1, id: 1})
```

### Caching Strategy
- Local storage for immediate access
- IndexedDB for large datasets
- MongoDB for persistent storage
- Sync queue for offline operations

## 🔄 Backup & Recovery

### MongoDB Backup
```bash
# Create backup
mongodump --uri="mongodb://localhost:27017/habit-finance-tracker" --out=./backup

# Restore backup
mongorestore --uri="mongodb://localhost:27017/habit-finance-tracker" ./backup/habit-finance-tracker
```

### Atlas Backup
- Automatic backups included in paid tiers
- Manual snapshots available
- Point-in-time recovery options

## 🛠️ Troubleshooting

### Common Issues

**MongoDB Connection Failed**
```bash
# Check MongoDB status
sudo systemctl status mongod

# Check logs
sudo tail -f /var/log/mongodb/mongod.log

# Restart MongoDB
sudo systemctl restart mongod
```

**CORS Errors**
- Verify `FRONTEND_URL` in `.env`
- Check API server is running
- Ensure correct port configuration

**Sync Not Working**
- Check network connectivity
- Verify MongoDB connection
- Check browser console for errors
- Review offline queue status

### Debug Mode
```bash
# Enable debug logging
DEBUG=app:* npm run dev

# Check MongoDB connection
node -e "require('mongoose').connect('mongodb://localhost:27017/test').then(() => console.log('Connected')).catch(console.error)"
```

## 📚 Next Steps

1. **User Authentication**: Implement proper JWT-based auth
2. **Multi-user Support**: Add user registration/login
3. **Real-time Sync**: WebSocket integration for live updates
4. **Data Analytics**: Advanced MongoDB aggregation pipelines
5. **Mobile App**: React Native with MongoDB sync
6. **Cloud Deployment**: AWS/Azure/GCP deployment guides

## 🆘 Support

If you encounter issues:
1. Check the console logs in browser
2. Verify MongoDB is running
3. Check API server status
4. Review environment variables
5. Consult MongoDB documentation

For additional help, create an issue in the project repository.
