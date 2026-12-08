// src/pages/api/achievements/review.js
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { 
      id, 
      action, // 'accept' or 'reject'
      sheetRowNumber, 
      studentEmail, 
      studentName,
      title,
      reason,
      appsScriptWebhookUrl 
    } = req.body;

    if (!id || !action) {
      return res.status(400).json({ error: 'Achievement ID and action are required' });
    }

    if (action === 'accept') {
      // 1. Update DB to published (live on frontend)
      const updated = await prisma.achievement.update({
        where: { id },
        data: { status: 'published' }
      });

      // 2. Notify Google Apps Script if webhook URL is configured
      if (appsScriptWebhookUrl && sheetRowNumber) {
        try {
          await fetch(appsScriptWebhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'approve',
              sheetRowNumber,
              dbId: id
            })
          });
        } catch (webhookErr) {
          console.warn('Apps Script webhook notification failed:', webhookErr.message);
        }
      }

      return res.status(200).json({ success: true, message: 'Achievement published successfully!', updated });
    } 
    
    if (action === 'reject') {
      // 1. Delete from database
      await prisma.achievement.delete({
        where: { id }
      });

      // 2. Trigger Apps Script to send email to student & delete row from sheet
      if (appsScriptWebhookUrl && sheetRowNumber) {
        try {
          await fetch(appsScriptWebhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'reject',
              sheetRowNumber,
              studentEmail,
              studentName: studentName || 'Student',
              title: title || 'Achievement',
              reason: reason || 'Information was incomplete or certificate was not clear.'
            })
          });
        } catch (webhookErr) {
          console.warn('Apps Script webhook notification failed:', webhookErr.message);
        }
      }

      return res.status(200).json({ success: true, message: 'Achievement rejected, student notified, and sheet row deleted.' });
    }

    return res.status(400).json({ error: 'Invalid action' });
  } catch (error) {
    console.error('Error reviewing achievement:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  } finally {
    await prisma.$disconnect();
  }
}

