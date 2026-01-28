#!/bin/bash

# Space Database Setup Script for Habit & Finance Tracker
# Modern PostgreSQL with enhanced features

echo "🌌 Space Database Setup for Habit & Finance Tracker"
echo "=================================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

print_space() {
    echo -e "${PURPLE}🌌 $1${NC}"
}

# Check if PostgreSQL is installed
check_postgresql() {
    if command -v psql &> /dev/null; then
        print_status "PostgreSQL is installed: $(psql --version | head -n1)"
        return 0
    else
        print_error "PostgreSQL is not installed"
        return 1
    fi
}

# Install PostgreSQL
install_postgresql() {
    print_info "Installing PostgreSQL..."
    
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        # Ubuntu/Debian
        if command -v apt-get &> /dev/null; then
            sudo apt-get update
            sudo apt-get install -y postgresql postgresql-contrib
            sudo systemctl start postgresql
            sudo systemctl enable postgresql
            print_status "PostgreSQL installed and started"
        else
            print_error "Unsupported Linux distribution"
            return 1
        fi
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        if command -v brew &> /dev/null; then
            brew install postgresql
            brew services start postgresql
            print_status "PostgreSQL installed and started"
        else
            print_error "Homebrew not found. Please install Homebrew first"
            return 1
        fi
    else
        print_error "Unsupported operating system"
        return 1
    fi
}

# Check if PostgreSQL is running
check_postgresql_running() {
    if pgrep postgres > /dev/null; then
        print_status "PostgreSQL is running"
        return 0
    else
        print_warning "PostgreSQL is not running"
        return 1
    fi
}

# Start PostgreSQL
start_postgresql() {
    print_info "Starting PostgreSQL..."
    
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        sudo systemctl start postgresql
        sudo systemctl enable postgresql
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        brew services start postgresql
    fi
    
    sleep 2
    
    if check_postgresql_running; then
        print_status "PostgreSQL started successfully"
    else
        print_error "Failed to start PostgreSQL"
        return 1
    fi
}

# Create Space database and user
setup_space_database() {
    print_space "Setting up Space Database..."
    
    # Get database password
    read -s -p "Enter PostgreSQL password for 'postgres' user (press Enter for default): " db_password
    echo ""
    
    if [ -z "$db_password" ]; then
        db_password="postgres"
    fi
    
    # Set password for postgres user
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        sudo -u postgres psql -c "ALTER USER postgres PASSWORD '$db_password';"
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        PGPASSWORD=$db_password psql -d postgres -c "ALTER USER postgres PASSWORD '$db_password';"
    fi
    
    # Create Space database
    print_info "Creating Space database 'habit_tracker_space'..."
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        sudo -u postgres createdb habit_tracker_space 2>/dev/null || print_warning "Database might already exist"
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        PGPASSWORD=$db_password createdb habit_tracker_space 2>/dev/null || print_warning "Database might already exist"
    fi
    
    # Create Space app user
    print_info "Creating Space app user 'spaceuser'..."
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        sudo -u postgres psql -c "CREATE USER spaceuser WITH PASSWORD 'space123';" 2>/dev/null || print_warning "User might already exist"
        sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE habit_tracker_space TO spaceuser;"
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        PGPASSWORD=$db_password psql -d postgres -c "CREATE USER spaceuser WITH PASSWORD 'space123';" 2>/dev/null || print_warning "User might already exist"
        PGPASSWORD=$db_password psql -d postgres -c "GRANT ALL PRIVILEGES ON DATABASE habit_tracker_space TO spaceuser;"
    fi
    
    print_status "Space database and user created successfully"
}

# Update .env file for Space
update_env_file() {
    print_info "Updating .env file for Space Database..."
    
    cat > .env << EOF
# Space Database Configuration
DB_TYPE=space

# Space PostgreSQL Settings
SPACE_HOST=localhost
SPACE_PORT=5432
SPACE_DATABASE=habit_tracker_space
SPACE_USERNAME=spaceuser
SPACE_PASSWORD=space123
SPACE_SSL=false

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRE=7d

# Server Configuration
PORT=3000
NODE_ENV=development

# CORS Configuration
FRONTEND_URL=http://localhost:8000

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Space Database Pool Settings
SPACE_POOL_MAX=25
SPACE_IDLE_TIMEOUT=30000

# Space Database Features
SPACE_ENABLE_SEARCH=true
SPACE_ENABLE_ANALYTICS=true
SPACE_ENABLE_REALTIME=true
EOF
    
    print_status ".env file updated with Space Database configuration"
}

