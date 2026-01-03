# Email Integration Microservice - Implementation Plan

## Project Overview

**Purpose**: Standalone Node.js microservice for email integration with Gmail API and Microsoft Graph API

**Architecture**: Microservice that provides REST API for Falcon CRM to manage email operations

**Cost**: $0/month (free APIs)

**Timeline**: 8-12 weeks

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Technology Stack](#technology-stack)
3. [Database Schema](#database-schema)
4. [Gmail API Integration](#gmail-api-integration)
5. [Microsoft Graph API Integration](#microsoft-graph-api-integration)
6. [Microservice API Endpoints](#microservice-api-endpoints)
7. [OAuth Flow Implementation](#oauth-flow-implementation)
8. [Real-time Email Sync](#real-time-email-sync)
9. [Security & Best Practices](#security--best-practices)
10. [Frontend Integration](#frontend-integration)
11. [Implementation Roadmap](#implementation-roadmap)
12. [Testing Strategy](#testing-strategy)
13. [Deployment Guide](#deployment-guide)

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Falcon CRM Frontend                      │
│                  (TanStack Start + React)                   │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTP/REST API
                         │
┌────────────────────────▼────────────────────────────────────┐
│              Email Microservice (Node.js)                   │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  API Layer (Express.js)                              │  │
│  │  - Authentication (JWT)                              │  │
│  │  - Rate Limiting                                     │  │
│  │  - Request Validation                                │  │
│  └───────────────────┬──────────────────────────────────┘  │
│                      │                                      │
│  ┌──────────────────┴──────────────────────────────────┐  │
│  │  Service Layer                                       │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │  │
│  │  │   Gmail     │  │   Graph     │  │   Common    │ │  │
│  │  │   Service   │  │   Service   │  │   Service   │ │  │
│  │  └─────────────┘  └─────────────┘  └─────────────┘ │  │
│  └──────────────────────────────────────────────────────┘  │
│                      │                                      │
│  ┌──────────────────┴──────────────────────────────────┐  │
│  │  Database Layer (PostgreSQL/MySQL)                   │  │
│  │  - Email Accounts                                    │  │
│  │  - Emails                                            │  │
│  │  - Attachments                                       │  │
│  │  - Sync Status                                       │  │
│  └──────────────────────────────────────────────────────┘  │
└────────────┬──────────────────────┬────────────────────────┘
             │                      │
┌────────────▼─────────┐  ┌────────▼──────────┐
│   Gmail API          │  │  MS Graph API     │
│  (Google Cloud)      │  │  (Azure AD)       │
└──────────────────────┘  └───────────────────┘
```

### System Flow

1. **User Authentication**: CRM users authenticate to microservice using JWT
2. **Email Account Connection**: OAuth flow to connect Gmail/Outlook accounts
3. **Email Operations**: Fetch, send, reply, search emails via microservice API
4. **Background Sync**: Periodic sync + webhook notifications for real-time updates
5. **Lead Integration**: Link emails to leads in main CRM database

---

## 2. Technology Stack

### Core Framework
```json
{
  "runtime": "Node.js 20+",
  "framework": "Express.js 4.x",
  "language": "TypeScript 5.x"
}
```

### Email Integration
```json
{
  "gmail": "googleapis@130+",
  "microsoft": "@microsoft/microsoft-graph-client@3.x",
  "oauth": "passport-google-oauth20, passport-azure-ad"
}
```

### Database & ORM
```json
{
  "database": "PostgreSQL 15+ or MySQL 8+",
  "orm": "Prisma 5.x or TypeORM",
  "cache": "Redis 7+ (optional, for performance)"
}
```

### Security & Utilities
```json
{
  "authentication": "jsonwebtoken",
  "encryption": "crypto (Node.js built-in)",
  "validation": "zod",
  "email-parsing": "mailparser",
  "rate-limiting": "express-rate-limit"
}
```

### Development Tools
```json
{
  "testing": "Jest + Supertest",
  "linting": "ESLint + Prettier",
  "process-manager": "PM2",
  "documentation": "Swagger/OpenAPI"
}
```

---

## 3. Database Schema

### 3.1 Email Accounts Table

Stores connected email accounts for users.

```sql
CREATE TABLE email_accounts (
  id INT PRIMARY KEY AUTO_INCREMENT,

  -- User identification (from main CRM)
  user_id VARCHAR(50) NOT NULL,
  branch_id VARCHAR(50) NOT NULL,

  -- Email account details
  email_address VARCHAR(255) NOT NULL UNIQUE,
  provider ENUM('gmail', 'outlook') NOT NULL,

  -- OAuth credentials (ENCRYPTED)
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  token_expires_at TIMESTAMP,

  -- Provider-specific data
  provider_account_id VARCHAR(255), -- Gmail: email, Graph: user ID

  -- Sync management
  sync_status ENUM('active', 'paused', 'error', 'disconnected') DEFAULT 'active',
  last_sync_at TIMESTAMP NULL,
  sync_cursor VARCHAR(255), -- For incremental sync

  -- Webhook management (for push notifications)
  webhook_id VARCHAR(255) NULL,
  webhook_expires_at TIMESTAMP NULL,

  -- Metadata
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_user_id (user_id),
  INDEX idx_email_address (email_address),
  INDEX idx_sync_status (sync_status)
);
```

### 3.2 Emails Table

Stores email messages with metadata.

```sql
CREATE TABLE emails (
  id VARCHAR(100) PRIMARY KEY, -- Provider's unique message ID

  -- Account association
  email_account_id INT NOT NULL,

  -- Thread management
  thread_id VARCHAR(100),
  in_reply_to VARCHAR(100), -- References emails.id

  -- Email headers
  subject VARCHAR(500),
  from_address VARCHAR(255) NOT NULL,
  from_name VARCHAR(255),

  -- Recipients (stored as JSON for flexibility)
  to_addresses JSON, -- [{"email": "...", "name": "..."}]
  cc_addresses JSON,
  bcc_addresses JSON,

  -- Email content
  body_text TEXT,
  body_html LONGTEXT,
  snippet VARCHAR(500), -- Preview text

  -- Metadata
  email_date TIMESTAMP NOT NULL,
  direction ENUM('inbound', 'outbound') NOT NULL,
  status ENUM('unread', 'read', 'replied', 'forwarded', 'archived') DEFAULT 'unread',

  -- Flags
  is_starred BOOLEAN DEFAULT FALSE,
  has_attachments BOOLEAN DEFAULT FALSE,

  -- CRM integration
  lead_id INT NULL, -- References leads table in main CRM
  contact_id INT NULL, -- References contacts table in main CRM
  linked_by VARCHAR(50), -- User who linked this email
  linked_at TIMESTAMP NULL,

  -- Provider-specific data
  provider_data JSON, -- Store raw provider response
  labels JSON, -- Gmail labels or Outlook categories

  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  FOREIGN KEY (email_account_id) REFERENCES email_accounts(id) ON DELETE CASCADE,
  INDEX idx_thread_id (thread_id),
  INDEX idx_email_account_id (email_account_id),
  INDEX idx_lead_id (lead_id),
  INDEX idx_contact_id (contact_id),
  INDEX idx_email_date (email_date),
  INDEX idx_status (status),
  INDEX idx_from_address (from_address),
  FULLTEXT INDEX idx_search (subject, body_text, from_name)
);
```

### 3.3 Email Attachments Table

Stores email attachment metadata and files.

```sql
CREATE TABLE email_attachments (
  id INT PRIMARY KEY AUTO_INCREMENT,

  -- Email association
  email_id VARCHAR(100) NOT NULL,

  -- Attachment details
  filename VARCHAR(255) NOT NULL,
  content_type VARCHAR(100) NOT NULL,
  size_bytes INT NOT NULL,

  -- Storage
  storage_type ENUM('local', 's3', 'azure') DEFAULT 'local',
  storage_path VARCHAR(500), -- Path or URL to file

  -- Provider-specific
  attachment_id VARCHAR(255), -- Provider's attachment ID

  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (email_id) REFERENCES emails(id) ON DELETE CASCADE,
  INDEX idx_email_id (email_id)
);
```

### 3.4 Email Drafts Table

Stores draft emails before sending.

```sql
CREATE TABLE email_drafts (
  id INT PRIMARY KEY AUTO_INCREMENT,

  -- Account and user
  email_account_id INT NOT NULL,
  user_id VARCHAR(50) NOT NULL,

  -- Draft details
  to_addresses JSON NOT NULL,
  cc_addresses JSON,
  bcc_addresses JSON,
  subject VARCHAR(500),
  body_text TEXT,
  body_html LONGTEXT,

  -- Reply/forward context
  in_reply_to VARCHAR(100), -- References emails.id
  reply_type ENUM('reply', 'reply_all', 'forward', NULL),

  -- Metadata
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  FOREIGN KEY (email_account_id) REFERENCES email_accounts(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id)
);
```

### 3.5 Sync Logs Table

Track sync operations for debugging and monitoring.

```sql
CREATE TABLE sync_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,

  email_account_id INT NOT NULL,

  -- Sync details
  sync_type ENUM('full', 'incremental', 'webhook') NOT NULL,
  status ENUM('started', 'completed', 'failed') NOT NULL,

  -- Results
  emails_fetched INT DEFAULT 0,
  emails_created INT DEFAULT 0,
  emails_updated INT DEFAULT 0,
  error_message TEXT NULL,

  -- Timing
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  duration_ms INT,

  FOREIGN KEY (email_account_id) REFERENCES email_accounts(id) ON DELETE CASCADE,
  INDEX idx_email_account_id (email_account_id),
  INDEX idx_started_at (started_at)
);
```

---

## 4. Gmail API Integration

### 4.1 Gmail API Setup

#### Step 1: Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create new project: "Falcon Email Integration"
3. Enable Gmail API:
   - Navigate to "APIs & Services" > "Library"
   - Search for "Gmail API"
   - Click "Enable"

#### Step 2: Configure OAuth Consent Screen

1. Go to "APIs & Services" > "OAuth consent screen"
2. Select "External" user type
3. Fill in application details:
   ```
   App name: Falcon CRM Email
   User support email: your-email@company.com
   Developer contact: your-email@company.com
   ```
4. Add scopes:
   - `https://www.googleapis.com/auth/gmail.readonly` (read emails)
   - `https://www.googleapis.com/auth/gmail.send` (send emails)
   - `https://www.googleapis.com/auth/gmail.modify` (mark as read, archive)
   - `https://www.googleapis.com/auth/gmail.labels` (manage labels)

#### Step 3: Create OAuth Credentials

1. Go to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "OAuth 2.0 Client ID"
3. Application type: "Web application"
4. Name: "Falcon Email Service"
5. Authorized redirect URIs:
   ```
   http://localhost:3000/api/oauth/gmail/callback (for development)
   https://your-email-service.com/api/oauth/gmail/callback (for production)
   ```
6. Save **Client ID** and **Client Secret**

### 4.2 Gmail API Implementation

#### Environment Variables

```bash
# .env
GMAIL_CLIENT_ID=your_client_id.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=your_client_secret
GMAIL_REDIRECT_URI=http://localhost:3000/api/oauth/gmail/callback
```

#### Gmail Service Class

```typescript
// src/services/gmail.service.ts
import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

export class GmailService {
  private oauth2Client: OAuth2Client;

  constructor() {
    this.oauth2Client = new google.auth.OAuth2(
      process.env.GMAIL_CLIENT_ID,
      process.env.GMAIL_CLIENT_SECRET,
      process.env.GMAIL_REDIRECT_URI
    );
  }

  /**
   * Generate OAuth URL for user to authorize
   */
  getAuthUrl(state?: string): string {
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline', // Get refresh token
      prompt: 'consent', // Force consent screen to get refresh token
      scope: [
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/gmail.modify',
        'https://www.googleapis.com/auth/gmail.labels',
      ],
      state: state, // Pass user_id or session data
    });
  }

  /**
   * Exchange authorization code for tokens
   */
  async getTokens(code: string) {
    const { tokens } = await this.oauth2Client.getToken(code);
    return {
      accessToken: tokens.access_token!,
      refreshToken: tokens.refresh_token!,
      expiresAt: new Date(tokens.expiry_date!),
    };
  }

  /**
   * Set credentials for API calls
   */
  setCredentials(accessToken: string, refreshToken: string) {
    this.oauth2Client.setCredentials({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(refreshToken: string): Promise<string> {
    this.oauth2Client.setCredentials({ refresh_token: refreshToken });
    const { credentials } = await this.oauth2Client.refreshAccessToken();
    return credentials.access_token!;
  }

  /**
   * Get user's email address
   */
  async getUserEmail(): Promise<string> {
    const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });
    const profile = await gmail.users.getProfile({ userId: 'me' });
    return profile.data.emailAddress!;
  }

  /**
   * List emails with pagination
   */
  async listEmails(options: {
    maxResults?: number;
    pageToken?: string;
    query?: string; // Gmail search syntax
  }) {
    const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });

    const response = await gmail.users.messages.list({
      userId: 'me',
      maxResults: options.maxResults || 50,
      pageToken: options.pageToken,
      q: options.query,
    });

    return {
      messages: response.data.messages || [],
      nextPageToken: response.data.nextPageToken,
    };
  }

  /**
   * Get full email details
   */
  async getEmail(messageId: string) {
    const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });

    const response = await gmail.users.messages.get({
      userId: 'me',
      id: messageId,
      format: 'full', // Get full message with headers and body
    });

    return this.parseGmailMessage(response.data);
  }

  /**
   * Parse Gmail message format to our standard format
   */
  private parseGmailMessage(message: any) {
    const headers = message.payload.headers;
    const getHeader = (name: string) =>
      headers.find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

    // Get email body
    let bodyText = '';
    let bodyHtml = '';

    const getBody = (part: any) => {
      if (part.mimeType === 'text/plain' && part.body.data) {
        bodyText = Buffer.from(part.body.data, 'base64').toString('utf-8');
      }
      if (part.mimeType === 'text/html' && part.body.data) {
        bodyHtml = Buffer.from(part.body.data, 'base64').toString('utf-8');
      }
      if (part.parts) {
        part.parts.forEach(getBody);
      }
    };

    if (message.payload.body.data) {
      bodyText = Buffer.from(message.payload.body.data, 'base64').toString('utf-8');
    } else if (message.payload.parts) {
      message.payload.parts.forEach(getBody);
    }

    // Parse recipients
    const parseAddresses = (addressString: string) => {
      if (!addressString) return [];
      return addressString.split(',').map(addr => {
        const match = addr.match(/(?:"?([^"]*)"?\s)?<?([^>]+)>?/);
        return {
          name: match?.[1]?.trim() || '',
          email: match?.[2]?.trim() || addr.trim(),
        };
      });
    };

    return {
      id: message.id,
      threadId: message.threadId,
      subject: getHeader('Subject'),
      from: parseAddresses(getHeader('From'))[0],
      to: parseAddresses(getHeader('To')),
      cc: parseAddresses(getHeader('Cc')),
      bcc: parseAddresses(getHeader('Bcc')),
      date: new Date(parseInt(message.internalDate)),
      bodyText,
      bodyHtml,
      snippet: message.snippet,
      labelIds: message.labelIds || [],
      hasAttachments: message.payload.parts?.some((p: any) => p.filename) || false,
      inReplyTo: getHeader('In-Reply-To'),
    };
  }

  /**
   * Send email
   */
  async sendEmail(options: {
    to: string[];
    cc?: string[];
    bcc?: string[];
    subject: string;
    body: string;
    isHtml?: boolean;
    inReplyTo?: string;
    threadId?: string;
  }) {
    const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });

    // Create email message
    const messageParts = [
      `To: ${options.to.join(', ')}`,
      options.cc ? `Cc: ${options.cc.join(', ')}` : '',
      options.bcc ? `Bcc: ${options.bcc.join(', ')}` : '',
      `Subject: ${options.subject}`,
      options.inReplyTo ? `In-Reply-To: ${options.inReplyTo}` : '',
      `Content-Type: ${options.isHtml ? 'text/html' : 'text/plain'}; charset=utf-8`,
      '',
      options.body,
    ].filter(Boolean).join('\n');

    const encodedMessage = Buffer.from(messageParts)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const response = await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedMessage,
        threadId: options.threadId,
      },
    });

    return response.data;
  }

  /**
   * Mark email as read
   */
  async markAsRead(messageId: string) {
    const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });

    await gmail.users.messages.modify({
      userId: 'me',
      id: messageId,
      requestBody: {
        removeLabelIds: ['UNREAD'],
      },
    });
  }

  /**
   * Archive email (remove from INBOX)
   */
  async archiveEmail(messageId: string) {
    const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });

    await gmail.users.messages.modify({
      userId: 'me',
      id: messageId,
      requestBody: {
        removeLabelIds: ['INBOX'],
      },
    });
  }

  /**
   * Setup push notifications (webhook)
   */
  async setupPushNotifications(topicName: string) {
    const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });

    const response = await gmail.users.watch({
      userId: 'me',
      requestBody: {
        topicName: `projects/YOUR_PROJECT_ID/topics/${topicName}`,
        labelIds: ['INBOX'],
      },
    });

    return {
      historyId: response.data.historyId,
      expiration: response.data.expiration,
    };
  }

  /**
   * Get email history changes (for incremental sync)
   */
  async getHistory(startHistoryId: string) {
    const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });

    const response = await gmail.users.history.list({
      userId: 'me',
      startHistoryId: startHistoryId,
      historyTypes: ['messageAdded', 'messageDeleted'],
    });

    return response.data;
  }
}
```

---

## 5. Microsoft Graph API Integration

### 5.1 Microsoft Graph Setup

#### Step 1: Register App in Azure AD

1. Go to [Azure Portal](https://portal.azure.com)
2. Navigate to "Azure Active Directory" > "App registrations"
3. Click "New registration"
4. Fill in details:
   ```
   Name: Falcon CRM Email Service
   Supported account types: Accounts in any organizational directory and personal Microsoft accounts
   Redirect URI: Web - http://localhost:3000/api/oauth/outlook/callback
   ```

#### Step 2: Configure API Permissions

1. Go to "API permissions" in your app
2. Click "Add a permission" > "Microsoft Graph" > "Delegated permissions"
3. Add these permissions:
   - `Mail.Read` - Read user mail
   - `Mail.ReadWrite` - Read and write user mail
   - `Mail.Send` - Send mail as user
   - `User.Read` - Read user profile
   - `offline_access` - Maintain access to data
4. Click "Grant admin consent"

#### Step 3: Create Client Secret

1. Go to "Certificates & secrets"
2. Click "New client secret"
3. Description: "Email Service Secret"
4. Expires: 24 months
5. Save the **Value** (this is your client secret)

#### Step 4: Note Application IDs

Save these values:
- **Application (client) ID**: Found on "Overview" page
- **Directory (tenant) ID**: Found on "Overview" page
- **Client Secret**: From step 3

### 5.2 Microsoft Graph Implementation

#### Environment Variables

```bash
# .env
GRAPH_CLIENT_ID=your_application_id
GRAPH_CLIENT_SECRET=your_client_secret
GRAPH_TENANT_ID=common (or your tenant ID)
GRAPH_REDIRECT_URI=http://localhost:3000/api/oauth/outlook/callback
```

#### Graph Service Class

```typescript
// src/services/graph.service.ts
import { Client } from '@microsoft/microsoft-graph-client';
import { ClientSecretCredential } from '@azure/identity';
import axios from 'axios';

export class GraphService {
  private clientId: string;
  private clientSecret: string;
  private tenantId: string;
  private redirectUri: string;

  constructor() {
    this.clientId = process.env.GRAPH_CLIENT_ID!;
    this.clientSecret = process.env.GRAPH_CLIENT_SECRET!;
    this.tenantId = process.env.GRAPH_TENANT_ID || 'common';
    this.redirectUri = process.env.GRAPH_REDIRECT_URI!;
  }

  /**
   * Generate OAuth URL for user authorization
   */
  getAuthUrl(state?: string): string {
    const scopes = [
      'User.Read',
      'Mail.Read',
      'Mail.ReadWrite',
      'Mail.Send',
      'offline_access',
    ].join(' ');

    const params = new URLSearchParams({
      client_id: this.clientId,
      response_type: 'code',
      redirect_uri: this.redirectUri,
      response_mode: 'query',
      scope: scopes,
      state: state || '',
    });

    return `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/authorize?${params}`;
  }

  /**
   * Exchange authorization code for tokens
   */
  async getTokens(code: string) {
    const params = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      code: code,
      redirect_uri: this.redirectUri,
      grant_type: 'authorization_code',
    });

    const response = await axios.post(
      `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`,
      params.toString(),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }
    );

    return {
      accessToken: response.data.access_token,
      refreshToken: response.data.refresh_token,
      expiresAt: new Date(Date.now() + response.data.expires_in * 1000),
    };
  }

  /**
   * Refresh access token
   */
  async refreshAccessToken(refreshToken: string): Promise<string> {
    const params = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    });

    const response = await axios.post(
      `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`,
      params.toString(),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }
    );

    return response.data.access_token;
  }

  /**
   * Create authenticated Graph client
   */
  private getClient(accessToken: string): Client {
    return Client.init({
      authProvider: (done) => {
        done(null, accessToken);
      },
    });
  }

  /**
   * Get user's email address
   */
  async getUserEmail(accessToken: string): Promise<string> {
    const client = this.getClient(accessToken);
    const user = await client.api('/me').get();
    return user.mail || user.userPrincipalName;
  }

  /**
   * List emails with pagination
   */
  async listEmails(
    accessToken: string,
    options: {
      top?: number;
      skip?: number;
      filter?: string;
      orderBy?: string;
    } = {}
  ) {
    const client = this.getClient(accessToken);

    let request = client.api('/me/messages').top(options.top || 50);

    if (options.skip) request = request.skip(options.skip);
    if (options.filter) request = request.filter(options.filter);
    if (options.orderBy) request = request.orderby(options.orderBy);

    const response = await request.get();

    return {
      messages: response.value.map(this.parseGraphMessage),
      nextLink: response['@odata.nextLink'],
    };
  }

  /**
   * Get single email
   */
  async getEmail(accessToken: string, messageId: string) {
    const client = this.getClient(accessToken);
    const message = await client.api(`/me/messages/${messageId}`).get();
    return this.parseGraphMessage(message);
  }

  /**
   * Parse Graph message to standard format
   */
  private parseGraphMessage(message: any) {
    const parseRecipients = (recipients: any[]) => {
      if (!recipients) return [];
      return recipients.map(r => ({
        email: r.emailAddress.address,
        name: r.emailAddress.name,
      }));
    };

    return {
      id: message.id,
      threadId: message.conversationId,
      subject: message.subject,
      from: {
        email: message.from?.emailAddress?.address || '',
        name: message.from?.emailAddress?.name || '',
      },
      to: parseRecipients(message.toRecipients),
      cc: parseRecipients(message.ccRecipients),
      bcc: parseRecipients(message.bccRecipients),
      date: new Date(message.receivedDateTime),
      bodyText: message.body?.contentType === 'text' ? message.body.content : '',
      bodyHtml: message.body?.contentType === 'html' ? message.body.content : '',
      snippet: message.bodyPreview,
      isRead: message.isRead,
      hasAttachments: message.hasAttachments,
      categories: message.categories || [],
      inReplyTo: message.internetMessageId,
    };
  }

  /**
   * Send email
   */
  async sendEmail(
    accessToken: string,
    options: {
      to: string[];
      cc?: string[];
      bcc?: string[];
      subject: string;
      body: string;
      isHtml?: boolean;
      replyToMessageId?: string;
    }
  ) {
    const client = this.getClient(accessToken);

    const message = {
      subject: options.subject,
      body: {
        contentType: options.isHtml ? 'HTML' : 'Text',
        content: options.body,
      },
      toRecipients: options.to.map(email => ({
        emailAddress: { address: email },
      })),
      ccRecipients: options.cc?.map(email => ({
        emailAddress: { address: email },
      })),
      bccRecipients: options.bcc?.map(email => ({
        emailAddress: { address: email },
      })),
    };

    // If replying, use reply endpoint
    if (options.replyToMessageId) {
      await client.api(`/me/messages/${options.replyToMessageId}/reply`).post({
        message: message,
      });
    } else {
      await client.api('/me/sendMail').post({ message });
    }
  }

  /**
   * Mark email as read
   */
  async markAsRead(accessToken: string, messageId: string) {
    const client = this.getClient(accessToken);

    await client.api(`/me/messages/${messageId}`).patch({
      isRead: true,
    });
  }

  /**
   * Archive email (move to Archive folder)
   */
  async archiveEmail(accessToken: string, messageId: string) {
    const client = this.getClient(accessToken);

    await client.api(`/me/messages/${messageId}/move`).post({
      destinationId: 'archive',
    });
  }

  /**
   * Setup webhook subscription
   */
  async createSubscription(
    accessToken: string,
    notificationUrl: string,
    expirationDateTime: Date
  ) {
    const client = this.getClient(accessToken);

    const subscription = await client.api('/subscriptions').post({
      changeType: 'created,updated',
      notificationUrl: notificationUrl,
      resource: '/me/messages',
      expirationDateTime: expirationDateTime.toISOString(),
      clientState: 'SecretClientState', // Random string for validation
    });

    return {
      subscriptionId: subscription.id,
      expirationDateTime: new Date(subscription.expirationDateTime),
    };
  }

  /**
   * Renew webhook subscription
   */
  async renewSubscription(
    accessToken: string,
    subscriptionId: string,
    expirationDateTime: Date
  ) {
    const client = this.getClient(accessToken);

    await client.api(`/subscriptions/${subscriptionId}`).patch({
      expirationDateTime: expirationDateTime.toISOString(),
    });
  }

  /**
   * Get delta changes (for incremental sync)
   */
  async getDeltaMessages(accessToken: string, deltaLink?: string) {
    const client = this.getClient(accessToken);

    let request;
    if (deltaLink) {
      // Use delta link for next batch of changes
      request = client.api(deltaLink);
    } else {
      // Initial delta request
      request = client.api('/me/messages/delta');
    }

    const response = await request.get();

    return {
      messages: response.value.map(this.parseGraphMessage),
      deltaLink: response['@odata.deltaLink'],
      nextLink: response['@odata.nextLink'],
    };
  }
}
```

---

## 6. Microservice API Endpoints

### 6.1 API Structure

```
Base URL: http://localhost:3000/api
Authentication: Bearer JWT token from main CRM

/api
├── /auth
│   ├── POST /verify-token          # Verify CRM user token
│   └── GET  /user-info             # Get authenticated user info
│
├── /oauth
│   ├── /gmail
│   │   ├── GET  /connect           # Get Gmail OAuth URL
│   │   ├── GET  /callback          # OAuth callback handler
│   │   └── POST /disconnect        # Disconnect Gmail account
│   │
│   └── /outlook
│       ├── GET  /connect           # Get Outlook OAuth URL
│       ├── GET  /callback          # OAuth callback handler
│       └── POST /disconnect        # Disconnect Outlook account
│
├── /accounts
│   ├── GET  /                      # List user's email accounts
│   ├── GET  /:id                   # Get account details
│   ├── POST /:id/sync              # Trigger manual sync
│   └── PATCH /:id/status           # Update account status (pause/resume)
│
├── /emails
│   ├── GET  /                      # List emails (paginated, filterable)
│   ├── GET  /:id                   # Get single email details
│   ├── GET  /thread/:threadId      # Get email thread
│   ├── POST /send                  # Send new email
│   ├── POST /:id/reply             # Reply to email
│   ├── PATCH /:id/read             # Mark as read/unread
│   ├── PATCH /:id/archive          # Archive email
│   ├── POST /:id/link-lead         # Link email to lead
│   └── DELETE /:id/link-lead       # Unlink email from lead
│
├── /drafts
│   ├── GET  /                      # List drafts
│   ├── POST /                      # Create draft
│   ├── PATCH /:id                  # Update draft
│   ├── DELETE /:id                 # Delete draft
│   └── POST /:id/send              # Send draft
│
├── /search
│   ├── GET  /emails                # Search emails
│   └── GET  /contacts              # Search email contacts
│
├── /webhooks
│   ├── POST /gmail                 # Gmail push notification handler
│   └── POST /outlook               # Outlook webhook handler
│
└── /health
    └── GET  /                      # Health check endpoint
```

### 6.2 API Endpoint Specifications

#### Authentication Endpoints

```typescript
// POST /api/auth/verify-token
// Verify JWT token from main CRM
Request:
{
  "token": "jwt_token_from_crm"
}

Response:
{
  "valid": true,
  "userId": "user123",
  "branch": "branch001"
}
```

#### OAuth Endpoints

```typescript
// GET /api/oauth/gmail/connect
// Generate Gmail OAuth URL
Query Params:
  - userId: string (CRM user ID)

Response:
{
  "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?..."
}

---

// GET /api/oauth/gmail/callback
// Handle OAuth callback from Gmail
Query Params:
  - code: string (authorization code)
  - state: string (userId)

Response:
{
  "success": true,
  "email": "user@gmail.com",
  "accountId": 123
}

---

// POST /api/oauth/gmail/disconnect
// Disconnect Gmail account
Body:
{
  "accountId": 123
}

Response:
{
  "success": true,
  "message": "Account disconnected"
}
```

#### Email Account Endpoints

```typescript
// GET /api/accounts
// List all email accounts for authenticated user
Headers:
  Authorization: Bearer <CRM_JWT_TOKEN>

Response:
{
  "data": [
    {
      "id": 1,
      "email": "user@gmail.com",
      "provider": "gmail",
      "syncStatus": "active",
      "lastSyncAt": "2026-01-03T10:30:00Z",
      "createdAt": "2026-01-01T00:00:00Z"
    },
    {
      "id": 2,
      "email": "user@outlook.com",
      "provider": "outlook",
      "syncStatus": "active",
      "lastSyncAt": "2026-01-03T10:25:00Z",
      "createdAt": "2026-01-02T00:00:00Z"
    }
  ]
}

---

// POST /api/accounts/:id/sync
// Trigger manual sync for an account
Response:
{
  "success": true,
  "syncId": 456,
  "status": "started"
}
```

#### Email Endpoints

```typescript
// GET /api/emails
// List emails with filters and pagination
Query Params:
  - accountId?: number (filter by account)
  - leadId?: number (filter by linked lead)
  - contactId?: number (filter by linked contact)
  - status?: 'unread' | 'read' | 'replied' (filter by status)
  - direction?: 'inbound' | 'outbound'
  - page?: number (default: 1)
  - limit?: number (default: 25)
  - sortBy?: 'email_date' | 'created_at' (default: email_date)
  - sortOrder?: 'asc' | 'desc' (default: desc)
  - search?: string (search in subject/body)

Response:
{
  "data": [
    {
      "id": "msg_123abc",
      "threadId": "thread_456def",
      "accountId": 1,
      "subject": "Re: Project Discussion",
      "from": {
        "email": "client@example.com",
        "name": "John Client"
      },
      "to": [
        {
          "email": "user@gmail.com",
          "name": "User Name"
        }
      ],
      "snippet": "Thanks for the update. I have reviewed...",
      "date": "2026-01-03T09:15:00Z",
      "direction": "inbound",
      "status": "unread",
      "hasAttachments": false,
      "leadId": 789,
      "contactId": null
    }
  ],
  "pagination": {
    "total": 150,
    "page": 1,
    "limit": 25,
    "totalPages": 6,
    "hasNextPage": true,
    "hasPreviousPage": false
  }
}

---

// GET /api/emails/:id
// Get full email details
Response:
{
  "id": "msg_123abc",
  "threadId": "thread_456def",
  "accountId": 1,
  "subject": "Re: Project Discussion",
  "from": {
    "email": "client@example.com",
    "name": "John Client"
  },
  "to": [...],
  "cc": [...],
  "bcc": [],
  "bodyText": "Full email body in plain text...",
  "bodyHtml": "<html>Full email body in HTML...</html>",
  "snippet": "Thanks for the update...",
  "date": "2026-01-03T09:15:00Z",
  "direction": "inbound",
  "status": "unread",
  "hasAttachments": true,
  "attachments": [
    {
      "id": 1,
      "filename": "proposal.pdf",
      "contentType": "application/pdf",
      "sizeBytes": 245760,
      "downloadUrl": "/api/emails/msg_123abc/attachments/1"
    }
  ],
  "leadId": 789,
  "contactId": null,
  "labels": ["INBOX", "IMPORTANT"],
  "inReplyTo": "msg_000xyz"
}

---

// GET /api/emails/thread/:threadId
// Get all emails in a thread
Response:
{
  "threadId": "thread_456def",
  "emails": [
    { /* email object */ },
    { /* email object */ },
    { /* email object */ }
  ],
  "participants": [
    { "email": "user@gmail.com", "name": "User Name" },
    { "email": "client@example.com", "name": "John Client" }
  ]
}

---

// POST /api/emails/send
// Send new email
Body:
{
  "accountId": 1,
  "to": ["recipient@example.com"],
  "cc": ["cc@example.com"],
  "subject": "New Project Proposal",
  "body": "Email body content...",
  "isHtml": false,
  "leadId": 789, // Optional: link to lead
  "contactId": 456 // Optional: link to contact
}

Response:
{
  "success": true,
  "emailId": "msg_new123",
  "message": "Email sent successfully"
}

---

// POST /api/emails/:id/reply
// Reply to an email
Body:
{
  "body": "Reply content...",
  "isHtml": false,
  "replyAll": false // true = reply all, false = reply to sender only
}

Response:
{
  "success": true,
  "emailId": "msg_reply456",
  "message": "Reply sent successfully"
}

---

// PATCH /api/emails/:id/read
// Mark email as read/unread
Body:
{
  "isRead": true
}

Response:
{
  "success": true
}

---

// POST /api/emails/:id/link-lead
// Link email to a lead
Body:
{
  "leadId": 789
}

Response:
{
  "success": true,
  "message": "Email linked to lead #789"
}

---

// DELETE /api/emails/:id/link-lead
// Unlink email from lead
Response:
{
  "success": true,
  "message": "Email unlinked from lead"
}
```

#### Search Endpoint

```typescript
// GET /api/search/emails
// Search emails across all accounts
Query Params:
  - q: string (search query)
  - from?: string (filter by sender email)
  - to?: string (filter by recipient)
  - dateFrom?: string (ISO date)
  - dateTo?: string (ISO date)
  - hasAttachments?: boolean
  - limit?: number (default: 50)

Response:
{
  "data": [
    { /* email objects matching search */ }
  ],
  "total": 25
}
```

---

## 7. OAuth Flow Implementation

### 7.1 OAuth Flow Diagram

```
┌─────────┐                ┌──────────┐              ┌─────────────┐
│   CRM   │                │  Email   │              │   Gmail/    │
│ Frontend│                │ Service  │              │  Outlook    │
└────┬────┘                └────┬─────┘              └──────┬──────┘
     │                          │                           │
     │ 1. Click "Connect Gmail" │                           │
     ├─────────────────────────>│                           │
     │                          │                           │
     │    2. Return OAuth URL   │                           │
     │<─────────────────────────┤                           │
     │                          │                           │
     │ 3. Redirect to OAuth URL │                           │
     ├───────────────────────────────────────────────────>│
     │                          │                           │
     │       4. User authorizes (enters credentials)        │
     │                          │                           │
     │  5. Redirect to callback with auth code              │
     │<─────────────────────────────────────────────────────┤
     │                          │                           │
     │ 6. Send auth code        │                           │
     ├─────────────────────────>│                           │
     │                          │ 7. Exchange code for tokens│
     │                          ├──────────────────────────>│
     │                          │                           │
     │                          │ 8. Return access + refresh │
     │                          │<──────────────────────────┤
     │                          │                           │
     │                          │ 9. Store tokens (encrypted)│
     │                          │    in database            │
     │                          │                           │
     │ 10. Return success       │                           │
     │<─────────────────────────┤                           │
     │                          │                           │
     │ 11. Show "Connected"     │                           │
     │                          │                           │
```

### 7.2 OAuth Routes Implementation

```typescript
// src/routes/oauth.routes.ts
import express from 'express';
import { GmailService } from '../services/gmail.service';
import { GraphService } from '../services/graph.service';
import { encryptToken, decryptToken } from '../utils/encryption';
import { db } from '../database';

const router = express.Router();
const gmailService = new GmailService();
const graphService = new GraphService();

/**
 * Gmail OAuth Connect
 * GET /api/oauth/gmail/connect
 */
router.get('/gmail/connect', async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Generate OAuth URL with userId in state
    const authUrl = gmailService.getAuthUrl(userId as string);

    res.json({ authUrl });
  } catch (error) {
    console.error('Gmail OAuth connect error:', error);
    res.status(500).json({ error: 'Failed to generate OAuth URL' });
  }
});

/**
 * Gmail OAuth Callback
 * GET /api/oauth/gmail/callback
 */
router.get('/gmail/callback', async (req, res) => {
  try {
    const { code, state: userId } = req.query;

    if (!code || !userId) {
      return res.status(400).json({ error: 'Invalid callback parameters' });
    }

    // Exchange code for tokens
    const tokens = await gmailService.getTokens(code as string);

    // Get user's email address
    gmailService.setCredentials(tokens.accessToken, tokens.refreshToken);
    const emailAddress = await gmailService.getUserEmail();

    // Check if account already exists
    const existingAccount = await db.emailAccounts.findOne({
      where: { email_address: emailAddress, user_id: userId }
    });

    if (existingAccount) {
      // Update existing account
      await db.emailAccounts.update(existingAccount.id, {
        access_token: encryptToken(tokens.accessToken),
        refresh_token: encryptToken(tokens.refreshToken),
        token_expires_at: tokens.expiresAt,
        sync_status: 'active',
      });
    } else {
      // Create new account
      await db.emailAccounts.create({
        user_id: userId as string,
        email_address: emailAddress,
        provider: 'gmail',
        access_token: encryptToken(tokens.accessToken),
        refresh_token: encryptToken(tokens.refreshToken),
        token_expires_at: tokens.expiresAt,
        provider_account_id: emailAddress,
        sync_status: 'active',
      });
    }

    // Redirect back to CRM with success
    res.redirect(`${process.env.CRM_FRONTEND_URL}/settings/email?status=connected&provider=gmail`);
  } catch (error) {
    console.error('Gmail OAuth callback error:', error);
    res.redirect(`${process.env.CRM_FRONTEND_URL}/settings/email?status=error&provider=gmail`);
  }
});

/**
 * Outlook OAuth Connect
 * GET /api/oauth/outlook/connect
 */
router.get('/outlook/connect', async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const authUrl = graphService.getAuthUrl(userId as string);

    res.json({ authUrl });
  } catch (error) {
    console.error('Outlook OAuth connect error:', error);
    res.status(500).json({ error: 'Failed to generate OAuth URL' });
  }
});

/**
 * Outlook OAuth Callback
 * GET /api/oauth/outlook/callback
 */
router.get('/outlook/callback', async (req, res) => {
  try {
    const { code, state: userId } = req.query;

    if (!code || !userId) {
      return res.status(400).json({ error: 'Invalid callback parameters' });
    }

    // Exchange code for tokens
    const tokens = await graphService.getTokens(code as string);

    // Get user's email address
    const emailAddress = await graphService.getUserEmail(tokens.accessToken);

    // Check if account already exists
    const existingAccount = await db.emailAccounts.findOne({
      where: { email_address: emailAddress, user_id: userId }
    });

    if (existingAccount) {
      await db.emailAccounts.update(existingAccount.id, {
        access_token: encryptToken(tokens.accessToken),
        refresh_token: encryptToken(tokens.refreshToken),
        token_expires_at: tokens.expiresAt,
        sync_status: 'active',
      });
    } else {
      await db.emailAccounts.create({
        user_id: userId as string,
        email_address: emailAddress,
        provider: 'outlook',
        access_token: encryptToken(tokens.accessToken),
        refresh_token: encryptToken(tokens.refreshToken),
        token_expires_at: tokens.expiresAt,
        provider_account_id: emailAddress,
        sync_status: 'active',
      });
    }

    res.redirect(`${process.env.CRM_FRONTEND_URL}/settings/email?status=connected&provider=outlook`);
  } catch (error) {
    console.error('Outlook OAuth callback error:', error);
    res.redirect(`${process.env.CRM_FRONTEND_URL}/settings/email?status=error&provider=outlook`);
  }
});

/**
 * Disconnect Email Account
 * POST /api/oauth/:provider/disconnect
 */
router.post('/:provider/disconnect', async (req, res) => {
  try {
    const { provider } = req.params;
    const { accountId } = req.body;

    // Verify account belongs to authenticated user
    const account = await db.emailAccounts.findById(accountId);

    if (!account) {
      return res.status(404).json({ error: 'Account not found' });
    }

    // Update account status to disconnected
    await db.emailAccounts.update(accountId, {
      sync_status: 'disconnected',
      access_token: null,
      refresh_token: null,
    });

    res.json({ success: true, message: 'Account disconnected' });
  } catch (error) {
    console.error('Disconnect error:', error);
    res.status(500).json({ error: 'Failed to disconnect account' });
  }
});

export default router;
```

### 7.3 Token Encryption Utility

```typescript
// src/utils/encryption.ts
import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const SECRET_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32); // 32 bytes for AES-256
const IV_LENGTH = 16; // 16 bytes for AES

/**
 * Encrypt sensitive token data
 */
export function encryptToken(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, SECRET_KEY, iv);

  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  // Return iv + authTag + encrypted (all in hex)
  return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
}

/**
 * Decrypt token data
 */
export function decryptToken(encryptedData: string): string {
  const parts = encryptedData.split(':');
  const iv = Buffer.from(parts[0], 'hex');
  const authTag = Buffer.from(parts[1], 'hex');
  const encrypted = parts[2];

  const decipher = crypto.createDecipheriv(ALGORITHM, SECRET_KEY, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}
```

---

## 8. Real-time Email Sync

### 8.1 Sync Strategies

**Three sync methods:**

1. **Full Sync** (Initial sync when account is connected)
   - Fetch last 30 days of emails
   - Store in database
   - Set sync cursor for incremental sync

2. **Incremental Sync** (Periodic background job)
   - Run every 5-15 minutes
   - Fetch only new/updated emails since last sync
   - Use Gmail History API or Graph Delta API

3. **Webhook/Push Notifications** (Real-time)
   - Gmail: Pub/Sub push notifications
   - Outlook: Microsoft Graph webhooks
   - Instant notification when new email arrives

### 8.2 Background Sync Worker

```typescript
// src/workers/email-sync.worker.ts
import cron from 'node-cron';
import { db } from '../database';
import { GmailService } from '../services/gmail.service';
import { GraphService } from '../services/graph.service';
import { decryptToken } from '../utils/encryption';

/**
 * Background job to sync emails every 10 minutes
 */
export function startEmailSyncWorker() {
  // Run every 10 minutes
  cron.schedule('*/10 * * * *', async () => {
    console.log('[Sync Worker] Starting email sync...');

    try {
      // Get all active email accounts
      const accounts = await db.emailAccounts.findAll({
        where: { sync_status: 'active' }
      });

      // Process each account
      for (const account of accounts) {
        await syncAccount(account);
      }

      console.log(`[Sync Worker] Synced ${accounts.length} accounts`);
    } catch (error) {
      console.error('[Sync Worker] Error:', error);
    }
  });

  console.log('[Sync Worker] Email sync worker started');
}

/**
 * Sync single email account
 */
async function syncAccount(account: any) {
  const logId = await db.syncLogs.create({
    email_account_id: account.id,
    sync_type: 'incremental',
    status: 'started',
  });

  try {
    let emailsFetched = 0;
    let emailsCreated = 0;
    let emailsUpdated = 0;

    // Decrypt tokens
    const accessToken = decryptToken(account.access_token);
    const refreshToken = decryptToken(account.refresh_token);

    if (account.provider === 'gmail') {
      const gmailService = new GmailService();
      gmailService.setCredentials(accessToken, refreshToken);

      // Use History API for incremental sync
      if (account.sync_cursor) {
        const history = await gmailService.getHistory(account.sync_cursor);

        for (const historyItem of history.history || []) {
          // Process added messages
          if (historyItem.messagesAdded) {
            for (const item of historyItem.messagesAdded) {
              const email = await gmailService.getEmail(item.message.id);
              await saveEmail(account.id, email);
              emailsCreated++;
            }
          }
        }

        // Update sync cursor
        if (history.historyId) {
          await db.emailAccounts.update(account.id, {
            sync_cursor: history.historyId,
          });
        }
      } else {
        // Initial sync - fetch recent emails
        const { messages } = await gmailService.listEmails({ maxResults: 50 });

        for (const message of messages) {
          const email = await gmailService.getEmail(message.id);
          await saveEmail(account.id, email);
          emailsCreated++;
        }
      }

      emailsFetched = emailsCreated;
    } else if (account.provider === 'outlook') {
      const graphService = new GraphService();

      // Use Delta API for incremental sync
      if (account.sync_cursor) {
        const delta = await graphService.getDeltaMessages(accessToken, account.sync_cursor);

        for (const email of delta.messages) {
          await saveEmail(account.id, email);
          emailsCreated++;
        }

        // Update sync cursor
        if (delta.deltaLink) {
          await db.emailAccounts.update(account.id, {
            sync_cursor: delta.deltaLink,
          });
        }
      } else {
        // Initial sync
        const { messages } = await graphService.listEmails(accessToken, { top: 50 });

        for (const email of messages) {
          await saveEmail(account.id, email);
          emailsCreated++;
        }
      }

      emailsFetched = emailsCreated;
    }

    // Update account last sync time
    await db.emailAccounts.update(account.id, {
      last_sync_at: new Date(),
    });

    // Complete sync log
    await db.syncLogs.update(logId, {
      status: 'completed',
      emails_fetched: emailsFetched,
      emails_created: emailsCreated,
      emails_updated: emailsUpdated,
      completed_at: new Date(),
    });

  } catch (error) {
    console.error(`[Sync] Error syncing account ${account.id}:`, error);

    await db.syncLogs.update(logId, {
      status: 'failed',
      error_message: error.message,
      completed_at: new Date(),
    });

    // Update account status if auth error
    if (error.message.includes('auth') || error.message.includes('token')) {
      await db.emailAccounts.update(account.id, {
        sync_status: 'error',
      });
    }
  }
}

/**
 * Save email to database
 */
async function saveEmail(accountId: number, email: any) {
  const existingEmail = await db.emails.findOne({
    where: { id: email.id }
  });

  const emailData = {
    id: email.id,
    email_account_id: accountId,
    thread_id: email.threadId,
    subject: email.subject,
    from_address: email.from.email,
    from_name: email.from.name,
    to_addresses: JSON.stringify(email.to),
    cc_addresses: JSON.stringify(email.cc || []),
    body_text: email.bodyText,
    body_html: email.bodyHtml,
    snippet: email.snippet,
    email_date: email.date,
    direction: email.from.email.includes('@') ? 'inbound' : 'outbound', // Simplified
    status: email.isRead ? 'read' : 'unread',
    has_attachments: email.hasAttachments,
    in_reply_to: email.inReplyTo,
    labels: JSON.stringify(email.labelIds || email.categories || []),
  };

  if (existingEmail) {
    await db.emails.update(email.id, emailData);
  } else {
    await db.emails.create(emailData);
  }
}
```

### 8.3 Webhook Implementation (Advanced)

```typescript
// src/routes/webhook.routes.ts
import express from 'express';
import { GmailService } from '../services/gmail.service';
import { GraphService } from '../services/graph.service';

const router = express.Router();

/**
 * Gmail Push Notification Handler
 * POST /api/webhooks/gmail
 */
router.post('/gmail', async (req, res) => {
  try {
    // Gmail sends Pub/Sub message
    const message = req.body.message;

    if (message && message.data) {
      const data = JSON.parse(
        Buffer.from(message.data, 'base64').toString()
      );

      const emailAddress = data.emailAddress;
      const historyId = data.historyId;

      // Find account
      const account = await db.emailAccounts.findOne({
        where: { provider_account_id: emailAddress }
      });

      if (account) {
        // Trigger sync for this account
        await syncAccount(account);
      }
    }

    res.status(200).send('OK');
  } catch (error) {
    console.error('Gmail webhook error:', error);
    res.status(500).send('Error');
  }
});

/**
 * Outlook Webhook Handler
 * POST /api/webhooks/outlook
 */
router.post('/outlook', async (req, res) => {
  try {
    const validationToken = req.query.validationToken;

    // Microsoft sends validation token on webhook setup
    if (validationToken) {
      return res.send(validationToken);
    }

    // Process webhook notification
    const notifications = req.body.value;

    for (const notification of notifications) {
      const subscriptionId = notification.subscriptionId;
      const resourceData = notification.resourceData;

      // Find account by subscription ID
      const account = await db.emailAccounts.findOne({
        where: { webhook_id: subscriptionId }
      });

      if (account) {
        // Trigger sync
        await syncAccount(account);
      }
    }

    res.status(202).send('Accepted');
  } catch (error) {
    console.error('Outlook webhook error:', error);
    res.status(500).send('Error');
  }
});

export default router;
```

---

## 9. Security & Best Practices

### 9.1 Security Checklist

- [ ] **Encryption at Rest**
  - All OAuth tokens encrypted in database
  - Use AES-256-GCM encryption
  - Store encryption key in environment variable (never in code)

- [ ] **Encryption in Transit**
  - HTTPS only in production
  - TLS 1.2+ for database connections

- [ ] **Authentication**
  - Verify JWT tokens from main CRM
  - Implement rate limiting (100 requests/minute per user)
  - API key authentication for server-to-server

- [ ] **Authorization**
  - Users can only access their own email accounts
  - Verify account ownership on every request
  - Branch-based access control

- [ ] **Input Validation**
  - Validate all request parameters with Zod
  - Sanitize email HTML content (prevent XSS)
  - Limit file upload sizes for attachments

- [ ] **OAuth Security**
  - Use `state` parameter to prevent CSRF
  - Request minimal scopes needed
  - Implement token refresh before expiry

- [ ] **Data Privacy**
  - GDPR compliance: allow users to delete all email data
  - Log retention policy (30-90 days)
  - Do not log email content

- [ ] **Error Handling**
  - Never expose stack traces to clients
  - Log errors securely
  - Generic error messages to users

### 9.2 Environment Variables

```bash
# .env.example

# Server
NODE_ENV=development
PORT=3000
CRM_FRONTEND_URL=http://localhost:5173

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/email_service
# or
DB_HOST=localhost
DB_PORT=3306
DB_NAME=email_service
DB_USER=root
DB_PASSWORD=password

# Redis (optional, for caching)
REDIS_URL=redis://localhost:6379

# Encryption
ENCRYPTION_KEY=your-32-byte-encryption-key-here

# JWT (for verifying CRM tokens)
CRM_JWT_SECRET=your-crm-jwt-secret

# Gmail OAuth
GMAIL_CLIENT_ID=your_client_id.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=your_client_secret
GMAIL_REDIRECT_URI=http://localhost:3000/api/oauth/gmail/callback

# Microsoft Graph OAuth
GRAPH_CLIENT_ID=your_application_id
GRAPH_CLIENT_SECRET=your_client_secret
GRAPH_TENANT_ID=common
GRAPH_REDIRECT_URI=http://localhost:3000/api/oauth/outlook/callback

# Webhook URLs (for production)
GMAIL_WEBHOOK_TOPIC=projects/YOUR_PROJECT_ID/topics/gmail-notifications
OUTLOOK_WEBHOOK_URL=https://your-domain.com/api/webhooks/outlook

# Logging
LOG_LEVEL=info
```

### 9.3 Rate Limiting

```typescript
// src/middleware/rate-limiter.ts
import rateLimit from 'express-rate-limit';

export const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // 100 requests per minute
  message: 'Too many requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 OAuth attempts per 15 minutes
  message: 'Too many authentication attempts',
});
```

---

## 10. Frontend Integration

### 10.1 Frontend API Client

```typescript
// src/api/endpoints/email.ts (in your CRM frontend)
import { apiFetch } from '../client';

const EMAIL_SERVICE_URL = 'http://localhost:3000/api';

/**
 * Connect Gmail account
 */
export async function connectGmail(userId: string) {
  const response = await fetch(`${EMAIL_SERVICE_URL}/oauth/gmail/connect?userId=${userId}`);
  const data = await response.json();

  // Open OAuth popup
  window.open(data.authUrl, 'gmail-oauth', 'width=600,height=700');
}

/**
 * Connect Outlook account
 */
export async function connectOutlook(userId: string) {
  const response = await fetch(`${EMAIL_SERVICE_URL}/oauth/outlook/connect?userId=${userId}`);
  const data = await response.json();

  window.open(data.authUrl, 'outlook-oauth', 'width=600,height=700');
}

/**
 * Get email accounts
 */
export async function getEmailAccounts() {
  const token = localStorage.getItem('token');

  const response = await fetch(`${EMAIL_SERVICE_URL}/accounts`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  return response.json();
}

/**
 * Get emails with filters
 */
export async function getEmails(params: {
  page?: number;
  limit?: number;
  leadId?: number;
  status?: string;
  search?: string;
}) {
  const token = localStorage.getItem('token');
  const query = new URLSearchParams(params as any).toString();

  const response = await fetch(`${EMAIL_SERVICE_URL}/emails?${query}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  return response.json();
}

/**
 * Get single email
 */
export async function getEmail(emailId: string) {
  const token = localStorage.getItem('token');

  const response = await fetch(`${EMAIL_SERVICE_URL}/emails/${emailId}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  return response.json();
}

/**
 * Send email
 */
export async function sendEmail(payload: {
  accountId: number;
  to: string[];
  subject: string;
  body: string;
  leadId?: number;
}) {
  const token = localStorage.getItem('token');

  const response = await fetch(`${EMAIL_SERVICE_URL}/emails/send`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  return response.json();
}

/**
 * Reply to email
 */
export async function replyToEmail(emailId: string, body: string, replyAll: boolean = false) {
  const token = localStorage.getItem('token');

  const response = await fetch(`${EMAIL_SERVICE_URL}/emails/${emailId}/reply`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ body, replyAll }),
  });

  return response.json();
}

/**
 * Link email to lead
 */
export async function linkEmailToLead(emailId: string, leadId: number) {
  const token = localStorage.getItem('token');

  const response = await fetch(`${EMAIL_SERVICE_URL}/emails/${emailId}/link-lead`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ leadId }),
  });

  return response.json();
}
```

### 10.2 React Query Hooks

```typescript
// src/features/email/useGetEmails.ts
import { useQuery } from '@tanstack/react-query';
import { getEmails } from '@/api/endpoints/email';

export function useGetEmails(params: {
  page?: number;
  limit?: number;
  leadId?: number;
  status?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: ['emails', params],
    queryFn: () => getEmails(params),
    staleTime: 30000, // 30 seconds
  });
}

// src/features/email/useSendEmail.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { sendEmail } from '@/api/endpoints/email';
import { toast } from 'sonner';

export function useSendEmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: sendEmail,
    onSuccess: () => {
      toast.success('Email sent successfully');
      queryClient.invalidateQueries({ queryKey: ['emails'] });
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to send email');
    },
  });
}
```

---

## 11. Implementation Roadmap

### Week 1-2: Project Setup & Database

**Tasks:**
- [ ] Create Node.js project with TypeScript
- [ ] Setup Express.js server
- [ ] Configure database (PostgreSQL/MySQL)
- [ ] Create database migrations for all tables
- [ ] Setup environment variables
- [ ] Implement encryption utilities
- [ ] Setup logging (Winston or Pino)

**Deliverables:**
- Working server with health check endpoint
- Database schema created
- Basic project structure

---

### Week 3-4: Gmail API Integration

**Tasks:**
- [ ] Create Google Cloud project
- [ ] Configure OAuth consent screen
- [ ] Implement Gmail OAuth flow
- [ ] Implement GmailService class
- [ ] Test fetching emails
- [ ] Test sending emails
- [ ] Implement token refresh logic

**Deliverables:**
- Gmail OAuth working end-to-end
- Can fetch and send emails via Gmail API
- Tokens stored encrypted in database

---

### Week 5-6: Microsoft Graph API Integration

**Tasks:**
- [ ] Register app in Azure AD
- [ ] Configure API permissions
- [ ] Implement Outlook OAuth flow
- [ ] Implement GraphService class
- [ ] Test fetching emails
- [ ] Test sending emails
- [ ] Implement token refresh logic

**Deliverables:**
- Outlook OAuth working end-to-end
- Can fetch and send emails via Graph API
- Multi-provider support complete

---

### Week 7-8: Core API Endpoints

**Tasks:**
- [ ] Implement account management endpoints
- [ ] Implement email listing endpoint with pagination
- [ ] Implement email detail endpoint
- [ ] Implement send email endpoint
- [ ] Implement reply endpoint
- [ ] Implement search endpoint
- [ ] Implement link to lead endpoint
- [ ] Add input validation with Zod
- [ ] Add rate limiting

**Deliverables:**
- Complete REST API for email operations
- API documentation (Swagger)
- Postman collection for testing

---

### Week 9: Background Sync & Workers

**Tasks:**
- [ ] Implement background sync worker
- [ ] Implement incremental sync with History/Delta APIs
- [ ] Setup cron jobs for periodic sync
- [ ] Implement sync logging
- [ ] Handle sync errors and retries

**Deliverables:**
- Automatic email sync every 10 minutes
- Sync status visible in database
- Error handling for failed syncs

---

### Week 10: Frontend Integration

**Tasks:**
- [ ] Create email API endpoints in CRM frontend
- [ ] Create React Query hooks
- [ ] Build email account setup UI
- [ ] Build email inbox component
- [ ] Build email detail/viewer component
- [ ] Build email composer component
- [ ] Build send/reply functionality

**Deliverables:**
- Complete email UI in CRM
- Users can connect accounts
- Users can view and send emails

---

### Week 11: Testing & Bug Fixes

**Tasks:**
- [ ] Write unit tests for services
- [ ] Write integration tests for API endpoints
- [ ] Test OAuth flows thoroughly
- [ ] Test with real Gmail and Outlook accounts
- [ ] Fix bugs found during testing
- [ ] Performance testing
- [ ] Security audit

**Deliverables:**
- 80%+ test coverage
- All critical bugs fixed
- Security review completed

---

### Week 12: Deployment & Documentation

**Tasks:**
- [ ] Deploy to staging environment
- [ ] Setup production database
- [ ] Configure production OAuth apps
- [ ] Setup monitoring and alerting
- [ ] Write deployment documentation
- [ ] Write API documentation
- [ ] Create user guide
- [ ] Production deployment

**Deliverables:**
- Service running in production
- Complete documentation
- Monitoring dashboard
- Ready for first customers

---

## 12. Testing Strategy

### 12.1 Unit Tests

```typescript
// tests/services/gmail.service.test.ts
import { GmailService } from '../../src/services/gmail.service';

describe('GmailService', () => {
  let gmailService: GmailService;

  beforeEach(() => {
    gmailService = new GmailService();
  });

  describe('getAuthUrl', () => {
    it('should generate valid OAuth URL', () => {
      const url = gmailService.getAuthUrl('user123');
      expect(url).toContain('accounts.google.com/o/oauth2');
      expect(url).toContain('state=user123');
    });
  });

  describe('parseGmailMessage', () => {
    it('should parse Gmail message correctly', () => {
      const mockMessage = {
        id: 'msg123',
        threadId: 'thread456',
        payload: {
          headers: [
            { name: 'Subject', value: 'Test Email' },
            { name: 'From', value: 'sender@example.com' },
          ],
          body: { data: Buffer.from('Email body').toString('base64') },
        },
        snippet: 'Email body...',
      };

      const parsed = gmailService['parseGmailMessage'](mockMessage);

      expect(parsed.id).toBe('msg123');
      expect(parsed.subject).toBe('Test Email');
      expect(parsed.from.email).toBe('sender@example.com');
    });
  });
});
```

### 12.2 Integration Tests

```typescript
// tests/integration/oauth.test.ts
import request from 'supertest';
import { app } from '../../src/app';

describe('OAuth Endpoints', () => {
  describe('GET /api/oauth/gmail/connect', () => {
    it('should return Gmail OAuth URL', async () => {
      const response = await request(app)
        .get('/api/oauth/gmail/connect')
        .query({ userId: 'user123' });

      expect(response.status).toBe(200);
      expect(response.body.authUrl).toContain('accounts.google.com');
    });

    it('should return 400 without userId', async () => {
      const response = await request(app)
        .get('/api/oauth/gmail/connect');

      expect(response.status).toBe(400);
    });
  });
});
```

### 12.3 End-to-End Testing Checklist

- [ ] Gmail OAuth flow (authorization → callback → token storage)
- [ ] Outlook OAuth flow
- [ ] Fetch emails from Gmail account
- [ ] Fetch emails from Outlook account
- [ ] Send email via Gmail
- [ ] Send email via Outlook
- [ ] Reply to email
- [ ] Link email to lead
- [ ] Search emails
- [ ] Background sync (wait 10 min, verify new emails appear)
- [ ] Token refresh (expire token, verify auto-refresh)
- [ ] Error handling (invalid token, network error)

---

## 13. Deployment Guide

### 13.1 Prerequisites

- Node.js 20+ installed
- PostgreSQL or MySQL database
- Domain name with SSL certificate
- (Optional) Redis for caching

### 13.2 Production Deployment

#### Step 1: Server Setup

```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 (process manager)
sudo npm install -g pm2

# Install PostgreSQL
sudo apt-get install postgresql postgresql-contrib
```

#### Step 2: Clone and Build

```bash
# Clone repository
git clone https://github.com/your-org/falcon-email-service.git
cd falcon-email-service

# Install dependencies
npm install

# Build TypeScript
npm run build
```

#### Step 3: Configure Environment

```bash
# Copy environment template
cp .env.example .env

# Edit environment variables
nano .env

# Set production values:
# - NODE_ENV=production
# - DATABASE_URL with production credentials
# - Production OAuth credentials
# - ENCRYPTION_KEY (generate: openssl rand -hex 32)
```

#### Step 4: Database Migration

```bash
# Run migrations
npm run migrate

# Verify tables created
psql -U your_user -d email_service -c "\dt"
```

#### Step 5: Start Service

```bash
# Start with PM2
pm2 start dist/index.js --name email-service

# Setup auto-restart on server reboot
pm2 startup
pm2 save

# Monitor logs
pm2 logs email-service
```

#### Step 6: Nginx Reverse Proxy

```nginx
# /etc/nginx/sites-available/email-service
server {
    listen 80;
    server_name email-api.yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# Enable site
sudo ln -s /etc/nginx/sites-available/email-service /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx

# Install SSL with Let's Encrypt
sudo apt-get install certbot python3-certbot-nginx
sudo certbot --nginx -d email-api.yourdomain.com
```

#### Step 7: Monitoring

```bash
# Install monitoring tools
npm install -g clinic pm2-logrotate

# Setup log rotation
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7

# Health check monitoring (with cron)
*/5 * * * * curl -f https://email-api.yourdomain.com/api/health || echo "Service down!" | mail -s "Alert" admin@yourdomain.com
```

### 13.3 Docker Deployment (Alternative)

```dockerfile
# Dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["node", "dist/index.js"]
```

```yaml
# docker-compose.yml
version: '3.8'

services:
  email-service:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://user:password@db:5432/email_service
    depends_on:
      - db
    restart: unless-stopped

  db:
    image: postgres:15-alpine
    environment:
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=password
      - POSTGRES_DB=email_service
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped

volumes:
  postgres_data:
```

```bash
# Deploy with Docker
docker-compose up -d

# View logs
docker-compose logs -f email-service

# Scale if needed
docker-compose up -d --scale email-service=3
```

---

## 14. Next Steps

### Immediate Actions

1. **Review this plan** with your development team
2. **Set up development environment** (Node.js, database)
3. **Create Google Cloud and Azure accounts** for OAuth apps
4. **Start with Week 1-2 tasks** (project setup)

### Questions to Consider

- Which database do you prefer? PostgreSQL or MySQL?
- Do you need attachment storage? (Local vs S3/Azure Blob)
- What's your expected email volume per user?
- Do you need multi-language support?
- Any specific compliance requirements (HIPAA, SOC2)?

### Optional Enhancements (Future)

- AI email classification (spam, important, lead quality scoring)
- Email templates library
- Scheduled sending
- Email tracking (open rates, click tracking)
- Attachment virus scanning
- Email signature management
- Auto-responders
- Email analytics dashboard

---

## Appendix

### A. Useful Resources

**Gmail API:**
- [Official Documentation](https://developers.google.com/gmail/api)
- [Node.js Quickstart](https://developers.google.com/gmail/api/quickstart/nodejs)
- [API Reference](https://developers.google.com/gmail/api/reference/rest)

**Microsoft Graph:**
- [Official Documentation](https://learn.microsoft.com/en-us/graph/api/resources/mail-api-overview)
- [JavaScript SDK](https://github.com/microsoftgraph/msgraph-sdk-javascript)
- [API Reference](https://learn.microsoft.com/en-us/graph/api/overview)

**Libraries:**
- [googleapis](https://www.npmjs.com/package/googleapis) - Google APIs Node.js client
- [@microsoft/microsoft-graph-client](https://www.npmjs.com/package/@microsoft/microsoft-graph-client) - MS Graph client
- [Prisma](https://www.prisma.io/) - Modern ORM for Node.js
- [Express](https://expressjs.com/) - Web framework
- [Zod](https://zod.dev/) - Schema validation

### B. Estimated Costs

**Development:**
- Developer time: 8-12 weeks @ $5,000/month = $10,000-15,000

**Infrastructure (per month):**
- VPS/Cloud server: $20-50
- Database hosting: $0-30 (can use same server)
- Domain + SSL: $2-5
- **Total: $25-85/month**

**APIs:**
- Gmail API: FREE
- Microsoft Graph API: FREE
- Google Cloud (for webhooks): $0-10/month
- **Total: $0-10/month**

**Grand Total: $25-95/month** for unlimited users/customers

### C. Contact & Support

For questions during implementation:
1. Gmail API: [Stack Overflow - gmail-api tag](https://stackoverflow.com/questions/tagged/gmail-api)
2. Microsoft Graph: [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/topics/microsoft-graph-mail.html)
3. General Node.js: [Node.js Discord](https://discord.gg/nodejs)

---

**Document Version:** 1.0
**Last Updated:** January 3, 2026
**Author:** Claude (AI Assistant)
**Project:** Falcon CRM Email Integration Microservice
