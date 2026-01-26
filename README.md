# Habit & Finance Tracker App

A comprehensive life tracking application that combines habit building with financial management, featuring advanced analytics, multiple views, and robust database storage to help you build good habits and maintain financial health.

## Features

### Core Features
- ✅ Add and manage habits with categories
- 📊 Track daily completion with visual feedback
- 🔥 Streak counter to motivate consistency
- 💾 IndexedDB for robust database storage
- 📱 Responsive design for all devices
- 🎨 Modern UI with Tailwind CSS

### Finance Tracker Features
- 💰 **Income & Expense Tracking**: Add transactions with categories
- 📊 **Budget Management**: Set and monitor monthly budgets
- 🎯 **Savings Goals**: Create and track financial goals
- 📈 **Financial Analytics**: Comprehensive charts and insights
- 📋 **Transaction History**: Complete record with export options
- 💡 **Smart Notifications**: Real-time feedback and alerts

### Advanced Features
- 📅 **Multiple Views**: Daily, Weekly, Monthly, Analytics, and Finance views
- 📈 **Interactive Charts**: Progress visualization with Chart.js
- 🗓️ **Weekly Calendar**: Grid view with habit completion tracking
- 📆 **Monthly Calendar**: Full month view with completion rates
- 📊 **Analytics Dashboard**: 
  - Weekly completion rate trends
  - Monthly progress bars
  - Category performance breakdown
  - Habit consistency comparison
- 💾 **Database Storage**: IndexedDB with localStorage fallback
- 🔄 **Navigation**: Previous/next week and month navigation

## Categories

### Habit Categories
- 🏃 Health (exercise, meditation, etc.)
- 📚 Learning (reading, studying, etc.)
- 💼 Productivity (work tasks, goals, etc.)
- 🌟 Personal (hobbies, self-care, etc.)
- 📌 Other (custom habits)

### Finance Categories
- 💼 Salary (income)
- 🍔 Food & Dining
- 🚗 Transportation
- 💡 Utilities
- 🎬 Entertainment
- 🛍️ Shopping
- 🏥 Healthcare
- 📚 Education
- 📌 Other

## Views

### Daily View
- Add new habits
- Check off daily completions
- View current statistics
- Manage habit list

### Weekly View
- 7-day grid layout
- Navigate between weeks
- Click any day to toggle habit completion
- Visual completion indicators

### Monthly View
- Full calendar month display
- Daily completion rates
- Color-coded progress indicators
- Navigate between months

### Analytics View
- **Weekly Chart**: Line graph showing completion rate trends
- **Monthly Chart**: Bar graph of daily habit completions
- **Category Chart**: Doughnut chart of category performance
- **Consistency Chart**: Bar chart of current streaks per habit

### Finance View
- **Financial Summary**: Balance, income, expenses, savings rate
- **Transaction Management**: Add, edit, delete transactions
- **Budget Tracking**: Set budgets and monitor spending
- **Savings Goals**: Create and track financial objectives
- **Financial Charts**: Income vs expenses, spending patterns, trends
- **Export Features**: Download transaction data as CSV

## How to Use

### Habit Tracking
1. Open `index.html` in your web browser
2. Add a new habit using the input field and select a category
3. **Daily View**: Check off habits as you complete them
4. **Weekly View**: Navigate weeks and click dates to mark completion
5. **Monthly View**: See monthly progress at a glance
6. **Analytics**: View detailed progress graphs and insights

### Finance Tracking
1. Switch to **Finance** view using the navigation
2. **Add Transactions**: Record income and expenses with categories
3. **Set Budgets**: Define monthly spending limits by category
4. **Create Goals**: Set savings targets with deadlines
5. **Monitor Progress**: View charts and track financial health
6. **Export Data**: Download transaction history for records

## Technical Stack

- **HTML5** - Semantic structure
- **Tailwind CSS** - Modern styling
- **Vanilla JavaScript** - No framework dependencies
- **Chart.js** - Data visualization
- **Font Awesome** - Icons
- **IndexedDB** - Robust database storage
- **LocalStorage** - Fallback storage

## File Structure

```
habittracker/
├── index.html              # Main HTML file with all views
├── styles.css              # Custom styles and animations
├── script.js               # Original basic functionality
├── script-enhanced.js      # Enhanced version with all features
├── finance-tracker.js      # Complete finance tracking module
├── mongodb-sync.js         # MongoDB synchronization module
├── server.js               # Express.js backend API server
├── package.json            # Node.js dependencies
├── .env.example            # Environment variables template
├── manifest.json           # PWA manifest for mobile app
├── sw.js                   # Service worker for offline support
├── quick-setup.sh          # Automated Atlas setup script
├── generate-icons.sh       # Icon generation script
├── ATLAS-SETUP.md          # MongoDB Atlas setup guide
├── MOBILE-INSTALL.md       # Mobile app installation guide
├── README-MONGODB.md       # MongoDB setup guide
├── icons/                  # App icons (generated)
├── splash/                 # Splash screens (generated)
└── README.md               # Main documentation
```

