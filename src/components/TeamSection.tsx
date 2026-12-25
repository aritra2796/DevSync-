import { useState, useEffect } from 'react';
import {
  Users,
  Mail,
  Terminal,
  ShieldCheck,
  Trash2,
  Loader2,
  Check,
} from 'lucide-react';
import { cn } from '@/src/lib/utils';
import type {
  MemberStatus,
  PermissionTier,
  Project,
  SquadMember,
  UserProfile,
  UserStatus,
} from '@/src/types/workspace';

interface TeamSectionProps {
  profile: UserProfile | null;
  activeProject: Project | null;
  members: SquadMember[];
  searchQuery?: string;
  onUpdateProfile: (updates: {
    specialization?: string;
    status?: UserStatus;
  }) => Promise<void>;
  onAddMember: (input: {
    name: string;
    email: string;
    specialization: string;
    permissionTier: PermissionTier;
  }) => Promise<void>;
  onUpdateMember: (
    memberId: string,
    updates: Partial<Pick<SquadMember, 'status' | 'specialization' | 'permissionTier'>>,
    memberName?: string
  ) => Promise<void>;
  onRemoveMember: (memberId: string, memberName: string) => Promise<void>;
  onGoToProjects: () => void;
}

const PERMISSION_TIERS: PermissionTier[] = [
  'Full System Admin',
  'Project Lead',
  'Contributor',
  'External Observer',
];

const STATUS_CYCLE: MemberStatus[] = ['Available', 'In Deep Work', 'Out of Office'];

