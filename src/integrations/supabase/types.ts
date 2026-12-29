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
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      active_sessions: {
        Row: {
          created_at: string
          device_fingerprint: string
          device_name: string | null
          device_type: string | null
          es_rescate: boolean
          id: string
          last_seen_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_fingerprint: string
          device_name?: string | null
          device_type?: string | null
          es_rescate?: boolean
          id?: string
          last_seen_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_fingerprint?: string
          device_name?: string | null
          device_type?: string | null
          es_rescate?: boolean
          id?: string
          last_seen_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      address_certificates: {
        Row: {
          card_id: string | null
          created_at: string
          days_completed_30x30: number
          days_remaining_30x30: number | null
          domicilio_id: string | null
          domicilio_version: number
          estado: string
          hash_sha256: string
          holder_name: string
          id: string
          inheritance_source: string | null
          is_30x30_protocol: boolean
          issued_at: string
          municipio: string
          pdf_url: string | null
          qard_number: string
          user_id: string
          verification_level: number
          verification_token: string
          witnesses_validated_30x30: number
        }
        ComputedFields: never
        Insert: {
          card_id?: string | null
          created_at?: string
          days_completed_30x30?: number
          days_remaining_30x30?: number | null
          domicilio_id?: string | null
          domicilio_version?: number
          estado: string
          hash_sha256: string
          holder_name: string
          id?: string
          inheritance_source?: string | null
          is_30x30_protocol?: boolean
          issued_at?: string
          municipio: string
          pdf_url?: string | null
          qard_number: string
          user_id: string
          verification_level: number
          verification_token: string
          witnesses_validated_30x30?: number
        }
        Update: {
          card_id?: string | null
          created_at?: string
          days_completed_30x30?: number
          days_remaining_30x30?: number | null
          domicilio_id?: string | null
          domicilio_version?: number
          estado?: string
          hash_sha256?: string
          holder_name?: string
          id?: string
          inheritance_source?: string | null
          is_30x30_protocol?: boolean
          issued_at?: string
          municipio?: string
          pdf_url?: string | null
          qard_number?: string
          user_id?: string
          verification_level?: number
          verification_token?: string
          witnesses_validated_30x30?: number
        }
        Relationships: [
          {
            foreignKeyName: "address_certificates_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "qard_sub_qr"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "address_certificates_domicilio_id_fkey"
            columns: ["domicilio_id"]
            isOneToOne: false
            referencedRelation: "qard_domicilios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "address_certificates_inheritance_source_fkey"
            columns: ["inheritance_source"]
            isOneToOne: false
            referencedRelation: "qard_sub_qr"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_pin: {
        Row: {
          bloqueado_hasta: string | null
          created_at: string
          intentos_fallidos: number
          pin_hash: string
          updated_at: string
          user_id: string
          verificado_hasta: string | null
        }
        ComputedFields: never
        Insert: {
          bloqueado_hasta?: string | null
          created_at?: string
          intentos_fallidos?: number
          pin_hash: string
          updated_at?: string
          user_id: string
          verificado_hasta?: string | null
        }
        Update: {
          bloqueado_hasta?: string | null
          created_at?: string
          intentos_fallidos?: number
          pin_hash?: string
          updated_at?: string
          user_id?: string
          verificado_hasta?: string | null
        }
        Relationships: []
      }
      app_cron_secret: {
        Row: {
          created_at: string
          id: boolean
          secret: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: boolean
          secret: string
        }
        Update: {
          created_at?: string
          id?: boolean
          secret?: string
        }
        Relationships: []
      }
      app_crypto_keys: {
        Row: {
          created_at: string
          nombre: string
          valor: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          nombre: string
          valor: string
        }
        Update: {
          created_at?: string
          nombre?: string
          valor?: string
        }
        Relationships: []
      }
      asignaciones_chofer: {
        Row: {
          asignado_por: string | null
          chofer_id: string
          created_at: string
          fecha: string
          id: string
          producto_id: string
          unidad_id: string | null
        }
        ComputedFields: never
        Insert: {
          asignado_por?: string | null
          chofer_id: string
          created_at?: string
          fecha?: string
          id?: string
          producto_id: string
          unidad_id?: string | null
        }
        Update: {
          asignado_por?: string | null
          chofer_id?: string
          created_at?: string
          fecha?: string
          id?: string
          producto_id?: string
          unidad_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asignaciones_chofer_chofer_id_fkey"
            columns: ["chofer_id"]
            isOneToOne: false
            referencedRelation: "choferes_empresa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_chofer_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_chofer_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidades_empresa"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_anomalies: {
        Row: {
          company_id: string
          created_at: string
          employee_id: string
          employee_snapshot: NonNullable<Json>
          event_id: string
          gap_seconds: number
          id: string
          is_test: boolean
          occurred_at: string
          occurrences: number
          other_employee_id: string
          other_snapshot: NonNullable<Json>
          pair_key: string
          previous_event_id: string
          resolution: Json | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
          week_start: string
          workday: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          employee_id: string
          employee_snapshot: NonNullable<Json>
          event_id: string
          gap_seconds: number
          id?: string
          is_test?: boolean
          occurred_at: string
          occurrences?: number
          other_employee_id: string
          other_snapshot: NonNullable<Json>
          pair_key: string
          previous_event_id: string
          resolution?: Json | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
          week_start: string
          workday: string
        }
        Update: {
          company_id?: string
          created_at?: string
          employee_id?: string
          employee_snapshot?: NonNullable<Json>
          event_id?: string
          gap_seconds?: number
          id?: string
          is_test?: boolean
          occurred_at?: string
          occurrences?: number
          other_employee_id?: string
          other_snapshot?: NonNullable<Json>
          pair_key?: string
          previous_event_id?: string
          resolution?: Json | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
          week_start?: string
          workday?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_anomalies_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_anomalies_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "attendance_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_anomalies_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "attendance_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_anomalies_other_employee_id_fkey"
            columns: ["other_employee_id"]
            isOneToOne: false
            referencedRelation: "attendance_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_anomalies_previous_event_id_fkey"
            columns: ["previous_event_id"]
            isOneToOne: false
            referencedRelation: "attendance_events"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_audit: {
        Row: {
          actor_id: string
          company_id: string
          created_at: string
          hash: string
          id: string
          is_test: boolean
          operation: string
          payload: NonNullable<Json>
          previous_hash: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          company_id: string
          created_at?: string
          hash: string
          id?: string
          is_test?: boolean
          operation: string
          payload: NonNullable<Json>
          previous_hash?: string | null
          updated_at?: string
        }
        Update: {
          actor_id?: string
          company_id?: string
          created_at?: string
          hash?: string
          id?: string
          is_test?: boolean
          operation?: string
          payload?: NonNullable<Json>
          previous_hash?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_axes: {
        Row: {
          company_id: string
          created_at: string
          id: string
          ordinal: number
          principal_number: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          ordinal: number
          principal_number: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          ordinal?: number
          principal_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_axes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_calendar_days: {
        Row: {
          company_id: string
          created_at: string
          day: string
          day_type: string
          id: string
          is_test: boolean
          name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          day: string
          day_type: string
          id?: string
          is_test?: boolean
          name?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          day?: string
          day_type?: string
          id?: string
          is_test?: boolean
          name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_calendar_days_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_companies: {
        Row: {
          address: string | null
          anomaly_gap_seconds: number
          break_grace_minutes: number
          created_at: string
          entry_grace_minutes: number
          exit_grace_minutes: number
          holder_name: string | null
          id: string
          min_exit_after_entry_minutes: number
          name: string
          overtime_double_factor: number
          overtime_triple_factor: number
          owner_id: string
          policy_version: number
          production_confirmed_at: string | null
          production_confirmed_by: string | null
          reset_at: string | null
          return_grace_minutes: number
          rfc: string | null
          test_epoch: number
          test_mode: boolean
          updated_at: string
          weekly_double_overtime_limit_minutes: number
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          anomaly_gap_seconds?: number
          break_grace_minutes?: number
          created_at?: string
          entry_grace_minutes?: number
          exit_grace_minutes?: number
          holder_name?: string | null
          id?: string
          min_exit_after_entry_minutes?: number
          name: string
          overtime_double_factor?: number
          overtime_triple_factor?: number
          owner_id: string
          policy_version?: number
          production_confirmed_at?: string | null
          production_confirmed_by?: string | null
          reset_at?: string | null
          return_grace_minutes?: number
          rfc?: string | null
          test_epoch?: number
          test_mode?: boolean
          updated_at?: string
          weekly_double_overtime_limit_minutes?: number
        }
        Update: {
          address?: string | null
          anomaly_gap_seconds?: number
          break_grace_minutes?: number
          created_at?: string
          entry_grace_minutes?: number
          exit_grace_minutes?: number
          holder_name?: string | null
          id?: string
          min_exit_after_entry_minutes?: number
          name?: string
          overtime_double_factor?: number
          overtime_triple_factor?: number
          owner_id?: string
          policy_version?: number
          production_confirmed_at?: string | null
          production_confirmed_by?: string | null
          reset_at?: string | null
          return_grace_minutes?: number
          rfc?: string | null
          test_epoch?: number
          test_mode?: boolean
          updated_at?: string
          weekly_double_overtime_limit_minutes?: number
        }
        Relationships: []
      }
      attendance_employee_sources: {
        Row: {
          company_id: string
          created_at: string
          employee_id: string
          source: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          employee_id: string
          source: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          employee_id?: string
          source?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_employee_sources_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_employee_sources_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "attendance_employees"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_employees: {
        Row: {
          company_id: string
          created_at: string
          department: string
          enabled: boolean
          hire_date: string | null
          id: string
          is_test: boolean
          name: string
          personal_card_id: string | null
          position: string
          rfc: string | null
          shift_id: string | null
          slot_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          department?: string
          enabled?: boolean
          hire_date?: string | null
          id?: string
          is_test?: boolean
          name: string
          personal_card_id?: string | null
          position: string
          rfc?: string | null
          shift_id?: string | null
          slot_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          department?: string
          enabled?: boolean
          hire_date?: string | null
          id?: string
          is_test?: boolean
          name?: string
          personal_card_id?: string | null
          position?: string
          rfc?: string | null
          shift_id?: string | null
          slot_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_employees_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_employees_personal_card_id_fkey"
            columns: ["personal_card_id"]
            isOneToOne: false
            referencedRelation: "qard_sub_qr"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_employees_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "attendance_shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_employees_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "attendance_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_events: {
        Row: {
          action: string
          actor_id: string
          automatic_overtime_minutes: number | null
          bank_balance_minutes: number | null
          bank_delta_minutes: number | null
          bank_entry_id: string | null
          bank_expected_exit: string | null
          bank_policy: string | null
          bank_scheduled_exit: string | null
          company_id: string
          created_at: string
          day_type: string | null
          effective_seconds: number | null
          employee_id: string
          employee_snapshot: NonNullable<Json>
          gps_accuracy: number | null
          id: string
          is_test: boolean
          latitude: number | null
          longitude: number | null
          lot: string | null
          occurred_at: string
          operation_key: string
          overtime_double_factor: number | null
          overtime_double_limit_minutes: number | null
          overtime_double_minutes: number | null
          overtime_triple_factor: number | null
          overtime_triple_minutes: number | null
          policy_version: number | null
          updated_at: string
          workday: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          automatic_overtime_minutes?: number | null
          bank_balance_minutes?: number | null
          bank_delta_minutes?: number | null
          bank_entry_id?: string | null
          bank_expected_exit?: string | null
          bank_policy?: string | null
          bank_scheduled_exit?: string | null
          company_id: string
          created_at?: string
          day_type?: string | null
          effective_seconds?: number | null
          employee_id: string
          employee_snapshot?: NonNullable<Json>
          gps_accuracy?: number | null
          id?: string
          is_test?: boolean
          latitude?: number | null
          longitude?: number | null
          lot?: string | null
          occurred_at?: string
          operation_key: string
          overtime_double_factor?: number | null
          overtime_double_limit_minutes?: number | null
          overtime_double_minutes?: number | null
          overtime_triple_factor?: number | null
          overtime_triple_minutes?: number | null
          policy_version?: number | null
          updated_at?: string
          workday?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          automatic_overtime_minutes?: number | null
          bank_balance_minutes?: number | null
          bank_delta_minutes?: number | null
          bank_entry_id?: string | null
          bank_expected_exit?: string | null
          bank_policy?: string | null
          bank_scheduled_exit?: string | null
          company_id?: string
          created_at?: string
          day_type?: string | null
          effective_seconds?: number | null
          employee_id?: string
          employee_snapshot?: NonNullable<Json>
          gps_accuracy?: number | null
          id?: string
          is_test?: boolean
          latitude?: number | null
          longitude?: number | null
          lot?: string | null
          occurred_at?: string
          operation_key?: string
          overtime_double_factor?: number | null
          overtime_double_limit_minutes?: number | null
          overtime_double_minutes?: number | null
          overtime_triple_factor?: number | null
          overtime_triple_minutes?: number | null
          policy_version?: number | null
          updated_at?: string
          workday?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_events_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "attendance_employees"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_import_templates: {
        Row: {
          company_id: string
          created_at: string
          file_name: string | null
          headers: NonNullable<Json>
          mapping: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          file_name?: string | null
          headers: NonNullable<Json>
          mapping?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          file_name?: string | null
          headers?: NonNullable<Json>
          mapping?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_import_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_lots: {
        Row: {
          code: string
          company_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          company_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_lots_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_members: {
        Row: {
          company_id: string
          created_at: string
          enabled: boolean
          geofence_kind: string | null
          geofence_lat: number | null
          geofence_lng: number | null
          geofence_radius_m: number | null
          id: string
          invited_by: string
          last_accuracy: number | null
          last_lat: number | null
          last_lng: number | null
          last_position_at: string | null
          role: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          enabled?: boolean
          geofence_kind?: string | null
          geofence_lat?: number | null
          geofence_lng?: number | null
          geofence_radius_m?: number | null
          id?: string
          invited_by: string
          last_accuracy?: number | null
          last_lat?: number | null
          last_lng?: number | null
          last_position_at?: string | null
          role: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          enabled?: boolean
          geofence_kind?: string | null
          geofence_lat?: number | null
          geofence_lng?: number | null
          geofence_radius_m?: number | null
          id?: string
          invited_by?: string
          last_accuracy?: number | null
          last_lat?: number | null
          last_lng?: number | null
          last_position_at?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_policy_versions: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          policy: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          policy: NonNullable<Json>
          version: number
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          policy?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "attendance_policy_versions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_presence_checks: {
        Row: {
          actor_id: string
          company_id: string
          created_at: string
          employee_id: string
          employee_snapshot: NonNullable<Json>
          id: string
          is_test: boolean
          occurred_at: string
          scheduled_at: string
          shift_id: string
          terminal_snapshot: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          company_id: string
          created_at?: string
          employee_id: string
          employee_snapshot: NonNullable<Json>
          id?: string
          is_test?: boolean
          occurred_at?: string
          scheduled_at: string
          shift_id: string
          terminal_snapshot: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          actor_id?: string
          company_id?: string
          created_at?: string
          employee_id?: string
          employee_snapshot?: NonNullable<Json>
          id?: string
          is_test?: boolean
          occurred_at?: string
          scheduled_at?: string
          shift_id?: string
          terminal_snapshot?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_presence_checks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_presence_checks_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "attendance_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_presence_checks_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "attendance_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_reader_access: {
        Row: {
          company_id: string
          created_at: string
          id: string
          invitation_expires_at: string
          invitation_hash: string | null
          label: string
          member_id: string
          password_hash: string | null
          revoked_reason: string | null
          session_expires_at: string | null
          session_hash: string | null
          session_version: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          invitation_expires_at?: string
          invitation_hash?: string | null
          label: string
          member_id: string
          password_hash?: string | null
          revoked_reason?: string | null
          session_expires_at?: string | null
          session_hash?: string | null
          session_version?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          invitation_expires_at?: string
          invitation_hash?: string | null
          label?: string
          member_id?: string
          password_hash?: string | null
          revoked_reason?: string | null
          session_expires_at?: string | null
          session_hash?: string | null
          session_version?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_reader_access_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_reader_access_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "attendance_members"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_reader_attempts: {
        Row: {
          attempts: number
          created_at: string
          key: string
          updated_at: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          created_at?: string
          key: string
          updated_at?: string
          window_start?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          key?: string
          updated_at?: string
          window_start?: string
        }
        Relationships: []
      }
      attendance_receipts: {
        Row: {
          actor_id: string
          company_id: string
          created_at: string
          id: string
          is_test: boolean
          operation: string
          operation_key: string
          payload: NonNullable<Json>
          result: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          company_id: string
          created_at?: string
          id?: string
          is_test?: boolean
          operation: string
          operation_key: string
          payload: NonNullable<Json>
          result: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          actor_id?: string
          company_id?: string
          created_at?: string
          id?: string
          is_test?: boolean
          operation?: string
          operation_key?: string
          payload?: NonNullable<Json>
          result?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_receipts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_shifts: {
        Row: {
          archived_at: string | null
          automatic_break: boolean
          bank_policy: string
          break_end: string | null
          break_grace_minutes: number
          break_start: string | null
          company_id: string
          created_at: string
          day_schedules: NonNullable<Json>
          end_time: string
          entry_grace_minutes: number
          exit_grace_minutes: number
          free_rest: boolean | null
          id: string
          is_test: boolean
          name: string
          rest_weekday: number
          return_grace_minutes: number
          start_time: string
          template_hours: number | null
          updated_at: string
          use_company_grace_policy: boolean
          weekly_limit_hours: number
          working_days: number[]
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          automatic_break?: boolean
          bank_policy?: string
          break_end?: string | null
          break_grace_minutes?: number
          break_start?: string | null
          company_id: string
          created_at?: string
          day_schedules?: NonNullable<Json>
          end_time: string
          entry_grace_minutes?: number
          exit_grace_minutes?: number
          free_rest?: boolean | null
          id?: string
          is_test?: boolean
          name: string
          rest_weekday?: number
          return_grace_minutes?: number
          start_time: string
          template_hours?: number | null
          updated_at?: string
          use_company_grace_policy?: boolean
          weekly_limit_hours?: number
          working_days?: number[]
        }
        Update: {
          archived_at?: string | null
          automatic_break?: boolean
          bank_policy?: string
          break_end?: string | null
          break_grace_minutes?: number
          break_start?: string | null
          company_id?: string
          created_at?: string
          day_schedules?: NonNullable<Json>
          end_time?: string
          entry_grace_minutes?: number
          exit_grace_minutes?: number
          free_rest?: boolean | null
          id?: string
          is_test?: boolean
          name?: string
          rest_weekday?: number
          return_grace_minutes?: number
          start_time?: string
          template_hours?: number | null
          updated_at?: string
          use_company_grace_policy?: boolean
          weekly_limit_hours?: number
          working_days?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "attendance_shifts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_slot_purchases: {
        Row: {
          amount_cents: number
          company_id: string
          created_at: string
          id: string
          owner_id: string
          quantity: number
          stripe_session_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          created_at?: string
          id?: string
          owner_id: string
          quantity: number
          stripe_session_id: string
        }
        Update: {
          amount_cents?: number
          company_id?: string
          created_at?: string
          id?: string
          owner_id?: string
          quantity?: number
          stripe_session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_slot_purchases_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_slots: {
        Row: {
          axis_id: string
          card_number: string
          card_type: string
          company_id: string
          created_at: string
          daily_spending_limit: number
          deposit_transfer_limit: number
          id: string
          paid_at: string | null
          position: number
          sub_index: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          axis_id: string
          card_number: string
          card_type?: string
          company_id: string
          created_at?: string
          daily_spending_limit?: number
          deposit_transfer_limit?: number
          id?: string
          paid_at?: string | null
          position: number
          sub_index: number
          updated_at?: string
        }
        Update: {
          axis_id?: string
          card_number?: string
          card_type?: string
          company_id?: string
          created_at?: string
          daily_spending_limit?: number
          deposit_transfer_limit?: number
          id?: string
          paid_at?: string | null
          position?: number
          sub_index?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_slots_axis_id_fkey"
            columns: ["axis_id"]
            isOneToOne: false
            referencedRelation: "attendance_axes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_slots_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_test_history: {
        Row: {
          actor_id: string
          company_id: string
          counts: NonNullable<Json>
          created_at: string
          id: string
          operation: string
          operation_key: string
          request_hash: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          company_id: string
          counts: NonNullable<Json>
          created_at?: string
          id?: string
          operation: string
          operation_key: string
          request_hash?: string | null
          updated_at?: string
        }
        Update: {
          actor_id?: string
          company_id?: string
          counts?: NonNullable<Json>
          created_at?: string
          id?: string
          operation?: string
          operation_key?: string
          request_hash?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_test_history_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_time_bank: {
        Row: {
          approved_by: string | null
          balance_minutes: number
          company_id: string
          created_at: string
          delta_minutes: number
          employee_id: string
          entry_id: string
          event_id: string | null
          expected_exit: string
          id: string
          is_test: boolean
          kind: string
          policy: string
          workday: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          balance_minutes: number
          company_id: string
          created_at?: string
          delta_minutes: number
          employee_id: string
          entry_id: string
          event_id?: string | null
          expected_exit: string
          id?: string
          is_test?: boolean
          kind: string
          policy: string
          workday: string
        }
        Update: {
          approved_by?: string | null
          balance_minutes?: number
          company_id?: string
          created_at?: string
          delta_minutes?: number
          employee_id?: string
          entry_id?: string
          event_id?: string | null
          expected_exit?: string
          id?: string
          is_test?: boolean
          kind?: string
          policy?: string
          workday?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_time_bank_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_time_bank_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "attendance_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_time_bank_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "attendance_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_time_bank_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "attendance_events"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_vacation_cycles: {
        Row: {
          company_id: string
          confirmed_by: string
          created_at: string
          employee_id: string
          entitlement: number
          id: string
          is_test: boolean
          service_year: number
          updated_at: string
          used_before: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          confirmed_by: string
          created_at?: string
          employee_id: string
          entitlement: number
          id?: string
          is_test?: boolean
          service_year: number
          updated_at?: string
          used_before?: number
        }
        Update: {
          company_id?: string
          confirmed_by?: string
          created_at?: string
          employee_id?: string
          entitlement?: number
          id?: string
          is_test?: boolean
          service_year?: number
          updated_at?: string
          used_before?: number
        }
        Relationships: [
          {
            foreignKeyName: "attendance_vacation_cycles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_vacation_cycles_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "attendance_employees"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_vacations: {
        Row: {
          actor_id: string
          company_id: string
          created_at: string
          dates: string[]
          employee_id: string
          id: string
          is_test: boolean
          note: string
          service_year: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          company_id: string
          created_at?: string
          dates: string[]
          employee_id: string
          id?: string
          is_test?: boolean
          note?: string
          service_year: number
          status?: string
          updated_at?: string
        }
        Update: {
          actor_id?: string
          company_id?: string
          created_at?: string
          dates?: string[]
          employee_id?: string
          id?: string
          is_test?: boolean
          note?: string
          service_year?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_vacations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "attendance_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_vacations_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "attendance_employees"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log_verificacion: {
        Row: {
          accion: string
          admin_id: string | null
          concesionario_id: string
          created_at: string
          detalles: Json | null
          id: string
          ip: string | null
          user_agent: string | null
          verificacion_id: string | null
        }
        ComputedFields: never
        Insert: {
          accion: string
          admin_id?: string | null
          concesionario_id: string
          created_at?: string
          detalles?: Json | null
          id?: string
          ip?: string | null
          user_agent?: string | null
          verificacion_id?: string | null
        }
        Update: {
          accion?: string
          admin_id?: string | null
          concesionario_id?: string
          created_at?: string
          detalles?: Json | null
          id?: string
          ip?: string | null
          user_agent?: string | null
          verificacion_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_verificacion_concesionario_id_fkey"
            columns: ["concesionario_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_verificacion_concesionario_id_fkey"
            columns: ["concesionario_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_verificacion_verificacion_id_fkey"
            columns: ["verificacion_id"]
            isOneToOne: false
            referencedRelation: "verificaciones_concesionario"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_product: boolean
          name: string
          parent_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_product?: boolean
          name: string
          parent_id?: string | null
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_product?: boolean
          name?: string
          parent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          created_at: string
          id: string
          is_read: boolean | null
          message: string
          receiver_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean | null
          message: string
          receiver_id: string
          sender_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean | null
          message?: string
          receiver_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chats_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      choferes_empresa: {
        Row: {
          created_at: string
          id: string
          invite_token: string
          is_active: boolean | null
          nombre: string | null
          proveedor_id: string
          telefono: string
          transport_type: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invite_token?: string
          is_active?: boolean | null
          nombre?: string | null
          proveedor_id: string
          telefono: string
          transport_type?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          invite_token?: string
          is_active?: boolean | null
          nombre?: string | null
          proveedor_id?: string
          telefono?: string
          transport_type?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "choferes_empresa_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "choferes_empresa_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
        ]
      }
      citas: {
        Row: {
          cliente_nombre: string
          cliente_telefono: string
          cliente_user_id: string | null
          created_at: string
          estado: string
          fecha: string
          hora_fin: string
          hora_inicio: string
          id: string
          notas: string | null
          proveedor_id: string
          servicio: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente_nombre: string
          cliente_telefono: string
          cliente_user_id?: string | null
          created_at?: string
          estado?: string
          fecha: string
          hora_fin: string
          hora_inicio: string
          id?: string
          notas?: string | null
          proveedor_id: string
          servicio?: string | null
          updated_at?: string
        }
        Update: {
          cliente_nombre?: string
          cliente_telefono?: string
          cliente_user_id?: string | null
          created_at?: string
          estado?: string
          fecha?: string
          hora_fin?: string
          hora_inicio?: string
          id?: string
          notas?: string | null
          proveedor_id?: string
          servicio?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "citas_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "citas_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
        ]
      }
      citas_publicas: {
        Row: {
          created_at: string
          estado: string
          fecha: string
          hora_fin: string
          hora_inicio: string
          id: string
          proveedor_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado: string
          fecha: string
          hora_fin: string
          hora_inicio: string
          id: string
          proveedor_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          estado?: string
          fecha?: string
          hora_fin?: string
          hora_inicio?: string
          id?: string
          proveedor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "citas_publicas_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "citas"
            referencedColumns: ["id"]
          },
        ]
      }
      citizen_report_votes: {
        Row: {
          created_at: string
          id: string
          report_id: string
          user_id: string
          vote_type: Database["public"]["Enums"]["citizen_vote_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          report_id: string
          user_id: string
          vote_type: Database["public"]["Enums"]["citizen_vote_type"]
        }
        Update: {
          created_at?: string
          id?: string
          report_id?: string
          user_id?: string
          vote_type?: Database["public"]["Enums"]["citizen_vote_type"]
        }
        Relationships: [
          {
            foreignKeyName: "citizen_report_votes_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "citizen_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "citizen_report_votes_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "citizen_reports_public"
            referencedColumns: ["id"]
          },
        ]
      }
      citizen_reports: {
        Row: {
          category: Database["public"]["Enums"]["citizen_report_category"]
          city: string | null
          confirm_count: number
          created_at: string
          id: string
          lat: number
          lng: number
          note: string | null
          phone_last4: string
          resolve_count: number
          resolved_at: string | null
          status: Database["public"]["Enums"]["citizen_report_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["citizen_report_category"]
          city?: string | null
          confirm_count?: number
          created_at?: string
          id?: string
          lat: number
          lng: number
          note?: string | null
          phone_last4: string
          resolve_count?: number
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["citizen_report_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: Database["public"]["Enums"]["citizen_report_category"]
          city?: string | null
          confirm_count?: number
          created_at?: string
          id?: string
          lat?: number
          lng?: number
          note?: string | null
          phone_last4?: string
          resolve_count?: number
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["citizen_report_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      clientes: {
        Row: {
          codigo_postal: string | null
          created_at: string
          email: string
          id: string
          nombre: string
          telefono: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          codigo_postal?: string | null
          created_at?: string
          email: string
          id?: string
          nombre: string
          telefono?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          codigo_postal?: string | null
          created_at?: string
          email?: string
          id?: string
          nombre?: string
          telefono?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cobros_qr_tramo: {
        Row: {
          bajada_at: string | null
          bajada_lat: number | null
          bajada_lng: number | null
          created_at: string
          devuelto: number | null
          estado: string
          fuente: string
          id: string
          pagado_mxn: number
          parada_bajada_id: string | null
          parada_subida_id: string | null
          pasajero_user_id: string | null
          precio_apartado: number
          precio_real: number | null
          producto_id: string | null
          qr_token: string
          retirado_at: string | null
          retiro_referencia: string | null
          sentido: string | null
          subida_at: string | null
          subida_lat: number | null
          subida_lng: number | null
          unidad_id: string
          updated_at: string
          viaje_id: string | null
        }
        ComputedFields: never
        Insert: {
          bajada_at?: string | null
          bajada_lat?: number | null
          bajada_lng?: number | null
          created_at?: string
          devuelto?: number | null
          estado?: string
          fuente?: string
          id?: string
          pagado_mxn?: number
          parada_bajada_id?: string | null
          parada_subida_id?: string | null
          pasajero_user_id?: string | null
          precio_apartado?: number
          precio_real?: number | null
          producto_id?: string | null
          qr_token: string
          retirado_at?: string | null
          retiro_referencia?: string | null
          sentido?: string | null
          subida_at?: string | null
          subida_lat?: number | null
          subida_lng?: number | null
          unidad_id: string
          updated_at?: string
          viaje_id?: string | null
        }
        Update: {
          bajada_at?: string | null
          bajada_lat?: number | null
          bajada_lng?: number | null
          created_at?: string
          devuelto?: number | null
          estado?: string
          fuente?: string
          id?: string
          pagado_mxn?: number
          parada_bajada_id?: string | null
          parada_subida_id?: string | null
          pasajero_user_id?: string | null
          precio_apartado?: number
          precio_real?: number | null
          producto_id?: string | null
          qr_token?: string
          retirado_at?: string | null
          retiro_referencia?: string | null
          sentido?: string | null
          subida_at?: string | null
          subida_lat?: number | null
          subida_lng?: number | null
          unidad_id?: string
          updated_at?: string
          viaje_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cobros_qr_tramo_parada_bajada_id_fkey"
            columns: ["parada_bajada_id"]
            isOneToOne: false
            referencedRelation: "route_paradas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cobros_qr_tramo_parada_subida_id_fkey"
            columns: ["parada_subida_id"]
            isOneToOne: false
            referencedRelation: "route_paradas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cobros_qr_tramo_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cobros_qr_tramo_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidades_empresa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cobros_qr_tramo_viaje_id_fkey"
            columns: ["viaje_id"]
            isOneToOne: false
            referencedRelation: "viajes_realizados"
            referencedColumns: ["id"]
          },
        ]
      }
      codigos_descuento_proveedor: {
        Row: {
          codigo: string
          creado_en: string
          expira_en: string | null
          id: string
          usado: boolean
          usado_en: string | null
          usado_por: string | null
        }
        ComputedFields: never
        Insert: {
          codigo: string
          creado_en?: string
          expira_en?: string | null
          id?: string
          usado?: boolean
          usado_en?: string | null
          usado_por?: string | null
        }
        Update: {
          codigo?: string
          creado_en?: string
          expira_en?: string | null
          id?: string
          usado?: boolean
          usado_en?: string | null
          usado_por?: string | null
        }
        Relationships: []
      }
      commission_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string | null
          id: string
          master_qard_id: string
          original_amount: number | null
          percentage: number | null
          qard_number: string | null
          spei_tracking_key: string | null
          transaction_type: Database["public"]["Enums"]["commission_type"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          description?: string | null
          id?: string
          master_qard_id: string
          original_amount?: number | null
          percentage?: number | null
          qard_number?: string | null
          spei_tracking_key?: string | null
          transaction_type: Database["public"]["Enums"]["commission_type"]
          user_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          master_qard_id?: string
          original_amount?: number | null
          percentage?: number | null
          qard_number?: string | null
          spei_tracking_key?: string | null
          transaction_type?: Database["public"]["Enums"]["commission_type"]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "commission_transactions_master_qard_id_fkey"
            columns: ["master_qard_id"]
            isOneToOne: false
            referencedRelation: "master_qard_account"
            referencedColumns: ["id"]
          },
        ]
      }
      conteo_pasajeros_alertas: {
        Row: {
          created_at: string
          eventos_ventana: number
          id: string
          proveedor_id: string
          puerta_muda: string
          unidad_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          eventos_ventana?: number
          id?: string
          proveedor_id: string
          puerta_muda: string
          unidad_id: string
        }
        Update: {
          created_at?: string
          eventos_ventana?: number
          id?: string
          proveedor_id?: string
          puerta_muda?: string
          unidad_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conteo_pasajeros_alertas_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conteo_pasajeros_alertas_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conteo_pasajeros_alertas_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidades_empresa"
            referencedColumns: ["id"]
          },
        ]
      }
      conteo_pasajeros_eventos: {
        Row: {
          created_at: string
          esp32_mac: string
          evento: string
          id: string
          lat: number | null
          lng: number | null
          ocurrido_en: string
          puerta: string
          unidad_id: string | null
          viaje_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          esp32_mac: string
          evento: string
          id?: string
          lat?: number | null
          lng?: number | null
          ocurrido_en?: string
          puerta: string
          unidad_id?: string | null
          viaje_id?: string | null
        }
        Update: {
          created_at?: string
          esp32_mac?: string
          evento?: string
          id?: string
          lat?: number | null
          lng?: number | null
          ocurrido_en?: string
          puerta?: string
          unidad_id?: string | null
          viaje_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conteo_pasajeros_eventos_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidades_empresa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conteo_pasajeros_eventos_viaje_id_fkey"
            columns: ["viaje_id"]
            isOneToOne: false
            referencedRelation: "viajes_realizados"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos_transporte: {
        Row: {
          concesionario_id: string
          created_at: string
          descripcion: string | null
          destino_lat: number | null
          destino_lng: number | null
          empresa_id: string
          estado: string
          fecha_fin: string | null
          fecha_inicio: string
          frecuencia_corte: string
          geocerca_radio_m: number
          id: string
          iniciado_por: string
          is_active: boolean
          modelo_cobro: string
          origen_lat: number | null
          origen_lng: number | null
          tarifa_por_persona: number
          turnos: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          concesionario_id: string
          created_at?: string
          descripcion?: string | null
          destino_lat?: number | null
          destino_lng?: number | null
          empresa_id: string
          estado?: string
          fecha_fin?: string | null
          fecha_inicio?: string
          frecuencia_corte?: string
          geocerca_radio_m?: number
          id?: string
          iniciado_por?: string
          is_active?: boolean
          modelo_cobro?: string
          origen_lat?: number | null
          origen_lng?: number | null
          tarifa_por_persona?: number
          turnos?: Json | null
          updated_at?: string
        }
        Update: {
          concesionario_id?: string
          created_at?: string
          descripcion?: string | null
          destino_lat?: number | null
          destino_lng?: number | null
          empresa_id?: string
          estado?: string
          fecha_fin?: string | null
          fecha_inicio?: string
          frecuencia_corte?: string
          geocerca_radio_m?: number
          id?: string
          iniciado_por?: string
          is_active?: boolean
          modelo_cobro?: string
          origen_lat?: number | null
          origen_lng?: number | null
          tarifa_por_persona?: number
          turnos?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contratos_transporte_concesionario_id_fkey"
            columns: ["concesionario_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_transporte_concesionario_id_fkey"
            columns: ["concesionario_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_transporte_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas_transporte"
            referencedColumns: ["id"]
          },
        ]
      }
      cortes_transporte: {
        Row: {
          contrato_id: string
          created_at: string
          estado: string
          fecha_fin: string
          fecha_inicio: string
          id: string
          monto_total: number
          notas_concesionario: string | null
          notas_empresa: string | null
          tarifa_aplicada: number
          total_empleados_unicos: number
          total_validaciones: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contrato_id: string
          created_at?: string
          estado?: string
          fecha_fin: string
          fecha_inicio: string
          id?: string
          monto_total?: number
          notas_concesionario?: string | null
          notas_empresa?: string | null
          tarifa_aplicada: number
          total_empleados_unicos?: number
          total_validaciones?: number
          updated_at?: string
        }
        Update: {
          contrato_id?: string
          created_at?: string
          estado?: string
          fecha_fin?: string
          fecha_inicio?: string
          id?: string
          monto_total?: number
          notas_concesionario?: string | null
          notas_empresa?: string | null
          tarifa_aplicada?: number
          total_empleados_unicos?: number
          total_validaciones?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cortes_transporte_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos_transporte"
            referencedColumns: ["id"]
          },
        ]
      }
      cuentas_boletos: {
        Row: {
          id: string
          ticket_count: number
          total_comprado: number
          total_usado: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          ticket_count?: number
          total_comprado?: number
          total_usado?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          ticket_count?: number
          total_comprado?: number
          total_usado?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cuentas_conectadas: {
        Row: {
          concesionario_id: string
          created_at: string
          estado_stripe: string | null
          frecuencia_liquidacion: string
          id: string
          info_bancaria: Json | null
          pagos_habilitados: boolean | null
          requisitos_pendientes: Json | null
          stripe_account_id: string | null
          transferencias_habilitadas: boolean | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          concesionario_id: string
          created_at?: string
          estado_stripe?: string | null
          frecuencia_liquidacion?: string
          id?: string
          info_bancaria?: Json | null
          pagos_habilitados?: boolean | null
          requisitos_pendientes?: Json | null
          stripe_account_id?: string | null
          transferencias_habilitadas?: boolean | null
          updated_at?: string
        }
        Update: {
          concesionario_id?: string
          created_at?: string
          estado_stripe?: string | null
          frecuencia_liquidacion?: string
          id?: string
          info_bancaria?: Json | null
          pagos_habilitados?: boolean | null
          requisitos_pendientes?: Json | null
          stripe_account_id?: string | null
          transferencias_habilitadas?: boolean | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cuentas_conectadas_concesionario_id_fkey"
            columns: ["concesionario_id"]
            isOneToOne: true
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_conectadas_concesionario_id_fkey"
            columns: ["concesionario_id"]
            isOneToOne: true
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
        ]
      }
      detalles_verificacion_unidad: {
        Row: {
          created_at: string
          estado_verificacion: string | null
          id: string
          linea: string | null
          modelo: string | null
          numero_economico: string
          placas: string
          unidad_id: string | null
          updated_at: string
          urls_fotos: Json | null
          verificacion_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado_verificacion?: string | null
          id?: string
          linea?: string | null
          modelo?: string | null
          numero_economico: string
          placas: string
          unidad_id?: string | null
          updated_at?: string
          urls_fotos?: Json | null
          verificacion_id: string
        }
        Update: {
          created_at?: string
          estado_verificacion?: string | null
          id?: string
          linea?: string | null
          modelo?: string | null
          numero_economico?: string
          placas?: string
          unidad_id?: string | null
          updated_at?: string
          urls_fotos?: Json | null
          verificacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "detalles_verificacion_unidad_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidades_empresa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "detalles_verificacion_unidad_verificacion_id_fkey"
            columns: ["verificacion_id"]
            isOneToOne: false
            referencedRelation: "verificaciones_concesionario"
            referencedColumns: ["id"]
          },
        ]
      }
      device_verification_codes: {
        Row: {
          attempts: number
          code: string
          created_at: string
          destination_email: string | null
          device_fingerprint: string
          expires_at: string
          id: string
          phone: string
          used: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code: string
          created_at?: string
          destination_email?: string | null
          device_fingerprint: string
          expires_at?: string
          id?: string
          phone: string
          used?: boolean
          user_id: string
        }
        Update: {
          attempts?: number
          code?: string
          created_at?: string
          destination_email?: string | null
          device_fingerprint?: string
          expires_at?: string
          id?: string
          phone?: string
          used?: boolean
          user_id?: string
        }
        Relationships: []
      }
      documentos_concesionario: {
        Row: {
          concesionario_id: string
          created_at: string
          estado_verificacion: string | null
          hash_archivo: string | null
          id: string
          tamano_archivo: number | null
          tipo_documento: string
          tipo_mime: string | null
          updated_at: string
          url_archivo: string
          verificacion_id: string
          verificado_por: string | null
        }
        ComputedFields: never
        Insert: {
          concesionario_id: string
          created_at?: string
          estado_verificacion?: string | null
          hash_archivo?: string | null
          id?: string
          tamano_archivo?: number | null
          tipo_documento: string
          tipo_mime?: string | null
          updated_at?: string
          url_archivo: string
          verificacion_id: string
          verificado_por?: string | null
        }
        Update: {
          concesionario_id?: string
          created_at?: string
          estado_verificacion?: string | null
          hash_archivo?: string | null
          id?: string
          tamano_archivo?: number | null
          tipo_documento?: string
          tipo_mime?: string | null
          updated_at?: string
          url_archivo?: string
          verificacion_id?: string
          verificado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documentos_concesionario_concesionario_id_fkey"
            columns: ["concesionario_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_concesionario_concesionario_id_fkey"
            columns: ["concesionario_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_concesionario_verificacion_id_fkey"
            columns: ["verificacion_id"]
            isOneToOne: false
            referencedRelation: "verificaciones_concesionario"
            referencedColumns: ["id"]
          },
        ]
      }
      email_verification_tokens: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          token: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          token: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          token?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      empleados_empresa: {
        Row: {
          created_at: string
          departamento: string | null
          empresa_id: string
          id: string
          invite_token: string
          is_active: boolean
          nombre: string
          numero_nomina: string | null
          qr_tipo: string
          turno: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          departamento?: string | null
          empresa_id: string
          id?: string
          invite_token?: string
          is_active?: boolean
          nombre: string
          numero_nomina?: string | null
          qr_tipo?: string
          turno?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          departamento?: string | null
          empresa_id?: string
          id?: string
          invite_token?: string
          is_active?: boolean
          nombre?: string
          numero_nomina?: string | null
          qr_tipo?: string
          turno?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "empleados_empresa_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas_transporte"
            referencedColumns: ["id"]
          },
        ]
      }
      empresas_transporte: {
        Row: {
          contacto_email: string | null
          contacto_nombre: string | null
          contacto_telefono: string | null
          created_at: string
          id: string
          is_active: boolean
          logo_url: string | null
          nombre: string
          rfc: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contacto_email?: string | null
          contacto_nombre?: string | null
          contacto_telefono?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          nombre: string
          rfc?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          contacto_email?: string | null
          contacto_nombre?: string | null
          contacto_telefono?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          nombre?: string
          rfc?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ev_escaneos: {
        Row: {
          created_at: string
          escaneado_en: string
          evento_id: string
          id: string
          lat: number | null
          lng: number | null
          offline: boolean
          pase_id: string | null
          resultado: string
          tipo: string
          validador_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          escaneado_en?: string
          evento_id: string
          id?: string
          lat?: number | null
          lng?: number | null
          offline?: boolean
          pase_id?: string | null
          resultado?: string
          tipo?: string
          validador_id?: string | null
        }
        Update: {
          created_at?: string
          escaneado_en?: string
          evento_id?: string
          id?: string
          lat?: number | null
          lng?: number | null
          offline?: boolean
          pase_id?: string | null
          resultado?: string
          tipo?: string
          validador_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ev_escaneos_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "ev_eventos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ev_escaneos_pase_id_fkey"
            columns: ["pase_id"]
            isOneToOne: false
            referencedRelation: "ev_pases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ev_escaneos_validador_id_fkey"
            columns: ["validador_id"]
            isOneToOne: false
            referencedRelation: "ev_validadores"
            referencedColumns: ["id"]
          },
        ]
      }
      ev_eventos: {
        Row: {
          created_at: string
          descripcion: string | null
          estado: string
          fondo_url: string | null
          id: string
          inicia_en: string | null
          lugar_id: string | null
          nombre: string
          owner_id: string
          sorteo_salida: boolean
          termina_en: string | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descripcion?: string | null
          estado?: string
          fondo_url?: string | null
          id?: string
          inicia_en?: string | null
          lugar_id?: string | null
          nombre: string
          owner_id: string
          sorteo_salida?: boolean
          termina_en?: string | null
          tipo?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          descripcion?: string | null
          estado?: string
          fondo_url?: string | null
          id?: string
          inicia_en?: string | null
          lugar_id?: string | null
          nombre?: string
          owner_id?: string
          sorteo_salida?: boolean
          termina_en?: string | null
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ev_eventos_lugar_id_fkey"
            columns: ["lugar_id"]
            isOneToOne: false
            referencedRelation: "ev_lugares"
            referencedColumns: ["id"]
          },
        ]
      }
      ev_grupos: {
        Row: {
          created_at: string
          evento_id: string
          id: string
          nombre: string
          pases_total: number
          telefono: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evento_id: string
          id?: string
          nombre: string
          pases_total?: number
          telefono?: string | null
        }
        Update: {
          created_at?: string
          evento_id?: string
          id?: string
          nombre?: string
          pases_total?: number
          telefono?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ev_grupos_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "ev_eventos"
            referencedColumns: ["id"]
          },
        ]
      }
      ev_lugares: {
        Row: {
          ciudad: string | null
          created_at: string
          direccion: string | null
          id: string
          logo_url: string | null
          nombre: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ciudad?: string | null
          created_at?: string
          direccion?: string | null
          id?: string
          logo_url?: string | null
          nombre: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          ciudad?: string | null
          created_at?: string
          direccion?: string | null
          id?: string
          logo_url?: string | null
          nombre?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      ev_pases: {
        Row: {
          codigo: string
          created_at: string
          entrada_en: string | null
          estado: string
          evento_id: string
          grupo_id: string | null
          id: string
          nombre_invitado: string | null
          personas: number
          precio_mxn: number
          premio: string | null
          salida_en: string | null
          telefono: string | null
        }
        ComputedFields: never
        Insert: {
          codigo?: string
          created_at?: string
          entrada_en?: string | null
          estado?: string
          evento_id: string
          grupo_id?: string | null
          id?: string
          nombre_invitado?: string | null
          personas?: number
          precio_mxn?: number
          premio?: string | null
          salida_en?: string | null
          telefono?: string | null
        }
        Update: {
          codigo?: string
          created_at?: string
          entrada_en?: string | null
          estado?: string
          evento_id?: string
          grupo_id?: string | null
          id?: string
          nombre_invitado?: string | null
          personas?: number
          precio_mxn?: number
          premio?: string | null
          salida_en?: string | null
          telefono?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ev_pases_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "ev_eventos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ev_pases_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "ev_grupos"
            referencedColumns: ["id"]
          },
        ]
      }
      ev_slots: {
        Row: {
          created_at: string
          estado: string
          id: string
          inicia_en: string
          lugar_id: string
          owner_id: string
          pagado_en: string | null
          precio_mxn: number
          stripe_session_id: string | null
          vence_en: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado?: string
          id?: string
          inicia_en?: string
          lugar_id: string
          owner_id: string
          pagado_en?: string | null
          precio_mxn?: number
          stripe_session_id?: string | null
          vence_en?: string
        }
        Update: {
          created_at?: string
          estado?: string
          id?: string
          inicia_en?: string
          lugar_id?: string
          owner_id?: string
          pagado_en?: string | null
          precio_mxn?: number
          stripe_session_id?: string | null
          vence_en?: string
        }
        Relationships: [
          {
            foreignKeyName: "ev_slots_lugar_id_fkey"
            columns: ["lugar_id"]
            isOneToOne: false
            referencedRelation: "ev_lugares"
            referencedColumns: ["id"]
          },
        ]
      }
      ev_validadores: {
        Row: {
          activo: boolean
          created_at: string
          evento_id: string
          id: string
          invite_token: string | null
          nombre: string | null
          telefono: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          evento_id: string
          id?: string
          invite_token?: string | null
          nombre?: string | null
          telefono?: string | null
          user_id?: string | null
        }
        Update: {
          activo?: boolean
          created_at?: string
          evento_id?: string
          id?: string
          invite_token?: string | null
          nombre?: string | null
          telefono?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ev_validadores_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "ev_eventos"
            referencedColumns: ["id"]
          },
        ]
      }
      favoritos: {
        Row: {
          created_at: string
          id: string
          listing_id: string | null
          precio_guardado: number | null
          producto_id: string | null
          proveedor_id: string | null
          stock_guardado: number | null
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id?: string | null
          precio_guardado?: number | null
          producto_id?: string | null
          proveedor_id?: string | null
          stock_guardado?: number | null
          tipo: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string | null
          precio_guardado?: number | null
          producto_id?: string | null
          proveedor_id?: string | null
          stock_guardado?: number | null
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favoritos_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favoritos_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favoritos_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favoritos_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
        ]
      }
      fletes_anuncios: {
        Row: {
          ciudad_estado: string | null
          ciudad_municipio: string | null
          condiciones: string | null
          created_at: string
          destino_estado: string | null
          destino_municipio: string | null
          destinos_preferidos: string[]
          dimensiones: string | null
          disponible: boolean
          editado_at: string
          id: string
          lugar_carga: string | null
          marca: string | null
          modelo: number | null
          nombre_contacto: string | null
          remolque: string | null
          tamano: string | null
          telefono: string | null
          temperatura: string | null
          tipo: string
          tipo_carga: string | null
          titulo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ciudad_estado?: string | null
          ciudad_municipio?: string | null
          condiciones?: string | null
          created_at?: string
          destino_estado?: string | null
          destino_municipio?: string | null
          destinos_preferidos?: string[]
          dimensiones?: string | null
          disponible?: boolean
          editado_at?: string
          id?: string
          lugar_carga?: string | null
          marca?: string | null
          modelo?: number | null
          nombre_contacto?: string | null
          remolque?: string | null
          tamano?: string | null
          telefono?: string | null
          temperatura?: string | null
          tipo: string
          tipo_carga?: string | null
          titulo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ciudad_estado?: string | null
          ciudad_municipio?: string | null
          condiciones?: string | null
          created_at?: string
          destino_estado?: string | null
          destino_municipio?: string | null
          destinos_preferidos?: string[]
          dimensiones?: string | null
          disponible?: boolean
          editado_at?: string
          id?: string
          lugar_carga?: string | null
          marca?: string | null
          modelo?: number | null
          nombre_contacto?: string | null
          remolque?: string | null
          tamano?: string | null
          telefono?: string | null
          temperatura?: string | null
          tipo?: string
          tipo_carga?: string | null
          titulo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      fletes_proveedores: {
        Row: {
          created_at: string
          nombre_negocio: string
          rfc: string
          rfc_verificado: boolean
          tipo: string | null
          updated_at: string
          user_id: string
          verificado_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          nombre_negocio: string
          rfc: string
          rfc_verificado?: boolean
          tipo?: string | null
          updated_at?: string
          user_id: string
          verificado_at?: string | null
        }
        Update: {
          created_at?: string
          nombre_negocio?: string
          rfc?: string
          rfc_verificado?: boolean
          tipo?: string | null
          updated_at?: string
          user_id?: string
          verificado_at?: string | null
        }
        Relationships: []
      }
      formalization_progress: {
        Row: {
          created_at: string
          evidence_path: string | null
          guide_version: string
          id: string
          note: string
          status: string
          step_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evidence_path?: string | null
          guide_version?: string
          id?: string
          note?: string
          status?: string
          step_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          evidence_path?: string | null
          guide_version?: string
          id?: string
          note?: string
          status?: string
          step_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      fotos_listings: {
        Row: {
          alt_text: string | null
          created_at: string
          es_principal: boolean
          file_size: number | null
          id: string
          listing_id: string
          mime_type: string | null
          nombre_archivo: string
          url: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          es_principal?: boolean
          file_size?: number | null
          id?: string
          listing_id: string
          mime_type?: string | null
          nombre_archivo: string
          url: string
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          es_principal?: boolean
          file_size?: number | null
          id?: string
          listing_id?: string
          mime_type?: string | null
          nombre_archivo?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "fotos_listings_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      fotos_productos: {
        Row: {
          alt_text: string | null
          created_at: string
          es_principal: boolean
          file_size: number | null
          id: string
          mime_type: string | null
          nombre_archivo: string
          producto_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          es_principal?: boolean
          file_size?: number | null
          id?: string
          mime_type?: string | null
          nombre_archivo: string
          producto_id: string
          url: string
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          es_principal?: boolean
          file_size?: number | null
          id?: string
          mime_type?: string | null
          nombre_archivo?: string
          producto_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "fotos_productos_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_alerts: {
        Row: {
          alert_type: string
          created_at: string
          geofence_id: string | null
          group_id: string
          id: string
          is_read: boolean | null
          is_resolved: boolean | null
          latitude: number | null
          longitude: number | null
          message: string | null
          resolved_at: string | null
          resolved_by: string | null
          speed: number | null
          title: string
          tracker_id: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          created_at?: string
          geofence_id?: string | null
          group_id: string
          id?: string
          is_read?: boolean | null
          is_resolved?: boolean | null
          latitude?: number | null
          longitude?: number | null
          message?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          speed?: number | null
          title: string
          tracker_id: string
        }
        Update: {
          alert_type?: string
          created_at?: string
          geofence_id?: string | null
          group_id?: string
          id?: string
          is_read?: boolean | null
          is_resolved?: boolean | null
          latitude?: number | null
          longitude?: number | null
          message?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          speed?: number | null
          title?: string
          tracker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_alerts_geofence_id_fkey"
            columns: ["geofence_id"]
            isOneToOne: false
            referencedRelation: "gps_geofences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gps_alerts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "tracking_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gps_alerts_tracker_id_fkey"
            columns: ["tracker_id"]
            isOneToOne: false
            referencedRelation: "gps_trackers"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_geofences: {
        Row: {
          alert_on_enter: boolean | null
          alert_on_exit: boolean | null
          center_lat: number | null
          center_lng: number | null
          created_at: string
          description: string | null
          fence_type: string
          group_id: string
          id: string
          is_active: boolean | null
          name: string
          polygon_points: Json | null
          radius_meters: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alert_on_enter?: boolean | null
          alert_on_exit?: boolean | null
          center_lat?: number | null
          center_lng?: number | null
          created_at?: string
          description?: string | null
          fence_type?: string
          group_id: string
          id?: string
          is_active?: boolean | null
          name: string
          polygon_points?: Json | null
          radius_meters?: number | null
          updated_at?: string
        }
        Update: {
          alert_on_enter?: boolean | null
          alert_on_exit?: boolean | null
          center_lat?: number | null
          center_lng?: number | null
          created_at?: string
          description?: string | null
          fence_type?: string
          group_id?: string
          id?: string
          is_active?: boolean | null
          name?: string
          polygon_points?: Json | null
          radius_meters?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_geofences_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "tracking_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_tracker_geofences: {
        Row: {
          created_at: string
          geofence_id: string
          id: string
          is_inside: boolean | null
          last_checked_at: string | null
          tracker_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          geofence_id: string
          id?: string
          is_inside?: boolean | null
          last_checked_at?: string | null
          tracker_id: string
        }
        Update: {
          created_at?: string
          geofence_id?: string
          id?: string
          is_inside?: boolean | null
          last_checked_at?: string | null
          tracker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_tracker_geofences_geofence_id_fkey"
            columns: ["geofence_id"]
            isOneToOne: false
            referencedRelation: "gps_geofences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gps_tracker_geofences_tracker_id_fkey"
            columns: ["tracker_id"]
            isOneToOne: false
            referencedRelation: "gps_trackers"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_tracker_history: {
        Row: {
          altitude: number | null
          course: number | null
          created_at: string
          engine_status: boolean | null
          external_voltage: number | null
          fuel_level: number | null
          gsm_signal: number | null
          hdop: number | null
          id: string
          ignition: boolean | null
          latitude: number
          longitude: number
          odometer: number | null
          satellites: number | null
          speed: number | null
          timestamp: string
          tracker_id: string
        }
        ComputedFields: never
        Insert: {
          altitude?: number | null
          course?: number | null
          created_at?: string
          engine_status?: boolean | null
          external_voltage?: number | null
          fuel_level?: number | null
          gsm_signal?: number | null
          hdop?: number | null
          id?: string
          ignition?: boolean | null
          latitude: number
          longitude: number
          odometer?: number | null
          satellites?: number | null
          speed?: number | null
          timestamp?: string
          tracker_id: string
        }
        Update: {
          altitude?: number | null
          course?: number | null
          created_at?: string
          engine_status?: boolean | null
          external_voltage?: number | null
          fuel_level?: number | null
          gsm_signal?: number | null
          hdop?: number | null
          id?: string
          ignition?: boolean | null
          latitude?: number
          longitude?: number
          odometer?: number | null
          satellites?: number | null
          speed?: number | null
          timestamp?: string
          tracker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_tracker_history_tracker_id_fkey"
            columns: ["tracker_id"]
            isOneToOne: false
            referencedRelation: "gps_trackers"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_tracker_locations: {
        Row: {
          altitude: number | null
          course: number | null
          external_voltage: number | null
          gsm_signal: number | null
          id: string
          ignition: boolean | null
          latitude: number
          longitude: number
          odometer: number | null
          satellites: number | null
          speed: number | null
          tracker_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          altitude?: number | null
          course?: number | null
          external_voltage?: number | null
          gsm_signal?: number | null
          id?: string
          ignition?: boolean | null
          latitude: number
          longitude: number
          odometer?: number | null
          satellites?: number | null
          speed?: number | null
          tracker_id: string
          updated_at?: string
        }
        Update: {
          altitude?: number | null
          course?: number | null
          external_voltage?: number | null
          gsm_signal?: number | null
          id?: string
          ignition?: boolean | null
          latitude?: number
          longitude?: number
          odometer?: number | null
          satellites?: number | null
          speed?: number | null
          tracker_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_tracker_locations_tracker_id_fkey"
            columns: ["tracker_id"]
            isOneToOne: true
            referencedRelation: "gps_trackers"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_tracker_settings: {
        Row: {
          battery_alert_enabled: boolean | null
          created_at: string
          engine_kill_enabled: boolean | null
          engine_kill_password: string | null
          id: string
          ignition_alert_enabled: boolean | null
          low_battery_threshold: number | null
          odometer_offset: number | null
          offline_alert_enabled: boolean | null
          offline_threshold_minutes: number | null
          power_cut_alert_enabled: boolean | null
          speed_alert_enabled: boolean | null
          speed_limit_kmh: number | null
          tracker_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          battery_alert_enabled?: boolean | null
          created_at?: string
          engine_kill_enabled?: boolean | null
          engine_kill_password?: string | null
          id?: string
          ignition_alert_enabled?: boolean | null
          low_battery_threshold?: number | null
          odometer_offset?: number | null
          offline_alert_enabled?: boolean | null
          offline_threshold_minutes?: number | null
          power_cut_alert_enabled?: boolean | null
          speed_alert_enabled?: boolean | null
          speed_limit_kmh?: number | null
          tracker_id: string
          updated_at?: string
        }
        Update: {
          battery_alert_enabled?: boolean | null
          created_at?: string
          engine_kill_enabled?: boolean | null
          engine_kill_password?: string | null
          id?: string
          ignition_alert_enabled?: boolean | null
          low_battery_threshold?: number | null
          odometer_offset?: number | null
          offline_alert_enabled?: boolean | null
          offline_threshold_minutes?: number | null
          power_cut_alert_enabled?: boolean | null
          speed_alert_enabled?: boolean | null
          speed_limit_kmh?: number | null
          tracker_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_tracker_settings_tracker_id_fkey"
            columns: ["tracker_id"]
            isOneToOne: true
            referencedRelation: "gps_trackers"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_tracker_subgroup_devices: {
        Row: {
          created_at: string
          id: string
          subgroup_id: string
          tracker_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          subgroup_id: string
          tracker_id: string
        }
        Update: {
          created_at?: string
          id?: string
          subgroup_id?: string
          tracker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_tracker_subgroup_devices_subgroup_id_fkey"
            columns: ["subgroup_id"]
            isOneToOne: false
            referencedRelation: "gps_tracker_subgroups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gps_tracker_subgroup_devices_tracker_id_fkey"
            columns: ["tracker_id"]
            isOneToOne: false
            referencedRelation: "gps_trackers"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_tracker_subgroup_members: {
        Row: {
          created_at: string
          id: string
          member_id: string
          subgroup_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_id: string
          subgroup_id: string
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          subgroup_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_tracker_subgroup_members_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "tracking_group_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gps_tracker_subgroup_members_subgroup_id_fkey"
            columns: ["subgroup_id"]
            isOneToOne: false
            referencedRelation: "gps_tracker_subgroups"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_tracker_subgroups: {
        Row: {
          created_at: string
          description: string | null
          group_id: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          group_id: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          group_id?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_tracker_subgroups_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "tracking_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_trackers: {
        Row: {
          battery_level: number | null
          created_at: string
          engine_blocked: boolean | null
          external_voltage: number | null
          group_id: string
          gsm_signal: number | null
          id: string
          ignition: boolean | null
          imei: string
          is_active: boolean | null
          last_seen: string | null
          model: string | null
          name: string
          odometer: number | null
          satellites: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          battery_level?: number | null
          created_at?: string
          engine_blocked?: boolean | null
          external_voltage?: number | null
          group_id: string
          gsm_signal?: number | null
          id?: string
          ignition?: boolean | null
          imei: string
          is_active?: boolean | null
          last_seen?: string | null
          model?: string | null
          name: string
          odometer?: number | null
          satellites?: number | null
          updated_at?: string | null
        }
        Update: {
          battery_level?: number | null
          created_at?: string
          engine_blocked?: boolean | null
          external_voltage?: number | null
          group_id?: string
          gsm_signal?: number | null
          id?: string
          ignition?: boolean | null
          imei?: string
          is_active?: boolean | null
          last_seen?: string | null
          model?: string | null
          name?: string
          odometer?: number | null
          satellites?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gps_trackers_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "tracking_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      horarios_proveedor: {
        Row: {
          created_at: string
          dia_semana: number
          duracion_cita_minutos: number
          es_descanso: boolean
          hora_fin: string
          hora_inicio: string
          id: string
          proveedor_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dia_semana: number
          duracion_cita_minutos?: number
          es_descanso?: boolean
          hora_fin: string
          hora_inicio: string
          id?: string
          proveedor_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          dia_semana?: number
          duracion_cita_minutos?: number
          es_descanso?: boolean
          hora_fin?: string
          hora_inicio?: string
          id?: string
          proveedor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "horarios_proveedor_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "horarios_proveedor_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
        ]
      }
      ine_validaciones: {
        Row: {
          coincidencia: boolean
          created_at: string
          curp_renapo: string | null
          estado: string
          id: string
          ine_back_image_url: string | null
          ine_confirmed: boolean
          ine_curp_extraido: string | null
          ine_fecha_extraccion: string
          ine_fecha_nacimiento: string | null
          ine_front_image_url: string | null
          ine_nombre_extraido: string | null
          ine_numero_credencial: string | null
          nombre_renapo: string | null
          raw_response_enc: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coincidencia?: boolean
          created_at?: string
          curp_renapo?: string | null
          estado?: string
          id?: string
          ine_back_image_url?: string | null
          ine_confirmed?: boolean
          ine_curp_extraido?: string | null
          ine_fecha_extraccion?: string
          ine_fecha_nacimiento?: string | null
          ine_front_image_url?: string | null
          ine_nombre_extraido?: string | null
          ine_numero_credencial?: string | null
          nombre_renapo?: string | null
          raw_response_enc?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          coincidencia?: boolean
          created_at?: string
          curp_renapo?: string | null
          estado?: string
          id?: string
          ine_back_image_url?: string | null
          ine_confirmed?: boolean
          ine_curp_extraido?: string | null
          ine_fecha_extraccion?: string
          ine_fecha_nacimiento?: string | null
          ine_front_image_url?: string | null
          ine_nombre_extraido?: string | null
          ine_numero_credencial?: string | null
          nombre_renapo?: string | null
          raw_response_enc?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      intentos_fraude: {
        Row: {
          accion_tomada: string | null
          chofer_detecto_id: string | null
          created_at: string
          distancia_km: number | null
          evidencia: Json | null
          fecha_intento: string
          fecha_reporte: string | null
          fecha_resolucion: string | null
          fecha_uso_original: string | null
          id: string
          lat_detecto: number | null
          lat_original: number | null
          lng_detecto: number | null
          lng_original: number | null
          qr_ticket_id: string
          reportado_admin: boolean | null
          resuelto: boolean | null
          ruta_detecto: string | null
          ruta_uso_original: string | null
          severidad: string | null
          tiempo_transcurrido_minutos: number | null
          tipo_fraude: string | null
          total_intentos_qr: number | null
          total_intentos_usuario: number | null
          unidad_detecto_id: string | null
          unidad_uso_original_id: string | null
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          accion_tomada?: string | null
          chofer_detecto_id?: string | null
          created_at?: string
          distancia_km?: number | null
          evidencia?: Json | null
          fecha_intento?: string
          fecha_reporte?: string | null
          fecha_resolucion?: string | null
          fecha_uso_original?: string | null
          id?: string
          lat_detecto?: number | null
          lat_original?: number | null
          lng_detecto?: number | null
          lng_original?: number | null
          qr_ticket_id: string
          reportado_admin?: boolean | null
          resuelto?: boolean | null
          ruta_detecto?: string | null
          ruta_uso_original?: string | null
          severidad?: string | null
          tiempo_transcurrido_minutos?: number | null
          tipo_fraude?: string | null
          total_intentos_qr?: number | null
          total_intentos_usuario?: number | null
          unidad_detecto_id?: string | null
          unidad_uso_original_id?: string | null
          usuario_id?: string | null
        }
        Update: {
          accion_tomada?: string | null
          chofer_detecto_id?: string | null
          created_at?: string
          distancia_km?: number | null
          evidencia?: Json | null
          fecha_intento?: string
          fecha_reporte?: string | null
          fecha_resolucion?: string | null
          fecha_uso_original?: string | null
          id?: string
          lat_detecto?: number | null
          lat_original?: number | null
          lng_detecto?: number | null
          lng_original?: number | null
          qr_ticket_id?: string
          reportado_admin?: boolean | null
          resuelto?: boolean | null
          ruta_detecto?: string | null
          ruta_uso_original?: string | null
          severidad?: string | null
          tiempo_transcurrido_minutos?: number | null
          tipo_fraude?: string | null
          total_intentos_qr?: number | null
          total_intentos_usuario?: number | null
          unidad_detecto_id?: string | null
          unidad_uso_original_id?: string | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intentos_fraude_qr_ticket_id_fkey"
            columns: ["qr_ticket_id"]
            isOneToOne: false
            referencedRelation: "qr_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      items_pedido: {
        Row: {
          cantidad: number
          created_at: string
          id: string
          pedido_id: string
          person_index: number
          precio_unitario: number
          producto_id: string
          subtotal: number
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          created_at?: string
          id?: string
          pedido_id: string
          person_index?: number
          precio_unitario: number
          producto_id: string
          subtotal: number
        }
        Update: {
          cantidad?: number
          created_at?: string
          id?: string
          pedido_id?: string
          person_index?: number
          precio_unitario?: number
          producto_id?: string
          subtotal?: number
        }
        Relationships: [
          {
            foreignKeyName: "items_pedido_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_pedido_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      job_postings: {
        Row: {
          created_at: string
          description: string
          id: string
          is_active: boolean | null
          latitude: number | null
          location: string | null
          longitude: number | null
          profile_id: string
          requirements: string | null
          salary_range: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          is_active?: boolean | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          profile_id: string
          requirements?: string | null
          salary_range?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          profile_id?: string
          requirements?: string | null
          salary_range?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_postings_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      liquidaciones_diarias: {
        Row: {
          boletos_estudiante: number
          boletos_normales: number
          boletos_tercera_edad: number
          created_at: string
          cuenta_conectada_id: string
          estado: string
          fecha_liquidacion: string
          fecha_procesamiento: string | null
          id: string
          monto_comision_todocerca: number
          monto_estudiante: number
          monto_fee_stripe_connect: number
          monto_neto: number
          monto_normales: number
          monto_tercera_edad: number
          monto_valor_facial: number
          stripe_transfer_id: string | null
          total_boletos: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          boletos_estudiante?: number
          boletos_normales?: number
          boletos_tercera_edad?: number
          created_at?: string
          cuenta_conectada_id: string
          estado?: string
          fecha_liquidacion: string
          fecha_procesamiento?: string | null
          id?: string
          monto_comision_todocerca?: number
          monto_estudiante?: number
          monto_fee_stripe_connect?: number
          monto_neto?: number
          monto_normales?: number
          monto_tercera_edad?: number
          monto_valor_facial?: number
          stripe_transfer_id?: string | null
          total_boletos?: number
          updated_at?: string
        }
        Update: {
          boletos_estudiante?: number
          boletos_normales?: number
          boletos_tercera_edad?: number
          created_at?: string
          cuenta_conectada_id?: string
          estado?: string
          fecha_liquidacion?: string
          fecha_procesamiento?: string | null
          id?: string
          monto_comision_todocerca?: number
          monto_estudiante?: number
          monto_fee_stripe_connect?: number
          monto_neto?: number
          monto_normales?: number
          monto_tercera_edad?: number
          monto_valor_facial?: number
          stripe_transfer_id?: string | null
          total_boletos?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "liquidaciones_diarias_cuenta_conectada_id_fkey"
            columns: ["cuenta_conectada_id"]
            isOneToOne: false
            referencedRelation: "cuentas_conectadas"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_comments: {
        Row: {
          created_at: string
          id: string
          is_read: boolean | null
          listing_id: string
          message: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean | null
          listing_id: string
          message: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean | null
          listing_id?: string
          message?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_comments_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listings: {
        Row: {
          category_id: string
          created_at: string
          description: string | null
          estado: string | null
          expires_at: string
          id: string
          is_active: boolean | null
          is_free: boolean | null
          latitude: number | null
          longitude: number | null
          municipio: string | null
          price: number | null
          profile_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          description?: string | null
          estado?: string | null
          expires_at?: string
          id?: string
          is_active?: boolean | null
          is_free?: boolean | null
          latitude?: number | null
          longitude?: number | null
          municipio?: string | null
          price?: number | null
          profile_id: string
          title: string
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string | null
          estado?: string | null
          expires_at?: string
          id?: string
          is_active?: boolean | null
          is_free?: boolean | null
          latitude?: number | null
          longitude?: number | null
          municipio?: string | null
          price?: number | null
          profile_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "listings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      logs_validacion_qr: {
        Row: {
          chofer_id: string | null
          created_at: string
          dispositivo: string | null
          id: string
          ip: string | null
          latitud: number | null
          longitud: number | null
          mensaje_error: string | null
          producto_id: string | null
          qr_ticket_id: string | null
          resultado: string
          unidad_id: string | null
        }
        ComputedFields: never
        Insert: {
          chofer_id?: string | null
          created_at?: string
          dispositivo?: string | null
          id?: string
          ip?: string | null
          latitud?: number | null
          longitud?: number | null
          mensaje_error?: string | null
          producto_id?: string | null
          qr_ticket_id?: string | null
          resultado: string
          unidad_id?: string | null
        }
        Update: {
          chofer_id?: string | null
          created_at?: string
          dispositivo?: string | null
          id?: string
          ip?: string | null
          latitud?: number | null
          longitud?: number | null
          mensaje_error?: string | null
          producto_id?: string | null
          qr_ticket_id?: string | null
          resultado?: string
          unidad_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "logs_validacion_qr_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "logs_validacion_qr_qr_ticket_id_fkey"
            columns: ["qr_ticket_id"]
            isOneToOne: false
            referencedRelation: "qr_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_provider_verifications: {
        Row: {
          created_at: string
          efirma_nombre: string
          efirma_rfc: string
          efirma_vence: string
          razon_social: string | null
          representante_nombre: string
          tipo_persona: string
          updated_at: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          efirma_nombre: string
          efirma_rfc: string
          efirma_vence: string
          razon_social?: string | null
          representante_nombre: string
          tipo_persona: string
          updated_at?: string
          user_id: string
          verified_at?: string
        }
        Update: {
          created_at?: string
          efirma_nombre?: string
          efirma_rfc?: string
          efirma_vence?: string
          razon_social?: string | null
          representante_nombre?: string
          tipo_persona?: string
          updated_at?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
      master_qard_account: {
        Row: {
          admin_only: boolean
          created_at: string
          current_balance: number
          description: string
          id: string
          is_immutable: boolean
          is_system_account: boolean
          last_reconciliation: string | null
          name: string
          qard_number: string
          total_account_openings: number
          total_commissions_earned: number
          total_reload_fees: number
          total_withdrawal_fees: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_only?: boolean
          created_at?: string
          current_balance?: number
          description?: string
          id?: string
          is_immutable?: boolean
          is_system_account?: boolean
          last_reconciliation?: string | null
          name?: string
          qard_number?: string
          total_account_openings?: number
          total_commissions_earned?: number
          total_reload_fees?: number
          total_withdrawal_fees?: number
          updated_at?: string
        }
        Update: {
          admin_only?: boolean
          created_at?: string
          current_balance?: number
          description?: string
          id?: string
          is_immutable?: boolean
          is_system_account?: boolean
          last_reconciliation?: string | null
          name?: string
          qard_number?: string
          total_account_openings?: number
          total_commissions_earned?: number
          total_reload_fees?: number
          total_withdrawal_fees?: number
          updated_at?: string
        }
        Relationships: []
      }
      merchant_tax_profiles: {
        Row: {
          activity: string
          confirmation_status: string
          confirmed_at: string | null
          created_at: string
          evidence_path: string | null
          id: string
          legal_name: string
          postal_code: string
          rfc: string
          tax_regime: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity?: string
          confirmation_status?: string
          confirmed_at?: string | null
          created_at?: string
          evidence_path?: string | null
          id?: string
          legal_name?: string
          postal_code?: string
          rfc?: string
          tax_regime?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          activity?: string
          confirmation_status?: string
          confirmed_at?: string | null
          created_at?: string
          evidence_path?: string | null
          id?: string
          legal_name?: string
          postal_code?: string
          rfc?: string
          tax_regime?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          created_at: string | null
          id: string
          is_panic: boolean | null
          is_read: boolean | null
          message: string
          notice_key: string | null
          read_at: string | null
          receiver_id: string | null
          sender_id: string
          source_company_id: string | null
          thread_key: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_panic?: boolean | null
          is_read?: boolean | null
          message: string
          notice_key?: string | null
          read_at?: string | null
          receiver_id?: string | null
          sender_id: string
          source_company_id?: string | null
          thread_key?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_panic?: boolean | null
          is_read?: boolean | null
          message?: string
          notice_key?: string | null
          read_at?: string | null
          receiver_id?: string | null
          sender_id?: string
          source_company_id?: string | null
          thread_key?: string | null
        }
        Relationships: []
      }
      messaging_device_keys: {
        Row: {
          created_at: string
          id: string
          public_key: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          public_key: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          public_key?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      movimientos_boleto: {
        Row: {
          created_at: string
          detalles: Json | null
          id: string
          qr_ticket_id: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detalles?: Json | null
          id?: string
          qr_ticket_id: string
          tipo: string
          user_id: string
        }
        Update: {
          created_at?: string
          detalles?: Json | null
          id?: string
          qr_ticket_id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_boleto_qr_ticket_id_fkey"
            columns: ["qr_ticket_id"]
            isOneToOne: false
            referencedRelation: "qr_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      movimientos_wallet: {
        Row: {
          created_at: string
          descripcion: string | null
          id: string
          metadata: Json | null
          monto_mxn: number
          producto_id: string | null
          saldo_sub_qr_despues: number | null
          saldo_wallet_despues: number | null
          stripe_payment_id: string | null
          sub_qr_id: string | null
          tipo: string
          titular_user_id: string
          unidad_id: string | null
          viaje_id: string | null
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descripcion?: string | null
          id?: string
          metadata?: Json | null
          monto_mxn: number
          producto_id?: string | null
          saldo_sub_qr_despues?: number | null
          saldo_wallet_despues?: number | null
          stripe_payment_id?: string | null
          sub_qr_id?: string | null
          tipo: string
          titular_user_id: string
          unidad_id?: string | null
          viaje_id?: string | null
          wallet_id: string
        }
        Update: {
          created_at?: string
          descripcion?: string | null
          id?: string
          metadata?: Json | null
          monto_mxn?: number
          producto_id?: string | null
          saldo_sub_qr_despues?: number | null
          saldo_wallet_despues?: number | null
          stripe_payment_id?: string | null
          sub_qr_id?: string | null
          tipo?: string
          titular_user_id?: string
          unidad_id?: string | null
          viaje_id?: string | null
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_wallet_sub_qr_id_fkey"
            columns: ["sub_qr_id"]
            isOneToOne: false
            referencedRelation: "sub_qr_saldo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_wallet_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets_qr"
            referencedColumns: ["id"]
          },
        ]
      }
      mx_inegi_estados: {
        Row: {
          clave: string | null
          cve_estado: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          clave?: string | null
          cve_estado: string
          nombre: string
        }
        Update: {
          clave?: string | null
          cve_estado?: string
          nombre?: string
        }
        Relationships: []
      }
      mx_inegi_municipios: {
        Row: {
          cve_estado: string
          cve_municipio: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          cve_estado: string
          cve_municipio: string
          nombre: string
        }
        Update: {
          cve_estado?: string
          cve_municipio?: string
          nombre?: string
        }
        Relationships: []
      }
      mx_ladas: {
        Row: {
          cve_estado: string
          cve_municipio: string
          descripcion: string | null
          lada: string
        }
        ComputedFields: never
        Insert: {
          cve_estado: string
          cve_municipio?: string
          descripcion?: string | null
          lada: string
        }
        Update: {
          cve_estado?: string
          cve_municipio?: string
          descripcion?: string | null
          lada?: string
        }
        Relationships: []
      }
      notas_contrato: {
        Row: {
          autor_id: string
          autor_tipo: string
          contenido: string
          contrato_id: string
          created_at: string
          id: string
          leido_contraparte: boolean
          tipo_nota: string
        }
        ComputedFields: never
        Insert: {
          autor_id: string
          autor_tipo: string
          contenido: string
          contrato_id: string
          created_at?: string
          id?: string
          leido_contraparte?: boolean
          tipo_nota?: string
        }
        Update: {
          autor_id?: string
          autor_tipo?: string
          contenido?: string
          contrato_id?: string
          created_at?: string
          id?: string
          leido_contraparte?: boolean
          tipo_nota?: string
        }
        Relationships: [
          {
            foreignKeyName: "notas_contrato_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos_transporte"
            referencedColumns: ["id"]
          },
        ]
      }
      pagos_config: {
        Row: {
          created_at: string
          despensa_habilitada: boolean
          id: boolean
          notas: string | null
          proveedor_activo: string
          retiros_habilitados: boolean
          updated_at: string
          valor_udi_mxn: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          despensa_habilitada?: boolean
          id?: boolean
          notas?: string | null
          proveedor_activo?: string
          retiros_habilitados?: boolean
          updated_at?: string
          valor_udi_mxn?: number
        }
        Update: {
          created_at?: string
          despensa_habilitada?: boolean
          id?: boolean
          notas?: string | null
          proveedor_activo?: string
          retiros_habilitados?: boolean
          updated_at?: string
          valor_udi_mxn?: number
        }
        Relationships: []
      }
      pagos_cuentas_virtuales: {
        Row: {
          beneficiario: string | null
          clabe: string | null
          created_at: string
          estado: string
          id: string
          metadata: NonNullable<Json>
          proveedor: string
          proveedor_ref: string | null
          updated_at: string
          user_id: string
          wallet_id: string | null
        }
        ComputedFields: never
        Insert: {
          beneficiario?: string | null
          clabe?: string | null
          created_at?: string
          estado?: string
          id?: string
          metadata?: NonNullable<Json>
          proveedor?: string
          proveedor_ref?: string | null
          updated_at?: string
          user_id: string
          wallet_id?: string | null
        }
        Update: {
          beneficiario?: string | null
          clabe?: string | null
          created_at?: string
          estado?: string
          id?: string
          metadata?: NonNullable<Json>
          proveedor?: string
          proveedor_ref?: string | null
          updated_at?: string
          user_id?: string
          wallet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pagos_cuentas_virtuales_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "qard_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      pagos_transferencias: {
        Row: {
          beneficiario: string | null
          clabe_destino: string | null
          clave_rastreo: string | null
          comision_mxn: number
          concepto: string | null
          created_at: string
          cuenta_virtual_id: string | null
          direccion: string
          error_mensaje: string | null
          estado: string
          id: string
          idempotency_key: string | null
          monto_mxn: number
          payload: NonNullable<Json>
          proveedor: string
          proveedor_ref: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          beneficiario?: string | null
          clabe_destino?: string | null
          clave_rastreo?: string | null
          comision_mxn?: number
          concepto?: string | null
          created_at?: string
          cuenta_virtual_id?: string | null
          direccion?: string
          error_mensaje?: string | null
          estado?: string
          id?: string
          idempotency_key?: string | null
          monto_mxn: number
          payload?: NonNullable<Json>
          proveedor?: string
          proveedor_ref?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          beneficiario?: string | null
          clabe_destino?: string | null
          clave_rastreo?: string | null
          comision_mxn?: number
          concepto?: string | null
          created_at?: string
          cuenta_virtual_id?: string | null
          direccion?: string
          error_mensaje?: string | null
          estado?: string
          id?: string
          idempotency_key?: string | null
          monto_mxn?: number
          payload?: NonNullable<Json>
          proveedor?: string
          proveedor_ref?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pagos_transferencias_cuenta_virtual_id_fkey"
            columns: ["cuenta_virtual_id"]
            isOneToOne: false
            referencedRelation: "pagos_cuentas_virtuales"
            referencedColumns: ["id"]
          },
        ]
      }
      paises: {
        Row: {
          codigo_iso: string
          codigo_iso3: string | null
          codigo_telefono: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          moneda: string | null
          nombre: string
        }
        ComputedFields: never
        Insert: {
          codigo_iso: string
          codigo_iso3?: string | null
          codigo_telefono?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          moneda?: string | null
          nombre: string
        }
        Update: {
          codigo_iso?: string
          codigo_iso3?: string | null
          codigo_telefono?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          moneda?: string | null
          nombre?: string
        }
        Relationships: []
      }
      password_recovery_codes: {
        Row: {
          code: string
          created_at: string | null
          expires_at: string | null
          id: string
          phone: string
          used: boolean | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          phone: string
          used?: boolean | null
        }
        Update: {
          code?: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          phone?: string
          used?: boolean | null
        }
        Relationships: []
      }
      pedidos: {
        Row: {
          cliente_nombre: string
          cliente_telefono: string
          cliente_user_id: string | null
          created_at: string
          entregado: boolean | null
          estado: string
          exported_at: string | null
          id: string
          impreso: boolean | null
          notas: string | null
          numero_orden: number
          pagado: boolean | null
          preparado: boolean | null
          proveedor_id: string
          recibido: boolean | null
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente_nombre: string
          cliente_telefono: string
          cliente_user_id?: string | null
          created_at?: string
          entregado?: boolean | null
          estado?: string
          exported_at?: string | null
          id?: string
          impreso?: boolean | null
          notas?: string | null
          numero_orden?: number
          pagado?: boolean | null
          preparado?: boolean | null
          proveedor_id: string
          recibido?: boolean | null
          total?: number
          updated_at?: string
        }
        Update: {
          cliente_nombre?: string
          cliente_telefono?: string
          cliente_user_id?: string | null
          created_at?: string
          entregado?: boolean | null
          estado?: string
          exported_at?: string | null
          id?: string
          impreso?: boolean | null
          notas?: string | null
          numero_orden?: number
          pagado?: boolean | null
          preparado?: boolean | null
          proveedor_id?: string
          recibido?: boolean | null
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
        ]
      }
      phone_verification_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          phone: string
          used: boolean | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          id?: string
          phone: string
          used?: boolean | null
          user_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          phone?: string
          used?: boolean | null
          user_id?: string | null
        }
        Relationships: []
      }
      product_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      productos: {
        Row: {
          category_id: string | null
          ciudad: string | null
          created_at: string
          descripcion: string | null
          estado: string | null
          id: string
          invite_token: string | null
          is_available: boolean | null
          is_mobile: boolean
          is_price_from: boolean
          is_private: boolean | null
          keywords: string | null
          nombre: string
          pais: string | null
          precio: number
          proveedor_id: string
          route_destination_lat: number | null
          route_destination_lng: number | null
          route_geofence_radius_m: number | null
          route_geojson: Json | null
          route_group: string | null
          route_origin_lat: number | null
          route_origin_lng: number | null
          route_trace_filename: string | null
          route_trace_updated_at: string | null
          route_type: string | null
          ruta_maestra_id: string | null
          stock: number
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          ciudad?: string | null
          created_at?: string
          descripcion?: string | null
          estado?: string | null
          id?: string
          invite_token?: string | null
          is_available?: boolean | null
          is_mobile?: boolean
          is_price_from?: boolean
          is_private?: boolean | null
          keywords?: string | null
          nombre: string
          pais?: string | null
          precio: number
          proveedor_id: string
          route_destination_lat?: number | null
          route_destination_lng?: number | null
          route_geofence_radius_m?: number | null
          route_geojson?: Json | null
          route_group?: string | null
          route_origin_lat?: number | null
          route_origin_lng?: number | null
          route_trace_filename?: string | null
          route_trace_updated_at?: string | null
          route_type?: string | null
          ruta_maestra_id?: string | null
          stock?: number
          unit?: string | null
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          ciudad?: string | null
          created_at?: string
          descripcion?: string | null
          estado?: string | null
          id?: string
          invite_token?: string | null
          is_available?: boolean | null
          is_mobile?: boolean
          is_price_from?: boolean
          is_private?: boolean | null
          keywords?: string | null
          nombre?: string
          pais?: string | null
          precio?: number
          proveedor_id?: string
          route_destination_lat?: number | null
          route_destination_lng?: number | null
          route_geofence_radius_m?: number | null
          route_geojson?: Json | null
          route_group?: string | null
          route_origin_lat?: number | null
          route_origin_lng?: number | null
          route_trace_filename?: string | null
          route_trace_updated_at?: string | null
          route_type?: string | null
          ruta_maestra_id?: string | null
          stock?: number
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "productos_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "productos_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "productos_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "productos_ruta_maestra_id_fkey"
            columns: ["ruta_maestra_id"]
            isOneToOne: false
            referencedRelation: "rutas_foraneas_maestras"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active_chofer_id: string | null
          active_route_producto_id: string | null
          active_transport_type: string | null
          active_unidad_id: string | null
          apodo: string | null
          bloqueada_en: string | null
          bloqueada_motivo: string | null
          clave_universal_migrada: boolean
          codigo_postal: string | null
          consecutive_number: number
          contact_token: string | null
          created_at: string
          cuenta_bloqueada: boolean
          email: string | null
          estado: Database["public"]["Enums"]["user_status"] | null
          id: string
          nombre: string
          phone: string | null
          phone_verification_code: string | null
          phone_verification_expires_at: string | null
          phone_verified: boolean | null
          postal_code: string | null
          provider_type: Database["public"]["Enums"]["provider_type"] | null
          qard_nivel2_id: string | null
          qard_number: string | null
          recovery_email: string | null
          role: Database["public"]["Enums"]["user_role"]
          route_name: string | null
          suscripcion_activa: boolean
          suscripcion_expira_en: string | null
          tarifa_km: number | null
          telefono: string | null
          tipo_proveedor: string | null
          trazabilidad_activa: boolean
          updated_at: string
          user_id: string
          user_type: Database["public"]["Enums"]["user_type"] | null
          verification_code: string | null
          verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          active_chofer_id?: string | null
          active_route_producto_id?: string | null
          active_transport_type?: string | null
          active_unidad_id?: string | null
          apodo?: string | null
          bloqueada_en?: string | null
          bloqueada_motivo?: string | null
          clave_universal_migrada?: boolean
          codigo_postal?: string | null
          consecutive_number?: number
          contact_token?: string | null
          created_at?: string
          cuenta_bloqueada?: boolean
          email?: string | null
          estado?: Database["public"]["Enums"]["user_status"] | null
          id?: string
          nombre: string
          phone?: string | null
          phone_verification_code?: string | null
          phone_verification_expires_at?: string | null
          phone_verified?: boolean | null
          postal_code?: string | null
          provider_type?: Database["public"]["Enums"]["provider_type"] | null
          qard_nivel2_id?: string | null
          qard_number?: string | null
          recovery_email?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          route_name?: string | null
          suscripcion_activa?: boolean
          suscripcion_expira_en?: string | null
          tarifa_km?: number | null
          telefono?: string | null
          tipo_proveedor?: string | null
          trazabilidad_activa?: boolean
          updated_at?: string
          user_id: string
          user_type?: Database["public"]["Enums"]["user_type"] | null
          verification_code?: string | null
          verified?: boolean | null
        }
        Update: {
          active_chofer_id?: string | null
          active_route_producto_id?: string | null
          active_transport_type?: string | null
          active_unidad_id?: string | null
          apodo?: string | null
          bloqueada_en?: string | null
          bloqueada_motivo?: string | null
          clave_universal_migrada?: boolean
          codigo_postal?: string | null
          consecutive_number?: number
          contact_token?: string | null
          created_at?: string
          cuenta_bloqueada?: boolean
          email?: string | null
          estado?: Database["public"]["Enums"]["user_status"] | null
          id?: string
          nombre?: string
          phone?: string | null
          phone_verification_code?: string | null
          phone_verification_expires_at?: string | null
          phone_verified?: boolean | null
          postal_code?: string | null
          provider_type?: Database["public"]["Enums"]["provider_type"] | null
          qard_nivel2_id?: string | null
          qard_number?: string | null
          recovery_email?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          route_name?: string | null
          suscripcion_activa?: boolean
          suscripcion_expira_en?: string | null
          tarifa_km?: number | null
          telefono?: string | null
          tipo_proveedor?: string | null
          trazabilidad_activa?: boolean
          updated_at?: string
          user_id?: string
          user_type?: Database["public"]["Enums"]["user_type"] | null
          verification_code?: string | null
          verified?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_qard_nivel2_id_fkey"
            columns: ["qard_nivel2_id"]
            isOneToOne: false
            referencedRelation: "subdivisiones_nivel2"
            referencedColumns: ["id"]
          },
        ]
      }
      proveedor_locations: {
        Row: {
          id: string
          latitude: number
          longitude: number
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          latitude: number
          longitude: number
          updated_at?: string | null
          user_id: string
        }
        Update: {
          id?: string
          latitude?: number
          longitude?: number
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      proveedores: {
        Row: {
          business_address: string | null
          business_phone: string | null
          codigo_postal: string | null
          created_at: string
          description: string | null
          id: string
          latitude: number | null
          longitude: number | null
          nombre: string
          telefono: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_address?: string | null
          business_phone?: string | null
          codigo_postal?: string | null
          created_at?: string
          description?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          nombre: string
          telefono?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          business_address?: string | null
          business_phone?: string | null
          codigo_postal?: string | null
          created_at?: string
          description?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          nombre?: string
          telefono?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      qard_bolsillos: {
        Row: {
          concepto: string
          created_at: string
          id: string
          saldo_mxn: number
          titular_user_id: string
          updated_at: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          concepto: string
          created_at?: string
          id: string
          saldo_mxn?: number
          titular_user_id: string
          updated_at?: string
          wallet_id: string
        }
        Update: {
          concepto?: string
          created_at?: string
          id?: string
          saldo_mxn?: number
          titular_user_id?: string
          updated_at?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qard_bolsillos_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "qard_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      qard_bono_entregas: {
        Row: {
          created_at: string
          empleado_user_id: string
          empresa_user_id: string
          id: string
          lote_id: string
          monto: number
          operation_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          empleado_user_id: string
          empresa_user_id: string
          id?: string
          lote_id: string
          monto: number
          operation_key: string
        }
        Update: {
          created_at?: string
          empleado_user_id?: string
          empresa_user_id?: string
          id?: string
          lote_id?: string
          monto?: number
          operation_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "qard_bono_entregas_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "qard_bono_lotes"
            referencedColumns: ["id"]
          },
        ]
      }
      qard_bono_lotes: {
        Row: {
          categoria: string
          creado_por: string
          created_at: string
          empresa_user_id: string
          folio_factura: string
          id: string
          monto_total: number
          saldo_disponible: number
        }
        ComputedFields: never
        Insert: {
          categoria: string
          creado_por: string
          created_at?: string
          empresa_user_id: string
          folio_factura: string
          id?: string
          monto_total: number
          saldo_disponible: number
        }
        Update: {
          categoria?: string
          creado_por?: string
          created_at?: string
          empresa_user_id?: string
          folio_factura?: string
          id?: string
          monto_total?: number
          saldo_disponible?: number
        }
        Relationships: []
      }
      qard_comercio_bonos: {
        Row: {
          categoria: string
          saldo_mxn: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          saldo_mxn?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          categoria?: string
          saldo_mxn?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      qard_comercio_giro: {
        Row: {
          created_at: string
          estado: string
          giro: string
          revisado_at: string | null
          revisado_por: string | null
          sellos: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado?: string
          giro: string
          revisado_at?: string | null
          revisado_por?: string | null
          sellos?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          estado?: string
          giro?: string
          revisado_at?: string | null
          revisado_por?: string | null
          sellos?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      qard_documentos: {
        Row: {
          address_progress: number
          address_verified: boolean
          created_at: string
          domicilio_id: string | null
          domicilio_version: number | null
          id: string
          owner_id: string
          pdf_hash: string
          period_end: string
          period_start: string
          source_hash: string
        }
        ComputedFields: never
        Insert: {
          address_progress?: number
          address_verified?: boolean
          created_at?: string
          domicilio_id?: string | null
          domicilio_version?: number | null
          id: string
          owner_id: string
          pdf_hash: string
          period_end: string
          period_start: string
          source_hash: string
        }
        Update: {
          address_progress?: number
          address_verified?: boolean
          created_at?: string
          domicilio_id?: string | null
          domicilio_version?: number | null
          id?: string
          owner_id?: string
          pdf_hash?: string
          period_end?: string
          period_start?: string
          source_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "qard_documentos_domicilio_id_fkey"
            columns: ["domicilio_id"]
            isOneToOne: false
            referencedRelation: "qard_domicilios"
            referencedColumns: ["id"]
          },
        ]
      }
      qard_domicilios: {
        Row: {
          address_declared_at: string
          calle: string
          colonia: string
          cp: string
          created_at: string
          days_completed_30x30: number
          days_required: number
          estado: string
          id: string
          inheritance_source_card_id: string | null
          inheritance_source_qard: string | null
          inherited_from_version: number | null
          is_30x30_protocol: boolean
          liveness_approved_at: string | null
          municipio: string
          numero: string
          owner_id: string
          progress: number
          protocol_started_at: string | null
          qard_number: string
          status: string
          updated_at: string
          verified_at: string | null
          version: number
          witnesses_required: number
          witnesses_validated_30x30: number
        }
        ComputedFields: never
        Insert: {
          address_declared_at?: string
          calle: string
          colonia: string
          cp: string
          created_at?: string
          days_completed_30x30?: number
          days_required?: number
          estado: string
          id?: string
          inheritance_source_card_id?: string | null
          inheritance_source_qard?: string | null
          inherited_from_version?: number | null
          is_30x30_protocol?: boolean
          liveness_approved_at?: string | null
          municipio: string
          numero: string
          owner_id: string
          progress?: number
          protocol_started_at?: string | null
          qard_number: string
          status?: string
          updated_at?: string
          verified_at?: string | null
          version?: number
          witnesses_required?: number
          witnesses_validated_30x30?: number
        }
        Update: {
          address_declared_at?: string
          calle?: string
          colonia?: string
          cp?: string
          created_at?: string
          days_completed_30x30?: number
          days_required?: number
          estado?: string
          id?: string
          inheritance_source_card_id?: string | null
          inheritance_source_qard?: string | null
          inherited_from_version?: number | null
          is_30x30_protocol?: boolean
          liveness_approved_at?: string | null
          municipio?: string
          numero?: string
          owner_id?: string
          progress?: number
          protocol_started_at?: string | null
          qard_number?: string
          status?: string
          updated_at?: string
          verified_at?: string | null
          version?: number
          witnesses_required?: number
          witnesses_validated_30x30?: number
        }
        Relationships: [
          {
            foreignKeyName: "qard_domicilios_inheritance_source_card_id_fkey"
            columns: ["inheritance_source_card_id"]
            isOneToOne: false
            referencedRelation: "qard_sub_qr"
            referencedColumns: ["id"]
          },
        ]
      }
      qard_identidad: {
        Row: {
          account_opening_fee_amount: number
          account_opening_fee_pending: boolean
          activated_at: string | null
          created_at: string
          curp_enc: string | null
          curp_hash: string | null
          email_verified: boolean
          estado: string
          id: string
          ine_back_image_url: string | null
          ine_front_image_url: string | null
          monthly_limit_udis: number
          moral_estado: string | null
          nombre_completo: string | null
          ocr_intentos: number
          phone_verified: boolean
          updated_at: string
          user_id: string
          validation_type: string
          verificamex_curp_validated: boolean
          verificamex_data_enc: string | null
          verificamex_ine_validated: boolean
          verificamex_status: string | null
          verification_level: number
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_opening_fee_amount?: number
          account_opening_fee_pending?: boolean
          activated_at?: string | null
          created_at?: string
          curp_enc?: string | null
          curp_hash?: string | null
          email_verified?: boolean
          estado?: string
          id?: string
          ine_back_image_url?: string | null
          ine_front_image_url?: string | null
          monthly_limit_udis?: number
          moral_estado?: string | null
          nombre_completo?: string | null
          ocr_intentos?: number
          phone_verified?: boolean
          updated_at?: string
          user_id: string
          validation_type?: string
          verificamex_curp_validated?: boolean
          verificamex_data_enc?: string | null
          verificamex_ine_validated?: boolean
          verificamex_status?: string | null
          verification_level?: number
          verified_at?: string | null
        }
        Update: {
          account_opening_fee_amount?: number
          account_opening_fee_pending?: boolean
          activated_at?: string | null
          created_at?: string
          curp_enc?: string | null
          curp_hash?: string | null
          email_verified?: boolean
          estado?: string
          id?: string
          ine_back_image_url?: string | null
          ine_front_image_url?: string | null
          monthly_limit_udis?: number
          moral_estado?: string | null
          nombre_completo?: string | null
          ocr_intentos?: number
          phone_verified?: boolean
          updated_at?: string
          user_id?: string
          validation_type?: string
          verificamex_curp_validated?: boolean
          verificamex_data_enc?: string | null
          verificamex_ine_validated?: boolean
          verificamex_status?: string | null
          verification_level?: number
          verified_at?: string | null
        }
        Relationships: []
      }
      qard_moral_solicitudes: {
        Row: {
          constancia_path: string
          created_at: string
          curp_enc: string | null
          estado: string
          id: string
          motivo_rechazo: string | null
          nombre_completo: string | null
          razon_social: string
          revisado_at: string | null
          revisado_por: string | null
          rfc: string
          suscripcion_mxn: number
          suscripcion_vence: string | null
          tipo_persona: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          constancia_path: string
          created_at?: string
          curp_enc?: string | null
          estado?: string
          id?: string
          motivo_rechazo?: string | null
          nombre_completo?: string | null
          razon_social: string
          revisado_at?: string | null
          revisado_por?: string | null
          rfc: string
          suscripcion_mxn?: number
          suscripcion_vence?: string | null
          tipo_persona?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          constancia_path?: string
          created_at?: string
          curp_enc?: string | null
          estado?: string
          id?: string
          motivo_rechazo?: string | null
          nombre_completo?: string | null
          razon_social?: string
          revisado_at?: string | null
          revisado_por?: string | null
          rfc?: string
          suscripcion_mxn?: number
          suscripcion_vence?: string | null
          tipo_persona?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      qard_movimientos: {
        Row: {
          ambito: string | null
          comercio_nombre: string | null
          comercio_user_id: string | null
          comision_mxn: number | null
          created_at: string
          descripcion: string | null
          direccion: string | null
          id: string
          metadata: Json | null
          monto_mxn: number
          neto_comercio_mxn: number | null
          saldo_despues: number
          sub_qr_id: string | null
          tipo: string
          titular_user_id: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          ambito?: string | null
          comercio_nombre?: string | null
          comercio_user_id?: string | null
          comision_mxn?: number | null
          created_at?: string
          descripcion?: string | null
          direccion?: string | null
          id?: string
          metadata?: Json | null
          monto_mxn: number
          neto_comercio_mxn?: number | null
          saldo_despues: number
          sub_qr_id?: string | null
          tipo: string
          titular_user_id: string
          wallet_id: string
        }
        Update: {
          ambito?: string | null
          comercio_nombre?: string | null
          comercio_user_id?: string | null
          comision_mxn?: number | null
          created_at?: string
          descripcion?: string | null
          direccion?: string | null
          id?: string
          metadata?: Json | null
          monto_mxn?: number
          neto_comercio_mxn?: number | null
          saldo_despues?: number
          sub_qr_id?: string | null
          tipo?: string
          titular_user_id?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qard_movimientos_sub_qr_id_fkey"
            columns: ["sub_qr_id"]
            isOneToOne: false
            referencedRelation: "qard_sub_qr"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qard_movimientos_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "qard_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      qard_movimientos_archivo: {
        Row: {
          archived_at: string
          data: NonNullable<Json>
          id: string
          movimiento_id: string | null
          original_created_at: string | null
          titular_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string
          data: NonNullable<Json>
          id?: string
          movimiento_id?: string | null
          original_created_at?: string | null
          titular_user_id?: string | null
        }
        Update: {
          archived_at?: string
          data?: NonNullable<Json>
          id?: string
          movimiento_id?: string | null
          original_created_at?: string | null
          titular_user_id?: string | null
        }
        Relationships: []
      }
      qard_negocios: {
        Row: {
          created_at: string
          id: string
          nombre: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nombre: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          nombre?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      qard_pagos_servicio: {
        Row: {
          comision_mxn: number
          created_at: string
          error_msg: string | null
          estado: string
          id: string
          idempotency_key: string
          metadata: NonNullable<Json>
          monto_mxn: number
          movimiento_id: string | null
          proveedor: string
          proveedor_transfer_id: string | null
          referencia: string
          servicio_id: string
          servicio_nombre: string
          total_mxn: number
          updated_at: string
          user_id: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          comision_mxn?: number
          created_at?: string
          error_msg?: string | null
          estado?: string
          id?: string
          idempotency_key: string
          metadata?: NonNullable<Json>
          monto_mxn: number
          movimiento_id?: string | null
          proveedor?: string
          proveedor_transfer_id?: string | null
          referencia: string
          servicio_id: string
          servicio_nombre: string
          total_mxn: number
          updated_at?: string
          user_id: string
          wallet_id: string
        }
        Update: {
          comision_mxn?: number
          created_at?: string
          error_msg?: string | null
          estado?: string
          id?: string
          idempotency_key?: string
          metadata?: NonNullable<Json>
          monto_mxn?: number
          movimiento_id?: string | null
          proveedor?: string
          proveedor_transfer_id?: string | null
          referencia?: string
          servicio_id?: string
          servicio_nombre?: string
          total_mxn?: number
          updated_at?: string
          user_id?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qard_pagos_servicio_movimiento_id_fkey"
            columns: ["movimiento_id"]
            isOneToOne: false
            referencedRelation: "qard_movimientos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qard_pagos_servicio_servicio_id_fkey"
            columns: ["servicio_id"]
            isOneToOne: false
            referencedRelation: "qard_servicios_catalogo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qard_pagos_servicio_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "qard_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      qard_refund_notifications: {
        Row: {
          attempts: number
          created_at: string
          event: string
          id: string
          last_error: string | null
          message: string
          notification_status: string
          provider_id: string | null
          recipient_id: string
          request_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          event: string
          id?: string
          last_error?: string | null
          message: string
          notification_status?: string
          provider_id?: string | null
          recipient_id: string
          request_id: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          event?: string
          id?: string
          last_error?: string | null
          message?: string
          notification_status?: string
          provider_id?: string | null
          recipient_id?: string
          request_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "qard_refund_notifications_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "qard_refund_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      qard_refund_override_log: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          original_folio: string
          reason: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          original_folio: string
          reason: string
          request_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          original_folio?: string
          reason?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qard_refund_override_log_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "qard_refund_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      qard_refund_requests: {
        Row: {
          approved_amount: number | null
          created_at: string
          decided_at: string | null
          decision_reason: string | null
          dispute_reason: string | null
          disputed_at: string | null
          expires_at: string
          id: string
          initiated_by: string
          merchant_movement_id: string
          merchant_refund_id: string | null
          merchant_user_id: string
          original_folio: string
          override_by: string | null
          override_reason: string | null
          payer_movement_id: string
          payer_refund_id: string | null
          payer_user_id: string
          reason: string
          request_key: string
          requested_amount: number
          resolved_by: string | null
          source_ambito: string
          source_sub_qr_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_amount?: number | null
          created_at?: string
          decided_at?: string | null
          decision_reason?: string | null
          dispute_reason?: string | null
          disputed_at?: string | null
          expires_at?: string
          id?: string
          initiated_by: string
          merchant_movement_id: string
          merchant_refund_id?: string | null
          merchant_user_id: string
          original_folio: string
          override_by?: string | null
          override_reason?: string | null
          payer_movement_id: string
          payer_refund_id?: string | null
          payer_user_id: string
          reason: string
          request_key: string
          requested_amount: number
          resolved_by?: string | null
          source_ambito: string
          source_sub_qr_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          approved_amount?: number | null
          created_at?: string
          decided_at?: string | null
          decision_reason?: string | null
          dispute_reason?: string | null
          disputed_at?: string | null
          expires_at?: string
          id?: string
          initiated_by?: string
          merchant_movement_id?: string
          merchant_refund_id?: string | null
          merchant_user_id?: string
          original_folio?: string
          override_by?: string | null
          override_reason?: string | null
          payer_movement_id?: string
          payer_refund_id?: string | null
          payer_user_id?: string
          reason?: string
          request_key?: string
          requested_amount?: number
          resolved_by?: string | null
          source_ambito?: string
          source_sub_qr_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      qard_reload_receipts: {
        Row: {
          amount_mxn: number
          created_at: string
          reference: string
          result: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_mxn: number
          created_at?: string
          reference: string
          result: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_mxn?: number
          created_at?: string
          reference?: string
          result?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      qard_secuencia_municipio: {
        Row: {
          ee: string
          mmm: string
          next_id: number
          pp: string
        }
        ComputedFields: never
        Insert: {
          ee: string
          mmm: string
          next_id?: number
          pp: string
        }
        Update: {
          ee?: string
          mmm?: string
          next_id?: number
          pp?: string
        }
        Relationships: []
      }
      qard_servicios_catalogo: {
        Row: {
          activo: boolean
          banco_nombre: string | null
          categoria: string
          clabe_destino: string | null
          comision_fija_mxn: number
          created_at: string
          icono: string
          id: string
          monto_max_mxn: number
          monto_min_mxn: number
          nombre: string
          orden: number
          referencia_label: string
          referencia_max_len: number
          referencia_min_len: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          banco_nombre?: string | null
          categoria?: string
          clabe_destino?: string | null
          comision_fija_mxn?: number
          created_at?: string
          icono?: string
          id?: string
          monto_max_mxn?: number
          monto_min_mxn?: number
          nombre: string
          orden?: number
          referencia_label?: string
          referencia_max_len?: number
          referencia_min_len?: number
          slug: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          banco_nombre?: string | null
          categoria?: string
          clabe_destino?: string | null
          comision_fija_mxn?: number
          created_at?: string
          icono?: string
          id?: string
          monto_max_mxn?: number
          monto_min_mxn?: number
          nombre?: string
          orden?: number
          referencia_label?: string
          referencia_max_len?: number
          referencia_min_len?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      qard_sub_qr: {
        Row: {
          alias: string
          created_at: string
          curp_enc: string | null
          curp_hash: string | null
          curp_verificada: boolean
          cvv: string
          cvv_dinamico: string | null
          cvv_updated_at: string
          estado: string
          fecha_vencimiento: string
          horario_fin: string | null
          horario_inicio: string | null
          id: string
          limite_por_transaccion: number | null
          nombre_completo: string | null
          qard_number: string
          saldo_mxn: number
          sub_index: number
          tipo: string
          titular_user_id: string
          updated_at: string
          verificacion_costo: number
          verificada_at: string | null
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          alias?: string
          created_at?: string
          curp_enc?: string | null
          curp_hash?: string | null
          curp_verificada?: boolean
          cvv?: string
          cvv_dinamico?: string | null
          cvv_updated_at?: string
          estado?: string
          fecha_vencimiento?: string
          horario_fin?: string | null
          horario_inicio?: string | null
          id?: string
          limite_por_transaccion?: number | null
          nombre_completo?: string | null
          qard_number: string
          saldo_mxn?: number
          sub_index: number
          tipo?: string
          titular_user_id: string
          updated_at?: string
          verificacion_costo?: number
          verificada_at?: string | null
          wallet_id: string
        }
        Update: {
          alias?: string
          created_at?: string
          curp_enc?: string | null
          curp_hash?: string | null
          curp_verificada?: boolean
          cvv?: string
          cvv_dinamico?: string | null
          cvv_updated_at?: string
          estado?: string
          fecha_vencimiento?: string
          horario_fin?: string | null
          horario_inicio?: string | null
          id?: string
          limite_por_transaccion?: number | null
          nombre_completo?: string | null
          qard_number?: string
          saldo_mxn?: number
          sub_index?: number
          tipo?: string
          titular_user_id?: string
          updated_at?: string
          verificacion_costo?: number
          verificada_at?: string | null
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qard_sub_qr_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "qard_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      qard_tcb_cadena: {
        Row: {
          created_at: string
          hash: string
          movimiento_id: string
          prev_hash: string
          seq: number
          titular_user_id: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hash: string
          movimiento_id: string
          prev_hash: string
          seq?: number
          titular_user_id: string
          wallet_id: string
        }
        Update: {
          created_at?: string
          hash?: string
          movimiento_id?: string
          prev_hash?: string
          seq?: number
          titular_user_id?: string
          wallet_id?: string
        }
        Relationships: []
      }
      qard_verification_results: {
        Row: {
          created_at: string
          id: string
          input_hash: string
          kind: string
          response_enc: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          input_hash: string
          kind: string
          response_enc: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          input_hash?: string
          kind?: string
          response_enc?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      qard_viajes_pasajero: {
        Row: {
          bajada_at: string | null
          bajada_geocerca_id: string | null
          bajada_lat: number | null
          bajada_lng: number | null
          chofer_id: string | null
          created_at: string
          estado: string
          id: string
          monto_cobrado_mxn: number | null
          numero_bajada: number | null
          numero_subida: number | null
          pagado_mxn: number
          producto_id: string
          qard_number: string
          retirado_at: string | null
          retiro_referencia: string | null
          subida_at: string
          subida_geocerca_id: string | null
          subida_lat: number | null
          subida_lng: number | null
          unidad_id: string | null
          updated_at: string
          viaje_id: string
        }
        ComputedFields: never
        Insert: {
          bajada_at?: string | null
          bajada_geocerca_id?: string | null
          bajada_lat?: number | null
          bajada_lng?: number | null
          chofer_id?: string | null
          created_at?: string
          estado?: string
          id?: string
          monto_cobrado_mxn?: number | null
          numero_bajada?: number | null
          numero_subida?: number | null
          pagado_mxn?: number
          producto_id: string
          qard_number: string
          retirado_at?: string | null
          retiro_referencia?: string | null
          subida_at?: string
          subida_geocerca_id?: string | null
          subida_lat?: number | null
          subida_lng?: number | null
          unidad_id?: string | null
          updated_at?: string
          viaje_id: string
        }
        Update: {
          bajada_at?: string | null
          bajada_geocerca_id?: string | null
          bajada_lat?: number | null
          bajada_lng?: number | null
          chofer_id?: string | null
          created_at?: string
          estado?: string
          id?: string
          monto_cobrado_mxn?: number | null
          numero_bajada?: number | null
          numero_subida?: number | null
          pagado_mxn?: number
          producto_id?: string
          qard_number?: string
          retirado_at?: string | null
          retiro_referencia?: string | null
          subida_at?: string
          subida_geocerca_id?: string | null
          subida_lat?: number | null
          subida_lng?: number | null
          unidad_id?: string | null
          updated_at?: string
          viaje_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qard_viajes_pasajero_viaje_id_fkey"
            columns: ["viaje_id"]
            isOneToOne: false
            referencedRelation: "viajes_realizados"
            referencedColumns: ["id"]
          },
        ]
      }
      qard_wallets: {
        Row: {
          created_at: string
          cvv_dinamico: string | null
          estado: string
          id: string
          saldo_comercio_mxn: number
          saldo_mxn: number
          telefono_lock: string | null
          titular_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cvv_dinamico?: string | null
          estado?: string
          id?: string
          saldo_comercio_mxn?: number
          saldo_mxn?: number
          telefono_lock?: string | null
          titular_user_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cvv_dinamico?: string | null
          estado?: string
          id?: string
          saldo_comercio_mxn?: number
          saldo_mxn?: number
          telefono_lock?: string | null
          titular_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      qr_empleados: {
        Row: {
          created_at: string
          empleado_id: string
          empresa_id: string
          fecha_vigencia_fin: string | null
          fecha_vigencia_inicio: string
          id: string
          qr_tipo: string
          status: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          empleado_id: string
          empresa_id: string
          fecha_vigencia_fin?: string | null
          fecha_vigencia_inicio?: string
          id?: string
          qr_tipo?: string
          status?: string
          token?: string
        }
        Update: {
          created_at?: string
          empleado_id?: string
          empresa_id?: string
          fecha_vigencia_fin?: string | null
          fecha_vigencia_inicio?: string
          id?: string
          qr_tipo?: string
          status?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "qr_empleados_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados_empresa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qr_empleados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas_transporte"
            referencedColumns: ["id"]
          },
        ]
      }
      qr_tickets: {
        Row: {
          amount: number
          chofer_id: string | null
          created_at: string
          device_id: string | null
          dispositivo_uso: string | null
          generated_at: string
          id: string
          is_transferred: boolean
          latitud_validacion: number | null
          longitud_validacion: number | null
          metadata: Json | null
          qr_scope: string
          ruta_uso_id: string | null
          status: string
          stripe_cuota_fija_unitario: number | null
          stripe_fee_unitario: number | null
          ticket_type: string
          token: string
          transfer_expires_at: string | null
          transfer_returned_at: string | null
          transferred_to: string | null
          unidad_uso_id: string | null
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          chofer_id?: string | null
          created_at?: string
          device_id?: string | null
          dispositivo_uso?: string | null
          generated_at?: string
          id?: string
          is_transferred?: boolean
          latitud_validacion?: number | null
          longitud_validacion?: number | null
          metadata?: Json | null
          qr_scope?: string
          ruta_uso_id?: string | null
          status?: string
          stripe_cuota_fija_unitario?: number | null
          stripe_fee_unitario?: number | null
          ticket_type?: string
          token?: string
          transfer_expires_at?: string | null
          transfer_returned_at?: string | null
          transferred_to?: string | null
          unidad_uso_id?: string | null
          used_at?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          chofer_id?: string | null
          created_at?: string
          device_id?: string | null
          dispositivo_uso?: string | null
          generated_at?: string
          id?: string
          is_transferred?: boolean
          latitud_validacion?: number | null
          longitud_validacion?: number | null
          metadata?: Json | null
          qr_scope?: string
          ruta_uso_id?: string | null
          status?: string
          stripe_cuota_fija_unitario?: number | null
          stripe_fee_unitario?: number | null
          ticket_type?: string
          token?: string
          transfer_expires_at?: string | null
          transfer_returned_at?: string | null
          transferred_to?: string | null
          unidad_uso_id?: string | null
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rate_limit_hits: {
        Row: {
          accion: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accion: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          accion?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      recursos_contrato: {
        Row: {
          aprobado_por: string | null
          contrato_id: string
          created_at: string
          detalle: string | null
          estado: string
          id: string
          nombre_recurso: string
          recurso_id: string
          solicitado_por: string
          tipo_recurso: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aprobado_por?: string | null
          contrato_id: string
          created_at?: string
          detalle?: string | null
          estado?: string
          id?: string
          nombre_recurso: string
          recurso_id: string
          solicitado_por: string
          tipo_recurso: string
          updated_at?: string
        }
        Update: {
          aprobado_por?: string | null
          contrato_id?: string
          created_at?: string
          detalle?: string | null
          estado?: string
          id?: string
          nombre_recurso?: string
          recurso_id?: string
          solicitado_por?: string
          tipo_recurso?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recursos_contrato_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos_transporte"
            referencedColumns: ["id"]
          },
        ]
      }
      rescate_intentos: {
        Row: {
          accion: string
          creado_en: string
          id: string
          ip: string | null
          resultado: string
          telefono: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accion: string
          creado_en?: string
          id?: string
          ip?: string | null
          resultado: string
          telefono?: string | null
          user_id?: string | null
        }
        Update: {
          accion?: string
          creado_en?: string
          id?: string
          ip?: string | null
          resultado?: string
          telefono?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      road_closures: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_active: boolean
          name: string
          polyline: NonNullable<Json>
          reason: string | null
          reopen_estimated_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_active?: boolean
          name: string
          polyline: NonNullable<Json>
          reason?: string | null
          reopen_estimated_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          name?: string
          polyline?: NonNullable<Json>
          reason?: string | null
          reopen_estimated_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      route_paradas: {
        Row: {
          created_at: string
          id: string
          lat: number
          lng: number
          nombre: string
          orden: number
          producto_id: string
          radio_m: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lat: number
          lng: number
          nombre: string
          orden: number
          producto_id: string
          radio_m?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          lat?: number
          lng?: number
          nombre?: string
          orden?: number
          producto_id?: string
          radio_m?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "route_paradas_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      route_passenger_access: {
        Row: {
          claimed_at: string
          id: string
          producto_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          id?: string
          producto_id: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          id?: string
          producto_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "route_passenger_access_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      route_tarifas: {
        Row: {
          created_at: string
          id: string
          parada_bajada_id: string
          parada_subida_id: string
          precio_mxn: number
          producto_id: string
          sentido: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          parada_bajada_id: string
          parada_subida_id: string
          precio_mxn?: number
          producto_id: string
          sentido: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          parada_bajada_id?: string
          parada_subida_id?: string
          precio_mxn?: number
          producto_id?: string
          sentido?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "route_tarifas_parada_bajada_id_fkey"
            columns: ["parada_bajada_id"]
            isOneToOne: false
            referencedRelation: "route_paradas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_tarifas_parada_subida_id_fkey"
            columns: ["parada_subida_id"]
            isOneToOne: false
            referencedRelation: "route_paradas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_tarifas_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      ruta_geocercas_cobro: {
        Row: {
          created_at: string
          id: string
          lat: number
          lng: number
          nombre: string
          orden: number
          producto_id: string
          radio_m: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lat: number
          lng: number
          nombre: string
          orden?: number
          producto_id: string
          radio_m?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          lat?: number
          lng?: number
          nombre?: string
          orden?: number
          producto_id?: string
          radio_m?: number
          updated_at?: string
        }
        Relationships: []
      }
      ruta_invitaciones: {
        Row: {
          accepted_at: string | null
          created_at: string | null
          id: string
          is_accepted: boolean | null
          producto_id: string
          telefono_invitado: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string | null
          id?: string
          is_accepted?: boolean | null
          producto_id: string
          telefono_invitado: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string | null
          id?: string
          is_accepted?: boolean | null
          producto_id?: string
          telefono_invitado?: string
        }
        Relationships: [
          {
            foreignKeyName: "ruta_invitaciones_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      ruta_maestra_solicitudes: {
        Row: {
          admin_motivo_rechazo: string | null
          admin_resuelto_at: string | null
          admin_user_id: string | null
          created_at: string
          estado: Database["public"]["Enums"]["ruta_solicitud_estado"]
          id: string
          motivo: string
          permiso_expira_at: string | null
          propuesta: NonNullable<Json>
          ruta_maestra_id: string
          solicitante_nombre: string | null
          solicitante_proveedor_id: string | null
          solicitante_qard: string | null
          solicitante_telefono: string | null
          solicitante_user_id: string
          tipo_cambio: Database["public"]["Enums"]["ruta_solicitud_tipo"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_motivo_rechazo?: string | null
          admin_resuelto_at?: string | null
          admin_user_id?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["ruta_solicitud_estado"]
          id?: string
          motivo: string
          permiso_expira_at?: string | null
          propuesta?: NonNullable<Json>
          ruta_maestra_id: string
          solicitante_nombre?: string | null
          solicitante_proveedor_id?: string | null
          solicitante_qard?: string | null
          solicitante_telefono?: string | null
          solicitante_user_id: string
          tipo_cambio: Database["public"]["Enums"]["ruta_solicitud_tipo"]
          updated_at?: string
        }
        Update: {
          admin_motivo_rechazo?: string | null
          admin_resuelto_at?: string | null
          admin_user_id?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["ruta_solicitud_estado"]
          id?: string
          motivo?: string
          permiso_expira_at?: string | null
          propuesta?: NonNullable<Json>
          ruta_maestra_id?: string
          solicitante_nombre?: string | null
          solicitante_proveedor_id?: string | null
          solicitante_qard?: string | null
          solicitante_telefono?: string | null
          solicitante_user_id?: string
          tipo_cambio?: Database["public"]["Enums"]["ruta_solicitud_tipo"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ruta_maestra_solicitudes_ruta_maestra_id_fkey"
            columns: ["ruta_maestra_id"]
            isOneToOne: false
            referencedRelation: "rutas_foraneas_maestras"
            referencedColumns: ["id"]
          },
        ]
      }
      ruta_tarifas_tramo: {
        Row: {
          created_at: string
          desde_geocerca_id: string
          hasta_geocerca_id: string
          id: string
          precio_mxn: number
          producto_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          desde_geocerca_id: string
          hasta_geocerca_id: string
          id?: string
          precio_mxn?: number
          producto_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          desde_geocerca_id?: string
          hasta_geocerca_id?: string
          id?: string
          precio_mxn?: number
          producto_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ruta_tarifas_tramo_desde_geocerca_id_fkey"
            columns: ["desde_geocerca_id"]
            isOneToOne: false
            referencedRelation: "ruta_geocercas_cobro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ruta_tarifas_tramo_hasta_geocerca_id_fkey"
            columns: ["hasta_geocerca_id"]
            isOneToOne: false
            referencedRelation: "ruta_geocercas_cobro"
            referencedColumns: ["id"]
          },
        ]
      }
      rutas_catalogo: {
        Row: {
          ciudad: string | null
          created_at: string
          descripcion: string | null
          estado: string | null
          geojson_file: string | null
          id: string
          is_active: boolean | null
          linea_numero: number | null
          nombre: string
          nombre_ruta: string | null
          pais: string | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ciudad?: string | null
          created_at?: string
          descripcion?: string | null
          estado?: string | null
          geojson_file?: string | null
          id?: string
          is_active?: boolean | null
          linea_numero?: number | null
          nombre: string
          nombre_ruta?: string | null
          pais?: string | null
          tipo: string
          updated_at?: string
        }
        Update: {
          ciudad?: string | null
          created_at?: string
          descripcion?: string | null
          estado?: string | null
          geojson_file?: string | null
          id?: string
          is_active?: boolean | null
          linea_numero?: number | null
          nombre?: string
          nombre_ruta?: string | null
          pais?: string | null
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      rutas_foraneas_maestras: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by_proveedor_id: string | null
          created_by_user_id: string
          estado: string
          id: string
          last_edited_at: string | null
          last_edited_by_user_id: string | null
          nombre: string
          nombre_normalizado: string
          rechazo_motivo: string | null
          route_destination_lat: number | null
          route_destination_lng: number | null
          route_geofence_radius_m: number
          route_geojson: NonNullable<Json>
          route_origin_lat: number | null
          route_origin_lng: number | null
          tiene_cambio_pendiente: boolean
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by_proveedor_id?: string | null
          created_by_user_id: string
          estado?: string
          id?: string
          last_edited_at?: string | null
          last_edited_by_user_id?: string | null
          nombre: string
          nombre_normalizado: string
          rechazo_motivo?: string | null
          route_destination_lat?: number | null
          route_destination_lng?: number | null
          route_geofence_radius_m?: number
          route_geojson: NonNullable<Json>
          route_origin_lat?: number | null
          route_origin_lng?: number | null
          tiene_cambio_pendiente?: boolean
          tipo?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by_proveedor_id?: string | null
          created_by_user_id?: string
          estado?: string
          id?: string
          last_edited_at?: string | null
          last_edited_by_user_id?: string | null
          nombre?: string
          nombre_normalizado?: string
          rechazo_motivo?: string | null
          route_destination_lat?: number | null
          route_destination_lng?: number | null
          route_geofence_radius_m?: number
          route_geojson?: NonNullable<Json>
          route_origin_lat?: number | null
          route_origin_lng?: number | null
          tiene_cambio_pendiente?: boolean
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      sos_alerts: {
        Row: {
          cancelled_at: string | null
          created_at: string
          expires_at: string
          id: string
          latitude: number | null
          longitude: number | null
          resolved_at: string | null
          share_token: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          resolved_at?: string | null
          share_token?: string
          status?: string
          user_id: string
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          resolved_at?: string | null
          share_token?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sub_qr_saldo: {
        Row: {
          alias: string
          cancelado_at: string | null
          categoria: string
          created_at: string
          estado: string
          expendio_id: string | null
          folio_corto: string
          id: string
          motivo_cancelacion: string | null
          saldo_mxn: number
          tipo_emisor: string
          titular_user_id: string
          token: string
          total_gastado: number
          ultima_ruta_producto_id: string | null
          ultimo_uso_at: string | null
          updated_at: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          alias: string
          cancelado_at?: string | null
          categoria?: string
          created_at?: string
          estado?: string
          expendio_id?: string | null
          folio_corto: string
          id?: string
          motivo_cancelacion?: string | null
          saldo_mxn?: number
          tipo_emisor?: string
          titular_user_id: string
          token: string
          total_gastado?: number
          ultima_ruta_producto_id?: string | null
          ultimo_uso_at?: string | null
          updated_at?: string
          wallet_id: string
        }
        Update: {
          alias?: string
          cancelado_at?: string | null
          categoria?: string
          created_at?: string
          estado?: string
          expendio_id?: string | null
          folio_corto?: string
          id?: string
          motivo_cancelacion?: string | null
          saldo_mxn?: number
          tipo_emisor?: string
          titular_user_id?: string
          token?: string
          total_gastado?: number
          ultima_ruta_producto_id?: string | null
          ultimo_uso_at?: string | null
          updated_at?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sub_qr_saldo_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets_qr"
            referencedColumns: ["id"]
          },
        ]
      }
      subdivisiones_nivel1: {
        Row: {
          codigo: string | null
          created_at: string | null
          cve_estado: string | null
          id: string
          is_active: boolean | null
          nombre: string
          pais_id: string
          slug: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          codigo?: string | null
          created_at?: string | null
          cve_estado?: string | null
          id?: string
          is_active?: boolean | null
          nombre: string
          pais_id: string
          slug: string
          tipo?: string
        }
        Update: {
          codigo?: string | null
          created_at?: string | null
          cve_estado?: string | null
          id?: string
          is_active?: boolean | null
          nombre?: string
          pais_id?: string
          slug?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "subdivisiones_nivel1_pais_id_fkey"
            columns: ["pais_id"]
            isOneToOne: false
            referencedRelation: "paises"
            referencedColumns: ["id"]
          },
        ]
      }
      subdivisiones_nivel2: {
        Row: {
          codigo_postal: string | null
          created_at: string | null
          cve_municipio: string | null
          id: string
          is_active: boolean | null
          latitud: number | null
          longitud: number | null
          nivel1_id: string
          nombre: string
          poblacion: number | null
          slug: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          codigo_postal?: string | null
          created_at?: string | null
          cve_municipio?: string | null
          id?: string
          is_active?: boolean | null
          latitud?: number | null
          longitud?: number | null
          nivel1_id: string
          nombre: string
          poblacion?: number | null
          slug: string
          tipo?: string
        }
        Update: {
          codigo_postal?: string | null
          created_at?: string | null
          cve_municipio?: string | null
          id?: string
          is_active?: boolean | null
          latitud?: number | null
          longitud?: number | null
          nivel1_id?: string
          nombre?: string
          poblacion?: number | null
          slug?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "subdivisiones_nivel2_nivel1_id_fkey"
            columns: ["nivel1_id"]
            isOneToOne: false
            referencedRelation: "subdivisiones_nivel1"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          amount: number
          created_at: string
          currency: string | null
          end_date: string | null
          id: string
          payment_method: string | null
          profile_id: string
          start_date: string | null
          status: Database["public"]["Enums"]["subscription_status"] | null
          stripe_subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          currency?: string | null
          end_date?: string | null
          id?: string
          payment_method?: string | null
          profile_id: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["subscription_status"] | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string | null
          end_date?: string | null
          id?: string
          payment_method?: string | null
          profile_id?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["subscription_status"] | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      taxi_requests: {
        Row: {
          accepted_at: string | null
          cancelled_at: string | null
          completed_at: string | null
          created_at: string
          destination_address: string | null
          destination_lat: number
          destination_lng: number
          distance_km: number
          driver_id: string
          driver_start_lat: number | null
          driver_start_lng: number | null
          id: string
          passenger_id: string
          pickup_address: string | null
          pickup_lat: number
          pickup_lng: number
          status: string
          tarifa_km: number
          total_fare: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          destination_address?: string | null
          destination_lat: number
          destination_lng: number
          distance_km: number
          driver_id: string
          driver_start_lat?: number | null
          driver_start_lng?: number | null
          id?: string
          passenger_id: string
          pickup_address?: string | null
          pickup_lat: number
          pickup_lng: number
          status?: string
          tarifa_km: number
          total_fare: number
        }
        Update: {
          accepted_at?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          destination_address?: string | null
          destination_lat?: number
          destination_lng?: number
          distance_km?: number
          driver_id?: string
          driver_start_lat?: number | null
          driver_start_lng?: number | null
          id?: string
          passenger_id?: string
          pickup_address?: string | null
          pickup_lat?: number
          pickup_lng?: number
          status?: string
          tarifa_km?: number
          total_fare?: number
        }
        Relationships: []
      }
      terminal_agent_requests: {
        Row: {
          biometric_status: string
          business_name: string
          created_at: string
          curp_document: string | null
          curp_status: string
          efirma_nombre: string | null
          efirma_rfc: string | null
          efirma_validada: boolean
          efirma_vence: string | null
          empresa_validada: boolean
          id: string
          ine_back_document: string | null
          ine_front_document: string | null
          razon_social: string | null
          representante_nombre: string | null
          review_note: string | null
          rfc_document: string
          rfc_status: string
          status: string
          tipo_persona: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          biometric_status?: string
          business_name: string
          created_at?: string
          curp_document?: string | null
          curp_status?: string
          efirma_nombre?: string | null
          efirma_rfc?: string | null
          efirma_validada?: boolean
          efirma_vence?: string | null
          empresa_validada?: boolean
          id?: string
          ine_back_document?: string | null
          ine_front_document?: string | null
          razon_social?: string | null
          representante_nombre?: string | null
          review_note?: string | null
          rfc_document: string
          rfc_status?: string
          status?: string
          tipo_persona?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          biometric_status?: string
          business_name?: string
          created_at?: string
          curp_document?: string | null
          curp_status?: string
          efirma_nombre?: string | null
          efirma_rfc?: string | null
          efirma_validada?: boolean
          efirma_vence?: string | null
          empresa_validada?: boolean
          id?: string
          ine_back_document?: string | null
          ine_front_document?: string | null
          razon_social?: string | null
          representante_nombre?: string | null
          review_note?: string | null
          rfc_document?: string
          rfc_status?: string
          status?: string
          tipo_persona?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      terminal_catalog: {
        Row: {
          code: string
          created_at: string
          name: string
          operational: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          name: string
          operational?: boolean
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          name?: string
          operational?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      terminal_chofer_pausas: {
        Row: {
          chofer_id: string
          created_at: string
          ended_at: string | null
          id: string
          jornada_date: string
          owner_id: string
          reason: string
          session_id: string
          started_at: string
          updated_at: string
          viaje_id: string | null
        }
        ComputedFields: never
        Insert: {
          chofer_id: string
          created_at?: string
          ended_at?: string | null
          id?: string
          jornada_date?: string
          owner_id: string
          reason: string
          session_id: string
          started_at?: string
          updated_at?: string
          viaje_id?: string | null
        }
        Update: {
          chofer_id?: string
          created_at?: string
          ended_at?: string | null
          id?: string
          jornada_date?: string
          owner_id?: string
          reason?: string
          session_id?: string
          started_at?: string
          updated_at?: string
          viaje_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "terminal_chofer_pausas_chofer_id_fkey"
            columns: ["chofer_id"]
            isOneToOne: false
            referencedRelation: "choferes_empresa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terminal_chofer_pausas_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "terminal_chofer_sesiones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terminal_chofer_pausas_viaje_id_fkey"
            columns: ["viaje_id"]
            isOneToOne: false
            referencedRelation: "viajes_realizados"
            referencedColumns: ["id"]
          },
        ]
      }
      terminal_chofer_reportes: {
        Row: {
          created_at: string
          id: string
          jornada_date: string
          notification_status: string
          owner_id: string
          report: NonNullable<Json>
          session_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          jornada_date: string
          notification_status?: string
          owner_id: string
          report: NonNullable<Json>
          session_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          jornada_date?: string
          notification_status?: string
          owner_id?: string
          report?: NonNullable<Json>
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "terminal_chofer_reportes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "terminal_chofer_sesiones"
            referencedColumns: ["id"]
          },
        ]
      }
      terminal_chofer_sesiones: {
        Row: {
          chofer_id: string
          created_at: string
          direccion: string
          end_reason: string | null
          ended_at: string | null
          id: string
          jornada_date: string
          owner_id: string
          producto_id: string
          started_at: string
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chofer_id: string
          created_at?: string
          direccion: string
          end_reason?: string | null
          ended_at?: string | null
          id?: string
          jornada_date?: string
          owner_id: string
          producto_id: string
          started_at?: string
          unidad_id: string
          updated_at?: string
        }
        Update: {
          chofer_id?: string
          created_at?: string
          direccion?: string
          end_reason?: string | null
          ended_at?: string | null
          id?: string
          jornada_date?: string
          owner_id?: string
          producto_id?: string
          started_at?: string
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "terminal_chofer_sesiones_chofer_id_fkey"
            columns: ["chofer_id"]
            isOneToOne: false
            referencedRelation: "choferes_empresa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terminal_chofer_sesiones_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terminal_chofer_sesiones_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidades_empresa"
            referencedColumns: ["id"]
          },
        ]
      }
      terminal_invites: {
        Row: {
          accepted_at: string | null
          active: boolean
          created_at: string
          id: string
          invited_user_id: string | null
          merchant_user_id: string
          negocio_id: string | null
          phone: string
          status: string
          terminal_code: string
          terminal_name: string | null
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          active?: boolean
          created_at?: string
          id?: string
          invited_user_id?: string | null
          merchant_user_id: string
          negocio_id?: string | null
          phone: string
          status?: string
          terminal_code: string
          terminal_name?: string | null
          token?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          active?: boolean
          created_at?: string
          id?: string
          invited_user_id?: string | null
          merchant_user_id?: string
          negocio_id?: string | null
          phone?: string
          status?: string
          terminal_code?: string
          terminal_name?: string | null
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "terminal_invites_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "qard_negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terminal_invites_terminal_code_fkey"
            columns: ["terminal_code"]
            isOneToOne: false
            referencedRelation: "terminal_catalog"
            referencedColumns: ["code"]
          },
        ]
      }
      terminal_operations: {
        Row: {
          amount_mxn: number
          created_at: string
          id: string
          merchant_commission_mxn: number
          merchant_user_id: string
          negocio_id: string | null
          opening_fee_mxn: number
          platform_commission_mxn: number
          request_key: string
          result: NonNullable<Json>
          target_user_id: string
          terminal_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_mxn: number
          created_at?: string
          id?: string
          merchant_commission_mxn?: number
          merchant_user_id: string
          negocio_id?: string | null
          opening_fee_mxn?: number
          platform_commission_mxn?: number
          request_key: string
          result: NonNullable<Json>
          target_user_id: string
          terminal_code: string
          updated_at?: string
        }
        Update: {
          amount_mxn?: number
          created_at?: string
          id?: string
          merchant_commission_mxn?: number
          merchant_user_id?: string
          negocio_id?: string | null
          opening_fee_mxn?: number
          platform_commission_mxn?: number
          request_key?: string
          result?: NonNullable<Json>
          target_user_id?: string
          terminal_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "terminal_operations_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "qard_negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      terminal_permissions: {
        Row: {
          accepted_at: string | null
          active: boolean
          created_at: string
          id: string
          invited_by: string
          negocio_id: string | null
          status: string
          terminal_code: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          active?: boolean
          created_at?: string
          id?: string
          invited_by: string
          negocio_id?: string | null
          status?: string
          terminal_code: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          active?: boolean
          created_at?: string
          id?: string
          invited_by?: string
          negocio_id?: string | null
          status?: string
          terminal_code?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "terminal_permissions_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "qard_negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terminal_permissions_terminal_code_fkey"
            columns: ["terminal_code"]
            isOneToOne: false
            referencedRelation: "terminal_catalog"
            referencedColumns: ["code"]
          },
        ]
      }
      tracking_devices: {
        Row: {
          accepted: boolean | null
          device_name: string | null
          group_id: string
          id: string
          is_active: boolean | null
          last_updated: string | null
          latitude: number | null
          longitude: number | null
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          accepted?: boolean | null
          device_name?: string | null
          group_id: string
          id?: string
          is_active?: boolean | null
          last_updated?: string | null
          latitude?: number | null
          longitude?: number | null
          profile_id: string
        }
        Update: {
          accepted?: boolean | null
          device_name?: string | null
          group_id?: string
          id?: string
          is_active?: boolean | null
          last_updated?: string | null
          latitude?: number | null
          longitude?: number | null
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tracking_devices_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "tracking_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tracking_devices_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tracking_group_members: {
        Row: {
          group_id: string
          id: string
          is_owner: boolean | null
          joined_at: string
          nickname: string
          phone_number: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          id?: string
          is_owner?: boolean | null
          joined_at?: string
          nickname: string
          phone_number?: string | null
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          is_owner?: boolean | null
          joined_at?: string
          nickname?: string
          phone_number?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tracking_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "tracking_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      tracking_groups: {
        Row: {
          created_at: string
          id: string
          max_devices: number | null
          name: string
          owner_id: string
          subscription_end: string | null
          subscription_status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          max_devices?: number | null
          name: string
          owner_id: string
          subscription_end?: string | null
          subscription_status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          max_devices?: number | null
          name?: string
          owner_id?: string
          subscription_end?: string | null
          subscription_status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      tracking_invitations: {
        Row: {
          created_at: string | null
          expires_at: string | null
          group_id: string
          id: string
          invite_token: string | null
          invited_by: string
          nickname: string
          phone_number: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          group_id: string
          id?: string
          invite_token?: string | null
          invited_by: string
          nickname: string
          phone_number?: string | null
          status?: string | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          group_id?: string
          id?: string
          invite_token?: string | null
          invited_by?: string
          nickname?: string
          phone_number?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tracking_invitations_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "tracking_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      tracking_member_locations: {
        Row: {
          group_id: string
          id: string
          latitude: number
          longitude: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          id?: string
          latitude: number
          longitude: number
          updated_at?: string
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          latitude?: number
          longitude?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tracking_member_locations_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "tracking_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      transacciones_boletos: {
        Row: {
          cantidad_boletos: number
          created_at: string
          descripcion: string | null
          estado: string
          id: string
          metadata: Json | null
          monto_total: number
          qr_ticket_id: string | null
          stripe_fee: number | null
          stripe_payment_id: string | null
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cantidad_boletos: number
          created_at?: string
          descripcion?: string | null
          estado?: string
          id?: string
          metadata?: Json | null
          monto_total: number
          qr_ticket_id?: string | null
          stripe_fee?: number | null
          stripe_payment_id?: string | null
          tipo: string
          user_id: string
        }
        Update: {
          cantidad_boletos?: number
          created_at?: string
          descripcion?: string | null
          estado?: string
          id?: string
          metadata?: Json | null
          monto_total?: number
          qr_ticket_id?: string | null
          stripe_fee?: number | null
          stripe_payment_id?: string | null
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transacciones_boletos_qr_ticket_id_fkey"
            columns: ["qr_ticket_id"]
            isOneToOne: false
            referencedRelation: "qr_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      trazabilidad_puntos: {
        Row: {
          created_at: string
          id: string
          lat: number
          lng: number
          lugar: string | null
          ocurrido_en: string
          receptor_id: string | null
          receptor_nombre: string | null
          sub_qr_id: string | null
          tipo_evento: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lat: number
          lng: number
          lugar?: string | null
          ocurrido_en?: string
          receptor_id?: string | null
          receptor_nombre?: string | null
          sub_qr_id?: string | null
          tipo_evento?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lat?: number
          lng?: number
          lugar?: string | null
          ocurrido_en?: string
          receptor_id?: string | null
          receptor_nombre?: string | null
          sub_qr_id?: string | null
          tipo_evento?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trazabilidad_puntos_sub_qr_id_fkey"
            columns: ["sub_qr_id"]
            isOneToOne: false
            referencedRelation: "qard_sub_qr"
            referencedColumns: ["id"]
          },
        ]
      }
      trusted_devices: {
        Row: {
          created_at: string
          device_fingerprint: string
          device_name: string | null
          device_type: string
          id: string
          is_active: boolean
          last_ip: string | null
          last_seen_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_fingerprint: string
          device_name?: string | null
          device_type?: string
          id?: string
          is_active?: boolean
          last_ip?: string | null
          last_seen_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_fingerprint?: string
          device_name?: string | null
          device_type?: string
          id?: string
          is_active?: boolean
          last_ip?: string | null
          last_seen_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      unidad_geocercas_cobro: {
        Row: {
          created_at: string
          id: string
          lat: number
          lng: number
          nombre: string
          orden: number
          precio_mxn: number
          producto_id: string | null
          radio_m: number
          sentido: string
          unidad_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lat: number
          lng: number
          nombre?: string
          orden?: number
          precio_mxn?: number
          producto_id?: string | null
          radio_m?: number
          sentido: string
          unidad_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          lat?: number
          lng?: number
          nombre?: string
          orden?: number
          precio_mxn?: number
          producto_id?: string | null
          radio_m?: number
          sentido?: string
          unidad_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unidad_geocercas_cobro_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unidad_geocercas_cobro_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidades_empresa"
            referencedColumns: ["id"]
          },
        ]
      }
      unidad_viaje_waypoints: {
        Row: {
          created_at: string
          id: string
          label: string
          lat: number
          lng: number
          orden: number
          radio_m: number
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string
          lat: number
          lng: number
          orden: number
          radio_m?: number
          unidad_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          lat?: number
          lng?: number
          orden?: number
          radio_m?: number
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unidad_viaje_waypoints_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidades_empresa"
            referencedColumns: ["id"]
          },
        ]
      }
      unidades_empresa: {
        Row: {
          anio: number | null
          capacidad_pasajeros: number
          cobro_tipo: string | null
          conteo_subscription_end: string | null
          conteo_subscription_id: string | null
          conteo_subscription_status: string | null
          created_at: string
          descripcion: string | null
          esp32_configurado: boolean
          esp32_last_seen: string | null
          esp32_mac: string | null
          fecha_migracion_pi: string | null
          geofence_radius_m: number | null
          id: string
          is_active: boolean | null
          is_verified: boolean | null
          linea: string | null
          marca: string | null
          modelo: string | null
          nombre: string
          numero_economico: string | null
          pi_last_seen: string | null
          placas: string | null
          proveedor_id: string
          punto_a_lat: number | null
          punto_a_lng: number | null
          punto_b_lat: number | null
          punto_b_lng: number | null
          raspberry_pi_id: string | null
          transport_type: string | null
          updated_at: string
          usa_raspberry: boolean
          usa_telefono: boolean
          viaje_tipo: string
        }
        ComputedFields: never
        Insert: {
          anio?: number | null
          capacidad_pasajeros?: number
          cobro_tipo?: string | null
          conteo_subscription_end?: string | null
          conteo_subscription_id?: string | null
          conteo_subscription_status?: string | null
          created_at?: string
          descripcion?: string | null
          esp32_configurado?: boolean
          esp32_last_seen?: string | null
          esp32_mac?: string | null
          fecha_migracion_pi?: string | null
          geofence_radius_m?: number | null
          id?: string
          is_active?: boolean | null
          is_verified?: boolean | null
          linea?: string | null
          marca?: string | null
          modelo?: string | null
          nombre: string
          numero_economico?: string | null
          pi_last_seen?: string | null
          placas?: string | null
          proveedor_id: string
          punto_a_lat?: number | null
          punto_a_lng?: number | null
          punto_b_lat?: number | null
          punto_b_lng?: number | null
          raspberry_pi_id?: string | null
          transport_type?: string | null
          updated_at?: string
          usa_raspberry?: boolean
          usa_telefono?: boolean
          viaje_tipo?: string
        }
        Update: {
          anio?: number | null
          capacidad_pasajeros?: number
          cobro_tipo?: string | null
          conteo_subscription_end?: string | null
          conteo_subscription_id?: string | null
          conteo_subscription_status?: string | null
          created_at?: string
          descripcion?: string | null
          esp32_configurado?: boolean
          esp32_last_seen?: string | null
          esp32_mac?: string | null
          fecha_migracion_pi?: string | null
          geofence_radius_m?: number | null
          id?: string
          is_active?: boolean | null
          is_verified?: boolean | null
          linea?: string | null
          marca?: string | null
          modelo?: string | null
          nombre?: string
          numero_economico?: string | null
          pi_last_seen?: string | null
          placas?: string | null
          proveedor_id?: string
          punto_a_lat?: number | null
          punto_a_lng?: number | null
          punto_b_lat?: number | null
          punto_b_lng?: number | null
          raspberry_pi_id?: string | null
          transport_type?: string | null
          updated_at?: string
          usa_raspberry?: boolean
          usa_telefono?: boolean
          viaje_tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "unidades_empresa_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unidades_empresa_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
        ]
      }
      unidades_esp32_credenciales: {
        Row: {
          created_at: string
          esp32_secret: string | null
          esp32_wifi_password: string | null
          esp32_wifi_ssid: string | null
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          esp32_secret?: string | null
          esp32_wifi_password?: string | null
          esp32_wifi_ssid?: string | null
          unidad_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          esp32_secret?: string | null
          esp32_wifi_password?: string | null
          esp32_wifi_ssid?: string | null
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unidades_esp32_credenciales_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: true
            referencedRelation: "unidades_empresa"
            referencedColumns: ["id"]
          },
        ]
      }
      user_contacts: {
        Row: {
          blocked: boolean
          contact_user_id: string
          created_at: string
          id: string
          is_sos_trusted: boolean | null
          nickname: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          contact_user_id: string
          created_at?: string
          id?: string
          is_sos_trusted?: boolean | null
          nickname?: string | null
          user_id: string
        }
        Update: {
          blocked?: boolean
          contact_user_id?: string
          created_at?: string
          id?: string
          is_sos_trusted?: boolean | null
          nickname?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      validaciones_transporte_personal: {
        Row: {
          chofer_id: string
          contrato_id: string | null
          created_at: string
          empleado_id: string
          empresa_id: string
          fecha_local: string
          id: string
          latitud: number | null
          longitud: number | null
          qr_empleado_id: string
          ruta_id: string | null
          turno: string | null
          unidad_id: string | null
          validated_at: string
        }
        ComputedFields: never
        Insert: {
          chofer_id: string
          contrato_id?: string | null
          created_at?: string
          empleado_id: string
          empresa_id: string
          fecha_local?: string
          id?: string
          latitud?: number | null
          longitud?: number | null
          qr_empleado_id: string
          ruta_id?: string | null
          turno?: string | null
          unidad_id?: string | null
          validated_at?: string
        }
        Update: {
          chofer_id?: string
          contrato_id?: string | null
          created_at?: string
          empleado_id?: string
          empresa_id?: string
          fecha_local?: string
          id?: string
          latitud?: number | null
          longitud?: number | null
          qr_empleado_id?: string
          ruta_id?: string | null
          turno?: string | null
          unidad_id?: string | null
          validated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "validaciones_transporte_personal_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos_transporte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "validaciones_transporte_personal_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados_empresa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "validaciones_transporte_personal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas_transporte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "validaciones_transporte_personal_qr_empleado_id_fkey"
            columns: ["qr_empleado_id"]
            isOneToOne: false
            referencedRelation: "qr_empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "validaciones_transporte_personal_ruta_id_fkey"
            columns: ["ruta_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "validaciones_transporte_personal_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidades_empresa"
            referencedColumns: ["id"]
          },
        ]
      }
      verificaciones_concesionario: {
        Row: {
          admin_notas: string | null
          admin_revisado_por: string | null
          concesionario_id: string
          created_at: string
          curp: string | null
          documentos: Json | null
          estado: string
          fecha_revision: string | null
          fecha_solicitud: string
          id: string
          metodo_envio: string | null
          motivo_rechazo: string | null
          razon_social: string | null
          rfc: string | null
          telefono_verificado: boolean | null
          tipo_negocio: string | null
          total_unidades: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notas?: string | null
          admin_revisado_por?: string | null
          concesionario_id: string
          created_at?: string
          curp?: string | null
          documentos?: Json | null
          estado?: string
          fecha_revision?: string | null
          fecha_solicitud?: string
          id?: string
          metodo_envio?: string | null
          motivo_rechazo?: string | null
          razon_social?: string | null
          rfc?: string | null
          telefono_verificado?: boolean | null
          tipo_negocio?: string | null
          total_unidades?: number
          updated_at?: string
        }
        Update: {
          admin_notas?: string | null
          admin_revisado_por?: string | null
          concesionario_id?: string
          created_at?: string
          curp?: string | null
          documentos?: Json | null
          estado?: string
          fecha_revision?: string | null
          fecha_solicitud?: string
          id?: string
          metodo_envio?: string | null
          motivo_rechazo?: string | null
          razon_social?: string | null
          rfc?: string | null
          telefono_verificado?: boolean | null
          tipo_negocio?: string | null
          total_unidades?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "verificaciones_concesionario_concesionario_id_fkey"
            columns: ["concesionario_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verificaciones_concesionario_concesionario_id_fkey"
            columns: ["concesionario_id"]
            isOneToOne: false
            referencedRelation: "proveedores_publico"
            referencedColumns: ["id"]
          },
        ]
      }
      verificaciones_descuento: {
        Row: {
          admin_notas: string | null
          aprobado_por: string | null
          created_at: string
          device_id: string | null
          estado: string
          id: string
          tipo: string
          updated_at: string
          url_credencial: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notas?: string | null
          aprobado_por?: string | null
          created_at?: string
          device_id?: string | null
          estado?: string
          id?: string
          tipo: string
          updated_at?: string
          url_credencial: string
          user_id: string
        }
        Update: {
          admin_notas?: string | null
          aprobado_por?: string | null
          created_at?: string
          device_id?: string | null
          estado?: string
          id?: string
          tipo?: string
          updated_at?: string
          url_credencial?: string
          user_id?: string
        }
        Relationships: []
      }
      verificamex_logs: {
        Row: {
          accion_tomada: string | null
          coincidencia: boolean | null
          created_at: string
          datos_extraidos: Json | null
          exito: boolean
          http_status: number | null
          id: string
          mensaje: string | null
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accion_tomada?: string | null
          coincidencia?: boolean | null
          created_at?: string
          datos_extraidos?: Json | null
          exito?: boolean
          http_status?: number | null
          id?: string
          mensaje?: string | null
          tipo: string
          user_id: string
        }
        Update: {
          accion_tomada?: string | null
          coincidencia?: boolean | null
          created_at?: string
          datos_extraidos?: Json | null
          exito?: boolean
          http_status?: number | null
          id?: string
          mensaje?: string | null
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      viajes_realizados: {
        Row: {
          chofer_id: string
          closed_overnight: boolean
          contrato_id: string | null
          created_at: string
          destino: string | null
          direccion: string | null
          estado: string
          fecha: string
          fin_at: string | null
          fin_lat: number | null
          fin_lng: number | null
          fin_manual: boolean
          id: string
          inicio_at: string | null
          inicio_lat: number | null
          inicio_lng: number | null
          inicio_manual: boolean
          jornada_date: string | null
          notas: string | null
          numero_viaje: number
          origen: string | null
          pasajeros_a_bordo: number
          pasajeros_bajados: number
          pasajeros_subidos: number
          producto_id: string | null
          retirado_at: string | null
          retiro_batch_id: string | null
          retiro_bruto_mxn: number | null
          retiro_metodo: string | null
          retiro_neto_mxn: number | null
          retiro_referencia: string | null
          session_id: string | null
          unidad_id: string | null
          updated_at: string
          waypoint_orden_actual: number | null
        }
        ComputedFields: never
        Insert: {
          chofer_id: string
          closed_overnight?: boolean
          contrato_id?: string | null
          created_at?: string
          destino?: string | null
          direccion?: string | null
          estado?: string
          fecha?: string
          fin_at?: string | null
          fin_lat?: number | null
          fin_lng?: number | null
          fin_manual?: boolean
          id?: string
          inicio_at?: string | null
          inicio_lat?: number | null
          inicio_lng?: number | null
          inicio_manual?: boolean
          jornada_date?: string | null
          notas?: string | null
          numero_viaje?: number
          origen?: string | null
          pasajeros_a_bordo?: number
          pasajeros_bajados?: number
          pasajeros_subidos?: number
          producto_id?: string | null
          retirado_at?: string | null
          retiro_batch_id?: string | null
          retiro_bruto_mxn?: number | null
          retiro_metodo?: string | null
          retiro_neto_mxn?: number | null
          retiro_referencia?: string | null
          session_id?: string | null
          unidad_id?: string | null
          updated_at?: string
          waypoint_orden_actual?: number | null
        }
        Update: {
          chofer_id?: string
          closed_overnight?: boolean
          contrato_id?: string | null
          created_at?: string
          destino?: string | null
          direccion?: string | null
          estado?: string
          fecha?: string
          fin_at?: string | null
          fin_lat?: number | null
          fin_lng?: number | null
          fin_manual?: boolean
          id?: string
          inicio_at?: string | null
          inicio_lat?: number | null
          inicio_lng?: number | null
          inicio_manual?: boolean
          jornada_date?: string | null
          notas?: string | null
          numero_viaje?: number
          origen?: string | null
          pasajeros_a_bordo?: number
          pasajeros_bajados?: number
          pasajeros_subidos?: number
          producto_id?: string | null
          retirado_at?: string | null
          retiro_batch_id?: string | null
          retiro_bruto_mxn?: number | null
          retiro_metodo?: string | null
          retiro_neto_mxn?: number | null
          retiro_referencia?: string | null
          session_id?: string | null
          unidad_id?: string | null
          updated_at?: string
          waypoint_orden_actual?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "viajes_realizados_chofer_id_fkey"
            columns: ["chofer_id"]
            isOneToOne: false
            referencedRelation: "choferes_empresa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viajes_realizados_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos_transporte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viajes_realizados_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viajes_realizados_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "terminal_chofer_sesiones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viajes_realizados_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidades_empresa"
            referencedColumns: ["id"]
          },
        ]
      }
      votacion_miembros: {
        Row: {
          agregado_por: string | null
          created_at: string
          id: string
          user_id: string
          votacion_id: string
        }
        ComputedFields: never
        Insert: {
          agregado_por?: string | null
          created_at?: string
          id?: string
          user_id: string
          votacion_id: string
        }
        Update: {
          agregado_por?: string | null
          created_at?: string
          id?: string
          user_id?: string
          votacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "votacion_miembros_votacion_id_fkey"
            columns: ["votacion_id"]
            isOneToOne: false
            referencedRelation: "votaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      votacion_opciones: {
        Row: {
          created_at: string
          descripcion: string | null
          id: string
          imagen_url: string | null
          nombre: string
          orden: number | null
          votacion_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descripcion?: string | null
          id?: string
          imagen_url?: string | null
          nombre: string
          orden?: number | null
          votacion_id: string
        }
        Update: {
          created_at?: string
          descripcion?: string | null
          id?: string
          imagen_url?: string | null
          nombre?: string
          orden?: number | null
          votacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "votacion_opciones_votacion_id_fkey"
            columns: ["votacion_id"]
            isOneToOne: false
            referencedRelation: "votaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      votacion_solicitudes: {
        Row: {
          created_at: string
          estado: string
          id: string
          mensaje: string | null
          respondido_at: string | null
          respondido_por: string | null
          user_id: string
          votacion_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado?: string
          id?: string
          mensaje?: string | null
          respondido_at?: string | null
          respondido_por?: string | null
          user_id: string
          votacion_id: string
        }
        Update: {
          created_at?: string
          estado?: string
          id?: string
          mensaje?: string | null
          respondido_at?: string | null
          respondido_por?: string | null
          user_id?: string
          votacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "votacion_solicitudes_votacion_id_fkey"
            columns: ["votacion_id"]
            isOneToOne: false
            referencedRelation: "votaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      votaciones: {
        Row: {
          barrio: string | null
          ciudad_id: string | null
          creador_id: string
          created_at: string
          descripcion: string | null
          escuela: string | null
          estado_id: string | null
          fecha_fin: string
          fecha_inicio: string
          id: string
          is_active: boolean | null
          max_votos_por_usuario: number | null
          nivel: string
          pais_id: string | null
          requiere_verificacion_telefono: boolean | null
          tipo: string
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barrio?: string | null
          ciudad_id?: string | null
          creador_id: string
          created_at?: string
          descripcion?: string | null
          escuela?: string | null
          estado_id?: string | null
          fecha_fin: string
          fecha_inicio?: string
          id?: string
          is_active?: boolean | null
          max_votos_por_usuario?: number | null
          nivel?: string
          pais_id?: string | null
          requiere_verificacion_telefono?: boolean | null
          tipo?: string
          titulo: string
          updated_at?: string
        }
        Update: {
          barrio?: string | null
          ciudad_id?: string | null
          creador_id?: string
          created_at?: string
          descripcion?: string | null
          escuela?: string | null
          estado_id?: string | null
          fecha_fin?: string
          fecha_inicio?: string
          id?: string
          is_active?: boolean | null
          max_votos_por_usuario?: number | null
          nivel?: string
          pais_id?: string | null
          requiere_verificacion_telefono?: boolean | null
          tipo?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "votaciones_ciudad_id_fkey"
            columns: ["ciudad_id"]
            isOneToOne: false
            referencedRelation: "subdivisiones_nivel2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votaciones_estado_id_fkey"
            columns: ["estado_id"]
            isOneToOne: false
            referencedRelation: "subdivisiones_nivel1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votaciones_pais_id_fkey"
            columns: ["pais_id"]
            isOneToOne: false
            referencedRelation: "paises"
            referencedColumns: ["id"]
          },
        ]
      }
      votos: {
        Row: {
          fecha_voto: string
          id: string
          ip_address: string | null
          observacion: string | null
          opcion_id: string
          telefono: string | null
          user_agent: string | null
          user_id: string
          votacion_id: string
        }
        ComputedFields: never
        Insert: {
          fecha_voto?: string
          id?: string
          ip_address?: string | null
          observacion?: string | null
          opcion_id: string
          telefono?: string | null
          user_agent?: string | null
          user_id: string
          votacion_id: string
        }
        Update: {
          fecha_voto?: string
          id?: string
          ip_address?: string | null
          observacion?: string | null
          opcion_id?: string
          telefono?: string | null
          user_agent?: string | null
          user_id?: string
          votacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "votos_opcion_id_fkey"
            columns: ["opcion_id"]
            isOneToOne: false
            referencedRelation: "votacion_opciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votos_votacion_id_fkey"
            columns: ["votacion_id"]
            isOneToOne: false
            referencedRelation: "votaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets_qr: {
        Row: {
          created_at: string
          folio_corto: string
          id: string
          saldo_mxn: number
          token: string
          total_gastado: number
          total_recargado: number
          ultima_recarga_at: string | null
          ultimo_uso_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          folio_corto: string
          id?: string
          saldo_mxn?: number
          token?: string
          total_gastado?: number
          total_recargado?: number
          ultima_recarga_at?: string | null
          ultimo_uso_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          folio_corto?: string
          id?: string
          saldo_mxn?: number
          token?: string
          total_gastado?: number
          total_recargado?: number
          ultima_recarga_at?: string | null
          ultimo_uso_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      citizen_reports_public: {
        Row: {
          category:
            | Database["public"]["Enums"]["citizen_report_category"]
            | null
          city: string | null
          confirm_count: number | null
          created_at: string | null
          id: string | null
          lat: number | null
          lng: number | null
          note: string | null
          phone_last4: string | null
          resolve_count: number | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["citizen_report_status"] | null
        }
        ComputedFields: never
        Insert: {
          category?:
            | Database["public"]["Enums"]["citizen_report_category"]
            | null
          city?: string | null
          confirm_count?: number | null
          created_at?: string | null
          id?: string | null
          lat?: number | null
          lng?: number | null
          note?: string | null
          phone_last4?: string | null
          resolve_count?: number | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["citizen_report_status"] | null
        }
        Update: {
          category?:
            | Database["public"]["Enums"]["citizen_report_category"]
            | null
          city?: string | null
          confirm_count?: number | null
          created_at?: string | null
          id?: string | null
          lat?: number | null
          lng?: number | null
          note?: string | null
          phone_last4?: string | null
          resolve_count?: number | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["citizen_report_status"] | null
        }
        Relationships: []
      }
      listing_comments_publico: {
        Row: {
          created_at: string | null
          id: string | null
          listing_id: string | null
          message: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string | null
          listing_id?: string | null
          message?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          listing_id?: string | null
          message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "listing_comments_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      proveedores_publico: {
        Row: {
          business_address: string | null
          codigo_postal: string | null
          created_at: string | null
          description: string | null
          id: string | null
          latitude: number | null
          longitude: number | null
          nombre: string | null
        }
        ComputedFields: never
        Insert: {
          business_address?: string | null
          codigo_postal?: string | null
          created_at?: string | null
          description?: string | null
          id?: string | null
          latitude?: number | null
          longitude?: number | null
          nombre?: string | null
        }
        Update: {
          business_address?: string | null
          codigo_postal?: string | null
          created_at?: string | null
          description?: string | null
          id?: string | null
          latitude?: number | null
          longitude?: number | null
          nombre?: string | null
        }
        Relationships: []
      }
      votos_creador: {
        Row: {
          fecha_voto: string | null
          id: string | null
          observacion: string | null
          opcion_id: string | null
          user_id: string | null
          votacion_id: string | null
        }
        ComputedFields: never
        Insert: {
          fecha_voto?: string | null
          id?: string | null
          observacion?: string | null
          opcion_id?: string | null
          user_id?: string | null
          votacion_id?: string | null
        }
        Update: {
          fecha_voto?: string | null
          id?: string | null
          observacion?: string | null
          opcion_id?: string | null
          user_id?: string | null
          votacion_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "votos_opcion_id_fkey"
            columns: ["opcion_id"]
            isOneToOne: false
            referencedRelation: "votacion_opciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votos_votacion_id_fkey"
            columns: ["votacion_id"]
            isOneToOne: false
            referencedRelation: "votaciones"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _rpc_qard_scan_tramo: {
        Args: {
          _lat: number
          _lng: number
          _qard_number: string
          _viaje_id: string
        }
        Returns: Json
      }
      activar_proveedor_interno: {
        Args: { _tipo: string; _uid: string }
        Returns: undefined
      }
      add_bidirectional_contact: {
        Args: { p_contact_user_id: string; p_nickname?: string }
        Returns: boolean
      }
      add_contact_by_phone: {
        Args: { phone_param: string }
        Returns: {
          apodo: string
          blocked: boolean
          nombre: string
          user_id: string
        }[]
      }
      admin_approve_ruta_maestra: {
        Args: { _id: string; _nombre_final?: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by_proveedor_id: string | null
          created_by_user_id: string
          estado: string
          id: string
          last_edited_at: string | null
          last_edited_by_user_id: string | null
          nombre: string
          nombre_normalizado: string
          rechazo_motivo: string | null
          route_destination_lat: number | null
          route_destination_lng: number | null
          route_geofence_radius_m: number
          route_geojson: NonNullable<Json>
          route_origin_lat: number | null
          route_origin_lng: number | null
          tiene_cambio_pendiente: boolean
          tipo: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "rutas_foraneas_maestras"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_approve_solicitud_cambio: {
        Args: { _id: string }
        Returns: {
          admin_motivo_rechazo: string | null
          admin_resuelto_at: string | null
          admin_user_id: string | null
          created_at: string
          estado: Database["public"]["Enums"]["ruta_solicitud_estado"]
          id: string
          motivo: string
          permiso_expira_at: string | null
          propuesta: NonNullable<Json>
          ruta_maestra_id: string
          solicitante_nombre: string | null
          solicitante_proveedor_id: string | null
          solicitante_qard: string | null
          solicitante_telefono: string | null
          solicitante_user_id: string
          tipo_cambio: Database["public"]["Enums"]["ruta_solicitud_tipo"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "ruta_maestra_solicitudes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_pin_estado: { Args: Record<PropertyKey, never>; Returns: boolean }
      admin_pin_set: {
        Args: { _pin: string; _pin_actual?: string }
        Returns: Json
      }
      admin_pin_verify: { Args: { _pin: string }; Returns: Json }
      admin_reject_ruta_maestra: {
        Args: { _id: string; _motivo: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by_proveedor_id: string | null
          created_by_user_id: string
          estado: string
          id: string
          last_edited_at: string | null
          last_edited_by_user_id: string | null
          nombre: string
          nombre_normalizado: string
          rechazo_motivo: string | null
          route_destination_lat: number | null
          route_destination_lng: number | null
          route_geofence_radius_m: number
          route_geojson: NonNullable<Json>
          route_origin_lat: number | null
          route_origin_lng: number | null
          tiene_cambio_pendiente: boolean
          tipo: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "rutas_foraneas_maestras"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_reject_solicitud_cambio: {
        Args: { _id: string; _motivo: string }
        Returns: {
          admin_motivo_rechazo: string | null
          admin_resuelto_at: string | null
          admin_user_id: string | null
          created_at: string
          estado: Database["public"]["Enums"]["ruta_solicitud_estado"]
          id: string
          motivo: string
          permiso_expira_at: string | null
          propuesta: NonNullable<Json>
          ruta_maestra_id: string
          solicitante_nombre: string | null
          solicitante_proveedor_id: string | null
          solicitante_qard: string | null
          solicitante_telefono: string | null
          solicitante_user_id: string
          tipo_cambio: Database["public"]["Enums"]["ruta_solicitud_tipo"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "ruta_maestra_solicitudes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      attendance_anomalies_snapshot: {
        Args: { _company: string; _day: string }
        Returns: Json
      }
      attendance_calendar_day_type: {
        Args: { _company: string; _day: string; _shift?: string }
        Returns: string
      }
      attendance_calendar_page: {
        Args: { _company: string; _from: string; _to: string }
        Returns: Json
      }
      attendance_calendar_set: {
        Args: {
          _company: string
          _day: string
          _day_type: string
          _name?: string
        }
        Returns: Json
      }
      attendance_card: { Args: { _employee: string }; Returns: Json }
      attendance_command: {
        Args: {
          _company: string
          _key?: string
          _operation: string
          _payload?: Json
        }
        Returns: Json
      }
      attendance_credit_slots: {
        Args: {
          _amount: number
          _company: string
          _owner: string
          _quantity: number
          _session: string
        }
        Returns: Json
      }
      attendance_directory: { Args: Record<PropertyKey, never>; Returns: Json }
      attendance_distance_m: {
        Args: { a_lat: number; a_lng: number; b_lat: number; b_lng: number }
        Returns: number
      }
      attendance_lot_lookup: {
        Args: { _code: string; _company: string }
        Returns: Json
      }
      attendance_mirror_page: { Args: { _company: string }; Returns: Json }
      attendance_mirror_save: {
        Args: {
          _company: string
          _file: string
          _headers: Json
          _mapping: Json
          _rows: Json
        }
        Returns: Json
      }
      attendance_official_holiday_name: {
        Args: { _day: string }
        Returns: string
      }
      attendance_presence_page: {
        Args: {
          _company: string
          _page?: number
          _scheduled: string
          _shift: string
        }
        Returns: Json
      }
      attendance_presence_snapshot: {
        Args: { _company: string; _day: string }
        Returns: Json
      }
      attendance_reader_auth: {
        Args: {
          _code_hash: string
          _id: string
          _kind: string
          _password_hash: string
          _session_hash: string
        }
        Returns: Json
      }
      attendance_reader_call: {
        Args: {
          _key?: string
          _operation: string
          _payload?: Json
          _session_hash: string
        }
        Returns: Json
      }
      attendance_reader_manage: {
        Args: { _company: string; _operation: string; _payload?: Json }
        Returns: Json
      }
      attendance_reader_take_attempt: {
        Args: { _key: string; _limit: number; _seconds: number }
        Returns: boolean
      }
      attendance_refresh_notices: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      attendance_report_page: {
        Args: { _company: string; _from: string; _page?: number; _to: string }
        Returns: Json
      }
      attendance_role: { Args: { _company: string }; Returns: string }
      attendance_set_terminal_geofence: {
        Args: {
          _company: string
          _kind: string
          _lat: number
          _lng: number
          _member: string
          _radius: number
        }
        Returns: undefined
      }
      attendance_slots_page: {
        Args: { _company: string; _page?: number; _search?: string }
        Returns: Json
      }
      attendance_snapshot: {
        Args: { _company: string; _day?: string }
        Returns: Json
      }
      attendance_terminal_geofences: {
        Args: { _company: string }
        Returns: {
          kind: string
          latitude: number
          longitude: number
          member_id: string
          radius_m: number
        }[]
      }
      attendance_terminal_position: {
        Args: {
          _accuracy: number
          _company: string
          _lat: number
          _lng: number
        }
        Returns: Json
      }
      attendance_vacation_minimum: { Args: { _years: number }; Returns: number }
      attendance_vacations_page: {
        Args: { _company: string; _page?: number }
        Returns: Json
      }
      auth_user_id_by_email: { Args: { _email: string }; Returns: string }
      canjear_codigo_proveedor: {
        Args: { _codigo: string; _tipo: string }
        Returns: Json
      }
      create_internal_tracking_invite: {
        Args: { _group: string; _nickname: string; _phone: string }
        Returns: Json
      }
      cuenta_esta_bloqueada: { Args: { _user_id: string }; Returns: boolean }
      delete_private_route_trace: {
        Args: { _producto_id: string }
        Returns: {
          id: string
        }[]
      }
      ev_aceptar_validador: {
        Args: { _token: string }
        Returns: {
          activo: boolean
          created_at: string
          evento_id: string
          id: string
          invite_token: string | null
          nombre: string | null
          telefono: string | null
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "ev_validadores"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      ev_crear_grupo_pase: {
        Args: {
          _evento_id: string
          _nombre: string
          _personas?: number
          _telefono?: string
        }
        Returns: {
          codigo: string
          grupo_id: string
          pase_id: string
          saldo_despues: number
        }[]
      }
      ev_crear_pases_masivos: {
        Args: { _cantidad: number; _evento_id: string }
        Returns: {
          costo: number
          creados: number
          saldo_despues: number
        }[]
      }
      ev_get_pase_publico: {
        Args: { _codigo: string }
        Returns: {
          codigo: string
          estado: string
          evento_fondo: string
          evento_inicia: string
          evento_nombre: string
          lugar_direccion: string
          lugar_nombre: string
          nombre_invitado: string
          personas: number
        }[]
      }
      ev_is_owner: { Args: { _evento_id: string }; Returns: boolean }
      ev_is_validador: { Args: { _evento_id: string }; Returns: boolean }
      find_qr_ticket_by_short_code: {
        Args: { p_short_code: string }
        Returns: {
          amount: number
          chofer_id: string | null
          created_at: string
          device_id: string | null
          dispositivo_uso: string | null
          generated_at: string
          id: string
          is_transferred: boolean
          latitud_validacion: number | null
          longitud_validacion: number | null
          metadata: Json | null
          qr_scope: string
          ruta_uso_id: string | null
          status: string
          stripe_cuota_fija_unitario: number | null
          stripe_fee_unitario: number | null
          ticket_type: string
          token: string
          transfer_expires_at: string | null
          transfer_returned_at: string | null
          transferred_to: string | null
          unidad_uso_id: string | null
          used_at: string | null
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "qr_tickets"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      find_user_by_phone: {
        Args: { phone_param: string }
        Returns: {
          apodo: string
          nombre: string
          user_id: string
        }[]
      }
      fletes_registrar_tipo: { Args: { _tipo: string }; Returns: string }
      fletes_tiene_acceso: { Args: { _uid: string }; Returns: boolean }
      fletes_tipo_registrado: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      fn_parada_mas_cercana: {
        Args: { _lat: number; _lng: number; _producto_id: string }
        Returns: string
      }
      gen_cvv3: { Args: Record<PropertyKey, never>; Returns: string }
      gen_cvv4: { Args: Record<PropertyKey, never>; Returns: string }
      get_aforo_colectivo: {
        Args: Record<PropertyKey, never>
        Returns: {
          a_bordo: number
          capacidad: number
          user_id: string
        }[]
      }
      get_chofer_by_invite_token: {
        Args: { p_token: string }
        Returns: {
          id: string
          invite_token: string
          is_active: boolean
          nombre: string
          proveedor_id: string
          telefono: string
        }[]
      }
      get_current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["user_role"]
      }
      get_geografia_completa: {
        Args: { p_nivel2_id: string }
        Returns: {
          nivel1_id: string
          nivel1_nombre: string
          nivel1_slug: string
          nivel1_tipo: string
          nivel2_id: string
          nivel2_nombre: string
          nivel2_slug: string
          nivel2_tipo: string
          pais_codigo: string
          pais_id: string
          pais_nombre: string
        }[]
      }
      get_nivel2_by_slugs: {
        Args: {
          p_nivel1_slug: string
          p_nivel2_slug: string
          p_pais_codigo: string
        }
        Returns: {
          latitud: number
          longitud: number
          nivel1_id: string
          nivel1_nombre: string
          nivel2_id: string
          nivel2_nombre: string
          pais_id: string
          pais_nombre: string
        }[]
      }
      get_private_route_by_token: {
        Args: { _token: string }
        Returns: {
          id: string
          nombre: string
          proveedor_user_id: string
          route_geojson: Json
          route_type: string
        }[]
      }
      get_public_route_live_units: {
        Args: { _producto_id: string }
        Returns: {
          apodo: string
          driver_name: string
          empresa_name: string
          estado: string
          latitude: number
          longitude: number
          proveedor_id: string
          provider_type: string
          route_name: string
          route_producto_id: string
          route_type: string
          unit_descripcion: string
          unit_name: string
          unit_placas: string
          updated_at: string
          user_id: string
        }[]
      }
      get_public_routes_with_live_units: {
        Args: { _ciudad?: string; _estado?: string; _route_type?: string }
        Returns: {
          id: string
          nombre: string
          unit_count: number
        }[]
      }
      get_route_live_units: {
        Args: { _producto_id: string }
        Returns: {
          apodo: string
          driver_name: string
          empresa_name: string
          estado: string
          latitude: number
          longitude: number
          proveedor_id: string
          provider_type: string
          route_name: string
          route_producto_id: string
          route_type: string
          unit_descripcion: string
          unit_name: string
          unit_placas: string
          updated_at: string
          user_id: string
        }[]
      }
      get_sos_by_token: {
        Args: { p_token: string }
        Returns: {
          cancelled_at: string | null
          created_at: string
          expires_at: string
          id: string
          latitude: number | null
          longitude: number | null
          resolved_at: string | null
          share_token: string
          status: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "sos_alerts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_tracking_invitation_by_token: {
        Args: { p_token: string }
        Returns: {
          created_at: string | null
          expires_at: string | null
          group_id: string
          id: string
          invite_token: string | null
          invited_by: string
          nickname: string
          phone_number: string | null
          status: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "tracking_invitations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_user_email_by_id: { Args: { p_user_id: string }; Returns: string }
      get_visible_tracker_ids: {
        Args: { _group_id: string; _user_id: string }
        Returns: string[]
      }
      has_active_edit_permission: {
        Args: { _ruta_id: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_valid_tracking_invitation: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_chofer_empresa_owner: {
        Args: { p_chofer_id: string; p_user_id: string }
        Returns: boolean
      }
      is_chofer_self: {
        Args: { p_chofer_id: string; p_user_id: string }
        Returns: boolean
      }
      is_concesionario_for_empresa: {
        Args: { p_empresa_id: string; p_user_id: string }
        Returns: boolean
      }
      is_empresa_transporte_admin: {
        Args: { p_empresa_id: string; p_user_id: string }
        Returns: boolean
      }
      is_invited_to_product: {
        Args: { p_producto_id: string; p_user_id: string }
        Returns: boolean
      }
      is_parte_contrato: {
        Args: { p_contrato_id: string; p_user_id: string }
        Returns: boolean
      }
      is_product_owner: {
        Args: { p_producto_id: string; p_user_id: string }
        Returns: boolean
      }
      is_proveedor_owner: {
        Args: { p_proveedor_id: string; p_user_id: string }
        Returns: boolean
      }
      is_tracking_group_member: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      is_tracking_group_owner: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      is_votacion_creator: {
        Args: { _user_id: string; _votacion_id: string }
        Returns: boolean
      }
      is_votacion_member: {
        Args: { _user_id: string; _votacion_id: string }
        Returns: boolean
      }
      link_producto_to_ruta_maestra: {
        Args: { _maestra_id: string; _producto_id: string }
        Returns: string
      }
      marketplace_registrar_efirma: {
        Args: {
          _razon_social: string
          _representante: string
          _rfc: string
          _tipo: string
          _user_id: string
          _vence: string
        }
        Returns: undefined
      }
      marketplace_registrar_proveedor: {
        Args: {
          _apodo: string
          _descripcion: string
          _direccion: string
          _latitud: number
          _longitud: number
          _nombre: string
          _plan_type: string
          _productos: Json
          _telefono: string
          _user_id: string
        }
        Returns: string
      }
      messaging_inbox: {
        Args: Record<PropertyKey, never>
        Returns: {
          last_message: string
          last_message_time: string
          sender_apodo: string
          sender_id: string
          unread_count: number
        }[]
      }
      normalize_phone: { Args: { phone: string }; Returns: string }
      normalize_route_name: { Args: { _nombre: string }; Returns: string }
      proveedor_suscripcion_activa: {
        Args: { _proveedor_id: string }
        Returns: boolean
      }
      qard_ahorro_create: {
        Args: {
          _amount: number
          _concepto: string
          _id: string
          _token: string
        }
        Returns: Json
      }
      qard_ahorro_read: { Args: { _token: string }; Returns: Json }
      qard_ahorro_return: {
        Args: {
          _amount: number
          _concepto: string
          _key: string
          _token: string
        }
        Returns: Json
      }
      qard_ahorro_unlock: { Args: { _pin: string }; Returns: Json }
      qard_aplicar_recarga: {
        Args: {
          _metadata?: Json
          _monto: number
          _origen: string
          _referencia?: string
          _user_id: string
        }
        Returns: Json
      }
      qard_bolsillo_create: {
        Args: { _amount: number; _concepto: string; _id: string; _pin: string }
        Returns: Json
      }
      qard_bolsillo_read: {
        Args: { _id: string; _token: string }
        Returns: Json
      }
      qard_bolsillo_return: {
        Args: { _amount: number; _id: string; _key: string; _token: string }
        Returns: Json
      }
      qard_bolsillo_unlock: {
        Args: { _id: string; _pin: string }
        Returns: Json
      }
      qard_bono_convertir: { Args: { _key: string }; Returns: Json }
      qard_bono_emitir_lote: {
        Args: {
          _categoria: string
          _folio: string
          _monto: number
          _telefono: string
        }
        Returns: string
      }
      qard_bono_entregar: {
        Args: { _key: string; _lote: string; _monto: number; _telefono: string }
        Returns: Json
      }
      qard_bono_entregar_qard: {
        Args: { _key: string; _lote: string; _monto: number; _qard: string }
        Returns: Json
      }
      qard_bono_indice: { Args: { _cat: string }; Returns: number }
      qard_bono_pagar: {
        Args: {
          _amount: number
          _cvv: string
          _from: string
          _key: string
          _merchant: string
        }
        Returns: Json
      }
      qard_bucket_for_user: {
        Args: { _user_id: string }
        Returns: {
          ee: string
          mmm: string
          pp: string
        }[]
      }
      qard_certificado_domicilio_fuente: {
        Args: { _qard: string }
        Returns: Json
      }
      qard_certificado_domicilio_verificar: {
        Args: { _hash: string }
        Returns: Json
      }
      qard_cobrar_comision: {
        Args: {
          _amount: number
          _clave_rastreo?: string
          _descripcion?: string
          _original?: number
          _percentage?: number
          _qard_number?: string
          _tipo: Database["public"]["Enums"]["commission_type"]
          _user_id: string
        }
        Returns: string
      }
      qard_cobrar_stand: {
        Args: { _etiqueta?: string; _pasajero_id: string }
        Returns: Json
      }
      qard_cobros_mes: { Args: { _user_id: string }; Returns: number }
      qard_cobros_por_sucursal: {
        Args: Record<PropertyKey, never>
        Returns: {
          cobrado: number
          cobros: number
          hoy: number
          negocio_id: string
          nombre: string
        }[]
      }
      qard_collect_atomic: {
        Args: {
          _amount: number
          _cvv: string
          _key: string
          _number: string
          _terminal?: boolean
        }
        Returns: Json
      }
      qard_collection_details: {
        Args: {
          _branch: string
          _end: string
          _offset?: number
          _start: string
          _terminal: string
        }
        Returns: Json
      }
      qard_collection_report: {
        Args: { _end?: string; _start?: string }
        Returns: Json
      }
      qard_comision_retiro: {
        Args: { _clave_rastreo?: string; _monto: number; _user_id: string }
        Returns: number
      }
      qard_cvv_verificar: {
        Args: { _cvv: string; _qard_number: string; _tipo?: string }
        Returns: boolean
      }
      qard_dec: { Args: { _v: string }; Returns: string }
      qard_despensa_on: { Args: Record<PropertyKey, never>; Returns: boolean }
      qard_despensa_switch: { Args: { _on: boolean }; Returns: boolean }
      qard_documento_fuente: {
        Args: {
          _days?: number
          _month?: string
          _qard: string
          _savings_token?: string
        }
        Returns: Json
      }
      qard_documento_verificar: { Args: { _hash: string }; Returns: Json }
      qard_domicilio_guardar: {
        Args: { _address: Json; _qard: string }
        Returns: Json
      }
      qard_enc: { Args: { _v: string }; Returns: string }
      qard_ensure_bono: {
        Args: { _cat: string; _wallet: string }
        Returns: {
          alias: string
          created_at: string
          curp_enc: string | null
          curp_hash: string | null
          curp_verificada: boolean
          cvv: string
          cvv_dinamico: string | null
          cvv_updated_at: string
          estado: string
          fecha_vencimiento: string
          horario_fin: string | null
          horario_inicio: string | null
          id: string
          limite_por_transaccion: number | null
          nombre_completo: string | null
          qard_number: string
          saldo_mxn: number
          sub_index: number
          tipo: string
          titular_user_id: string
          updated_at: string
          verificacion_costo: number
          verificada_at: string | null
          wallet_id: string
        }
        SetofOptions: {
          from: "*"
          to: "qard_sub_qr"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      qard_ensure_empresarial: {
        Args: { _user_id: string }
        Returns: undefined
      }
      qard_ensure_number: { Args: { _user_id: string }; Returns: string }
      qard_ensure_wallet: { Args: { _user_id: string }; Returns: string }
      qard_entradas_mes: { Args: { _user_id: string }; Returns: number }
      qard_finalize_registration: {
        Args: { _nivel2_id: string }
        Returns: string
      }
      qard_giro_bonos: { Args: { _giro: string }; Returns: string[] }
      qard_giro_revisar: {
        Args: { _aprobar: boolean; _user: string }
        Returns: Json
      }
      qard_giro_solicitar: { Args: { _giro: string }; Returns: Json }
      qard_limite_cobros: {
        Args: { _user_id: string }
        Returns: {
          disponible: number
          estado: string
          tope: number
          usado: number
        }[]
      }
      qard_limite_recarga: {
        Args: { _user_id: string }
        Returns: {
          disponible: number
          estado: string
          tope: number
          usado: number
        }[]
      }
      qard_mi_identidad: {
        Args: Record<PropertyKey, never>
        Returns: {
          curp: string
          email_verified: boolean
          estado: string
          nombre_completo: string
          phone_verified: boolean
        }[]
      }
      qard_mis_cvv: {
        Args: Record<PropertyKey, never>
        Returns: {
          cvv: string
          cvv_dinamico: string
          qard_number: string
          sub_qr_id: string
        }[]
      }
      qard_nombre_legal: { Args: { _user_id: string }; Returns: string }
      qard_pagar_servicio: {
        Args: {
          _idem: string
          _monto: number
          _referencia: string
          _servicio_id: string
          _user_id: string
        }
        Returns: Json
      }
      qard_pasar_cobros_a_eje: { Args: { _monto: number }; Returns: Json }
      qard_pay_business: {
        Args: {
          _amount: number
          _cvv: string
          _from: string
          _key: string
          _merchant: string
        }
        Returns: Json
      }
      qard_prepare_cards: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      qard_purge_movimientos_antiguos: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      qard_rate_limit_check: {
        Args: {
          _accion: string
          _max?: number
          _user_id: string
          _ventana_seg?: number
        }
        Returns: boolean
      }
      qard_rate_limit_purge: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      qard_recargas_mes: { Args: { _user_id: string }; Returns: number }
      qard_refund_action: {
        Args: {
          _action: string
          _amount?: number
          _approve?: boolean
          _reason?: string
          _request: string
        }
        Returns: Json
      }
      qard_refund_admin_force: {
        Args: {
          _amount: number
          _key: string
          _movement: string
          _reason: string
        }
        Returns: Json
      }
      qard_refund_context: { Args: { _movement: string }; Returns: Json }
      qard_refund_decide: {
        Args: {
          _amount?: number
          _approve: boolean
          _reason?: string
          _request: string
        }
        Returns: Json
      }
      qard_refund_disputes: { Args: { _offset?: number }; Returns: Json }
      qard_refund_list: {
        Args: { _ambito: string; _offset?: number; _sub?: string }
        Returns: Json
      }
      qard_refund_original: { Args: { _id: string }; Returns: Json }
      qard_refund_pair: { Args: { _id: string }; Returns: Json }
      qard_refund_payments: {
        Args: { _folio?: string; _offset?: number }
        Returns: Json
      }
      qard_refund_remaining: { Args: { _id: string }; Returns: number }
      qard_refund_submit: {
        Args: {
          _amount: number
          _key: string
          _movement: string
          _reason: string
        }
        Returns: string
      }
      qard_registrar_empresa_efirma: {
        Args: {
          _razon_social: string
          _representante: string
          _rfc: string
          _tipo: string
          _vence: string
        }
        Returns: undefined
      }
      qard_revertir_pago_servicio: {
        Args: { _motivo: string; _pago_id: string }
        Returns: Json
      }
      qard_sello_set: {
        Args: { _categoria: string; _on: boolean }
        Returns: string[]
      }
      qard_sellos_publicos: {
        Args: { _ids: string[] }
        Returns: {
          sellos: string[]
          user_id: string
        }[]
      }
      qard_sub_qr_rotar_cvv: {
        Args: { _nuevo_cvv?: string; _sub_qr_id: string }
        Returns: string
      }
      qard_sub_set_estado: {
        Args: { _estado: string; _sub_qr_id: string }
        Returns: string
      }
      qard_transfer_p2p: {
        Args: {
          _cvv: string
          _from_numero16: string
          _monto: number
          _to_numero16: string
        }
        Returns: Json
      }
      qard_transferir_a_sub: {
        Args: { _monto_mxn: number; _sub_qr_id: string }
        Returns: {
          saldo_sub: number
          saldo_wallet: number
        }[]
      }
      qard_verificar_sub_qr: {
        Args: {
          _curp_enc: string
          _curp_hash: string
          _nombre: string
          _sub_qr_id: string
          _user_id: string
        }
        Returns: {
          costo: number
          saldo_wallet: number
        }[]
      }
      registrar_concesionario: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reset_order_sequence: {
        Args: { proveedor_id_param: string }
        Returns: undefined
      }
      revisar_codigo_proveedor: { Args: { _codigo: string }; Returns: Json }
      rpc_aforo_manual: {
        Args: { _delta: number; _viaje_id: string }
        Returns: Json
      }
      rpc_cobro_qr_scan: {
        Args: {
          _fuente?: string
          _lat: number
          _lng: number
          _qr_token: string
          _unidad_id: string
        }
        Returns: Json
      }
      rpc_producto_set_geocercas_cobro: {
        Args: { _producto_id: string; _sentido: string; _zonas: Json }
        Returns: undefined
      }
      rpc_qard_scan_foraneo: {
        Args: {
          _lat: number
          _lng: number
          _qard_number: string
          _viaje_id: string
        }
        Returns: Json
      }
      rpc_registrar_punto_traza: {
        Args: {
          _lat: number
          _lng: number
          _lugar?: string
          _target_qard: string
          _tipo?: string
        }
        Returns: Json
      }
      rpc_route_set_paradas: {
        Args: { _paradas: Json; _producto_id: string }
        Returns: number
      }
      rpc_route_set_tarifas: {
        Args: { _producto_id: string; _tarifas: Json }
        Returns: number
      }
      rpc_unidad_set_geocercas_cobro: {
        Args: { _sentido: string; _unidad_id: string; _zonas: Json }
        Returns: number
      }
      rpc_unidad_set_puntos_ab: {
        Args: {
          _a_lat: number
          _a_lng: number
          _b_lat: number
          _b_lng: number
          _radio: number
          _unidad_id: string
        }
        Returns: string
      }
      rpc_unidad_set_waypoints: {
        Args: { _unidad_id: string; _viaje_tipo: string; _waypoints: Json }
        Returns: number
      }
      save_private_route_trace: {
        Args: { _filename: string; _geojson: Json; _producto_id: string }
        Returns: {
          id: string
        }[]
      }
      save_route_endpoints: {
        Args: {
          _destination_lat: number
          _destination_lng: number
          _origin_lat: number
          _origin_lng: number
          _producto_id: string
          _radius_m?: number
        }
        Returns: string[]
      }
      sec_can_view_proveedor: {
        Args: { _id: string; _owner: string }
        Returns: boolean
      }
      sec_is_client: { Args: Record<PropertyKey, never>; Returns: boolean }
      set_tipo_proveedor: { Args: { _tipo: string }; Returns: undefined }
      terminal_accept: { Args: { _id: string }; Returns: undefined }
      terminal_accept_invite: { Args: { _token: string }; Returns: undefined }
      terminal_business_snapshot: { Args: { _code?: string }; Returns: Json }
      terminal_chofer_action: {
        Args: {
          _action: string
          _assignment?: string
          _direction?: string
          _lat?: number
          _lng?: number
          _reason?: string
          _session?: string
        }
        Returns: Json
      }
      terminal_chofer_scan: {
        Args: { _lat: number; _lng: number; _qard: string; _viaje: string }
        Returns: Json
      }
      terminal_chofer_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      terminal_chofer_start_route: {
        Args: {
          _assignment: string
          _direction?: string
          _lat?: number
          _lng?: number
          _producto: string
        }
        Returns: Json
      }
      terminal_chofer_switch_route: {
        Args: {
          _direction?: string
          _lat?: number
          _lng?: number
          _producto: string
          _session: string
        }
        Returns: Json
      }
      terminal_has_access: {
        Args: { _code: string; _user_id: string }
        Returns: boolean
      }
      terminal_invite_phone: {
        Args: { _code: string; _phone: string }
        Returns: string
      }
      terminal_invite_sucursal: {
        Args: { _negocio: string; _phone: string }
        Returns: string
      }
      terminal_merchant_valid: { Args: { _user_id: string }; Returns: boolean }
      terminal_phone_matches: {
        Args: { _a: string; _b: string }
        Returns: boolean
      }
      terminal_reload: {
        Args: { _amount: number; _key: string; _number: string }
        Returns: Json
      }
      terminal_reload_quote: {
        Args: { _amount: number; _number: string }
        Returns: Json
      }
      terminal_review_note: {
        Args: { _id: string; _note: string }
        Returns: undefined
      }
      terminal_revoke_invite: { Args: { _id: string }; Returns: undefined }
      terminal_set_active: {
        Args: { _active: boolean; _invite_id: string }
        Returns: undefined
      }
      terminal_set_name: {
        Args: { _id: string; _name: string }
        Returns: undefined
      }
      terminal_submit_request: {
        Args: { _business_name: string; _documents: Json }
        Returns: string
      }
      unaccent: { Args: { "": string }; Returns: string }
      unlink_producto_from_ruta_maestra: {
        Args: { _producto_id: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      availability_status: "disponible" | "ocupado" | "no_disponible"
      citizen_report_category:
        | "bache"
        | "fuga_agua"
        | "fuga_drenaje"
        | "alumbrado"
        | "basura"
        | "semaforo"
      citizen_report_status: "active" | "resolved" | "hidden"
      citizen_vote_type: "confirm" | "resolve"
      commission_type: "account_opening" | "reload_fee" | "withdrawal_fee"
      provider_type: "taxi" | "ruta"
      ruta_solicitud_estado: "pending" | "approved" | "rejected"
      ruta_solicitud_tipo:
        | "renombrar"
        | "trazado"
        | "geocercas"
        | "precio"
        | "otro"
      subscription_status: "activa" | "vencida" | "pendiente"
      user_role: "admin" | "cliente" | "proveedor"
      user_status: "available" | "busy" | "offline"
      user_type: "cliente" | "proveedor" | "empresa"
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
      app_role: ["admin", "moderator", "user"],
      availability_status: ["disponible", "ocupado", "no_disponible"],
      citizen_report_category: [
        "bache",
        "fuga_agua",
        "fuga_drenaje",
        "alumbrado",
        "basura",
        "semaforo",
      ],
      citizen_report_status: ["active", "resolved", "hidden"],
      citizen_vote_type: ["confirm", "resolve"],
      commission_type: ["account_opening", "reload_fee", "withdrawal_fee"],
      provider_type: ["taxi", "ruta"],
      ruta_solicitud_estado: ["pending", "approved", "rejected"],
      ruta_solicitud_tipo: [
        "renombrar",
        "trazado",
        "geocercas",
        "precio",
        "otro",
      ],
      subscription_status: ["activa", "vencida", "pendiente"],
      user_role: ["admin", "cliente", "proveedor"],
      user_status: ["available", "busy", "offline"],
      user_type: ["cliente", "proveedor", "empresa"],
    },
  },
} as const
