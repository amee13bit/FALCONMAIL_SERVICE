import express, { Request, Response } from 'express';
import { pool } from '../config/database';
import { GmailService } from '../services/gmail.service';
import { decryptToken } from '../utils/encryption';

const router = express.Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = req.headers['x-user-id'];
    const { accountId, page = 1, limit = 25, status, search } = req.query;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    let query = 'SELECT e.* FROM emails e JOIN email_accounts ea ON e.email_account_id = ea.id WHERE ea.user_id = ?';
    const params: any[] = [userId];

    if (accountId) {
      query += ' AND e.email_account_id = ?';
      params.push(accountId);
    }

    if (status) {
      query += ' AND e.status = ?';
      params.push(status);
    }

    if (search) {
      query += ' AND (e.subject LIKE ? OR e.body_text LIKE ?)';
      params.push('%' + search + '%', '%' + search + '%');
    }

    query += ' ORDER BY e.email_date DESC LIMIT ? OFFSET ?';
    const offset = (Number(page) - 1) * Number(limit);
    params.push(Number(limit), offset);

    const [emails] = await pool.execute(query, params);

    res.json({ data: emails });
  } catch (error: any) {
    console.error('Get emails error:', error);
    res.status(500).json({ error: 'Failed to fetch emails' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.headers['x-user-id'];

    const [emails] = await pool.execute(
      'SELECT e.* FROM emails e JOIN email_accounts ea ON e.email_account_id = ea.id WHERE e.id = ? AND ea.user_id = ?',
      [id, userId]
    );

    const emailList = emails as any[];
    
    if (emailList.length === 0) {
      return res.status(404).json({ error: 'Email not found' });
    }

    res.json({ data: emailList[0] });
  } catch (error: any) {
    console.error('Get email error:', error);
    res.status(500).json({ error: 'Failed to fetch email' });
  }
});

router.post('/send', async (req: Request, res: Response) => {
  try {
    const userId = req.headers['x-user-id'];
    const { accountId, to, cc, subject, body, isHtml } = req.body;

    const [accounts] = await pool.execute(
      'SELECT * FROM email_accounts WHERE id = ? AND user_id = ?',
      [accountId, userId]
    );

    const accountList = accounts as any[];
    
    if (accountList.length === 0) {
      return res.status(404).json({ error: 'Account not found' });
    }

    const account = accountList[0];
    const gmailService = new GmailService();
    
    const accessToken = decryptToken(account.access_token);
    const refreshToken = decryptToken(account.refresh_token);
    
    gmailService.setCredentials(accessToken, refreshToken);

    const result = await gmailService.sendEmail({
      to: Array.isArray(to) ? to : [to],
      cc: cc ? (Array.isArray(cc) ? cc : [cc]) : undefined,
      subject,
      body,
      isHtml,
    });

    res.json({ 
      success: true, 
      emailId: result.id,
      message: 'Email sent successfully' 
    });
  } catch (error: any) {
    console.error('Send email error:', error);
    res.status(500).json({ error: 'Failed to send email' });
  }
});

export default router;