# Test Space database connection
test_connection() {
    print_info "Testing Space Database connection..."
    
    # Test with postgres user
    if PGPASSWORD=$db_password psql -h localhost -U postgres -d habit_tracker_space -c "SELECT 1;" > /dev/null 2>&1; then
        print_status "Database connection successful (postgres user)"
    else
        print_error "Database connection failed (postgres user)"
        return 1
    fi
    
    # Test with space user
    if PGPASSWORD=space123 psql -h localhost -U spaceuser -d habit_tracker_space -c "SELECT 1;" > /dev/null 2>&1; then
        print_status "Database connection successful (spaceuser)"
    else
        print_error "Database connection failed (spaceuser)"
        return 1
    fi
}

# Install Node.js dependencies
install_dependencies() {
    print_info "Installing Node.js dependencies..."
    
    if command -v npm &> /dev/null; then
        npm install
        if [ $? -eq 0 ]; then
            print_status "Dependencies installed successfully"
        else
            print_error "Failed to install dependencies"
            return 1
        fi
    else
        print_error "npm is not installed"
        return 1
    fi
}

# Start the Space server
start_server() {
    print_space "Starting Space Database server..."
    
    # Start server in background
    timeout 10s node server-space.js &
    SERVER_PID=$!
    
    sleep 3
    
    # Test health endpoint
    if curl -s http://localhost:3000/api/health > /dev/null; then
        print_status "Space server started successfully!"
        kill $SERVER_PID 2>/dev/null
    else
        print_error "Space server failed to start"
        kill $SERVER_PID 2>/dev/null
        return 1
    fi
}

# Show Space features
show_space_features() {
    print_space "Space Database Features:"
    echo ""
    echo "🚀 Enhanced Features:"
    echo "  • UUID Primary Keys"
    echo "  • JSONB Storage for complex data"
    echo "  • Full-Text Search"
    echo "  • Advanced Analytics"
    echo "  • Performance Optimization"
    echo "  • Enhanced Security"
    echo ""
    echo "📊 Advanced Capabilities:"
    echo "  • Multi-currency support"
    echo "  • Timezone handling"
    echo "  • Real-time sync"
    echo "  • Mobile PWA ready"
    echo "  • Advanced indexing"
    echo ""
    echo "🔍 Search Features:"
    echo "  • Full-text search on habits"
    echo "  • Transaction search"
    echo "  • Category-based filtering"
    echo "  • Tag-based search"
    echo ""
    echo "📈 Analytics Features:"
    echo "  • Performance metrics"
    echo "  • Trend analysis"
    echo "  • Custom reports"
    echo "  • Real-time analytics"
}

# Main setup function
main() {
    echo "Starting Space Database setup..."
    
    # Check if PostgreSQL is installed
    if ! check_postgresql; then
        print_info "Installing PostgreSQL..."
        if ! install_postgresql; then
            print_error "Failed to install PostgreSQL"
            exit 1
        fi
    fi
    
    # Check if PostgreSQL is running
    if ! check_postgresql_running; then
        print_info "Starting PostgreSQL..."
        if ! start_postgresql; then
            print_error "Failed to start PostgreSQL"
            exit 1
        fi
    fi
    
    # Setup Space database
    setup_space_database
    
    # Update .env file
    update_env_file
    
    # Test connection
    if ! test_connection; then
        print_error "Database connection test failed"
        exit 1
    fi
    
    # Install dependencies
    if ! install_dependencies; then
        print_error "Failed to install dependencies"
        exit 1
    fi
    
    # Start server
    if ! start_server; then
        print_error "Failed to start server"
        exit 1
    fi
    
    # Show features
    show_space_features
    
    echo ""
    print_space "Space Database setup complete! 🌌"
    echo ""
    print_info "Database Details:"
    echo "  - Host: localhost"
    echo "  - Port: 5432"
    echo "  - Database: habit_tracker_space"
    echo "  - Username: spaceuser"
    echo "  - Password: space123"
    echo ""
    print_info "Next Steps:"
    echo "1. Start backend server: node server-space.js"
    echo "2. Start frontend: python3 -m http.server 8000"
    echo "3. Open browser: http://localhost:8000"
    echo ""
    print_space "Your data will be stored in Space Database with enhanced features!"
}

# Run main function
main "$@"
