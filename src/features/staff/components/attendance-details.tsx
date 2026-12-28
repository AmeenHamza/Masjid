'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import type { StaffAttendanceModalProps } from '@/features/staff/components/staff-attendance-modal';

const StaffAttendanceModal = dynamic(() => import('@/features/staff/components/staff-attendance-modal').then((module) => module.StaffAttendanceModal), { ssr: false });

type Props = Omit<StaffAttendanceModalProps, 'open' | 'onOpenChange'> & { label: string };

/** The month view and its PDF are only loaded when somebody opens them. */
export function AttendanceDetails({ label, ...modal }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="mt-4 min-h-11 w-full rounded-xl border border-slate-300 text-sm font-bold dark:border-white/15">{label}</button>
      {open ? <StaffAttendanceModal {...modal} open onOpenChange={setOpen} /> : null}
    </>
  );
}
