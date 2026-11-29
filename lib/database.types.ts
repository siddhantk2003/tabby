
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity": {
                  Row: {
                    "actor_id": string | null,"amount_paise": number | null,"created_at": string,"expense_id": string | null,"group_id": string,"id": string,"kind": string,"settlement_id": string | null,"subject_id": string | null,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"amount_paise"?: number | null,"created_at"?: string,"expense_id"?: string | null,"group_id": string,"id"?: string,"kind": string,"settlement_id"?: string | null,"subject_id"?: string | null,"title"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"amount_paise"?: number | null,"created_at"?: string,"expense_id"?: string | null,"group_id"?: string,"id"?: string,"kind"?: string,"settlement_id"?: string | null,"subject_id"?: string | null,"title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_expense_id_fkey"
      columns: ["expense_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_settlement_id_fkey"
      columns: ["settlement_id"]
isOneToOne: false
      referencedRelation: "settlements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"expense_splits": {
                  Row: {
                    "expense_id": string,"share_paise": number,"user_id": string,"weight": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "expense_id": string,"share_paise": number,"user_id": string,"weight"?: number | null
                  }
                  Update: {
                    "expense_id"?: string,"share_paise"?: number,"user_id"?: string,"weight"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "expense_splits_expense_id_fkey"
      columns: ["expense_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expense_splits_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount_paise": number,"category": string,"client_id": string | null,"created_at": string,"created_by": string,"deleted_at": string | null,"group_id": string,"id": string,"note": string | null,"paid_by": string,"receipt_path": string | null,"spent_at": string,"split_type": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"category"?: string,"client_id"?: string | null,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"group_id": string,"id"?: string,"note"?: string | null,"paid_by": string,"receipt_path"?: string | null,"spent_at"?: string,"split_type": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"category"?: string,"client_id"?: string | null,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"group_id"?: string,"id"?: string,"note"?: string | null,"paid_by"?: string,"receipt_path"?: string | null,"spent_at"?: string,"split_type"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_paid_by_fkey"
      columns: ["paid_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"group_members": {
                  Row: {
                    "group_id": string,"joined_at": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"joined_at"?: string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "group_id"?: string,"joined_at"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string,"deleted_at": string | null,"icon": string,"id": string,"invite_code": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"icon"?: string,"id"?: string,"invite_code": string,"name": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"icon"?: string,"id"?: string,"invite_code"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"id": string,"name": string,"updated_at": string,"upi_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"id": string,"name": string,"updated_at"?: string,"upi_id"?: string | null
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"upi_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"settlement_allocations": {
                  Row: {
                    "amount_paise": number,"expense_id": string,"settlement_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"expense_id": string,"settlement_id": string,"user_id": string
                  }
                  Update: {
                    "amount_paise"?: number,"expense_id"?: string,"settlement_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "settlement_allocations_expense_id_fkey"
      columns: ["expense_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlement_allocations_settlement_id_fkey"
      columns: ["settlement_id"]
isOneToOne: false
      referencedRelation: "settlements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlement_allocations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"settlements": {
                  Row: {
                    "amount_paise": number,"confirmed_at": string | null,"confirmed_by": string | null,"created_at": string,"created_by": string,"deleted_at": string | null,"expense_id": string | null,"from_user": string,"group_id": string,"id": string,"note": string | null,"to_user": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"expense_id"?: string | null,"from_user": string,"group_id": string,"id"?: string,"note"?: string | null,"to_user": string
                  }
                  Update: {
                    "amount_paise"?: number,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"expense_id"?: string | null,"from_user"?: string,"group_id"?: string,"id"?: string,"note"?: string | null,"to_user"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "settlements_confirmed_by_fkey"
      columns: ["confirmed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlements_expense_id_fkey"
      columns: ["expense_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlements_from_user_fkey"
      columns: ["from_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlements_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlements_to_user_fkey"
      columns: ["to_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "group_balances": {
                  Row: {
                    "group_id": string,"net_paise": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "_allocate_settlement":
{ Args: { "p_settlement": string }; Returns: undefined
                           },
"_unlink_stale_share_payments":
{ Args: { "p_expense": string }; Returns: undefined
                           },
"_write_splits":
{ Args: { "p_amount": number,"p_expense": string,"p_group": string,"p_paid_by": string,"p_splits": Json }; Returns: undefined
                           },
"add_expense":
{ Args: { "p_amount": number,"p_category"?: string,"p_client_id"?: string,"p_group": string,"p_note"?: string,"p_paid_by": string,"p_spent_at"?: string,"p_split_type": string,"p_splits": Json,"p_title": string }; Returns: string
                           },
"can_edit_expense":
{ Args: { "p_expense": string }; Returns: boolean
                           },
"confirm_settlement":
{ Args: { "p_settlement": string }; Returns: undefined
                           },
"create_group":
{ Args: { "p_icon"?: string,"p_name": string }; Returns: string
                           },
"delete_group":
{ Args: { "p_group": string }; Returns: undefined
                           },
"generate_invite_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"in_my_groups_history":
{ Args: { "other": string }; Returns: boolean
                           },
"is_group_member":
{ Args: { "gid": string }; Returns: boolean
                           },
"join_group":
{ Args: { "p_code": string }; Returns: string
                           },
"leave_group":
{ Args: { "p_group": string }; Returns: undefined
                           },
"member_net":
{ Args: { "p_group": string,"p_user": string }; Returns: number
                           },
"my_balance_summary":
{ Args: Record<PropertyKey, never>; Returns: {
              "i_owe": number,"net": number,"owed_to_me": number
            }[]
                           },
"orphan_receipts":
{ Args: { "p_limit"?: number }; Returns: {
              "name": string
            }[]
                           },
"preview_invite":
{ Args: { "p_code": string }; Returns: {
              "already_member": boolean,"group_id": string,"icon": string,"member_count": number,"name": string
            }[]
                           },
"receipt_group":
{ Args: { "object_name": string }; Returns: string
                           },
"record_settlement":
{ Args: { "p_amount": number,"p_from": string,"p_group": string,"p_note"?: string,"p_to": string }; Returns: string
                           },
"regenerate_invite":
{ Args: { "p_group": string }; Returns: string
                           },
"remove_member":
{ Args: { "p_group": string,"p_user": string }; Returns: undefined
                           },
"set_expense_deleted":
{ Args: { "p_deleted": boolean,"p_expense": string }; Returns: undefined
                           },
"set_expense_receipt":
{ Args: { "p_expense": string,"p_path": string }; Returns: undefined
                           },
"set_settlement_deleted":
{ Args: { "p_deleted": boolean,"p_settlement": string }; Returns: undefined
                           },
"set_share_paid":
{ Args: { "p_expense": string,"p_paid": boolean,"p_user": string }; Returns: undefined
                           },
"share_is_paid":
{ Args: { "p_expense": string,"p_user": string }; Returns: boolean
                           },
"shares_group_with":
{ Args: { "other": string }; Returns: boolean
                           },
"update_expense":
{ Args: { "p_amount": number,"p_category": string,"p_expense": string,"p_note": string,"p_paid_by": string,"p_spent_at": string,"p_split_type": string,"p_splits": Json,"p_title": string }; Returns: undefined
                           },
"update_group":
{ Args: { "p_group": string,"p_icon": string,"p_name": string }; Returns: undefined
                           },
"update_settlement":
{ Args: { "p_amount": number,"p_settlement": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
