# Gmail API Integration - Testing Checklist

Use this checklist to verify your Gmail integration is working correctly.

## ✅ Pre-Flight Checks

- [ ] Node.js 20+ installed (`node --version`)
- [ ] Dependencies installed (`npm install`)
- [ ] Project builds successfully (`npm run build`)
- [ ] `.env` file has Gmail credentials
- [ ] Google Cloud Console OAuth configured
- [ ] MySQL installed and running

## ✅ Google Cloud Console Setup

- [ ] Gmail API enabled
- [ ] OAuth consent screen created (External)
- [ ] App name set to "Falcon CRM Email"
- [ ] Your Gmail added as test user
- [ ] OAuth 2.0 Client ID created (Web application)
- [ ] Redirect URI added: `http://localhost:4000/api/oauth/gmail/callback`
- [ ] Scopes added:
  - [ ] `https://www.googleapis.com/auth/gmail.readonly`
  - [ ] `https://www.googleapis.com/auth/gmail.send`
  - [ ] `https://www.googleapis.com/auth/gmail.modify`
  - [ ] `https://www.googleapis.com/auth/gmail.labels`
- [ ] Client ID and Secret copied to `.env`

## ✅ Environment Configuration

Your `.env` should have:

- [ ] `GMAIL_CLIENT_ID=798917535444-...`
- [ ] `GMAIL_CLIENT_SECRET=GOCSPX-...`
- [ ] `GMAIL_REDIRECT_URI=http://localhost:4000/api/oauth/gmail/callback`
- [ ] `ENCRYPTION_KEY=354eb39519d8b8d84ab36ed077f3c459...`
- [ ] `DB_HOST=localhost`
- [ ] `DB_NAME=falconmail_service`
- [ ] `DB_USER=root`
- [ ] `PORT=4000`

## ✅ Database Setup

- [ ] MySQL service running
- [ ] Database created: `CREATE DATABASE falconmail_service;`
- [ ] Schema loaded: `mysql -u root -p < database/schema.sql`
- [ ] Tables exist:
  - [ ] `email_accounts`
  - [ ] `emails`
  - [ ] `email_attachments`
  - [ ] `sync_logs`

## ✅ Server Startup

- [ ] Server starts: `npm run dev`
- [ ] No errors in console
- [ ] See: "✅ Falcon Email Service running on port 4000"
- [ ] See: "🔑 Gmail Client ID configured: Yes"
- [ ] Health check works: `curl http://localhost:4000/api/health`

## ✅ OAuth Flow Testing

### Step 1: Generate OAuth URL
- [ ] Run: `curl "http://localhost:4000/api/oauth/gmail/connect?userId=test-123"`
- [ ] Response contains `authUrl`
- [ ] `authUrl` contains `client_id=798917535444...`
- [ ] `authUrl` contains `redirect_uri=http%3A%2F%2Flocalhost%3A4000...`

### Step 2: Authorize in Browser
- [ ] Copy `authUrl` and open in browser
- [ ] Google login page appears
- [ ] Select your Gmail account
- [ ] Permission screen shows "Falcon CRM Email"
- [ ] Shows Gmail permissions
- [ ] Click "Continue" or "Allow"

### Step 3: Verify Callback
- [ ] Redirected to callback URL
- [ ] Then redirected to CRM frontend
- [ ] No error messages

### Step 4: Check Database
- [ ] Run: `mysql -u root -p falconmail_service -e "SELECT * FROM email_accounts;"`
- [ ] Account row exists
- [ ] `user_id` = `test-123`
- [ ] `email_address` = your Gmail
- [ ] `provider` = `gmail`
- [ ] `sync_status` = `active`
- [ ] `access_token` and `refresh_token` are encrypted (long strings)

## ✅ API Endpoints Testing

### List Accounts
- [ ] Run: `curl -H "x-user-id: test-123" http://localhost:4000/api/accounts`
- [ ] Returns JSON array with your account
- [ ] No errors

### Get Account Details
- [ ] Run: `curl -H "x-user-id: test-123" http://localhost:4000/api/accounts/1`
- [ ] Returns account details
- [ ] Matches database

### List Emails
- [ ] Run: `curl -H "x-user-id: test-123" http://localhost:4000/api/emails`
- [ ] Returns JSON (may be empty if no sync yet)
- [ ] No authentication errors

## ✅ Send Email Test

- [ ] Prepare send request:
```bash
curl -X POST http://localhost:4000/api/emails/send \
  -H "Content-Type: application/json" \
  -H "x-user-id: test-123" \
  -d '{
    "accountId": 1,
    "to": ["your-test-email@example.com"],
    "subject": "Test from Falcon CRM",
    "body": "This is a test!",
    "isHtml": false
  }'
```

- [ ] Response: `{"success": true, "emailId": "..."}`
- [ ] Check Gmail sent folder
- [ ] Email received by recipient
- [ ] Subject and body correct

## ✅ Security Checks

- [ ] Tokens encrypted in database (not plain text)
- [ ] Encryption format: `iv:authTag:encryptedData`
- [ ] No secrets in console logs
- [ ] `.env` in `.gitignore`
- [ ] Error messages don't expose sensitive data

## ✅ Error Handling

- [ ] Invalid user ID returns 401/404
- [ ] Missing auth header returns 401
- [ ] Invalid account ID returns 404
- [ ] Server doesn't crash on bad input

## ✅ Disconnect Test

- [ ] Run:
```bash
curl -X POST http://localhost:4000/api/oauth/gmail/disconnect \
  -H "Content-Type: application/json" \
  -d '{"accountId": 1}'
```

- [ ] Response: `{"success": true}`
- [ ] Database: `sync_status` = `disconnected`
- [ ] Database: `access_token` = `NULL`

## ✅ Performance

- [ ] Multiple simultaneous requests work
- [ ] Response times < 1 second
- [ ] No memory leaks
- [ ] Server stable after 100+ requests

## 🎯 Final Verification

Run the automated test script:

```bash
./run-tests.sh
```

All tests should show: ✓ PASSED

## 📝 Sign-Off

Once all items are checked:

- [ ] All tests passing
- [ ] OAuth flow working end-to-end
- [ ] Can send and receive emails
- [ ] Security verified
- [ ] Performance acceptable
- [ ] Ready for integration with CRM frontend

**Tester:** _______________  
**Date:** _______________  
**Status:** ⬜ APPROVED / ⬜ NEEDS WORK

## 🚀 Next Steps After Testing

1. [ ] Document test results
2. [ ] Create production OAuth credentials
3. [ ] Setup production database
4. [ ] Deploy to staging environment
5. [ ] Integrate with CRM frontend
6. [ ] User acceptance testing
7. [ ] Production deployment

---

**Need Help?**

- See [TEST_PLAN.md](TEST_PLAN.md) for detailed test procedures
- See [QUICK_REFERENCE.md](QUICK_REFERENCE.md) for common commands
- See [QUICKSTART.md](QUICKSTART.md) for setup guide
