import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Trello,
  Plus,
  Star,
  Users,
  Layout,
  Settings,
  LogOut,
  Globe,
  Lock,
  ChevronDown,
  Trash2,
  UserPlus,
  FolderKanban
} from 'lucide-react';

interface Workspace {
  id: string;
  name: string;
  description?: string;
  myRole: 'ADMIN' | 'MEMBER';
  members: Array<{
    id: string;
    role: string;
    user: { id: string; name: string; email: string; avatarUrl?: string };
  }>;
  boards: Array<{
    id: string;
    title: string;
    backgroundColor?: string;
    backgroundImage?: string;
    isStarred: boolean;
    visibility: string;
  }>;
}

export const Dashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals visibility
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false);
  const [isBoardModalOpen, setIsBoardModalOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);

  // Form Fields
  const [wsName, setWsName] = useState('');
  const [wsDesc, setWsDesc] = useState('');
  const [activeWsId, setActiveWsId] = useState<string>(''); // For board creation & invite

  const [boardTitle, setBoardTitle] = useState('');
  const [boardBg, setBoardBg] = useState('#0079bf');
  const [boardVisibility, setBoardVisibility] = useState('WORKSPACE');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('MEMBER');
  
  // Search query
  const [searchQuery, setSearchQuery] = useState('');

  const boardBgs = [
    { value: '#0079bf', label: 'Trello Blue' },
    { value: '#51e898', label: 'Green' },
    { value: '#f2d600', label: 'Yellow' },
    { value: '#ff9f1a', label: 'Orange' },
    { value: '#eb5a46', label: 'Red' },
    { value: '#c377e0', label: 'Purple' },
    { value: '#00c2e0', label: 'Sky' },
    { value: '#344563', label: 'Slate' }
  ];

  const fetchWorkspaces = async () => {
    try {
      const res = await axios.get('/api/workspaces');
      setWorkspaces(res.data);
      if (res.data.length > 0 && !activeWsId) {
        setActiveWsId(res.data[0].id);
      }
    } catch (err) {
      console.error('Failed to load workspaces:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkspaces();
  }, []);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wsName) return;
    try {
      const res = await axios.post('/api/workspaces', { name: wsName, description: wsDesc });
      setWorkspaces((prev) => [...prev, { ...res.data, myRole: 'ADMIN', boards: [] }]);
      setWsName('');
      setWsDesc('');
      setIsWorkspaceModalOpen(false);
    } catch (err) {
      alert('Error creating workspace');
    }
  };

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boardTitle || !activeWsId) return;
    try {
      const res = await axios.post('/api/boards', {
        workspaceId: activeWsId,
        title: boardTitle,
        backgroundColor: boardBg,
        visibility: boardVisibility,
      });

      // Navigate directly to the new board
      navigate(`/boards/${res.data.id}`);
    } catch (err) {
      alert('Error creating board');
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail || !activeWsId) return;
    try {
      await axios.post(`/api/workspaces/${activeWsId}/members`, {
        email: inviteEmail,
        role: inviteRole,
      });
      alert('Member invited successfully!');
      setInviteEmail('');
      setIsInviteModalOpen(false);
      fetchWorkspaces();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Error inviting member. Ensure they are registered first.');
    }
  };

  const toggleStarBoard = async (boardId: string, currentStarred: boolean) => {
    try {
      await axios.put(`/api/boards/${boardId}`, { isStarred: !currentStarred });
      fetchWorkspaces();
    } catch (err) {
      console.error('Error starring board:', err);
    }
  };

  // Filter boards according to search query
  const getFilteredBoards = (workspace: Workspace) => {
    return workspace.boards.filter((b) =>
      b.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  // Starred boards across all workspaces
  const starredBoards = workspaces.flatMap((ws) =>
    ws.boards
      .filter((b) => b.isStarred && b.title.toLowerCase().includes(searchQuery.toLowerCase()))
      .map((b) => ({ ...b, workspaceName: ws.name }))
  );

  if (loading) {
    return (
      <div className="min-h-screen flex justify-center items-center bg-slate-50">
        <div className="flex flex-col items-center gap-2">
          <Trello className="h-10 w-10 text-blue-600 animate-spin" />
          <span className="text-slate-600 font-semibold text-sm">Loading Workspaces...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800 font-sans">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 font-bold text-xl text-blue-600">
            <Trello className="h-6 w-6" />
            <span>NexKan</span>
          </div>

          <div className="hidden md:flex items-center gap-2">
            <button
              onClick={() => {
                if (workspaces.length > 0) {
                  setActiveWsId(workspaces[0].id);
                  setIsBoardModalOpen(true);
                } else {
                  setIsWorkspaceModalOpen(true);
                }
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-1 transition-all shadow-sm active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>Create</span>
            </button>
          </div>
        </div>

        {/* Global Search & Profile */}
        <div className="flex items-center gap-4">
          <input
            type="text"
            placeholder="Search boards..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-slate-100 hover:bg-slate-200 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-lg px-4 py-1.5 text-sm outline-none transition-all w-48 sm:w-64"
          />

          <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
            <div className="flex items-center gap-2">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="h-8 w-8 rounded-full border border-slate-200 object-cover"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm">
                  {user?.name.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="hidden sm:inline text-sm font-semibold text-slate-700">{user?.name}</span>
            </div>

            <button
              onClick={logout}
              title="Logout"
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-700 transition-all active:scale-95"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-8 flex gap-8">
        {/* Sidebar Nav */}
        <aside className="w-64 shrink-0 hidden lg:block space-y-6">
          <div className="space-y-1">
            <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg bg-blue-50 text-blue-700 font-semibold text-sm">
              <Layout className="h-4 w-4" />
              <span>Boards</span>
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between px-3 mb-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Workspaces</span>
              <button
                onClick={() => setIsWorkspaceModalOpen(true)}
                className="p-1 hover:bg-slate-200 rounded text-slate-600 transition-all"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {workspaces.length === 0 ? (
              <p className="px-3 text-xs text-slate-500 italic">No workspaces created yet.</p>
            ) : (
              <div className="space-y-1">
                {workspaces.map((ws) => (
                  <div key={ws.id} className="group flex items-center justify-between px-3 py-1.5 rounded-lg hover:bg-slate-100 text-sm text-slate-600 hover:text-slate-900 transition-all">
                    <span className="font-medium truncate max-w-[140px]">{ws.name}</span>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                      <button
                        title="Invite Members"
                        onClick={() => {
                          setActiveWsId(ws.id);
                          setIsInviteModalOpen(true);
                        }}
                        className="p-1 hover:bg-slate-200 rounded text-slate-500 hover:text-slate-700"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Boards Grid Content Area */}
        <main className="flex-1 space-y-8 animate-slide-up">
          {/* Starred Boards Section */}
          {starredBoards.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-slate-800 font-bold text-lg">
                <Star className="h-5 w-5 text-amber-400 fill-amber-400" />
                <h2>Starred Boards</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {starredBoards.map((board) => (
                  <div
                    key={`star-${board.id}`}
                    style={{ backgroundColor: board.backgroundColor || '#0079bf' }}
                    className="h-24 rounded-lg relative overflow-hidden text-white font-bold p-3 hover:brightness-95 hover:shadow-md cursor-pointer transition-all flex flex-col justify-between"
                  >
                    <div className="absolute inset-0 bg-black/10 hover:bg-black/20 transition-all" onClick={() => navigate(`/boards/${board.id}`)} />
                    <div className="relative z-0 pointer-events-none flex flex-col justify-between h-full">
                      <span className="truncate">{board.title}</span>
                      <span className="text-xs font-normal text-white/70 truncate">{board.workspaceName}</span>
                    </div>
                    <button
                      onClick={() => toggleStarBoard(board.id, true)}
                      className="absolute bottom-3 right-3 text-amber-400 hover:scale-110 active:scale-95 transition-all z-10"
                    >
                      <Star className="h-4 w-4 fill-amber-400" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Workspaces List & Their Boards */}
          <section className="space-y-8">
            {workspaces.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-200">
                <FolderKanban className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                <h3 className="font-bold text-slate-700 mb-1">Create your first Workspace</h3>
                <p className="text-slate-500 text-sm max-w-md mx-auto mb-6">
                  Workspaces group boards together for engineering teams, marketing tasks, or personal projects.
                </p>
                <button
                  onClick={() => setIsWorkspaceModalOpen(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg px-4 py-2 text-sm shadow-sm transition-all"
                >
                  Create Workspace
                </button>
              </div>
            ) : (
              workspaces.map((ws) => {
                const filteredBoards = getFilteredBoards(ws);
                return (
                  <div key={ws.id} className="space-y-4">
                    {/* Workspace Title & Actions Header */}
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-lg">
                          {ws.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h2 className="font-bold text-lg text-slate-800">{ws.name}</h2>
                          {ws.description && <p className="text-xs text-slate-500">{ws.description}</p>}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setActiveWsId(ws.id);
                            setIsInviteModalOpen(true);
                          }}
                          className="hover:bg-slate-100 border border-slate-200 text-slate-600 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Invite Members</span>
                        </button>
                        <button
                          onClick={() => {
                            setActiveWsId(ws.id);
                            setIsBoardModalOpen(true);
                          }}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Create Board</span>
                        </button>
                      </div>
                    </div>

                    {/* Boards Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                      {filteredBoards.map((board) => (
                        <div
                          key={board.id}
                          style={{ backgroundColor: board.backgroundColor || '#0079bf' }}
                          className="h-24 rounded-lg relative overflow-hidden text-white font-bold p-3 hover:brightness-95 hover:shadow-md cursor-pointer transition-all flex flex-col justify-between"
                        >
                          <div className="absolute inset-0 bg-black/10 hover:bg-black/20 transition-all" onClick={() => navigate(`/boards/${board.id}`)} />
                          <div className="relative z-0 pointer-events-none flex flex-col justify-between h-full">
                            <span>{board.title}</span>
                            <span className="text-xs font-normal text-white/70 flex items-center gap-1">
                              {board.visibility === 'PUBLIC' ? (
                                <Globe className="h-3 w-3" />
                              ) : (
                                <Lock className="h-3 w-3" />
                              )}
                              <span>{board.visibility}</span>
                            </span>
                          </div>

                          <button
                            onClick={() => toggleStarBoard(board.id, board.isStarred)}
                            className={`absolute bottom-3 right-3 hover:scale-110 active:scale-95 transition-all z-10 ${
                              board.isStarred ? 'text-amber-400' : 'text-white/40 hover:text-white'
                            }`}
                          >
                            <Star className={`h-4 w-4 ${board.isStarred ? 'fill-amber-400' : ''}`} />
                          </button>
                        </div>
                      ))}

                      {/* Quick Add Board Card */}
                      <button
                        onClick={() => {
                          setActiveWsId(ws.id);
                          setIsBoardModalOpen(true);
                        }}
                        className="h-24 rounded-lg border-2 border-dashed border-slate-300 hover:border-slate-400 bg-slate-50 hover:bg-slate-100 flex flex-col items-center justify-center gap-1.5 transition-all text-slate-500 font-semibold text-sm active:scale-95"
                      >
                        <Plus className="h-5 w-5" />
                        <span>Create new board</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </main>
      </div>

      {/* --- MODAL DIALOGS --- */}

      {/* Workspace Creation Modal */}
      {isWorkspaceModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 animate-fade-in">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 mx-4">
            <h2 className="font-bold text-xl text-slate-800 mb-4">Let's build a Workspace</h2>
            <p className="text-slate-500 text-sm mb-6">
              Boost your productivity by making it easier for everyone to access boards in one location.
            </p>

            <form onSubmit={handleCreateWorkspace} className="space-y-4">
              <div>
                <label className="block text-slate-700 text-xs font-semibold uppercase mb-2">Workspace Name</label>
                <input
                  type="text"
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                  placeholder="e.g. Acme Marketing, Personal Work"
                  className="w-full border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg p-2.5 outline-none transition-all text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 text-xs font-semibold uppercase mb-2">Description (Optional)</label>
                <textarea
                  value={wsDesc}
                  onChange={(e) => setWsDesc(e.target.value)}
                  placeholder="Our team's workspace for..."
                  rows={3}
                  className="w-full border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg p-2.5 outline-none transition-all text-sm resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setIsWorkspaceModalOpen(false)}
                  className="hover:bg-slate-100 text-slate-600 px-4 py-2 rounded-lg text-sm font-semibold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-sm transition-all"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Board Creation Modal */}
      {isBoardModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 animate-fade-in">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 mx-4">
            <h2 className="font-bold text-xl text-slate-800 mb-4">Create Board</h2>

            <form onSubmit={handleCreateBoard} className="space-y-4">
              <div>
                <label className="block text-slate-700 text-xs font-semibold uppercase mb-2">Board Title</label>
                <input
                  type="text"
                  value={boardTitle}
                  onChange={(e) => setBoardTitle(e.target.value)}
                  placeholder="e.g. Project Plan"
                  className="w-full border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg p-2.5 outline-none transition-all text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 text-xs font-semibold uppercase mb-2">Target Workspace</label>
                <select
                  value={activeWsId}
                  onChange={(e) => setActiveWsId(e.target.value)}
                  className="w-full border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg p-2.5 outline-none transition-all text-sm bg-white"
                >
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 text-xs font-semibold uppercase mb-2">Background Color</label>
                <div className="grid grid-cols-4 gap-2">
                  {boardBgs.map((bg) => (
                    <button
                      key={bg.value}
                      type="button"
                      onClick={() => setBoardBg(bg.value)}
                      style={{ backgroundColor: bg.value }}
                      className={`h-8 rounded-lg relative transition-all ${
                        boardBg === bg.value ? 'ring-2 ring-blue-500 ring-offset-2 scale-95' : 'hover:scale-95'
                      }`}
                      title={bg.label}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 text-xs font-semibold uppercase mb-2">Visibility</label>
                <select
                  value={boardVisibility}
                  onChange={(e) => setBoardVisibility(e.target.value)}
                  className="w-full border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg p-2.5 outline-none transition-all text-sm bg-white"
                >
                  <option value="PRIVATE">Private (Workspace members only)</option>
                  <option value="WORKSPACE">Workspace (Workspace members only)</option>
                  <option value="PUBLIC">Public (Anyone can view)</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setIsBoardModalOpen(false)}
                  className="hover:bg-slate-100 text-slate-600 px-4 py-2 rounded-lg text-sm font-semibold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-sm transition-all"
                >
                  Create Board
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Workspace Member Invitation Modal */}
      {isInviteModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 animate-fade-in">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 mx-4">
            <h2 className="font-bold text-xl text-slate-800 mb-4">Invite to Workspace</h2>
            <p className="text-slate-500 text-sm mb-6">
              Enter the email address of the user you want to invite to this workspace. Note: they must already have an account.
            </p>

            <form onSubmit={handleInviteMember} className="space-y-4">
              <div>
                <label className="block text-slate-700 text-xs font-semibold uppercase mb-2">Email Address</label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="collaborator@example.com"
                  className="w-full border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg p-2.5 outline-none transition-all text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 text-xs font-semibold uppercase mb-2">Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg p-2.5 outline-none transition-all text-sm bg-white"
                >
                  <option value="MEMBER">Member (Read/Write access)</option>
                  <option value="ADMIN">Admin (Full settings access)</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setIsInviteModalOpen(false)}
                  className="hover:bg-slate-100 text-slate-600 px-4 py-2 rounded-lg text-sm font-semibold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-sm transition-all"
                >
                  Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
