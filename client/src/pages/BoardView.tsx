import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import type { DropResult } from '@hello-pangea/dnd';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { CardDetailModal } from '../components/CardDetailModal';
import {
  Trello,
  Star,
  Globe,
  Lock,
  Plus,
  X,
  MoreHorizontal,
  Filter,
  UserPlus,
  Home,
  CheckSquare,
  Paperclip,
  MessageSquare,
  Search,
  CheckCircle2,
  Trash2,
  Settings,
  Users
} from 'lucide-react';

interface UserDetail {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

interface Item {
  id: string;
  title: string;
  isCompleted: boolean;
}

interface Checklist {
  id: string;
  title: string;
  items: Item[];
}

interface Card {
  id: string;
  listId: string;
  title: string;
  description?: string;
  position: number;
  dueDate?: string;
  dueComplete: boolean;
  coverColor?: string;
  coverImage?: string;
  labels: Array<{ id: string; name: string; color: string }>;
  members: UserDetail[];
  checklists: Checklist[];
  comments: Array<{ id: string }>;
  attachments: Array<{ id: string }>;
}

interface List {
  id: string;
  title: string;
  position: number;
  cards: Card[];
}

interface Label {
  id: string;
  name: string;
  color: string;
}

interface Board {
  id: string;
  workspaceId: string;
  title: string;
  description?: string;
  backgroundColor?: string;
  backgroundImage?: string;
  isStarred: boolean;
  visibility: 'PRIVATE' | 'WORKSPACE' | 'PUBLIC';
  workspace: {
    id: string;
    name: string;
    members: Array<{
      id: string;
      role: string;
      user: UserDetail;
    }>;
  };
  labels: Label[];
  lists: List[];
}

export const BoardView: React.FC = () => {
  const { user } = useAuth();
  const { id: boardId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { socket, joinBoard, leaveBoard, emitBoardChange } = useSocket();

  const [board, setBoard] = useState<Board | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  // Quick Adds State
  const [isAddingList, setIsAddingList] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [addingCardListId, setAddingCardListId] = useState<string | null>(null);
  const [newCardTitle, setNewCardTitle] = useState('');

  // Editing List Title State
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [editingListTitle, setEditingListTitle] = useState('');

  // Board Title Editing
  const [isEditingBoardTitle, setIsEditingBoardTitle] = useState(false);
  const [editingBoardTitle, setEditingBoardTitle] = useState('');

  // Filters State
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterSearch, setFilterSearch] = useState('');
  const [filterLabels, setFilterLabels] = useState<string[]>([]); // label IDs
  const [filterMembers, setFilterMembers] = useState<string[]>([]); // user IDs
  const [filterDueDate, setFilterDueDate] = useState<string>('all'); // all, over, due-soon, complete

  // Ref for board title input
  const boardTitleInputRef = useRef<HTMLInputElement>(null);

  const fetchBoard = async () => {
    if (!boardId) return;
    try {
      const res = await axios.get(`/api/boards/${boardId}`);
      setBoard(res.data);
      setEditingBoardTitle(res.data.title);
    } catch (err) {
      console.error('Failed to load board:', err);
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBoard();

    if (boardId) {
      joinBoard(boardId);
    }

    return () => {
      if (boardId) {
        leaveBoard(boardId);
      }
    };
  }, [boardId]);

  // Realtime Socket listener
  useEffect(() => {
    if (!socket) return;

    socket.on('board-update', (event: any) => {
      console.log('Socket board update event received:', event);
      // Re-fetch board data to sync views
      fetchBoard();
    });

    return () => {
      socket.off('board-update');
    };
  }, [socket, boardId]);

  // List Editing
  const handleStartEditingList = (list: List) => {
    setEditingListId(list.id);
    setEditingListTitle(list.title);
  };

  const handleSaveListTitle = async (listId: string) => {
    if (!editingListTitle.trim()) return;
    try {
      // Optimistic update
      setBoard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          lists: prev.lists.map((l) => (l.id === listId ? { ...l, title: editingListTitle } : l)),
        };
      });

