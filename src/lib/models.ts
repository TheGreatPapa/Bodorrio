// Row types used by the app, derived from the generated database types.
// database.types.ts is generated (`npm run db:types`); don't edit it by hand.
import type { Enums, Tables } from './database.types'

export type Wedding = Tables<'weddings'>
export type Household = Tables<'households'>
export type Guest = Tables<'guests'>
export type WeddingEvent = Tables<'events'>
export type Expense = Tables<'expenses'>
export type Payment = Tables<'payments'>
export type Task = Tables<'tasks'>

export type RsvpStatus = Enums<'rsvp_status'>
export type TaskStatus = Enums<'task_status'>

// Postgres reports every view column as nullable; this view never returns
// nulls (ids from a table, sums wrapped in coalesce).
export type BudgetSummary = { [K in keyof Tables<'budget_summary'>]: NonNullable<Tables<'budget_summary'>[K]> }
