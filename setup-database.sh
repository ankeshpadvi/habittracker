#!/bin/bash

# Multi-Database Setup Script for Habit & Finance Tracker
# Supports MongoDB, PostgreSQL, and MySQL

echo "🗄️  Habit & Finance Tracker - Database Setup"
echo "=============================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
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

# Check if Node.js is installed
check_nodejs() {
    if command -v node &> /dev/null; then
        print_status "Node.js is installed: $(node --version)"
    else
        print_error "Node.js is not installed. Please install Node.js first."
        echo "Visit: https://nodejs.org/"
        exit 1
    fi
}

# Check if npm is installed
check_npm() {
    if command -v npm &> /dev/null; then
        print_status "npm is installed: $(npm --version)"
    else
        print_error "npm is not installed. Please install npm first."
        exit 1
    fi
}

# Install dependencies
install_dependencies() {
    print_info "Installing Node.js dependencies..."
    npm install
    
    if [ $? -eq 0 ]; then
        print_status "Dependencies installed successfully"
    else
        print_error "Failed to install dependencies"
        exit 1
    fi
}

# Database selection menu
select_database() {
    echo ""
    print_info "Select your preferred database:"
    echo "1) MongoDB (Recommended for beginners)"
    echo "2) PostgreSQL (Advanced features)"
    echo "3) MySQL (Fast and simple)"
    echo "4) Exit"
    echo ""
    
    while true; do
        read -p "Enter your choice (1-4): " choice
        case $choice in
            1)
                DB_TYPE="mongodb"
                print_status "Selected: MongoDB"
                break
                ;;
            2)
                DB_TYPE="postgresql"
                print_status "Selected: PostgreSQL"
                break
                ;;
            3)
                DB_TYPE="mysql"
                print_status "Selected: MySQL"
                break
                ;;
            4)
                echo "Exiting..."
                exit 0
                ;;
            *)
                print_error "Invalid choice. Please enter 1-4."
                ;;
        esac
    done
}

# Setup MongoDB
setup_mongodb() {
    print_info "Setting up MongoDB..."
    
    echo ""
    print_info "MongoDB Setup Options:"
    echo "1) MongoDB Atlas (Cloud - Recommended)"
    echo "2) Local MongoDB"
    echo "3) Skip MongoDB setup"
    echo ""
    
    read -p "Choose MongoDB setup option (1-3): " mongo_choice
    
    case $mongo_choice in
        1)
            setup_mongodb_atlas
            ;;
        2)
            setup_mongodb_local
            ;;
        3)
            print_warning "Skipping MongoDB setup"
            ;;
        *)
            print_error "Invalid choice"
            return 1
            ;;
    esac
}

# Setup MongoDB Atlas
setup_mongodb_atlas() {
    print_info "MongoDB Atlas Setup Instructions:"
    echo "1. Visit: https://www.mongodb.com/cloud/atlas"
    echo "2. Create a free account"
    echo "3. Create a new cluster (M0 Sandbox is free)"
    echo "4. Configure network access (Allow access from anywhere)"
    echo "5. Create database user"
    echo "6. Get connection string"
    echo ""
    
    read -p "Press Enter after you've completed these steps..."
    
    read -p "Enter your MongoDB connection string: " mongodb_uri
    
    if [ ! -z "$mongodb_uri" ]; then
        sed "s|MONGODB_URI=.*|MONGODB_URI=$mongodb_uri|" .env.multi > .env
        print_status "MongoDB Atlas configured"
    else
        print_warning "No connection string provided"
    fi
}

# Setup Local MongoDB
setup_mongodb_local() {
    print_info "Setting up local MongoDB..."
    
    # Check if MongoDB is installed
    if command -v mongod &> /dev/null; then
        print_status "MongoDB is installed"
        
        # Check if MongoDB is running
        if pgrep mongod > /dev/null; then
            print_status "MongoDB is running"
        else
            print_warning "MongoDB is not running"
            print_info "Starting MongoDB..."
            
            # Try to start MongoDB
            if command -v systemctl &> /dev/null; then
                sudo systemctl start mongod
                print_status "MongoDB started via systemctl"
            else
                print_warning "Please start MongoDB manually"
                print_info "Run: mongod"
            fi
        fi
        
        # Configure environment
        sed "s|MONGODB_URI=.*|MONGODB_URI=mongodb://localhost:27017/habit-finance-tracker|" .env.multi > .env
        print_status "Local MongoDB configured"
    else
        print_error "MongoDB is not installed"
        print_info "Install MongoDB:"
        echo "Ubuntu/Debian: sudo apt-get install mongodb"
        echo "macOS: brew install mongodb-community"
        echo "Windows: Download from https://www.mongodb.com/try/download/community"
    fi
}

