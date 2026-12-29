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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      appreciations: {
        Row: {
          created_at: string
          id: string
          lore_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lore_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lore_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appreciations_lore_id_fkey"
            columns: ["lore_id"]
            isOneToOne: false
            referencedRelation: "lore_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appreciations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      constellation_saves: {
        Row: {
          created_at: string
          id: string
          lore_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lore_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lore_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "constellation_saves_lore_id_fkey"
            columns: ["lore_id"]
            isOneToOne: false
            referencedRelation: "lore_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "constellation_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lore_entries: {
        Row: {
          author_id: string
          body: Json | null
          category: string
          created_at: string
          description: string
          excerpt: string
          folder_id: string | null
          hides_cover: boolean
          id: string
          image_url: string | null
          is_public: boolean
          position: number | null
          project_id: string
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body?: Json | null
          category: string
          created_at?: string
          description: string
          excerpt?: never
          folder_id?: string | null
          hides_cover?: never
          id?: string
          image_url?: string | null
          is_public?: boolean
          position?: number | null
          project_id: string
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: Json | null
          category?: string
          created_at?: string
          description?: string
          excerpt?: never
          folder_id?: string | null
          hides_cover?: never
          id?: string
          image_url?: string | null
          is_public?: boolean
          position?: number | null
          project_id?: string
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lore_entries_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lore_entries_folder_fkey"
            columns: ["folder_id", "project_id"]
            isOneToOne: false
            referencedRelation: "lore_folders"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "lore_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      lore_folders: {
        Row: {
          created_at: string
          id: string
          name: string
          parent_id: string | null
          position: number | null
          project_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          parent_id?: string | null
          position?: number | null
          project_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          parent_id?: string | null
          position?: number | null
          project_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lore_folders_parent_fkey"
            columns: ["parent_id", "project_id"]
            isOneToOne: false
            referencedRelation: "lore_folders"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "lore_folders_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      lore_full_bodies: {
        Row: {
          body: NonNullable<Json>
          lore_id: string
          words: string
        }
        ComputedFields: never
        Insert: {
          body: NonNullable<Json>
          lore_id: string
          words?: never
        }
        Update: {
          body?: NonNullable<Json>
          lore_id?: string
          words?: never
        }
        Relationships: [
          {
            foreignKeyName: "lore_full_bodies_lore_id_fkey"
            columns: ["lore_id"]
            isOneToOne: true
            referencedRelation: "lore_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      lore_versions: {
        Row: {
          before_deletion: boolean
          body: Json | null
          category: string
          description: string | null
          id: string
          image_url: string | null
          kept_at: string
          lore_id: string
          saved_at: string
          tags: string[]
          title: string
          was_public: boolean
        }
        ComputedFields: never
        Insert: {
          before_deletion?: boolean
          body?: Json | null
          category: string
          description?: string | null
          id?: string
          image_url?: string | null
          kept_at?: string
          lore_id: string
          saved_at: string
          tags: string[]
          title: string
          was_public: boolean
        }
        Update: {
          before_deletion?: boolean
          body?: Json | null
          category?: string
          description?: string | null
          id?: string
          image_url?: string | null
          kept_at?: string
          lore_id?: string
          saved_at?: string
          tags?: string[]
          title?: string
          was_public?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "lore_versions_lore_id_fkey"
            columns: ["lore_id"]
            isOneToOne: false
            referencedRelation: "lore_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          id: string
          star_color: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name: string
          id: string
          star_color?: string
          username: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          id?: string
          star_color?: string
          username?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          cover_art: string | null
          cover_url: string | null
          created_at: string
          description: string | null
          format: string
          genre: string | null
          id: string
          is_public: boolean
          owner_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_art?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          format: string
          genre?: string | null
          id?: string
          is_public?: boolean
          owner_id: string
          title: string
          updated_at?: string
        }
        Update: {
          cover_art?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          format?: string
          genre?: string | null
          id?: string
          is_public?: boolean
          owner_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_request: { Args: Record<PropertyKey, never>; Returns: undefined }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      move_lore_and_delete_project: {
        Args: { source_project_id: string; target_project_id: string }
        Returns: boolean
      }
      set_folder_order: {
        Args: { folder_ids: string[]; project_id: string }
        Returns: undefined
      }
      set_lore_order: {
        Args: { lore_ids: string[]; project_id: string }
        Returns: undefined
      }
      tags_are_valid: { Args: { tags: string[] }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
