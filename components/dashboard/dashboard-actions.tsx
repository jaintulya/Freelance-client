"use client";

import * as React from "react";
import { Coins, Plus } from "lucide-react";
import { PaymentFormDialog } from "@/components/payments/payment-form-dialog";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";
import { Button } from "@/components/ui/button";
import type { ClientOptionDTO, ProjectPaymentOptionDTO } from "@/types";

export function DashboardActions({
  clients,
  projectsForPayment,
}: {
  clients: ClientOptionDTO[];
  projectsForPayment: ProjectPaymentOptionDTO[];
}) {
  const [paymentOpen, setPaymentOpen] = React.useState(false);
  const [projectOpen, setProjectOpen] = React.useState(false);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          variant="outline"
          onClick={() => setPaymentOpen(true)}
          disabled={projectsForPayment.length === 0}
        >
          <Coins className="h-4 w-4 text-primary" />
          Record payment
        </Button>
        <Button onClick={() => setProjectOpen(true)}>
          <Plus className="h-4 w-4" />
          New project
        </Button>
      </div>

      <PaymentFormDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        projects={projectsForPayment}
      />

      <ProjectFormDialog
        open={projectOpen}
        onOpenChange={setProjectOpen}
        clients={clients}
      />
    </>
  );
}
