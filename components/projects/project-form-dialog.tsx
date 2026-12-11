"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  projectFormSchema,
  type ProjectFormInput,
} from "@/schemas/project";
import { createProjectAction, updateProjectAction } from "@/actions/project";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toDateInputValue } from "@/lib/utils";
import type { ClientOptionDTO, ProjectListItemDTO } from "@/types";

interface ProjectFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: ClientOptionDTO[];
  project?: ProjectListItemDTO | null;
  defaultClientId?: string;
}

function defaultStartAndDeadline() {
  const today = new Date();
  const in30 = new Date();
  in30.setDate(today.getDate() + 30);
  return {
    start: today.toISOString().slice(0, 10),
    deadline: in30.toISOString().slice(0, 10),
  };
}

function ProjectFormBody({
  clients,
  project,
  defaultClientId,
  onSuccess,
  onCancel,
}: {
  clients: ClientOptionDTO[];
  project?: ProjectListItemDTO | null;
  defaultClientId?: string;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [budgetInput, setBudgetInput] = React.useState<string>(
    project ? String(project.budget) : ""
  );
  const [agreedInput, setAgreedInput] = React.useState<string>(
    project ? String(project.agreedAmount) : ""
  );
  const dates = defaultStartAndDeadline();

  const form = useForm<ProjectFormInput>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      clientId: project?.clientId ?? defaultClientId ?? clients[0]?.id ?? "",
      title: project?.title ?? "",
      description: project?.description ?? "",
      budget: project?.budget ?? 0,
      agreedAmount: project?.agreedAmount ?? 0,
      startDate: project ? toDateInputValue(project.startDate) : dates.start,
      deadline: project ? toDateInputValue(project.deadline) : dates.deadline,
      status: project?.status ?? "Planning",
      priority: project?.priority ?? "Medium",
    },
  });

  async function onSubmit(values: ProjectFormInput) {
    setServerError(null);
    const res = project
      ? await updateProjectAction(project.id, values)
      : await createProjectAction(values);

    if (!res.success) {
      setServerError(res.error);
      toast.error(res.error);
      return;
    }

    toast.success(project ? "Project updated" : "Project created");
    onSuccess();
  }

  if (clients.length === 0) {
    return (
      <div className="space-y-4 py-2 text-sm">
        <p className="text-muted-foreground">
          You need at least one client in your directory before creating a
          project.
        </p>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            Close
          </Button>
          <Button asChild>
            <Link href="/clients">Go to Clients</Link>
          </Button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
          >
            {serverError}
          </div>
        )}

        <FormField
          control={form.control}
          name="clientId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Client *</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select client..." />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                      {c.company ? ` (${c.company})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Project Title *</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. Brand website & case-study CMS"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder="Scope, key deliverables, and client expectations..."
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="budget"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Estimated Budget (₹)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0"
                    className="tabular-nums"
                    value={budgetInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setBudgetInput(raw);
                      const parsedNum = Number(raw);
                      field.onChange(
                        raw.trim() === "" || !Number.isFinite(parsedNum)
                          ? 0
                          : parsedNum
                      );
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="agreedAmount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Agreed Payment Amount (₹)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0"
                    className="tabular-nums"
                    value={agreedInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setAgreedInput(raw);
                      const parsedNum = Number(raw);
                      field.onChange(
                        raw.trim() === "" || !Number.isFinite(parsedNum)
                          ? 0
                          : parsedNum
                      );
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Start Date *</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="deadline"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Deadline *</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {PROJECT_STATUSES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Priority</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {PROJECT_PRIORITIES.map((pr) => (
                      <SelectItem key={pr} value={pr}>
                        {pr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : project ? (
              "Save Changes"
            ) : (
              "Create Project"
            )}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  clients,
  project,
  defaultClientId,
}: ProjectFormDialogProps) {
  const router = useRouter();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>
            {project ? "Edit Project" : "New Project"}
          </DialogTitle>
          <DialogDescription>
            {project
              ? "Update scope, timeline, agreed fee, status, or client link."
              : "Link a client, set budget & agreed fee, and define your timeline."}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <ProjectFormBody
            key={project?.id ?? `new-${defaultClientId ?? "proj"}`}
            clients={clients}
            project={project}
            defaultClientId={defaultClientId}
            onCancel={() => onOpenChange(false)}
            onSuccess={() => {
              onOpenChange(false);
              router.refresh();
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
