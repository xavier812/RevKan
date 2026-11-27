import { PrismaClient, WorkspaceRole, BoardVisibility } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Clean existing data
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "User", "Workspace", "WorkspaceMember", "Board", "List", "Card", "Label", "Checklist", "ChecklistItem", "Comment", "Attachment", "ActivityLog" CASCADE;');

  // Hash password
  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Create Users
  const user1 = await prisma.user.create({
    data: {
      email: 'admin@nexkan.com',
      name: 'Admin User',
      passwordHash,
      avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
    },
  });

  const user2 = await prisma.user.create({
    data: {
      email: 'jane@nexkan.com',
      name: 'Jane Doe',
      passwordHash,
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
    },
  });

  const user3 = await prisma.user.create({
    data: {
      email: 'john@nexkan.com',
      name: 'John Smith',
      passwordHash,
      avatarUrl: 'https://images.unsplash.com/photo-1599566150163-29194dcaad36?auto=format&fit=crop&w=150&q=80',
    },
  });

  console.log('Users created successfully.');

  // 2. Create Workspace
  const workspace = await prisma.workspace.create({
    data: {
      name: 'Engineering Team',
      description: 'Main workspace for software engineering projects.',
      members: {
        create: [
          { userId: user1.id, role: WorkspaceRole.ADMIN },
          { userId: user2.id, role: WorkspaceRole.MEMBER },
          { userId: user3.id, role: WorkspaceRole.MEMBER },
        ],
      },
    },
  });

  console.log('Workspace created:', workspace.name);

  // 3. Create Board
  const board = await prisma.board.create({
    data: {
      workspaceId: workspace.id,
      title: 'NexKan Development',
      description: 'Tracking NexKan development tasks.',
      backgroundColor: '#0079bf', // Classic NexKan Blue
      visibility: BoardVisibility.WORKSPACE,
      isStarred: true,
    },
  });

  console.log('Board created:', board.title);

  // 4. Create default Labels for the Board
  const labelGreen = await prisma.label.create({
    data: { boardId: board.id, name: 'Copywriting', color: 'green' },
  });
  const labelYellow = await prisma.label.create({
    data: { boardId: board.id, name: 'In Progress', color: 'yellow' },
  });
  const labelOrange = await prisma.label.create({
    data: { boardId: board.id, name: 'Design', color: 'orange' },
  });
  const labelRed = await prisma.label.create({
    data: { boardId: board.id, name: 'High Priority', color: 'red' },
  });
  const labelBlue = await prisma.label.create({
    data: { boardId: board.id, name: 'Backend', color: 'blue' },
  });
  const labelSky = await prisma.label.create({
    data: { boardId: board.id, name: 'Frontend', color: 'sky' },
  });

  console.log('Default labels created.');

  // 5. Create Lists (Columns)
  const listTodo = await prisma.list.create({
    data: {
      boardId: board.id,
      title: 'To Do',
      position: 1,
    },
  });

  const listDoing = await prisma.list.create({
    data: {
      boardId: board.id,
      title: 'Doing',
      position: 2,
    },
  });

  const listDone = await prisma.list.create({
    data: {
      boardId: board.id,
      title: 'Done',
      position: 3,
    },
  });

  console.log('Lists created.');

  // 6. Create Cards
  // Card 1: Setup Architecture (Done)
  const card1 = await prisma.card.create({
    data: {
      listId: listDone.id,
      title: 'Initialize Docker & Database',
      description: 'Setup docker-compose.yml and install Prisma ORM mapping dependencies.',
      position: 1,
      coverColor: 'green',
      labels: { connect: [{ id: labelGreen.id }, { id: labelBlue.id }] },
      members: { connect: [{ id: user1.id }] },
    },
  });

  // Checklist for Card 1
  const checklist1 = await prisma.checklist.create({
    data: {
      cardId: card1.id,
      title: 'Database Tasks',
      items: {
        create: [
          { title: 'Create Docker Compose file', isCompleted: true, position: 1 },
          { title: 'Prisma schema initialization', isCompleted: true, position: 2 },
          { title: 'Test database connectivity', isCompleted: true, position: 3 },
        ],
      },
    },
  });

  // Card 2: Auth Implementation (Doing)
  const card2 = await prisma.card.create({
    data: {
      listId: listDoing.id,
      title: 'Implement JWT Auth Endpoints',
      description: 'Create Register, Login, and Auth Check middleware for securing the backend API endpoints.',
      position: 1,
      dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // Due in 2 days
      labels: { connect: [{ id: labelYellow.id }, { id: labelBlue.id }] },
      members: { connect: [{ id: user1.id }, { id: user2.id }] },
    },
  });

  // Checklist for Card 2
  await prisma.checklist.create({
    data: {
      cardId: card2.id,
      title: 'Auth Checklist',
      items: {
        create: [
          { title: 'Setup Bcrypt password hashing', isCompleted: true, position: 1 },
          { title: 'JWT Sign & Verify functions', isCompleted: true, position: 2 },
          { title: 'Route validators', isCompleted: false, position: 3 },
        ],
      },
    },
  });

  // Comments for Card 2
  await prisma.comment.create({
    data: {
      cardId: card2.id,
      userId: user2.id,
      text: 'I started writing the controllers. Need help reviewing the token refresh strategy.',
    },
  });

  await prisma.comment.create({
    data: {
      cardId: card2.id,
      userId: user1.id,
      text: '@jane Let’s stick to simple access tokens for now. We can add refreshes later.',
    },
  });

  // Card 3: Board Views & DnD (To Do)
  const card3 = await prisma.card.create({
    data: {
      listId: listTodo.id,
      title: 'Build Drag & Drop Kanban Layout',
      description: 'Setup `@hello-pangea/dnd` to enable smooth drag operations for card movement both within columns and between columns.',
      position: 1,
      labels: { connect: [{ id: labelRed.id }, { id: labelSky.id }] },
      members: { connect: [{ id: user3.id }] },
    },
  });

  // Card 4: Socket realtime updates (To Do)
  const card4 = await prisma.card.create({
    data: {
      listId: listTodo.id,
      title: 'Setup Socket.io for Realtime Board Sync',
      description: 'Enable multiple concurrent users to view card movements and updates in realtime without browser refresh.',
      position: 2,
      labels: { connect: [{ id: labelBlue.id }, { id: labelSky.id }] },
    },
  });

  // 7. Activity Logs
  await prisma.activityLog.create({
    data: { cardId: card1.id, userId: user1.id, action: 'created', details: 'created card in list Done' },
  });
  await prisma.activityLog.create({
    data: { cardId: card2.id, userId: user2.id, action: 'commented', details: 'added a comment' },
  });
  await prisma.activityLog.create({
    data: { cardId: card3.id, userId: user1.id, action: 'created', details: 'assigned this task to John' },
  });

  console.log('Seeding complete!');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
