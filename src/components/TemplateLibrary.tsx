import { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Check,
  Code2,
  Globe,
  Database,
  Terminal,
  X,
  Trash2,
  Rocket,
  Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/src/lib/utils';
import TaxonomySelector from './TaxonomySelector';
import type {
  BlueprintTemplate,
  Project,
  TemplateCategory,
} from '@/src/types/workspace';

interface TemplateLibraryProps {
  templates: BlueprintTemplate[];
  templatesLoaded: boolean;
  activeProject: Project | null;
  globalSearch?: string;
  quickCreateSignal?: number;
  onCreateTemplate: (input: {
    name: string;
    description: string;
    category: TemplateCategory;
    lob?: string;
    process?: string;
    subProcess?: string;
    defaultTasks: string[];
  }) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
  onApplyTemplate: (template: BlueprintTemplate) => Promise<number | undefined>;
}

const CATEGORIES = ['All', 'Frontend', 'Backend', 'Infrastructure', 'Data'] as const;

export default function TemplateLibrary({
  templates,
  templatesLoaded,
  activeProject,
  globalSearch = '',
  quickCreateSignal = 0,
  onCreateTemplate,
  onDeleteTemplate,
  onApplyTemplate,
}: TemplateLibraryProps) {
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [localSearch, setLocalSearch] = useState('');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [catInput, setCatInput] = useState<TemplateCategory>('Frontend');
  const [lobInput, setLobInput] = useState('');
  const [processInput, setProcessInput] = useState('');
  const [subProcessInput, setSubProcessInput] = useState('');
  const [tasksInput, setTasksInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (quickCreateSignal > 0) {
      setIsCreating(true);
    }
  }, [quickCreateSignal]);

  const query = (localSearch || globalSearch).trim().toLowerCase();

  const filteredTemplates = templates.filter((tmp) => {
    const matchesCategory =
      activeCategory === 'All' || tmp.category === activeCategory;
    const matchesSearch =
      !query ||
      tmp.name.toLowerCase().includes(query) ||
      tmp.description.toLowerCase().includes(query) ||
      tmp.category.toLowerCase().includes(query) ||
      (tmp.lob || '').toLowerCase().includes(query) ||
      (tmp.process || '').toLowerCase().includes(query) ||
      (tmp.subProcess || '').toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  const handleApply = async (tmp: BlueprintTemplate) => {
    if (!activeProject || applyingId) return;
    setApplyingId(tmp.id);
    try {
      const count = await onApplyTemplate(tmp);
      setAppliedBanner(
        `Added ${count ?? 0} task${count === 1 ? '' : 's'} from "${tmp.name}" to ${activeProject.name}.`
      );
      window.setTimeout(() => setAppliedBanner(null), 3200);
    } finally {
      setApplyingId(null);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || saving) return;
    setSaving(true);
    try {
      const parsedTasks = tasksInput
        .split(/\r?\n|,/)
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 20);

      await onCreateTemplate({
        name: nameInput,
        description:
          descInput.trim() || 'Custom engineering blueprint ready for sprint kickoff.',
        category: catInput,
        lob: lobInput,
        process: processInput,
        subProcess: subProcessInput,
        defaultTasks: parsedTasks,
      });
      setNameInput('');
      setDescInput('');
      setLobInput('');
      setProcessInput('');
      setSubProcessInput('');
      setTasksInput('');
      setIsCreating(false);
      setActiveCategory('All');
    } finally {
      setSaving(false);
    }
  };

  if (!templatesLoaded) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-56 bg-[#141414]/10 rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 bg-white/50 rounded-2xl border border-[#141414]/10" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 lg:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-serif italic mb-1.5 text-balance">
            Work Blueprints
          </h1>
          <p className="text-[#141414]/55 text-xs sm:text-sm">
            {activeProject
              ? `Apply reusable task checklists directly into ${activeProject.name}`
              : 'Reusable architectures saved to your workspace'}
          </p>
        </div>
        <button
          onClick={() => setIsCreating((prev) => !prev)}
          className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 py-2 bg-[#141414] text-[#E4E3E0] rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all font-mono uppercase tracking-tight whitespace-nowrap shrink-0"
        >
          <Plus size={18} />
          New Template
        </button>
      </div>

      {/* Confirmation Banner */}
      <AnimatePresence>
        {appliedBanner && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="bg-emerald-900 text-white px-4 py-3 rounded-xl text-xs font-mono flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <Check size={15} className="shrink-0" />
              <span>{appliedBanner}</span>
            </div>
            <button
              onClick={() => setAppliedBanner(null)}
              aria-label="Dismiss message"
              className="p-1 opacity-75 hover:opacity-100"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Template Form */}
      <AnimatePresence>
        {isCreating && (
          <motion.form
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onSubmit={handleCreateTemplate}
            className="bg-white border border-[#141414]/15 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-serif italic">New Blueprint</h2>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                aria-label="Close new blueprint form"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#141414]/50 hover:bg-[#141414]/5"
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="text"
                autoFocus
                required
                maxLength={100}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Blueprint name (e.g., Auth Microservice)"
                className="sm:col-span-5 min-h-[44px] px-3.5 py-2 bg-[#141414]/5 rounded-xl text-base sm:text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
              />
              <select
                value={catInput}
                onChange={(e) => setCatInput(e.target.value as TemplateCategory)}
                aria-label="Blueprint category"
                className="sm:col-span-3 min-h-[44px] px-3 py-2 bg-[#141414]/5 rounded-xl text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
              >
                <option value="Frontend">Frontend</option>
                <option value="Backend">Backend</option>
                <option value="Infrastructure">Infrastructure</option>
                <option value="Data">Data</option>
              </select>
              <input
                type="text"
                maxLength={500}
                value={descInput}
                onChange={(e) => setDescInput(e.target.value)}
                placeholder="Short stack summary"
                className="sm:col-span-4 min-h-[44px] px-3.5 py-2 bg-[#141414]/5 rounded-xl text-base sm:text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
              />
              <div className="sm:col-span-12">
                <TaxonomySelector
                  lob={lobInput}
                  process={processInput}
                  subProcess={subProcessInput}
                  onChange={({ lob, process, subProcess }) => {
                    setLobInput(lob);
                    setProcessInput(process);
                    setSubProcessInput(subProcess);
                  }}
                />
              </div>
              <textarea
                rows={3}
                value={tasksInput}
                onChange={(e) => setTasksInput(e.target.value)}
                placeholder="Pre-defined tasks (one per line or comma-separated, up to 20)"
                className="sm:col-span-12 px-3.5 py-2.5 bg-[#141414]/5 rounded-xl text-base sm:text-sm border-none focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="min-h-[40px] px-4 py-2 text-xs font-mono uppercase rounded-lg text-[#141414]/60 hover:bg-[#141414]/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!nameInput.trim() || saving}
                className="min-h-[40px] px-4 py-2 text-xs font-mono uppercase rounded-lg bg-[#141414] text-[#E4E3E0] disabled:opacity-40 flex items-center gap-2"
              >
                {saving && <Loader2 size={14} className="animate-spin" />}
                Save Blueprint
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center gap-3 sm:gap-4 border-b border-[#141414]/10 pb-4 sm:pb-6">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 flex-1">
          {CATEGORIES.map((category) => {
            const count =
              category === 'All'
                ? templates.length
                : templates.filter((t) => t.category === category).length;
            return (
              <CategoryTab
                key={category}
                label={category}
                active={activeCategory === category}
                count={count}
                onClick={() => setActiveCategory(category)}
              />
            );
          })}
        </div>

        <div className="relative w-full md:w-56 shrink-0">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#141414]/40 pointer-events-none"
            size={15}
          />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Filter blueprints..."
            className="w-full min-h-[40px] pl-9 pr-3 py-1.5 bg-white/60 border border-[#141414]/10 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
          />
        </div>
      </div>

      {/* Cards Grid */}
      {filteredTemplates.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {filteredTemplates.map((tmp) => (
            <TemplateCard
              key={tmp.id}
              template={tmp}
              canApply={Boolean(activeProject)}
              applying={applyingId === tmp.id}
              onApply={() => handleApply(tmp)}
              onDelete={() => onDeleteTemplate(tmp.id)}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white/60 border border-[#141414]/10 rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm font-medium text-[#141414]">
            {templates.length === 0
              ? 'No work blueprints saved yet.'
              : 'No blueprints match your current filter.'}
          </p>
          {templates.length === 0 && (
            <button
              onClick={() => setIsCreating(true)}
              className="min-h-[42px] px-4 py-2 bg-[#141414] text-[#E4E3E0] rounded-xl text-xs font-mono uppercase inline-flex items-center gap-2"
            >
              <Plus size={15} />
              Create First Blueprint
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function getCategoryIcon(category: TemplateCategory) {
  switch (category) {
    case 'Infrastructure':
      return <Globe size={22} />;
    case 'Frontend':
      return <Code2 size={22} />;
    case 'Data':
      return <Database size={22} />;
    case 'Backend':
      return <Terminal size={22} />;
  }
}

function CategoryTab({
  label,
  active,
  count,
  onClick,
}: {
  label: string;
  active: boolean;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-mono uppercase tracking-tight transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0',
        active
          ? 'bg-[#141414] text-[#E4E3E0]'
          : 'text-[#141414]/55 hover:text-[#141414] hover:bg-[#141414]/5'
      )}
    >
      <span>{label}</span>
      <span className="text-[10px] tabular-nums opacity-65">({count})</span>
    </button>
  );
}

function TemplateCard({
  template,
  canApply,
  applying,
  onApply,
  onDelete,
}: {
  template: BlueprintTemplate;
  canApply: boolean;
  applying: boolean;
  onApply: () => void;
  onDelete: () => void;
}) {
  const taskCount = template.defaultTasks?.length ?? 0;
  const taxonomyTrail = [template.lob, template.process, template.subProcess]
    .filter((v) => v && v.trim())
    .join(' · ');

  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.16 }}
      className="bg-white border border-[#141414]/10 rounded-2xl p-5 sm:p-6 group hover:shadow-lg transition-shadow flex flex-col"
    >
      <div className="flex items-center justify-between gap-2 mb-5">
        <div className="w-11 h-11 bg-[#141414]/5 rounded-xl flex items-center justify-center text-[#141414] group-hover:bg-[#141414] group-hover:text-white transition-colors shrink-0">
          {getCategoryIcon(template.category)}
        </div>
        <div className="flex items-center gap-1">
          <span className="text-xs font-mono text-[#141414]/45">
            {template.category}
          </span>
          <button
            onClick={onDelete}
            aria-label={`Delete ${template.name}`}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#141414]/35 hover:text-red-700 hover:bg-red-500/10 transition-colors"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <h3 className="text-lg sm:text-xl font-serif italic mb-1.5">{template.name}</h3>
      {taxonomyTrail && (
        <p className="text-[11px] font-mono text-[#141414]/45 mb-2 truncate">
          {taxonomyTrail}
        </p>
      )}
      <p className="text-sm text-[#141414]/60 leading-relaxed mb-4 flex-1">
        {template.description}
      </p>

      {taskCount > 0 && (
        <ul className="mb-5 space-y-1 text-xs text-[#141414]/60 border-t border-[#141414]/6 pt-3">
          {template.defaultTasks.slice(0, 3).map((t, idx) => (
            <li key={idx} className="truncate font-mono text-[11px]">
              · {t}
            </li>
          ))}
          {taskCount > 3 && (
            <li className="font-mono text-[10px] text-[#141414]/40">
              +{taskCount - 3} more tasks
            </li>
          )}
        </ul>
      )}

      <div className="flex items-center justify-between gap-2 pt-4 border-t border-[#141414]/8">
        <div className="flex items-center gap-2 text-[#141414]/50 min-w-0">
          <Terminal size={14} className="shrink-0" />
          <span className="text-[11px] font-mono tabular-nums truncate">
            {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
          </span>
        </div>
        <button
          onClick={onApply}
          disabled={!canApply || applying}
          title={
            canApply
              ? 'Spawn blueprint tasks into active project'
              : 'Select or create a project first'
          }
          className="min-h-[40px] px-3.5 rounded-lg text-xs font-mono flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 bg-[#141414]/5 text-[#141414] hover:bg-[#141414] hover:text-white disabled:opacity-35"
        >
          {applying ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Rocket size={14} />
          )}
          <span>{applying ? 'Applying...' : 'Apply'}</span>
        </button>
      </div>
    </motion.div>
  );
}
