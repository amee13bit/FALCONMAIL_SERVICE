import express, { Request, Response } from 'express';
import { pool } from '../config/database';

const router = express.Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = req.headers['x-user-id'];

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const [accounts] = await pool.execute(
      'SELECT id, email_address, provider, sync_status, last_sync_at, created_at FROM email_accounts WHERE user_id = ? AND sync_status != ?',
      [userId, 'disconnected']
    );

    res.json({ data: accounts });
  } catch (error: any) {
    console.error('Get accounts error:', error);
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.headers['x-user-id'];

    const [accounts] = await pool.execute(
      'SELECT id, email_address, provider, sync_status, last_sync_at, created_at FROM email_accounts WHERE id = ? AND user_id = ?',
      [id, userId]
    );

    const accountList = accounts as any[];
    
    if (accountList.length === 0) {
      return res.status(404).json({ error: 'Account not found' });
    }

    res.json({ data: accountList[0] });
  } catch (error: any) {
    console.error('Get account error:', error);
    res.status(500).json({ error: 'Failed to fetch account' });
  }
});

export default router;
