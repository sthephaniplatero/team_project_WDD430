"use client";

import { CalendarCheck2, CalendarClock, XCircle } from "lucide-react";
import { useState } from "react";
import { CancelModal } from "@/components/appointments/CancelModal";
import { CompleteModal } from "@/components/appointments/CompleteModal";
import { RescheduleModal } from "@/components/appointments/RescheduleModal";
import { Button } from "@/components/ui/Button";
import type { AppointmentAction } from "@/lib/appointment-actions";
import type { AppointmentListItem } from "@/lib/appointments";
import type { Role } from "@/lib/constants";

type AppointmentActionsProps = {
  appointment: AppointmentListItem;
  /** The signed-in user's role, so modals can word the other person correctly. */
  role: Role;
  /** What §6.2 allows right now (see availableActions); only these buttons are shown. */
  actions: AppointmentAction[];
  /** Called after a successful change, with a message to announce. */
  onChanged: (message: string) => void;
  /** Buttons sit on a dark background (the featured card): use light variants. */
  onDark?: boolean;
};

/** Action buttons for an appointment card, and the modals they open. */
export function AppointmentActions({ appointment, role, actions, onChanged, onDark = false }: AppointmentActionsProps) {
  const [dialog, setDialog] = useState<AppointmentAction | null>(null);
  const close = () => setDialog(null);
  const done = (message: string) => {
    close();
    onChanged(message);
  };

  return (
    <>
      {actions.includes("reschedule") && (
        <Button variant="outline" className="min-h-10 px-3" onClick={() => setDialog("reschedule")}>
          <CalendarClock aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Reschedule
        </Button>
      )}
      {actions.includes("cancel") && (
        <Button
          variant="ghost"
          className={`min-h-10 px-3 ${onDark ? "text-white hover:bg-white/15" : "text-danger hover:bg-red-50"}`}
          onClick={() => setDialog("cancel")}
        >
          <XCircle aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Cancel
        </Button>
      )}
      {actions.includes("complete") && (
        <Button variant="teal" className="min-h-10 px-3" onClick={() => setDialog("complete")}>
          <CalendarCheck2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Mark as completed
        </Button>
      )}

      {/* Mounted only while open, so each opening starts from a clean state. */}
      {dialog === "reschedule" && (
        <RescheduleModal
          appointment={appointment}
          open
          onOpenChange={(open) => !open && close()}
          onRescheduled={done}
        />
      )}
      {dialog === "cancel" && (
        <CancelModal appointment={appointment} role={role} open onOpenChange={(open) => !open && close()} onCancelled={done} />
      )}
      {dialog === "complete" && (
        <CompleteModal appointment={appointment} open onOpenChange={(open) => !open && close()} onCompleted={done} />
      )}
    </>
  );
}
