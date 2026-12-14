export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      absences: {
        Row: {
          created_at: string;
          id: string;
          note: string | null;
          occurred_on: string;
          quantity: number;
          student_id: string;
          subject_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          note?: string | null;
          occurred_on: string;
          quantity?: number;
          student_id: string;
          subject_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          note?: string | null;
          occurred_on?: string;
          quantity?: number;
          student_id?: string;
          subject_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "absences_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "absences_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "absence_summary";
            referencedColumns: ["subject_id"];
          },
          {
            foreignKeyName: "absences_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
      album_photos: {
        Row: {
          album_id: string;
          caption: string | null;
          created_at: string;
          file_path: string;
          file_size: number | null;
          height: number | null;
          id: string;
          review_note: string | null;
          status: string;
          thumb_path: string;
          uploaded_by: string | null;
          width: number | null;
        };
        ComputedFields: never;
        Insert: {
          album_id: string;
          caption?: string | null;
          created_at?: string;
          file_path: string;
          file_size?: number | null;
          height?: number | null;
          id?: string;
          review_note?: string | null;
          status?: string;
          thumb_path: string;
          uploaded_by?: string | null;
          width?: number | null;
        };
        Update: {
          album_id?: string;
          caption?: string | null;
          created_at?: string;
          file_path?: string;
          file_size?: number | null;
          height?: number | null;
          id?: string;
          review_note?: string | null;
          status?: string;
          thumb_path?: string;
          uploaded_by?: string | null;
          width?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "album_photos_album_id_fkey";
            columns: ["album_id"];
            isOneToOne: false;
            referencedRelation: "photo_albums";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "album_photos_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      announcement_deliveries: {
        Row: {
          announcement_id: string;
          attempts: number;
          channel: Database["public"]["Enums"]["delivery_channel"];
          created_at: string;
          id: string;
          last_error: string | null;
          provider_message_id: string | null;
          sent_at: string | null;
          status: Database["public"]["Enums"]["delivery_status"];
          student_id: string | null;
          target: string;
        };
        ComputedFields: never;
        Insert: {
          announcement_id: string;
          attempts?: number;
          channel: Database["public"]["Enums"]["delivery_channel"];
          created_at?: string;
          id?: string;
          last_error?: string | null;
          provider_message_id?: string | null;
          sent_at?: string | null;
          status?: Database["public"]["Enums"]["delivery_status"];
          student_id?: string | null;
          target: string;
        };
        Update: {
          announcement_id?: string;
          attempts?: number;
          channel?: Database["public"]["Enums"]["delivery_channel"];
          created_at?: string;
          id?: string;
          last_error?: string | null;
          provider_message_id?: string | null;
          sent_at?: string | null;
          status?: Database["public"]["Enums"]["delivery_status"];
          student_id?: string | null;
          target?: string;
        };
        Relationships: [
          {
            foreignKeyName: "announcement_deliveries_announcement_id_fkey";
            columns: ["announcement_id"];
            isOneToOne: false;
            referencedRelation: "announcements";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "announcement_deliveries_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      announcement_groups: {
        Row: {
          announcement_id: string;
          practical_group_id: string;
        };
        ComputedFields: never;
        Insert: {
          announcement_id: string;
          practical_group_id: string;
        };
        Update: {
          announcement_id?: string;
          practical_group_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "announcement_groups_announcement_id_fkey";
            columns: ["announcement_id"];
            isOneToOne: false;
            referencedRelation: "announcements";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "announcement_groups_practical_group_id_fkey";
            columns: ["practical_group_id"];
            isOneToOne: false;
            referencedRelation: "practical_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      announcements: {
        Row: {
          audience: Database["public"]["Enums"]["announcement_audience"];
          body_md: string;
          created_at: string;
          created_by: string | null;
          id: string;
          is_official: boolean;
          is_urgent: boolean;
          pinned: boolean;
          published_at: string | null;
          semester_id: string;
          send_email: boolean;
          send_whatsapp: boolean;
          status: Database["public"]["Enums"]["publish_status"];
          subject_id: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          audience?: Database["public"]["Enums"]["announcement_audience"];
          body_md: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_official?: boolean;
          is_urgent?: boolean;
          pinned?: boolean;
          published_at?: string | null;
          semester_id: string;
          send_email?: boolean;
          send_whatsapp?: boolean;
          status?: Database["public"]["Enums"]["publish_status"];
          subject_id?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          audience?: Database["public"]["Enums"]["announcement_audience"];
          body_md?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_official?: boolean;
          is_urgent?: boolean;
          pinned?: boolean;
          published_at?: string | null;
          semester_id?: string;
          send_email?: boolean;
          send_whatsapp?: boolean;
          status?: Database["public"]["Enums"]["publish_status"];
          subject_id?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "announcements_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "announcements_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "announcements_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "absence_summary";
            referencedColumns: ["subject_id"];
          },
          {
            foreignKeyName: "announcements_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
      app_settings: {
        Row: {
          key: string;
          updated_at: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          updated_at?: string;
          value: NonNullable<Json>;
        };
        Update: {
          key?: string;
          updated_at?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          data: NonNullable<Json>;
          entity: string;
          entity_id: string | null;
          id: number;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          data?: NonNullable<Json>;
          entity: string;
          entity_id?: string | null;
          id?: never;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          data?: NonNullable<Json>;
          entity?: string;
          entity_id?: string | null;
          id?: never;
        };
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      bank_statement_lines: {
        Row: {
          amount: number;
          batch_id: string;
          description: string;
          fingerprint: string;
          id: string;
          imported_at: string;
          imported_by: string | null;
          matched_fund_id: string | null;
          matched_student_id: string | null;
          posted_on: string;
          resolved_at: string | null;
          resolved_by: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          batch_id: string;
          description?: string;
          fingerprint: string;
          id?: string;
          imported_at?: string;
          imported_by?: string | null;
          matched_fund_id?: string | null;
          matched_student_id?: string | null;
          posted_on: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
        };
        Update: {
          amount?: number;
          batch_id?: string;
          description?: string;
          fingerprint?: string;
          id?: string;
          imported_at?: string;
          imported_by?: string | null;
          matched_fund_id?: string | null;
          matched_student_id?: string | null;
          posted_on?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bank_statement_lines_imported_by_fkey";
            columns: ["imported_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bank_statement_lines_matched_fund_id_fkey";
            columns: ["matched_fund_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bank_statement_lines_matched_student_id_fkey";
            columns: ["matched_student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bank_statement_lines_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      birthday_greetings: {
        Row: {
          sent_at: string;
          student_id: string;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          sent_at?: string;
          student_id: string;
          year: number;
        };
        Update: {
          sent_at?: string;
          student_id?: string;
          year?: number;
        };
        Relationships: [
          {
            foreignKeyName: "birthday_greetings_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      board_interests: {
        Row: {
          created_at: string;
          note: string | null;
          option: string | null;
          post_id: string;
          quantity: number;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          note?: string | null;
          option?: string | null;
          post_id: string;
          quantity?: number;
          student_id: string;
        };
        Update: {
          created_at?: string;
          note?: string | null;
          option?: string | null;
          post_id?: string;
          quantity?: number;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "board_interests_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "board_posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "board_interests_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      board_posts: {
        Row: {
          author_id: string;
          created_at: string;
          deadline: string | null;
          departure_info: string | null;
          description: string | null;
          id: string;
          kind: Database["public"]["Enums"]["board_kind"];
          min_quantity: number | null;
          neighborhood: string | null;
          options: string[];
          payment_info: string | null;
          photo_path: string | null;
          pickup_info: string | null;
          seats: number | null;
          semester_id: string;
          status: Database["public"]["Enums"]["board_status"];
          title: string;
          unit_price: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          created_at?: string;
          deadline?: string | null;
          departure_info?: string | null;
          description?: string | null;
          id?: string;
          kind: Database["public"]["Enums"]["board_kind"];
          min_quantity?: number | null;
          neighborhood?: string | null;
          options?: string[];
          payment_info?: string | null;
          photo_path?: string | null;
          pickup_info?: string | null;
          seats?: number | null;
          semester_id: string;
          status?: Database["public"]["Enums"]["board_status"];
          title: string;
          unit_price?: number | null;
          updated_at?: string;
        };
        Update: {
          author_id?: string;
          created_at?: string;
          deadline?: string | null;
          departure_info?: string | null;
          description?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["board_kind"];
          min_quantity?: number | null;
          neighborhood?: string | null;
          options?: string[];
          payment_info?: string | null;
          photo_path?: string | null;
          pickup_info?: string | null;
          seats?: number | null;
          semester_id?: string;
          status?: Database["public"]["Enums"]["board_status"];
          title?: string;
          unit_price?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "board_posts_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "board_posts_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      bot_auto_posts: {
        Row: {
          created_at: string;
          key: string;
          kind: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          key: string;
          kind: string;
        };
        Update: {
          created_at?: string;
          key?: string;
          kind?: string;
        };
        Relationships: [];
      };
      bot_messages: {
        Row: {
          body: string | null;
          created_at: string;
          direction: Database["public"]["Enums"]["message_direction"];
          id: string;
          kind: string;
          phone: string;
          student_id: string | null;
          zapi_message_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          created_at?: string;
          direction: Database["public"]["Enums"]["message_direction"];
          id?: string;
          kind?: string;
          phone: string;
          student_id?: string | null;
          zapi_message_id?: string | null;
        };
        Update: {
          body?: string | null;
          created_at?: string;
          direction?: Database["public"]["Enums"]["message_direction"];
          id?: string;
          kind?: string;
          phone?: string;
          student_id?: string | null;
          zapi_message_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "bot_messages_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      bot_sessions: {
        Row: {
          context: NonNullable<Json>;
          last_message_at: string;
          phone: string;
          state: string;
          student_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          context?: NonNullable<Json>;
          last_message_at?: string;
          phone: string;
          state?: string;
          student_id?: string | null;
        };
        Update: {
          context?: NonNullable<Json>;
          last_message_at?: string;
          phone?: string;
          state?: string;
          student_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "bot_sessions_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      calendar_events: {
        Row: {
          all_day: boolean;
          canceled_at: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          ends_at: string | null;
          ics_sequence: number;
          id: string;
          kind: Database["public"]["Enums"]["event_kind"];
          location: string | null;
          practical_group_id: string | null;
          semester_id: string;
          starts_at: string;
          subject_id: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          all_day?: boolean;
          canceled_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_at?: string | null;
          ics_sequence?: number;
          id?: string;
          kind: Database["public"]["Enums"]["event_kind"];
          location?: string | null;
          practical_group_id?: string | null;
          semester_id: string;
          starts_at: string;
          subject_id?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          all_day?: boolean;
          canceled_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_at?: string | null;
          ics_sequence?: number;
          id?: string;
          kind?: Database["public"]["Enums"]["event_kind"];
          location?: string | null;
          practical_group_id?: string | null;
          semester_id?: string;
          starts_at?: string;
          subject_id?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "calendar_events_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "calendar_events_practical_group_id_fkey";
            columns: ["practical_group_id"];
            isOneToOne: false;
            referencedRelation: "practical_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "calendar_events_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "calendar_events_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "absence_summary";
            referencedColumns: ["subject_id"];
          },
          {
            foreignKeyName: "calendar_events_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
      cash_entries: {
        Row: {
          amount: number;
          category: string;
          created_at: string;
          created_by: string | null;
          currency: string;
          description: string;
          direction: string;
          fund_id: string | null;
          id: string;
          occurred_on: string;
          receipt_path: string | null;
          statement_line_id: string | null;
          void_reason: string | null;
          voided_at: string | null;
          voided_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          category?: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          description: string;
          direction: string;
          fund_id?: string | null;
          id?: string;
          occurred_on?: string;
          receipt_path?: string | null;
          statement_line_id?: string | null;
          void_reason?: string | null;
          voided_at?: string | null;
          voided_by?: string | null;
        };
        Update: {
          amount?: number;
          category?: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          description?: string;
          direction?: string;
          fund_id?: string | null;
          id?: string;
          occurred_on?: string;
          receipt_path?: string | null;
          statement_line_id?: string | null;
          void_reason?: string | null;
          voided_at?: string | null;
          voided_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cash_entries_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cash_entries_fund_id_fkey";
            columns: ["fund_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cash_entries_statement_line_id_fkey";
            columns: ["statement_line_id"];
            isOneToOne: false;
            referencedRelation: "bank_statement_lines";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cash_entries_voided_by_fkey";
            columns: ["voided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      class_schedule: {
        Row: {
          ends_at: string;
          id: string;
          notes: string | null;
          practical_group_id: string | null;
          room: string | null;
          starts_at: string;
          subject_id: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          ends_at: string;
          id?: string;
          notes?: string | null;
          practical_group_id?: string | null;
          room?: string | null;
          starts_at: string;
          subject_id: string;
          weekday: number;
        };
        Update: {
          ends_at?: string;
          id?: string;
          notes?: string | null;
          practical_group_id?: string | null;
          room?: string | null;
          starts_at?: string;
          subject_id?: string;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: "class_schedule_practical_group_id_fkey";
            columns: ["practical_group_id"];
            isOneToOne: false;
            referencedRelation: "practical_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "class_schedule_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "absence_summary";
            referencedColumns: ["subject_id"];
          },
          {
            foreignKeyName: "class_schedule_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
      classified_reports: {
        Row: {
          classified_id: string;
          created_at: string;
          reason: string;
          reporter_id: string;
        };
        ComputedFields: never;
        Insert: {
          classified_id: string;
          created_at?: string;
          reason: string;
          reporter_id: string;
        };
        Update: {
          classified_id?: string;
          created_at?: string;
          reason?: string;
          reporter_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "classified_reports_classified_id_fkey";
            columns: ["classified_id"];
            isOneToOne: false;
            referencedRelation: "classifieds";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "classified_reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      classifieds: {
        Row: {
          author_id: string;
          body: string;
          category: Database["public"]["Enums"]["classified_category"];
          created_at: string;
          currency: string | null;
          expires_at: string;
          hidden_by: string | null;
          hidden_reason: string | null;
          id: string;
          photo_path: string | null;
          price: number | null;
          report_count: number;
          status: Database["public"]["Enums"]["classified_status"];
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body?: string;
          category: Database["public"]["Enums"]["classified_category"];
          created_at?: string;
          currency?: string | null;
          expires_at?: string;
          hidden_by?: string | null;
          hidden_reason?: string | null;
          id?: string;
          photo_path?: string | null;
          price?: number | null;
          report_count?: number;
          status?: Database["public"]["Enums"]["classified_status"];
          title: string;
          updated_at?: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          category?: Database["public"]["Enums"]["classified_category"];
          created_at?: string;
          currency?: string | null;
          expires_at?: string;
          hidden_by?: string | null;
          hidden_reason?: string | null;
          id?: string;
          photo_path?: string | null;
          price?: number | null;
          report_count?: number;
          status?: Database["public"]["Enums"]["classified_status"];
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "classifieds_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "classifieds_hidden_by_fkey";
            columns: ["hidden_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      crush_blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crush_blocks_blocked_id_fkey";
            columns: ["blocked_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "crush_blocks_blocker_id_fkey";
            columns: ["blocker_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      crush_poke_counts: {
        Row: {
          count: number;
          day: string;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          day: string;
          student_id: string;
        };
        Update: {
          count?: number;
          day?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crush_poke_counts_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      crush_pokes: {
        Row: {
          created_at: string;
          from_id: string;
          to_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          from_id: string;
          to_id: string;
        };
        Update: {
          created_at?: string;
          from_id?: string;
          to_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crush_pokes_from_id_fkey";
            columns: ["from_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "crush_pokes_to_id_fkey";
            columns: ["to_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      crush_profiles: {
        Row: {
          intent: string;
          joined_at: string;
          student_id: string;
          suspended_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          intent?: string;
          joined_at?: string;
          student_id: string;
          suspended_at?: string | null;
        };
        Update: {
          intent?: string;
          joined_at?: string;
          student_id?: string;
          suspended_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "crush_profiles_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      crush_reports: {
        Row: {
          created_at: string;
          id: string;
          reason: string;
          reported_id: string;
          reporter_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          reason: string;
          reported_id: string;
          reporter_id: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          reason?: string;
          reported_id?: string;
          reporter_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crush_reports_reported_id_fkey";
            columns: ["reported_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "crush_reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      delegate_questions: {
        Row: {
          add_to_kb: boolean;
          answer: string | null;
          answered_at: string | null;
          answered_by: string | null;
          created_at: string;
          id: string;
          phone: string | null;
          question: string;
          source: string;
          status: Database["public"]["Enums"]["question_status"];
          student_id: string | null;
          topic: string;
        };
        ComputedFields: never;
        Insert: {
          add_to_kb?: boolean;
          answer?: string | null;
          answered_at?: string | null;
          answered_by?: string | null;
          created_at?: string;
          id?: string;
          phone?: string | null;
          question: string;
          source?: string;
          status?: Database["public"]["Enums"]["question_status"];
          student_id?: string | null;
          topic?: string;
        };
        Update: {
          add_to_kb?: boolean;
          answer?: string | null;
          answered_at?: string | null;
          answered_by?: string | null;
          created_at?: string;
          id?: string;
          phone?: string | null;
          question?: string;
          source?: string;
          status?: Database["public"]["Enums"]["question_status"];
          student_id?: string | null;
          topic?: string;
        };
        Relationships: [
          {
            foreignKeyName: "delegate_questions_answered_by_fkey";
            columns: ["answered_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "delegate_questions_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      demand_status_history: {
        Row: {
          changed_at: string;
          changed_by: string | null;
          demand_id: string;
          id: string;
          note: string | null;
          status: Database["public"]["Enums"]["demand_status"];
        };
        ComputedFields: never;
        Insert: {
          changed_at?: string;
          changed_by?: string | null;
          demand_id: string;
          id?: string;
          note?: string | null;
          status: Database["public"]["Enums"]["demand_status"];
        };
        Update: {
          changed_at?: string;
          changed_by?: string | null;
          demand_id?: string;
          id?: string;
          note?: string | null;
          status?: Database["public"]["Enums"]["demand_status"];
        };
        Relationships: [
          {
            foreignKeyName: "demand_status_history_changed_by_fkey";
            columns: ["changed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "demand_status_history_demand_id_fkey";
            columns: ["demand_id"];
            isOneToOne: false;
            referencedRelation: "demands";
            referencedColumns: ["id"];
          },
        ];
      };
      demand_supports: {
        Row: {
          created_at: string;
          demand_id: string;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          demand_id: string;
          student_id: string;
        };
        Update: {
          created_at?: string;
          demand_id?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "demand_supports_demand_id_fkey";
            columns: ["demand_id"];
            isOneToOne: false;
            referencedRelation: "demands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "demand_supports_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      demands: {
        Row: {
          category: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          is_public: boolean;
          origin: string;
          response: string | null;
          semester_id: string;
          status: Database["public"]["Enums"]["demand_status"];
          support_count: number;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          is_public?: boolean;
          origin?: string;
          response?: string | null;
          semester_id: string;
          status?: Database["public"]["Enums"]["demand_status"];
          support_count?: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          is_public?: boolean;
          origin?: string;
          response?: string | null;
          semester_id?: string;
          status?: Database["public"]["Enums"]["demand_status"];
          support_count?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "demands_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "demands_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_files: {
        Row: {
          created_at: string;
          created_by: string | null;
          exam_id: string;
          file_name: string | null;
          file_path: string | null;
          file_size: number | null;
          id: string;
          mime_type: string | null;
          title: string;
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          exam_id: string;
          file_name?: string | null;
          file_path?: string | null;
          file_size?: number | null;
          id?: string;
          mime_type?: string | null;
          title: string;
          url?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          exam_id?: string;
          file_name?: string | null;
          file_path?: string | null;
          file_size?: number | null;
          id?: string;
          mime_type?: string | null;
          title?: string;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "exam_files_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_files_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id"];
          },
        ];
      };
      exams: {
        Row: {
          all_day: boolean;
          calendar_event_id: string | null;
          content_md: string | null;
          created_at: string;
          created_by: string | null;
          ends_at: string | null;
          id: string;
          kind: string;
          label: string | null;
          location: string | null;
          practical_group_id: string | null;
          published_at: string | null;
          semester_id: string;
          source: string;
          starts_at: string | null;
          status: string;
          subject_id: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          all_day?: boolean;
          calendar_event_id?: string | null;
          content_md?: string | null;
          created_at?: string;
          created_by?: string | null;
          ends_at?: string | null;
          id?: string;
          kind: string;
          label?: string | null;
          location?: string | null;
          practical_group_id?: string | null;
          published_at?: string | null;
          semester_id: string;
          source?: string;
          starts_at?: string | null;
          status?: string;
          subject_id: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          all_day?: boolean;
          calendar_event_id?: string | null;
          content_md?: string | null;
          created_at?: string;
          created_by?: string | null;
          ends_at?: string | null;
          id?: string;
          kind?: string;
          label?: string | null;
          location?: string | null;
          practical_group_id?: string | null;
          published_at?: string | null;
          semester_id?: string;
          source?: string;
          starts_at?: string | null;
          status?: string;
          subject_id?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "exams_calendar_event_id_fkey";
            columns: ["calendar_event_id"];
            isOneToOne: true;
            referencedRelation: "calendar_events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exams_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exams_practical_group_id_fkey";
            columns: ["practical_group_id"];
            isOneToOne: false;
            referencedRelation: "practical_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exams_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exams_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "absence_summary";
            referencedColumns: ["subject_id"];
          },
          {
            foreignKeyName: "exams_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exams_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      fee_presets: {
        Row: {
          amount: number;
          created_at: string;
          created_by: string | null;
          currency: string;
          id: string;
          label: string;
          note: string | null;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          id?: string;
          label: string;
          note?: string | null;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          id?: string;
          label?: string;
          note?: string | null;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fee_presets_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      feedback_rate_limits: {
        Row: {
          count: number;
          day: string;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          day: string;
          student_id: string;
        };
        Update: {
          count?: number;
          day?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "feedback_rate_limits_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      feedback_tickets: {
        Row: {
          body: string;
          category: string;
          created_at: string;
          demand_id: string | null;
          id: string;
          semester_id: string;
          staff_notes: string | null;
          status: Database["public"]["Enums"]["feedback_status"];
        };
        ComputedFields: never;
        Insert: {
          body: string;
          category?: string;
          created_at?: string;
          demand_id?: string | null;
          id?: string;
          semester_id: string;
          staff_notes?: string | null;
          status?: Database["public"]["Enums"]["feedback_status"];
        };
        Update: {
          body?: string;
          category?: string;
          created_at?: string;
          demand_id?: string | null;
          id?: string;
          semester_id?: string;
          staff_notes?: string | null;
          status?: Database["public"]["Enums"]["feedback_status"];
        };
        Relationships: [
          {
            foreignKeyName: "feedback_tickets_demand_id_fkey";
            columns: ["demand_id"];
            isOneToOne: false;
            referencedRelation: "demands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "feedback_tickets_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      fund_events: {
        Row: {
          action: string;
          actor_id: string | null;
          amount: number | null;
          created_at: string;
          detail: string | null;
          fund_id: string;
          id: number;
          subject_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          amount?: number | null;
          created_at?: string;
          detail?: string | null;
          fund_id: string;
          id?: never;
          subject_id?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          amount?: number | null;
          created_at?: string;
          detail?: string | null;
          fund_id?: string;
          id?: never;
          subject_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "fund_events_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fund_events_fund_id_fkey";
            columns: ["fund_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id"];
          },
        ];
      };
      fund_expenses: {
        Row: {
          amount: number;
          created_at: string;
          created_by: string | null;
          description: string;
          fund_id: string;
          id: string;
          receipt_path: string | null;
          spent_on: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          created_by?: string | null;
          description: string;
          fund_id: string;
          id?: string;
          receipt_path?: string | null;
          spent_on?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          fund_id?: string;
          id?: string;
          receipt_path?: string | null;
          spent_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fund_expenses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fund_expenses_fund_id_fkey";
            columns: ["fund_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id"];
          },
        ];
      };
      fund_participants: {
        Row: {
          amount: number | null;
          confirmed_at: string | null;
          confirmed_by: string | null;
          created_at: string;
          fund_id: string;
          method: Database["public"]["Enums"]["fund_method"] | null;
          note: string | null;
          proof_path: string | null;
          ref_cents: number | null;
          reported_at: string | null;
          status: Database["public"]["Enums"]["fund_payment_state"];
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount?: number | null;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          created_at?: string;
          fund_id: string;
          method?: Database["public"]["Enums"]["fund_method"] | null;
          note?: string | null;
          proof_path?: string | null;
          ref_cents?: number | null;
          reported_at?: string | null;
          status?: Database["public"]["Enums"]["fund_payment_state"];
          student_id: string;
        };
        Update: {
          amount?: number | null;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          created_at?: string;
          fund_id?: string;
          method?: Database["public"]["Enums"]["fund_method"] | null;
          note?: string | null;
          proof_path?: string | null;
          ref_cents?: number | null;
          reported_at?: string | null;
          status?: Database["public"]["Enums"]["fund_payment_state"];
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fund_participants_confirmed_by_fkey";
            columns: ["confirmed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fund_participants_fund_id_fkey";
            columns: ["fund_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fund_participants_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      funds: {
        Row: {
          amount_per_person: number | null;
          closed_note: string | null;
          created_at: string;
          currency: string;
          deadline: string | null;
          description: string | null;
          goal: number | null;
          id: string;
          organizer_id: string;
          other_payment: string | null;
          pix_city: string | null;
          pix_key: string | null;
          pix_name: string | null;
          semester_id: string;
          status: Database["public"]["Enums"]["fund_status"];
          title: string;
          unique_cents: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_per_person?: number | null;
          closed_note?: string | null;
          created_at?: string;
          currency?: string;
          deadline?: string | null;
          description?: string | null;
          goal?: number | null;
          id?: string;
          organizer_id: string;
          other_payment?: string | null;
          pix_city?: string | null;
          pix_key?: string | null;
          pix_name?: string | null;
          semester_id: string;
          status?: Database["public"]["Enums"]["fund_status"];
          title: string;
          unique_cents?: boolean;
          updated_at?: string;
        };
        Update: {
          amount_per_person?: number | null;
          closed_note?: string | null;
          created_at?: string;
          currency?: string;
          deadline?: string | null;
          description?: string | null;
          goal?: number | null;
          id?: string;
          organizer_id?: string;
          other_payment?: string | null;
          pix_city?: string | null;
          pix_key?: string | null;
          pix_name?: string | null;
          semester_id?: string;
          status?: Database["public"]["Enums"]["fund_status"];
          title?: string;
          unique_cents?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "funds_organizer_id_fkey";
            columns: ["organizer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "funds_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      invite_codes: {
        Row: {
          auto_approve: boolean;
          code: string;
          created_at: string;
          created_by: string | null;
          expires_at: string | null;
          id: string;
          max_uses: number | null;
          practical_group_id: string | null;
          revoked_at: string | null;
          semester_id: string;
          uses: number;
        };
        ComputedFields: never;
        Insert: {
          auto_approve?: boolean;
          code: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          max_uses?: number | null;
          practical_group_id?: string | null;
          revoked_at?: string | null;
          semester_id: string;
          uses?: number;
        };
        Update: {
          auto_approve?: boolean;
          code?: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          max_uses?: number | null;
          practical_group_id?: string | null;
          revoked_at?: string | null;
          semester_id?: string;
          uses?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invite_codes_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invite_codes_practical_group_id_fkey";
            columns: ["practical_group_id"];
            isOneToOne: false;
            referencedRelation: "practical_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invite_codes_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      kb_chunks: {
        Row: {
          chunk_index: number;
          content: string;
          created_at: string;
          document_id: string;
          embedding: string | null;
          fts: unknown;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          chunk_index: number;
          content: string;
          created_at?: string;
          document_id: string;
          embedding?: string | null;
          fts?: never;
          id?: string;
        };
        Update: {
          chunk_index?: number;
          content?: string;
          created_at?: string;
          document_id?: string;
          embedding?: string | null;
          fts?: never;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "kb_chunks_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "kb_documents";
            referencedColumns: ["id"];
          },
        ];
      };
      kb_documents: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          is_active: boolean;
          semester_id: string | null;
          source_id: string | null;
          source_type: Database["public"]["Enums"]["kb_source_type"];
          title: string;
          updated_at: string;
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          semester_id?: string | null;
          source_id?: string | null;
          source_type: Database["public"]["Enums"]["kb_source_type"];
          title: string;
          updated_at?: string;
          url?: string | null;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          semester_id?: string | null;
          source_id?: string | null;
          source_type?: Database["public"]["Enums"]["kb_source_type"];
          title?: string;
          updated_at?: string;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "kb_documents_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      materials: {
        Row: {
          created_at: string;
          description: string | null;
          file_name: string | null;
          file_path: string | null;
          file_size: number | null;
          id: string;
          kind: string;
          mime_type: string | null;
          review_note: string | null;
          semester_id: string;
          status: string;
          subject_id: string | null;
          title: string;
          updated_at: string;
          uploaded_by: string | null;
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          file_name?: string | null;
          file_path?: string | null;
          file_size?: number | null;
          id?: string;
          kind?: string;
          mime_type?: string | null;
          review_note?: string | null;
          semester_id: string;
          status?: string;
          subject_id?: string | null;
          title: string;
          updated_at?: string;
          uploaded_by?: string | null;
          url?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          file_name?: string | null;
          file_path?: string | null;
          file_size?: number | null;
          id?: string;
          kind?: string;
          mime_type?: string | null;
          review_note?: string | null;
          semester_id?: string;
          status?: string;
          subject_id?: string | null;
          title?: string;
          updated_at?: string;
          uploaded_by?: string | null;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "materials_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "materials_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "absence_summary";
            referencedColumns: ["subject_id"];
          },
          {
            foreignKeyName: "materials_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "materials_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      meeting_agenda_items: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          meeting_id: string;
          origin: string;
          outcome: string | null;
          proposed_by: string | null;
          sort_order: number;
          staff_note: string | null;
          status: string;
          support_count: number;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          meeting_id: string;
          origin?: string;
          outcome?: string | null;
          proposed_by?: string | null;
          sort_order?: number;
          staff_note?: string | null;
          status?: string;
          support_count?: number;
          title: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          meeting_id?: string;
          origin?: string;
          outcome?: string | null;
          proposed_by?: string | null;
          sort_order?: number;
          staff_note?: string | null;
          status?: string;
          support_count?: number;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meeting_agenda_items_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_agenda_items_proposed_by_fkey";
            columns: ["proposed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      meeting_item_supports: {
        Row: {
          created_at: string;
          item_id: string;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          item_id: string;
          student_id: string;
        };
        Update: {
          created_at?: string;
          item_id?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meeting_item_supports_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: false;
            referencedRelation: "meeting_agenda_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_item_supports_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      meeting_minutes: {
        Row: {
          attendees_count: number | null;
          body: string;
          file_name: string | null;
          file_path: string | null;
          meeting_id: string;
          published_at: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          attendees_count?: number | null;
          body?: string;
          file_name?: string | null;
          file_path?: string | null;
          meeting_id: string;
          published_at?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          attendees_count?: number | null;
          body?: string;
          file_name?: string | null;
          file_path?: string | null;
          meeting_id?: string;
          published_at?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "meeting_minutes_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: true;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_minutes_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      meetings: {
        Row: {
          calendar_event_id: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          kind: string;
          location: string | null;
          semester_id: string;
          starts_at: string;
          status: string;
          suggestions_open: boolean;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          calendar_event_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          kind?: string;
          location?: string | null;
          semester_id: string;
          starts_at: string;
          status?: string;
          suggestions_open?: boolean;
          title: string;
          updated_at?: string;
        };
        Update: {
          calendar_event_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          kind?: string;
          location?: string | null;
          semester_id?: string;
          starts_at?: string;
          status?: string;
          suggestions_open?: boolean;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meetings_calendar_event_id_fkey";
            columns: ["calendar_event_id"];
            isOneToOne: false;
            referencedRelation: "calendar_events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      partners: {
        Row: {
          address: string | null;
          category: string;
          coupon_code: string | null;
          created_at: string;
          description: string | null;
          discount: string;
          how_to_use: string | null;
          id: string;
          instagram: string | null;
          is_active: boolean;
          logo_path: string | null;
          name: string;
          sort_order: number;
          url: string | null;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          category: string;
          coupon_code?: string | null;
          created_at?: string;
          description?: string | null;
          discount: string;
          how_to_use?: string | null;
          id?: string;
          instagram?: string | null;
          is_active?: boolean;
          logo_path?: string | null;
          name: string;
          sort_order?: number;
          url?: string | null;
          valid_until?: string | null;
        };
        Update: {
          address?: string | null;
          category?: string;
          coupon_code?: string | null;
          created_at?: string;
          description?: string | null;
          discount?: string;
          how_to_use?: string | null;
          id?: string;
          instagram?: string | null;
          is_active?: boolean;
          logo_path?: string | null;
          name?: string;
          sort_order?: number;
          url?: string | null;
          valid_until?: string | null;
        };
        Relationships: [];
      };
      photo_albums: {
        Row: {
          accepts_uploads: boolean;
          cover_photo_id: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          event_date: string;
          id: string;
          location: string | null;
          semester_id: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accepts_uploads?: boolean;
          cover_photo_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          event_date: string;
          id?: string;
          location?: string | null;
          semester_id?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          accepts_uploads?: boolean;
          cover_photo_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          event_date?: string;
          id?: string;
          location?: string | null;
          semester_id?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_albums_cover_fkey";
            columns: ["cover_photo_id"];
            isOneToOne: false;
            referencedRelation: "album_photos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "photo_albums_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "photo_albums_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      poll_alert_rules: {
        Row: {
          id: string;
          option_id: string;
          poll_id: string;
          threshold: number;
          triggered_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          option_id: string;
          poll_id: string;
          threshold: number;
          triggered_at?: string | null;
        };
        Update: {
          id?: string;
          option_id?: string;
          poll_id?: string;
          threshold?: number;
          triggered_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "poll_alert_rules_option_id_fkey";
            columns: ["option_id"];
            isOneToOne: false;
            referencedRelation: "poll_option_tally";
            referencedColumns: ["option_id"];
          },
          {
            foreignKeyName: "poll_alert_rules_option_id_fkey";
            columns: ["option_id"];
            isOneToOne: false;
            referencedRelation: "poll_options";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "poll_alert_rules_poll_id_fkey";
            columns: ["poll_id"];
            isOneToOne: false;
            referencedRelation: "polls";
            referencedColumns: ["id"];
          },
        ];
      };
      poll_dossiers: {
        Row: {
          content_md: string;
          generated_at: string;
          generated_by: string | null;
          pdf_path: string | null;
          poll_id: string;
        };
        ComputedFields: never;
        Insert: {
          content_md: string;
          generated_at?: string;
          generated_by?: string | null;
          pdf_path?: string | null;
          poll_id: string;
        };
        Update: {
          content_md?: string;
          generated_at?: string;
          generated_by?: string | null;
          pdf_path?: string | null;
          poll_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "poll_dossiers_generated_by_fkey";
            columns: ["generated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "poll_dossiers_poll_id_fkey";
            columns: ["poll_id"];
            isOneToOne: true;
            referencedRelation: "polls";
            referencedColumns: ["id"];
          },
        ];
      };
      poll_options: {
        Row: {
          id: string;
          label: string;
          poll_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          label: string;
          poll_id: string;
          position: number;
        };
        Update: {
          id?: string;
          label?: string;
          poll_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "poll_options_poll_id_fkey";
            columns: ["poll_id"];
            isOneToOne: false;
            referencedRelation: "polls";
            referencedColumns: ["id"];
          },
        ];
      };
      poll_topics: {
        Row: {
          category: Database["public"]["Enums"]["poll_category"];
          cooldown_minutes: number;
          default_alert_votes: number | null;
          default_duration_min: number;
          is_active: boolean;
          key: string;
          label: string;
          last_published_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          category: Database["public"]["Enums"]["poll_category"];
          cooldown_minutes?: number;
          default_alert_votes?: number | null;
          default_duration_min?: number;
          is_active?: boolean;
          key: string;
          label: string;
          last_published_at?: string | null;
        };
        Update: {
          category?: Database["public"]["Enums"]["poll_category"];
          cooldown_minutes?: number;
          default_alert_votes?: number | null;
          default_duration_min?: number;
          is_active?: boolean;
          key?: string;
          label?: string;
          last_published_at?: string | null;
        };
        Relationships: [];
      };
      poll_votes: {
        Row: {
          poll_id: string;
          selected_option_ids: string[];
          student_id: string | null;
          voted_at: string;
          voter_phone: string;
        };
        ComputedFields: never;
        Insert: {
          poll_id: string;
          selected_option_ids?: string[];
          student_id?: string | null;
          voted_at?: string;
          voter_phone: string;
        };
        Update: {
          poll_id?: string;
          selected_option_ids?: string[];
          student_id?: string | null;
          voted_at?: string;
          voter_phone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "poll_votes_poll_id_fkey";
            columns: ["poll_id"];
            isOneToOne: false;
            referencedRelation: "polls";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "poll_votes_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      polls: {
        Row: {
          ai_metadata: NonNullable<Json>;
          approved_at: string | null;
          approved_by: string | null;
          category: Database["public"]["Enums"]["poll_category"];
          closed_at: string | null;
          closes_at: string | null;
          created_at: string;
          duplicate_of: string | null;
          id: string;
          opens_at: string | null;
          question: string;
          quorum_base: number | null;
          quorum_pct: number;
          quorum_reached: boolean | null;
          quorum_target: number | null;
          rejected_reason: string | null;
          reminder_sent_at: string | null;
          request_source: Database["public"]["Enums"]["request_source"];
          request_text: string | null;
          requested_by_student_id: string | null;
          selectable_count: number;
          semester_id: string;
          short_code: number;
          status: Database["public"]["Enums"]["poll_status"];
          summary_text: string | null;
          topic_key: string | null;
          total_votes: number | null;
          zapi_group_id: string | null;
          zapi_message_id: string | null;
          zapi_zaap_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          ai_metadata?: NonNullable<Json>;
          approved_at?: string | null;
          approved_by?: string | null;
          category: Database["public"]["Enums"]["poll_category"];
          closed_at?: string | null;
          closes_at?: string | null;
          created_at?: string;
          duplicate_of?: string | null;
          id?: string;
          opens_at?: string | null;
          question: string;
          quorum_base?: number | null;
          quorum_pct?: number;
          quorum_reached?: boolean | null;
          quorum_target?: never;
          rejected_reason?: string | null;
          reminder_sent_at?: string | null;
          request_source?: Database["public"]["Enums"]["request_source"];
          request_text?: string | null;
          requested_by_student_id?: string | null;
          selectable_count?: number;
          semester_id: string;
          short_code?: never;
          status?: Database["public"]["Enums"]["poll_status"];
          summary_text?: string | null;
          topic_key?: string | null;
          total_votes?: number | null;
          zapi_group_id?: string | null;
          zapi_message_id?: string | null;
          zapi_zaap_id?: string | null;
        };
        Update: {
          ai_metadata?: NonNullable<Json>;
          approved_at?: string | null;
          approved_by?: string | null;
          category?: Database["public"]["Enums"]["poll_category"];
          closed_at?: string | null;
          closes_at?: string | null;
          created_at?: string;
          duplicate_of?: string | null;
          id?: string;
          opens_at?: string | null;
          question?: string;
          quorum_base?: number | null;
          quorum_pct?: number;
          quorum_reached?: boolean | null;
          quorum_target?: never;
          rejected_reason?: string | null;
          reminder_sent_at?: string | null;
          request_source?: Database["public"]["Enums"]["request_source"];
          request_text?: string | null;
          requested_by_student_id?: string | null;
          selectable_count?: number;
          semester_id?: string;
          short_code?: never;
          status?: Database["public"]["Enums"]["poll_status"];
          summary_text?: string | null;
          topic_key?: string | null;
          total_votes?: number | null;
          zapi_group_id?: string | null;
          zapi_message_id?: string | null;
          zapi_zaap_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "polls_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "polls_duplicate_of_fkey";
            columns: ["duplicate_of"];
            isOneToOne: false;
            referencedRelation: "polls";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "polls_requested_by_student_id_fkey";
            columns: ["requested_by_student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "polls_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "polls_topic_key_fkey";
            columns: ["topic_key"];
            isOneToOne: false;
            referencedRelation: "poll_topics";
            referencedColumns: ["key"];
          },
        ];
      };
      post_comments: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          post_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
          post_id: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          post_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_comments_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
        ];
      };
      post_likes: {
        Row: {
          created_at: string;
          post_id: string;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          student_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_likes_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      post_reports: {
        Row: {
          created_at: string;
          post_id: string;
          reason: string;
          reporter_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          reason: string;
          reporter_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          reason?: string;
          reporter_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_reports_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      posts: {
        Row: {
          author_id: string;
          body: string;
          comment_count: number;
          created_at: string;
          hidden_reason: string | null;
          id: string;
          kind: Database["public"]["Enums"]["post_kind"];
          kudos_to: string | null;
          like_count: number;
          photo_path: string | null;
          report_count: number;
          status: Database["public"]["Enums"]["post_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          comment_count?: number;
          created_at?: string;
          hidden_reason?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["post_kind"];
          kudos_to?: string | null;
          like_count?: number;
          photo_path?: string | null;
          report_count?: number;
          status?: Database["public"]["Enums"]["post_status"];
          updated_at?: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          comment_count?: number;
          created_at?: string;
          hidden_reason?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["post_kind"];
          kudos_to?: string | null;
          like_count?: number;
          photo_path?: string | null;
          report_count?: number;
          status?: Database["public"]["Enums"]["post_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "posts_kudos_to_fkey";
            columns: ["kudos_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      practical_groups: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          semester_id: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          semester_id: string;
          sort_order?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          semester_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "practical_groups_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          avatar_path: string | null;
          bio: string | null;
          calendar_token: string;
          can_help: string[];
          carpool: boolean;
          city: string | null;
          consent_at: string | null;
          created_at: string;
          display_name: string | null;
          full_name: string;
          hide_contact: boolean;
          home_layout: Json | null;
          hometown: string | null;
          id: string;
          instagram: string | null;
          interests: string[];
          is_tutor: boolean;
          languages: string[];
          needs_help: string[];
          neighborhood: string | null;
          role: Database["public"]["Enums"]["user_role"];
          status: Database["public"]["Enums"]["profile_status"];
          tags: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          avatar_path?: string | null;
          bio?: string | null;
          calendar_token?: string;
          can_help?: string[];
          carpool?: boolean;
          city?: string | null;
          consent_at?: string | null;
          created_at?: string;
          display_name?: string | null;
          full_name?: string;
          hide_contact?: boolean;
          home_layout?: Json | null;
          hometown?: string | null;
          id: string;
          instagram?: string | null;
          interests?: string[];
          is_tutor?: boolean;
          languages?: string[];
          needs_help?: string[];
          neighborhood?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          status?: Database["public"]["Enums"]["profile_status"];
          tags?: string[];
          updated_at?: string;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          avatar_path?: string | null;
          bio?: string | null;
          calendar_token?: string;
          can_help?: string[];
          carpool?: boolean;
          city?: string | null;
          consent_at?: string | null;
          created_at?: string;
          display_name?: string | null;
          full_name?: string;
          hide_contact?: boolean;
          home_layout?: Json | null;
          hometown?: string | null;
          id?: string;
          instagram?: string | null;
          interests?: string[];
          is_tutor?: boolean;
          languages?: string[];
          needs_help?: string[];
          neighborhood?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          status?: Database["public"]["Enums"]["profile_status"];
          tags?: string[];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      quick_links: {
        Row: {
          body_md: string | null;
          category: Database["public"]["Enums"]["link_category"];
          created_at: string;
          id: string;
          include_in_kb: boolean;
          is_published: boolean;
          semester_id: string | null;
          sort_order: number;
          title: string;
          updated_at: string;
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          body_md?: string | null;
          category: Database["public"]["Enums"]["link_category"];
          created_at?: string;
          id?: string;
          include_in_kb?: boolean;
          is_published?: boolean;
          semester_id?: string | null;
          sort_order?: number;
          title: string;
          updated_at?: string;
          url?: string | null;
        };
        Update: {
          body_md?: string | null;
          category?: Database["public"]["Enums"]["link_category"];
          created_at?: string;
          id?: string;
          include_in_kb?: boolean;
          is_published?: boolean;
          semester_id?: string | null;
          sort_order?: number;
          title?: string;
          updated_at?: string;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "quick_links_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      relationship_status: {
        Row: {
          status: string;
          student_id: string;
          updated_at: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          status: string;
          student_id: string;
          updated_at?: string;
          visibility?: string;
        };
        Update: {
          status?: string;
          student_id?: string;
          updated_at?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "relationship_status_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      semester_members: {
        Row: {
          joined_at: string;
          practical_group_id: string | null;
          semester_id: string;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          joined_at?: string;
          practical_group_id?: string | null;
          semester_id: string;
          student_id: string;
        };
        Update: {
          joined_at?: string;
          practical_group_id?: string | null;
          semester_id?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "semester_members_practical_group_id_fkey";
            columns: ["practical_group_id"];
            isOneToOne: false;
            referencedRelation: "practical_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "semester_members_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "semester_members_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      semesters: {
        Row: {
          code: string;
          created_at: string;
          ends_on: string;
          id: string;
          is_active: boolean;
          label: string;
          starts_on: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          ends_on: string;
          id?: string;
          is_active?: boolean;
          label: string;
          starts_on: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          ends_on?: string;
          id?: string;
          is_active?: boolean;
          label?: string;
          starts_on?: string;
        };
        Relationships: [];
      };
      student_private: {
        Row: {
          birth_date: string | null;
          email: string | null;
          phone_e164: string | null;
          student_id: string;
          updated_at: string;
          whatsapp_lid: string | null;
        };
        ComputedFields: never;
        Insert: {
          birth_date?: string | null;
          email?: string | null;
          phone_e164?: string | null;
          student_id: string;
          updated_at?: string;
          whatsapp_lid?: string | null;
        };
        Update: {
          birth_date?: string | null;
          email?: string | null;
          phone_e164?: string | null;
          student_id?: string;
          updated_at?: string;
          whatsapp_lid?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "student_private_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      subjects: {
        Row: {
          code: string | null;
          color: string | null;
          created_at: string;
          id: string;
          max_absence_pct: number;
          max_absences: number | null;
          name: string;
          professor: string | null;
          semester_id: string;
          total_classes: number;
        };
        ComputedFields: never;
        Insert: {
          code?: string | null;
          color?: string | null;
          created_at?: string;
          id?: string;
          max_absence_pct?: number;
          max_absences?: never;
          name: string;
          professor?: string | null;
          semester_id: string;
          total_classes: number;
        };
        Update: {
          code?: string | null;
          color?: string | null;
          created_at?: string;
          id?: string;
          max_absence_pct?: number;
          max_absences?: never;
          name?: string;
          professor?: string | null;
          semester_id?: string;
          total_classes?: number;
        };
        Relationships: [
          {
            foreignKeyName: "subjects_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      teacher_subjects: {
        Row: {
          created_at: string;
          subject_id: string;
          teacher_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          subject_id: string;
          teacher_id: string;
        };
        Update: {
          created_at?: string;
          subject_id?: string;
          teacher_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "teacher_subjects_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "absence_summary";
            referencedColumns: ["subject_id"];
          },
          {
            foreignKeyName: "teacher_subjects_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "teacher_subjects_teacher_id_fkey";
            columns: ["teacher_id"];
            isOneToOne: false;
            referencedRelation: "teachers";
            referencedColumns: ["id"];
          },
        ];
      };
      teachers: {
        Row: {
          consent_at: string;
          created_at: string;
          id: string;
          note: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          consent_at?: string;
          created_at?: string;
          id: string;
          note?: string | null;
          title?: string;
        };
        Update: {
          consent_at?: string;
          created_at?: string;
          id?: string;
          note?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "teachers_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      whatsapp_groups: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          kind: Database["public"]["Enums"]["wa_group_kind"];
          name: string;
          practical_group_id: string | null;
          semester_id: string;
          zapi_group_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["wa_group_kind"];
          name: string;
          practical_group_id?: string | null;
          semester_id: string;
          zapi_group_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["wa_group_kind"];
          name?: string;
          practical_group_id?: string | null;
          semester_id?: string;
          zapi_group_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "whatsapp_groups_practical_group_id_fkey";
            columns: ["practical_group_id"];
            isOneToOne: false;
            referencedRelation: "practical_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "whatsapp_groups_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      whatsapp_outbox: {
        Row: {
          attempts: number;
          created_at: string;
          id: string;
          is_reply: boolean;
          kind: string;
          last_error: string | null;
          locked_until: string | null;
          not_before: string;
          payload: NonNullable<Json>;
          priority: number;
          sent_at: string | null;
          source: string | null;
          status: Database["public"]["Enums"]["delivery_status"];
          to_id: string;
          zapi_message_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          id?: string;
          is_reply?: boolean;
          kind?: string;
          last_error?: string | null;
          locked_until?: string | null;
          not_before?: string;
          payload: NonNullable<Json>;
          priority?: number;
          sent_at?: string | null;
          source?: string | null;
          status?: Database["public"]["Enums"]["delivery_status"];
          to_id: string;
          zapi_message_id?: string | null;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          id?: string;
          is_reply?: boolean;
          kind?: string;
          last_error?: string | null;
          locked_until?: string | null;
          not_before?: string;
          payload?: NonNullable<Json>;
          priority?: number;
          sent_at?: string | null;
          source?: string | null;
          status?: Database["public"]["Enums"]["delivery_status"];
          to_id?: string;
          zapi_message_id?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      absence_summary: {
        Row: {
          max_absences: number | null;
          remaining: number | null;
          semester_id: string | null;
          student_id: string | null;
          subject_id: string | null;
          subject_name: string | null;
          used: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "absences_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subjects_semester_id_fkey";
            columns: ["semester_id"];
            isOneToOne: false;
            referencedRelation: "semesters";
            referencedColumns: ["id"];
          },
        ];
      };
      poll_option_tally: {
        Row: {
          label: string | null;
          option_id: string | null;
          poll_id: string | null;
          position: number | null;
          votes: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "poll_options_poll_id_fkey";
            columns: ["poll_id"];
            isOneToOne: false;
            referencedRelation: "polls";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      active_semester_id: { Args: Record<PropertyKey, never>; Returns: string };
      approved_member_count: {
        Args: { p_semester_id: string };
        Returns: number;
      };
      claim_whatsapp_outbox: {
        Args: {
          p_lease_seconds?: number;
          p_max_per_day: number;
          p_max_per_hour: number;
          p_min_gap_seconds?: number;
          p_only_replies?: boolean;
        };
        Returns: {
          attempts: number;
          created_at: string;
          id: string;
          is_reply: boolean;
          kind: string;
          last_error: string | null;
          locked_until: string | null;
          not_before: string;
          payload: NonNullable<Json>;
          priority: number;
          sent_at: string | null;
          source: string | null;
          status: Database["public"]["Enums"]["delivery_status"];
          to_id: string;
          zapi_message_id: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "whatsapp_outbox";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      crush_adult: { Args: { p_uid: string }; Returns: boolean };
      crush_candidates: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          bio: string;
          intent: string;
          interests: string[];
          joined_at: string;
          name: string;
          poked: boolean;
          relationship: string;
          student_id: string;
        }[];
      };
      crush_eligible: { Args: Record<PropertyKey, never>; Returns: boolean };
      crush_matches: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          instagram: string;
          matched_at: string;
          name: string;
          student_id: string;
        }[];
      };
      crush_pokes_left: { Args: Record<PropertyKey, never>; Returns: number };
      crush_secret_admirers: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      fund_free_cents: { Args: { p_fund: string }; Returns: number };
      exam_display_name: {
        Args: { p_kind: string; p_label: string };
        Returns: string;
      };
      get_decisions: {
        Args: { p_semester_id: string };
        Returns: {
          category: Database["public"]["Enums"]["poll_category"];
          closed_at: string;
          options: Json;
          poll_id: string;
          question: string;
          quorum_reached: boolean;
          quorum_target: number;
          total_votes: number;
        }[];
      };
      get_directory: {
        Args: { p_semester_id: string };
        Returns: {
          avatar_path: string;
          birthday_day_month: string;
          display_name: string;
          email: string;
          full_name: string;
          is_tutor: boolean;
          neighborhood: string;
          phone_e164: string;
          practical_group: string;
          practical_group_id: string;
          student_id: string;
          tags: string[];
        }[];
      };
      is_approved: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_teacher: { Args: Record<PropertyKey, never>; Returns: boolean };
      match_kb_chunks: {
        Args: { p_embedding: string; p_limit?: number };
        Returns: {
          chunk_id: string;
          content: string;
          document_id: string;
          similarity: number;
          title: string;
          url: string;
        }[];
      };
      register_teacher: {
        Args: {
          p_display_name: string;
          p_full_name: string;
          p_note: string;
          p_subject_ids: string[];
          p_title: string;
        };
        Returns: undefined;
      };
      search_kb: {
        Args: { p_limit?: number; p_query: string };
        Returns: {
          chunk_id: string;
          content: string;
          document_id: string;
          rank: number;
          title: string;
          url: string;
        }[];
      };
      search_kb_any: {
        Args: { p_limit?: number; p_query: string };
        Returns: {
          chunk_id: string;
          content: string;
          document_id: string;
          rank: number;
          title: string;
          url: string;
        }[];
      };
      teaches_subject: { Args: { p_subject_id: string }; Returns: boolean };
    };
    Enums: {
      announcement_audience: "all" | "groups";
      board_kind: "compra_coletiva" | "carona";
      board_status: "open" | "closed" | "canceled";
      classified_category:
        | "venda"
        | "procura"
        | "servico"
        | "moradia"
        | "carona"
        | "achados"
        | "outro";
      classified_status: "active" | "closed" | "hidden";
      delivery_channel: "whatsapp" | "email";
      delivery_status: "pending" | "sent" | "failed" | "skipped";
      demand_status:
        | "enviado_coordenacao"
        | "em_analise"
        | "resolvido"
        | "recusado";
      event_kind: "prova" | "entrega" | "feriado" | "aula_extra" | "outro";
      feedback_status: "new" | "triaged" | "converted" | "dismissed";
      fund_method: "pix" | "outro";
      fund_payment_state: "joined" | "reported" | "confirmed";
      fund_status: "open" | "closed" | "canceled";
      kb_source_type:
        | "announcement"
        | "link"
        | "event"
        | "schedule"
        | "faq"
        | "document"
        | "decision";
      link_category:
        | "secretaria"
        | "atestado"
        | "financeiro"
        | "materiais"
        | "mapa_salas"
        | "outro";
      message_direction: "in" | "out";
      poll_category: "clima_sala" | "oficial_academica";
      poll_status:
        | "draft"
        | "pending_approval"
        | "open"
        | "closed"
        | "rejected"
        | "canceled";
      post_kind: "post" | "kudos";
      post_status: "visible" | "hidden";
      profile_status: "pending" | "approved" | "rejected" | "blocked";
      publish_status: "draft" | "published" | "archived";
      question_status: "open" | "answered" | "closed";
      request_source: "text" | "audio" | "admin";
      user_role: "student" | "delegate" | "admin" | "teacher";
      wa_group_kind: "general" | "practical";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      announcement_audience: ["all", "groups"],
      board_kind: ["compra_coletiva", "carona"],
      board_status: ["open", "closed", "canceled"],
      classified_category: [
        "venda",
        "procura",
        "servico",
        "moradia",
        "carona",
        "achados",
        "outro",
      ],
      classified_status: ["active", "closed", "hidden"],
      delivery_channel: ["whatsapp", "email"],
      delivery_status: ["pending", "sent", "failed", "skipped"],
      demand_status: [
        "enviado_coordenacao",
        "em_analise",
        "resolvido",
        "recusado",
      ],
      event_kind: ["prova", "entrega", "feriado", "aula_extra", "outro"],
      feedback_status: ["new", "triaged", "converted", "dismissed"],
      fund_method: ["pix", "outro"],
      fund_payment_state: ["joined", "reported", "confirmed"],
      fund_status: ["open", "closed", "canceled"],
      kb_source_type: [
        "announcement",
        "link",
        "event",
        "schedule",
        "faq",
        "document",
        "decision",
      ],
      link_category: [
        "secretaria",
        "atestado",
        "financeiro",
        "materiais",
        "mapa_salas",
        "outro",
      ],
      message_direction: ["in", "out"],
      poll_category: ["clima_sala", "oficial_academica"],
      poll_status: [
        "draft",
        "pending_approval",
        "open",
        "closed",
        "rejected",
        "canceled",
      ],
      post_kind: ["post", "kudos"],
      post_status: ["visible", "hidden"],
      profile_status: ["pending", "approved", "rejected", "blocked"],
      publish_status: ["draft", "published", "archived"],
      question_status: ["open", "answered", "closed"],
      request_source: ["text", "audio", "admin"],
      user_role: ["student", "delegate", "admin", "teacher"],
      wa_group_kind: ["general", "practical"],
    },
  },
} as const;
