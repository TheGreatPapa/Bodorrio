export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      budget_categories: {
        Row: {
          created_at: string
          id: string
          name: string
          planned_cents: number
          wedding_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          planned_cents?: number
          wedding_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          planned_cents?: number
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_categories_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          address: string | null
          created_at: string
          description: string | null
          ends_at: string | null
          id: string
          map_url: string | null
          starts_at: string | null
          title: string
          venue_name: string | null
          visible_to_guests: boolean
          wedding_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          map_url?: string | null
          starts_at?: string | null
          title: string
          venue_name?: string | null
          visible_to_guests?: boolean
          wedding_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          map_url?: string | null
          starts_at?: string | null
          title?: string
          venue_name?: string | null
          visible_to_guests?: boolean
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount_cents: number
          category_id: string
          created_at: string
          description: string
          due_date: string | null
          id: string
          notes: string | null
          vendor: string | null
          wedding_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          category_id: string
          created_at?: string
          description: string
          due_date?: string | null
          id?: string
          notes?: string | null
          vendor?: string | null
          wedding_id: string
        }
        Update: {
          amount_cents?: number
          category_id?: string
          created_at?: string
          description?: string
          due_date?: string | null
          id?: string
          notes?: string | null
          vendor?: string | null
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "budget_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "budget_summary"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "expenses_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      guests: {
        Row: {
          created_at: string
          dietary_notes: string | null
          email: string | null
          first_name: string
          household_id: string
          id: string
          invited_at: string | null
          is_child: boolean
          last_name: string | null
          phone: string | null
          rsvp_responded_at: string | null
          rsvp_status: Database["public"]["Enums"]["rsvp_status"]
          terms_accepted_at: string | null
          terms_version: string | null
          user_id: string | null
          wedding_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dietary_notes?: string | null
          email?: string | null
          first_name: string
          household_id: string
          id?: string
          invited_at?: string | null
          is_child?: boolean
          last_name?: string | null
          phone?: string | null
          rsvp_responded_at?: string | null
          rsvp_status?: Database["public"]["Enums"]["rsvp_status"]
          terms_accepted_at?: string | null
          terms_version?: string | null
          user_id?: string | null
          wedding_id: string
        }
        Update: {
          created_at?: string
          dietary_notes?: string | null
          email?: string | null
          first_name?: string
          household_id?: string
          id?: string
          invited_at?: string | null
          is_child?: boolean
          last_name?: string | null
          phone?: string | null
          rsvp_responded_at?: string | null
          rsvp_status?: Database["public"]["Enums"]["rsvp_status"]
          terms_accepted_at?: string | null
          terms_version?: string | null
          user_id?: string | null
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guests_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guests_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          id: string
          leader_guest_id: string | null
          name: string
          notes: string | null
          wedding_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          leader_guest_id?: string | null
          name: string
          notes?: string | null
          wedding_id: string
        }
        Update: {
          created_at?: string
          id?: string
          leader_guest_id?: string | null
          name?: string
          notes?: string | null
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "households_leader_guest_id_fkey"
            columns: ["leader_guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "households_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cents: number
          created_at: string
          expense_id: string
          id: string
          method: string | null
          paid_on: string
          wedding_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          expense_id: string
          id?: string
          method?: string | null
          paid_on?: string
          wedding_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          expense_id?: string
          id?: string
          method?: string | null
          paid_on?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          status: Database["public"]["Enums"]["task_status"]
          title: string
          wedding_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          wedding_id: string
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      wedding_members: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
          wedding_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id: string
          wedding_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wedding_members_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      weddings: {
        Row: {
          created_at: string
          currency: string
          id: string
          name: string
          wedding_date: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          name: string
          wedding_date?: string | null
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          name?: string
          wedding_date?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      budget_summary: {
        Row: {
          category_id: string | null
          committed_cents: number | null
          name: string | null
          paid_cents: number | null
          planned_cents: number | null
          wedding_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "budget_categories_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_terms: { Args: { p_version: string }; Returns: undefined }
      create_wedding: {
        Args: { p_name: string; p_wedding_date?: string }
        Returns: string
      }
      is_wedding_guest: { Args: { p_wedding_id: string }; Returns: boolean }
      is_wedding_member: { Args: { p_wedding_id: string }; Returns: boolean }
      my_led_household_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      submit_rsvp: {
        Args: {
          p_dietary_notes?: string
          p_guest_id: string
          p_status: Database["public"]["Enums"]["rsvp_status"]
        }
        Returns: undefined
      }
    }
    Enums: {
      member_role: "owner" | "planner"
      rsvp_status: "pending" | "attending" | "declined"
      task_status: "todo" | "in_progress" | "done"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      member_role: ["owner", "planner"],
      rsvp_status: ["pending", "attending", "declined"],
      task_status: ["todo", "in_progress", "done"],
    },
  },
} as const