# Setup PostgreSQL
setup_postgresql() {
    print_info "Setting up PostgreSQL..."
    
    echo ""
    print_info "PostgreSQL Setup Options:"
    echo "1) Cloud PostgreSQL (ElephantSQL - Free)"
    echo "2) Local PostgreSQL"
    echo "3) Skip PostgreSQL setup"
    echo ""
    
    read -p "Choose PostgreSQL setup option (1-3): " pg_choice
    
    case $pg_choice in
        1)
            setup_postgresql_cloud
            ;;
        2)
            setup_postgresql_local
            ;;
        3)
            print_warning "Skipping PostgreSQL setup"
            ;;
        *)
            print_error "Invalid choice"
            return 1
            ;;
    esac
}

# Setup Cloud PostgreSQL
setup_postgresql_cloud() {
    print_info "Cloud PostgreSQL Setup Instructions:"
    echo "1. Visit: https://www.elephantsql.com/"
    echo "2. Create a free account"
    echo "3. Create a new database"
    echo "4. Get connection details"
    echo ""
    
    read -p "Press Enter after you've completed these steps..."
    
    read -p "Enter PostgreSQL host: " pg_host
    read -p "Enter PostgreSQL database name: " pg_db
    read -p "Enter PostgreSQL username: " pg_user
    read -s -p "Enter PostgreSQL password: " pg_password
    echo ""
    
    if [ ! -z "$pg_host" ] && [ ! -z "$pg_db" ] && [ ! -z "$pg_user" ]; then
        sed "s|DB_TYPE=.*|DB_TYPE=postgresql|" .env.multi > .env.tmp
        sed "s|POSTGRES_HOST=.*|POSTGRES_HOST=$pg_host|" .env.tmp > .env
        sed "s|POSTGRES_DATABASE=.*|POSTGRES_DATABASE=$pg_db|" .env.tmp > .env.tmp2
        sed "s|POSTGRES_USERNAME=.*|POSTGRES_USERNAME=$pg_user|" .env.tmp2 > .env
        sed "s|POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$pg_password|" .env > .env.tmp
        mv .env.tmp .env
        rm -f .env.tmp2
        
        print_status "Cloud PostgreSQL configured"
    else
        print_error "Incomplete PostgreSQL configuration"
    fi
}

# Setup Local PostgreSQL
setup_postgresql_local() {
    print_info "Setting up local PostgreSQL..."
    
    # Check if PostgreSQL is installed
    if command -v psql &> /dev/null; then
        print_status "PostgreSQL is installed"
        
        # Check if PostgreSQL is running
        if pgrep postgres > /dev/null; then
            print_status "PostgreSQL is running"
        else
            print_warning "PostgreSQL is not running"
            print_info "Starting PostgreSQL..."
            
            if command -v systemctl &> /dev/null; then
                sudo systemctl start postgresql
                print_status "PostgreSQL started via systemctl"
            else
                print_warning "Please start PostgreSQL manually"
            fi
        fi
        
        # Create database
        print_info "Creating database..."
        createdb -U postgres habit_tracker 2>/dev/null || print_warning "Database might already exist"
        
        # Configure environment
        sed "s|DB_TYPE=.*|DB_TYPE=postgresql|" .env.multi > .env
        print_status "Local PostgreSQL configured"
    else
        print_error "PostgreSQL is not installed"
        print_info "Install PostgreSQL:"
        echo "Ubuntu/Debian: sudo apt-get install postgresql postgresql-contrib"
        echo "macOS: brew install postgresql"
        echo "Windows: Download from https://www.postgresql.org/download/windows/"
    fi
}

# Setup MySQL
setup_mysql() {
    print_info "Setting up MySQL..."
    
    echo ""
    print_info "MySQL Setup Options:"
    echo "1) Cloud MySQL (PlanetScale - Free tier)"
    echo "2) Local MySQL"
    echo "3) Skip MySQL setup"
    echo ""
    
    read -p "Choose MySQL setup option (1-3): " mysql_choice
    
    case $mysql_choice in
        1)
            setup_mysql_cloud
            ;;
        2)
            setup_mysql_local
            ;;
        3)
            print_warning "Skipping MySQL setup"
            ;;
        *)
            print_error "Invalid choice"
            return 1
            ;;
    esac
}

