// Hand-written to match supabase/migrations. Once the project is linked,
// replace with the generated version: `npm run db:types`.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Table<Row, Required extends keyof Row, Rel = []> = {
  Row: Row
  Insert: Partial<Row> & Pick<Row, Required>
  Update: Partial<Row>
  Relationships: Rel
}

export type MemberRole = 'owner' | 'planner'
export type RsvpStatus = 'pending' | 'attending' | 'declined'
export type TaskStatus = 'todo' | 'in_progress' | 'done'

export type Wedding = {
  id: string
  name: string
  wedding_date: string | null
  currency: string
  created_at: string
}

export type WeddingMember = {
  wedding_id: string
  user_id: string
  role: MemberRole
  created_at: string
}

export type Household = {
  id: string
  wedding_id: string
  name: string
  notes: string | null
  /** Guest who leads the party: sees and answers for everyone in it. */
  leader_guest_id: string | null
  created_at: string
}

export type Guest = {
  id: string
  wedding_id: string
  household_id: string
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  is_child: boolean
  dietary_notes: string | null
  rsvp_status: RsvpStatus
  rsvp_responded_at: string | null
  user_id: string | null
  invited_at: string | null
  terms_version: string | null
  terms_accepted_at: string | null
  created_at: string
}

export type WeddingEvent = {
  id: string
  wedding_id: string
  title: string
  starts_at: string | null
  ends_at: string | null
  venue_name: string | null
  address: string | null
  map_url: string | null
  description: string | null
  visible_to_guests: boolean
  created_at: string
}

export type BudgetCategory = {
  id: string
  wedding_id: string
  name: string
  planned_cents: number
  created_at: string
}

export type Expense = {
  id: string
  wedding_id: string
  category_id: string
  description: string
  vendor: string | null
  amount_cents: number
  due_date: string | null
  notes: string | null
  created_at: string
}

export type Payment = {
  id: string
  wedding_id: string
  expense_id: string
  amount_cents: number
  paid_on: string
  method: string | null
  created_at: string
}

export type Task = {
  id: string
  wedding_id: string
  title: string
  description: string | null
  due_date: string | null
  status: TaskStatus
  assigned_to: string | null
  completed_at: string | null
  created_at: string
}

export type BudgetSummary = {
  wedding_id: string
  category_id: string
  name: string
  planned_cents: number
  committed_cents: number
  paid_cents: number
}

export type Database = {
  public: {
    Tables: {
      weddings: Table<Wedding, 'name'>
      wedding_members: Table<WeddingMember, 'wedding_id' | 'user_id'>
      households: Table<
        Household,
        'wedding_id' | 'name',
        [
          {
            foreignKeyName: 'households_leader_guest_id_fkey'
            columns: ['leader_guest_id']
            isOneToOne: false
            referencedRelation: 'guests'
            referencedColumns: ['id']
          },
        ]
      >
      guests: Table<
        Guest,
        'wedding_id' | 'household_id' | 'first_name',
        [
          {
            foreignKeyName: 'guests_household_id_fkey'
            columns: ['household_id']
            isOneToOne: false
            referencedRelation: 'households'
            referencedColumns: ['id']
          },
        ]
      >
      events: Table<WeddingEvent, 'wedding_id' | 'title'>
      budget_categories: Table<BudgetCategory, 'wedding_id' | 'name'>
      expenses: Table<Expense, 'wedding_id' | 'category_id' | 'description' | 'amount_cents'>
      payments: Table<
        Payment,
        'wedding_id' | 'expense_id' | 'amount_cents',
        [
          {
            foreignKeyName: 'payments_expense_id_fkey'
            columns: ['expense_id']
            isOneToOne: false
            referencedRelation: 'expenses'
            referencedColumns: ['id']
          },
        ]
      >
      tasks: Table<Task, 'wedding_id' | 'title'>
    }
    Views: {
      budget_summary: { Row: BudgetSummary; Relationships: [] }
    }
    Functions: {
      create_wedding: { Args: { p_name: string; p_wedding_date?: string | null }; Returns: string }
      submit_rsvp: {
        Args: { p_guest_id: string; p_status: RsvpStatus; p_dietary_notes?: string | null }
        Returns: undefined
      }
      is_wedding_member: { Args: { p_wedding_id: string }; Returns: boolean }
      is_wedding_guest: { Args: { p_wedding_id: string }; Returns: boolean }
      my_led_household_ids: { Args: Record<string, never>; Returns: string[] }
      accept_terms: { Args: { p_version: string }; Returns: undefined }
    }
    Enums: {
      member_role: MemberRole
      rsvp_status: RsvpStatus
      task_status: TaskStatus
    }
    CompositeTypes: Record<string, never>
  }
}
