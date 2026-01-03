import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

export class GmailService {
  private oauth2Client: OAuth2Client;

  constructor() {
    console.log('[GmailService] Initializing with:', {
      clientId: process.env.GMAIL_CLIENT_ID?.substring(0, 20) + '...',
      hasClientSecret: !!process.env.GMAIL_CLIENT_SECRET,
      redirectUri: process.env.GMAIL_REDIRECT_URI
    });

    this.oauth2Client = new google.auth.OAuth2(
      process.env.GMAIL_CLIENT_ID,
      process.env.GMAIL_CLIENT_SECRET,
      process.env.GMAIL_REDIRECT_URI
    );
  }

  getAuthUrl(state?: string): string {
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/gmail.modify',
        'https://www.googleapis.com/auth/gmail.labels',
      ],
      state: state,
    });
  }

  async getTokens(code: string) {
    const { tokens } = await this.oauth2Client.getToken(code);
    return {
      accessToken: tokens.access_token!,
      refreshToken: tokens.refresh_token!,
      expiresAt: new Date(tokens.expiry_date!),
    };
  }

  setCredentials(accessToken: string, refreshToken: string) {
    this.oauth2Client.setCredentials({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
  }

  async refreshAccessToken(refreshToken: string): Promise<string> {
    this.oauth2Client.setCredentials({ refresh_token: refreshToken });
    const { credentials } = await this.oauth2Client.refreshAccessToken();
    return credentials.access_token!;
  }

  async getUserEmail(): Promise<string> {
    const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });
    const profile = await gmail.users.getProfile({ userId: 'me' });
    return profile.data.emailAddress!;
  }

  async listEmails(options: {
    maxResults?: number;
    pageToken?: string;
    query?: string;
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

  async getEmail(messageId: string) {
    const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });

    const response = await gmail.users.messages.get({
      userId: 'me',
      id: messageId,
      format: 'full',
    });

    return this.parseGmailMessage(response.data);
  }

  private parseGmailMessage(message: any) {
    const headers = message.payload.headers;
    const getHeader = (name: string) =>
      headers.find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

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

    const messageParts = [
      'To: ' + options.to.join(', '),
      options.cc ? 'Cc: ' + options.cc.join(', ') : '',
      options.bcc ? 'Bcc: ' + options.bcc.join(', ') : '',
      'Subject: ' + options.subject,
      options.inReplyTo ? 'In-Reply-To: ' + options.inReplyTo : '',
      'Content-Type: ' + (options.isHtml ? 'text/html' : 'text/plain') + '; charset=utf-8',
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
}