# Setup Cloud MySQL
setup_mysql_cloud() {
    print_info "Cloud MySQL Setup Instructions:"
    echo "1. Visit: https://planetscale.com/"
    echo "2. Create a free account"
    echo "3. Create a new database"
    echo "4. Get connection details"
    echo ""
    
    read -p "Press Enter after you've completed these steps..."
    
    read -p "Enter MySQL host: " mysql_host
    read -p "Enter MySQL database name: " mysql_db
    read -p "Enter MySQL username: " mysql_user
    read -s -p "Enter MySQL password: " mysql_password
    echo ""
    
    if [ ! -z "$mysql_host" ] && [ ! -z "$mysql_db" ] && [ ! -z "$mysql_user" ]; then
        sed "s|DB_TYPE=.*|DB_TYPE=mysql|" .env.multi > .env.tmp
        sed "s|MYSQL_HOST=.*|MYSQL_HOST=$mysql_host|" .env.tmp > .env
        sed "s|MYSQL_DATABASE=.*|MYSQL_DATABASE=$mysql_db|" .env.tmp > .env.tmp2
        sed "s|MYSQL_USERNAME=.*|MYSQL_USERNAME=$mysql_user|" .env.tmp2 > .env
        sed "s|MYSQL_PASSWORD=.*|MYSQL_PASSWORD=$mysql_password|" .env > .env.tmp
        mv .env.tmp .env
        rm -f .env.tmp2
        
        print_status "Cloud MySQL configured"
    else
        print_error "Incomplete MySQL configuration"
    fi
}

# Setup Local MySQL
setup_mysql_local() {
    print_info "Setting up local MySQL..."
    
    # Check if MySQL is installed
    if command -v mysql &> /dev/null; then
        print_status "MySQL is installed"
        
        # Check if MySQL is running
        if pgrep mysqld > /dev/null; then
            print_status "MySQL is running"
        else
            print_warning "MySQL is not running"
            print_info "Starting MySQL..."
            
            if command -v systemctl &> /dev/null; then
                sudo systemctl start mysql
                print_status "MySQL started via systemctl"
            else
                print_warning "Please start MySQL manually"
            fi
        fi
        
        # Create database
        print_info "Creating database..."
        mysql -u root -e "CREATE DATABASE IF NOT EXISTS habit_tracker;" 2>/dev/null || print_warning "Database might already exist"
        
        # Configure environment
        sed "s|DB_TYPE=.*|DB_TYPE=mysql|" .env.multi > .env
        print_status "Local MySQL configured"
    else
        print_error "MySQL is not installed"
        print_info "Install MySQL:"
        echo "Ubuntu/Debian: sudo apt-get install mysql-server"
        echo "macOS: brew install mysql"
        echo "Windows: Download from https://dev.mysql.com/downloads/mysql/"
    fi
}

# Test database connection
test_connection() {
    print_info "Testing database connection..."
    
    # Start the server to test connection
    timeout 10s npm run dev 2>/dev/null &
    SERVER_PID=$!
    
    sleep 3
    
    # Test health endpoint
    if curl -s http://localhost:3000/api/health > /dev/null; then
        print_status "Database connection successful!"
    else
        print_error "Database connection failed"
        print_info "Please check your configuration"
    fi
    
    # Stop the test server
    kill $SERVER_PID 2>/dev/null
}

# Main setup function
main() {
    echo "Starting database setup..."
    
    # Check prerequisites
    check_nodejs
    check_npm
    
    # Install dependencies
    install_dependencies
    
    # Select database
    select_database
    
    # Setup selected database
    case $DB_TYPE in
        mongodb)
            setup_mongodb
            ;;
        postgresql)
            setup_postgresql
            ;;
        mysql)
            setup_mysql
            ;;
    esac
    
    # Test connection
    test_connection
    
    echo ""
    print_status "Database setup complete!"
    echo ""
    print_info "Next steps:"
    echo "1. Start the server: npm run dev"
    echo "2. Start the frontend: python3 -m http.server 8000"
    echo "3. Open your browser: http://localhost:8000"
    echo ""
    print_info "Configuration saved in .env file"
    print_info "You can change database by editing DB_TYPE in .env"
}

# Run main function
main "$@"
