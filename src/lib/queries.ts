import { queryOptions } from '@tanstack/react-query'
import { supabase, unwrap } from './supabase'
import type { BudgetSummary } from './models'

// Queries shared by more than one page. Keys start with the area and the
// wedding id so a page can invalidate everything it owns at once.

export const budgetSummaryQuery = (weddingId: string) =>
  queryOptions({
    queryKey: ['budget', weddingId, 'summary'],
    queryFn: async () =>
      unwrap(
        await supabase.from('budget_summary').select('*').eq('wedding_id', weddingId).order('name'),
      ) as BudgetSummary[],
  })

export const tasksQuery = (weddingId: string) =>
  queryOptions({
    queryKey: ['tasks', weddingId],
    queryFn: async () =>
      unwrap(
        await supabase
          .from('tasks')
          .select('*')
          .eq('wedding_id', weddingId)
          .order('due_date', { nullsFirst: false })
          .order('created_at'),
      ),
  })

export const guestStatusQuery = (weddingId: string) =>
  queryOptions({
    queryKey: ['households', weddingId, 'status'],
    queryFn: async () =>
      unwrap(await supabase.from('guests').select('rsvp_status').eq('wedding_id', weddingId)),
  })
