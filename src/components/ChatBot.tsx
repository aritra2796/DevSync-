import { useState, useRef, useEffect } from 'react';
import { Send, Terminal, Loader2, X, Sparkles, BrainCircuit, History } from 'lucide-react';
import { motion } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { cn } from '@/src/lib/utils';
import type { Project, SquadMember, TaskItem } from '@/src/types/workspace';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatBotProps {
  onClose: () => void;
  activeProject: Project | null;
  projectsCount: number;
  tasks: TaskItem[];
  members: SquadMember[];
}

export default function ChatBot({
  onClose,
  activeProject,
  projectsCount,
  tasks,
  members,
}: ChatBotProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: activeProject
        ? `Connected to **${activeProject.name}** (${tasks.length} tasks, ${members.length} squad members). How can I help prioritize or report on your sprint?`
        : 'Systems online. I am DevSync AI. Create or select a project and ask me for sprint prioritization, risk assessments, or reports.',
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isTyping) return;

    const userMessage = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
    setIsTyping(true);

    try {
      const completedCount = tasks.filter((t) => t.status === 'done').length;
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          context: {
            activeProject: activeProject
              ? {
                  name: activeProject.name,
                  description: activeProject.description,
                  lob: activeProject.lob || 'Unassigned',
                  process: activeProject.process || 'Unassigned',
                  subProcess: activeProject.subProcess || 'Unassigned',
                  status: activeProject.status,
                }
              : null,
            totalProjects: projectsCount,
            taskStats: {
              total: tasks.length,
              completed: completedCount,
              completionPercent:
                tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0,
            },
            tasks: tasks.slice(0, 30).map((t) => ({
              title: t.title,
              lob: t.lob || 'Unassigned',
              process: t.process || 'Unassigned',
              subProcess: t.subProcess || 'Unassigned',
              status: t.status,
              priority: t.priority,
              assignee: t.assigneeName,
              dueDate: t.dueDate,
            })),
            team: members.map((m) => ({
              name: m.name,
              specialization: m.specialization,
              status: m.status,
              tier: m.permissionTier,
            })),
          },
        }),
      });

      const data = await response.json();
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.text || 'Error communicating with AI core.' },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Connection timeout. AI core unreachable.' },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const projectLabel = activeProject?.name || 'my current workspace';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.98 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      role="dialog"
      aria-label="DevSync Intelligence chat"
      className="fixed inset-0 sm:inset-auto sm:bottom-24 sm:right-6 lg:right-8 sm:w-[390px] sm:h-[min(600px,calc(100dvh-8rem))] bg-[#E4E3E0] sm:border sm:border-[#141414]/20 rounded-none sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col z-50 sm:ring-1 sm:ring-[#141414]/10"
    >
      {/* Header */}
      <div className="px-4 py-3.5 bg-[#141414] text-[#E4E3E0] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
            <BrainCircuit size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-serif italic leading-tight truncate">
              DevSync Intelligence
            </h3>
            <span className="text-[10px] font-mono opacity-60 uppercase tracking-widest block truncate">
              {activeProject ? `Context: ${activeProject.name}` : 'Live Workspace Context'}
            </span>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close AI assistant"
          className="min-h-[44px] min-w-[44px] -mr-1.5 flex items-center justify-center hover:bg-white/10 rounded-lg transition-colors text-white/70 hover:text-white shrink-0"
        >
          <X size={20} />
        </button>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-4 scroll-smooth"
      >
        {messages.map((msg, i) => (
          <div
            key={i}
            className={cn(
              'flex flex-col max-w-[88%]',
              msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
            )}
          >
            <div
              className={cn(
                'px-4 py-3 rounded-2xl text-sm leading-relaxed break-words',
                msg.role === 'user'
                  ? 'bg-[#141414] text-[#E4E3E0] rounded-tr-none shadow-xs'
                  : 'bg-white border border-[#141414]/10 text-[#141414] rounded-tl-none shadow-xs'
              )}
            >
              <div className="markdown-body text-inherit">
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              </div>
            </div>
            <span className="text-[10px] font-mono opacity-40 uppercase mt-1 px-1">
              {msg.role === 'assistant' ? 'AI Agent' : 'You'}
            </span>
          </div>
        ))}
        {isTyping && (
          <div className="flex items-center gap-2 text-[#141414]/50 font-mono text-[11px] uppercase tracking-wider px-2">
            <Loader2 size={13} className="animate-spin" />
            Analyzing workspace...
          </div>
        )}
      </div>

      {/* Suggested Actions */}
      <div className="px-4 py-2.5 border-t border-[#141414]/10 bg-[#141414]/5 shrink-0">
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <QuickAction
            label="Prioritize Sprint"
            icon={<Sparkles size={12} />}
            onClick={() => setInput(`How should we prioritize the current tasks in ${projectLabel}?`)}
          />
          <QuickAction
            label="Status Report"
            icon={<History size={12} />}
            onClick={() => setInput(`Generate a concise progress report for ${projectLabel}.`)}
          />
          <QuickAction
            label="Risk Assessment"
            icon={<Terminal size={12} />}
            onClick={() => setInput(`Identify bottlenecks or high-priority risks in ${projectLabel}.`)}
          />
        </div>
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-4 bg-white border-t border-[#141414]/10 flex items-center gap-2 shrink-0 pb-safe"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about live sprint status..."
          className="flex-1 min-w-0 min-h-[44px] px-2 bg-transparent border-none focus:outline-none focus:ring-0 text-base sm:text-sm placeholder:text-[#141414]/35"
        />
        <button
          type="submit"
          disabled={!input.trim() || isTyping}
          aria-label="Send message"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-[#141414] text-[#E4E3E0] rounded-xl hover:opacity-90 disabled:opacity-30 transition-all shadow-sm active:scale-95 shrink-0"
        >
          <Send size={18} />
        </button>
      </form>
    </motion.div>
  );
}

function QuickAction({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#141414]/10 rounded-lg text-[11px] font-mono tracking-tight uppercase hover:bg-[#141414] hover:text-white transition-colors whitespace-nowrap shrink-0 active:scale-95"
    >
      {icon}
      {label}
    </button>
  );
}
