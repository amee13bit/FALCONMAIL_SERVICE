# Quick Start Guide - Gmail API Integration

## Step 1: Google Cloud Console Setup (5 minutes)

### Create Project & Enable Gmail API

1. Go to https://console.cloud.google.com
2. Click "Select a project" → "New Project"
3. Name: "Falcon Email Integration"
4. Click "Create"
5. In the search bar, type "Gmail API"
6. Click "Gmail API" → "Enable"

### Configure OAuth Consent Screen

1. Go to "APIs & Services" → "OAuth consent screen"
2. Select "External" → "Create"
3. Fill in:
   - App name: Falcon CRM Email
   - User support email: [your email]
   - Developer contact: [your email]
4. Click "Save and Continue"
5. Click "Add or Remove Scopes"
6. Search and add these scopes:
   - Gmail API → .../auth/gmail.readonly
   - Gmail API → .../auth/gmail.send
   - Gmail API → .../auth/gmail.modify
   - Gmail API → .../auth/gmail.labels
7. Click "Update" → "Save and Continue"
8. Add test users (your Gmail address)
9. Click "Save and Continue" → "Back to Dashboard"

### Create OAuth Credentials

1. Go to "APIs & Services" → "Credentials"
2. Click "Create Credentials" → "OAuth 2.0 Client ID"
3. Application type: "Web application"
4. Name: "Falcon Email Service"
5. Authorized redirect URIs → "Add URI":
   - http://localhost:4000/api/oauth/gmail/callback
6. Click "Create"
7. Copy the Client ID and Client Secret

## Step 2: Configure Environment Variables

1. Open .env file in the project
2. Update these values:


GMAIL_CLIENT_ID=your_client_id_here.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=your_client_secret_here


3. Generate encryption key:

openssl rand -hex 32


4. Update ENCRYPTION_KEY in .env with the generated key

## Step 3: Setup Database

Run the setup script:

./setup-database.sh


Or manually:

mysql -u root -p
CREATE DATABASE falconmail_service;
USE falconmail_service;
SOURCE database/schema.sql;


## Step 4: Start the Server

npm run dev


You should see:

✅ Falcon Email Service running on port 4000
📧 Environment: development
🔗 Health check: http://localhost:4000/api/health


## Step 5: Test OAuth Flow

### Option 1: Using curl

# Get OAuth URL
curl "http://localhost:4000/api/oauth/gmail/connect?userId=test-user-123"

# Copy the authUrl and open it in your browser
# Authorize with your Gmail account
# After authorization, check the database:

mysql -u root -p falconmail_service -e "SELECT * FROM email_accounts;"


### Option 2: Using Browser

1. Open: http://localhost:4000/api/oauth/gmail/connect?userId=test-user-123
2. Copy the authUrl from the response
3. Paste in browser and authorize
4. You'll be redirected to your CRM frontend

## Step 6: Test Sending Email

curl -X POST http://localhost:4000/api/emails/send \
  -H "Content-Type: application/json" \
  -H "x-user-id: test-user-123" \
  -d '{
    "accountId": 1,
    "to": ["recipient@example.com"],
    "subject": "Test Email from Falcon CRM",
    "body": "This is a test email sent via Gmail API!",
    "isHtml": false
  }'


## Troubleshooting

### "Invalid client" error
- Verify GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET are correct
- Check if redirect URI matches exactly (including http vs https)

### "Access denied" error
- Make sure you added your Gmail as a test user
- Verify all required scopes are added

### "Redirect URI mismatch"
- Go to Google Cloud Console → Credentials
- Edit OAuth 2.0 Client ID
- Ensure http://localhost:4000/api/oauth/gmail/callback is listed

### Database connection error
- Check MySQL is running: sudo systemctl status mysql
- Verify DB credentials in .env
- Make sure database exists

## Next Steps

1. ✅ Test OAuth flow with your Gmail account
2. ✅ Send a test email
3. 📝 Integrate with your CRM frontend
4. 🔄 Implement background email sync
5. 📊 Add webhook support for real-time updates

## Useful Commands


# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Check logs
tail -f /tmp/server.log

# Test health endpoint
curl http://localhost:4000/api/health


## API Endpoints Reference

### OAuth
- GET /api/oauth/gmail/connect?userId={userId}
- GET /api/oauth/gmail/callback?code={code}&state={userId}
- POST /api/oauth/gmail/disconnect

### Accounts
- GET /api/accounts (Header: x-user-id)
- GET /api/accounts/:id (Header: x-user-id)

### Emails
- GET /api/emails (Header: x-user-id)
- GET /api/emails/:id (Header: x-user-id)
- POST /api/emails/send (Header: x-user-id)

## Support

- Gmail API Docs: https://developers.google.com/gmail/api
- Full Plan: EMAIL_INTEGRATION_PLAN.md
- README: README.md
