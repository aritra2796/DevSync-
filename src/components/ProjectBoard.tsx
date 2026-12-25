import { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Calendar,
  MessageSquare,
  Filter,
  ArrowRight,
  X,
  Trash2,
  FolderPlus,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/src/lib/utils';
import TaxonomySelector from './TaxonomySelector';
import type {
  Project,
  ProjectStatus,
  SquadMember,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '@/src/types/workspace';

interface ProjectBoardProps {
  projects: Project[];
  projectsLoaded: boolean;
  activeProject: Project | null;
  tasks: TaskItem[];
  tasksLoading: boolean;
  members: SquadMember[];
  isSeeding: boolean;
  searchQuery?: string;
  quickCreateSignal?: number;
  onSelectProject: (id: string) => void;
  onCreateProject: (input: {
    name: string;
    description?: string;
    lob?: string;
    process?: string;
    subProcess?: string;
  }) => Promise<string | null | undefined>;
  onUpdateProject: (
    projectId: string,
    updates: {
      name?: string;
      description?: string;
      lob?: string;
      process?: string;
      subProcess?: string;
      status?: ProjectStatus;
    }
  ) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onCreateTask: (input: {
    title: string;
    description?: string;
    lob?: string;
    process?: string;
    subProcess?: string;
    status: TaskStatus;
    priority: TaskPriority;
    assigneeName?: string;
    dueDate?: string;
  }) => Promise<void>;
  onUpdateTask: (
    taskId: string,
    updates: Partial<
      Pick<
        TaskItem,
        | 'title'
        | 'description'
        | 'lob'
        | 'process'
        | 'subProcess'
        | 'status'
        | 'priority'
        | 'assigneeName'
        | 'dueDate'
        | 'commentsCount'
      >
    >,
    activitySummary?: string
  ) => Promise<void>;
  onDeleteTask: (taskId: string, title: string) => Promise<void>;
  onSeedStarter: () => Promise<void>;
}

const COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: 'todo', label: 'Backlog' },
  { id: 'in-progress', label: 'Processing' },
  { id: 'review', label: 'Quality Check' },
  { id: 'done', label: 'Deployed' },
];

