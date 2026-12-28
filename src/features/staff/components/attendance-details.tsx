'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { buttonStyle } from '@/components/ui/button-style';
import type { AttendanceMonthProps } from '@/features/staff/components/attendance-month';

const AttendanceMonth = dynamic(() => import('@/features/staff/components/attendance-month').then((module) => module.AttendanceMonth), { ssr: false });

/** The month view and its PDF are only loaded when somebody opens them. */
export function AttendanceDetails(props: Omit<AttendanceMonthProps, 'onClose'>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${buttonStyle('outline')} mt-4 w-full`}>{props.texts.details}</button>
      {open ? <AttendanceMonth {...props} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
