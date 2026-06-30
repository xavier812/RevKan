import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import Markdown from 'react-markdown';
import { useAuth } from '../context/AuthContext';
import {
  X,
  CreditCard,
  User,
  Tag,
  CheckSquare,
  Calendar,
  Paperclip,
  BookOpen,
  MessageSquare,
  Clock,
  Trash2,
  Plus,
  Eye,
  Edit2,
  File,
  CheckCircle2,
  Smile,
  ChevronDown
} from 'lucide-react';

interface UserDetail {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

interface ChecklistItem {
  id: string;
  title: string;
  isCompleted: boolean;
}

interface Checklist {
  id: string;
  title: string;
  items: ChecklistItem[];
}

interface Comment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
  user: UserDetail;
}

interface Attachment {
  id: string;
  name: string;
  url: string;
  fileType: string;
  size: number;
  createdAt: string;
}

interface ActivityLog {
  id: string;
  action: string;
  details?: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    avatarUrl?: string;
  };
}

interface CardDetails {
  id: string;
  listId: string;
  title: string;
  description?: string;
  dueDate?: string;
  dueComplete: boolean;
  coverColor?: string;
  coverImage?: string;
  isArchived: boolean;
  labels: Array<{ id: string; name: string; color: string }>;
  members: UserDetail[];
  checklists: Checklist[];
  comments: Comment[];
  attachments: Attachment[];
  activityLogs: ActivityLog[];
}