      await axios.put(`/api/lists/${listId}`, { title: editingListTitle });
      setEditingListId(null);
      
      // Emit socket notification
      if (boardId) emitBoardChange(boardId, 'list_rename', { listId, title: editingListTitle });
    } catch (err) {
      console.error(err);
      fetchBoard(); // Revert on failure
    }
  };

  // Board Title Editing
  const handleSaveBoardTitle = async () => {
    if (!editingBoardTitle.trim() || !board) return;
    setIsEditingBoardTitle(false);
    try {
      setBoard((prev) => (prev ? { ...prev, title: editingBoardTitle } : null));
      await axios.put(`/api/boards/${board.id}`, { title: editingBoardTitle });
      if (boardId) emitBoardChange(boardId, 'board_rename', { title: editingBoardTitle });
    } catch (err) {
      fetchBoard();
    }
  };

  // Add a new column
  const handleAddList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListTitle.trim() || !board) return;
    try {
      const res = await axios.post('/api/lists', {
        boardId: board.id,
        title: newListTitle,
      });

      setBoard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          lists: [...prev.lists, res.data],
        };
      });

      setNewListTitle('');
      setIsAddingList(false);

      if (boardId) emitBoardChange(boardId, 'list_add', { list: res.data });
    } catch (err) {
      alert('Error creating list');
    }
  };

  // Archive list column
  const handleArchiveList = async (listId: string) => {
    if (!confirm('Are you sure you want to archive this column?')) return;
    try {
      setBoard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          lists: prev.lists.filter((l) => l.id !== listId),
        };
      });
      await axios.put(`/api/lists/${listId}`, { isArchived: true });
      if (boardId) emitBoardChange(boardId, 'list_archive', { listId });
    } catch (err) {
      fetchBoard();
    }
  };

  // Add Card Quick Add
  const handleAddCard = async (e: React.FormEvent, listId: string) => {
    e.preventDefault();
    if (!newCardTitle.trim()) return;
    try {
      const res = await axios.post('/api/cards', {
        listId,
        title: newCardTitle,
      });

      setBoard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          lists: prev.lists.map((l) =>
            l.id === listId ? { ...l, cards: [...l.cards, res.data] } : l
          ),
        };
      });

      setNewCardTitle('');
      setAddingCardListId(null);

      if (boardId) emitBoardChange(boardId, 'card_add', { card: res.data });
    } catch (err) {
      alert('Error creating card');
    }
  };

  // Drag and Drop End Handler
  const onDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId, type } = result;

    if (!destination || !board) return;

    // Check if position unchanged
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    // --- REORDER LISTS ---
    if (type === 'column') {
      const reorderedLists = Array.from(board.lists);
      const [removed] = reorderedLists.splice(source.index, 1);
      reorderedLists.splice(destination.index, 0, removed);

      // Map positions starting from 1
      const updatedLists = reorderedLists.map((list, index) => ({
        ...list,
        position: index + 1,
      }));

      // Optimistic update
      setBoard({ ...board, lists: updatedLists });

      try {
        const payload = updatedLists.map((l) => ({ id: l.id, position: l.position }));
        await axios.post('/api/lists/reorder', { listOrders: payload });
        
        // Broadcast
        if (boardId) emitBoardChange(boardId, 'list_reorder', { lists: payload });
      } catch (err) {
        console.error('List reorder failed:', err);
        fetchBoard(); // Revert
      }
      return;
    }

    // --- REORDER CARDS ---
    const sourceListIndex = board.lists.findIndex((l) => l.id === source.droppableId);
    const destListIndex = board.lists.findIndex((l) => l.id === destination.droppableId);

    if (sourceListIndex === -1 || destListIndex === -1) return;

    const sourceList = board.lists[sourceListIndex];
    const destList = board.lists[destListIndex];

    const sourceCards = Array.from(sourceList.cards);
    const destCards = Array.from(destList.cards);

    // Moving in the same list
    if (source.droppableId === destination.droppableId) {
      const [removed] = sourceCards.splice(source.index, 1);
      sourceCards.splice(destination.index, 0, removed);

      const updatedCards = sourceCards.map((card, idx) => ({
        ...card,
        position: idx + 1,
      }));

      const newLists = board.lists.map((l) =>
        l.id === source.droppableId ? { ...l, cards: updatedCards } : l
      );

      // Optimistic update
      setBoard({ ...board, lists: newLists });

      try {
        const payload = updatedCards.map((c) => ({
          id: c.id,
          listId: source.droppableId,
          position: c.position,
        }));
        await axios.post('/api/cards/reorder', { cardOrders: payload });

        if (boardId) emitBoardChange(boardId, 'card_reorder', { cards: payload });
      } catch (err) {
        console.error(err);
        fetchBoard();
      }
    } else {
      // Moving between lists
      const [removed] = sourceCards.splice(source.index, 1);
      // Update the listId on the card object itself
      const updatedCard = { ...removed, listId: destination.droppableId };
      destCards.splice(destination.index, 0, updatedCard);

      const reorderedSourceCards = sourceCards.map((c, idx) => ({ ...c, position: idx + 1 }));
      const reorderedDestCards = destCards.map((c, idx) => ({ ...c, position: idx + 1 }));

      const newLists = board.lists.map((l) => {
        if (l.id === source.droppableId) {
          return { ...l, cards: reorderedSourceCards };
        }
        if (l.id === destination.droppableId) {
          return { ...l, cards: reorderedDestCards };
        }
        return l;
      });

      // Optimistic update
      setBoard({ ...board, lists: newLists });

      try {
        const payload = [
          ...reorderedSourceCards.map((c) => ({ id: c.id, listId: source.droppableId, position: c.position })),
          ...reorderedDestCards.map((c) => ({ id: c.id, listId: destination.droppableId, position: c.position })),
        ];
        await axios.post('/api/cards/reorder', { cardOrders: payload });
        
        // Log movement inside database activity
        await axios.put(`/api/cards/${draggableId}`, { listId: destination.droppableId });

        if (boardId) emitBoardChange(boardId, 'card_move', { cardId: draggableId, fromList: source.droppableId, toList: destination.droppableId, cards: payload });
      } catch (err) {
        console.error(err);
        fetchBoard();
      }
    }
  };

  const handleStarToggle = async () => {
    if (!board) return;
    const targetStar = !board.isStarred;
    try {
      setBoard({ ...board, isStarred: targetStar });
      await axios.put(`/api/boards/${board.id}`, { isStarred: targetStar });
      if (boardId) emitBoardChange(boardId, 'board_update', { isStarred: targetStar });
    } catch (err) {
      fetchBoard();
    }
  };

  const handleDeleteBoard = async () => {
    if (!board) return;
    if (!confirm('Are you sure you want to permanently delete this board? This action cannot be undone.')) return;
    try {
      await axios.delete(`/api/boards/${board.id}`);
      navigate('/');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete board');
    }
  };

  // Toggle Filters
  const handleToggleLabelFilter = (labelId: string) => {
    setFilterLabels((prev) =>
      prev.includes(labelId) ? prev.filter((id) => id !== labelId) : [...prev, labelId]
    );
  };

  const handleToggleMemberFilter = (memberId: string) => {
    setFilterMembers((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const resetFilters = () => {
    setFilterSearch('');
    setFilterLabels([]);
    setFilterMembers([]);
    setFilterDueDate('all');
  };

  // Card filter logic
  const getFilteredCardsForList = (cards: Card[]) => {
    return cards.filter((card) => {
      // 1. Title search filter
      if (filterSearch && !card.title.toLowerCase().includes(filterSearch.toLowerCase())) {
        return false;
      }

      // 2. Label filter (must match at least one of selected labels if selected)
      if (filterLabels.length > 0) {
        const hasMatchingLabel = card.labels.some((l) => filterLabels.includes(l.id));
        if (!hasMatchingLabel) return false;
      }

      // 3. Member filter
      if (filterMembers.length > 0) {
        const hasMatchingMember = card.members.some((m) => filterMembers.includes(m.id));
        if (!hasMatchingMember) return false;
      }

      // 4. Due Date filter
      if (filterDueDate !== 'all') {
        if (!card.dueDate) return false;
        const now = new Date();
        const due = new Date(card.dueDate);
        const diff = due.getTime() - now.getTime();
        const isOverdue = diff < 0 && !card.dueComplete;
        const isDueSoon = diff > 0 && diff < 24 * 60 * 60 * 1000 && !card.dueComplete; // 24 hours

        if (filterDueDate === 'overdue' && !isOverdue) return false;
        if (filterDueDate === 'due-soon' && !isDueSoon) return false;
        if (filterDueDate === 'completed' && !card.dueComplete) return false;
      }

      return true;
    });
  };

  // Count checklist completion
  const getChecklistStats = (checklists: Checklist[]) => {
    let totalItems = 0;
    let completedItems = 0;
    checklists.forEach((c) => {
      totalItems += c.items.length;
      completedItems += c.items.filter((i) => i.isCompleted).length;
    });
    return {
      total: totalItems,
      completed: completedItems,
      percent: totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0,
    };
  };

  if (loading) {
    return (
      <div className="min-h-screen flex justify-center items-center bg-slate-100">
        <Trello className="h-8 w-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!board) return null;

  return (
    <div
      style={{ backgroundColor: board.backgroundColor || '#0079bf' }}
      className="min-h-screen flex flex-col relative text-slate-800 font-sans select-none overflow-x-auto no-scrollbar"
    >
      {/* Dark overlay for boards to increase contrast */}
      <div className="absolute inset-0 bg-black/10 pointer-events-none" />

      {/* Top Header Navbar */}
      <header className="relative z-10 bg-black/35 backdrop-blur-md border-b border-white/10 px-6 py-2 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 text-white font-bold text-lg hover:opacity-85 transition-all">
            <Home className="h-5 w-5" />
            <span className="hidden sm:inline">Home</span>
          </Link>
          <div className="flex items-center gap-2 text-white font-bold text-xl border-l border-white/20 pl-4">
            <Trello className="h-5 w-5 text-blue-300" />
            <span>NexKan</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="h-8 w-8 rounded-full border border-white/20 object-cover"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm">
              {user?.name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      </header>

      {/* Board Secondary Header */}
      <div className="relative z-10 bg-black/15 backdrop-blur-sm px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4 flex-wrap">
          {/* Edit Board Title */}
          {isEditingBoardTitle ? (
            <input
              ref={boardTitleInputRef}
              type="text"
              value={editingBoardTitle}
              onChange={(e) => setEditingBoardTitle(e.target.value)}
              onBlur={handleSaveBoardTitle}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveBoardTitle()}
              className="bg-white border border-blue-500 rounded px-2 py-1 font-bold text-lg text-slate-800 outline-none max-w-[200px]"
              autoFocus
            />
          ) : (
            <h1
              onClick={() => setIsEditingBoardTitle(true)}
              className="text-white font-extrabold text-xl hover:bg-white/20 px-3 py-1 rounded-lg cursor-pointer transition-all truncate max-w-[250px]"
            >
              {board.title}
            </h1>
          )}

          {/* Star Button */}
          <button
            onClick={handleStarToggle}
            className={`p-2 rounded-lg transition-all active:scale-95 ${
              board.isStarred ? 'bg-amber-400/20 text-amber-300' : 'hover:bg-white/25 text-white/80 hover:text-white'
            }`}
          >
            <Star className={`h-5 w-5 ${board.isStarred ? 'fill-amber-300' : ''}`} />
          </button>

          {/* Visibility Badge */}
          <div className="flex items-center gap-1.5 bg-white/15 text-white/90 px-3 py-1.5 rounded-lg text-xs font-semibold">
            {board.visibility === 'PUBLIC' ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            <span>{board.visibility}</span>
          </div>

          {/* Member Avatars */}
          <div className="flex items-center border-l border-white/20 pl-4 gap-1">
            {board.workspace.members.map((m) => (
              <div
                key={m.id}
                title={`${m.user.name} (${m.role})`}
                className="h-8 w-8 rounded-full border border-black/10 bg-white/20 text-white flex items-center justify-center font-bold text-xs object-cover overflow-hidden"
              >
                {m.user.avatarUrl ? (
                  <img src={m.user.avatarUrl} alt={m.user.name} className="h-full w-full object-cover" />
                ) : (
                  m.user.name.substring(0, 1).toUpperCase()
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Board Operations & Filter Buttons */}
        <div className="flex items-center gap-3">
          {/* Filters Toggle Button */}
          <button
            onClick={() => setIsFilterOpen(!isFilterOpen)}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition-all ${
              isFilterOpen || filterLabels.length > 0 || filterMembers.length > 0 || filterSearch
                ? 'bg-blue-600 text-white'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            <Filter className="h-4 w-4" />
            <span>Filter</span>
            {(filterLabels.length > 0 || filterMembers.length > 0 || filterSearch) && (
              <span className="bg-white text-blue-700 h-4 min-w-4 px-1 rounded-full text-[10px] flex items-center justify-center font-bold">
                {filterLabels.length + filterMembers.length + (filterSearch ? 1 : 0)}
              </span>
            )}
          </button>

          {/* Settings / Delete */}
          {board.workspace.members.find((m) => m.user.id === user?.id)?.role === 'ADMIN' && (
            <button
              onClick={handleDeleteBoard}
              title="Delete Board"
              className="p-2 bg-red-600/30 hover:bg-red-600/40 text-red-200 hover:text-white rounded-lg transition-all active:scale-95"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Slide-out / Dropdown Filters Panel */}
      {isFilterOpen && (
        <div className="relative z-20 bg-white border-b border-slate-200 p-6 flex flex-wrap gap-8 justify-between shadow-lg animate-slide-up">
          <div className="flex flex-wrap gap-6 flex-1">
            {/* Search filter */}
            <div className="w-64">
              <span className="block text-slate-500 font-bold text-xs uppercase mb-2">Search Cards</span>
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Enter keywords..."
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg py-2 pl-9 pr-4 text-sm outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            {/* Label Filter */}
            <div>
              <span className="block text-slate-500 font-bold text-xs uppercase mb-2">Filter by Labels</span>
              <div className="flex flex-wrap gap-1.5 max-w-[320px]">
                {board.labels.map((lbl) => (
                  <button
                    key={lbl.id}
                    onClick={() => handleToggleLabelFilter(lbl.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all hover:brightness-95 ${
                      filterLabels.includes(lbl.id) ? 'ring-2 ring-black/40 ring-offset-1 scale-95' : 'opacity-70'
                    }`}
                    style={{
                      backgroundColor:
                        lbl.color === 'green'
                          ? '#22c55e'
                          : lbl.color === 'yellow'
                          ? '#eab308'
                          : lbl.color === 'orange'
                          ? '#f97316'
                          : lbl.color === 'red'
                          ? '#ef4444'
                          : lbl.color === 'purple'
                          ? '#a855f7'
                          : lbl.color === 'blue'
                          ? '#3b82f6'
                          : lbl.color === 'sky'
                          ? '#0ea5e9'
                          : lbl.color === 'lime'
                          ? '#84cc16'
                          : lbl.color === 'pink'
                          ? '#ec4899'
                          : '#1e293b',
                    }}
                  >
                    {lbl.name || lbl.color}
                  </button>
                ))}
              </div>
            </div>

            {/* Member Filter */}
            <div>
              <span className="block text-slate-500 font-bold text-xs uppercase mb-2">Filter by Members</span>
              <div className="flex gap-2">
                {board.workspace.members.map((m) => (
                  <button
                    key={`filt-${m.id}`}
                    onClick={() => handleToggleMemberFilter(m.user.id)}
                    className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                      filterMembers.includes(m.user.id)
                        ? 'ring-2 ring-blue-600 scale-95 opacity-100'
                        : 'opacity-60 hover:opacity-90'
                    }`}
                  >
                    {m.user.avatarUrl ? (
                      <img
                        src={m.user.avatarUrl}
                        alt={m.user.name}
                        className="h-full w-full rounded-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full rounded-full bg-slate-200 text-slate-700 flex items-center justify-center">
                        {m.user.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Due Date Filter */}
            <div>
              <span className="block text-slate-500 font-bold text-xs uppercase mb-2">Due Date</span>
              <select
                value={filterDueDate}
                onChange={(e) => setFilterDueDate(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm outline-none"
              >
                <option value="all">Any due date</option>
                <option value="overdue">Overdue</option>
                <option value="due-soon">Due in the next 24 hours</option>
                <option value="completed">Marked as complete</option>
              </select>
            </div>
          </div>

          <div className="flex items-end">
            <button
              onClick={resetFilters}
              className="text-blue-600 hover:text-blue-800 text-sm font-semibold hover:underline"
            >
              Clear Filters
            </button>
          </div>
        </div>
      )}

      {/* --- KANBAN BOARD DRAG WORKSPACE --- */}
      <div className="flex-1 px-6 py-6 flex items-start overflow-x-auto gap-4 relative z-0 h-[calc(100vh-120px)]">
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="board" type="column" direction="horizontal">
            {(provided) => (
              <div
                {...provided.droppableProps}
                ref={provided.innerRef}
                className="flex items-start gap-4 h-full"
              >
                {board.lists.map((list, index) => (
                  <Draggable key={list.id} draggableId={list.id} index={index}>
                    {(providedColumn) => (
                      <div
                        {...providedColumn.draggableProps}
                        ref={providedColumn.innerRef}
                        className="w-72 bg-[#f1f2f4] shrink-0 rounded-xl shadow-lg border border-slate-200/50 flex flex-col max-h-full transition-all"
                      >
                        {/* Column Header */}
                        <div
                          {...providedColumn.dragHandleProps}
                          className="p-3 flex items-center justify-between border-b border-slate-200/80 cursor-grab active:cursor-grabbing"
                        >
                          {editingListId === list.id ? (
                            <input
                              type="text"
                              value={editingListTitle}
                              onChange={(e) => setEditingListTitle(e.target.value)}
                              onBlur={() => handleSaveListTitle(list.id)}
                              onKeyDown={(e) => e.key === 'Enter' && handleSaveListTitle(list.id)}
                              className="bg-white border border-blue-500 rounded px-2 py-0.5 font-bold text-sm text-slate-800 outline-none flex-1 mr-2"
                              autoFocus
                            />
                          ) : (
                            <h3
                              onClick={() => handleStartEditingList(list)}
                              className="font-bold text-sm text-[#172b4d] px-2 py-0.5 rounded hover:bg-slate-200 cursor-pointer select-none truncate max-w-[190px]"
                            >
                              {list.title}
                            </h3>
                          )}

                          <button
                            onClick={() => handleArchiveList(list.id)}
                            className="p-1 hover:bg-slate-200 text-slate-500 hover:text-slate-700 rounded-lg transition-all"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Card List Droppable Container */}
                        <Droppable droppableId={list.id} type="card">
                          {(providedCards) => {
                            const filteredCards = getFilteredCardsForList(list.cards);
                            return (
                              <div
                                {...providedCards.droppableProps}
                                ref={providedCards.innerRef}
                                className="p-2 overflow-y-auto flex-1 space-y-2 min-h-[50px] no-scrollbar"
                              >
                                {filteredCards.map((card, cardIndex) => {
                                  const stats = getChecklistStats(card.checklists);
                                  return (
                                    <Draggable key={card.id} draggableId={card.id} index={cardIndex}>
                                      {(providedCard) => (
                                        <div
                                          {...providedCard.draggableProps}
                                          {...providedCard.dragHandleProps}
                                          ref={providedCard.innerRef}
                                          onClick={() => setSelectedCardId(card.id)}
                                          className="bg-white hover:bg-slate-50 rounded-xl shadow-sm border border-slate-200 p-3.5 space-y-2.5 cursor-pointer relative group transition-all hover:shadow-md hover:border-slate-300"
                                        >
                                          {/* Card Cover Color */}
                                          {card.coverColor && (
                                            <div
                                              className="h-3 -mx-3.5 -mt-3.5 rounded-t-xl"
                                              style={{
                                                backgroundColor:
                                                  card.coverColor === 'green'
                                                    ? '#22c55e'
                                                    : card.coverColor === 'yellow'
                                                    ? '#eab308'
                                                    : card.coverColor === 'orange'
                                                    ? '#f97316'
                                                    : card.coverColor === 'red'
                                                    ? '#ef4444'
                                                    : card.coverColor === 'purple'
                                                    ? '#a855f7'
                                                    : card.coverColor === 'blue'
                                                    ? '#3b82f6'
                                                    : '#0ea5e9',
                                              }}
                                            />
                                          )}

                                          {/* Card Labels */}
                                          {card.labels.length > 0 && (
                                            <div className="flex flex-wrap gap-1">
                                              {card.labels.map((lbl) => (
                                                <div
                                                  key={`lbl-${lbl.id}`}
                                                  className="h-2 w-8 rounded-full"
                                                  title={lbl.name || lbl.color}
                                                  style={{
                                                    backgroundColor:
                                                      lbl.color === 'green'
                                                        ? '#22c55e'
                                                        : lbl.color === 'yellow'
                                                        ? '#eab308'
                                                        : lbl.color === 'orange'
                                                        ? '#f97316'
                                                        : lbl.color === 'red'
                                                        ? '#ef4444'
                                                        : lbl.color === 'purple'
                                                        ? '#a855f7'
                                                        : lbl.color === 'blue'
                                                        ? '#3b82f6'
                                                        : lbl.color === 'sky'
                                                        ? '#0ea5e9'
                                                        : lbl.color === 'lime'
                                                        ? '#84cc16'
                                                        : lbl.color === 'pink'
                                                        ? '#ec4899'
                                                        : '#1e293b',
                                                  }}
                                                />
                                              ))}
                                            </div>
                                          )}

                                          {/* Card Title */}
                                          <h4 className="font-semibold text-slate-800 text-sm break-words line-clamp-3">
                                            {card.title}
                                          </h4>

                                          {/* Card Badges */}
                                          <div className="flex items-center justify-between text-slate-400 text-xs">
                                            <div className="flex items-center gap-2.5">
                                              {/* Due date badge */}
                                              {card.dueDate && (
                                                <div
                                                  className={`px-1.5 py-0.5 rounded flex items-center gap-1 font-bold text-[10px] ${
                                                    card.dueComplete
                                                      ? 'bg-green-100 text-green-700'
                                                      : new Date(card.dueDate).getTime() < Date.now()
                                                      ? 'bg-red-100 text-red-700'
                                                      : 'bg-slate-100 text-slate-600'
                                                  }`}
                                                >
                                                  {card.dueComplete && <CheckCircle2 className="h-3 w-3" />}
                                                  <span>
                                                    {new Date(card.dueDate).toLocaleDateString([], {
                                                      month: 'short',
                                                      day: 'numeric',
                                                    })}
                                                  </span>
                                                </div>
                                              )}

                                              {/* Checklist items badge */}
                                              {stats.total > 0 && (
                                                <div
                                                  className={`flex items-center gap-0.5 ${
                                                    stats.completed === stats.total ? 'text-green-600 font-bold' : ''
                                                  }`}
                                                  title="Checklist completion"
                                                >
                                                  <CheckSquare className="h-3.5 w-3.5" />
                                                  <span>
                                                    {stats.completed}/{stats.total}
                                                  </span>
                                                </div>
                                              )}

                                              {/* Attachments Badge */}
                                              {card.attachments.length > 0 && (
                                                <div className="flex items-center gap-0.5" title="Attachments">
                                                  <Paperclip className="h-3.5 w-3.5" />
                                                  <span>{card.attachments.length}</span>
                                                </div>
                                              )}

                                              {/* Comments Badge */}
                                              {card.comments.length > 0 && (
                                                <div className="flex items-center gap-0.5" title="Comments">
                                                  <MessageSquare className="h-3.5 w-3.5" />
                                                  <span>{card.comments.length}</span>
                                                </div>
                                              )}
                                            </div>

                                            {/* Assigned user avatars */}
                                            <div className="flex items-center -space-x-1.5 ml-auto">
                                              {card.members.map((m) => (
                                                <div
                                                  key={`card-mem-${m.id}`}
                                                  className="h-5.5 w-5.5 rounded-full border border-white text-white flex items-center justify-center font-extrabold text-[8px] object-cover overflow-hidden bg-slate-400"
                                                  title={m.name}
                                                >
                                                  {m.avatarUrl ? (
                                                    <img src={m.avatarUrl} alt={m.name} className="h-full w-full object-cover" />
                                                  ) : (
                                                    m.name.substring(0, 1).toUpperCase()
                                                  )}
                                                </div>
                                              ))}
                                            </div>
                                          </div>
                                        </div>
                                      )}
                                    </Draggable>
                                  );
                                })}
                                {providedCards.placeholder}

                                {/* Quick Add Card Section inside column */}
                                {addingCardListId === list.id ? (
                                  <form onSubmit={(e) => handleAddCard(e, list.id)} className="space-y-2 mt-2">
                                    <textarea
                                      value={newCardTitle}
                                      onChange={(e) => setNewCardTitle(e.target.value)}
                                      placeholder="Enter a title for this card..."
                                      className="w-full border border-blue-500 rounded-lg p-2 text-sm outline-none resize-none bg-white min-h-[50px] shadow-inner"
                                      autoFocus
                                      required
                                    />
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="submit"
                                        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg px-3 py-1.5 text-xs shadow-sm transition-all active:scale-95"
                                      >
                                        Add Card
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setAddingCardListId(null)}
                                        className="p-1 hover:bg-slate-200 rounded text-slate-500 transition-all"
                                      >
                                        <X className="h-4 w-4" />
                                      </button>
                                    </div>
                                  </form>
                                ) : (
                                  <button
                                    onClick={() => setAddingCardListId(list.id)}
                                    className="w-full py-2 hover:bg-slate-200/80 rounded-lg flex items-center justify-center gap-1.5 transition-all text-slate-500 hover:text-slate-700 font-semibold text-xs mt-1 active:scale-98"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    <span>Add a card</span>
                                  </button>
                                )}
                              </div>
                            );
                          }}
                        </Droppable>
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}

                {/* Quick Add List Column at end of board */}
                {isAddingList ? (
                  <div className="w-72 bg-[#f1f2f4] rounded-xl shadow-lg border border-slate-200 p-3 space-y-2 shrink-0">
                    <form onSubmit={handleAddList} className="space-y-2">
                      <input
                        type="text"
                        value={newListTitle}
                        onChange={(e) => setNewListTitle(e.target.value)}
                        placeholder="Enter list title..."
                        className="w-full border border-blue-500 rounded-lg p-2 text-sm outline-none bg-white shadow-inner"
                        autoFocus
                        required
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg px-3 py-1.5 text-xs shadow-sm transition-all active:scale-95"
                        >
                          Add List
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsAddingList(false)}
                          className="p-1 hover:bg-slate-200 rounded text-slate-500 transition-all"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <button
                    onClick={() => setIsAddingList(true)}
                    className="w-72 h-12 rounded-xl bg-white/15 hover:bg-white/25 border border-dashed border-white/30 text-white hover:text-white shrink-0 flex items-center justify-center gap-1.5 transition-all font-semibold text-sm active:scale-95 shadow-lg backdrop-blur-sm"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add another list</span>
                  </button>
                )}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      </div>

      {/* --- CARD DETAIL MODAL --- */}
      {selectedCardId && (
        <CardDetailModal
          cardId={selectedCardId}
          boardLabels={board.labels}
          boardMembers={board.workspace.members.map((m) => m.user)}
          onClose={() => {
            setSelectedCardId(null);
            fetchBoard(); // Refresh board state when closing card modal (saves, edits, checklist completions)
          }}
          onCardUpdated={() => {
            fetchBoard();
            // Emit socket updates
            if (boardId) emitBoardChange(boardId, 'card_update', { cardId: selectedCardId });
          }}
        />
      )}
    </div>
  );
};
