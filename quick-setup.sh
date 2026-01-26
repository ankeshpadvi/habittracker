#!/bin/bash

# MongoDB Atlas Quick Setup Script for Habit & Finance Tracker
# This script helps you set up MongoDB Atlas quickly

echo "🚀 MongoDB Atlas Quick Setup for Habit & Finance Tracker"
echo "=========================================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo ""
echo "${BLUE}Step 1: MongoDB Atlas Account Setup${NC}"
echo "-------------------------------------------"
echo "1. Visit: https://www.mongodb.com/cloud/atlas"
echo "2. Click 'Start Free' and sign up"
echo "3. Verify your email address"
echo ""
read -p "${YELLOW}Press Enter after you've created your Atlas account...${NC}"

echo ""
echo "${BLUE}Step 2: Create Your Cluster${NC}"
echo "-------------------------------"
echo "1. Click 'Build a Cluster'"
echo "2. Select M0 Sandbox (FREE - 512MB)"
echo "3. Choose AWS as cloud provider"
echo "4. Select nearest region (Mumbai or Singapore recommended)"
echo "5. Name your cluster: habit-tracker-cluster"
echo "6. Click 'Create Cluster'"
echo ""
read -p "${YELLOW}Press Enter after you've created your cluster...${NC}"

echo ""
echo "${BLUE}Step 3: Configure Network Access${NC}"
echo "------------------------------------"
echo "1. Go to 'Network Access' in left menu"
echo "2. Click 'Add IP Address'"
echo "3. Select 'Allow Access from Anywhere' (0.0.0.0/0)"
echo "4. Click 'Confirm'"
echo ""
read -p "${YELLOW}Press Enter after you've configured network access...${NC}"

echo ""
echo "${BLUE}Step 4: Create Database User${NC}"
echo "------------------------------"
echo "1. Go to 'Database Access' in left menu"
echo "2. Click 'Add New Database User'"
echo "3. Username: habittracker"
echo "4. Password: [Create a strong password and save it!]"
echo "5. Database User Privileges: Read and write to any database"
echo "6. Click 'Add User'"
echo ""
read -p "${YELLOW}Press Enter after you've created the database user...${NC}"

echo ""
echo "${BLUE}Step 5: Get Connection String${NC}"
echo "-----------------------------"
echo "1. Go to 'Clusters' → Click 'Connect' on your cluster"
echo "2. Select 'Drivers'"
echo "3. Copy the connection string"
echo ""
echo "${GREEN}Your connection string will look like this:${NC}"
echo "mongodb+srv://habittracker:<password>@cluster0.xxxxx.mongodb.net/habit-finance-tracker?retryWrites=true&w=majority"
echo ""
read -p "${YELLOW}Press Enter after you've copied your connection string...${NC}"

echo ""
echo "${BLUE}Step 6: Configure Application${NC}"
echo "------------------------------"

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    cp .env.example .env
    echo "${GREEN}✅ Created .env file from template${NC}"
else
    echo "${YELLOW}⚠️  .env file already exists${NC}"
fi

echo ""
echo "${GREEN}Now, follow these steps:${NC}"
echo "1. Open the .env file"
echo "2. Replace YOUR_PASSWORD in MONGODB_URI with your actual password"
echo "3. Replace cluster0.xxxxx with your actual cluster name"
echo ""
echo "${BLUE}Example .env configuration:${NC}"
echo "MONGODB_URI=mongodb+srv://habittracker:YourPassword123@cluster0.abcde.mongodb.net/habit-finance-tracker?retryWrites=true&w=majority"
echo ""

# Ask for connection string
read -p "${YELLOW}Paste your connection string here (or press Enter to skip): ${NC}" connection_string

if [ ! -z "$connection_string" ]; then
    # Update .env file with the connection string
    sed -i "s|MONGODB_URI=.*|MONGODB_URI=$connection_string|" .env
    echo "${GREEN}✅ Updated .env file with your connection string${NC}"
fi

echo ""
echo "${BLUE}Step 7: Install Dependencies & Start Application${NC}"
echo "----------------------------------------------------"

# Check if Node.js is installed
if command -v node &> /dev/null; then
    echo "${GREEN}✅ Node.js is installed${NC}"
    
    # Check if npm is installed
    if command -v npm &> /dev/null; then
        echo "${GREEN}✅ npm is installed${NC}"
        
        # Install dependencies
        echo "${YELLOW}Installing Node.js dependencies...${NC}"
        npm install
        
        if [ $? -eq 0 ]; then
            echo "${GREEN}✅ Dependencies installed successfully${NC}"
            
            echo ""
            echo "${BLUE}Starting your application...${NC}"
            echo "Backend will start on port 3000"
            echo "Frontend needs to be started on port 8000"
            echo ""
            
            # Start the backend server
            echo "${YELLOW}Starting backend server...${NC}"
            npm run dev &
            BACKEND_PID=$!
            
            echo "${GREEN}✅ Backend server started (PID: $BACKEND_PID)${NC}"
            echo ""
            echo "${BLUE}Now start the frontend:${NC}"
            echo "Open a new terminal and run: python3 -m http.server 8000"
            echo ""
            echo "${GREEN}Then open: http://localhost:8000${NC}"
            echo ""
            echo "${BLUE}Your data will automatically sync to MongoDB Atlas!${NC}"
            
            # Keep the script running
            wait $BACKEND_PID
        else
            echo "${RED}❌ Failed to install dependencies${NC}"
            echo "Please run: npm install manually"
        fi
    else
        echo "${RED}❌ npm is not installed${NC}"
        echo "Please install Node.js and npm first"
    fi
else
    echo "${RED}❌ Node.js is not installed${NC}"
    echo "Please install Node.js from https://nodejs.org/"
fi

echo ""
echo "${GREEN}🎉 Setup Complete!${NC}"
echo ""
echo "${BLUE}Useful Links:${NC}"
echo "- MongoDB Atlas Dashboard: https://cloud.mongodb.com/"
echo "- Your Cluster: Check your Atlas dashboard"
echo "- Application: http://localhost:8000 (once started)"
echo ""
echo "${BLUE}Troubleshooting:${NC}"
echo "- If connection fails, check IP whitelist in Atlas"
echo "- Verify username and password in connection string"
echo "- Make sure your cluster is active (green status)"
echo ""
echo "${GREEN}Happy tracking! 🚀${NC}"
