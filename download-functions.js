// Download Functions for Habit & Finance Tracker
// CSV, JSON, and PDF export functionality

// Global variables
let transactions = [];
let budgets = {};
let savingsGoals = [];

// Initialize data from localStorage
function initializeDownloadData() {
    try {
        // Get transactions from localStorage
        const savedTransactions = localStorage.getItem('transactions');
        if (savedTransactions) {
            transactions = JSON.parse(savedTransactions);
        } else {
            transactions = [];
        }

        // Get budgets from localStorage
        const savedBudgets = localStorage.getItem('budgets');
        if (savedBudgets) {
            budgets = JSON.parse(savedBudgets);
        } else {
            budgets = {
                food: 5000,
                transport: 2000,
                utilities: 3000,
                entertainment: 2000
            };
        }

        // Get savings goals from localStorage
        const savedGoals = localStorage.getItem('savingsGoals');
        if (savedGoals) {
            savingsGoals = JSON.parse(savedGoals);
        } else {
            savingsGoals = [];
        }

        console.log('Download data initialized:', {
            transactions: transactions.length,
            budgets: Object.keys(budgets).length,
            savingsGoals: savingsGoals.length
        });
    } catch (error) {
        console.error('Error initializing download data:', error);
        transactions = [];
        budgets = {};
        savingsGoals = [];
    }
}

