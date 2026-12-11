export type ActionResult<T = void> =
  | { success: true; data: T; error?: never }
  | { success: false; error: string; data?: never };

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
}

export type ProjectStatus =
  | "Planning"
  | "In Progress"
  | "On Hold"
  | "Completed"
  | "Cancelled";

export type PriorityLevel = "Low" | "Medium" | "High" | "Urgent";

export type TaskType = "task" | "milestone";

export type TaskStatus = "To Do" | "In Progress" | "Completed";

export type DeliverableSide = "my_side" | "from_client";

export type DeliverableStatus =
  | "Pending"
  | "Submitted"
  | "Approved"
  | "Revision Required";

export type PaymentType = "advance" | "milestone" | "final" | "other";

export type ActivityType =
  | "comment"
  | "status_change"
  | "payment_added"
  | "payment_updated"
  | "payment_deleted"
  | "deliverable_added"
  | "deliverable_status"
  | "project_created";

export interface ClientOptionDTO {
  id: string;
  name: string;
  company: string;
}

export interface ClientRecentProjectDTO {
  id: string;
  title: string;
  status: ProjectStatus;
  agreedAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  deadline: string;
}

export interface ClientListItemDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  projectCount: number;
  activeProjectCount: number;
  billedTotal: number;
  paidTotal: number;
  outstandingTotal: number;
  recentProjects?: ClientRecentProjectDTO[];
}

export interface ClientProjectSummaryDTO {
  id: string;
  title: string;
  description: string;
  budget: number;
  agreedAmount: number;
  startDate: string;
  deadline: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  progress: number;
  paidAmount: number;
  outstandingAmount: number;
}

export interface ClientPaymentSummaryDTO {
  id: string;
  projectId: string;
  projectTitle: string;
  amount: number;
  discountAmount: number;
  type: PaymentType;
  date: string;
  method: string;
  note: string;
}

export interface ClientProfileDTO {
  client: ClientListItemDTO;
  projects: ClientProjectSummaryDTO[];
  payments: ClientPaymentSummaryDTO[];
}

