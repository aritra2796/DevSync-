import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  getLobOptions,
  getProcessOptions,
  getSubProcessOptions,
} from '@/src/lib/taxonomy';
import { FIELD_LIMITS } from '@/src/types/workspace';
import { cn } from '@/src/lib/utils';

const CUSTOM_SENTINEL = '__custom__';

interface TaxonomySelectorProps {
  lob: string;
  process: string;
  subProcess: string;
  onChange: (next: { lob: string; process: string; subProcess: string }) => void;
  existingLobs?: string[];
  existingProcesses?: string[];
  existingSubProcesses?: string[];
  compact?: boolean;
  variant?: 'surface' | 'subtle';
}

export default function TaxonomySelector({
  lob,
  process,
  subProcess,
  onChange,
  existingLobs = [],
  existingProcesses = [],
  existingSubProcesses = [],
  compact = false,
  variant = 'subtle',
}: TaxonomySelectorProps) {
  const [customLobMode, setCustomLobMode] = useState(false);
  const [customProcessMode, setCustomProcessMode] = useState(false);
  const [customSubMode, setCustomSubMode] = useState(false);

  const lobOptions = getLobOptions([...existingLobs, lob].filter(Boolean));
  const processOptions = getProcessOptions(
    lob,
    [...existingProcesses, process].filter(Boolean)
  );
  const subProcessOptions = getSubProcessOptions(
    lob,
    process,
    [...existingSubProcesses, subProcess].filter(Boolean)
  );

  const inputClass = cn(
    'w-full min-h-[44px] px-3 py-2 rounded-xl text-base sm:text-sm focus:outline-none focus:ring-1 focus:ring-[#141414]/25',
    variant === 'surface'
      ? 'bg-white border border-[#141414]/10'
      : 'bg-[#141414]/5 border-none'
  );

  const labelClass =
    'block text-[10px] font-mono uppercase tracking-wider text-[#141414]/55 mb-1';

  return (
    <div
      className={cn(
        'grid gap-3',
        compact ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-3'
      )}
    >
      {/* LOB */}
      <div>
        <label className={labelClass}>LOB (Line of Business)</label>
        {customLobMode ? (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              autoFocus
              maxLength={FIELD_LIMITS.taxonomyLob}
              value={lob}
              onChange={(e) =>
                onChange({ lob: e.target.value, process, subProcess })
              }
              placeholder="Enter custom LOB"
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => setCustomLobMode(false)}
              title="Back to LOB list"
              aria-label="Back to LOB list"
              className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#141414]/5 text-[#141414]/60 hover:text-[#141414] shrink-0"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        ) : (
          <select
            aria-label="Line of Business"
            value={lob}
            onChange={(e) => {
              const nextLob = e.target.value;
              if (nextLob === CUSTOM_SENTINEL) {
                setCustomLobMode(true);
                onChange({ lob: '', process: '', subProcess: '' });
                return;
              }
              const validProcesses = getProcessOptions(nextLob, existingProcesses);
              const keepProcess = validProcesses.includes(process) ? process : '';
              const validSubs = getSubProcessOptions(
                nextLob,
                keepProcess,
                existingSubProcesses
              );
              const keepSub = validSubs.includes(subProcess) ? subProcess : '';
              onChange({ lob: nextLob, process: keepProcess, subProcess: keepSub });
            }}
            className={inputClass}
          >
            <option value="">Select LOB...</option>
            {lobOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            <option value={CUSTOM_SENTINEL}>+ Custom LOB...</option>
          </select>
        )}
      </div>

      {/* Process */}
      <div>
        <label className={labelClass}>Process</label>
        {customProcessMode ? (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              autoFocus
              maxLength={FIELD_LIMITS.taxonomyProcess}
              value={process}
              onChange={(e) =>
                onChange({ lob, process: e.target.value, subProcess })
              }
              placeholder="Enter custom Process"
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => setCustomProcessMode(false)}
              title="Back to Process list"
              aria-label="Back to Process list"
              className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#141414]/5 text-[#141414]/60 hover:text-[#141414] shrink-0"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        ) : (
          <select
            aria-label="Process"
            value={process}
            onChange={(e) => {
              const nextProcess = e.target.value;
              if (nextProcess === CUSTOM_SENTINEL) {
                setCustomProcessMode(true);
                onChange({ lob, process: '', subProcess: '' });
                return;
              }
              const validSubs = getSubProcessOptions(
                lob,
                nextProcess,
                existingSubProcesses
              );
              const keepSub = validSubs.includes(subProcess) ? subProcess : '';
              onChange({ lob, process: nextProcess, subProcess: keepSub });
            }}
            className={inputClass}
          >
            <option value="">Select Process...</option>
            {processOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            <option value={CUSTOM_SENTINEL}>+ Custom Process...</option>
          </select>
        )}
      </div>

      {/* Sub-Process */}
      <div>
        <label className={labelClass}>Sub-Process</label>
        {customSubMode ? (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              autoFocus
              maxLength={FIELD_LIMITS.taxonomySubProcess}
              value={subProcess}
              onChange={(e) =>
                onChange({ lob, process, subProcess: e.target.value })
              }
              placeholder="Enter custom Sub-Process"
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => setCustomSubMode(false)}
              title="Back to Sub-Process list"
              aria-label="Back to Sub-Process list"
              className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#141414]/5 text-[#141414]/60 hover:text-[#141414] shrink-0"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        ) : (
          <select
            aria-label="Sub-Process"
            value={subProcess}
            onChange={(e) => {
              const nextSub = e.target.value;
              if (nextSub === CUSTOM_SENTINEL) {
                setCustomSubMode(true);
                onChange({ lob, process, subProcess: '' });
                return;
              }
              onChange({ lob, process, subProcess: nextSub });
            }}
            className={inputClass}
          >
            <option value="">Select Sub-Process...</option>
            {subProcessOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            <option value={CUSTOM_SENTINEL}>+ Custom Sub-Process...</option>
          </select>
        )}
      </div>
    </div>
  );
}