// CSV Export Function
function exportTransactions() {
    try {
        console.log('Starting CSV export...');
        
        // Initialize data if not already done
        if (transactions.length === 0) {
            initializeDownloadData();
        }

        if (transactions.length === 0) {
            alert('No transactions to export. Please add some transactions first.');
            return;
        }

        const csvContent = [
            ['Date', 'Type', 'Category', 'Description', 'Amount', 'Currency', 'Location', 'Tags']
        ];
        
        transactions.forEach(transaction => {
            const tags = transaction.tags || [];
            const location = transaction.location || '';
            csvContent.push([
                new Date(transaction.date).toLocaleDateString('en-IN'),
                transaction.type,
                transaction.category,
                transaction.description,
                transaction.amount.toLocaleString('en-IN'),
                transaction.currency || 'INR',
                location,
                tags.join(';')
            ]);
        });
        
        const csvContentString = csvContent.map(row => row.join(',')).join('\n');
        
        // Create blob and download
        const blob = new Blob([csvContentString], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ankeshx_transactions_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        console.log('CSV export completed successfully');
        showNotification('Transactions exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting CSV:', error);
        showNotification('Error exporting CSV. Please try again.', 'error');
    }
}

// JSON Export Function
function downloadJSON() {
    try {
        console.log('Starting JSON export...');
        
        // Initialize data if not already done
        if (transactions.length === 0) {
            initializeDownloadData();
        }

        const data = {
            app: 'AnkeshX Life Tracker',
            version: '1.0.0',
            exportedAt: new Date().toISOString(),
            transactions: transactions,
            budgets: budgets,
            savingsGoals: savingsGoals,
            statistics: {
                totalTransactions: transactions.length,
                totalAmount: transactions.reduce((sum, t) => sum + (t.amount || 0), 0),
                incomeCount: transactions.filter(t => t.type === 'income').length,
                expenseCount: transactions.filter(t => t.type === 'expense').length
            }
        };
        
        const jsonString = JSON.stringify(data, null, 2);
        
        // Create blob and download
        const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ankeshx_data_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        console.log('JSON export completed successfully');
        showNotification('Data exported as JSON successfully!', 'success');
    } catch (error) {
        console.error('Error exporting JSON:', error);
        showNotification('Error exporting JSON. Please try again.', 'error');
    }
}

// PDF Export Function (Text format)
function downloadPDF() {
    try {
        console.log('Starting PDF export...');
        
        // Initialize data if not already done
        if (transactions.length === 0) {
            initializeDownloadData();
        }

        if (transactions.length === 0) {
            alert('No transactions to export. Please add some transactions first.');
            return;
        }

        // Generate PDF content
        let pdfContent = 'AnkeshX Life Tracker - Transaction Report\n\n';
        pdfContent += `Generated: ${new Date().toLocaleString('en-IN')}\n\n`;
        pdfContent += '====================================\n\n';
        
        pdfContent += 'TRANSACTIONS\n';
        pdfContent += '====================================\n\n';
        
        transactions.forEach((transaction, index) => {
            pdfContent += `\n${index + 1}. ${transaction.description}\n`;
            pdfContent += `   Date: ${new Date(transaction.date).toLocaleDateString('en-IN')}\n`;
            pdfContent += `   Type: ${transaction.type}\n`;
            pdfContent += `   Amount: ₹${transaction.amount.toLocaleString('en-IN')}\n`;
            pdfContent += `   Category: ${transaction.category}\n`;
            if (transaction.location) {
                pdfContent += `   Location: ${transaction.location}\n`;
            }
            pdfContent += `   Tags: ${(transaction.tags || []).join(', ')}\n`;
            pdfContent += '---\n';
        });
        
        pdfContent += '\nSUMMARY\n';
        pdfContent += '====================================\n';
        pdfContent += `Total Transactions: ${transactions.length}\n`;
        pdfContent += `Total Amount: ₹${transactions.reduce((sum, t) => sum + (t.amount || 0), 0).toLocaleString('en-IN')}\n`;
        pdfContent += `Income Transactions: ${transactions.filter(t => t.type === 'income').length}\n`;
        pdfContent += `Expense Transactions: ${transactions.filter(t => t.type === 'expense').length}\n`;
        
        if (budgets && Object.keys(budgets).length > 0) {
            pdfContent += '\nBUDGETS\n';
            pdfContent += '====================================\n';
            Object.entries(budgets).forEach(([category, amount]) => {
                pdfContent += `${category}: ₹${amount.toLocaleString('en-IN')}\n`;
            });
        }
        
        if (savingsGoals && savingsGoals.length > 0) {
            pdfContent += '\nSAVINGS GOALS\n';
            pdfContent += '====================================\n';
            savingsGoals.forEach((goal, index) => {
                pdfContent += `${index + 1}. ${goal.name}\n`;
                pdfContent += `Target: ₹${(goal.target || 0).toLocaleString('en-IN')}\n`;
                pdfContent += `Current: ₹${(goal.current || 0).toLocaleString('en-IN')}\n`;
                pdfContent += `Deadline: ${goal.deadline || 'Not set'}\n`;
                pdfContent += `Priority: ${goal.priority || 'medium'}\n`;
                pdfContent += `Status: ${goal.isCompleted ? 'Completed' : 'Active'}\n`;
                pdfContent += '---\n';
            });
        }
        
        // Create blob and download
        const blob = new Blob([pdfContent], { type: 'text/plain;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ankeshx_report_${new Date().toISOString().slice(0, 10)}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        console.log('PDF export completed successfully');
        showNotification('Report generated successfully!', 'success');
    } catch (error) {
        console.error('Error generating report:', error);
        showNotification('Error generating report. Please try again.', 'error');
    }
}

// Show notification function
function showNotification(message, type) {
    try {
        // Remove existing notifications
        const existingNotifications = document.querySelectorAll('.notification-toast');
        existingNotifications.forEach(notification => notification.remove());
        
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification-toast fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 ${
            type === 'success' ? 'bg-green-600' : 
            type === 'error' ? 'bg-red-600' : 'bg-blue-600'
        } text-white`;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        // Auto-remove after 3 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 3000);
    } catch (error) {
        console.error('Error showing notification:', error);
        alert(message);
    }
}

// Add sample data for testing
function addSampleData() {
    try {
        const sampleTransactions = [
            {
                id: 1,
                type: 'expense',
                amount: 1500,
                category: 'food',
                description: 'Grocery shopping',
                date: new Date().toISOString().split('T')[0],
                tags: ['groceries', 'monthly'],
                location: 'Supermarket'
            },
            {
                id: 2,
                type: 'income',
                amount: 50000,
                category: 'salary',
                description: 'Monthly salary',
                date: new Date().toISOString().split('T')[0],
                tags: ['salary', 'monthly'],
                location: 'Office'
            },
            {
                id: 3,
                type: 'expense',
                amount: 500,
                category: 'transport',
                description: 'Fuel for car',
                date: new Date().toISOString().split('T')[0],
                tags: ['fuel', 'transport'],
                location: 'Gas Station'
            }
        ];

        localStorage.setItem('transactions', JSON.stringify(sampleTransactions));
        
        const sampleGoals = [
            {
                id: 1,
                name: 'Emergency Fund',
                target: 100000,
                current: 25000,
                deadline: '2024-12-31',
                priority: 'high',
                isCompleted: false
            },
            {
                id: 2,
                name: 'New Laptop',
                target: 80000,
                current: 15000,
                deadline: '2024-06-30',
                priority: 'medium',
                isCompleted: false
            }
        ];

        localStorage.setItem('savingsGoals', JSON.stringify(sampleGoals));
        
        console.log('Sample data added for testing');
        showNotification('Sample data added! Try downloading now.', 'success');
    } catch (error) {
        console.error('Error adding sample data:', error);
    }
}

// Initialize data when page loads
document.addEventListener('DOMContentLoaded', function() {
    console.log('Download functions loaded');
    initializeDownloadData();
});

// Export functions for global access
window.exportTransactions = exportTransactions;
window.downloadJSON = downloadJSON;
window.downloadPDF = downloadPDF;
window.addSampleData = addSampleData;
window.initializeDownloadData = initializeDownloadData;
