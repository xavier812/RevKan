import { Router, Response } from 'express';
import prisma from '../config/db';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';
import { BoardVisibility } from '@prisma/client';

const router = Router();

router.use(authenticateJWT);

// Helper: Check if user is a member of the workspace of this board
async function checkWorkspaceMember(userId: string, workspaceId: string): Promise<boolean> {
  const member = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId,
        userId,
      },
    },
  });
  return !!member;
}

// GET /api/boards/:id
// Fetch full board schema details including nested lists, cards, labels, assignees, checklists, activity logs
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const boardId = req.params.id;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const board = await prisma.board.findUnique({
      where: { id: boardId },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    avatarUrl: true,
                  },
                },
              },
            },
          },
        },
        labels: true,
        lists: {
          where: { isArchived: false },
          orderBy: { position: 'asc' },
          include: {
            cards: {
              where: { isArchived: false },
              orderBy: { position: 'asc' },
              include: {
                labels: true,
                members: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    avatarUrl: true,
                  },
                },
                checklists: {
                  include: {
                    items: {
                      orderBy: { position: 'asc' },
                    },
                  },
                },
                comments: {
                  select: { id: true },
                },
                attachments: {
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    });

    if (!board) {
      return res.status(404).json({ error: 'Board not found' });
    }

    // Authorization check: If board is PRIVATE or WORKSPACE, user must be workspace member
    if (board.visibility !== BoardVisibility.PUBLIC) {
      const isMember = await checkWorkspaceMember(userId, board.workspaceId);
      if (!isMember) {
        return res.status(403).json({ error: 'Forbidden: You do not have access to this board' });
      }
    }

    res.json(board);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/boards
// Create a new board in a workspace
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { workspaceId, title, description, backgroundColor, backgroundImage, visibility } = req.body;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  if (!workspaceId || !title) {
    return res.status(400).json({ error: 'Workspace ID and Board Title are required' });
  }

  try {
    // Check membership
    const isMember = await checkWorkspaceMember(userId, workspaceId);
    if (!isMember) {
      return res.status(403).json({ error: 'Forbidden: You must be a member of the workspace' });
    }

    // Create board
    const board = await prisma.board.create({
      data: {
        workspaceId,
        title,
        description,
        backgroundColor: backgroundColor || '#0079bf',
        backgroundImage,
        visibility: visibility || BoardVisibility.WORKSPACE,
        // Seed default labels for this board
        labels: {
          create: [
            { name: '', color: 'green' },
            { name: '', color: 'yellow' },
            { name: '', color: 'orange' },
            { name: '', color: 'red' },
            { name: '', color: 'purple' },
            { name: '', color: 'blue' },
            { name: '', color: 'sky' },
            { name: '', color: 'lime' },
            { name: '', color: 'pink' },
            { name: '', color: 'black' },
          ],
        },
      },
      include: {
        labels: true,
        lists: true,
      },
    });

    res.status(201).json(board);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/boards/:id
// Update board (title, cover background, visibility, starred, archive status)
router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const boardId = req.params.id;
  const { title, description, backgroundColor, backgroundImage, visibility, isStarred, isArchived } = req.body;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const board = await prisma.board.findUnique({ where: { id: boardId } });
    if (!board) return res.status(404).json({ error: 'Board not found' });

    const isMember = await checkWorkspaceMember(userId, board.workspaceId);
    if (!isMember) return res.status(403).json({ error: 'Forbidden: You must be a workspace member' });

    const updatedBoard = await prisma.board.update({
      where: { id: boardId },
      data: {
        title: title !== undefined ? title : board.title,
        description: description !== undefined ? description : board.description,
        backgroundColor: backgroundColor !== undefined ? backgroundColor : board.backgroundColor,
        backgroundImage: backgroundImage !== undefined ? backgroundImage : board.backgroundImage,
        visibility: visibility !== undefined ? visibility : board.visibility,
        isStarred: isStarred !== undefined ? isStarred : board.isStarred,
        isArchived: isArchived !== undefined ? isArchived : board.isArchived,
      },
    });

    res.json(updatedBoard);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/boards/:id
// Delete Board (requires workspace admin)
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const boardId = req.params.id;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const board = await prisma.board.findUnique({ where: { id: boardId } });
    if (!board) return res.status(404).json({ error: 'Board not found' });

    // Check if user is Workspace Admin
    const membership = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: board.workspaceId,
          userId,
        },
      },
    });

    if (membership?.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: Only workspace admins can delete boards' });
    }

    await prisma.board.delete({ where: { id: boardId } });
    res.json({ message: 'Board deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/boards/:id/labels
router.get('/:id/labels', async (req: AuthenticatedRequest, res: Response) => {
  const boardId = req.params.id;
  try {
    const labels = await prisma.label.findMany({
      where: { boardId },
      orderBy: { color: 'asc' },
    });
    res.json(labels);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/boards/:id/labels
// Create a label
router.post('/:id/labels', async (req: AuthenticatedRequest, res: Response) => {
  const boardId = req.params.id;
  const { name, color } = req.body; // e.g. red, yellow, green
  if (!color) return res.status(400).json({ error: 'Label color is required' });

  try {
    const label = await prisma.label.create({
      data: {
        boardId,
        name: name || '',
        color,
      },
    });
    res.status(201).json(label);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/boards/:id/labels/:labelId
// Update label name or color
router.put('/:id/labels/:labelId', async (req: AuthenticatedRequest, res: Response) => {
  const { labelId } = req.params;
  const { name, color } = req.body;

  try {
    const label = await prisma.label.update({
      where: { id: labelId },
      data: {
        name: name !== undefined ? name : undefined,
        color: color !== undefined ? color : undefined,
      },
    });
    res.json(label);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/boards/:id/labels/:labelId
// Delete a label
router.delete('/:id/labels/:labelId', async (req: AuthenticatedRequest, res: Response) => {
  const { labelId } = req.params;

  try {
    await prisma.label.delete({ where: { id: labelId } });
    res.json({ message: 'Label deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
