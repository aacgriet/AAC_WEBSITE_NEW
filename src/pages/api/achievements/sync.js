// src/pages/api/achievements/sync.js
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { 
      title, 
      description, 
      date, 
      category = 'Hackathons', 
      names = [], 
      mainImage, 
      images = [], 
      sheetRowNumber, 
      studentEmail 
    } = req.body;

    if (!title || !mainImage) {
      return res.status(400).json({ error: 'Title and image are required' });
    }

    // Create achievement with status: 'pending' (hidden from public website)
    const newAchievement = await prisma.achievement.create({
      data: {
        title,
        description: description || `${title} achievement submitted via Google Form.`,
        date: date ? new Date(date) : new Date(),
        category: category || 'Hackathons',
        names: JSON.stringify(names),
        images: JSON.stringify(images.length > 0 ? images : [mainImage]),
        mainImage,
        status: 'pending' // Pending admin review
      }
    });

    return res.status(200).json({ 
      success: true, 
      id: newAchievement.id,
      message: 'Achievement saved as pending review' 
    });
  } catch (error) {
    console.error('Error syncing achievement from sheet:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  } finally {
    await prisma.$disconnect();
  }
}

