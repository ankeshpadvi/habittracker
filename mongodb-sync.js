// MongoDB Synchronization Module
class MongoDBSync {
    constructor() {
        this.apiBase = process.env.API_BASE_URL || 'http://localhost:3000/api';
        this.userId = null;
        this.lastSync = null;
        this.syncInProgress = false;
        this.offlineQueue = [];
    }

    async initialize() {
        try {
            // Get or create default user
            const response = await fetch(`${this.apiBase}/user/default`);
            if (response.ok) {
                const userData = await response.json();
                this.userId = userData.userId;
                this.lastSync = userData.lastSync;
                console.log('✅ MongoDB sync initialized for user:', userData.username);
                return true;
            } else {
                throw new Error('Failed to initialize user');
            }
        } catch (error) {
            console.error('❌ MongoDB sync initialization failed:', error);
            return false;
        }
    }

    async syncAllData() {
        if (!this.userId || this.syncInProgress) return false;

        this.syncInProgress = true;

        try {
            // Get all local data
            const localData = this.getAllLocalData();

            // Send to server
            const response = await fetch(`${this.apiBase}/sync/${this.userId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    ...localData,
                    lastSync: this.lastSync
                })
            });

            if (response.ok) {
                const result = await response.json();
                this.lastSync = new Date();
                console.log('✅ Data synced to MongoDB:', result.message);
                
                // Process offline queue
                await this.processOfflineQueue();
                
                return true;
            } else {
                throw new Error('Sync failed');
            }
        } catch (error) {
            console.error('❌ Sync to MongoDB failed:', error);
            this.addToOfflineQueue('sync', localData);
            return false;
        } finally {
            this.syncInProgress = false;
        }
    }

    async fetchAllData() {
        if (!this.userId) return null;

        try {
            const response = await fetch(`${this.apiBase}/data/${this.userId}`);
            if (response.ok) {
                const serverData = await response.json();
                console.log('✅ Data fetched from MongoDB');
                return serverData;
            } else {
                throw new Error('Failed to fetch data');
            }
        } catch (error) {
            console.error('❌ Fetch from MongoDB failed:', error);
            return null;
        }
    }

    getAllLocalData() {
        const habits = this.loadFromLocalStorage('habits') || [];
        const transactions = this.loadFromLocalStorage('financeTransactions') || [];
        const budgets = this.loadFromLocalStorage('financeBudgets') || {};
        const savingsGoals = this.loadFromLocalStorage('financeGoals') || [];

        return {
            habits,
            transactions,
            budgets,
            savingsGoals
        };
    }

    async mergeServerData(serverData) {
        const localData = this.getAllLocalData();
        const mergedData = {};

        // Merge habits (server takes precedence for conflicts)
        mergedData.habits = this.mergeArrays(localData.habits, serverData.habits, 'id');

        // Merge transactions (server takes precedence)
        mergedData.transactions = this.mergeArrays(localData.transactions, serverData.transactions, 'id');

        // Merge budgets (server takes precedence)
        mergedData.budgets = serverData.budgets || localData.budgets;

        // Merge savings goals (server takes precedence)
        mergedData.savingsGoals = this.mergeArrays(localData.savingsGoals, serverData.savingsGoals, 'id');

        // Save merged data to localStorage
        this.saveToLocalStorage('habits', mergedData.habits);
        this.saveToLocalStorage('financeTransactions', mergedData.transactions);
        this.saveToLocalStorage('financeBudgets', mergedData.budgets);
        this.saveToLocalStorage('financeGoals', mergedData.savingsGoals);

        return mergedData;
    }

    mergeArrays(localArray, serverArray, keyField) {
        if (!serverArray || serverArray.length === 0) return localArray || [];
        if (!localArray || localArray.length === 0) return serverArray;

        const merged = new Map();
        
        // Add server items first (they take precedence)
        serverArray.forEach(item => {
            merged.set(item[keyField], item);
        });

        // Add local items that don't exist on server
        localArray.forEach(item => {
            if (!merged.has(item[keyField])) {
                merged.set(item[keyField], item);
            }
        });

        return Array.from(merged.values());
    }

    async syncHabit(habit) {
        if (!this.userId) return false;

        try {
            const response = await fetch(`${this.apiBase}/habits/${this.userId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(habit)
            });

            return response.ok;
        } catch (error) {
            console.error('❌ Failed to sync habit:', error);
            this.addToOfflineQueue('habit', habit);
            return false;
        }
    }