export default function ProjectBoard({
  projects,
  projectsLoaded,
  activeProject,
  tasks,
  tasksLoading,
  members,
  isSeeding,
  searchQuery = '',
  quickCreateSignal = 0,
  onSelectProject,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onSeedStarter,
}: ProjectBoardProps) {
  const [mobileColumn, setMobileColumn] = useState<TaskStatus>('todo');
  const [showFilters, setShowFilters] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [lobFilter, setLobFilter] = useState('');
  const [processFilter, setProcessFilter] = useState('');
  const [subProcessFilter, setSubProcessFilter] = useState('');

  // Create task state
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskLob, setNewTaskLob] = useState('');
  const [newTaskProcess, setNewTaskProcess] = useState('');
  const [newTaskSubProcess, setNewTaskSubProcess] = useState('');
  const [newTaskStatus, setNewTaskStatus] = useState<TaskStatus>('todo');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('medium');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [submittingTask, setSubmittingTask] = useState(false);

  // Create project state
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [projectLob, setProjectLob] = useState('');
  const [projectProcess, setProjectProcess] = useState('');
  const [projectSubProcess, setProjectSubProcess] = useState('');
  const [submittingProject, setSubmittingProject] = useState(false);

  // Edit task modal state
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editLob, setEditLob] = useState('');
  const [editProcess, setEditProcess] = useState('');
  const [editSubProcess, setEditSubProcess] = useState('');
  const [editStatus, setEditStatus] = useState<TaskStatus>('todo');
  const [editPriority, setEditPriority] = useState<TaskPriority>('medium');
  const [editAssignee, setEditAssignee] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    if (quickCreateSignal > 0) {
      if (activeProject) {
        setNewTaskLob(activeProject.lob || '');
        setNewTaskProcess(activeProject.process || '');
        setNewTaskSubProcess(activeProject.subProcess || '');
        setIsAddingTask(true);
      } else {
        setIsCreatingProject(true);
      }
    }
  }, [quickCreateSignal, activeProject]);

  // Distinct taxonomy values present in current tasks for filters & suggestions
  const existingLobs = useMemo(
    () => Array.from(new Set(tasks.map((t) => t.lob?.trim()).filter(Boolean) as string[])),
    [tasks]
  );
  const existingProcesses = useMemo(
    () =>
      Array.from(
        new Set(
          tasks
            .filter((t) => !lobFilter || (t.lob || '') === lobFilter)
            .map((t) => t.process?.trim())
            .filter(Boolean) as string[]
        )
      ),
    [tasks, lobFilter]
  );
  const existingSubProcesses = useMemo(
    () =>
      Array.from(
        new Set(
          tasks
            .filter(
              (t) =>
                (!lobFilter || (t.lob || '') === lobFilter) &&
                (!processFilter || (t.process || '') === processFilter)
            )
            .map((t) => t.subProcess?.trim())
            .filter(Boolean) as string[]
        )
      ),
    [tasks, lobFilter, processFilter]
  );

  const activeFilterCount =
    (priorityFilter !== 'all' ? 1 : 0) +
    (lobFilter ? 1 : 0) +
    (processFilter ? 1 : 0) +
    (subProcessFilter ? 1 : 0);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTasks = tasks.filter((task) => {
    const matchesPriority =
      priorityFilter === 'all' || task.priority === priorityFilter;
    const matchesLob = !lobFilter || (task.lob || '') === lobFilter;
    const matchesProcess = !processFilter || (task.process || '') === processFilter;
    const matchesSub =
      !subProcessFilter || (task.subProcess || '') === subProcessFilter;
    const matchesSearch =
      !normalizedQuery ||
      task.title.toLowerCase().includes(normalizedQuery) ||
      task.description.toLowerCase().includes(normalizedQuery) ||
      task.assigneeName.toLowerCase().includes(normalizedQuery) ||
      task.priority.toLowerCase().includes(normalizedQuery) ||
      (task.lob || '').toLowerCase().includes(normalizedQuery) ||
      (task.process || '').toLowerCase().includes(normalizedQuery) ||
      (task.subProcess || '').toLowerCase().includes(normalizedQuery);
    return matchesPriority && matchesLob && matchesProcess && matchesSub && matchesSearch;
  });

  const openAddForColumn = (status: TaskStatus) => {
    setNewTaskStatus(status);
    setNewTaskAssignee(members[0]?.name || '');
    setNewTaskLob(activeProject?.lob || '');
    setNewTaskProcess(activeProject?.process || '');
    setNewTaskSubProcess(activeProject?.subProcess || '');
    setIsAddingTask(true);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim() || submittingProject) return;
    setSubmittingProject(true);
    try {
      await onCreateProject({
        name: projectName,
        description: projectDesc,
        lob: projectLob,
        process: projectProcess,
        subProcess: projectSubProcess,
      });
      setProjectName('');
      setProjectDesc('');
      setProjectLob('');
      setProjectProcess('');
      setProjectSubProcess('');
      setIsCreatingProject(false);
    } finally {
      setSubmittingProject(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || submittingTask) return;
    setSubmittingTask(true);
    try {
      await onCreateTask({
        title: newTaskTitle,
        description: newTaskDesc,
        lob: newTaskLob,
        process: newTaskProcess,
        subProcess: newTaskSubProcess,
        status: newTaskStatus,
        priority: newTaskPriority,
        assigneeName: newTaskAssignee || members[0]?.name || 'Unassigned',
        dueDate: newTaskDueDate || 'This Sprint',
      });
      setMobileColumn(newTaskStatus);
      setNewTaskTitle('');
      setNewTaskDesc('');
      setNewTaskDueDate('');
      setIsAddingTask(false);
    } finally {
      setSubmittingTask(false);
    }
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description);
    setEditLob(task.lob || '');
    setEditProcess(task.process || '');
    setEditSubProcess(task.subProcess || '');
    setEditStatus(task.status);
    setEditPriority(task.priority);
    setEditAssignee(task.assigneeName);
    setEditDueDate(task.dueDate);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim() || savingEdit) return;
    setSavingEdit(true);
    try {
      const statusChanged = editStatus !== editingTask.status;
      const targetLabel = COLUMNS.find((c) => c.id === editStatus)?.label ?? editStatus;
      await onUpdateTask(
        editingTask.id,
        {
          title: editTitle,
          description: editDesc,
          lob: editLob,
          process: editProcess,
          subProcess: editSubProcess,
          status: editStatus,
          priority: editPriority,
          assigneeName: editAssignee || 'Unassigned',
          dueDate: editDueDate || 'Unscheduled',
        },
        statusChanged
          ? `moved '${editTitle.trim()}' to ${targetLabel}`
          : `updated task '${editTitle.trim()}'`
      );
      setEditingTask(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleQuickMove = async (task: TaskItem, nextStatus: TaskStatus) => {
    const targetLabel = COLUMNS.find((c) => c.id === nextStatus)?.label ?? nextStatus;
    await onUpdateTask(
      task.id,
      { status: nextStatus },
      `moved '${task.title}' to ${targetLabel}`
    );
  };

  const handleQuickNote = async (task: TaskItem) => {
    await onUpdateTask(
      task.id,
      { commentsCount: (task.commentsCount || 0) + 1 },
      `added a note on '${task.title}'`
    );
  };

  const getInitials = (name: string) =>
    (name || 'U')
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  if (!projectsLoaded) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-10 w-64 bg-[#141414]/10 rounded-lg" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-64 bg-white/50 rounded-2xl border border-[#141414]/10" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-5 lg:space-y-6">
      {/* Project Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {projects.length > 0 ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <select
                  aria-label="Select project"
                  value={activeProject?.id ?? ''}
                  onChange={(e) => onSelectProject(e.target.value)}
                  className="text-2xl sm:text-3xl font-serif italic bg-transparent border-none pr-6 py-0.5 focus:outline-none focus:ring-1 focus:ring-[#141414]/20 rounded-lg max-w-[260px] sm:max-w-[340px] truncate cursor-pointer"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id} className="font-sans not-italic text-base">
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              {members.length > 0 && (
                <>
                  <div className="h-5 w-px bg-[#141414]/15 shrink-0" />
                  <div className="flex -space-x-2 shrink-0">
                    {members.slice(0, 4).map((m) => (
                      <div
                        key={m.id}
                        title={`${m.name} · ${m.specialization}`}
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-[#E4E3E0] bg-[#141414] text-[#E4E3E0] text-[10px] font-mono flex items-center justify-center"
                      >
                        {getInitials(m.name)}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <h1 className="text-2xl sm:text-3xl font-serif italic">Projects</h1>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => setIsCreatingProject((prev) => !prev)}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 bg-white border border-[#141414]/15 text-[#141414] rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-[#141414]/5 transition-colors font-mono uppercase tracking-tight whitespace-nowrap shrink-0"
          >
            <FolderPlus size={15} />
            Project
          </button>

          {activeProject && (
            <>
              <button
                onClick={() => setShowFilters((prev) => !prev)}
                className={cn(
                  'min-h-[44px] sm:min-h-[38px] px-3.5 py-2 border rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors font-mono uppercase tracking-tight whitespace-nowrap shrink-0',
                  showFilters || activeFilterCount > 0
                    ? 'bg-[#141414] text-[#E4E3E0] border-[#141414]'
                    : 'bg-white border-[#141414]/15 text-[#141414] hover:bg-[#141414]/5'
                )}
              >
                <Filter size={15} />
                Filters
                {activeFilterCount > 0 && ` (${activeFilterCount})`}
              </button>
              <button
                onClick={() => openAddForColumn(mobileColumn)}
                className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] px-4 py-2 bg-[#141414] text-[#E4E3E0] rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all font-mono uppercase tracking-tight whitespace-nowrap shrink-0"
              >
                <Plus size={16} />
                New Task
              </button>
            </>
          )}
        </div>
      </div>

      {/* Create New Project Form */}
      <AnimatePresence>
        {isCreatingProject && (
          <motion.form
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onSubmit={handleCreateProject}
            className="bg-white border border-[#141414]/15 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-serif italic">Create New Project</h2>
              <button
                type="button"
                onClick={() => setIsCreatingProject(false)}
                aria-label="Close new project form"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#141414]/50 hover:bg-[#141414]/5"
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                autoFocus
                required
                maxLength={100}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Project name (e.g., Apollo Gateway)"
                className="min-h-[44px] px-3.5 py-2 bg-[#141414]/5 rounded-xl text-base sm:text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
              />
              <input
                type="text"
                maxLength={500}
                value={projectDesc}
                onChange={(e) => setProjectDesc(e.target.value)}
                placeholder="Short scope description"
                className="min-h-[44px] px-3.5 py-2 bg-[#141414]/5 rounded-xl text-base sm:text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
              />
            </div>
            <TaxonomySelector
              lob={projectLob}
              process={projectProcess}
              subProcess={projectSubProcess}
              onChange={({ lob, process, subProcess }) => {
                setProjectLob(lob);
                setProjectProcess(process);
                setProjectSubProcess(subProcess);
              }}
              existingLobs={existingLobs}
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreatingProject(false)}
                className="min-h-[40px] px-4 py-2 text-xs font-mono uppercase rounded-lg text-[#141414]/60 hover:bg-[#141414]/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!projectName.trim() || submittingProject}
                className="min-h-[40px] px-4 py-2 text-xs font-mono uppercase rounded-lg bg-[#141414] text-[#E4E3E0] disabled:opacity-40 flex items-center gap-2"
              >
                {submittingProject && <Loader2 size={14} className="animate-spin" />}
                Create Project
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Empty Workspace State */}
      {!activeProject ? (
        <div className="bg-white/70 border border-[#141414]/10 rounded-2xl p-8 text-center space-y-4">
          <p className="text-base font-serif italic">No active projects yet</p>
          <p className="text-sm text-[#141414]/60 max-w-md mx-auto">
            Create your first project above or load a starter workspace with sample tasks and team members.
          </p>
          <button
            onClick={onSeedStarter}
            disabled={isSeeding}
            className="min-h-[44px] px-5 py-2 bg-[#141414] text-[#E4E3E0] rounded-xl text-xs font-mono uppercase inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-50"
          >
            {isSeeding ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {isSeeding ? 'Creating...' : 'Load Starter Workspace'}
          </button>
        </div>
      ) : (
        <>
          {/* Active Project Status & Default Taxonomy Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#141414]/55 border-b border-[#141414]/10 pb-3">
            <div className="min-w-0 space-y-0.5">
              <p className="truncate max-w-xl">
                {activeProject.description || 'No description set'}
              </p>
              {(activeProject.lob || activeProject.process || activeProject.subProcess) && (
                <p className="text-[11px] text-[#141414]/45 truncate">
                  {[activeProject.lob, activeProject.process, activeProject.subProcess]
                    .filter(Boolean)
                    .join(' / ')}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {activeProject.status !== 'completed' ? (
                <select
                  aria-label="Project status"
                  value={activeProject.status}
                  onChange={(e) =>
                    onUpdateProject(activeProject.id, {
                      status: e.target.value as ProjectStatus,
                    })
                  }
                  className="bg-white/70 border border-[#141414]/10 rounded-lg px-2.5 py-1 text-xs font-mono text-[#141414] focus:outline-none"
                >
                  <option value="active">Status: Active</option>
                  <option value="archived">Status: Archived</option>
                  <option value="completed">Status: Completed (Locks)</option>
                </select>
              ) : (
                <span className="text-emerald-700 font-semibold">Completed (Locked)</span>
              )}
              <button
                onClick={() => onDeleteProject(activeProject.id)}
                title="Delete project"
                aria-label={`Delete ${activeProject.name}`}
                className="min-h-[32px] px-2 text-[#141414]/45 hover:text-red-700 hover:bg-red-500/10 rounded-lg flex items-center gap-1 transition-colors"
              >
                <Trash2 size={13} />
                <span className="hidden sm:inline">Delete</span>
              </button>
            </div>
          </div>

          {/* Priority + LOB / Process / Sub-Process Filter Bar */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="bg-white/60 border border-[#141414]/10 rounded-2xl p-3.5 sm:p-4 space-y-3">
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {(['all', 'critical', 'high', 'medium', 'low'] as const).map((level) => (
                      <button
                        key={level}
                        onClick={() => setPriorityFilter(level)}
                        className={cn(
                          'min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-tight whitespace-nowrap shrink-0 transition-colors',
                          priorityFilter === level
                            ? 'bg-[#141414] text-[#E4E3E0]'
                            : 'bg-white border border-[#141414]/10 text-[#141414]/65 hover:text-[#141414]'
                        )}
                      >
                        {level === 'all' ? 'All Priorities' : level}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <select
                      aria-label="Filter by LOB"
                      value={lobFilter}
                      onChange={(e) => {
                        setLobFilter(e.target.value);
                        setProcessFilter('');
                        setSubProcessFilter('');
                      }}
                      className="min-h-[40px] px-3 py-1.5 bg-white border border-[#141414]/10 rounded-xl text-xs font-mono text-[#141414]"
                    >
                      <option value="">All LOBs</option>
                      {existingLobs.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by Process"
                      value={processFilter}
                      onChange={(e) => {
                        setProcessFilter(e.target.value);
                        setSubProcessFilter('');
                      }}
                      className="min-h-[40px] px-3 py-1.5 bg-white border border-[#141414]/10 rounded-xl text-xs font-mono text-[#141414]"
                    >
                      <option value="">All Processes</option>
                      {existingProcesses.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by Sub-Process"
                      value={subProcessFilter}
                      onChange={(e) => setSubProcessFilter(e.target.value)}
                      className="min-h-[40px] px-3 py-1.5 bg-white border border-[#141414]/10 rounded-xl text-xs font-mono text-[#141414]"
                    >
                      <option value="">All Sub-Processes</option>
                      {existingSubProcesses.map((sp) => (
                        <option key={sp} value={sp}>
                          {sp}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setPriorityFilter('all');
                        setLobFilter('');
                        setProcessFilter('');
                        setSubProcessFilter('');
                      }}
                      disabled={activeFilterCount === 0}
                      className="min-h-[40px] px-3 py-1.5 bg-[#141414]/5 text-[#141414]/70 hover:text-[#141414] disabled:opacity-40 rounded-xl text-xs font-mono uppercase whitespace-nowrap"
                    >
                      Reset Filters
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* New Task Composer */}
          <AnimatePresence>
            {isAddingTask && (
              <motion.form
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                onSubmit={handleCreateTask}
                className="bg-white border border-[#141414]/15 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-serif italic">Create Task</h2>
                  <button
                    type="button"
                    onClick={() => setIsAddingTask(false)}
                    aria-label="Close new task form"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#141414]/50 hover:text-[#141414] hover:bg-[#141414]/5"
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input
                    type="text"
                    autoFocus
                    required
                    maxLength={200}
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Task title (e.g., Add rate limiter middleware)"
                    className="sm:col-span-6 w-full min-h-[44px] px-3.5 py-2 bg-[#141414]/5 rounded-xl text-base sm:text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
                  />
                  <select
                    value={newTaskStatus}
                    onChange={(e) => setNewTaskStatus(e.target.value as TaskStatus)}
                    aria-label="Task column"
                    className="sm:col-span-3 w-full min-h-[44px] px-3 py-2 bg-[#141414]/5 rounded-xl text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
                  >
                    {COLUMNS.map((col) => (
                      <option key={col.id} value={col.id}>
                        {col.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                    aria-label="Task priority"
                    className="sm:col-span-3 w-full min-h-[44px] px-3 py-2 bg-[#141414]/5 rounded-xl text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                    <option value="critical">Critical</option>
                  </select>

                  <div className="sm:col-span-12">
                    <TaxonomySelector
                      lob={newTaskLob}
                      process={newTaskProcess}
                      subProcess={newTaskSubProcess}
                      onChange={({ lob, process, subProcess }) => {
                        setNewTaskLob(lob);
                        setNewTaskProcess(process);
                        setNewTaskSubProcess(subProcess);
                      }}
                      existingLobs={existingLobs}
                      existingProcesses={existingProcesses}
                      existingSubProcesses={existingSubProcesses}
                    />
                  </div>

                  <input
                    type="text"
                    maxLength={1000}
                    value={newTaskDesc}
                    onChange={(e) => setNewTaskDesc(e.target.value)}
                    placeholder="Implementation notes (optional)"
                    className="sm:col-span-6 w-full min-h-[44px] px-3.5 py-2 bg-[#141414]/5 rounded-xl text-base sm:text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
                  />
                  <input
                    type="text"
                    list="squad-assignees"
                    maxLength={100}
                    value={newTaskAssignee}
                    onChange={(e) => setNewTaskAssignee(e.target.value)}
                    placeholder="Assignee name"
                    className="sm:col-span-3 w-full min-h-[44px] px-3.5 py-2 bg-[#141414]/5 rounded-xl text-base sm:text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
                  />
                  <datalist id="squad-assignees">
                    {members.map((m) => (
                      <option key={m.id} value={m.name} />
                    ))}
                  </datalist>
                  <input
                    type="text"
                    maxLength={40}
                    value={newTaskDueDate}
                    onChange={(e) => setNewTaskDueDate(e.target.value)}
                    placeholder="Target (e.g., May 24)"
                    className="sm:col-span-3 w-full min-h-[44px] px-3.5 py-2 bg-[#141414]/5 rounded-xl text-base sm:text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddingTask(false)}
                    className="min-h-[40px] px-4 py-2 text-xs font-mono uppercase rounded-lg text-[#141414]/60 hover:bg-[#141414]/5"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newTaskTitle.trim() || submittingTask}
                    className="min-h-[40px] px-4 py-2 text-xs font-mono uppercase rounded-lg bg-[#141414] text-[#E4E3E0] disabled:opacity-40 flex items-center gap-2"
                  >
                    {submittingTask && <Loader2 size={14} className="animate-spin" />}
                    Add Task
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {tasksLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-44 bg-white/50 rounded-2xl border border-[#141414]/10" />
              ))}
            </div>
          ) : (
            <>
              {/* Mobile Column Switcher (< md) */}
              <div className="md:hidden space-y-4">
                <div
                  role="tablist"
                  aria-label="Board columns"
                  className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1"
                >
                  {COLUMNS.map((col) => {
                    const count = filteredTasks.filter((t) => t.status === col.id).length;
                    const active = mobileColumn === col.id;
                    return (
                      <button
                        key={col.id}
                        role="tab"
                        aria-selected={active}
                        onClick={() => setMobileColumn(col.id)}
                        className={cn(
                          'min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-mono uppercase tracking-tight flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors',
                          active
                            ? 'bg-[#141414] text-[#E4E3E0]'
                            : 'bg-white/60 border border-[#141414]/10 text-[#141414]/65'
                        )}
                      >
                        <span>{col.label}</span>
                        <span className="tabular-nums opacity-70">{count}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-3">
                  {filteredTasks
                    .filter((t) => t.status === mobileColumn)
                    .map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onMove={handleQuickMove}
                        onEdit={() => openEditModal(task)}
                        onIncrementNote={() => handleQuickNote(task)}
                      />
                    ))}
                  {filteredTasks.filter((t) => t.status === mobileColumn).length === 0 && (
                    <div className="bg-white/40 border border-[#141414]/10 rounded-xl p-6 text-center text-xs font-mono text-[#141414]/50">
                      No tasks in this column
                    </div>
                  )}
                  <button
                    onClick={() => openAddForColumn(mobileColumn)}
                    className="w-full min-h-[48px] py-3 border-2 border-dashed border-[#141414]/15 rounded-xl text-xs font-mono uppercase tracking-wider text-[#141414]/50 hover:border-[#141414]/30 hover:text-[#141414] transition-colors flex items-center justify-center gap-2"
                  >
                    <Plus size={16} />
                    Add to {COLUMNS.find((c) => c.id === mobileColumn)?.label}
                  </button>
                </div>
              </div>

              {/* Tablet & Desktop Multi-Column Kanban (md+) */}
              <div className="hidden md:flex gap-5 overflow-x-auto pb-4 -mx-1 px-1">
                {COLUMNS.map((col) => {
                  const colTasks = filteredTasks.filter((t) => t.status === col.id);
                  return (
                    <div key={col.id} className="w-72 xl:w-80 shrink-0 flex flex-col gap-3.5">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#141414]/55">
                            {col.label}
                          </h3>
                          <span className="text-[11px] font-mono tabular-nums text-[#141414]/45">
                            · {colTasks.length}
                          </span>
                        </div>
                      </div>

                      <div className="flex-1 space-y-3">
                        {colTasks.map((task) => (
                          <TaskCard
                            key={task.id}
                            task={task}
                            onMove={handleQuickMove}
                            onEdit={() => openEditModal(task)}
                            onIncrementNote={() => handleQuickNote(task)}
                          />
                        ))}
                        <button
                          onClick={() => openAddForColumn(col.id)}
                          aria-label={`Add task to ${col.label}`}
                          className="w-full min-h-[44px] py-3 border-2 border-dashed border-[#141414]/10 rounded-xl text-[#141414]/35 hover:border-[#141414]/25 hover:text-[#141414]/65 transition-all flex items-center justify-center gap-2"
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      {/* Task Edit Modal / Bottom Sheet */}
      <AnimatePresence>
        {editingTask && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingTask(null)}
              className="fixed inset-0 bg-[#141414]/45 backdrop-blur-xs z-50"
            />
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.18 }}
              role="dialog"
              aria-label="Edit task"
              className="fixed inset-x-0 bottom-0 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-xl bg-[#E4E3E0] border-t sm:border border-[#141414]/15 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 z-50 shadow-2xl max-h-[90dvh] overflow-y-auto pb-safe"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-serif italic">Edit Task</h2>
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  aria-label="Close edit task dialog"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#141414]/60 hover:bg-[#141414]/5"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-[#141414]/55 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#141414]/10 rounded-xl text-base sm:text-sm focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
                  />
                </div>

                <TaxonomySelector
                  lob={editLob}
                  process={editProcess}
                  subProcess={editSubProcess}
                  onChange={({ lob, process, subProcess }) => {
                    setEditLob(lob);
                    setEditProcess(process);
                    setEditSubProcess(subProcess);
                  }}
                  existingLobs={existingLobs}
                  existingProcesses={existingProcesses}
                  existingSubProcesses={existingSubProcesses}
                  variant="surface"
                />

                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-[#141414]/55 mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    placeholder="Technical notes or acceptance criteria..."
                    className="w-full px-3.5 py-2.5 bg-white border border-[#141414]/10 rounded-xl text-base sm:text-sm focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#141414]/55 mb-1">
                      Stage
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                      className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#141414]/10 rounded-xl text-sm focus:outline-none"
                    >
                      {COLUMNS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#141414]/55 mb-1">
                      Priority
                    </label>
                    <select
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                      className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#141414]/10 rounded-xl text-sm focus:outline-none"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#141414]/55 mb-1">
                      Assignee
                    </label>
                    <input
                      type="text"
                      list="squad-assignees"
                      maxLength={100}
                      value={editAssignee}
                      onChange={(e) => setEditAssignee(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#141414]/10 rounded-xl text-base sm:text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#141414]/55 mb-1">
                      Target Date
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#141414]/10 rounded-xl text-base sm:text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const target = editingTask;
                      setEditingTask(null);
                      await onDeleteTask(target.id, target.title);
                    }}
                    className="min-h-[44px] px-3.5 py-2 text-xs font-mono uppercase text-red-700 hover:bg-red-500/10 rounded-xl flex items-center gap-1.5"
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingTask(null)}
                      className="min-h-[44px] px-4 py-2 text-xs font-mono uppercase text-[#141414]/60 hover:bg-[#141414]/5 rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit || !editTitle.trim()}
                      className="min-h-[44px] px-5 py-2 text-xs font-mono uppercase bg-[#141414] text-[#E4E3E0] rounded-xl disabled:opacity-40 flex items-center gap-2"
                    >
                      {savingEdit && <Loader2 size={14} className="animate-spin" />}
                      Save
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function TaskCard({
  task,
  onMove,
  onEdit,
  onIncrementNote,
}: {
  task: TaskItem;
  onMove: (task: TaskItem, status: TaskStatus) => Promise<void>;
  onEdit: () => void;
  onIncrementNote: () => Promise<void>;
}) {
  const currentIdx = COLUMNS.findIndex((c) => c.id === task.status);
  const nextColumn = COLUMNS[(currentIdx + 1) % COLUMNS.length];

  const priorityTone =
    task.priority === 'critical'
      ? 'text-red-700'
      : task.priority === 'high'
        ? 'text-amber-700'
        : task.priority === 'medium'
          ? 'text-sky-700'
          : 'text-[#141414]/50';

  const initials = (task.assigneeName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const taxonomyTrail = [task.lob, task.process, task.subProcess]
    .filter((v) => v && v.trim())
    .join(' · ');

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.16 }}
      className="bg-white p-4 rounded-xl border border-[#141414]/10 shadow-xs hover:border-[#141414]/25 transition-colors"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span
          className={cn(
            'text-[11px] font-mono font-semibold uppercase tracking-wider',
            priorityTone
          )}
        >
          {task.priority}
        </span>
        <button
          onClick={() => onMove(task, nextColumn.id)}
          title={`Move to ${nextColumn.label}`}
          className="min-h-[32px] px-2 text-[11px] font-mono text-[#141414]/55 hover:text-[#141414] hover:bg-[#141414]/5 rounded-md flex items-center gap-1 transition-colors whitespace-nowrap"
        >
          <span>{nextColumn.label}</span>
          <ArrowRight size={12} />
        </button>
      </div>

      <button
        type="button"
        onClick={onEdit}
        className="w-full text-left mb-3 group"
      >
        <h4 className="text-sm font-medium leading-snug text-[#141414] group-hover:underline underline-offset-2">
          {task.title}
        </h4>
        {taxonomyTrail && (
          <p className="text-[11px] font-mono text-[#141414]/50 mt-1 truncate">
            {taxonomyTrail}
          </p>
        )}
        {task.description && (
          <p className="text-xs text-[#141414]/55 mt-1.5 line-clamp-2 leading-relaxed">
            {task.description}
          </p>
        )}
      </button>

      <div className="flex items-center justify-between pt-3 border-t border-[#141414]/8">
        <div className="flex items-center gap-3 text-[#141414]/45">
          <button
            type="button"
            onClick={onIncrementNote}
            title="Log quick comment note"
            className="flex items-center gap-1 hover:text-[#141414] transition-colors"
          >
            <MessageSquare size={12} />
            <span className="text-[11px] font-mono tabular-nums">
              {task.commentsCount ?? 0}
            </span>
          </button>
          <div className="flex items-center gap-1">
            <Calendar size={12} />
            <span className="text-[11px] font-mono truncate max-w-[90px]">
              {task.dueDate || 'Unscheduled'}
            </span>
          </div>
        </div>
        <div
          title={task.assigneeName}
          className="w-6 h-6 rounded-full bg-[#141414]/8 text-[#141414] text-[10px] font-mono flex items-center justify-center shrink-0"
        >
          {initials}
        </div>
      </div>
    </motion.div>
  );
}
