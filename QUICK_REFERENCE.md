# Falcon Email Service - Quick Reference Card

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Build project
npm run build

# Setup database
./setup-database.sh

# Start development server
npm run dev

# Run quick tests
./run-tests.sh
```

## 📋 Common Commands

### Server Management
```bash
# Start dev server (auto-reload)
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Stop running server
pkill -f "tsx watch"
```

### Database
```bash
# Create database
mysql -u root -p < database/schema.sql

# View connected accounts
mysql -u root -p falconmail_service -e "SELECT * FROM email_accounts;"

# View emails
mysql -u root -p falconmail_service -e "SELECT id, subject, from_address FROM emails LIMIT 10;"

# Clear test data
mysql -u root -p falconmail_service -e "DELETE FROM email_accounts WHERE user_id LIKE 'test-%';"
```

## 🔑 API Endpoints

### Health Check
```bash
curl http://localhost:4000/api/health
```

### OAuth - Connect Gmail
```bash
curl "http://localhost:4000/api/oauth/gmail/connect?userId=USER_ID"
```

### OAuth - Disconnect
```bash
curl -X POST http://localhost:4000/api/oauth/gmail/disconnect \
  -H "Content-Type: application/json" \
  -d '{"accountId": 1}'
```

### List Accounts
```bash
curl -H "x-user-id: USER_ID" \
  http://localhost:4000/api/accounts
```

### List Emails
```bash
curl -H "x-user-id: USER_ID" \
  "http://localhost:4000/api/emails?page=1&limit=25"
```

### Get Single Email
```bash
curl -H "x-user-id: USER_ID" \
  http://localhost:4000/api/emails/EMAIL_ID
```

### Send Email
```bash
curl -X POST http://localhost:4000/api/emails/send \
  -H "Content-Type: application/json" \
  -H "x-user-id: USER_ID" \
  -d '{
    "accountId": 1,
    "to": ["recipient@example.com"],
    "subject": "Test Email",
    "body": "Email body here",
    "isHtml": false
  }'
```

## 🔐 Environment Variables

```bash
# Server
PORT=4000
NODE_ENV=development

# Gmail OAuth
GMAIL_CLIENT_ID=your_client_id.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=your_client_secret
GMAIL_REDIRECT_URI=http://localhost:4000/api/oauth/gmail/callback

# Security
ENCRYPTION_KEY=your-32-byte-hex-key

# Database
DB_HOST=localhost
DB_PORT=3306
DB_NAME=falconmail_service
DB_USER=root
DB_PASSWORD=
```

## 🛠️ Troubleshooting

### Server won't start
```bash
# Check if port is in use
lsof -i:4000

# Kill process on port
lsof -ti:4000 | xargs kill -9

# Check for errors
npm run dev
```

### OAuth client_id is empty
```bash
# Restart server
pkill -f "tsx watch"
npm run dev

# Verify .env file
cat .env | grep GMAIL_CLIENT_ID

# Rebuild project
npm run build
```

### Database connection error
```bash
# Check MySQL is running
sudo systemctl status mysql

# Start MySQL
sudo systemctl start mysql

# Test connection
mysql -u root -p -e "SHOW DATABASES;"
```

### "redirect_uri_mismatch" error
- Go to Google Cloud Console → Credentials
- Edit OAuth 2.0 Client ID
- Add: `http://localhost:4000/api/oauth/gmail/callback`
- Save and try again

## 📊 Database Schema

### Tables
- `email_accounts` - Connected Gmail/Outlook accounts
- `emails` - Email messages
- `email_attachments` - Email attachments
- `sync_logs` - Sync operation logs

### Key Queries
```sql
-- Count accounts per user
SELECT user_id, COUNT(*) FROM email_accounts GROUP BY user_id;

-- Count emails per account
SELECT email_account_id, COUNT(*) FROM emails GROUP BY email_account_id;

-- Recent sync logs
SELECT * FROM sync_logs ORDER BY started_at DESC LIMIT 10;

-- Find unread emails
SELECT id, subject, from_address FROM emails WHERE status = 'unread';
```

## 🔧 Useful Tools

### Generate Encryption Key
```bash
openssl rand -hex 32
```

### Test OAuth Flow
```bash
# Get OAuth URL
curl "http://localhost:4000/api/oauth/gmail/connect?userId=test-123"

# Copy authUrl from response
# Open in browser
# Authorize
# Check database for new account
```

### Check Server Logs
```bash
# Real-time logs
npm run dev

# Background logs
tail -f /tmp/server.log

# PM2 logs (production)
pm2 logs falcon-email-service
```

## 📁 Project Structure

```
falconmail_service/
├── src/
│   ├── config/         # Database config
│   ├── middleware/     # Express middleware
│   ├── routes/         # API routes
│   ├── services/       # Gmail/Graph services
│   ├── utils/          # Encryption utilities
│   └── index.ts        # Main entry point
├── database/
│   └── schema.sql      # Database schema
├── .env                # Environment variables
├── package.json
└── tsconfig.json
```

## 🔗 Important Links

- **Test Plan:** [TEST_PLAN.md](TEST_PLAN.md)
- **Quick Start:** [QUICKSTART.md](QUICKSTART.md)
- **Full Documentation:** [README.md](README.md)
- **Deployment:** [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md)
- **Email Plan:** [EMAIL_INTEGRATION_PLAN.md](EMAIL_INTEGRATION_PLAN.md)

## 📞 Support

- Gmail API Docs: https://developers.google.com/gmail/api
- Google Cloud Console: https://console.cloud.google.com
- Node.js Docs: https://nodejs.org/docs

## ✅ Quick Health Check

Run this to verify everything is working:

```bash
./run-tests.sh
```

## 🎯 Next Steps

1. ✅ Setup Google Cloud OAuth credentials
2. ✅ Configure .env file
3. ✅ Setup database
4. ✅ Test OAuth flow
5. ✅ Connect first Gmail account
6. ✅ Send test email
7. ✅ Integrate with CRM frontend

---

**Version:** 1.0.0  
**Last Updated:** January 3, 2026