export default function TeamSection({
  profile,
  activeProject,
  members,
  searchQuery = '',
  onUpdateProfile,
  onAddMember,
  onUpdateMember,
  onRemoveMember,
  onGoToProjects,
}: TeamSectionProps) {
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteSpec, setInviteSpec] = useState('Staff Engineer');
  const [inviteTier, setInviteTier] = useState<PermissionTier>('Contributor');
  const [inviting, setInviting] = useState(false);
  const [inviteSent, setInviteSent] = useState(false);

  const [mySpec, setMySpec] = useState(profile?.specialization || 'Senior Engineer');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (profile?.specialization) {
      setMySpec(profile.specialization);
    }
  }, [profile?.specialization]);

  const query = searchQuery.trim().toLowerCase();
  const filteredTeam = members.filter((member) => {
    if (!query) return true;
    return (
      member.name.toLowerCase().includes(query) ||
      member.specialization.toLowerCase().includes(query) ||
      member.email.toLowerCase().includes(query) ||
      member.permissionTier.toLowerCase().includes(query)
    );
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mySpec.trim() || savingProfile) return;
    setSavingProfile(true);
    try {
      await onUpdateProfile({ specialization: mySpec });
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 1800);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = inviteEmail.trim();
    if (!cleanedEmail || !cleanedEmail.includes('@') || inviting || !activeProject) return;
    setInviting(true);
    try {
      const derivedName =
        inviteName.trim() ||
        cleanedEmail
          .split('@')[0]
          .split(/[._-]/)
          .filter(Boolean)
          .map((part) => part[0].toUpperCase() + part.slice(1))
          .join(' ');

      await onAddMember({
        name: derivedName || cleanedEmail,
        email: cleanedEmail,
        specialization: inviteSpec.trim() || 'Software Engineer',
        permissionTier: inviteTier,
      });

      setInviteName('');
      setInviteEmail('');
      setInviteSent(true);
      window.setTimeout(() => setInviteSent(false), 2200);
    } finally {
      setInviting(false);
    }
  };

  const handleCycleStatus = async (member: SquadMember) => {
    const idx = STATUS_CYCLE.indexOf(member.status);
    const nextStatus = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    await onUpdateMember(member.id, { status: nextStatus }, member.name);
  };

  const getInitials = (name: string) =>
    (name || 'U')
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  const statusTone = (status: MemberStatus) => {
    if (status === 'Available') return 'text-emerald-700';
    if (status === 'In Deep Work') return 'text-[#141414]';
    if (status === 'Invited') return 'text-amber-700';
    return 'text-[#141414]/45';
  };

  return (
    <div className="space-y-6 lg:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif italic mb-1.5 text-balance">
            Team Collective
          </h1>
          <p className="text-[#141414]/55 text-xs sm:text-sm">
            {activeProject
              ? `Squad roster and access tiers for ${activeProject.name}`
              : 'Manage your presence and project squad access'}
          </p>
        </div>
        {activeProject && (
          <span className="text-xs font-mono tabular-nums text-[#141414]/55 whitespace-nowrap">
            {members.length} {members.length === 1 ? 'member' : 'members'}
          </span>
        )}
      </div>

      {/* Your Live Presence & Specialization */}
      {profile && (
        <div className="bg-white/70 border border-[#141414]/10 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-widest text-[#141414]/45">
              Your Presence
            </p>
            <p className="text-sm font-medium truncate">
              {profile.displayName} · <span className="text-[#141414]/55">{profile.email}</span>
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <form onSubmit={handleSaveProfile} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={80}
                value={mySpec}
                onChange={(e) => setMySpec(e.target.value)}
                aria-label="Your engineering role"
                placeholder="Your specialization"
                className="min-h-[40px] px-3 py-1.5 bg-[#141414]/5 rounded-lg text-base sm:text-xs font-mono flex-1 sm:w-44 focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
              />
              <button
                type="submit"
                disabled={savingProfile}
                className="min-h-[40px] px-3 bg-[#141414] text-[#E4E3E0] rounded-lg text-xs font-mono uppercase whitespace-nowrap flex items-center gap-1"
              >
                {profileSaved ? <Check size={13} /> : null}
                {profileSaved ? 'Saved' : 'Update'}
              </button>
            </form>
            <select
              aria-label="Your availability status"
              value={profile.status}
              onChange={(e) =>
                onUpdateProfile({ status: e.target.value as UserStatus })
              }
              className="min-h-[40px] px-3 py-1.5 bg-white border border-[#141414]/15 rounded-lg text-xs font-mono text-[#141414] focus:outline-none"
            >
              <option value="Available">Available</option>
              <option value="In Deep Work">In Deep Work</option>
              <option value="Out of Office">Out of Office</option>
            </select>
          </div>
        </div>
      )}

      {!activeProject ? (
        <div className="bg-white/60 border border-[#141414]/10 rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm text-[#141414]/65">
            Create or select a project to manage its engineering squad roster.
          </p>
          <button
            onClick={onGoToProjects}
            className="min-h-[42px] px-4 py-2 bg-[#141414] text-[#E4E3E0] rounded-xl text-xs font-mono uppercase"
          >
            Go to Projects
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Stacked Member Cards (< md) */}
          <div className="md:hidden space-y-3">
            {filteredTeam.map((member) => (
              <div
                key={member.id}
                className="bg-white/75 border border-[#141414]/10 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#141414] text-[#E4E3E0] text-xs font-mono flex items-center justify-center shrink-0">
                      {getInitials(member.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-serif italic text-base truncate">{member.name}</p>
                      <p className="text-xs font-mono text-[#141414]/45 truncate">
                        {member.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={`mailto:${member.email}`}
                      aria-label={`Email ${member.name}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-[#141414]/5 rounded-xl text-[#141414]/65 transition-colors"
                    >
                      <Mail size={16} />
                    </a>
                    <button
                      onClick={() => onRemoveMember(member.id, member.name)}
                      aria-label={`Remove ${member.name}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-red-500/10 rounded-xl text-[#141414]/45 hover:text-red-700 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#141414]/8 text-xs font-mono">
                  <div className="flex items-center gap-1.5 text-[#141414]/70 min-w-0">
                    {member.specialization.includes('Lead') ? (
                      <ShieldCheck size={14} className="text-[#141414]/45 shrink-0" />
                    ) : (
                      <Terminal size={14} className="text-[#141414]/45 shrink-0" />
                    )}
                    <span className="truncate">{member.specialization}</span>
                  </div>
                  <button
                    onClick={() => handleCycleStatus(member)}
                    title="Tap to cycle status"
                    className={cn(
                      'min-h-[34px] px-2 rounded-lg hover:bg-[#141414]/5 font-semibold whitespace-nowrap shrink-0',
                      statusTone(member.status)
                    )}
                  >
                    {member.status}
                  </button>
                </div>

                <div>
                  <select
                    aria-label={`Permission tier for ${member.name}`}
                    value={member.permissionTier}
                    onChange={(e) =>
                      onUpdateMember(member.id, {
                        permissionTier: e.target.value as PermissionTier,
                      })
                    }
                    className="w-full min-h-[38px] px-3 py-1 bg-[#141414]/5 rounded-lg text-xs font-mono text-[#141414] focus:outline-none"
                  >
                    {PERMISSION_TIERS.map((tier) => (
                      <option key={tier} value={tier}>
                        {tier}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
            {filteredTeam.length === 0 && (
              <div className="bg-white/50 border border-[#141414]/10 rounded-2xl p-6 text-center text-sm text-[#141414]/55">
                {members.length === 0
                  ? 'No engineers in this project yet. Invite someone below.'
                  : 'No matching team members.'}
              </div>
            )}
          </div>

          {/* Desktop / Tablet Table (md+) */}
          <div className="hidden md:block bg-white/60 border border-[#141414]/10 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#141414]/5">
                    <th className="px-6 py-4 text-[10px] font-mono uppercase tracking-widest text-[#141414]/50">
                      Identity
                    </th>
                    <th className="px-6 py-4 text-[10px] font-mono uppercase tracking-widest text-[#141414]/50">
                      Specialization
                    </th>
                    <th className="px-6 py-4 text-[10px] font-mono uppercase tracking-widest text-[#141414]/50">
                      Access Tier
                    </th>
                    <th className="px-6 py-4 text-[10px] font-mono uppercase tracking-widest text-[#141414]/50">
                      Current State
                    </th>
                    <th className="px-6 py-4 text-[10px] font-mono uppercase tracking-widest text-[#141414]/50 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTeam.map((member) => (
                    <tr
                      key={member.id}
                      className="border-t border-[#141414]/8 hover:bg-white transition-colors group"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#141414] text-[#E4E3E0] text-xs font-mono flex items-center justify-center shrink-0">
                            {getInitials(member.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-serif italic text-sm">{member.name}</p>
                            <p className="text-[11px] font-mono text-[#141414]/45 truncate">
                              {member.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          {member.specialization.includes('Lead') ? (
                            <ShieldCheck size={14} className="text-[#141414]/45" />
                          ) : (
                            <Terminal size={14} className="text-[#141414]/45" />
                          )}
                          <span className="text-xs font-mono">{member.specialization}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <select
                          aria-label={`Permission tier for ${member.name}`}
                          value={member.permissionTier}
                          onChange={(e) =>
                            onUpdateMember(member.id, {
                              permissionTier: e.target.value as PermissionTier,
                            })
                          }
                          className="bg-transparent border border-[#141414]/10 rounded-lg px-2.5 py-1 text-xs font-mono text-[#141414] focus:outline-none focus:ring-1 focus:ring-[#141414]/25"
                        >
                          {PERMISSION_TIERS.map((tier) => (
                            <option key={tier} value={tier}>
                              {tier}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => handleCycleStatus(member)}
                          title="Click to cycle status"
                          className={cn(
                            'text-xs font-mono font-semibold whitespace-nowrap px-2 py-1 rounded-lg hover:bg-[#141414]/5 transition-colors',
                            statusTone(member.status)
                          )}
                        >
                          {member.status}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <a
                            href={`mailto:${member.email}`}
                            aria-label={`Email ${member.name}`}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center hover:bg-[#141414]/5 rounded-lg text-[#141414]/45 group-hover:text-[#141414] transition-colors"
                          >
                            <Mail size={16} />
                          </a>
                          <button
                            onClick={() => onRemoveMember(member.id, member.name)}
                            aria-label={`Remove ${member.name}`}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center hover:bg-red-500/10 rounded-lg text-[#141414]/35 hover:text-red-700 transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredTeam.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-6 py-8 text-center text-sm text-[#141414]/55"
                      >
                        {members.length === 0
                          ? 'No engineers in this project yet. Invite someone below.'
                          : 'No matching team members.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bottom Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div className="bg-[#141414] text-[#E4E3E0] p-5 sm:p-8 rounded-2xl relative overflow-hidden">
              <div className="relative z-10">
                <h2 className="text-xl sm:text-2xl font-serif italic mb-2.5">
                  Add Squad Member
                </h2>
                <p className="text-[#E4E3E0]/65 text-sm mb-5 leading-relaxed max-w-sm">
                  Add engineers to {activeProject.name} and assign their permission tier.
                </p>
                <form onSubmit={handleInvite} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      maxLength={100}
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      placeholder="Full name"
                      className="min-h-[44px] px-3.5 py-2 bg-white/10 border-none rounded-xl focus:outline-none focus:ring-1 focus:ring-white/30 text-base sm:text-sm placeholder:text-white/35 text-[#E4E3E0]"
                    />
                    <input
                      type="email"
                      required
                      maxLength={200}
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="developer@domain.com"
                      className="min-h-[44px] px-3.5 py-2 bg-white/10 border-none rounded-xl focus:outline-none focus:ring-1 focus:ring-white/30 text-base sm:text-sm placeholder:text-white/35 text-[#E4E3E0]"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      maxLength={80}
                      value={inviteSpec}
                      onChange={(e) => setInviteSpec(e.target.value)}
                      placeholder="Specialization"
                      className="min-h-[44px] px-3.5 py-2 bg-white/10 border-none rounded-xl focus:outline-none focus:ring-1 focus:ring-white/30 text-base sm:text-sm flex-1 placeholder:text-white/35 text-[#E4E3E0]"
                    />
                    <select
                      aria-label="Permission tier"
                      value={inviteTier}
                      onChange={(e) =>
                        setInviteTier(e.target.value as PermissionTier)
                      }
                      className="min-h-[44px] px-3 py-2 bg-white/10 border-none rounded-xl text-sm text-[#E4E3E0] focus:outline-none"
                    >
                      {PERMISSION_TIERS.map((tier) => (
                        <option key={tier} value={tier} className="text-[#141414]">
                          {tier}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={inviting || !inviteEmail.trim()}
                      className="min-h-[44px] bg-white text-[#141414] px-5 py-2 rounded-xl text-xs sm:text-sm font-mono font-bold uppercase tracking-tight hover:opacity-90 active:scale-[0.99] transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 disabled:opacity-40"
                    >
                      {inviting && <Loader2 size={14} className="animate-spin" />}
                      {inviteSent ? 'Added' : 'Add'}
                    </button>
                  </div>
                </form>
              </div>
              <div className="hidden sm:block absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                <Users size={110} />
              </div>
            </div>

            <div className="bg-white border border-[#141414]/10 p-5 sm:p-8 rounded-2xl">
              <h2 className="text-xl font-serif italic mb-5">Permission Hierarchy</h2>
              <div className="space-y-1">
                {PERMISSION_TIERS.map((tier) => {
                  const count = members.filter((m) => m.permissionTier === tier).length;
                  return <PermissionItem key={tier} label={tier} count={count} />;
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function PermissionItem({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 border-b border-[#141414]/8 last:border-0">
      <span className="text-xs font-mono tracking-wider uppercase text-[#141414]/80 truncate">
        {label}
      </span>
      <span className="text-xs font-mono tabular-nums text-[#141414]/45 whitespace-nowrap shrink-0">
        {count} {count === 1 ? 'member' : 'members'}
      </span>
    </div>
  );
}
