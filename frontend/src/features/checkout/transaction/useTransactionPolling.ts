import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch } from '../../../app/hooks';
import { isFinal, type TransactionStatus } from './transaction';
import { refreshTransaction } from './transactionSlice';

export const POLL_INTERVAL_MS = 2000;
export const MAX_POLLS = 30; // ~1 minute

/**
 * Polls GET /transactions/:id (which syncs with the gateway) until the status is final.
 * After MAX_POLLS it stops and lets the user check again manually.
 */
export const useTransactionPolling = (id: string | null, status: TransactionStatus | undefined) => {
  const dispatch = useAppDispatch();
  const [polls, setPolls] = useState(0);
  const finished = status !== undefined && isFinal(status);
  const exhausted = !finished && polls >= MAX_POLLS;

  useEffect(() => {
    if (!id || finished || exhausted) return;
    // First request right away (e.g. after a refresh), then every interval.
    const delay = polls === 0 && status === undefined ? 0 : POLL_INTERVAL_MS;
    const timer = setTimeout(() => {
      void dispatch(refreshTransaction(id)).finally(() => setPolls((count) => count + 1));
    }, delay);
    return () => clearTimeout(timer);
  }, [dispatch, id, finished, exhausted, polls, status]);

  const checkAgain = useCallback(() => setPolls(0), []);
  return { exhausted, checkAgain };
};
