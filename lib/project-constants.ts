import type { ProjectStatus } from "@/types";

export const PROJECT_STATUS_COLORS: Record<ProjectStatus, string> = {
  Completed: "#D9B876",
  "In Progress": "#86B79A",
  Planning: "#8E8A83",
  "On Hold": "#6C665D",
  Cancelled: "#D98A73",
};
