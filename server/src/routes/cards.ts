import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import prisma from '../config/db';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';

const router = Router();
router.use(authenticateJWT);

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  },
});

const upload = multer({ storage });

// POST /api/cards
// Create a new card in a list
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { listId, title, description } = req.body;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  if (!listId || !title) {
    return res.status(400).json({ error: 'List ID and Card Title are required' });
  }

  try {
    // Find list to get boardId
    const list = await prisma.list.findUnique({ where: { id: listId } });
    if (!list) return res.status(404).json({ error: 'List not found' });

    // Determine the next position
    const maxCard = await prisma.card.findFirst({
      where: { listId, isArchived: false },
      orderBy: { position: 'desc' },
    });

    const nextPosition = maxCard ? maxCard.position + 1 : 1;

    const card = await prisma.card.create({
      data: {
        listId,
        title,
        description: description || '',
        position: nextPosition,
      },
      include: {
        labels: true,
        members: { select: { id: true, name: true, email: true, avatarUrl: true } },
        checklists: { include: { items: true } },
        comments: true,
        attachments: true,
      },
    });

    // Create activity log
    await prisma.activityLog.create({
      data: {
        cardId: card.id,
        userId,
        action: 'created',
        details: `created card in list "${list.title}"`,
      },
    });

    res.status(201).json(card);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/cards/:id
// Get complete card detail
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;

  try {
    const card = await prisma.card.findUnique({
      where: { id },
      include: {
        labels: true,
        members: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
        checklists: {
          orderBy: { position: 'asc' },
          include: {
            items: { orderBy: { position: 'asc' } },
          },
        },
        comments: {
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
        },
        attachments: {
          orderBy: { createdAt: 'desc' },
        },
        activityLogs: {
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { id: true, name: true, avatarUrl: true } },
          },
        },
      },
    });

    if (!card) return res.status(404).json({ error: 'Card not found' });

    res.json(card);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/cards/:id
// Update card properties
router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id } = req.params;
  const {
    title,
    description,
    coverColor,
    coverImage,
    dueDate,
    dueComplete,
    listId,
    position,
    isArchived,
  } = req.body;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const existingCard = await prisma.card.findUnique({
      where: { id },
      include: { list: true },
    });

    if (!existingCard) return res.status(404).json({ error: 'Card not found' });

    const updatedCard = await prisma.card.update({
      where: { id },
      data: {
        title: title !== undefined ? title : undefined,
        description: description !== undefined ? description : undefined,
        coverColor: coverColor !== undefined ? coverColor : undefined,
        coverImage: coverImage !== undefined ? coverImage : undefined,
        dueDate: dueDate !== undefined ? (dueDate ? new Date(dueDate) : null) : undefined,
        dueComplete: dueComplete !== undefined ? dueComplete : undefined,
        listId: listId !== undefined ? listId : undefined,
        position: position !== undefined ? position : undefined,
        isArchived: isArchived !== undefined ? isArchived : undefined,
      },
      include: {
        labels: true,
        members: { select: { id: true, name: true, email: true, avatarUrl: true } },
        checklists: { include: { items: true } },
        comments: true,
        attachments: true,
      },
    });

    // Handle activity logs for key updates
    if (isArchived === true) {
      await prisma.activityLog.create({
        data: { cardId: id, userId, action: 'archived', details: 'archived this card' },
      });
    } else if (listId && listId !== existingCard.listId) {
      const targetList = await prisma.list.findUnique({ where: { id: listId } });
      await prisma.activityLog.create({
        data: {
          cardId: id,
          userId,
          action: 'moved',
          details: `moved from list "${existingCard.list.title}" to list "${targetList?.title || 'Another List'}"`,
        },
      });
    } else if (title && title !== existingCard.title) {
      await prisma.activityLog.create({
        data: { cardId: id, userId, action: 'renamed', details: `changed card title to "${title}"` },
      });
    }

    res.json(updatedCard);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/cards/reorder