interface CardDetailModalProps {
  cardId: string;
  boardLabels: Array<{ id: string; name: string; color: string }>;
  boardMembers: UserDetail[];
  onClose: () => void;
  onCardUpdated: () => void;
}

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  cardId,
  boardLabels,
  boardMembers,
  onClose,
  onCardUpdated,
}) => {
  const { user } = useAuth();
  const [card, setCard] = useState<CardDetails | null>(null);
  const [loading, setLoading] = useState(true);

  // Editing states
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [editDesc, setEditDesc] = useState('');

  // Comment state
  const [commentText, setCommentText] = useState('');

  // Dropdown menus states
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null); // members, labels, checklist, dates, cover

  // Checklist adding items state
  const [addingItemChecklistId, setAddingItemChecklistId] = useState<string | null>(null);
  const [newChecklistItemTitle, setNewChecklistItemTitle] = useState('');
  const [newChecklistTitle, setNewChecklistTitle] = useState('');

  // Due Date form state
  const [selectedDate, setSelectedDate] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchCardDetails = async () => {
    try {
      const res = await axios.get(`/api/cards/${cardId}`);
      setCard(res.data);
      setEditTitle(res.data.title);
      setEditDesc(res.data.description || '');
      if (res.data.dueDate) {
        // Format to YYYY-MM-DD
        setSelectedDate(res.data.dueDate.substring(0, 10));
      }
    } catch (err) {
      console.error('Error fetching card details:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCardDetails();
  }, [cardId]);

  const handleUpdateTitle = async () => {
    if (!editTitle.trim() || !card) return;
    setIsEditingTitle(false);
    try {
      await axios.put(`/api/cards/${card.id}`, { title: editTitle });
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateDesc = async () => {
    if (!card) return;
    setIsEditingDesc(false);
    try {
      await axios.put(`/api/cards/${card.id}`, { description: editDesc });
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleDueComplete = async () => {
    if (!card) return;
    try {
      await axios.put(`/api/cards/${card.id}`, { dueComplete: !card.dueComplete });
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateDueDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!card) return;
    try {
      await axios.put(`/api/cards/${card.id}`, { dueDate: selectedDate || null });
      setActiveDropdown(null);
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSetCover = async (color: string | null) => {
    if (!card) return;
    try {
      await axios.put(`/api/cards/${card.id}`, { coverColor: color });
      setActiveDropdown(null);
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  // --- LABEL ACTIONS ---
  const handleToggleLabel = async (labelId: string) => {
    if (!card) return;
    const hasLabel = card.labels.some((l) => l.id === labelId);
    try {
      if (hasLabel) {
        await axios.delete(`/api/cards/${card.id}/labels/${labelId}`);
      } else {
        await axios.post(`/api/cards/${card.id}/labels`, { labelId });
      }
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  // --- MEMBER ACTIONS ---
  const handleToggleMember = async (memberId: string) => {
    if (!card) return;
    const isAssigned = card.members.some((m) => m.id === memberId);
    try {
      if (isAssigned) {
        await axios.delete(`/api/cards/${card.id}/members/${memberId}`);
      } else {
        await axios.post(`/api/cards/${card.id}/members`, { memberId });
      }
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  // --- CHECKLIST ACTIONS ---
  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChecklistTitle.trim() || !card) return;
    try {
      await axios.post(`/api/cards/${card.id}/checklists`, { title: newChecklistTitle });
      setNewChecklistTitle('');
      setActiveDropdown(null);
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteChecklist = async (checklistId: string) => {
    if (!confirm('Are you sure you want to delete this checklist?')) return;
    try {
      await axios.delete(`/api/cards/${cardId}/checklists/${checklistId}`);
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddChecklistItem = async (e: React.FormEvent, checklistId: string) => {
    e.preventDefault();
    if (!newChecklistItemTitle.trim()) return;
    try {
      await axios.post(`/api/cards/${cardId}/checklists/${checklistId}/items`, {
        title: newChecklistItemTitle,
      });
      setNewChecklistItemTitle('');
      setAddingItemChecklistId(null);
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleItemComplete = async (checklistId: string, itemId: string, currentStatus: boolean) => {
    try {
      await axios.put(`/api/cards/${cardId}/checklists/${checklistId}/items/${itemId}`, {
        isCompleted: !currentStatus,
      });
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteChecklistItem = async (checklistId: string, itemId: string) => {
    try {
      await axios.delete(`/api/cards/${cardId}/checklists/${checklistId}/items/${itemId}`);
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  // --- COMMENT ACTIONS ---
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !card) return;
    try {
      await axios.post(`/api/cards/${card.id}/comments`, { text: commentText });
      setCommentText('');
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!confirm('Delete comment?')) return;
    try {
      await axios.delete(`/api/cards/${cardId}/comments/${commentId}`);
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  // --- FILE ATTACHMENT ACTIONS ---
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !card) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      setLoading(true);
      await axios.post(`/api/cards/${card.id}/attachments`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      alert('Error uploading file');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    if (!confirm('Are you sure you want to remove this attachment?')) return;
    try {
      await axios.delete(`/api/cards/${cardId}/attachments/${attachmentId}`);
      onCardUpdated();
      fetchCardDetails();
    } catch (err) {
      console.error(err);
    }
  };

  // --- ARCHIVE & DELETE CARD ---
  const handleArchiveCard = async () => {
    if (!card) return;
    try {
      await axios.put(`/api/cards/${card.id}`, { isArchived: true });
      onCardUpdated();
      onClose();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 animate-fade-in">
        <div className="bg-white rounded-xl p-8 max-w-sm flex items-center justify-center gap-3">
          <Clock className="h-6 w-6 text-blue-600 animate-spin" />
          <span className="font-semibold text-slate-600">Loading details...</span>
        </div>
      </div>
    );
  }

  if (!card) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-start overflow-y-auto z-50 p-4 animate-fade-in">
      <div className="bg-[#f4f5f7] rounded-xl shadow-2xl w-full max-w-3xl my-8 relative overflow-hidden flex flex-col min-h-[500px]">
        {/* Cover Header */}
        {card.coverColor && (
          <div
            className="h-28 -mx-6 -mt-6 mb-6 flex items-end justify-end p-4 transition-all"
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

        {/* Modal Close */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 bg-slate-200 hover:bg-slate-300 active:scale-95 rounded-full text-slate-600 hover:text-slate-900 transition-all z-20"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Main Content Body */}
        <div className="p-6 md:p-8 flex flex-col md:flex-row gap-8">
          
          {/* LEFT CONTENT AREA */}
          <div className="flex-1 space-y-6">
            
            {/* Card Title Header */}
            <div className="flex items-start gap-3">
              <CreditCard className="h-5 w-5 text-slate-500 mt-1 shrink-0" />
              <div className="flex-1">
                {isEditingTitle ? (
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onBlur={handleUpdateTitle}
                    onKeyDown={(e) => e.key === 'Enter' && handleUpdateTitle()}
                    className="w-full bg-white border border-blue-500 rounded-lg p-2 font-bold text-lg text-slate-800 outline-none"
                    autoFocus
                  />
                ) : (
                  <h2
                    onClick={() => setIsEditingTitle(true)}
                    className="font-bold text-xl text-slate-800 hover:bg-slate-200/50 px-2 py-1 rounded cursor-pointer transition-all"
                  >
                    {card.title}
                  </h2>
                )}
                <span className="text-xs text-slate-400 block px-2">in list column</span>
              </div>
            </div>

            {/* Labels & Members Display row */}
            <div className="flex flex-wrap gap-6 pl-8">
              {/* Members */}
              {card.members.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Members</h4>
                  <div className="flex flex-wrap gap-1">
                    {card.members.map((m) => (
                      <div
                        key={`m-${m.id}`}
                        title={m.name}
                        className="h-8 w-8 rounded-full border border-slate-200 bg-slate-300 text-slate-800 flex items-center justify-center font-bold text-xs"
                      >
                        {m.avatarUrl ? (
                          <img src={m.avatarUrl} alt={m.name} className="h-full w-full rounded-full object-cover" />
                        ) : (
                          m.name.substring(0, 1).toUpperCase()
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Labels */}
              {card.labels.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Labels</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {card.labels.map((lbl) => (
                      <span
                        key={`lbl-${lbl.id}`}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-white shadow-sm"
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
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Due Date Indicator */}
              {card.dueDate && (
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Due Date</h4>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={card.dueComplete}
                      onChange={handleToggleDueComplete}
                      className="h-4.5 w-4.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <div className="flex items-center gap-1.5 bg-slate-200/80 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-700">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>{new Date(card.dueDate).toLocaleDateString([], { dateStyle: 'medium' })}</span>
                      {card.dueComplete ? (
                        <span className="bg-green-500 text-white text-[9px] px-1 rounded">COMPLETE</span>
                      ) : new Date(card.dueDate).getTime() < Date.now() ? (
                        <span className="bg-red-500 text-white text-[9px] px-1 rounded">OVERDUE</span>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Description (Markdown editor) */}
            <div className="space-y-3 pl-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                  <BookOpen className="h-4 w-4 text-slate-500" />
                  <h3>Description</h3>
                </div>
                {!isEditingDesc && (
                  <button
                    onClick={() => setIsEditingDesc(true)}
                    className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold px-2.5 py-1 rounded text-xs transition-all flex items-center gap-1"
                  >
                    <Edit2 className="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                )}
              </div>

              {isEditingDesc ? (
                <div className="space-y-2">
                  <textarea
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    placeholder="Add a more detailed description (Markdown supported)..."
                    rows={4}
                    className="w-full border border-blue-500 rounded-lg p-3 text-sm outline-none resize-none bg-white font-sans"
                    autoFocus
                  />
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleUpdateDesc}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg px-3.5 py-2 text-xs transition-all active:scale-95"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setIsEditingDesc(false)}
                      className="hover:bg-slate-200 text-slate-600 font-semibold px-3 py-2 rounded-lg text-xs transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-100/50 rounded-xl p-3.5 text-sm prose prose-slate max-w-none text-slate-600 min-h-[40px] border border-slate-200/40">
                  {card.description ? (
                    <Markdown>{card.description}</Markdown>
                  ) : (
                    <span className="italic text-slate-400">No description provided yet. Click edit to add details.</span>
                  )}
                </div>
              )}
            </div>

            {/* Checklists Section */}
            {card.checklists.map((chk) => {
              const totalItems = chk.items.length;
              const completedItems = chk.items.filter((i) => i.isCompleted).length;
              const percent = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

              return (
                <div key={chk.id} className="space-y-3 pl-8">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                      <CheckSquare className="h-4.5 w-4.5 text-slate-500" />
                      <h3>{chk.title}</h3>
                    </div>
                    <button
                      onClick={() => handleDeleteChecklist(chk.id)}
                      className="hover:bg-red-50 text-red-600 font-semibold px-2 py-1 rounded text-xs transition-all"
                    >
                      Delete
                    </button>
                  </div>

                  {/* Progress bar */}
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-500 font-semibold w-8">{percent}%</span>
                    <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-green-500 transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>

                  {/* Checklist items list */}
                  <div className="space-y-1">
                    {chk.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between group hover:bg-slate-100 px-2 py-1 rounded-lg transition-all"
                      >
                        <div className="flex items-center gap-3 flex-1">
                          <input
                            type="checkbox"
                            checked={item.isCompleted}
                            onChange={() => handleToggleItemComplete(chk.id, item.id, item.isCompleted)}
                            className="h-4 w-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                          <span
                            className={`text-sm ${
                              item.isCompleted ? 'line-through text-slate-400' : 'text-slate-700'
                            }`}
                          >
                            {item.title}
                          </span>
                        </div>
                        <button
                          onClick={() => handleDeleteChecklistItem(chk.id, item.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-200 rounded text-slate-400 hover:text-red-600 transition-all"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add Checklist Item */}
                  {addingItemChecklistId === chk.id ? (
                    <form onSubmit={(e) => handleAddChecklistItem(e, chk.id)} className="space-y-2 mt-2">
                      <input
                        type="text"
                        value={newChecklistItemTitle}
                        onChange={(e) => setNewChecklistItemTitle(e.target.value)}
                        placeholder="Add an item..."
                        className="w-full border border-blue-500 rounded-lg p-2 text-sm outline-none bg-white"
                        autoFocus
                        required
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg px-3 py-1.5 text-xs shadow-sm transition-all"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddingItemChecklistId(null)}
                          className="p-1 hover:bg-slate-200 rounded text-slate-500 transition-all"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      onClick={() => setAddingItemChecklistId(chk.id)}
                      className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold px-3 py-1.5 rounded-lg text-xs transition-all flex items-center gap-1 active:scale-95"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add an item</span>
                    </button>
                  )}
                </div>
              );
            })}

            {/* Attachments Section */}
            {card.attachments.length > 0 && (
              <div className="space-y-3 pl-8">
                <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                  <Paperclip className="h-4.5 w-4.5 text-slate-500" />
                  <h3>Attachments</h3>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {card.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between border border-slate-200 rounded-xl p-3 bg-white shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-blue-100 rounded-lg text-blue-700 flex items-center justify-center">
                          <File className="h-5 w-5" />
                        </div>
                        <div>
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-sm text-slate-700 hover:text-blue-600 hover:underline block max-w-[200px] truncate"
                          >
                            {att.name}
                          </a>
                          <span className="text-xs text-slate-400 block">
                            {Math.round(att.size / 1024)} KB • {new Date(att.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => handleDeleteAttachment(att.id)}
                        className="p-1 hover:bg-red-50 text-red-600 rounded-lg transition-all active:scale-95"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Add Comments input */}
            <div className="space-y-3 pl-8">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                <MessageSquare className="h-4.5 w-4.5 text-slate-500" />
                <h3>Add Comment</h3>
              </div>
              <form onSubmit={handleAddComment} className="space-y-2">
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  rows={2}
                  className="w-full border border-slate-200 focus:border-blue-500 rounded-lg p-3 text-sm outline-none resize-none bg-white shadow-sm"
                  required
                />
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg px-4 py-2 text-xs shadow-sm transition-all active:scale-95"
                >
                  Comment
                </button>
              </form>
            </div>

            {/* Comments Feed list */}
            {card.comments.length > 0 && (
              <div className="space-y-4 pl-8">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Comments Feed</h4>
                <div className="space-y-3">
                  {card.comments.map((comm) => (
                    <div key={comm.id} className="flex gap-3 bg-white p-3 rounded-xl border border-slate-200/80 shadow-sm">
                      <div className="h-8 w-8 rounded-full bg-slate-300 flex items-center justify-center font-bold text-xs shrink-0">
                        {comm.user.avatarUrl ? (
                          <img src={comm.user.avatarUrl} alt={comm.user.name} className="h-full w-full rounded-full object-cover" />
                        ) : (
                          comm.user.name.substring(0, 1).toUpperCase()
                        )}
                      </div>
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-xs text-slate-700">{comm.user.name}</span>
                          <span className="text-[10px] text-slate-400">{new Date(comm.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="text-sm text-slate-600 break-words">{comm.text}</p>
                        {comm.userId === user?.id && (
                          <button
                            onClick={() => handleDeleteComment(comm.id)}
                            className="text-[10px] text-red-500 hover:underline pt-1 block"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Activity Logs */}
            {card.activityLogs.length > 0 && (
              <div className="space-y-3 pl-8">
                <div className="flex items-center gap-2 font-bold text-sm text-slate-800 border-t border-slate-200 pt-6">
                  <Clock className="h-4.5 w-4.5 text-slate-500" />
                  <h3>Activity Feed</h3>
                </div>

                <div className="space-y-2.5 max-h-48 overflow-y-auto pr-2 no-scrollbar">
                  {card.activityLogs.map((log) => (
                    <div key={log.id} className="flex gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">{log.user?.name}</span>
                      <span>{log.action}</span>
                      {log.details && <span className="italic text-slate-400">({log.details})</span>}
                      <span className="text-[10px] text-slate-300 ml-auto">{new Date(log.createdAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>

          {/* RIGHT ACTION SIDEBAR */}
          <div className="w-full md:w-48 shrink-0 space-y-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Add to Card</h3>
            
            <div className="flex flex-col gap-2">
              {/* Members Popover toggle */}
              <div className="relative">
                <button
                  onClick={() => setActiveDropdown(activeDropdown === 'members' ? null : 'members')}
                  className="w-full bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 font-semibold rounded-lg px-3 py-2 text-xs text-left flex items-center gap-2 transition-all active:scale-95"
                >
                  <User className="h-4 w-4" />
                  <span>Members</span>
                </button>
                {activeDropdown === 'members' && (
                  <div className="absolute right-0 top-10 bg-white border border-slate-200 rounded-xl p-3 shadow-xl z-30 w-56 animate-slide-up space-y-2">
                    <h4 className="font-bold text-xs text-slate-400 uppercase border-b pb-1.5 mb-2">Assign Board Members</h4>
                    <div className="space-y-1 max-h-48 overflow-y-auto no-scrollbar">
                      {boardMembers.map((m) => {
                        const isAssigned = card.members.some((cm) => cm.id === m.id);
                        return (
                          <button
                            key={m.id}
                            onClick={() => handleToggleMember(m.id)}
                            className="w-full hover:bg-slate-100 rounded-lg p-1.5 flex items-center justify-between text-left text-xs font-medium text-slate-600 transition-all"
                          >
                            <span>{m.name}</span>
                            {isAssigned && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Labels Popover toggle */}
              <div className="relative">
                <button
                  onClick={() => setActiveDropdown(activeDropdown === 'labels' ? null : 'labels')}
                  className="w-full bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 font-semibold rounded-lg px-3 py-2 text-xs text-left flex items-center gap-2 transition-all active:scale-95"
                >
                  <Tag className="h-4 w-4" />
                  <span>Labels</span>
                </button>
                {activeDropdown === 'labels' && (
                  <div className="absolute right-0 top-10 bg-white border border-slate-200 rounded-xl p-3 shadow-xl z-30 w-56 animate-slide-up space-y-2">
                    <h4 className="font-bold text-xs text-slate-400 uppercase border-b pb-1.5 mb-2">Card Labels</h4>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto no-scrollbar">
                      {boardLabels.map((lbl) => {
                        const isSelected = card.labels.some((cl) => cl.id === lbl.id);
                        return (
                          <button
                            key={lbl.id}
                            onClick={() => handleToggleLabel(lbl.id)}
                            className="w-full rounded-lg p-2 text-white font-bold text-xs text-left flex items-center justify-between hover:brightness-95 transition-all shadow-sm"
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
                            <span>{lbl.name || lbl.color}</span>
                            {isSelected && <CheckCircle2 className="h-4 w-4 text-white" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Checklist Popover toggle */}
              <div className="relative">
                <button
                  onClick={() => setActiveDropdown(activeDropdown === 'checklist' ? null : 'checklist')}
                  className="w-full bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 font-semibold rounded-lg px-3 py-2 text-xs text-left flex items-center gap-2 transition-all active:scale-95"
                >
                  <CheckSquare className="h-4 w-4" />
                  <span>Checklist</span>
                </button>
                {activeDropdown === 'checklist' && (
                  <div className="absolute right-0 top-10 bg-white border border-slate-200 rounded-xl p-3 shadow-xl z-30 w-56 animate-slide-up space-y-2">
                    <h4 className="font-bold text-xs text-slate-400 uppercase border-b pb-1.5 mb-2">Create Checklist</h4>
                    <form onSubmit={handleAddChecklist} className="space-y-2">
                      <input
                        type="text"
                        placeholder="Checklist title..."
                        value={newChecklistTitle}
                        onChange={(e) => setNewChecklistTitle(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg p-2 text-xs outline-none"
                        required
                      />
                      <button
                        type="submit"
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 text-xs shadow-sm transition-all"
                      >
                        Create
                      </button>
                    </form>
                  </div>
                )}
              </div>

              {/* Dates Popover toggle */}
              <div className="relative">
                <button
                  onClick={() => setActiveDropdown(activeDropdown === 'dates' ? null : 'dates')}
                  className="w-full bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 font-semibold rounded-lg px-3 py-2 text-xs text-left flex items-center gap-2 transition-all active:scale-95"
                >
                  <Calendar className="h-4 w-4" />
                  <span>Dates</span>
                </button>
                {activeDropdown === 'dates' && (
                  <div className="absolute right-0 top-10 bg-white border border-slate-200 rounded-xl p-3 shadow-xl z-30 w-56 animate-slide-up space-y-2">
                    <h4 className="font-bold text-xs text-slate-400 uppercase border-b pb-1.5 mb-2">Due Date</h4>
                    <form onSubmit={handleUpdateDueDate} className="space-y-2">
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg p-2 text-xs outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 text-xs shadow-sm transition-all"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await axios.put(`/api/cards/${card.id}`, { dueDate: null });
                            setSelectedDate('');
                            setActiveDropdown(null);
                            onCardUpdated();
                            fetchCardDetails();
                          }}
                          className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-lg py-2 text-xs transition-all"
                        >
                          Remove
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>

              {/* Cover Popover toggle */}
              <div className="relative">
                <button
                  onClick={() => setActiveDropdown(activeDropdown === 'cover' ? null : 'cover')}
                  className="w-full bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 font-semibold rounded-lg px-3 py-2 text-xs text-left flex items-center gap-2 transition-all active:scale-95"
                >
                  <Eye className="h-4 w-4" />
                  <span>Cover</span>
                </button>
                {activeDropdown === 'cover' && (
                  <div className="absolute right-0 top-10 bg-white border border-slate-200 rounded-xl p-3 shadow-xl z-30 w-56 animate-slide-up space-y-2">
                    <h4 className="font-bold text-xs text-slate-400 uppercase border-b pb-1.5 mb-2">Select Cover Color</h4>
                    <div className="grid grid-cols-3 gap-1.5">
                      {['green', 'yellow', 'orange', 'red', 'purple', 'blue', 'sky'].map((color) => (
                        <button
                          key={color}
                          onClick={() => handleSetCover(color)}
                          className="h-8 rounded-lg border border-black/10 transition-all hover:scale-95 active:scale-90"
                          style={{
                            backgroundColor:
                              color === 'green'
                                ? '#22c55e'
                                : color === 'yellow'
                                ? '#eab308'
                                : color === 'orange'
                                ? '#f97316'
                                : color === 'red'
                                ? '#ef4444'
                                : color === 'purple'
                                ? '#a855f7'
                                : color === 'blue'
                                ? '#3b82f6'
                                : '#0ea5e9',
                          }}
                        />
                      ))}
                      <button
                        onClick={() => handleSetCover(null)}
                        className="col-span-3 text-[10px] bg-slate-100 hover:bg-slate-200 font-semibold rounded-lg py-1.5 transition-all text-slate-600"
                      >
                        Remove Cover
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Attachment Button */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 font-semibold rounded-lg px-3 py-2 text-xs text-left flex items-center gap-2 transition-all active:scale-95"
              >
                <Paperclip className="h-4 w-4" />
                <span>Attachment</span>
              </button>
            </div>

            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider pt-4">Actions</h3>
            
            <div className="flex flex-col gap-2">
              <button
                onClick={handleArchiveCard}
                className="w-full bg-slate-200/80 hover:bg-slate-300/80 hover:text-red-700 font-semibold rounded-lg px-3 py-2 text-xs text-left flex items-center gap-2 transition-all active:scale-95"
              >
                <Trash2 className="h-4 w-4" />
                <span>Archive Card</span>
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