export interface ProjectListItemDTO {
  id: string;
  clientId: string;
  clientName: string;
  clientCompany: string;
  title: string;
  description: string;
  budget: number;
  agreedAmount: number;
  startDate: string;
  deadline: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  progress: number;
  paidAmount: number;
  outstandingAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectsPageDataDTO {
  projects: ProjectListItemDTO[];
  clients: ClientOptionDTO[];
  counts: {
    total: number;
    Planning: number;
    "In Progress": number;
    "On Hold": number;
    Completed: number;
    Cancelled: number;
  };
}

export interface TaskItemDTO {
  id: string;
  projectId: string;
  title: string;
  description: string;
  type: TaskType;
  deadline: string;
  priority: PriorityLevel;
  status: TaskStatus;
  completedAt: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface DeliverableAttachmentDTO {
  id: string;
  label: string;
  url: string;
}

export interface DeliverableHistoryDTO {
  id: string;
  status: DeliverableStatus;
  note: string;
  changedAt: string;
}

export interface DeliverableItemDTO {
  id: string;
  projectId: string;
  title: string;
  description: string;
  side: DeliverableSide;
  submissionDate: string | null;
  attachments: DeliverableAttachmentDTO[];
  status: DeliverableStatus;
  statusHistory: DeliverableHistoryDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentItemDTO {
  id: string;
  projectId: string;
  projectTitle: string;
  clientId: string;
  clientName: string;
  clientCompany: string;
  amount: number;
  discountAmount: number;
  type: PaymentType;
  date: string;
  method: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectPaymentOptionDTO {
  id: string;
  title: string;
  clientId: string;
  clientName: string;
  clientCompany: string;
  agreedAmount: number;
  paidAmount: number;
  discountAmount: number;
  outstandingAmount: number;
  status: ProjectStatus;
}

export interface ProjectEarningsRowDTO {
  projectId: string;
  title: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  deadline: string;
  clientId: string;
  clientName: string;
  clientCompany: string;
  agreedAmount: number;
  paidAmount: number;
  discountAmount: number;
  outstandingAmount: number;
  overpaidAmount: number;
  paymentCount: number;
  lastPaymentDate: string | null;
  progressPercent: number;
}

export interface PaymentsPageDataDTO {
  summary: {
    totalAgreed: number;
    totalEarned: number;
    totalDiscount: number;
    totalOutstanding: number;
    totalOverpaid: number;
    collectionRate: number;
    paymentCount: number;
    pendingProjectsCount: number;
    overpaidProjectsCount: number;
  };
  projectEarnings: ProjectEarningsRowDTO[];
  payments: PaymentItemDTO[];
  clients: ClientOptionDTO[];
  projects: ProjectPaymentOptionDTO[];
}

export interface ActivityItemDTO {
  id: string;
  projectId: string;
  type: ActivityType;
  message: string;
  createdAt: string;
}

export interface ProjectWorkspaceDTO {
  project: ProjectListItemDTO & {
    clientEmail: string;
    clientPhone: string;
  };
  clients: ClientOptionDTO[];
  tasks: TaskItemDTO[];
  deliverables: DeliverableItemDTO[];
  payments: PaymentItemDTO[];
  activities: ActivityItemDTO[];
  paymentsCount: number;
}

export interface MonthlyEarningsPointDTO {
  monthKey: string;
  label: string;
  shortLabel: string;
  earnings: number;
  count: number;
  isCurrentMonth: boolean;
}

export interface StatusSplitItemDTO {
  status: ProjectStatus;
  count: number;
  color: string;
  percentage: number;
}

export interface UpcomingDeadlineItemDTO {
  id: string;
  kind: "task" | "milestone" | "project";
  title: string;
  projectId: string;
  projectTitle: string;
  clientName: string;
  deadline: string;
  daysDelta: number;
  priority: PriorityLevel;
}

export interface NudgeAlertItemDTO {
  id: string;
  category: "payment" | "revision" | "on_hold";
  eyebrow: string;
  message: string;
  href: string;
  actionLabel?: string;
}

export interface DashboardDataDTO {
  stats: {
    totalEarnings: number;
    thisMonthEarnings: number;
    outstandingAmount: number;
    pendingProjectsCount: number;
    overdueAmount: number;
    activeProjectsCount: number;
    inProgressCount: number;
    planningCount: number;
    onHoldCount: number;
    completedProjectsCount: number;
    totalProjectsCount: number;
    clientsCount: number;
    dueNext7DaysCount: number;
    overdueItemsCount: number;
  };
  monthlyEarnings: MonthlyEarningsPointDTO[];
  bestMonthLabel: string;
  statusBreakdown: StatusSplitItemDTO[];
  upcomingDeadlines: UpcomingDeadlineItemDTO[];
  nudges: NudgeAlertItemDTO[];
  clients: ClientOptionDTO[];
  projectsForPayment: ProjectPaymentOptionDTO[];
}

export interface ReportRowDTO {
  projectId: string;
  title: string;
  clientId: string;
  clientName: string;
  clientCompany: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  startDate: string;
  deadline: string;
  budget: number;
  agreedAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  progress: number;
  tasksCompleted: number;
  tasksTotal: number;
  deliverablesApproved: number;
  deliverablesTotal: number;
  paymentsCount: number;
}

export interface ReportTotalsDTO {
  projectCount: number;
  totalBudget: number;
  totalAgreed: number;
  totalPaid: number;
  totalOutstanding: number;
  totalTasksCompleted: number;
  totalTasks: number;
  totalDeliverablesApproved: number;
  totalDeliverables: number;
  avgProgress: number;
}

export interface ReportsPageDataDTO {
  rows: ReportRowDTO[];
  totals: ReportTotalsDTO;
  clients: ClientOptionDTO[];
}
