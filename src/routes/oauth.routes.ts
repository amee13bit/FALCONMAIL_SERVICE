import express, { Request, Response } from 'express';
import { GmailService } from '../services/gmail.service';
import { encryptToken } from '../utils/encryption';
import { pool } from '../config/database';

const router = express.Router();

router.get('/gmail/connect', async (req: Request, res: Response) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const gmailService = new GmailService();
    const authUrl = gmailService.getAuthUrl(userId as string);

    res.json({ authUrl });
  } catch (error: any) {
    console.error('Gmail OAuth connect error:', error);
    res.status(500).json({ error: 'Failed to generate OAuth URL' });
  }
});

router.get('/gmail/callback', async (req: Request, res: Response) => {
  try {
    const { code, state: userId } = req.query;

    if (!code || !userId) {
      return res.status(400).json({ error: 'Invalid callback parameters' });
    }

    const gmailService = new GmailService();
    const tokens = await gmailService.getTokens(code as string);

    gmailService.setCredentials(tokens.accessToken, tokens.refreshToken);
    const emailAddress = await gmailService.getUserEmail();

    const [existingAccounts] = await pool.execute(
      'SELECT * FROM email_accounts WHERE email_address = ? AND user_id = ?',
      [emailAddress, userId]
    );

    const accounts = existingAccounts as any[];

    if (accounts.length > 0) {
      await pool.execute(
        'UPDATE email_accounts SET access_token = ?, refresh_token = ?, token_expires_at = ?, sync_status = ? WHERE id = ?',
        [
          encryptToken(tokens.accessToken),
          encryptToken(tokens.refreshToken),
          tokens.expiresAt,
          'active',
          accounts[0].id
        ]
      );
    } else {
      await pool.execute(
        'INSERT INTO email_accounts (user_id, email_address, provider, access_token, refresh_token, token_expires_at, provider_account_id, sync_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [
          userId,
          emailAddress,
          'gmail',
          encryptToken(tokens.accessToken),
          encryptToken(tokens.refreshToken),
          tokens.expiresAt,
          emailAddress,
          'active'
        ]
      );
    }

    const redirectUrl = process.env.CRM_FRONTEND_URL + '/settings/email?status=connected&provider=gmail';
    res.redirect(redirectUrl);
  } catch (error: any) {
    console.error('Gmail OAuth callback error:', error);
    const redirectUrl = process.env.CRM_FRONTEND_URL + '/settings/email?status=error&provider=gmail';
    res.redirect(redirectUrl);
  }
});

router.post('/gmail/disconnect', async (req: Request, res: Response) => {
  try {
    const { accountId } = req.body;

    const [result] = await pool.execute(
      'UPDATE email_accounts SET sync_status = ?, access_token = NULL, refresh_token = NULL WHERE id = ?',
      ['disconnected', accountId]
    );

    res.json({ success: true, message: 'Account disconnected' });
  } catch (error: any) {
    console.error('Disconnect error:', error);
    res.status(500).json({ error: 'Failed to disconnect account' });
  }
});

export default router;