// Bulk update positions of cards (handles Drag and Drop across multiple columns)
router.post('/reorder', async (req: AuthenticatedRequest, res: Response) => {
  const { cardOrders } = req.body; // Array of { id: string, listId: string, position: number }

  if (!cardOrders || !Array.isArray(cardOrders)) {
    return res.status(400).json({ error: 'cardOrders array is required' });
  }

  try {
    const updates = cardOrders.map((item) =>
      prisma.card.update({
        where: { id: item.id },
        data: {
          listId: item.listId,
          position: item.position,
        },
      })
    );

    await prisma.$transaction(updates);

    res.json({ message: 'Cards reordered successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- CHECKLIST ENDPOINTS ---

// POST /api/cards/:id/checklists
router.post('/:id/checklists', async (req: AuthenticatedRequest, res: Response) => {
  const cardId = req.params.id;
  const { title } = req.body;

  if (!title) return res.status(400).json({ error: 'Checklist title is required' });

  try {
    const maxChecklist = await prisma.checklist.findFirst({
      where: { cardId },
      orderBy: { position: 'desc' },
    });
    const nextPosition = maxChecklist ? maxChecklist.position + 1 : 1;

    const checklist = await prisma.checklist.create({
      data: {
        cardId,
        title,
        position: nextPosition,
      },
      include: { items: true },
    });

    res.status(201).json(checklist);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/cards/:id/checklists/:checklistId
router.delete('/:id/checklists/:checklistId', async (req: AuthenticatedRequest, res: Response) => {
  const { checklistId } = req.params;
  try {
    await prisma.checklist.delete({ where: { id: checklistId } });
    res.json({ message: 'Checklist deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/cards/:id/checklists/:checklistId/items
router.post('/:id/checklists/:checklistId/items', async (req: AuthenticatedRequest, res: Response) => {
  const { checklistId } = req.params;
  const { title } = req.body;

  if (!title) return res.status(400).json({ error: 'Item title is required' });

  try {
    const maxItem = await prisma.checklistItem.findFirst({
      where: { checklistId },
      orderBy: { position: 'desc' },
    });
    const nextPosition = maxItem ? maxItem.position + 1 : 1;

    const item = await prisma.checklistItem.create({
      data: {
        checklistId,
        title,
        position: nextPosition,
        isCompleted: false,
      },
    });

    res.status(201).json(item);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/cards/:id/checklists/:checklistId/items/:itemId
router.put('/:id/checklists/:checklistId/items/:itemId', async (req: AuthenticatedRequest, res: Response) => {
  const { itemId } = req.params;
  const { title, isCompleted, position } = req.body;

  try {
    const item = await prisma.checklistItem.update({
      where: { id: itemId },
      data: {
        title: title !== undefined ? title : undefined,
        isCompleted: isCompleted !== undefined ? isCompleted : undefined,
        position: position !== undefined ? position : undefined,
      },
    });
    res.json(item);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/cards/:id/checklists/:checklistId/items/:itemId
router.delete('/:id/checklists/:checklistId/items/:itemId', async (req: AuthenticatedRequest, res: Response) => {
  const { itemId } = req.params;
  try {
    await prisma.checklistItem.delete({ where: { id: itemId } });
    res.json({ message: 'Checklist item deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- COMMENT ENDPOINTS ---

// POST /api/cards/:id/comments
router.post('/:id/comments', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const cardId = req.params.id;
  const { text } = req.body;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  if (!text) return res.status(400).json({ error: 'Comment text is required' });

  try {
    const comment = await prisma.comment.create({
      data: {
        cardId,
        userId,
        text,
      },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });

    // Activity log
    await prisma.activityLog.create({
      data: {
        cardId,
        userId,
        action: 'commented',
        details: 'added a comment',
      },
    });

    res.status(201).json(comment);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/cards/:id/comments/:commentId
router.delete('/:id/comments/:commentId', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { commentId } = req.params;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const comment = await prisma.comment.findUnique({ where: { id: commentId } });
    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    if (comment.userId !== userId) {
      return res.status(403).json({ error: 'Forbidden: You can only delete your own comments' });
    }

    await prisma.comment.delete({ where: { id: commentId } });
    res.json({ message: 'Comment deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- MEMBER ASSIGNMENT ENDPOINTS ---

// POST /api/cards/:id/members
router.post('/:id/members', async (req: AuthenticatedRequest, res: Response) => {
  const cardId = req.params.id;
  const { memberId } = req.body; // User ID to assign

  if (!memberId) return res.status(400).json({ error: 'Member ID is required' });

  try {
    const card = await prisma.card.update({
      where: { id: cardId },
      data: {
        members: {
          connect: { id: memberId },
        },
      },
      include: {
        members: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });

    // Activity log
    const userToAssign = await prisma.user.findUnique({ where: { id: memberId } });
    await prisma.activityLog.create({
      data: {
        cardId,
        userId: req.user!.id,
        action: 'assigned',
        details: `assigned ${userToAssign?.name || 'user'} to this card`,
      },
    });

    res.json(card.members);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/cards/:id/members/:memberId
router.delete('/:id/members/:memberId', async (req: AuthenticatedRequest, res: Response) => {
  const cardId = req.params.id;
  const memberId = req.params.memberId; // User ID to unassign

  try {
    const card = await prisma.card.update({
      where: { id: cardId },
      data: {
        members: {
          disconnect: { id: memberId },
        },
      },
      include: {
        members: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });

    // Activity log
    const userToUnassign = await prisma.user.findUnique({ where: { id: memberId } });
    await prisma.activityLog.create({
      data: {
        cardId,
        userId: req.user!.id,
        action: 'unassigned',
        details: `removed ${userToUnassign?.name || 'user'} from this card`,
      },
    });

    res.json(card.members);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- CARD LABEL TOGGLE ENDPOINTS ---

// POST /api/cards/:id/labels
router.post('/:id/labels', async (req: AuthenticatedRequest, res: Response) => {
  const cardId = req.params.id;
  const { labelId } = req.body;

  if (!labelId) return res.status(400).json({ error: 'Label ID is required' });

  try {
    const card = await prisma.card.update({
      where: { id: cardId },
      data: {
        labels: {
          connect: { id: labelId },
        },
      },
      include: {
        labels: true,
      },
    });
    res.json(card.labels);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/cards/:id/labels/:labelId
router.delete('/:id/labels/:labelId', async (req: AuthenticatedRequest, res: Response) => {
  const cardId = req.params.id;
  const labelId = req.params.labelId;

  try {
    const card = await prisma.card.update({
      where: { id: cardId },
      data: {
        labels: {
          disconnect: { id: labelId },
        },
      },
      include: {
        labels: true,
      },
    });
    res.json(card.labels);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- ATTACHMENT ENDPOINTS ---

// POST /api/cards/:id/attachments
router.post('/:id/attachments', upload.single('file'), async (req: AuthenticatedRequest, res: Response) => {
  const cardId = req.params.id;
  const userId = req.user?.id;
  const file = req.file;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  if (!file) return res.status(400).json({ error: 'No file uploaded' });

  try {
    // Save record to DB
    const fileUrl = `/uploads/${file.filename}`;
    const attachment = await prisma.attachment.create({
      data: {
        cardId,
        name: file.originalname,
        url: fileUrl,
        fileType: file.mimetype,
        size: file.size,
      },
    });

    // Create Activity Log
    await prisma.activityLog.create({
      data: {
        cardId,
        userId,
        action: 'attachment',
        details: `attached file "${file.originalname}"`,
      },
    });

    res.status(201).json(attachment);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/cards/:id/attachments/:attachmentId
router.delete('/:id/attachments/:attachmentId', async (req: AuthenticatedRequest, res: Response) => {
  const { attachmentId } = req.params;

  try {
    const attachment = await prisma.attachment.findUnique({ where: { id: attachmentId } });
    if (!attachment) return res.status(404).json({ error: 'Attachment not found' });

    // Remove from DB
    await prisma.attachment.delete({ where: { id: attachmentId } });

    // Optional: delete actual file from filesystem
    const filePath = path.join(__dirname, '../../', attachment.url);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    res.json({ message: 'Attachment deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
