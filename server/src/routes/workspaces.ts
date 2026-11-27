import { Router, Response } from 'express';
import prisma from '../config/db';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';
import { WorkspaceRole } from '@prisma/client';

const router = Router();

// Apply auth middleware to all workspace endpoints
router.use(authenticateJWT);

// Helper function to check if user is admin in workspace
async function checkWorkspaceAdmin(userId: string, workspaceId: string): Promise<boolean> {
  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId,
        userId,
      },
    },
  });
  return membership?.role === WorkspaceRole.ADMIN;
}

// GET /api/workspaces
// Fetch all workspaces the current user belongs to
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const memberships = await prisma.workspaceMember.findMany({
      where: { userId },
      include: {
        workspace: {
          include: {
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
            boards: {
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
    });

    const workspaces = memberships.map((m) => ({
      ...m.workspace,
      myRole: m.role,
    }));

    res.json(workspaces);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/workspaces
// Create a workspace
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { name, description } = req.body;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  if (!name) return res.status(400).json({ error: 'Workspace name is required' });

  try {
    const workspace = await prisma.workspace.create({
      data: {
        name,
        description,
        members: {
          create: {
            userId,
            role: WorkspaceRole.ADMIN,
          },
        },
      },
      include: {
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
        boards: true,
      },
    });

    res.status(201).json(workspace);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/workspaces/:id
// Rename / update workspace details
router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const workspaceId = req.params.id;
  const { name, description } = req.body;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  if (!name) return res.status(400).json({ error: 'Workspace name is required' });

  try {
    const isAdmin = await checkWorkspaceAdmin(userId, workspaceId);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Forbidden: You must be an admin of this workspace' });
    }

    const workspace = await prisma.workspace.update({
      where: { id: workspaceId },
      data: { name, description },
    });

    res.json(workspace);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/workspaces/:id
// Delete workspace
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const workspaceId = req.params.id;

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const isAdmin = await checkWorkspaceAdmin(userId, workspaceId);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Forbidden: You must be an admin of this workspace' });
    }

    await prisma.workspace.delete({
      where: { id: workspaceId },
    });

    res.json({ message: 'Workspace deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/workspaces/:id/members
// Invite a member to the workspace via email
router.post('/:id/members', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const workspaceId = req.params.id;
  const { email, role } = req.body; // role: ADMIN or MEMBER

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  if (!email) return res.status(400).json({ error: 'Email is required' });

  try {
    const isAdmin = await checkWorkspaceAdmin(userId, workspaceId);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Forbidden: Only admins can invite members' });
    }

    // Find the user to invite
    const invitee = await prisma.user.findUnique({ where: { email } });
    if (!invitee) {
      return res.status(404).json({ error: `User with email ${email} not found` });
    }

    // Check if already a member
    const existingMember = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: invitee.id,
        },
      },
    });

    if (existingMember) {
      return res.status(400).json({ error: 'User is already a member of this workspace' });
    }

    // Add member
    const memberRole = role === 'ADMIN' ? WorkspaceRole.ADMIN : WorkspaceRole.MEMBER;
    const newMember = await prisma.workspaceMember.create({
      data: {
        workspaceId,
        userId: invitee.id,
        role: memberRole,
      },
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
    });

    res.status(201).json(newMember);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/workspaces/:id/members/:memberId
// Remove a member from the workspace
router.delete('/:id/members/:memberId', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const workspaceId = req.params.id;
  const memberId = req.params.memberId; // WorkspaceMember record ID

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const isAdmin = await checkWorkspaceAdmin(userId, workspaceId);
    
    // Find the member record
    const memberRecord = await prisma.workspaceMember.findUnique({
      where: { id: memberId },
    });

    if (!memberRecord) {
      return res.status(404).json({ error: 'Member record not found' });
    }

    // User can remove themselves, or an admin can remove anyone
    const isSelfRemoval = memberRecord.userId === userId;
    if (!isAdmin && !isSelfRemoval) {
      return res.status(403).json({ error: 'Forbidden: Only admins can remove members' });
    }

    // Prevent removing the last admin
    if (memberRecord.role === WorkspaceRole.ADMIN) {
      const adminCount = await prisma.workspaceMember.count({
        where: { workspaceId, role: WorkspaceRole.ADMIN },
      });
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Cannot remove the last workspace admin' });
      }
    }

    await prisma.workspaceMember.delete({
      where: { id: memberId },
    });

    res.json({ message: 'Member removed successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
