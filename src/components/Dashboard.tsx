import { useMemo, useState } from 'react';
import { format, isSameDay, subDays } from 'date-fns';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Activity,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  Plus,
  Loader2,
  Sparkles,
  Layers,
  Filter,
  RotateCcw,
} from 'lucide-react';
import type { ActivityEntry, Project, TaskItem } from '@/src/types/workspace';

interface DashboardProps {
  projects: Project[];
  projectsLoaded: boolean;
  activeProject: Project | null;
  tasks: TaskItem[];
  activities: ActivityEntry[];
  isSeeding: boolean;
  searchQuery?: string;
  onSeedStarter: () => Promise<void>;
  onNavigateToProjects: () => void;
}

const UNASSIGNED = 'Unassigned';

const STAGE_META = [
  { key: 'done', label: 'Deployed', color: '#047857' },
  { key: 'review', label: 'Quality Check', color: '#0369A1' },
  { key: 'in-progress', label: 'Processing', color: '#B45309' },
  { key: 'todo', label: 'Backlog', color: '#525252' },
] as const;

const PRIORITY_META = [
  { key: 'critical', label: 'Critical', color: '#B91C1C' },
  { key: 'high', label: 'High', color: '#B45309' },
  { key: 'medium', label: 'Medium', color: '#0369A1' },
  { key: 'low', label: 'Low', color: '#525252' },
] as const;

function truncateLabel(value: string, maxLen = 16): string {
  if (value.length <= maxLen) return value;
  return `${value.slice(0, maxLen - 1)}…`;
}

function getTaskLob(task: TaskItem, fallbackLob?: string): string {
  return task.lob?.trim() || fallbackLob?.trim() || UNASSIGNED;
}

function getTaskProcess(task: TaskItem, fallbackProcess?: string): string {
  return task.process?.trim() || fallbackProcess?.trim() || UNASSIGNED;
}

function getTaskSubProcess(task: TaskItem, fallbackSubProcess?: string): string {
  return task.subProcess?.trim() || fallbackSubProcess?.trim() || UNASSIGNED;
}

