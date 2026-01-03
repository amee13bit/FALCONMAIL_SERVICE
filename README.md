# Falcon Email Service

Email integration microservice for Falcon CRM with Gmail and Outlook support.

## Features

- Gmail API integration with OAuth2
- Microsoft Graph API integration (Outlook) - Coming soon
- Secure token encryption (AES-256-GCM)
- RESTful API for email operations
- MySQL database for email storage
- TypeScript for type safety

## Prerequisites

- Node.js 20+
- MySQL 8+
- Gmail API credentials (Google Cloud Console)

## Setup Instructions

### 1. Install Dependencies

npm install


### 2. Configure Environment Variables

Copy the .env file and update the values:


Required configuration:
- Database credentials (DB_HOST, DB_NAME, DB_USER, DB_PASSWORD)
- Gmail OAuth credentials (GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET)
- Generate encryption key: openssl rand -hex 32


### 3. Setup Gmail API

Follow these steps to get Gmail API credentials:

1. Go to Google Cloud Console (https://console.cloud.google.com)
2. Create a new project: "Falcon Email Integration"
3. Enable Gmail API
4. Configure OAuth consent screen (External)
5. Create OAuth 2.0 Client ID (Web application)
6. Add redirect URI: http://localhost:4000/api/oauth/gmail/callback
7. Copy Client ID and Client Secret to .env file

Required scopes:
- https://www.googleapis.com/auth/gmail.readonly
- https://www.googleapis.com/auth/gmail.send
- https://www.googleapis.com/auth/gmail.modify
- https://www.googleapis.com/auth/gmail.labels


### 4. Create Database

Run the database migration:

mysql -u root -p < database/schema.sql


Or manually:

mysql -u root -p
CREATE DATABASE falconmail_service;
USE falconmail_service;
SOURCE database/schema.sql;


### 5. Build the Project

npm run build


### 6. Start the Server

Development mode (with auto-reload):
npm run dev


Production mode:
npm start


## API Endpoints

### OAuth Endpoints

GET /api/oauth/gmail/connect?userId={userId}
- Generate Gmail OAuth URL

GET /api/oauth/gmail/callback?code={code}&state={userId}
- OAuth callback handler

POST /api/oauth/gmail/disconnect
- Disconnect Gmail account


### Account Endpoints

GET /api/accounts
- List user's email accounts

GET /api/accounts/:id
- Get account details


### Email Endpoints

GET /api/emails
- List emails (with pagination and filters)

GET /api/emails/:id
- Get single email details

POST /api/emails/send
- Send new email


## Testing Gmail OAuth Flow

1. Start the server: npm run dev

2. Get OAuth URL:
curl "http://localhost:4000/api/oauth/gmail/connect?userId=test-user-123"


3. Open the authUrl in browser and authorize

4. After authorization, you'll be redirected to the callback

5. Check if account is saved:
mysql -u root -p falconmail_service -e "SELECT * FROM email_accounts;"


## Project Structure


falconmail_service/
├── src/
│   ├── config/
│   │   └── database.ts       # Database connection
│   ├── middleware/
│   │   └── error.middleware.ts
│   ├── routes/
│   │   ├── oauth.routes.ts   # OAuth endpoints
│   │   ├── account.routes.ts # Account management
│   │   └── email.routes.ts   # Email operations
│   ├── services/
│   │   └── gmail.service.ts  # Gmail API integration
│   ├── utils/
│   │   └── encryption.ts     # Token encryption
│   └── index.ts              # Main entry point
├── database/
│   └── schema.sql            # Database schema
├── .env                      # Environment variables
├── package.json
├── tsconfig.json
└── README.md


## Environment Variables

See .env file for all configuration options:

- PORT: Server port (default: 4000)
- DB_*: Database configuration
- GMAIL_*: Gmail API credentials
- ENCRYPTION_KEY: 32-byte encryption key
- CRM_FRONTEND_URL: Frontend URL for redirects


## Security Features

- Token encryption at rest (AES-256-GCM)
- OAuth2 for secure authorization
- Environment-based configuration
- No sensitive data in code


## Next Steps

1. Setup Gmail API credentials in Google Cloud Console
2. Configure .env file with your credentials
3. Run database migration
4. Test OAuth flow
5. Integrate with your CRM frontend


## Troubleshooting

### Database connection fails
- Check MySQL is running: sudo systemctl status mysql
- Verify credentials in .env
- Ensure database exists: CREATE DATABASE falconmail_service;

### OAuth redirect fails
- Verify GMAIL_REDIRECT_URI matches Google Cloud Console
- Check if CRM_FRONTEND_URL is correct
- Ensure port 4000 is not in use

### Build errors
- Delete node_modules and reinstall: rm -rf node_modules && npm install
- Clear build cache: rm -rf dist && npm run build


## Support

For issues and questions, refer to:
- Gmail API Documentation: https://developers.google.com/gmail/api
- Email Integration Plan: EMAIL_INTEGRATION_PLAN.md


## License

ISC
