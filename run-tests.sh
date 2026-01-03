#!/bin/bash

echo "======================================"
echo "Falcon Email Service - Quick Test"
echo "======================================"
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if server is running
if ! lsof -i:4000 >/dev/null 2>&1; then
    echo -e "${YELLOW}⚠️  Server not running on port 4000${NC}"
    echo "Starting server in background..."
    npm run dev > /tmp/test-server.log 2>&1 &
    SERVER_PID=$!
    sleep 5
    echo "Server started (PID: $SERVER_PID)"
    echo ""
fi

# Test 1: Health Check
echo "Test 1: Health Check"
echo "-------------------"
HEALTH=$(curl -s http://localhost:4000/api/health)
if echo "$HEALTH" | grep -q "ok"; then
    echo -e "${GREEN}✓ PASSED${NC} - Server is healthy"
    echo "$HEALTH" | head -3
else
    echo -e "${RED}✗ FAILED${NC} - Server not responding"
fi
echo ""

# Test 2: OAuth URL Generation
echo "Test 2: OAuth URL Generation"
echo "----------------------------"
OAUTH=$(curl -s "http://localhost:4000/api/oauth/gmail/connect?userId=test-123")
if echo "$OAUTH" | grep -q "authUrl"; then
    AUTH_URL=$(echo "$OAUTH" | grep -o '"authUrl":"[^"]*"' | cut -d'"' -f4)
    if echo "$AUTH_URL" | grep -q "client_id=798917535444"; then
        echo -e "${GREEN}✓ PASSED${NC} - OAuth URL generated with correct client ID"
        echo "URL: ${AUTH_URL:0:80}..."
    else
        echo -e "${RED}✗ FAILED${NC} - OAuth URL missing client_id"
        echo "Response: $OAUTH"
    fi
else
    echo -e "${RED}✗ FAILED${NC} - No authUrl in response"
    echo "Response: $OAUTH"
fi
echo ""

# Test 3: Database Connection
echo "Test 3: Database Connection"
echo "---------------------------"
if command -v mysql &> /dev/null; then
    if mysql -u root -e "USE falconmail_service;" 2>/dev/null; then
        echo -e "${GREEN}✓ PASSED${NC} - Database exists and accessible"
        ACCOUNT_COUNT=$(mysql -u root -s -N -e "SELECT COUNT(*) FROM falconmail_service.email_accounts;" 2>/dev/null)
        if [ $? -eq 0 ]; then
            echo "Connected accounts: $ACCOUNT_COUNT"
        fi
    else
        echo -e "${YELLOW}⚠️  WARNING${NC} - Database not found. Run: ./setup-database.sh"
    fi
else
    echo -e "${YELLOW}⚠️  WARNING${NC} - MySQL not installed"
fi
echo ""

# Test 4: Environment Variables
echo "Test 4: Environment Variables"
echo "-----------------------------"
if grep -q "GMAIL_CLIENT_ID=798917535444" .env; then
    echo -e "${GREEN}✓ PASSED${NC} - Gmail Client ID configured"
fi
if grep -q "GMAIL_CLIENT_SECRET=GOCSPX-" .env; then
    echo -e "${GREEN}✓ PASSED${NC} - Gmail Client Secret configured"
fi
if grep -q "ENCRYPTION_KEY=354eb39519d8b8d84ab36ed077f3c459" .env; then
    echo -e "${GREEN}✓ PASSED${NC} - Encryption key configured"
fi
echo ""

# Summary
echo "======================================"
echo "Test Summary"
echo "======================================"
echo ""
echo "Next Steps:"
echo "1. Complete OAuth flow by opening:"
echo "   http://localhost:4000/api/oauth/gmail/connect?userId=test-123"
echo ""
echo "2. Follow the test plan in TEST_PLAN.md for detailed testing"
echo ""
echo "3. Setup database (if not done):"
echo "   ./setup-database.sh"
echo ""

# Cleanup if we started the server
if [ ! -z "$SERVER_PID" ]; then
    echo "Server still running in background (PID: $SERVER_PID)"
    echo "To stop: kill $SERVER_PID"
fi
