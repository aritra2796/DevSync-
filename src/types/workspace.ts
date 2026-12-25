import type { Timestamp } from 'firebase/firestore';

export type ProjectStatus = 'active' | 'archived' | 'completed';
export type TaskStatus = 'todo' | 'in-progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';
export type TemplateCategory = 'Frontend' | 'Backend' | 'Infrastructure' | 'Data';
export type MemberStatus = 'Available' | 'In Deep Work' | 'Out of Office' | 'Invited';
export type UserStatus = 'Available' | 'In Deep Work' | 'Out of Office';
export type PermissionTier =
  | 'Full System Admin'
  | 'Project Lead'
  | 'Contributor'
  | 'External Observer';
export type ActivityCategory = 'task' | 'project' | 'template' | 'team';

export interface TaxonomyFields {
  lob?: string;
  process?: string;
  subProcess?: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  photoURL?: string;
  specialization: string;
  status: UserStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Project extends TaxonomyFields {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  memberIds: string[];
  status: ProjectStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TaskItem extends TaxonomyFields {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeName: string;
  dueDate: string;
  commentsCount: number;
  creatorId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ActivityEntry {
  id: string;
  projectId: string;
  actorId: string;
  actorName: string;
  action: string;
  category: ActivityCategory;
  createdAt?: Timestamp;
}

export interface SquadMember {
  id: string;
  projectId: string;
  name: string;
  email: string;
  specialization: string;
  permissionTier: PermissionTier;
  status: MemberStatus;
  addedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BlueprintTemplate extends TaxonomyFields {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  defaultTasks: string[];
  creatorId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const FIELD_LIMITS = {
  userDisplayName: 100,
  userEmail: 200,
  userPhotoURL: 500,
  userSpecialization: 80,
  projectName: 100,
  projectDescription: 500,
  projectMembersMax: 20,
  taxonomyLob: 80,
  taxonomyProcess: 100,
  taxonomySubProcess: 120,
  taskTitle: 200,
  taskDescription: 1000,
  taskAssigneeName: 100,
  taskDueDate: 40,
  activityActorName: 100,
  activityAction: 240,
  memberName: 100,
  memberEmail: 200,
  memberSpecialization: 80,
  templateName: 100,
  templateDescription: 500,
  templateTasksMax: 20,
} as const;

export function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}
