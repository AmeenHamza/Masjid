'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import type { AttendanceMonthProps } from '@/features/staff/components/attendance-month';

const AttendanceMonth = dynamic(() => import('@/features/staff/components/attendance-month').then((module) => module.AttendanceMonth), { ssr: false });

/** The month view and its PDF are only loaded when somebody opens them. */
export function AttendanceDetails(props: Omit<AttendanceMonthProps, 'onClose'>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-4">{props.texts.details}</button>
      {open ? <AttendanceMonth {...props} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
