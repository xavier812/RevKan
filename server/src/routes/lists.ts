import { Router, Response } from 'express';
import prisma from '../config/db';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

router.use(authenticateJWT);

// POST /api/lists
// Create a new list (column) on a board
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const { boardId, title } = req.body;

  if (!boardId || !title) {
    return res.status(400).json({ error: 'Board ID and List Title are required' });
  }

  try {
    // Determine the next position index
    const maxPositionList = await prisma.list.findFirst({
      where: { boardId, isArchived: false },
      orderBy: { position: 'desc' },
    });

    const nextPosition = maxPositionList ? maxPositionList.position + 1 : 1;

    const list = await prisma.list.create({
      data: {
        boardId,
        title,
        position: nextPosition,
      },
      include: {
        cards: true,
      },
    });

    res.status(201).json(list);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/lists/:id
// Rename list, archive/unarchive list, or single position update
router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { title, isArchived, position } = req.body;

  try {
    const list = await prisma.list.update({
      where: { id },
      data: {
        title: title !== undefined ? title : undefined,
        isArchived: isArchived !== undefined ? isArchived : undefined,
        position: position !== undefined ? position : undefined,
      },
      include: {
        cards: {
          where: { isArchived: false },
          orderBy: { position: 'asc' },
          include: {
            labels: true,
            members: {
              select: { id: true, name: true, email: true, avatarUrl: true },
            },
            checklists: { include: { items: true } },
            comments: { select: { id: true } },
            attachments: { select: { id: true } },
          },
        },
      },
    });

    res.json(list);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/lists/reorder
// Bulk update positions of lists on a board
router.post('/reorder', async (req: AuthenticatedRequest, res: Response) => {
  const { listOrders } = req.body; // Array of { id: string, position: number }

  if (!listOrders || !Array.isArray(listOrders)) {
    return res.status(400).json({ error: 'listOrders array is required' });
  }

  try {
    // Perform updates in a Prisma transaction
    const updates = listOrders.map((item) =>
      prisma.list.update({
        where: { id: item.id },
        data: { position: item.position },
      })
    );

    await prisma.$transaction(updates);

    res.json({ message: 'Lists reordered successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/lists/:id
// Hard delete list (alternative to archiving)
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  try {
    await prisma.list.delete({ where: { id } });
    res.json({ message: 'List deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
