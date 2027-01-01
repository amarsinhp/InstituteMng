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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_settings: {
        Row: {
          created_at: string
          description: string | null
          id: string
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key: string
          setting_value?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key?: string
          setting_value?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      attendance: {
        Row: {
          check_in_time: string | null
          check_out_time: string | null
          created_at: string
          date: string
          group_id: string | null
          id: string
          marked_by: string | null
          notes: string | null
          organization_id: string
          status: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          check_in_time?: string | null
          check_out_time?: string | null
          created_at?: string
          date?: string
          group_id?: string | null
          id?: string
          marked_by?: string | null
          notes?: string | null
          organization_id: string
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          check_in_time?: string | null
          check_out_time?: string | null
          created_at?: string
          date?: string
          group_id?: string | null
          id?: string
          marked_by?: string | null
          notes?: string | null
          organization_id?: string
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          ip_address: string | null
          new_data: Json | null
          old_data: Json | null
          organization_id: string | null
          record_id: string
          table_name: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          organization_id?: string | null
          record_id: string
          table_name: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          organization_id?: string | null
          record_id?: string
          table_name?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_logs: {
        Row: {
          communication_type: string
          created_at: string
          id: string
          message_template: string | null
          notes: string | null
          organization_id: string
          recipient_email: string | null
          recipient_phone: string | null
          student_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          communication_type: string
          created_at?: string
          id?: string
          message_template?: string | null
          notes?: string | null
          organization_id: string
          recipient_email?: string | null
          recipient_phone?: string | null
          student_id: string
          user_id: string
        }
        Update: {
          communication_type?: string
          created_at?: string
          id?: string
          message_template?: string | null
          notes?: string | null
          organization_id?: string
          recipient_email?: string | null
          recipient_phone?: string | null
          student_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_types: {
        Row: {
          created_at: string
          created_by: string | null
          default_amount: number
          description: string | null
          frequency: string
          id: string
          is_active: boolean
          name: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          default_amount?: number
          description?: string | null
          frequency?: string
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          default_amount?: number
          description?: string | null
          frequency?: string
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_types_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      fees: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          due_date: string
          fee_type_id: string
          id: string
          notes: string | null
          organization_id: string
          status: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          due_date: string
          fee_type_id: string
          id?: string
          notes?: string | null
          organization_id: string
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          due_date?: string
          fee_type_id?: string
          id?: string
          notes?: string | null
          organization_id?: string
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fees_fee_type_id_fkey"
            columns: ["fee_type_id"]
            isOneToOne: false
            referencedRelation: "fee_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fees_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fees_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          capacity: number | null
          contact_person: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          location: string | null
          name: string
          organization_id: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          location?: string | null
          name: string
          organization_id: string
          type?: string
          updated_at?: string
        }
        Update: {
          capacity?: number | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          location?: string | null
          name?: string
          organization_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      inquiries: {
        Row: {
          admission_date: string | null
          assigned_to: string | null
          contact_info: NonNullable<Json>
          created_at: string
          created_by: string | null
          expected_joining_date: string | null
          family_info: NonNullable<Json>
          follow_up_notes: string | null
          group_id: string | null
          id: string
          inquiry_date: string
          inquiry_number: string
          interested_in: string | null
          is_active: boolean
          last_contact_date: string | null
          next_follow_up_date: string | null
          next_follow_up_time: string | null
          notes: string | null
          organization_id: string
          personal_info: NonNullable<Json>
          priority: string | null
          school_id: string | null
          source: string | null
          status: string
          student_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admission_date?: string | null
          assigned_to?: string | null
          contact_info?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          expected_joining_date?: string | null
          family_info?: NonNullable<Json>
          follow_up_notes?: string | null
          group_id?: string | null
          id?: string
          inquiry_date?: string
          inquiry_number: string
          interested_in?: string | null
          is_active?: boolean
          last_contact_date?: string | null
          next_follow_up_date?: string | null
          next_follow_up_time?: string | null
          notes?: string | null
          organization_id: string
          personal_info?: NonNullable<Json>
          priority?: string | null
          school_id?: string | null
          source?: string | null
          status?: string
          student_id?: string | null
          updated_at?: string
        }
        Update: {
          admission_date?: string | null
          assigned_to?: string | null
          contact_info?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          expected_joining_date?: string | null
          family_info?: NonNullable<Json>
          follow_up_notes?: string | null
          group_id?: string | null
          id?: string
          inquiry_date?: string
          inquiry_number?: string
          interested_in?: string | null
          is_active?: boolean
          last_contact_date?: string | null
          next_follow_up_date?: string | null
          next_follow_up_time?: string | null
          notes?: string | null
          organization_id?: string
          personal_info?: NonNullable<Json>
          priority?: string | null
          school_id?: string | null
          source?: string | null
          status?: string
          student_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inquiries_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "school_masters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      inquiry_follow_ups: {
        Row: {
          created_at: string
          created_by: string | null
          duration_minutes: number | null
          follow_up_date: string
          follow_up_type: string
          id: string
          inquiry_id: string
          next_action: string | null
          next_follow_up_date: string | null
          notes: string | null
          organization_id: string
          outcome: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          duration_minutes?: number | null
          follow_up_date?: string
          follow_up_type?: string
          id?: string
          inquiry_id: string
          next_action?: string | null
          next_follow_up_date?: string | null
          notes?: string | null
          organization_id: string
          outcome?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          duration_minutes?: number | null
          follow_up_date?: string
          follow_up_type?: string
          id?: string
          inquiry_id?: string
          next_action?: string | null
          next_follow_up_date?: string | null
          notes?: string | null
          organization_id?: string
          outcome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inquiry_follow_ups_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: false
            referencedRelation: "inquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiry_follow_ups_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          organization_id: string
          template_type: string
          updated_at: string
          variables: string[] | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          template_type: string
          updated_at?: string
          variables?: string[] | null
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          template_type?: string
          updated_at?: string
          variables?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_logs: {
        Row: {
          created_at: string
          id: string
          message: string
          notification_type: string
          organization_id: string
          recipient_email: string | null
          recipient_phone: string | null
          sent_at: string | null
          status: string
          student_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          notification_type: string
          organization_id: string
          recipient_email?: string | null
          recipient_phone?: string | null
          sent_at?: string | null
          status?: string
          student_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          notification_type?: string
          organization_id?: string
          recipient_email?: string | null
          recipient_phone?: string | null
          sent_at?: string | null
          status?: string
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          address_json: Json | null
          approved_at: string | null
          approved_by: string | null
          business_type: Database["public"]["Enums"]["business_type"]
          created_at: string
          email: string
          establishment_year: number | null
          id: string
          is_active: boolean
          logo_url: string | null
          max_students: number
          name: string
          owner_name: string
          phone: string
          registration_number: string | null
          rejection_reason: string | null
          subscription_ends_at: string | null
          subscription_plan: string
          subscription_status: string
          trial_ends_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_json?: Json | null
          approved_at?: string | null
          approved_by?: string | null
          business_type?: Database["public"]["Enums"]["business_type"]
          created_at?: string
          email: string
          establishment_year?: number | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          max_students?: number
          name: string
          owner_name: string
          phone: string
          registration_number?: string | null
          rejection_reason?: string | null
          subscription_ends_at?: string | null
          subscription_plan?: string
          subscription_status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          address_json?: Json | null
          approved_at?: string | null
          approved_by?: string | null
          business_type?: Database["public"]["Enums"]["business_type"]
          created_at?: string
          email?: string
          establishment_year?: number | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          max_students?: number
          name?: string
          owner_name?: string
          phone?: string
          registration_number?: string | null
          rejection_reason?: string | null
          subscription_ends_at?: string | null
          subscription_plan?: string
          subscription_status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          fee_id: string
          id: string
          notes: string | null
          organization_id: string
          payment_date: string
          payment_method: string
          receipt_number: string
          reference_number: string | null
          student_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          fee_id: string
          id?: string
          notes?: string | null
          organization_id: string
          payment_date?: string
          payment_method?: string
          receipt_number: string
          reference_number?: string | null
          student_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          fee_id?: string
          id?: string
          notes?: string | null
          organization_id?: string
          payment_date?: string
          payment_method?: string
          receipt_number?: string
          reference_number?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_fee_id_fkey"
            columns: ["fee_id"]
            isOneToOne: false
            referencedRelation: "fees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          organization_id: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          organization_id?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          organization_id?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      schedules: {
        Row: {
          created_at: string
          created_by: string | null
          day_of_week: number
          description: string | null
          end_time: string
          group_id: string | null
          id: string
          is_active: boolean
          is_recurring: boolean
          location: string | null
          organization_id: string
          start_time: string
          subject: string | null
          teacher_name: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          day_of_week: number
          description?: string | null
          end_time: string
          group_id?: string | null
          id?: string
          is_active?: boolean
          is_recurring?: boolean
          location?: string | null
          organization_id: string
          start_time: string
          subject?: string | null
          teacher_name?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          day_of_week?: number
          description?: string | null
          end_time?: string
          group_id?: string | null
          id?: string
          is_active?: boolean
          is_recurring?: boolean
          location?: string | null
          organization_id?: string
          start_time?: string
          subject?: string | null
          teacher_name?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedules_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      school_masters: {
        Row: {
          address_json: Json | null
          board: string | null
          contact_person: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          headmaster_email: string | null
          headmaster_mobile: string | null
          headmaster_name: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          organization_id: string
          school_type: string | null
          student_count: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_json?: Json | null
          board?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          headmaster_email?: string | null
          headmaster_mobile?: string | null
          headmaster_name?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          organization_id: string
          school_type?: string | null
          student_count?: number | null
          updated_at?: string
        }
        Update: {
          address_json?: Json | null
          board?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          headmaster_email?: string | null
          headmaster_mobile?: string | null
          headmaster_name?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          organization_id?: string
          school_type?: string | null
          student_count?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_masters_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          admission_date: string | null
          admission_type: string | null
          contact_info: NonNullable<Json>
          created_at: string
          created_by: string | null
          documents_json: Json | null
          enrollment_date: string
          family_info: NonNullable<Json>
          group_id: string | null
          id: string
          inquiry_date: string | null
          inquiry_id: string | null
          is_active: boolean
          organization_id: string
          personal_info: NonNullable<Json>
          photo_url: string | null
          school_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admission_date?: string | null
          admission_type?: string | null
          contact_info?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          documents_json?: Json | null
          enrollment_date?: string
          family_info?: NonNullable<Json>
          group_id?: string | null
          id?: string
          inquiry_date?: string | null
          inquiry_id?: string | null
          is_active?: boolean
          organization_id: string
          personal_info?: NonNullable<Json>
          photo_url?: string | null
          school_id?: string | null
          updated_at?: string
        }
        Update: {
          admission_date?: string | null
          admission_type?: string | null
          contact_info?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          documents_json?: Json | null
          enrollment_date?: string
          family_info?: NonNullable<Json>
          group_id?: string | null
          id?: string
          inquiry_date?: string | null
          inquiry_id?: string | null
          is_active?: boolean
          organization_id?: string
          personal_info?: NonNullable<Json>
          photo_url?: string | null
          school_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: false
            referencedRelation: "inquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "school_masters"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          organization_id: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_user_org_id: { Args: { _user_id: string }; Returns: string }
      get_user_organization: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _org_id?: string
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "super_admin" | "org_admin" | "manager" | "staff" | "user"
      business_type: "school" | "college" | "coaching" | "other"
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
      app_role: ["super_admin", "org_admin", "manager", "staff", "user"],
      business_type: ["school", "college", "coaching", "other"],
    },
  },
} as const
