import { useState, useEffect } from 'react';
import { useFirestore } from './useFirestore';
import { AttendanceRecord, AdvanceRecord, PenaltyRecord, PaymentRecord } from '../types/workers';

export function useWorkerHistory(workerId?: string) {
  const { subscribe } = useFirestore();
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [advances, setAdvances] = useState<AdvanceRecord[]>([]);
  const [penalties, setPenalties] = useState<PenaltyRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!workerId) return;

    setLoading(true);
    const unsubs: Array<() => void> = [];

    const aUnsub = subscribe<AttendanceRecord>('attendance', (data) => {
      setAttendance(data.filter(a => a.workerId === workerId));
    });
    if (aUnsub) unsubs.push(aUnsub);

    const advUnsub = subscribe<AdvanceRecord>('advances', (data) => {
      setAdvances(data.filter(a => a.workerId === workerId));
    });
    if (advUnsub) unsubs.push(advUnsub);

    const pUnsub = subscribe<PenaltyRecord>('penalties', (data) => {
      setPenalties(data.filter(p => p.workerId === workerId));
    });
    if (pUnsub) unsubs.push(pUnsub);

    const payUnsub = subscribe<PaymentRecord>('payments', (data) => {
      setPayments(data.filter(p => p.workerId === workerId));
    });
    if (payUnsub) unsubs.push(payUnsub);

    setLoading(false);

    return () => {
      unsubs.forEach(unsub => unsub());
    };
  }, [workerId, subscribe]);

  return {
    attendance,
    advances,
    penalties,
    payments,
    loading
  };
}