## Getting Started

### Simple Mode (Local Only)
Simply open `index.html` in any modern web browser. No installation required!

### Full Mode (With MongoDB Atlas Cloud)

#### 🚀 Quick Setup (5 Minutes)
```bash
# Run the automated setup script
./quick-setup.sh
```

#### 📋 Manual Setup Steps

1. **Create MongoDB Atlas Account**:
   - Visit https://www.mongodb.com/cloud/atlas
   - Sign up for free account
   - Verify email

2. **Create Free Cluster**:
   - Click "Build a Cluster"
   - Select M0 Sandbox (FREE - 512MB)
   - Choose AWS, nearest region (Mumbai/Singapore)
   - Name: `habit-tracker-cluster`

3. **Configure Access**:
   - Network Access: "Allow Access from Anywhere" (0.0.0.0/0)
   - Database User: Username `habittracker`, create strong password

4. **Get Connection String**:
   - Clusters → Connect → Drivers
   - Copy connection string

5. **Configure App**:
   ```bash
   cp .env.example .env
   # Edit .env with your connection string
   ```

6. **Start Application**:
   ```bash
   npm install
   npm run dev
   python3 -m http.server 8000
   ```

📖 **Detailed Guide**: See [ATLAS-SETUP.md](ATLAS-SETUP.md) for complete instructions.

### 📱 Mobile App Installation

#### Install as Mobile App (2 Minutes)
1. Open app in browser (Chrome/Safari/Firefox)
2. Look for "Install app" icon (⬇️) in address bar
3. Click "Install" or "Add to Home Screen"
4. App appears on your device home screen
5. Launch and enjoy full-screen experience!

#### Mobile Features
- 📱 **Native App Feel**: Full-screen, no browser bars
- 📡 **Offline Support**: Works without internet
- 🔄 **Auto Updates**: Always latest version
- 🔔 **Push Notifications**: Habit and finance alerts
- 🎯 **Touch Optimized**: Mobile-friendly interface

📖 **Mobile Guide**: See [MOBILE-INSTALL.md](MOBILE-INSTALL.md) for detailed instructions.

## Data Storage

### Primary Storage: IndexedDB + MongoDB Cloud Sync
- **Local First**: IndexedDB for instant offline access
- **Cloud Sync**: MongoDB for persistent cloud storage
- **Automatic Backup**: Real-time synchronization
- **Offline Support**: Queue system for offline operations
- **Conflict Resolution**: Smart merge algorithms

### Fallback Storage: LocalStorage
- Ensures compatibility with older browsers
- Simple key-value storage
- Automatic fallback if IndexedDB fails

### MongoDB Integration
- **REST API**: Express.js backend with full CRUD operations
- **User Isolation**: Secure multi-user data separation
- **Real-time Sync**: Automatic background synchronization
- **Offline Queue**: Actions queued when offline
- **Data Persistence**: Cloud-based backup and recovery

### Data Organization
- **Habits**: Completion dates, streaks, categories
- **Transactions**: Income/expense records with timestamps
- **Budgets**: Monthly spending limits by category
- **Goals**: Savings targets and progress tracking

## Database Schema

### Habits Store
```javascript
{
  id: Number,
  name: String,
  category: String,
  createdAt: String,
  completedDates: Array,
  streak: Number,
  isActive: Boolean
}
```

### Transactions Store
```javascript
{
  id: Number,
  type: String, // 'income' or 'expense'
  amount: Number,
  category: String,
  description: String,
  date: String,
  month: String // YYYY-MM format
}
```

### Budgets Store
```javascript
{
  food: Number,
  transport: Number,
  utilities: Number,
  entertainment: Number
}
```

### Savings Goals Store
```javascript
{
  id: Number,
  name: String,
  target: Number,
  current: Number,
  deadline: String,
  createdAt: String
}
```

## Browser Compatibility

Works on all modern browsers:
- Chrome 60+ (IndexedDB support)
- Firefox 55+ (IndexedDB support)
- Safari 12+ (IndexedDB support)
- Edge 79+ (IndexedDB support)

## Performance Features

- **Lazy Loading**: Charts render only when views are active
- **Efficient Rendering**: Calendar views optimized for performance
- **Data Caching**: Frequently accessed data cached in memory
- **Responsive Design**: Optimized for mobile and desktop
- **Export Functionality**: CSV download for financial data

## Security & Privacy

- **Local Storage**: All data stored locally on your device
- **No Server Communication**: Complete offline functionality
- **Data Ownership**: You have full control over your data
- **Privacy First**: No tracking or analytics collection

## Future Enhancements

- [ ] Advanced budgeting (envelope method)
- [ ] Investment tracking portfolio
- [ ] Bill reminders and notifications
- [ ] Multi-currency support
- [ ] Cloud sync with encryption
- [ ] Mobile app (PWA)
- [ ] Advanced reporting features
- [ ] Tax preparation tools
- [ ] Subscription management
- [ ] Net worth tracking
