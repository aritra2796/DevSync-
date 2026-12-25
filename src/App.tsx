/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Trello,
  FileCode,
  Users,
  MessageSquare,
  Plus,
  Terminal,
  LogOut,
  Search,
  Menu,
  X,
  FolderKanban,
  Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  type User,
} from 'firebase/auth';
import { auth } from '@/src/lib/firebase';
import { cn } from '@/src/lib/utils';
import { useWorkspace } from '@/src/hooks/useWorkspace';

// Views
import Dashboard from './components/Dashboard';
import ProjectBoard from './components/ProjectBoard';
import TemplateLibrary from './components/TemplateLibrary';
import TeamSection from './components/TeamSection';
import ChatBot from './components/ChatBot';

type TabId = 'dashboard' | 'projects' | 'templates' | 'team';

const NAV_ITEMS: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: Trello },
  { id: 'templates', label: 'Templates', icon: FileCode },
  { id: 'team', label: 'Team', icon: Users },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickCreateSignal, setQuickCreateSignal] = useState(0);
  const [avatarError, setAvatarError] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const signingInRef = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAvatarError(false);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const workspace = useWorkspace(user, !authLoading);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
        setIsMobileSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogin = async () => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setIsSigningIn(true);
    setLoginError(null);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/popup-closed-by-user') {
        setLoginError('Sign-in window was closed before completing.');
        return;
      }
      if (code === 'auth/popup-blocked') {
        setLoginError('Pop-up was blocked by your browser. Please allow pop-ups and try again.');
        return;
      }
      console.error('Login failed', error);
      setLoginError('Unable to complete sign-in. Please try again.');
    } finally {
      signingInRef.current = false;
      setIsSigningIn(false);
    }
  };

  const handleLogout = () => {
    setIsMobileMenuOpen(false);
    signOut(auth);
  };

  const handleTabSelect = (tab: TabId) => {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
  };

  const handleQuickAction = () => {
    if (activeTab === 'dashboard' || activeTab === 'team') {
      setActiveTab('projects');
    }
    setQuickCreateSignal((n) => n + 1);
  };

  if (authLoading) {
    return (
      <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#E4E3E0]">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
          className="w-8 h-8 border-2 border-[#141414] border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center bg-[#E4E3E0] px-5 py-8 text-[#141414]">
        <div className="max-w-md w-full space-y-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-[#141414] rounded-xl flex items-center justify-center text-[#E4E3E0]">
                <Terminal size={32} />
              </div>
            </div>
            <h1 className="text-3xl sm:text-4xl font-serif italic tracking-tight">DevSync</h1>
            <p className="text-sm sm:text-base text-[#141414]/60 text-balance">
              The high-performance workspace for senior engineering teams.
            </p>
          </motion.div>

          <div className="space-y-3">
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              onClick={handleLogin}
              disabled={isSigningIn}
              className="w-full min-h-[48px] py-3 px-4 bg-[#141414] text-[#E4E3E0] rounded-xl font-medium flex items-center justify-center gap-3 hover:opacity-90 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition-all"
            >
              {isSigningIn && <Loader2 size={18} className="animate-spin" />}
              {isSigningIn ? 'Signing in...' : 'Continue with Google'}
            </motion.button>
            {loginError && (
              <p className="text-xs font-mono text-red-700">{loginError}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  const userInitials = (workspace.profile?.displayName || user.displayName || user.email || 'D')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderUserAvatar = (sizeClass = 'w-8 h-8') =>
    user.photoURL && !avatarError ? (
      <img
        src={user.photoURL}
        alt={user.displayName || 'User profile'}
        referrerPolicy="no-referrer"
        onError={() => setAvatarError(true)}
        className={cn(sizeClass, 'rounded-full object-cover bg-[#141414]/10 shrink-0')}
      />
    ) : (
      <div
        className={cn(
          sizeClass,
          'rounded-full bg-[#141414] text-[#E4E3E0] text-xs font-mono flex items-center justify-center shrink-0'
        )}
      >
        {userInitials}
      </div>
    );

  const renderProjectSwitcher = (compact = false) => {
    if (!workspace.projectsLoaded) return null;
    if (workspace.projects.length === 0) return null;
    return (
      <div className={cn('space-y-1.5', compact ? 'mb-5' : 'mb-6')}>
        <label
          htmlFor={compact ? 'mobile-project-select' : 'desktop-project-select'}
          className="px-2 text-[10px] font-mono uppercase tracking-widest text-[#141414]/45 flex items-center gap-1.5"
        >
          <FolderKanban size={12} />
          Active Project
        </label>
        <select
          id={compact ? 'mobile-project-select' : 'desktop-project-select'}
          value={workspace.activeProjectId ?? ''}
          onChange={(e) => {
            workspace.setActiveProjectId(e.target.value);
            setIsMobileMenuOpen(false);
          }}
          className="w-full min-h-[40px] px-3 py-2 bg-white/70 border border-[#141414]/10 rounded-lg text-sm font-medium text-[#141414] focus:outline-none focus:ring-1 focus:ring-[#141414]/25 truncate"
        >
          {workspace.projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </div>
    );
  };

  return (
    <div className="h-[100dvh] w-full flex bg-[#E4E3E0] text-[#141414] font-sans selection:bg-[#141414] selection:text-[#E4E3E0] overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 border-r border-[#141414]/10 flex-col p-4">
        <div className="flex items-center gap-3 px-2 mb-8">
          <div className="w-8 h-8 bg-[#141414] rounded flex items-center justify-center text-white shrink-0">
            <Terminal size={18} />
          </div>
          <span className="font-serif italic text-xl whitespace-nowrap">DevSync</span>
        </div>

        {renderProjectSwitcher(false)}

        <nav className="flex-1 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <NavItem
              key={id}
              active={activeTab === id}
              onClick={() => handleTabSelect(id)}
              icon={<Icon size={20} />}
              label={label}
            />
          ))}
        </nav>

        <div className="pt-4 border-t border-[#141414]/10 space-y-3">
          <div className="flex items-center gap-3 px-2">
            {renderUserAvatar('w-8 h-8')}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {workspace.profile?.displayName || user.displayName || 'Developer'}
              </p>
              <p className="text-xs text-[#141414]/50 truncate">
                {workspace.profile?.specialization || 'Senior Engineer'}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full min-h-[40px] flex items-center gap-3 px-2 py-2 text-sm text-[#141414]/60 hover:text-[#141414] hover:bg-[#141414]/5 rounded-lg transition-colors"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-[#141414]/40 backdrop-blur-xs z-40 lg:hidden"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-y-0 left-0 w-72 max-w-[82vw] bg-[#E4E3E0] border-r border-[#141414]/15 flex flex-col p-4 z-50 lg:hidden shadow-2xl pb-safe"
            >
              <div className="flex items-center justify-between px-1 mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-[#141414] rounded flex items-center justify-center text-white">
                    <Terminal size={18} />
                  </div>
                  <span className="font-serif italic text-xl">DevSync</span>
                </div>
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#141414]/60 hover:text-[#141414] hover:bg-[#141414]/5"
                >
                  <X size={20} />
                </button>
              </div>

              {renderProjectSwitcher(true)}

              <nav className="flex-1 space-y-1.5">
                {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
                  <NavItem
                    key={id}
                    active={activeTab === id}
                    onClick={() => handleTabSelect(id)}
                    icon={<Icon size={20} />}
                    label={label}
                  />
                ))}
              </nav>

              <div className="pt-4 border-t border-[#141414]/10 space-y-3">
                <div className="flex items-center gap-3 px-2">
                  {renderUserAvatar('w-9 h-9')}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {workspace.profile?.displayName || user.displayName || 'Developer'}
                    </p>
                    <p className="text-xs text-[#141414]/50 truncate">
                      {workspace.profile?.specialization || 'Senior Engineer'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 text-sm text-[#141414]/70 hover:text-[#141414] hover:bg-[#141414]/5 rounded-lg transition-colors"
                >
                  <LogOut size={18} />
                  Logout
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col overflow-hidden relative">
        <header className="h-14 lg:h-16 shrink-0 border-b border-[#141414]/10 flex items-center justify-between gap-3 px-3 sm:px-5 lg:px-8 bg-[#E4E3E0]/90 backdrop-blur-md sticky top-0 z-20">
          {isMobileSearchOpen ? (
            <div className="flex items-center gap-2 w-full sm:hidden">
              <div className="relative flex-1">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#141414]/40"
                  size={16}
                />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search workspace..."
                  className="w-full pl-9 pr-3 py-2 bg-[#141414]/5 rounded-lg text-base border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
                />
              </div>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setIsMobileSearchOpen(false);
                }}
                aria-label="Close search"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#141414]/60 hover:bg-[#141414]/5"
              >
                <X size={20} />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  onClick={() => setIsMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center rounded-lg text-[#141414]/70 hover:text-[#141414] hover:bg-[#141414]/5 transition-colors"
                >
                  <Menu size={20} />
                </button>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="lg:hidden font-serif italic text-lg leading-none whitespace-nowrap">
                    DevSync
                  </span>
                  <span className="lg:hidden text-[#141414]/25" aria-hidden="true">
                    /
                  </span>
                  <span className="font-mono text-xs uppercase tracking-widest text-[#141414]/60 truncate">
                    {activeTab}
                  </span>
                  {workspace.activeProject && (
                    <>
                      <span className="hidden md:inline text-[#141414]/25" aria-hidden="true">
                        ·
                      </span>
                      <span className="hidden md:inline text-xs font-mono text-[#141414]/70 truncate max-w-[180px]">
                        {workspace.activeProject.name}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                <button
                  onClick={() => setIsMobileSearchOpen(true)}
                  aria-label="Search workspace"
                  className="sm:hidden min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-[#141414]/5 rounded-lg transition-colors text-[#141414]/70"
                >
                  <Search size={18} />
                </button>

                <div className="hidden sm:block relative group">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#141414]/40 pointer-events-none"
                    size={16}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search resources..."
                    className="pl-10 pr-8 py-1.5 bg-[#141414]/5 rounded-lg text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/20 w-48 md:w-56 lg:w-64 transition-all lg:focus:w-72"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#141414]/40 hover:text-[#141414]"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <button
                  onClick={handleQuickAction}
                  aria-label="Quick create"
                  title="New item"
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center hover:bg-[#141414]/5 rounded-lg transition-colors"
                >
                  <Plus size={20} />
                </button>
              </div>
            </>
          )}
        </header>

        <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-5 sm:p-6 lg:p-8 pb-24 lg:pb-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              className="max-w-7xl mx-auto min-h-full"
            >
              {activeTab === 'dashboard' && (
                <Dashboard
                  projects={workspace.projects}
                  projectsLoaded={workspace.projectsLoaded}
                  activeProject={workspace.activeProject}
                  tasks={workspace.tasks}
                  activities={workspace.activities}
                  isSeeding={workspace.isSeeding}
                  searchQuery={searchQuery}
                  onSeedStarter={workspace.seedStarterWorkspace}
                  onNavigateToProjects={() => {
                    setActiveTab('projects');
                    setQuickCreateSignal((n) => n + 1);
                  }}
                />
              )}
              {activeTab === 'projects' && (
                <ProjectBoard
                  projects={workspace.projects}
                  projectsLoaded={workspace.projectsLoaded}
                  activeProject={workspace.activeProject}
                  tasks={workspace.tasks}
                  tasksLoading={workspace.tasksLoading}
                  members={workspace.members}
                  isSeeding={workspace.isSeeding}
                  searchQuery={searchQuery}
                  quickCreateSignal={quickCreateSignal}
                  onSelectProject={workspace.setActiveProjectId}
                  onCreateProject={workspace.createProject}
                  onUpdateProject={workspace.updateProject}
                  onDeleteProject={workspace.deleteProject}
                  onCreateTask={workspace.createTask}
                  onUpdateTask={workspace.updateTask}
                  onDeleteTask={workspace.deleteTask}
                  onSeedStarter={workspace.seedStarterWorkspace}
                />
              )}
              {activeTab === 'templates' && (
                <TemplateLibrary
                  templates={workspace.templates}
                  templatesLoaded={workspace.templatesLoaded}
                  activeProject={workspace.activeProject}
                  globalSearch={searchQuery}
                  quickCreateSignal={quickCreateSignal}
                  onCreateTemplate={workspace.createTemplate}
                  onDeleteTemplate={workspace.deleteTemplate}
                  onApplyTemplate={workspace.applyTemplateToProject}
                />
              )}
              {activeTab === 'team' && (
                <TeamSection
                  profile={workspace.profile}
                  activeProject={workspace.activeProject}
                  members={workspace.members}
                  searchQuery={searchQuery}
                  onUpdateProfile={workspace.updateUserProfile}
                  onAddMember={workspace.addSquadMember}
                  onUpdateMember={workspace.updateSquadMember}
                  onRemoveMember={workspace.removeSquadMember}
                  onGoToProjects={() => setActiveTab('projects')}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Primary navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#E4E3E0]/95 backdrop-blur-md border-t border-[#141414]/10 pb-safe"
        >
          <div className="grid grid-cols-4 h-14">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => handleTabSelect(id)}
                  className={cn(
                    'flex flex-col items-center justify-center gap-0.5 transition-colors min-h-[44px]',
                    isActive ? 'text-[#141414]' : 'text-[#141414]/45 hover:text-[#141414]/75'
                  )}
                >
                  <Icon size={20} strokeWidth={isActive ? 2.25 : 1.75} />
                  <span className="text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* AI Chat Toggle */}
        <button
          onClick={() => setIsChatOpen(!isChatOpen)}
          aria-label={isChatOpen ? 'Close AI assistant' : 'Open AI assistant'}
          className={cn(
            'fixed bottom-20 right-4 lg:bottom-8 lg:right-8 w-12 h-12 lg:w-14 lg:h-14 rounded-2xl flex items-center justify-center shadow-xl transition-all z-40',
            isChatOpen
              ? 'bg-[#141414] text-[#E4E3E0] rotate-90 hidden sm:flex'
              : 'bg-white text-[#141414] border border-[#141414]/10 hover:scale-105 active:scale-95'
          )}
        >
          {isChatOpen ? <Plus size={22} className="rotate-45" /> : <MessageSquare size={22} />}
        </button>

        {/* AI Chat Drawer */}
        <AnimatePresence>
          {isChatOpen && (
            <ChatBot
              onClose={() => setIsChatOpen(false)}
              activeProject={workspace.activeProject}
              projectsCount={workspace.projects.length}
              tasks={workspace.tasks}
              members={workspace.members}
            />
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function NavItem({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full min-h-[44px] lg:min-h-[40px] flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-all whitespace-nowrap',
        active
          ? 'bg-[#141414] text-[#E4E3E0] shadow-sm'
          : 'text-[#141414]/60 hover:text-[#141414] hover:bg-[#141414]/5'
      )}
    >
      {icon}
      {label}
    </button>
  );
}