export default function Dashboard({
  projects,
  projectsLoaded,
  activeProject,
  tasks,
  activities,
  isSeeding,
  searchQuery = '',
  onSeedStarter,
  onNavigateToProjects,
}: DashboardProps) {
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [selectedLob, setSelectedLob] = useState('');
  const [selectedProcess, setSelectedProcess] = useState('');
  const [selectedSubProcess, setSelectedSubProcess] = useState('');
  const [processChartMode, setProcessChartMode] = useState<'process' | 'subProcess'>('process');

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Compute cascading taxonomy options strictly from active tasks so every filter yields real rows
  const taxonomyOptions = useMemo(() => {
    const lobSet = new Set<string>();
    const processSet = new Set<string>();
    const subProcessSet = new Set<string>();

    tasks.forEach((task) => {
      const lob = getTaskLob(task, activeProject?.lob);
      const proc = getTaskProcess(task, activeProject?.process);
      const sub = getTaskSubProcess(task, activeProject?.subProcess);

      lobSet.add(lob);
      if (!selectedLob || lob === selectedLob) {
        processSet.add(proc);
      }
      if ((!selectedLob || lob === selectedLob) && (!selectedProcess || proc === selectedProcess)) {
        subProcessSet.add(sub);
      }
    });

    const sortWithUnassignedLast = (arr: string[]) =>
      arr.sort((a, b) => {
        if (a === UNASSIGNED) return 1;
        if (b === UNASSIGNED) return -1;
        return a.localeCompare(b);
      });

    return {
      lobs: sortWithUnassignedLast(Array.from(lobSet)),
      processes: sortWithUnassignedLast(Array.from(processSet)),
      subProcesses: sortWithUnassignedLast(Array.from(subProcessSet)),
    };
  }, [tasks, activeProject, selectedLob, selectedProcess]);

  const handleLobChange = (value: string) => {
    setSelectedLob(value);
    setSelectedProcess('');
    setSelectedSubProcess('');
  };

  const handleProcessChange = (value: string) => {
    setSelectedProcess(value);
    setSelectedSubProcess('');
  };

  const hasActiveFilters = Boolean(selectedLob || selectedProcess || selectedSubProcess);

  const resetFilters = () => {
    setSelectedLob('');
    setSelectedProcess('');
    setSelectedSubProcess('');
  };

  // Tasks filtered by cascading LOB -> Process -> Sub-Process + global search
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const lob = getTaskLob(task, activeProject?.lob);
      const proc = getTaskProcess(task, activeProject?.process);
      const sub = getTaskSubProcess(task, activeProject?.subProcess);

      if (selectedLob && lob !== selectedLob) return false;
      if (selectedProcess && proc !== selectedProcess) return false;
      if (selectedSubProcess && sub !== selectedSubProcess) return false;

      if (normalizedQuery) {
        const matches =
          task.title.toLowerCase().includes(normalizedQuery) ||
          task.assigneeName.toLowerCase().includes(normalizedQuery) ||
          lob.toLowerCase().includes(normalizedQuery) ||
          proc.toLowerCase().includes(normalizedQuery) ||
          sub.toLowerCase().includes(normalizedQuery);
        if (!matches) return false;
      }

      return true;
    });
  }, [tasks, activeProject, selectedLob, selectedProcess, selectedSubProcess, normalizedQuery]);

  // 1. Live KPI metrics
  const metrics = useMemo(() => {
    const inFlight = filteredTasks.filter(
      (t) => t.status === 'in-progress' || t.status === 'review'
    ).length;
    const backlog = filteredTasks.filter((t) => t.status === 'todo').length;
    const done = filteredTasks.filter((t) => t.status === 'done').length;
    const completionPct =
      filteredTasks.length > 0 ? Math.round((done / filteredTasks.length) * 100) : 0;
    const highPriorityOpen = filteredTasks.filter(
      (t) => t.status !== 'done' && (t.priority === 'critical' || t.priority === 'high')
    ).length;

    const uniqueLobs = new Set(
      filteredTasks
        .map((t) => getTaskLob(t, activeProject?.lob))
        .filter((v) => v !== UNASSIGNED)
    ).size;
    const uniqueProcesses = new Set(
      filteredTasks
        .map((t) => getTaskProcess(t, activeProject?.process))
        .filter((v) => v !== UNASSIGNED)
    ).size;
    const uniqueSubProcesses = new Set(
      filteredTasks
        .map((t) => getTaskSubProcess(t, activeProject?.subProcess))
        .filter((v) => v !== UNASSIGNED)
    ).size;

    return {
      inFlight,
      backlog,
      done,
      completionPct,
      highPriorityOpen,
      uniqueLobs,
      uniqueProcesses,
      uniqueSubProcesses,
    };
  }, [filteredTasks, activeProject]);

  // 2. 7-Day Velocity History (live tasks updated + activity logs)
  const velocityData = useMemo(() => {
    const today = new Date();
    const days = Array.from({ length: 7 }, (_, i) => subDays(today, 6 - i));

    return days.map((day) => {
      const tasksTouched = filteredTasks.filter((t) => {
        const dt = t.updatedAt?.toDate?.() ?? t.createdAt?.toDate?.();
        return dt ? isSameDay(dt, day) : false;
      }).length;

      const actionsCount = hasActiveFilters
        ? 0
        : activities.filter((a) => {
            const dt = a.createdAt?.toDate?.();
            return dt ? isSameDay(dt, day) : false;
          }).length;

      return {
        name: format(day, 'EEE'),
        tasksTouched,
        actionsCount,
        total: tasksTouched + actionsCount,
      };
    });
  }, [filteredTasks, activities, hasActiveFilters]);

  const totalWeeklyEvents = velocityData.reduce((sum, d) => sum + d.total, 0);

  // 3. Workflow Stage Breakdown (Donut)
  const stageBreakdown = useMemo(() => {
    return STAGE_META.map((stage) => {
      const count = filteredTasks.filter((t) => t.status === stage.key).length;
      const pct = filteredTasks.length > 0 ? Math.round((count / filteredTasks.length) * 100) : 0;
      return {
        key: stage.key,
        name: stage.label,
        value: count,
        pct,
        color: stage.color,
      };
    });
  }, [filteredTasks]);

  const nonZeroStages = stageBreakdown.filter((s) => s.value > 0);

  // 4. Tasks by Line of Business (Stacked Bar)
  const lobChartData = useMemo(() => {
    const map = new Map<
      string,
      { fullName: string; name: string; deployed: number; inFlight: number; backlog: number; total: number }
    >();

    filteredTasks.forEach((task) => {
      const lob = getTaskLob(task, activeProject?.lob);
      const entry = map.get(lob) ?? {
        fullName: lob,
        name: truncateLabel(lob, 15),
        deployed: 0,
        inFlight: 0,
        backlog: 0,
        total: 0,
      };

      if (task.status === 'done') entry.deployed += 1;
      else if (task.status === 'in-progress' || task.status === 'review') entry.inFlight += 1;
      else entry.backlog += 1;
      entry.total += 1;

      map.set(lob, entry);
    });

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredTasks, activeProject]);

  // 5. Priority Distribution (Bar)
  const priorityChartData = useMemo(() => {
    return PRIORITY_META.map((p) => {
      const open = filteredTasks.filter((t) => t.priority === p.key && t.status !== 'done').length;
      const done = filteredTasks.filter((t) => t.priority === p.key && t.status === 'done').length;
      return {
        name: p.label,
        total: open + done,
        open,
        done,
        color: p.color,
      };
    });
  }, [filteredTasks]);

  // 6. Process / Sub-Process Workload (Horizontal Stacked Bar)
  const processChartData = useMemo(() => {
    const map = new Map<
      string,
      { fullName: string; name: string; deployed: number; open: number; total: number }
    >();

    filteredTasks.forEach((task) => {
      const key =
        processChartMode === 'process'
          ? getTaskProcess(task, activeProject?.process)
          : getTaskSubProcess(task, activeProject?.subProcess);

      const entry = map.get(key) ?? {
        fullName: key,
        name: truncateLabel(key, 18),
        deployed: 0,
        open: 0,
        total: 0,
      };

      if (task.status === 'done') entry.deployed += 1;
      else entry.open += 1;
      entry.total += 1;

      map.set(key, entry);
    });

    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 7);
  }, [filteredTasks, activeProject, processChartMode]);

  // 7. Assignee Workload (Horizontal Stacked Bar)
  const assigneeChartData = useMemo(() => {
    const map = new Map<
      string,
      { fullName: string; name: string; deployed: number; open: number; total: number }
    >();

    filteredTasks.forEach((task) => {
      const assignee = task.assigneeName?.trim() || 'Unassigned';
      const entry = map.get(assignee) ?? {
        fullName: assignee,
        name: truncateLabel(assignee, 16),
        deployed: 0,
        open: 0,
        total: 0,
      };

      if (task.status === 'done') entry.deployed += 1;
      else entry.open += 1;
      entry.total += 1;

      map.set(assignee, entry);
    });

    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 7);
  }, [filteredTasks]);

  // 8. 3-Tier LOB / Process / Sub-Process Matrix
  const taxonomyMatrix = useMemo(() => {
    const map = new Map<
      string,
      {
        lob: string;
        process: string;
        subProcess: string;
        open: number;
        done: number;
        total: number;
      }
    >();

    filteredTasks.forEach((task) => {
      const lob = getTaskLob(task, activeProject?.lob);
      const process = getTaskProcess(task, activeProject?.process);
      const subProcess = getTaskSubProcess(task, activeProject?.subProcess);
      const compositeKey = `${lob}::${process}::${subProcess}`;

      const row = map.get(compositeKey) ?? {
        lob,
        process,
        subProcess,
        open: 0,
        done: 0,
        total: 0,
      };

      if (task.status === 'done') row.done += 1;
      else row.open += 1;
      row.total += 1;

      map.set(compositeKey, row);
    });

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredTasks, activeProject]);

  // Live Activity Feed
  const filteredActivity = activities.filter((item) => {
    if (!normalizedQuery) return true;
    return (
      item.actorName.toLowerCase().includes(normalizedQuery) ||
      item.action.toLowerCase().includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery)
    );
  });

  const visibleActivity = showAllActivity
    ? filteredActivity
    : filteredActivity.slice(0, 6);

  const projectTaxonomyTrail = [
    activeProject?.lob,
    activeProject?.process,
    activeProject?.subProcess,
  ]
    .filter(Boolean)
    .join(' · ');

  if (!projectsLoaded) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-56 bg-[#141414]/10 rounded-lg" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-white/50 rounded-2xl border border-[#141414]/10" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-[320px] bg-white/50 rounded-2xl border border-[#141414]/10" />
          <div className="h-[320px] bg-white/50 rounded-2xl border border-[#141414]/10" />
        </div>
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="max-w-lg w-full bg-white/75 border border-[#141414]/10 rounded-3xl p-6 sm:p-10 text-center space-y-6">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#141414] text-[#E4E3E0] flex items-center justify-center">
            <Sparkles size={22} />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-serif italic text-balance">
              Initialize Your Workspace
            </h1>
            <p className="text-sm text-[#141414]/60 leading-relaxed">
              Your Firestore workspace is connected and ready. Start from a clean slate or load a sample project with LOBs, processes, sub-processes, tasks, and blueprints.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={onNavigateToProjects}
              className="min-h-[46px] px-5 py-2.5 bg-[#141414] text-[#E4E3E0] rounded-xl text-xs sm:text-sm font-mono uppercase tracking-tight flex items-center justify-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Plus size={16} />
              Create First Project
            </button>
            <button
              onClick={onSeedStarter}
              disabled={isSeeding}
              className="min-h-[46px] px-5 py-2.5 bg-white border border-[#141414]/15 text-[#141414] rounded-xl text-xs sm:text-sm font-mono uppercase tracking-tight flex items-center justify-center gap-2 hover:bg-[#141414]/5 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isSeeding ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Sparkles size={16} />
              )}
              {isSeeding ? 'Loading...' : 'Load Starter Workspace'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 lg:space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-serif italic mb-1 text-balance">
            {activeProject ? activeProject.name : 'Systems Overview'}
          </h1>
          <p className="text-[#141414]/55 text-xs sm:text-sm truncate">
            {activeProject?.description || 'Live sprint metrics and delivery activity'}
          </p>
          {projectTaxonomyTrail && (
            <p className="mt-1 text-[11px] font-mono text-[#141414]/50 truncate">
              {projectTaxonomyTrail}
            </p>
          )}
        </div>
        <div className="text-xs font-mono text-emerald-700 whitespace-nowrap shrink-0 tabular-nums">
          {hasActiveFilters
            ? `Filtered · ${filteredTasks.length} of ${tasks.length} tasks`
            : `${
                activeProject?.status === 'completed'
                  ? 'Completed'
                  : activeProject?.status === 'archived'
                    ? 'Archived'
                    : 'Live Sync'
              } · ${tasks.length} tasks`}
        </div>
      </div>

      {/* Cascading LOB -> Process -> Sub-Process Filter Bar */}
      <div className="bg-white/60 border border-[#141414]/10 rounded-2xl p-3.5 sm:p-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-[#141414]/55 shrink-0">
            <Filter size={13} />
            <span>Slice By Hierarchy</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
            <label className="flex flex-col gap-1 min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#141414]/45">
                LOB
              </span>
              <select
                value={selectedLob}
                onChange={(e) => handleLobChange(e.target.value)}
                aria-label="Filter dashboard by Line of Business"
                className="min-h-[42px] w-full bg-white border border-[#141414]/15 rounded-xl px-3 text-xs font-mono text-[#141414] focus:outline-none focus:border-[#141414]/50"
              >
                <option value="">All LOBs ({taxonomyOptions.lobs.length})</option>
                {taxonomyOptions.lobs.map((lob) => (
                  <option key={lob} value={lob}>
                    {lob}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#141414]/45">
                Process
              </span>
              <select
                value={selectedProcess}
                onChange={(e) => handleProcessChange(e.target.value)}
                aria-label="Filter dashboard by Process"
                className="min-h-[42px] w-full bg-white border border-[#141414]/15 rounded-xl px-3 text-xs font-mono text-[#141414] focus:outline-none focus:border-[#141414]/50"
              >
                <option value="">All Processes ({taxonomyOptions.processes.length})</option>
                {taxonomyOptions.processes.map((proc) => (
                  <option key={proc} value={proc}>
                    {proc}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#141414]/45">
                Sub-Process
              </span>
              <select
                value={selectedSubProcess}
                onChange={(e) => setSelectedSubProcess(e.target.value)}
                aria-label="Filter dashboard by Sub-Process"
                className="min-h-[42px] w-full bg-white border border-[#141414]/15 rounded-xl px-3 text-xs font-mono text-[#141414] focus:outline-none focus:border-[#141414]/50"
              >
                <option value="">
                  All Sub-Processes ({taxonomyOptions.subProcesses.length})
                </option>
                {taxonomyOptions.subProcesses.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="min-h-[42px] lg:self-end px-3.5 rounded-xl border border-[#141414]/15 bg-white hover:bg-[#141414] hover:text-[#E4E3E0] transition-colors text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-1.5 shrink-0"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Live Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
        <MetricCard
          label="In Progress"
          value={String(metrics.inFlight)}
          sublabel={`${metrics.backlog} in backlog`}
          icon={<Activity size={18} />}
        />
        <MetricCard
          label="Tasks Done"
          value={String(metrics.done)}
          sublabel={`of ${filteredTasks.length} shown`}
          icon={<CheckCircle2 size={18} />}
          trend={`${metrics.completionPct}%`}
        />
        <MetricCard
          label="LOB Coverage"
          value={String(metrics.uniqueLobs)}
          sublabel={`${metrics.uniqueProcesses} proc · ${metrics.uniqueSubProcesses} sub`}
          icon={<Layers size={18} />}
        />
        <MetricCard
          label="High Priority"
          value={String(metrics.highPriorityOpen)}
          sublabel={metrics.highPriorityOpen === 0 ? 'All clear' : 'Open urgent'}
          icon={<AlertCircle size={18} />}
        />
      </div>

      {/* Row 1: 7-Day Velocity + Workflow Stage Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-2 bg-white/60 border border-[#141414]/10 rounded-2xl p-4 sm:p-6 flex flex-col h-[290px] sm:h-[340px]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-xs font-mono uppercase tracking-widest text-[#141414]/55">
              7-Day Velocity History
            </h2>
            <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums text-[#141414]/55">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#141414] inline-block" />
                Tasks
              </span>
              {!hasActiveFilters && (
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-[#047857] inline-block" />
                  Activity
                </span>
              )}
              <span>{totalWeeklyEvents} total</span>
            </div>
          </div>
          <div className="flex-1 min-h-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={velocityData}
                margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="colorTasksTouched" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#141414" stopOpacity={0.16} />
                    <stop offset="95%" stopColor="#141414" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorActions" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#047857" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#047857" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#141414"
                  strokeOpacity={0.07}
                />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#525252' }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#525252' }}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#E4E3E0' }} />
                <Area
                  type="monotone"
                  dataKey="tasksTouched"
                  name="Tasks Updated"
                  stroke="#141414"
                  fillOpacity={1}
                  fill="url(#colorTasksTouched)"
                  strokeWidth={2}
                />
                {!hasActiveFilters && (
                  <Area
                    type="monotone"
                    dataKey="actionsCount"
                    name="Workspace Events"
                    stroke="#047857"
                    fillOpacity={1}
                    fill="url(#colorActions)"
                    strokeWidth={1.75}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Workflow Stage Breakdown (Donut) */}
        <div className="bg-white/60 border border-[#141414]/10 rounded-2xl p-4 sm:p-6 flex flex-col h-[310px] sm:h-[340px]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-mono uppercase tracking-widest text-[#141414]/55">
              Workflow Stages
            </h2>
            <span className="text-[11px] font-mono tabular-nums text-[#141414]/50">
              {filteredTasks.length} tasks
            </span>
          </div>

          {nonZeroStages.length > 0 ? (
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-3">
              <div className="relative flex-1 min-h-[150px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroStages}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="58%"
                      outerRadius="85%"
                      paddingAngle={2}
                      stroke="none"
                    >
                      {nonZeroStages.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      itemStyle={{ color: '#E4E3E0' }}
                      formatter={(value: number | string) => [`${value} tasks`, 'Count']}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-serif italic tabular-nums">
                    {metrics.completionPct}%
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#141414]/50">
                    Deployed
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] font-mono tabular-nums pt-1 border-t border-[#141414]/10">
                {stageBreakdown.map((stage) => (
                  <div key={stage.key} className="flex items-center justify-between gap-2 min-w-0">
                    <span className="flex items-center gap-1.5 truncate text-[#141414]/75">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: stage.color }}
                      />
                      <span className="truncate">{stage.name}</span>
                    </span>
                    <span className="text-[#141414] font-semibold shrink-0">{stage.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyChartState message="No tasks match the current filter." />
          )}
        </div>
      </div>

      {/* Row 2: Tasks by LOB (Stacked Bar) + Priority Distribution (Bar) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Tasks by Line of Business */}
        <div className="bg-white/60 border border-[#141414]/10 rounded-2xl p-4 sm:p-6 flex flex-col h-[310px] sm:h-[340px]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-xs font-mono uppercase tracking-widest text-[#141414]/55">
                Tasks by Line of Business (LOB)
              </h2>
              <p className="text-[11px] text-[#141414]/45 mt-0.5">
                Click a bar to drill into that LOB
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono text-[#141414]/60">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#047857]" />
                Done
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#B45309]" />
                Active
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#A3A3A3]" />
                Todo
              </span>
            </div>
          </div>

          {lobChartData.length > 0 ? (
            <div className="flex-1 min-h-0 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={lobChartData}
                  margin={{ top: 8, right: 8, left: -22, bottom: 8 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#141414"
                    strokeOpacity={0.07}
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    tick={{ fontSize: 10, fontFamily: 'monospace', fill: '#525252' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#525252' }}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    itemStyle={{ color: '#E4E3E0' }}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.fullName ?? ''
                    }
                  />
                  <Bar
                    dataKey="deployed"
                    name="Deployed"
                    stackId="lob"
                    fill="#047857"
                    cursor="pointer"
                    onClick={(data) => {
                      const clickedLob = data?.payload?.fullName as string | undefined;
                      if (clickedLob) {
                        handleLobChange(selectedLob === clickedLob ? '' : clickedLob);
                      }
                    }}
                  />
                  <Bar
                    dataKey="inFlight"
                    name="In Flight"
                    stackId="lob"
                    fill="#B45309"
                    cursor="pointer"
                    onClick={(data) => {
                      const clickedLob = data?.payload?.fullName as string | undefined;
                      if (clickedLob) {
                        handleLobChange(selectedLob === clickedLob ? '' : clickedLob);
                      }
                    }}
                  />
                  <Bar
                    dataKey="backlog"
                    name="Backlog"
                    stackId="lob"
                    fill="#A3A3A3"
                    radius={[4, 4, 0, 0]}
                    cursor="pointer"
                    onClick={(data) => {
                      const clickedLob = data?.payload?.fullName as string | undefined;
                      if (clickedLob) {
                        handleLobChange(selectedLob === clickedLob ? '' : clickedLob);
                      }
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="Add tasks with a Line of Business to populate this chart." />
          )}
        </div>

        {/* Priority Distribution */}
        <div className="bg-white/60 border border-[#141414]/10 rounded-2xl p-4 sm:p-6 flex flex-col h-[310px] sm:h-[340px]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xs font-mono uppercase tracking-widest text-[#141414]/55">
                Priority Distribution
              </h2>
              <p className="text-[11px] text-[#141414]/45 mt-0.5">
                Task volume across urgency levels
              </p>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#141414]/50">
              {metrics.highPriorityOpen} urgent open
            </span>
          </div>

          {filteredTasks.length > 0 ? (
            <div className="flex-1 min-h-0 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={priorityChartData}
                  margin={{ top: 8, right: 8, left: -22, bottom: 8 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#141414"
                    strokeOpacity={0.07}
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#525252' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#525252' }}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    itemStyle={{ color: '#E4E3E0' }}
                    formatter={(value: number | string, _name, item) => [
                      `${value} total (${item?.payload?.open ?? 0} open · ${item?.payload?.done ?? 0} done)`,
                      'Tasks',
                    ]}
                  />
                  <Bar dataKey="total" name="Tasks" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {priorityChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="No tasks match the current filter." />
          )}
        </div>
      </div>

      {/* Row 3: Process / Sub-Process Workload + Assignee Workload */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Process vs Sub-Process Horizontal Bar */}
        <div className="bg-white/60 border border-[#141414]/10 rounded-2xl p-4 sm:p-6 flex flex-col h-[320px] sm:h-[360px]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-xs font-mono uppercase tracking-widest text-[#141414]/55">
              {processChartMode === 'process' ? 'Process Workload' : 'Sub-Process Workload'}
            </h2>
            <div className="inline-flex rounded-lg border border-[#141414]/15 bg-white p-0.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setProcessChartMode('process')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  processChartMode === 'process'
                    ? 'bg-[#141414] text-[#E4E3E0]'
                    : 'text-[#141414]/65 hover:text-[#141414]'
                }`}
              >
                Process
              </button>
              <button
                type="button"
                onClick={() => setProcessChartMode('subProcess')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  processChartMode === 'subProcess'
                    ? 'bg-[#141414] text-[#E4E3E0]'
                    : 'text-[#141414]/65 hover:text-[#141414]'
                }`}
              >
                Sub-Process
              </button>
            </div>
          </div>

          {processChartData.length > 0 ? (
            <div className="flex-1 min-h-0 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={processChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 12, left: 8, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="#141414"
                    strokeOpacity={0.07}
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#525252' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={118}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fontFamily: 'monospace', fill: '#404040' }}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    itemStyle={{ color: '#E4E3E0' }}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.fullName ?? ''
                    }
                  />
                  <Bar
                    dataKey="deployed"
                    name="Deployed"
                    stackId="proc"
                    fill="#047857"
                    barSize={18}
                  />
                  <Bar
                    dataKey="open"
                    name="Open"
                    stackId="proc"
                    fill="#141414"
                    radius={[0, 4, 4, 0]}
                    barSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="Tag tasks with a process or sub-process to see volume here." />
          )}
        </div>

        {/* Developer / Assignee Workload */}
        <div className="bg-white/60 border border-[#141414]/10 rounded-2xl p-4 sm:p-6 flex flex-col h-[320px] sm:h-[360px]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-xs font-mono uppercase tracking-widest text-[#141414]/55">
              Workload by Assignee
            </h2>
            <div className="flex items-center gap-3 text-[11px] font-mono text-[#141414]/60">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#047857]" />
                Done
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#0369A1]" />
                Open
              </span>
            </div>
          </div>

          {assigneeChartData.length > 0 ? (
            <div className="flex-1 min-h-0 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={assigneeChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 12, left: 8, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="#141414"
                    strokeOpacity={0.07}
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#525252' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={108}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fontFamily: 'monospace', fill: '#404040' }}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    itemStyle={{ color: '#E4E3E0' }}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.fullName ?? ''
                    }
                  />
                  <Bar
                    dataKey="deployed"
                    name="Deployed"
                    stackId="dev"
                    fill="#047857"
                    barSize={18}
                  />
                  <Bar
                    dataKey="open"
                    name="Open"
                    stackId="dev"
                    fill="#0369A1"
                    radius={[0, 4, 4, 0]}
                    barSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="No assigned tasks in this slice." />
          )}
        </div>
      </div>

      {/* Row 4: Full LOB / Process / Sub-Process Matrix + Live Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-2 bg-white/60 border border-[#141414]/10 rounded-2xl p-4 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-xs font-mono uppercase tracking-widest text-[#141414]/55">
              LOB · Process · Sub-Process Breakdown
            </h2>
            <span className="text-[11px] font-mono tabular-nums text-[#141414]/50">
              {taxonomyMatrix.length} {taxonomyMatrix.length === 1 ? 'stream' : 'streams'}
            </span>
          </div>

          {taxonomyMatrix.length > 0 ? (
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-left border-collapse min-w-[480px]">
                <thead>
                  <tr className="border-b border-[#141414]/10 text-[10px] font-mono uppercase tracking-wider text-[#141414]/50">
                    <th className="py-2 pr-3 font-normal">LOB</th>
                    <th className="py-2 pr-3 font-normal">Process</th>
                    <th className="py-2 pr-3 font-normal">Sub-Process</th>
                    <th className="py-2 px-2 font-normal text-right">Open</th>
                    <th className="py-2 px-2 font-normal text-right">Done</th>
                    <th className="py-2 pl-3 font-normal text-right w-28">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#141414]/8 text-xs">
                  {taxonomyMatrix.map((row) => {
                    const pct = row.total > 0 ? Math.round((row.done / row.total) * 100) : 0;
                    const isSelectedRow =
                      selectedLob === row.lob &&
                      selectedProcess === row.process &&
                      selectedSubProcess === row.subProcess;

                    return (
                      <tr
                        key={`${row.lob}-${row.process}-${row.subProcess}`}
                        onClick={() => {
                          if (isSelectedRow) {
                            resetFilters();
                          } else {
                            setSelectedLob(row.lob);
                            setSelectedProcess(row.process);
                            setSelectedSubProcess(row.subProcess);
                          }
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelectedRow
                            ? 'bg-[#141414]/8'
                            : 'hover:bg-[#141414]/[0.03]'
                        }`}
                      >
                        <td className="py-2.5 pr-3 font-medium text-[#141414]">
                          {row.lob}
                        </td>
                        <td className="py-2.5 pr-3 text-[#141414]/75">{row.process}</td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-[#141414]/65">
                          {row.subProcess}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#141414]/75">
                          {row.open}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                          {row.done}
                        </td>
                        <td className="py-2.5 pl-3">
                          <div className="flex items-center justify-end gap-2">
                            <div className="w-14 h-1.5 bg-[#141414]/10 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#047857] rounded-full transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] tabular-nums text-[#141414]/70 w-8 text-right">
                              {pct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyChartState message="No LOB, Process, or Sub-Process entries in this filter." />
          )}
        </div>

        {/* Real-time Activity Log */}
        <div className="bg-white/60 border border-[#141414]/10 rounded-2xl p-4 sm:p-6 flex flex-col">
          <h2 className="text-xs font-mono uppercase tracking-widest text-[#141414]/55 mb-4 sm:mb-5">
            Live Activity Feed
          </h2>
          <div className="flex-1 space-y-3.5 font-mono text-xs">
            {visibleActivity.length > 0 ? (
              visibleActivity.map((item) => {
                const timestamp = item.createdAt?.toDate?.();
                const formattedTime = timestamp
                  ? isSameDay(timestamp, new Date())
                    ? format(timestamp, 'HH:mm')
                    : format(timestamp, 'MMM d, HH:mm')
                  : 'now';
                return (
                  <ActivityItem
                    key={item.id}
                    time={formattedTime}
                    user={item.actorName}
                    action={item.action}
                  />
                );
              })
            ) : (
              <p className="text-[#141414]/50 py-6 text-center">
                {normalizedQuery
                  ? 'No matching activity entries.'
                  : 'Actions on tasks, blueprints, and team members appear here live.'}
              </p>
            )}
          </div>
          {filteredActivity.length > 6 && (
            <button
              onClick={() => setShowAllActivity((prev) => !prev)}
              className="mt-5 min-h-[40px] text-xs font-mono uppercase tracking-widest text-[#141414]/55 hover:text-[#141414] transition-colors flex items-center justify-center gap-2 underline underline-offset-4"
            >
              {showAllActivity ? 'Show less' : `View all (${filteredActivity.length})`}
              <ArrowUpRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const TOOLTIP_STYLE = {
  backgroundColor: '#141414',
  border: 'none',
  borderRadius: '10px',
  color: '#E4E3E0',
  fontSize: '12px',
};

function EmptyChartState({ message }: { message: string }) {
  return (
    <div className="flex-1 flex items-center justify-center text-center px-4">
      <p className="text-xs font-mono text-[#141414]/45">{message}</p>
    </div>
  );
}

interface MetricCardProps {
  label: string;
  value: string;
  sublabel: string;
  icon: React.ReactNode;
  trend?: string;
}

function MetricCard({ label, value, sublabel, icon, trend }: MetricCardProps) {
  return (
    <div className="bg-white/60 border border-[#141414]/10 rounded-2xl p-4 sm:p-5 lg:p-6 hover:bg-white transition-colors">
      <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
        <div className="p-2 bg-[#141414]/5 rounded-lg text-[#141414] shrink-0">
          {icon}
        </div>
        {trend && (
          <span className="text-[11px] font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap">
            {trend}
          </span>
        )}
      </div>
      <div className="space-y-1 min-w-0">
        <p className="text-[#141414]/55 font-mono text-[10px] sm:text-[11px] uppercase tracking-wider truncate">
          {label}
        </p>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p className="text-2xl sm:text-3xl font-serif italic tabular-nums">{value}</p>
          <p className="text-[11px] text-[#141414]/45 truncate">{sublabel}</p>
        </div>
      </div>
    </div>
  );
}

function ActivityItem({
  time,
  user,
  action,
}: {
  time: string;
  user: string;
  action: string;
}) {
  return (
    <div className="flex gap-3 group items-start">
      <span className="text-[#141414]/40 tabular-nums shrink-0 pt-0.5">{time}</span>
      <p className="min-w-0 flex-1 border-l border-[#141414]/10 pl-3 group-hover:border-[#141414]/30 transition-colors leading-relaxed break-words">
        <span className="font-semibold text-[#141414]">{user}</span>{' '}
        <span className="text-[#141414]/75">{action}</span>
      </p>
    </div>
  );
}
