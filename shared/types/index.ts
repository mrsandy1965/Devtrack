// shared/types/index.ts

/** A string over the wire, an ObjectId inside Mongoose documents. */
export type ObjectIdStr = any;

// -- ENUMS --
export const VALID_STATUSES = ['backlog', 'todo', 'in_progress', 'in_review', 'done', 'cancelled'] as const;
export type TaskStatus = typeof VALID_STATUSES[number];

export const VALID_PRIORITIES = ['urgent', 'high', 'medium', 'low', 'no_priority'] as const;
export type TaskPriority = typeof VALID_PRIORITIES[number];

export const HABIT_TYPES = ['dsa', 'project', 'learning', 'other'] as const;
export type HabitType = typeof HABIT_TYPES[number];

export const HABIT_RECURRENCE = ['daily', 'weekly'] as const;
export type HabitRecurrence = typeof HABIT_RECURRENCE[number];

export const INTERNSHIP_STATUSES = ['Applied', 'OA', 'Interview', 'Rejected', 'Offer'] as const;
export type InternshipStatus = typeof INTERNSHIP_STATUSES[number];

export const CYCLE_STATUSES = ['upcoming', 'active', 'completed'] as const;
export type CycleStatus = typeof CYCLE_STATUSES[number];

export const ACTIVITY_ACTIONS = [
  'created', 'updated_status', 'updated_priority', 'moved_column',
  'renamed', 'updated', 'deleted', 'assigned_cycle', 'unassigned_cycle', 'commented'
] as const;
export type ActivityAction = typeof ACTIVITY_ACTIONS[number];

// -- INTERFACES --

export type Plan = 'free' | 'pro';

export interface IBilling {
  customerId?: string;
  subscriptionId?: string;
  status?: string;
  /** Pro access lasts until this date. */
  proUntil?: Date | string | null;
  cancelAtPeriodEnd?: boolean;
  /** Timestamp of the last webhook applied, so late events can't undo newer ones. */
  lastEventAt?: Date | string;
}

export interface IUser {
  _id: ObjectIdStr;
  name: string;
  email: string;
  emailVerified: boolean;
  timezone: string;
  githubUsername?: string;
  /** True once a token proved the account belongs to this user. */
  githubVerified: boolean;
  avatarUrl?: string;
  careerScore: number;
  emailReminders: boolean;
  publicSlug?: string;
  publicProfile: boolean;
  billing?: IBilling;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface IProject {
  _id: ObjectIdStr;
  userId: ObjectIdStr | IUser;
  name: string;
  description?: string;
  color: string;
  icon?: string;
  status: 'active' | 'archived';
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ILabel {
  name: string;
  color: string;
}

export interface ISubtask {
  title: string;
  completed: boolean;
}

export interface ITask {
  _id: ObjectIdStr;
  projectId: ObjectIdStr | IProject;
  userId: ObjectIdStr | IUser;
  cycleId?: ObjectIdStr | ICycle;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  labels: ILabel[];
  estimate: number;
  dueDate?: Date | string;
  subtasks: ISubtask[];
  orderIndex: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface IComment {
  _id: ObjectIdStr;
  taskId: ObjectIdStr | ITask;
  userId: ObjectIdStr | IUser;
  content: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ICycle {
  _id: ObjectIdStr;
  userId: ObjectIdStr | IUser;
  projectId: ObjectIdStr | IProject;
  name: string;
  description?: string;
  startDate: Date | string;
  endDate: Date | string;
  status: CycleStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface IActivityLog {
  _id: ObjectIdStr;
  entityType: 'Project' | 'Task' | 'Cycle';
  entityId: ObjectIdStr;
  userId: ObjectIdStr | IUser;
  action: ActivityAction;
  metadata?: Record<string, unknown>;
  createdAt: Date | string;
}

// -- Career OS Interfaces --

export interface IHabit {
  _id: ObjectIdStr;
  userId: ObjectIdStr | IUser;
  title: string;
  type: HabitType;
  recurrence: HabitRecurrence;
  githubLinked: boolean;
  isActive: boolean;
  currentStreak: number;
  longestStreak: number;
  totalCompletions: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface IHabitLog {
  _id: ObjectIdStr;
  habitId: ObjectIdStr | IHabit;
  userId: ObjectIdStr | IUser;
  /** Calendar day in the user's own time zone, YYYY-MM-DD. */
  day: string;
  source: 'manual' | 'github';
  commitCount: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface IStatusHistory {
  status: InternshipStatus;
  changedAt: Date | string;
}

export interface IInternshipApplication {
  _id: ObjectIdStr;
  userId: ObjectIdStr | IUser;
  companyName: string;
  role: string;
  status: InternshipStatus;
  appliedDate: Date | string;
  jobLink?: string;
  source?: string;
  location?: string;
  salary?: string;
  notes?: string;
  nextAction?: string;
  nextActionAt?: string | null;
  statusHistory: IStatusHistory[];
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface IFocusSession {
  _id: ObjectIdStr;
  userId: ObjectIdStr | IUser;
  habitId?: ObjectIdStr | IHabit;
  duration: number; // planned minutes
  actualMinutes: number;
  startTime: Date | string;
  endTime?: Date | string;
  sessionDate: Date | string;
  completed: boolean;
  notes?: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}
