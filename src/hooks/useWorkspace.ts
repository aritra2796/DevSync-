import { useState, useEffect, useCallback } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import {
  type ActivityCategory,
  type ActivityEntry,
  type BlueprintTemplate,
  type MemberStatus,
  type PermissionTier,
  type Project,
  type ProjectStatus,
  type SquadMember,
  type TaskItem,
  type TaskPriority,
  type TaskStatus,
  type TemplateCategory,
  type UserProfile,
  type UserStatus,
  FIELD_LIMITS,
  clampString,
} from '@/src/types/workspace';

export function useWorkspace(user: User | null, authReady: boolean) {
  const uid = user?.uid ?? null;
  const actorName = clampString(
    user?.displayName || user?.email?.split('@')[0] || 'Engineer',
    FIELD_LIMITS.activityActorName
  );

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [confirmedProjectIds, setConfirmedProjectIds] = useState<string[]>([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [members, setMembers] = useState<SquadMember[]>([]);
  const [templates, setTemplates] = useState<BlueprintTemplate[]>([]);
  const [templatesLoaded, setTemplatesLoaded] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [syncError, setSyncError] = useState<Error | null>(null);

  // Throw fatal listener errors into ErrorBoundary
  if (syncError) {
    throw syncError;
  }

  // 1. Ensure & load private user profile (one-time read per sign-in)
  useEffect(() => {
    if (!authReady || !uid || !user) {
      setProfile(null);
      return;
    }

    let cancelled = false;
    const userPath = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    (async () => {
      try {
        const snap = await getDoc(userRef);
        if (cancelled) return;
        if (snap.exists()) {
          setProfile({ id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) });
        } else {
          const initialData: Record<string, unknown> = {
            displayName: clampString(
              user.displayName || user.email?.split('@')[0] || 'Developer',
              FIELD_LIMITS.userDisplayName
            ),
            email: clampString(user.email || `${uid}@devsync.local`, FIELD_LIMITS.userEmail),
            specialization: 'Senior Engineer',
            status: 'Available' as UserStatus,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (user.photoURL) {
            initialData.photoURL = clampString(user.photoURL, FIELD_LIMITS.userPhotoURL);
          }
          await setDoc(userRef, initialData);
          if (!cancelled) {
            setProfile({
              id: uid,
              displayName: initialData.displayName as string,
              email: initialData.email as string,
              photoURL: initialData.photoURL as string | undefined,
              specialization: 'Senior Engineer',
              status: 'Available',
            });
          }
        }
      } catch (err) {
        if (!cancelled) {
          try {
            handleFirestoreError(err, OperationType.WRITE, userPath);
          } catch (formatted) {
            setSyncError(formatted as Error);
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, user]);

  // 2. Real-time Projects listener (scoped to memberIds array-contains uid)
  useEffect(() => {
    if (!authReady || !uid) {
      setProjects([]);
      setConfirmedProjectIds([]);
      setProjectsLoaded(false);
      setActiveProjectId(null);
      return;
    }

    const projectsPath = 'projects';
    const q = query(
      collection(db, projectsPath),
      where('memberIds', 'array-contains', uid),
      limit(30)
    );

    const unsubscribe = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        const list: Project[] = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Project, 'id'>) }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            const tb = b.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            return tb - ta;
          });
        const confirmed = snapshot.docs
          .filter((d) => !d.metadata.hasPendingWrites)
          .map((d) => d.id);

        setProjects(list);
        setConfirmedProjectIds(confirmed);
        setProjectsLoaded(true);
        setActiveProjectId((prev) => {
          if (prev && list.some((p) => p.id === prev)) return prev;
          return list[0]?.id ?? null;
        });
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, projectsPath);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  const isActiveProjectConfirmed = Boolean(
    activeProjectId && confirmedProjectIds.includes(activeProjectId)
  );

  // 3. Real-time Tasks, Activities, and Squad Members for the active project
  // Only attach once the parent project document is confirmed on the server
  useEffect(() => {
    if (!authReady || !uid || !activeProjectId || !isActiveProjectConfirmed) {
      setTasks([]);
      setActivities([]);
      setMembers([]);
      setTasksLoading(Boolean(activeProjectId && !isActiveProjectConfirmed));
      return;
    }

    setTasksLoading(true);
    const tasksPath = `projects/${activeProjectId}/tasks`;
    const activitiesPath = `projects/${activeProjectId}/activities`;
    const membersPath = `projects/${activeProjectId}/members`;

    const unsubTasks = onSnapshot(
      query(collection(db, tasksPath), orderBy('createdAt', 'desc'), limit(100)),
      (snapshot) => {
        setTasks(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TaskItem, 'id'>),
          }))
        );
        setTasksLoading(false);
      },
      (err) => {
        setTasksLoading(false);
        try {
          handleFirestoreError(err, OperationType.LIST, tasksPath);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      }
    );

    const unsubActivities = onSnapshot(
      query(collection(db, activitiesPath), orderBy('createdAt', 'desc'), limit(25)),
      (snapshot) => {
        setActivities(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ActivityEntry, 'id'>),
          }))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, activitiesPath);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      }
    );

    const unsubMembers = onSnapshot(
      query(collection(db, membersPath), orderBy('createdAt', 'asc'), limit(50)),
      (snapshot) => {
        setMembers(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SquadMember, 'id'>),
          }))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, membersPath);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      }
    );

    return () => {
      unsubTasks();
      unsubActivities();
      unsubMembers();
    };
  }, [authReady, uid, activeProjectId, isActiveProjectConfirmed]);

  // 4. Real-time Templates listener (scoped to creatorId == uid)
  useEffect(() => {
    if (!authReady || !uid) {
      setTemplates([]);
      setTemplatesLoaded(false);
      return;
    }

    const templatesPath = 'templates';
    const q = query(
      collection(db, templatesPath),
      where('creatorId', '==', uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: BlueprintTemplate[] = snapshot.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BlueprintTemplate, 'id'>),
          }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setTemplates(list);
        setTemplatesLoaded(true);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, templatesPath);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Helper: log immutable project activity
  const logActivity = useCallback(
    async (projectId: string, action: string, category: ActivityCategory) => {
      if (!uid) return;
      const path = `projects/${projectId}/activities`;
      try {
        await addDoc(collection(db, path), {
          projectId,
          actorId: uid,
          actorName,
          action: clampString(action, FIELD_LIMITS.activityAction),
          category,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, actorName]
  );

  // Mutations: User Profile
  const updateUserProfile = useCallback(
    async (updates: { specialization?: string; status?: UserStatus; displayName?: string }) => {
      if (!uid) return;
      const path = `users/${uid}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.specialization !== undefined) {
        payload.specialization = clampString(
          updates.specialization || 'Senior Engineer',
          FIELD_LIMITS.userSpecialization
        );
      }
      if (updates.status !== undefined) {
        payload.status = updates.status;
      }
      if (updates.displayName !== undefined) {
        payload.displayName = clampString(
          updates.displayName || actorName,
          FIELD_LIMITS.userDisplayName
        );
      }

      try {
        await updateDoc(doc(db, 'users', uid), payload);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                specialization:
                  (payload.specialization as string | undefined) ?? prev.specialization,
                status: (payload.status as UserStatus | undefined) ?? prev.status,
                displayName:
                  (payload.displayName as string | undefined) ?? prev.displayName,
              }
            : prev
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, actorName]
  );

  // Mutations: Projects
  const createProject = useCallback(
    async (input: {
      name: string;
      description?: string;
      lob?: string;
      process?: string;
      subProcess?: string;
    }) => {
      if (!uid) return null;
      const name = clampString(input.name, FIELD_LIMITS.projectName);
      if (!name) return null;
      const description = clampString(
        input.description || '',
        FIELD_LIMITS.projectDescription
      );
      const lob = clampString(input.lob || '', FIELD_LIMITS.taxonomyLob);
      const process = clampString(input.process || '', FIELD_LIMITS.taxonomyProcess);
      const subProcess = clampString(
        input.subProcess || '',
        FIELD_LIMITS.taxonomySubProcess
      );
      const path = 'projects';
      try {
        const ref = await addDoc(collection(db, path), {
          name,
          description,
          lob,
          process,
          subProcess,
          ownerId: uid,
          memberIds: [uid],
          status: 'active' as ProjectStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Add creator to project squad roster + log activity
        const batch = writeBatch(db);
        const memberRef = doc(collection(db, `projects/${ref.id}/members`));
        batch.set(memberRef, {
          projectId: ref.id,
          name: clampString(
            profile?.displayName || actorName,
            FIELD_LIMITS.memberName
          ),
          email: clampString(
            profile?.email || user?.email || 'owner@devsync.io',
            FIELD_LIMITS.memberEmail
          ),
          specialization: clampString(
            profile?.specialization || 'Lead Architect',
            FIELD_LIMITS.memberSpecialization
          ),
          permissionTier: 'Full System Admin' as PermissionTier,
          status: (profile?.status || 'Available') as MemberStatus,
          addedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const actRef = doc(collection(db, `projects/${ref.id}/activities`));
        batch.set(actRef, {
          projectId: ref.id,
          actorId: uid,
          actorName,
          action: clampString(`created project '${name}'`, FIELD_LIMITS.activityAction),
          category: 'project' as ActivityCategory,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        setActiveProjectId(ref.id);
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, actorName, profile, user]
  );

  const updateProject = useCallback(
    async (
      projectId: string,
      updates: {
        name?: string;
        description?: string;
        lob?: string;
        process?: string;
        subProcess?: string;
        status?: ProjectStatus;
      }
    ) => {
      if (!uid) return;
      const path = `projects/${projectId}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.name !== undefined) {
        payload.name = clampString(updates.name, FIELD_LIMITS.projectName);
      }
      if (updates.description !== undefined) {
        payload.description = clampString(
          updates.description,
          FIELD_LIMITS.projectDescription
        );
      }
      if (updates.lob !== undefined) {
        payload.lob = clampString(updates.lob, FIELD_LIMITS.taxonomyLob);
      }
      if (updates.process !== undefined) {
        payload.process = clampString(updates.process, FIELD_LIMITS.taxonomyProcess);
      }
      if (updates.subProcess !== undefined) {
        payload.subProcess = clampString(
          updates.subProcess,
          FIELD_LIMITS.taxonomySubProcess
        );
      }
      if (updates.status !== undefined) {
        payload.status = updates.status;
      }

      try {
        await updateDoc(doc(db, 'projects', projectId), payload);
        if (updates.status) {
          await logActivity(
            projectId,
            `updated project status to '${updates.status}'`,
            'project'
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, logActivity]
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      if (!uid) return;
      const path = `projects/${projectId}`;
      // Detach subcollection listeners before deleting the parent project document
      setConfirmedProjectIds((prev) => prev.filter((id) => id !== projectId));
      setActiveProjectId((prev) => {
        if (prev !== projectId) return prev;
        const remaining = projects.filter((p) => p.id !== projectId);
        return remaining[0]?.id ?? null;
      });
      await new Promise((resolve) => window.setTimeout(resolve, 60));
      try {
        await deleteDoc(doc(db, 'projects', projectId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, projects]
  );

  // Mutations: Tasks
  const createTask = useCallback(
    async (input: {
      title: string;
      description?: string;
      lob?: string;
      process?: string;
      subProcess?: string;
      status: TaskStatus;
      priority: TaskPriority;
      assigneeName?: string;
      dueDate?: string;
    }) => {
      if (!uid || !activeProjectId) return;
      const title = clampString(input.title, FIELD_LIMITS.taskTitle);
      if (!title) return;
      const path = `projects/${activeProjectId}/tasks`;
      try {
        await addDoc(collection(db, path), {
          projectId: activeProjectId,
          title,
          description: clampString(
            input.description || '',
            FIELD_LIMITS.taskDescription
          ),
          lob: clampString(input.lob || '', FIELD_LIMITS.taxonomyLob),
          process: clampString(input.process || '', FIELD_LIMITS.taxonomyProcess),
          subProcess: clampString(
            input.subProcess || '',
            FIELD_LIMITS.taxonomySubProcess
          ),
          status: input.status,
          priority: input.priority,
          assigneeName: clampString(
            input.assigneeName || actorName,
            FIELD_LIMITS.taskAssigneeName
          ),
          dueDate: clampString(input.dueDate || 'Unscheduled', FIELD_LIMITS.taskDueDate),
          commentsCount: 0,
          creatorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity(activeProjectId, `created task '${title}'`, 'task');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, activeProjectId, actorName, logActivity]
  );

  const updateTask = useCallback(
    async (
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
    ) => {
      if (!uid || !activeProjectId) return;
      const path = `projects/${activeProjectId}/tasks/${taskId}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.title !== undefined) {
        payload.title = clampString(updates.title, FIELD_LIMITS.taskTitle);
      }
      if (updates.description !== undefined) {
        payload.description = clampString(
          updates.description,
          FIELD_LIMITS.taskDescription
        );
      }
      if (updates.lob !== undefined) {
        payload.lob = clampString(updates.lob, FIELD_LIMITS.taxonomyLob);
      }
      if (updates.process !== undefined) {
        payload.process = clampString(updates.process, FIELD_LIMITS.taxonomyProcess);
      }
      if (updates.subProcess !== undefined) {
        payload.subProcess = clampString(
          updates.subProcess,
          FIELD_LIMITS.taxonomySubProcess
        );
      }
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.priority !== undefined) payload.priority = updates.priority;
      if (updates.assigneeName !== undefined) {
        payload.assigneeName = clampString(
          updates.assigneeName,
          FIELD_LIMITS.taskAssigneeName
        );
      }
      if (updates.dueDate !== undefined) {
        payload.dueDate = clampString(updates.dueDate, FIELD_LIMITS.taskDueDate);
      }
      if (updates.commentsCount !== undefined) {
        payload.commentsCount = Math.max(0, Math.min(10000, Math.floor(updates.commentsCount)));
      }

      try {
        await updateDoc(doc(db, `projects/${activeProjectId}/tasks`, taskId), payload);
        if (activitySummary) {
          await logActivity(activeProjectId, activitySummary, 'task');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, activeProjectId, logActivity]
  );

  const deleteTask = useCallback(
    async (taskId: string, taskTitle: string) => {
      if (!uid || !activeProjectId) return;
      const path = `projects/${activeProjectId}/tasks/${taskId}`;
      try {
        await deleteDoc(doc(db, `projects/${activeProjectId}/tasks`, taskId));
        await logActivity(activeProjectId, `removed task '${taskTitle}'`, 'task');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, activeProjectId, logActivity]
  );

  // Mutations: Templates
  const createTemplate = useCallback(
    async (input: {
      name: string;
      description: string;
      category: TemplateCategory;
      lob?: string;
      process?: string;
      subProcess?: string;
      defaultTasks: string[];
    }) => {
      if (!uid) return;
      const name = clampString(input.name, FIELD_LIMITS.templateName);
      if (!name) return;
      const cleanTasks = input.defaultTasks
        .map((t) => clampString(t, FIELD_LIMITS.taskTitle))
        .filter(Boolean)
        .slice(0, FIELD_LIMITS.templateTasksMax);

      const path = 'templates';
      try {
        await addDoc(collection(db, path), {
          name,
          description: clampString(
            input.description || 'Reusable architecture checklist.',
            FIELD_LIMITS.templateDescription
          ),
          category: input.category,
          lob: clampString(input.lob || '', FIELD_LIMITS.taxonomyLob),
          process: clampString(input.process || '', FIELD_LIMITS.taxonomyProcess),
          subProcess: clampString(
            input.subProcess || '',
            FIELD_LIMITS.taxonomySubProcess
          ),
          defaultTasks: cleanTasks,
          creatorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (activeProjectId) {
          await logActivity(activeProjectId, `created blueprint '${name}'`, 'template');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, activeProjectId, logActivity]
  );

  const deleteTemplate = useCallback(
    async (templateId: string) => {
      if (!uid) return;
      const path = `templates/${templateId}`;
      try {
        await deleteDoc(doc(db, 'templates', templateId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const applyTemplateToProject = useCallback(
    async (template: BlueprintTemplate) => {
      if (!uid || !activeProjectId) return 0;
      const tasksPath = `projects/${activeProjectId}/tasks`;
      const taskTitles =
        template.defaultTasks.length > 0
          ? template.defaultTasks
          : [`Initialize ${template.name}`];
      const currentProj = projects.find((p) => p.id === activeProjectId);

      try {
        const batch = writeBatch(db);
        taskTitles.slice(0, 15).forEach((title) => {
          const ref = doc(collection(db, tasksPath));
          batch.set(ref, {
            projectId: activeProjectId,
            title: clampString(title, FIELD_LIMITS.taskTitle),
            description: clampString(
              `Generated from blueprint: ${template.name}`,
              FIELD_LIMITS.taskDescription
            ),
            lob: clampString(
              template.lob || currentProj?.lob || '',
              FIELD_LIMITS.taxonomyLob
            ),
            process: clampString(
              template.process || currentProj?.process || '',
              FIELD_LIMITS.taxonomyProcess
            ),
            subProcess: clampString(
              template.subProcess || currentProj?.subProcess || '',
              FIELD_LIMITS.taxonomySubProcess
            ),
            status: 'todo' as TaskStatus,
            priority: 'medium' as TaskPriority,
            assigneeName: actorName,
            dueDate: 'Sprint Backlog',
            commentsCount: 0,
            creatorId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });

        const actRef = doc(collection(db, `projects/${activeProjectId}/activities`));
        batch.set(actRef, {
          projectId: activeProjectId,
          actorId: uid,
          actorName,
          action: clampString(
            `applied blueprint '${template.name}' (${taskTitles.length} tasks)`,
            FIELD_LIMITS.activityAction
          ),
          category: 'template' as ActivityCategory,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        return taskTitles.length;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, tasksPath);
      }
    },
    [uid, activeProjectId, actorName, projects]
  );

  // Mutations: Squad Members
  const addSquadMember = useCallback(
    async (input: {
      name: string;
      email: string;
      specialization: string;
      permissionTier: PermissionTier;
      status?: MemberStatus;
    }) => {
      if (!uid || !activeProjectId) return;
      const email = clampString(input.email, FIELD_LIMITS.memberEmail);
      const name = clampString(input.name, FIELD_LIMITS.memberName);
      if (!email || !name) return;
      const path = `projects/${activeProjectId}/members`;
      try {
        await addDoc(collection(db, path), {
          projectId: activeProjectId,
          name,
          email,
          specialization: clampString(
            input.specialization || 'Software Engineer',
            FIELD_LIMITS.memberSpecialization
          ),
          permissionTier: input.permissionTier,
          status: input.status || ('Invited' as MemberStatus),
          addedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity(activeProjectId, `invited ${name} (${input.permissionTier})`, 'team');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, activeProjectId, logActivity]
  );

  const updateSquadMember = useCallback(
    async (
      memberId: string,
      updates: Partial<Pick<SquadMember, 'status' | 'specialization' | 'permissionTier'>>,
      memberName?: string
    ) => {
      if (!uid || !activeProjectId) return;
      const path = `projects/${activeProjectId}/members/${memberId}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.specialization !== undefined) {
        payload.specialization = clampString(
          updates.specialization,
          FIELD_LIMITS.memberSpecialization
        );
      }
      if (updates.permissionTier !== undefined) {
        payload.permissionTier = updates.permissionTier;
      }

      try {
        await updateDoc(doc(db, `projects/${activeProjectId}/members`, memberId), payload);
        if (memberName && updates.status) {
          await logActivity(
            activeProjectId,
            `set ${memberName} status to '${updates.status}'`,
            'team'
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, activeProjectId, logActivity]
  );

  const removeSquadMember = useCallback(
    async (memberId: string, memberName: string) => {
      if (!uid || !activeProjectId) return;
      const path = `projects/${activeProjectId}/members/${memberId}`;
      try {
        await deleteDoc(doc(db, `projects/${activeProjectId}/members`, memberId));
        await logActivity(activeProjectId, `removed ${memberName} from squad`, 'team');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, activeProjectId, logActivity]
  );

  // Explicit user-triggered starter workspace seeding (never auto-runs on mount)
  const seedStarterWorkspace = useCallback(async () => {
    if (!uid || isSeeding) return;
    setIsSeeding(true);
    try {
      // Step 1: Create starter project first so subcollection security rules see parent
      const projectRef = await addDoc(collection(db, 'projects'), {
        name: 'Project Zeus',
        description: 'Core platform architecture and high-throughput API gateway.',
        lob: 'Cloud & Platform',
        process: 'Identity & Access',
        subProcess: 'OAuth & SSO',
        ownerId: uid,
        memberIds: [uid],
        status: 'active' as ProjectStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const pid = projectRef.id;
      const batch = writeBatch(db);

      // 5 starter tasks spanning LOB / Process / Sub-Process
      const starterTasks: Array<{
        title: string;
        description: string;
        lob: string;
        process: string;
        subProcess: string;
        status: TaskStatus;
        priority: TaskPriority;
        assigneeName: string;
        dueDate: string;
        commentsCount: number;
      }> = [
        {
          title: 'Implement OAuth Handshake',
          description: 'Verify PKCE token exchange and refresh flow on API gateway.',
          lob: 'Cloud & Platform',
          process: 'Identity & Access',
          subProcess: 'OAuth & SSO',
          status: 'todo',
          priority: 'high',
          assigneeName: 'Sarah Chen',
          dueDate: 'This Week',
          commentsCount: 2,
        },
        {
          title: 'Refactor Settlement State Manager',
          description: 'Remove redundant snapshot subscriptions and add memoized selectors.',
          lob: 'Core Payments',
          process: 'Payment Processing',
          subProcess: 'Settlement Engine',
          status: 'in-progress',
          priority: 'critical',
          assigneeName: actorName,
          dueDate: 'Tomorrow',
          commentsCount: 4,
        },
        {
          title: 'Edge Case Testing: Auth Guards',
          description: 'Audit Firestore rules against unverified token & cross-tenant access.',
          lob: 'Cloud & Platform',
          process: 'Identity & Access',
          subProcess: 'Security Rules & IAM',
          status: 'review',
          priority: 'medium',
          assigneeName: 'Alex Rivera',
          dueDate: 'Friday',
          commentsCount: 1,
        },
        {
          title: 'Deploy Production Telemetry Pipeline',
          description: 'Ship structured tracing headers across Express API routes.',
          lob: 'Cloud & Platform',
          process: 'Infrastructure & SRE',
          subProcess: 'Observability & Tracing',
          status: 'done',
          priority: 'low',
          assigneeName: 'Priya Patel',
          dueDate: 'Completed',
          commentsCount: 3,
        },
        {
          title: 'Optimize Mobile Checkout Latency',
          description: 'Reduce interaction latency and payload size on payment confirmation.',
          lob: 'Customer Experience',
          process: 'Web & Mobile Apps',
          subProcess: 'Checkout Flows',
          status: 'in-progress',
          priority: 'high',
          assigneeName: 'Sarah Chen',
          dueDate: 'Next Week',
          commentsCount: 2,
        },
      ];

      starterTasks.forEach((task) => {
        const ref = doc(collection(db, `projects/${pid}/tasks`));
        batch.set(ref, {
          projectId: pid,
          ...task,
          creatorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      // 3 squad members (including owner)
      const starterMembers: Array<{
        name: string;
        email: string;
        specialization: string;
        permissionTier: PermissionTier;
        status: MemberStatus;
      }> = [
        {
          name: clampString(profile?.displayName || actorName, FIELD_LIMITS.memberName),
          email: clampString(
            profile?.email || user?.email || 'lead@devsync.io',
            FIELD_LIMITS.memberEmail
          ),
          specialization: profile?.specialization || 'Lead Architect',
          permissionTier: 'Full System Admin',
          status: 'Available',
        },
        {
          name: 'Sarah Chen',
          email: 'sarah@devsync.io',
          specialization: 'Staff Engineer',
          permissionTier: 'Project Lead',
          status: 'Available',
        },
        {
          name: 'Alex Rivera',
          email: 'alex@devsync.io',
          specialization: 'SRE Lead',
          permissionTier: 'Contributor',
          status: 'In Deep Work',
        },
      ];

      starterMembers.forEach((member) => {
        const ref = doc(collection(db, `projects/${pid}/members`));
        batch.set(ref, {
          projectId: pid,
          ...member,
          addedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      // 2 starter blueprints with LOB / Process / Sub-Process tags
      const starterTemplates: Array<{
        name: string;
        description: string;
        category: TemplateCategory;
        lob: string;
        process: string;
        subProcess: string;
        defaultTasks: string[];
      }> = [
        {
          name: 'Microservice Architect',
          description: 'Standard API service setup with health checks, schemas, and CI deploy.',
          category: 'Infrastructure',
          lob: 'Cloud & Platform',
          process: 'API Gateway',
          subProcess: 'Rate Limiting',
          defaultTasks: [
            'Define OpenAPI contract & strict schemas',
            'Configure zero-downtime health probes',
            'Add rate-limiting & structured error logging',
          ],
        },
        {
          name: 'Frontend Feature Sprint',
          description: 'Responsive React + Tailwind view with real-time Firestore listeners.',
          category: 'Frontend',
          lob: 'Customer Experience',
          process: 'Web & Mobile Apps',
          subProcess: 'Responsive UI',
          defaultTasks: [
            'Build mobile-first responsive layout',
            'Wire real-time Firestore subscription & loading state',
            'Add accessibility audit & keyboard navigation',
          ],
        },
      ];

      starterTemplates.forEach((tpl) => {
        const ref = doc(collection(db, 'templates'));
        batch.set(ref, {
          ...tpl,
          creatorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      // Initial activity log entry
      const actRef = doc(collection(db, `projects/${pid}/activities`));
      batch.set(actRef, {
        projectId: pid,
        actorId: uid,
        actorName,
        action: "initialized 'Project Zeus' starter workspace",
        category: 'project' as ActivityCategory,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setActiveProjectId(pid);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'projects');
    } finally {
      setIsSeeding(false);
    }
  }, [uid, isSeeding, actorName, profile, user]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  return {
    profile,
    projects,
    projectsLoaded,
    activeProject,
    activeProjectId,
    setActiveProjectId,
    tasks,
    tasksLoading,
    activities,
    members,
    templates,
    templatesLoaded,
    isSeeding,
    updateUserProfile,
    createProject,
    updateProject,
    deleteProject,
    createTask,
    updateTask,
    deleteTask,
    createTemplate,
    deleteTemplate,
    applyTemplateToProject,
    addSquadMember,
    updateSquadMember,
    removeSquadMember,
    seedStarterWorkspace,
  };
}