    async updateHabit(habitId, habitData) {
        if (!this.userId) return false;

        try {
            const response = await fetch(`${this.apiBase}/habits/${this.userId}/${habitId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(habitData)
            });

            return response.ok;
        } catch (error) {
            console.error('❌ Failed to update habit:', error);
            this.addToOfflineQueue('updateHabit', { habitId, habitData });
            return false;
        }
    }

    async deleteHabit(habitId) {
        if (!this.userId) return false;

        try {
            const response = await fetch(`${this.apiBase}/habits/${this.userId}/${habitId}`, {
                method: 'DELETE'
            });

            return response.ok;
        } catch (error) {
            console.error('❌ Failed to delete habit:', error);
            this.addToOfflineQueue('deleteHabit', habitId);
            return false;
        }
    }

    async syncTransaction(transaction) {
        if (!this.userId) return false;

        try {
            const response = await fetch(`${this.apiBase}/transactions/${this.userId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(transaction)
            });

            return response.ok;
        } catch (error) {
            console.error('❌ Failed to sync transaction:', error);
            this.addToOfflineQueue('transaction', transaction);
            return false;
        }
    }

    async deleteTransaction(transactionId) {
        if (!this.userId) return false;

        try {
            const response = await fetch(`${this.apiBase}/transactions/${this.userId}/${transactionId}`, {
                method: 'DELETE'
            });

            return response.ok;
        } catch (error) {
            console.error('❌ Failed to delete transaction:', error);
            this.addToOfflineQueue('deleteTransaction', transactionId);
            return false;
        }
    }

    addToOfflineQueue(action, data) {
        this.offlineQueue.push({
            action,
            data,
            timestamp: new Date().toISOString()
        });
        
        // Save queue to localStorage
        this.saveToLocalStorage('offlineQueue', this.offlineQueue);
        console.log('📝 Added to offline queue:', action);
    }

    async processOfflineQueue() {
        if (this.offlineQueue.length === 0) return;

        console.log('🔄 Processing offline queue:', this.offlineQueue.length, 'items');
        
        const processed = [];
        const failed = [];

        for (const item of this.offlineQueue) {
            try {
                let success = false;
                
                switch (item.action) {
                    case 'sync':
                        success = await this.syncAllData();
                        break;
                    case 'habit':
                        success = await this.syncHabit(item.data);
                        break;
                    case 'updateHabit':
                        success = await this.updateHabit(item.data.habitId, item.data.habitData);
                        break;
                    case 'deleteHabit':
                        success = await this.deleteHabit(item.data);
                        break;
                    case 'transaction':
                        success = await this.syncTransaction(item.data);
                        break;
                    case 'deleteTransaction':
                        success = await this.deleteTransaction(item.data);
                        break;
                }

                if (success) {
                    processed.push(item);
                } else {
                    failed.push(item);
                }
            } catch (error) {
                console.error('❌ Failed to process queue item:', error);
                failed.push(item);
            }
        }

        // Update queue
        this.offlineQueue = failed;
        this.saveToLocalStorage('offlineQueue', this.offlineQueue);

        console.log(`✅ Processed ${processed.length} items, ${failed.length} failed`);
    }

    loadFromLocalStorage(key) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : null;
        } catch (error) {
            console.error('❌ Failed to load from localStorage:', error);
            return null;
        }
    }

    saveToLocalStorage(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify(data));
        } catch (error) {
            console.error('❌ Failed to save to localStorage:', error);
        }
    }

    async checkServerHealth() {
        try {
            const response = await fetch(`${this.apiBase}/health`);
            if (response.ok) {
                const health = await response.json();
                return health.status === 'OK' && health.mongodb === 'connected';
            }
            return false;
        } catch (error) {
            return false;
        }
    }

    async enableAutoSync(intervalMinutes = 5) {
        // Load offline queue on startup
        const savedQueue = this.loadFromLocalStorage('offlineQueue');
        if (savedQueue) {
            this.offlineQueue = savedQueue;
        }

        // Try to process offline queue immediately
        if (await this.checkServerHealth()) {
            await this.processOfflineQueue();
        }

        // Set up periodic sync
        setInterval(async () => {
            if (await this.checkServerHealth()) {
                await this.processOfflineQueue();
                await this.syncAllData();
            } else {
                console.log('🔴 Server unavailable, data will sync when online');
            }
        }, intervalMinutes * 60 * 1000);

        console.log(`🔄 Auto-sync enabled (every ${intervalMinutes} minutes)`);
    }

    getSyncStatus() {
        return {
            userId: this.userId,
            lastSync: this.lastSync,
            syncInProgress: this.syncInProgress,
            offlineQueueLength: this.offlineQueue.length,
            serverConnected: false // Will be updated by health check
        };
    }
}

// Global MongoDB sync instance
let mongoDBSync;

// Initialize MongoDB sync when DOM is loaded
document.addEventListener('DOMContentLoaded', async () => {
    mongoDBSync = new MongoDBSync();
    
    // Try to initialize
    const initialized = await mongoDBSync.initialize();
    
    if (initialized) {
        // Enable auto-sync every 5 minutes
        mongoDBSync.enableAutoSync(5);
        
        // Try to fetch latest data from server
        const serverData = await mongoDBSync.fetchAllData();
        if (serverData) {
            await mongoDBSync.mergeServerData(serverData);
            console.log('📥 Merged server data with local data');
        }
    }
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MongoDBSync;
}
