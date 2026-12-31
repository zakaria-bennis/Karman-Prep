export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      answer_choices: {
        Row: {
          choice_text: string;
          choice_table_data: Json | null;
          id: string;
          is_correct: boolean;
          letter: Database["public"]["Enums"]["answer_letter"];
          question_id: string;
          // ── v2 phase 5 additions ─────────────────────────
          raw_choice_text: string;
        };
        Insert: {
          choice_text: string;
          choice_table_data?: Json | null;
          id?: string;
          is_correct?: boolean;
          letter: Database["public"]["Enums"]["answer_letter"];
          question_id: string;
          // ── v2 phase 5 additions ─────────────────────────
          raw_choice_text: string;
        };
        Update: {
          choice_text?: string;
          choice_table_data?: Json | null;
          id?: string;
          is_correct?: boolean;
          letter?: Database["public"]["Enums"]["answer_letter"];
          question_id?: string;
          // ── v2 phase 5 additions ─────────────────────────
          raw_choice_text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "answer_choices_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "quiz_questions";
            referencedColumns: ["id"];
          },
        ];
      };
      attendance_logs: {
        Row: {
          booking_id: string;
          created_at: string;
          id: string;
          is_present: boolean | null;
          join_events: Json;
          leave_events: Json;
          manually_overridden: boolean;
          overridden_present: boolean | null;
          override_at: string | null;
          override_by: string | null;
          override_reason: string | null;
          student_id: string;
          total_duration_seconds: number;
          updated_at: string;
          zoom_meeting_id: string;
        };
        Insert: {
          booking_id: string;
          created_at?: string;
          id?: string;
          is_present?: boolean | null;
          join_events?: Json;
          leave_events?: Json;
          manually_overridden?: boolean;
          overridden_present?: boolean | null;
          override_at?: string | null;
          override_by?: string | null;
          override_reason?: string | null;
          student_id: string;
          total_duration_seconds?: number;
          updated_at?: string;
          zoom_meeting_id: string;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          id?: string;
          is_present?: boolean | null;
          join_events?: Json;
          leave_events?: Json;
          manually_overridden?: boolean;
          overridden_present?: boolean | null;
          override_at?: string | null;
          override_by?: string | null;
          override_reason?: string | null;
          student_id?: string;
          total_duration_seconds?: number;
          updated_at?: string;
          zoom_meeting_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_logs_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_logs_override_by_fkey";
            columns: ["override_by"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "attendance_logs_override_by_fkey";
            columns: ["override_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_logs_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "attendance_logs_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      bookings: {
        Row: {
          cal_booking_uid: string | null;
          cal_event_type_id: string | null;
          cancellation_email_sent: boolean;
          cancelled_at: string | null;
          cancelled_within_window: boolean | null;
          cohort_id: string | null;
          confirmation_email_sent: boolean;
          created_at: string;
          credit_forfeited: boolean;
          duration_minutes: number | null;
          id: string;
          payout_amount: number | null;
          payout_request_id: string | null;
          payout_status: string;
          note: string | null;
          plan_tier: string;
          recap_email_sent: boolean;
          recap_resend_message_id: string | null;
          recap_sent_at: string | null;
          reschedule_count: number;
          rescheduled_from: string | null;
          scheduled_end: string;
          scheduled_start: string;
          session_id: string | null;
          status: string;
          status_draft: Json | null;
          status_draft_created_at: string | null;
          status_draft_edited_at: string | null;
          status_pending: Json | null;
          status_pending_at: string | null;
          student_id: string;
          transcript: string | null;
          transcript_received_at: string | null;
          transcript_source: string | null;
          tutor_hours: number | null;
          tutor_id: string;
          updated_at: string;
          work_on: string[];
          zoom_join_url: string | null;
          zoom_meeting_id: string | null;
          zoom_start_url: string | null;
        };
        Insert: {
          cal_booking_uid?: string | null;
          cal_event_type_id?: string | null;
          cancellation_email_sent?: boolean;
          cancelled_at?: string | null;
          cancelled_within_window?: boolean | null;
          cohort_id?: string | null;
          confirmation_email_sent?: boolean;
          created_at?: string;
          credit_forfeited?: boolean;
          duration_minutes?: number | null;
          id?: string;
          payout_amount?: number | null;
          payout_request_id?: string | null;
          payout_status?: string;
          note?: string | null;
          plan_tier: string;
          recap_email_sent?: boolean;
          recap_resend_message_id?: string | null;
          recap_sent_at?: string | null;
          reschedule_count?: number;
          rescheduled_from?: string | null;
          scheduled_end: string;
          scheduled_start: string;
          session_id?: string | null;
          status?: string;
          status_draft?: Json | null;
          status_draft_created_at?: string | null;
          status_draft_edited_at?: string | null;
          status_pending?: Json | null;
          status_pending_at?: string | null;
          student_id: string;
          transcript?: string | null;
          transcript_received_at?: string | null;
          transcript_source?: string | null;
          tutor_hours?: number | null;
          tutor_id: string;
          updated_at?: string;
          work_on?: string[];
          zoom_join_url?: string | null;
          zoom_meeting_id?: string | null;
          zoom_start_url?: string | null;
        };
        Update: {
          cal_booking_uid?: string | null;
          cal_event_type_id?: string | null;
          cancellation_email_sent?: boolean;
          cancelled_at?: string | null;
          cancelled_within_window?: boolean | null;
          cohort_id?: string | null;
          confirmation_email_sent?: boolean;
          created_at?: string;
          credit_forfeited?: boolean;
          duration_minutes?: number | null;
          id?: string;
          payout_amount?: number | null;
          payout_request_id?: string | null;
          payout_status?: string;
          note?: string | null;
          plan_tier?: string;
          recap_email_sent?: boolean;
          recap_resend_message_id?: string | null;
          recap_sent_at?: string | null;
          reschedule_count?: number;
          rescheduled_from?: string | null;
          scheduled_end?: string;
          scheduled_start?: string;
          session_id?: string | null;
          status?: string;
          status_draft?: Json | null;
          status_draft_created_at?: string | null;
          status_draft_edited_at?: string | null;
          status_pending?: Json | null;
          status_pending_at?: string | null;
          student_id?: string;
          transcript?: string | null;
          transcript_received_at?: string | null;
          transcript_source?: string | null;
          tutor_hours?: number | null;
          tutor_id?: string;
          updated_at?: string;
          work_on?: string[];
          zoom_join_url?: string | null;
          zoom_meeting_id?: string | null;
          zoom_start_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "active_cohort_for_student";
            referencedColumns: ["cohort_id"];
          },
          {
            foreignKeyName: "bookings_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "cohorts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "bookings_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_tutor_id_fkey";
            columns: ["tutor_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "bookings_tutor_id_fkey";
            columns: ["tutor_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      calendar_feed_tokens: {
        Row: {
          created_at: string;
          token: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          token: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          token?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "calendar_feed_tokens_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      channel_mutes: {
        Row: {
          channel_id: string;
          created_at: string;
          id: string;
          muted_by: string;
          muted_until: string | null;
          reason: string | null;
          student_id: string;
        };
        Insert: {
          channel_id: string;
          created_at?: string;
          id?: string;
          muted_by: string;
          muted_until?: string | null;
          reason?: string | null;
          student_id: string;
        };
        Update: {
          channel_id?: string;
          created_at?: string;
          id?: string;
          muted_by?: string;
          muted_until?: string | null;
          reason?: string | null;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "channel_mutes_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "chat_channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "channel_mutes_muted_by_fkey";
            columns: ["muted_by"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "channel_mutes_muted_by_fkey";
            columns: ["muted_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "channel_mutes_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "channel_mutes_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_channels: {
        Row: {
          channel_type: string;
          cohort_id: string;
          created_at: string;
          display_name: string;
          id: string;
          slack_channel_id: string;
        };
        Insert: {
          channel_type: string;
          cohort_id: string;
          created_at?: string;
          display_name: string;
          id?: string;
          slack_channel_id: string;
        };
        Update: {
          channel_type?: string;
          cohort_id?: string;
          created_at?: string;
          display_name?: string;
          id?: string;
          slack_channel_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_channels_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "active_cohort_for_student";
            referencedColumns: ["cohort_id"];
          },
          {
            foreignKeyName: "chat_channels_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "cohorts";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_channel_reads: {
        Row: {
          channel_id: string;
          read_at: string;
          scope: string;
          user_id: string;
        };
        Insert: {
          channel_id: string;
          read_at?: string;
          scope: string;
          user_id: string;
        };
        Update: {
          channel_id?: string;
          read_at?: string;
          scope?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_channel_reads_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "chat_channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_channel_reads_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "chat_channel_reads_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_presence: {
        Row: {
          seen_at: string;
          typing_at: string | null;
          typing_in: string | null;
          user_id: string;
        };
        Insert: {
          seen_at?: string;
          typing_at?: string | null;
          typing_in?: string | null;
          user_id: string;
        };
        Update: {
          seen_at?: string;
          typing_at?: string | null;
          typing_in?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_presence_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "chat_presence_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_reactions: {
        Row: {
          created_at: string;
          message_id: string;
          message_kind: string;
          reaction: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          message_id: string;
          message_kind: string;
          reaction: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          message_id?: string;
          message_kind?: string;
          reaction?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_reactions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "chat_reactions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_standing: {
        Row: {
          integrity_strikes: number;
          paused_at: string | null;
          paused_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          integrity_strikes?: number;
          paused_at?: string | null;
          paused_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          integrity_strikes?: number;
          paused_at?: string | null;
          paused_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      chat_messages: {
        Row: {
          ai_flag_reason: string | null;
          ai_flagged: boolean;
          channel_id: string;
          client_msg_id: string | null;
          cohort_label: string | null;
          content: string | null;
          created_at: string;
          display_name_override: string | null;
          human_review_action: string | null;
          human_reviewed: boolean;
          human_reviewed_at: string | null;
          human_reviewed_by: string | null;
          id: string;
          is_anonymous: boolean;
          is_highlighted: boolean;
          is_pinned: boolean;
          keyword_flagged: boolean;
          media_urls: string[];
          message_type: string;
          moderation_status: string;
          parent_message_id: string | null;
          question: Json | null;
          rejection_message: string | null;
          sender_id: string;
          slack_message_ts: string;
          updated_at: string;
        };
        Insert: {
          ai_flag_reason?: string | null;
          ai_flagged?: boolean;
          channel_id: string;
          client_msg_id?: string | null;
          cohort_label?: string | null;
          content?: string | null;
          created_at?: string;
          display_name_override?: string | null;
          human_review_action?: string | null;
          human_reviewed?: boolean;
          human_reviewed_at?: string | null;
          human_reviewed_by?: string | null;
          id?: string;
          is_anonymous?: boolean;
          is_highlighted?: boolean;
          is_pinned?: boolean;
          keyword_flagged?: boolean;
          media_urls?: string[];
          message_type: string;
          moderation_status?: string;
          parent_message_id?: string | null;
          question?: Json | null;
          rejection_message?: string | null;
          sender_id: string;
          slack_message_ts: string;
          updated_at?: string;
        };
        Update: {
          ai_flag_reason?: string | null;
          ai_flagged?: boolean;
          channel_id?: string;
          client_msg_id?: string | null;
          cohort_label?: string | null;
          content?: string | null;
          created_at?: string;
          display_name_override?: string | null;
          human_review_action?: string | null;
          human_reviewed?: boolean;
          human_reviewed_at?: string | null;
          human_reviewed_by?: string | null;
          id?: string;
          is_anonymous?: boolean;
          is_highlighted?: boolean;
          is_pinned?: boolean;
          keyword_flagged?: boolean;
          media_urls?: string[];
          message_type?: string;
          moderation_status?: string;
          parent_message_id?: string | null;
          question?: Json | null;
          rejection_message?: string | null;
          sender_id?: string;
          slack_message_ts?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "chat_channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_messages_human_reviewed_by_fkey";
            columns: ["human_reviewed_by"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "chat_messages_human_reviewed_by_fkey";
            columns: ["human_reviewed_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_messages_parent_message_id_fkey";
            columns: ["parent_message_id"];
            isOneToOne: false;
            referencedRelation: "chat_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      cohort_homework: {
        Row: {
          assigned_at: string;
          body: string | null;
          cohort_id: string;
          created_at: string;
          created_by_user_id: string;
          due_at: string | null;
          id: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          assigned_at?: string;
          body?: string | null;
          cohort_id: string;
          created_at?: string;
          created_by_user_id: string;
          due_at?: string | null;
          id?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          assigned_at?: string;
          body?: string | null;
          cohort_id?: string;
          created_at?: string;
          created_by_user_id?: string;
          due_at?: string | null;
          id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cohort_homework_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "active_cohort_for_student";
            referencedColumns: ["cohort_id"];
          },
          {
            foreignKeyName: "cohort_homework_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "cohorts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cohort_homework_created_by_user_id_fkey";
            columns: ["created_by_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "cohort_homework_created_by_user_id_fkey";
            columns: ["created_by_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      cohort_deposits: {
        Row: {
          checkout_session_id: string;
          cohort_id: string | null;
          full_month_before: boolean;
          opens_at: string | null;
          paid_at: string;
          paid_in_full_at: string | null;
          program_id: string | null;
          start_day: string | null;
        };
        Insert: {
          checkout_session_id: string;
          cohort_id?: string | null;
          full_month_before?: boolean;
          opens_at?: string | null;
          paid_at?: string;
          paid_in_full_at?: string | null;
          program_id?: string | null;
          start_day?: string | null;
        };
        Update: {
          checkout_session_id?: string;
          cohort_id?: string | null;
          full_month_before?: boolean;
          opens_at?: string | null;
          paid_at?: string;
          paid_in_full_at?: string | null;
          program_id?: string | null;
          start_day?: string | null;
        };
        Relationships: [];
      };
      cohort_members: {
        Row: {
          cohort_id: string;
          joined_at: string;
          left_at: string | null;
          user_id: string;
        };
        Insert: {
          cohort_id: string;
          joined_at?: string;
          left_at?: string | null;
          user_id: string;
        };
        Update: {
          cohort_id?: string;
          joined_at?: string;
          left_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cohort_members_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "active_cohort_for_student";
            referencedColumns: ["cohort_id"];
          },
          {
            foreignKeyName: "cohort_members_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "cohorts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cohort_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "cohort_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      cohort_waitlist: {
        Row: {
          created_at: string;
          fulfilled_at: string | null;
          target_sat_date: string;
          target_tier: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          fulfilled_at?: string | null;
          target_sat_date: string;
          target_tier?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          fulfilled_at?: string | null;
          target_sat_date?: string;
          target_tier?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cohort_waitlist_target_sat_date_fkey";
            columns: ["target_sat_date"];
            isOneToOne: false;
            referencedRelation: "sat_dates";
            referencedColumns: ["test_date"];
          },
          {
            foreignKeyName: "cohort_waitlist_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "cohort_waitlist_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      cohorts: {
        Row: {
          archived_at: string | null;
          created_at: string;
          current_topic: string | null;
          ended_at: string | null;
          id: string;
          max_size: number;
          name: string;
          sat_date: string;
          setup_completed_at: string | null;
          status: string;
          tier: string;
          tutor_user_id: string;
        };
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          current_topic?: string | null;
          ended_at?: string | null;
          id?: string;
          max_size: number;
          name: string;
          sat_date: string;
          setup_completed_at?: string | null;
          status?: string;
          tier: string;
          tutor_user_id: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          current_topic?: string | null;
          ended_at?: string | null;
          id?: string;
          max_size?: number;
          name?: string;
          sat_date?: string;
          setup_completed_at?: string | null;
          status?: string;
          tier?: string;
          tutor_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cohorts_sat_date_fkey";
            columns: ["sat_date"];
            isOneToOne: false;
            referencedRelation: "sat_dates";
            referencedColumns: ["test_date"];
          },
          {
            foreignKeyName: "cohorts_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "cohorts_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      concepts: {
        Row: {
          difficulty: number;
          domain: string;
          id: string;
          node_position_x: number;
          node_position_y: number;
          prerequisite_ids: string[];
          title: string;
        };
        Insert: {
          difficulty: number;
          domain: string;
          id?: string;
          node_position_x?: number;
          node_position_y?: number;
          prerequisite_ids?: string[];
          title: string;
        };
        Update: {
          difficulty?: number;
          domain?: string;
          id?: string;
          node_position_x?: number;
          node_position_y?: number;
          prerequisite_ids?: string[];
          title?: string;
        };
        Relationships: [];
      };
      diagnostic_results: {
        Row: {
          domain_scores: Json;
          id: string;
          score_range_high: number;
          score_range_low: number;
          taken_at: string;
          user_id: string;
          weak_concepts: string[];
        };
        Insert: {
          domain_scores?: Json;
          id?: string;
          score_range_high: number;
          score_range_low: number;
          taken_at?: string;
          user_id: string;
          weak_concepts?: string[];
        };
        Update: {
          domain_scores?: Json;
          id?: string;
          score_range_high?: number;
          score_range_low?: number;
          taken_at?: string;
          user_id?: string;
          weak_concepts?: string[];
        };
        Relationships: [
          {
            foreignKeyName: "diagnostic_results_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "diagnostic_results_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      direct_messages: {
        Row: {
          ai_flag_reason: string | null;
          ai_flagged: boolean;
          client_msg_id: string | null;
          cohort_id: string | null;
          content: string | null;
          created_at: string;
          from_assistant: boolean;
          human_review_action: string | null;
          human_reviewed: boolean;
          human_reviewed_at: string | null;
          human_reviewed_by: string | null;
          id: string;
          keyword_flagged: boolean;
          media_urls: string[];
          moderation_status: string;
          parent_message_id: string | null;
          question: Json | null;
          read_at: string | null;
          recipient_id: string;
          rejection_message: string | null;
          sender_id: string;
          slack_dm_channel_id: string | null;
          slack_message_ts: string | null;
        };
        Insert: {
          ai_flag_reason?: string | null;
          ai_flagged?: boolean;
          client_msg_id?: string | null;
          cohort_id?: string | null;
          content?: string | null;
          created_at?: string;
          from_assistant?: boolean;
          human_review_action?: string | null;
          human_reviewed?: boolean;
          human_reviewed_at?: string | null;
          human_reviewed_by?: string | null;
          id?: string;
          keyword_flagged?: boolean;
          media_urls?: string[];
          moderation_status?: string;
          parent_message_id?: string | null;
          question?: Json | null;
          read_at?: string | null;
          recipient_id: string;
          rejection_message?: string | null;
          sender_id: string;
          slack_dm_channel_id?: string | null;
          slack_message_ts?: string | null;
        };
        Update: {
          ai_flag_reason?: string | null;
          ai_flagged?: boolean;
          client_msg_id?: string | null;
          cohort_id?: string | null;
          content?: string | null;
          created_at?: string;
          from_assistant?: boolean;
          human_review_action?: string | null;
          human_reviewed?: boolean;
          human_reviewed_at?: string | null;
          human_reviewed_by?: string | null;
          id?: string;
          keyword_flagged?: boolean;
          media_urls?: string[];
          moderation_status?: string;
          parent_message_id?: string | null;
          question?: Json | null;
          read_at?: string | null;
          recipient_id?: string;
          rejection_message?: string | null;
          sender_id?: string;
          slack_dm_channel_id?: string | null;
          slack_message_ts?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "direct_messages_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "active_cohort_for_student";
            referencedColumns: ["cohort_id"];
          },
          {
            foreignKeyName: "direct_messages_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "cohorts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "direct_messages_human_reviewed_by_fkey";
            columns: ["human_reviewed_by"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "direct_messages_human_reviewed_by_fkey";
            columns: ["human_reviewed_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "direct_messages_parent_message_id_fkey";
            columns: ["parent_message_id"];
            isOneToOne: false;
            referencedRelation: "direct_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "direct_messages_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "direct_messages_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      failed_emails: {
        Row: {
          attempts: number;
          booking_id: string | null;
          created_at: string;
          dedupe_key: string;
          given_up_at: string | null;
          id: string;
          kind: string;
          last_attempt_at: string;
          last_error: string | null;
          next_attempt_at: string;
          payload: Json;
          succeeded_at: string | null;
        };
        Insert: {
          attempts?: number;
          booking_id?: string | null;
          created_at?: string;
          dedupe_key: string;
          given_up_at?: string | null;
          id?: string;
          kind: string;
          last_attempt_at?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          payload: Json;
          succeeded_at?: string | null;
        };
        Update: {
          attempts?: number;
          booking_id?: string | null;
          created_at?: string;
          dedupe_key?: string;
          given_up_at?: string | null;
          id?: string;
          kind?: string;
          last_attempt_at?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          payload?: Json;
          succeeded_at?: string | null;
        };
        Relationships: [];
      };
      flagged_questions: {
        Row: {
          created_at: string | null;
          flag_note: string | null;
          id: string;
          node_id: string;
          question_id: string;
          resolved: boolean | null;
          resolved_at: string | null;
          resolved_by: string | null;
          student_id: string;
        };
        Insert: {
          created_at?: string | null;
          flag_note?: string | null;
          id?: string;
          node_id: string;
          question_id: string;
          resolved?: boolean | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          student_id: string;
        };
        Update: {
          created_at?: string | null;
          flag_note?: string | null;
          id?: string;
          node_id?: string;
          question_id?: string;
          resolved?: boolean | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "flagged_questions_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "quiz_questions";
            referencedColumns: ["id"];
          },
        ];
      };
      learn_checkpoint_attempts: {
        Row: {
          attempted_at: string | null;
          id: string;
          passed: boolean;
          score: number;
          subject: string;
          tier: number;
          user_id: string;
        };
        Insert: {
          attempted_at?: string | null;
          id?: string;
          passed?: boolean;
          score: number;
          subject: string;
          tier: number;
          user_id: string;
        };
        Update: {
          attempted_at?: string | null;
          id?: string;
          passed?: boolean;
          score?: number;
          subject?: string;
          tier?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      learn_node_status: {
        Row: {
          attempts: number | null;
          best_quiz_score: number | null;
          completed_at: string | null;
          confidence_band: string | null;
          consecutive_passes: number | null;
          id: string;
          last_quiz_score: number | null;
          node_id: string;
          score: number | null;
          status: string;
          updated_at: string | null;
          user_id: string;
          watch_percentage: number | null;
        };
        Insert: {
          attempts?: number | null;
          best_quiz_score?: number | null;
          completed_at?: string | null;
          confidence_band?: string | null;
          consecutive_passes?: number | null;
          id?: string;
          last_quiz_score?: number | null;
          node_id: string;
          score?: number | null;
          status?: string;
          updated_at?: string | null;
          user_id: string;
          watch_percentage?: number | null;
        };
        Update: {
          attempts?: number | null;
          best_quiz_score?: number | null;
          completed_at?: string | null;
          confidence_band?: string | null;
          consecutive_passes?: number | null;
          id?: string;
          last_quiz_score?: number | null;
          node_id?: string;
          score?: number | null;
          status?: string;
          updated_at?: string | null;
          user_id?: string;
          watch_percentage?: number | null;
        };
        Relationships: [];
      };
      marketing_leads: {
        Row: {
          created_at: string;
          details: Json;
          email: string;
          id: string;
          name: string | null;
          role: string | null;
          source: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          details?: Json;
          email: string;
          id?: string;
          name?: string | null;
          role?: string | null;
          source: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          details?: Json;
          email?: string;
          id?: string;
          name?: string | null;
          role?: string | null;
          source?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      moderation_actions: {
        Row: {
          action_type: string;
          admin_id: string;
          channel_id: string | null;
          created_at: string;
          dm_id: string | null;
          duration_minutes: number | null;
          id: string;
          message_id: string | null;
          reason: string | null;
          severity: string | null;
          target_student_id: string;
        };
        Insert: {
          action_type: string;
          admin_id: string;
          channel_id?: string | null;
          created_at?: string;
          dm_id?: string | null;
          duration_minutes?: number | null;
          id?: string;
          message_id?: string | null;
          reason?: string | null;
          severity?: string | null;
          target_student_id: string;
        };
        Update: {
          action_type?: string;
          admin_id?: string;
          channel_id?: string | null;
          created_at?: string;
          dm_id?: string | null;
          duration_minutes?: number | null;
          id?: string;
          message_id?: string | null;
          reason?: string | null;
          severity?: string | null;
          target_student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "moderation_actions_admin_id_fkey";
            columns: ["admin_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "moderation_actions_admin_id_fkey";
            columns: ["admin_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "moderation_actions_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "chat_channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "moderation_actions_dm_id_fkey";
            columns: ["dm_id"];
            isOneToOne: false;
            referencedRelation: "direct_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "moderation_actions_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "chat_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "moderation_actions_target_student_id_fkey";
            columns: ["target_student_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "moderation_actions_target_student_id_fkey";
            columns: ["target_student_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      node_content: {
        Row: {
          node_id: string;
          textbook_content: string | null;
          updated_at: string | null;
          updated_by: string | null;
          video_duration_seconds: number | null;
          video_storage_path: string | null;
          video_url: string | null;
        };
        Insert: {
          node_id: string;
          textbook_content?: string | null;
          updated_at?: string | null;
          updated_by?: string | null;
          video_duration_seconds?: number | null;
          video_storage_path?: string | null;
          video_url?: string | null;
        };
        Update: {
          node_id?: string;
          textbook_content?: string | null;
          updated_at?: string | null;
          updated_by?: string | null;
          video_duration_seconds?: number | null;
          video_storage_path?: string | null;
          video_url?: string | null;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          body: string | null;
          created_at: string | null;
          id: string;
          link: string | null;
          read: boolean;
          title: string;
          type: string;
          user_id: string;
        };
        Insert: {
          body?: string | null;
          created_at?: string | null;
          id?: string;
          link?: string | null;
          read?: boolean;
          title: string;
          type: string;
          user_id: string;
        };
        Update: {
          body?: string | null;
          created_at?: string | null;
          id?: string;
          link?: string | null;
          read?: boolean;
          title?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      parent_student_links: {
        Row: {
          created_at: string;
          parent_user_id: string;
          student_user_id: string;
        };
        Insert: {
          created_at?: string;
          parent_user_id: string;
          student_user_id: string;
        };
        Update: {
          created_at?: string;
          parent_user_id?: string;
          student_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "parent_student_links_parent_user_id_fkey";
            columns: ["parent_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "parent_student_links_parent_user_id_fkey";
            columns: ["parent_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "parent_student_links_student_user_id_fkey";
            columns: ["student_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "parent_student_links_student_user_id_fkey";
            columns: ["student_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      payout_requests: {
        Row: {
          application_fee_amount: number | null;
          approved_at: string | null;
          approved_by_user_id: string | null;
          booking_count: number | null;
          booking_ids: string[];
          cancelled_at: string | null;
          created_at: string | null;
          id: string;
          net_amount: number | null;
          notes: string | null;
          paid_at: string | null;
          payment_method: string;
          payout_method: string | null;
          requested_at: string | null;
          session_ids: string[] | null;
          status: string;
          stripe_payout_id: string | null;
          stripe_transfer_id: string | null;
          total_amount: number;
          total_hours: number;
          tutor_user_id: string;
          updated_at: string | null;
          zelle_recipient_email: string | null;
          zelle_recipient_phone: string | null;
        };
        Insert: {
          application_fee_amount?: number | null;
          approved_at?: string | null;
          approved_by_user_id?: string | null;
          booking_count?: number | null;
          booking_ids: string[];
          cancelled_at?: string | null;
          created_at?: string | null;
          id?: string;
          net_amount?: number | null;
          notes?: string | null;
          paid_at?: string | null;
          payment_method?: string;
          payout_method?: string | null;
          requested_at?: string | null;
          session_ids?: string[] | null;
          status?: string;
          stripe_payout_id?: string | null;
          stripe_transfer_id?: string | null;
          total_amount: number;
          total_hours: number;
          tutor_user_id: string;
          updated_at?: string | null;
          zelle_recipient_email?: string | null;
          zelle_recipient_phone?: string | null;
        };
        Update: {
          application_fee_amount?: number | null;
          approved_at?: string | null;
          approved_by_user_id?: string | null;
          booking_count?: number | null;
          booking_ids?: string[];
          cancelled_at?: string | null;
          created_at?: string | null;
          id?: string;
          net_amount?: number | null;
          notes?: string | null;
          paid_at?: string | null;
          payment_method?: string;
          payout_method?: string | null;
          requested_at?: string | null;
          session_ids?: string[] | null;
          status?: string;
          stripe_payout_id?: string | null;
          stripe_transfer_id?: string | null;
          total_amount?: number;
          total_hours?: number;
          tutor_user_id?: string;
          updated_at?: string | null;
          zelle_recipient_email?: string | null;
          zelle_recipient_phone?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payout_requests_approved_by_user_id_fkey";
            columns: ["approved_by_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "payout_requests_approved_by_user_id_fkey";
            columns: ["approved_by_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payout_requests_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "payout_requests_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      pdf_processing_jobs: {
        Row: {
          completed_at: string | null;
          csv_storage_paths: Json;
          error_message: string | null;
          id: string;
          imported_counts: Json;
          module_status: Json;
          pdf_page_count: number | null;
          pdf_size_bytes: number | null;
          pdf_storage_path: string;
          progress: Json;
          source_pdf: string;
          started_at: string | null;
          status: string;
          uploaded_at: string;
          uploaded_by_user_id: string;
        };
        Insert: {
          completed_at?: string | null;
          csv_storage_paths?: Json;
          error_message?: string | null;
          id?: string;
          imported_counts?: Json;
          module_status?: Json;
          pdf_page_count?: number | null;
          pdf_size_bytes?: number | null;
          pdf_storage_path: string;
          progress?: Json;
          source_pdf: string;
          started_at?: string | null;
          status?: string;
          uploaded_at?: string;
          uploaded_by_user_id: string;
        };
        Update: {
          completed_at?: string | null;
          csv_storage_paths?: Json;
          error_message?: string | null;
          id?: string;
          imported_counts?: Json;
          module_status?: Json;
          pdf_page_count?: number | null;
          pdf_size_bytes?: number | null;
          pdf_storage_path?: string;
          progress?: Json;
          source_pdf?: string;
          started_at?: string | null;
          status?: string;
          uploaded_at?: string;
          uploaded_by_user_id?: string;
        };
        Relationships: [];
      };
      private_hour_purchases: {
        Row: {
          amount_cents: number;
          created_at: string;
          hours: number;
          id: string;
          refunded_cents: number;
          stripe_payment_intent_id: string;
          user_id: string;
        };
        Insert: {
          amount_cents: number;
          created_at?: string;
          hours: number;
          id?: string;
          refunded_cents?: number;
          stripe_payment_intent_id: string;
          user_id: string;
        };
        Update: {
          amount_cents?: number;
          created_at?: string;
          hours?: number;
          id?: string;
          refunded_cents?: number;
          stripe_payment_intent_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "private_hour_purchases_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "private_hour_purchases_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      progress: {
        Row: {
          concept_id: string;
          id: string;
          last_visited: string | null;
          quiz_score: number | null;
          status: string;
          user_id: string;
        };
        Insert: {
          concept_id: string;
          id?: string;
          last_visited?: string | null;
          quiz_score?: number | null;
          status?: string;
          user_id: string;
        };
        Update: {
          concept_id?: string;
          id?: string;
          last_visited?: string | null;
          quiz_score?: number | null;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "progress_concept_id_fkey";
            columns: ["concept_id"];
            isOneToOne: false;
            referencedRelation: "concepts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "progress_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "progress_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      question_responses: {
        Row: {
          answered_at: string | null;
          attempt_id: string;
          student_id: string;
          difficulty_at_time: Database["public"]["Enums"]["question_difficulty"];
          flag_note: string | null;
          flagged: boolean | null;
          id: string;
          is_correct: boolean;
          question_id: string;
          response_time_seconds: number | null;
          student_answer: string;
        };
        Insert: {
          answered_at?: string | null;
          attempt_id: string;
          student_id?: string;
          difficulty_at_time: Database["public"]["Enums"]["question_difficulty"];
          flag_note?: string | null;
          flagged?: boolean | null;
          id?: string;
          is_correct: boolean;
          question_id: string;
          response_time_seconds?: number | null;
          student_answer: string;
        };
        Update: {
          answered_at?: string | null;
          attempt_id?: string;
          student_id?: string;
          difficulty_at_time?: Database["public"]["Enums"]["question_difficulty"];
          flag_note?: string | null;
          flagged?: boolean | null;
          id?: string;
          is_correct?: boolean;
          question_id?: string;
          response_time_seconds?: number | null;
          student_answer?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_responses_attempt_id_fkey";
            columns: ["attempt_id"];
            isOneToOne: false;
            referencedRelation: "quiz_attempts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_responses_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "quiz_questions";
            referencedColumns: ["id"];
          },
        ];
      };
      questions: {
        Row: {
          concept_id: string | null;
          correct_answer: string;
          difficulty: number;
          domain: string;
          id: string;
          options: string[];
          question_text: string;
        };
        Insert: {
          concept_id?: string | null;
          correct_answer: string;
          difficulty: number;
          domain: string;
          id?: string;
          options: string[];
          question_text: string;
        };
        Update: {
          concept_id?: string | null;
          correct_answer?: string;
          difficulty?: number;
          domain?: string;
          id?: string;
          options?: string[];
          question_text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "questions_concept_id_fkey";
            columns: ["concept_id"];
            isOneToOne: false;
            referencedRelation: "concepts";
            referencedColumns: ["id"];
          },
        ];
      };
      quiz_attempts: {
        Row: {
          adaptive_path: Json | null;
          attempt_number: number;
          completed_at: string | null;
          confidence_band: Database["public"]["Enums"]["confidence_band"] | null;
          id: string;
          node_id: string;
          questions_answered: number | null;
          questions_correct: number | null;
          score: number | null;
          started_at: string | null;
          student_id: string;
        };
        Insert: {
          adaptive_path?: Json | null;
          attempt_number?: number;
          completed_at?: string | null;
          confidence_band?: Database["public"]["Enums"]["confidence_band"] | null;
          id?: string;
          node_id: string;
          questions_answered?: number | null;
          questions_correct?: number | null;
          score?: number | null;
          started_at?: string | null;
          student_id: string;
        };
        Update: {
          adaptive_path?: Json | null;
          attempt_number?: number;
          completed_at?: string | null;
          confidence_band?: Database["public"]["Enums"]["confidence_band"] | null;
          id?: string;
          node_id?: string;
          questions_answered?: number | null;
          questions_correct?: number | null;
          score?: number | null;
          started_at?: string | null;
          student_id?: string;
        };
        Relationships: [];
      };
      question_history: {
        Row: {
          id: string;
          question_id: string;
          before_state: Json;
          after_state: Json;
          changed_fields: string[];
          edited_by: string;
          edit_source: "inspector" | "bulk" | "api" | "apply-fix" | "preview";
          edit_note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          before_state: Json;
          after_state: Json;
          changed_fields?: string[];
          edited_by: string;
          edit_source: "inspector" | "bulk" | "api" | "apply-fix" | "preview";
          edit_note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string;
          before_state?: Json;
          after_state?: Json;
          changed_fields?: string[];
          edited_by?: string;
          edit_source?: "inspector" | "bulk" | "api" | "apply-fix" | "preview";
          edit_note?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_history_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "quiz_questions";
            referencedColumns: ["id"];
          },
        ];
      };
      question_findings: {
        Row: {
          id: string;
          question_id: string;
          source: "auditor" | "grader";
          severity: "BLOCKING" | "WARNING" | "NOTICE";
          category: string;
          code: string;
          message: string;
          value: string | null;
          detail: Json | null;
          resolved_at: string | null;
          resolved_by: string | null;
          resolved_note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          source: "auditor" | "grader";
          severity: "BLOCKING" | "WARNING" | "NOTICE";
          category: string;
          code: string;
          message: string;
          value?: string | null;
          detail?: Json | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          resolved_note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string;
          source?: "auditor" | "grader";
          severity?: "BLOCKING" | "WARNING" | "NOTICE";
          category?: string;
          code?: string;
          message?: string;
          value?: string | null;
          detail?: Json | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          resolved_note?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_findings_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "quiz_questions";
            referencedColumns: ["id"];
          },
        ];
      };
      quiz_questions: {
        Row: {
          answer_format: Database["public"]["Enums"]["question_format"];
          answer_source: string | null;
          concept_slug: string | null;
          content_hash: string | null;
          correct_answer: string;
          created_at: string | null;
          desmos_strategy: string | null;
          difficulty: Database["public"]["Enums"]["question_difficulty"];
          difficulty_level: number;
          display_order: number | null;
          domain: string | null;
          explanation_figure: Json | null;
          explanation_parts: Json | null;
          explanation_per_choice: Json | null;
          explanation_text: string;
          flag_count: number | null;
          hint: string | null;
          id: string;
          image_alt: string | null;
          image_storage_path: string | null;
          image_url: string | null;
          figure_kind:
            | "image"
            | "table"
            | "chart"
            | "svg"
            | "graph"
            | "geometric"
            | "3d_shape"
            | "other"
            | null;
          figure_table_data: Json | null;
          figure_chart_data: Json | null;
          figure_graph_data: Json | null;
          figure_geometry_data: Json | null;
          figure_svg: string | null;
          figure_quality: Json | null;
          figure_extraction_model: string | null;
          import_flag_reason: string | null;
          import_flag_type: string | null;
          import_status: string | null;
          is_flagged: boolean | null;
          is_live: boolean | null;
          node_id: string | null;
          numeric_tolerance: number | null;
          passage: string | null;
          passage_a: string | null;
          passage_b: string | null;
          passage_intro: string | null;
          release_tier: string | null;
          question_text: string;
          question_type: Database["public"]["Enums"]["question_type"];
          source_page: number | null;
          source_pdf: string | null;
          source_provider: string | null;
          source_identity_required: boolean;
          source_document_id: string | null;
          source_provider_version_id: string | null;
          source_version: string | null;
          source_section: string | null;
          source_module: string | null;
          source_question_number: number | null;
          source_occurrence: number | null;
          source_regions: Json | null;
          subject: Database["public"]["Enums"]["quiz_subject"];
          topic_cluster: string;
          updated_at: string | null;
          // ── archive boundary (20260528 migration) ────────
          archived_at: string | null;
          // ── v2 phase 1 additions ─────────────────────────
          publish_status: string;
          selected_official_answer: string | null;
          verified_answer: string | null;
          answer_key_status: string | null;
          answer_verification_status: string | null;
          content_hash_v2: string | null;
          grader_votes: Json | null;
          // ── v2 phase 3 additions ─────────────────────────
          question_bbox: Json | null;
          question_bbox_confidence: number | null;
          question_bbox_source_asset_id: string | null;
          source_assets_processed_at: string | null;
          source_assets_processed_status: string | null;
          // ── v2 phase 5 additions ─────────────────────────
          raw_question_text: string;
          math_notation_checked_at: string | null;
          math_notation_status: string | null;
          // ── v2 phase 6 additions ─────────────────────────
          suggested_verified_answer: string | null;
          dispute_category: string | null;
          answer_verified_at: string | null;
          answer_verifier_version: string | null;
          // ── v2 phase 7 additions ─────────────────────────
          explanation_v2: Json | null;
          explanation_v2_filled_at: string | null;
          explanation_v2_status: string | null;
        };
        Insert: {
          answer_format?: Database["public"]["Enums"]["question_format"];
          answer_source?: string | null;
          concept_slug?: string | null;
          content_hash?: string | null;
          correct_answer: string;
          created_at?: string | null;
          desmos_strategy?: string | null;
          difficulty: Database["public"]["Enums"]["question_difficulty"];
          difficulty_level?: number;
          display_order?: number | null;
          domain?: string | null;
          explanation_figure?: Json | null;
          explanation_parts?: Json | null;
          explanation_per_choice?: Json | null;
          explanation_text: string;
          flag_count?: number | null;
          hint?: string | null;
          id?: string;
          image_alt?: string | null;
          image_storage_path?: string | null;
          image_url?: string | null;
          figure_kind?:
            | "image"
            | "table"
            | "chart"
            | "svg"
            | "graph"
            | "geometric"
            | "3d_shape"
            | "other"
            | null;
          figure_table_data?: Json | null;
          figure_chart_data?: Json | null;
          figure_graph_data?: Json | null;
          figure_geometry_data?: Json | null;
          figure_svg?: string | null;
          figure_quality?: Json | null;
          figure_extraction_model?: string | null;
          import_flag_reason?: string | null;
          import_flag_type?: string | null;
          import_status?: string | null;
          is_flagged?: boolean | null;
          node_id?: string | null;
          numeric_tolerance?: number | null;
          passage?: string | null;
          passage_a?: string | null;
          passage_b?: string | null;
          passage_intro?: string | null;
          release_tier?: string | null;
          question_text: string;
          question_type: Database["public"]["Enums"]["question_type"];
          source_page?: number | null;
          source_pdf?: string | null;
          source_provider?: string | null;
          source_identity_required?: boolean;
          source_document_id?: string | null;
          source_provider_version_id?: string | null;
          source_version?: string | null;
          source_section?: string | null;
          source_module?: string | null;
          source_question_number?: number | null;
          source_occurrence?: number | null;
          source_regions?: Json | null;
          subject: Database["public"]["Enums"]["quiz_subject"];
          topic_cluster: string;
          updated_at?: string | null;
          // ── archive boundary (20260528 migration) ────────
          archived_at?: string | null;
          // ── v2 phase 1 additions ─────────────────────────
          publish_status?: string;
          selected_official_answer?: string | null;
          verified_answer?: string | null;
          answer_key_status?: string | null;
          answer_verification_status?: string | null;
          content_hash_v2?: string | null;
          grader_votes?: Json | null;
          // ── v2 phase 3 additions ─────────────────────────
          question_bbox?: Json | null;
          question_bbox_confidence?: number | null;
          question_bbox_source_asset_id?: string | null;
          source_assets_processed_at?: string | null;
          source_assets_processed_status?: string | null;
          // ── v2 phase 5 additions ─────────────────────────
          raw_question_text?: string;
          math_notation_checked_at?: string | null;
          math_notation_status?: string | null;
          // ── v2 phase 6 additions ─────────────────────────
          suggested_verified_answer?: string | null;
          dispute_category?: string | null;
          answer_verified_at?: string | null;
          answer_verifier_version?: string | null;
          // ── v2 phase 7 additions ─────────────────────────
          explanation_v2?: Json | null;
          explanation_v2_filled_at?: string | null;
          explanation_v2_status?: string | null;
        };
        Update: {
          answer_format?: Database["public"]["Enums"]["question_format"];
          answer_source?: string | null;
          concept_slug?: string | null;
          content_hash?: string | null;
          correct_answer?: string;
          created_at?: string | null;
          desmos_strategy?: string | null;
          difficulty?: Database["public"]["Enums"]["question_difficulty"];
          difficulty_level?: number;
          display_order?: number | null;
          domain?: string | null;
          explanation_figure?: Json | null;
          explanation_parts?: Json | null;
          explanation_per_choice?: Json | null;
          explanation_text?: string;
          flag_count?: number | null;
          hint?: string | null;
          id?: string;
          image_alt?: string | null;
          image_storage_path?: string | null;
          image_url?: string | null;
          figure_kind?:
            | "image"
            | "table"
            | "chart"
            | "svg"
            | "graph"
            | "geometric"
            | "3d_shape"
            | "other"
            | null;
          figure_table_data?: Json | null;
          figure_chart_data?: Json | null;
          figure_graph_data?: Json | null;
          figure_geometry_data?: Json | null;
          figure_svg?: string | null;
          figure_quality?: Json | null;
          figure_extraction_model?: string | null;
          import_flag_reason?: string | null;
          import_flag_type?: string | null;
          import_status?: string | null;
          is_flagged?: boolean | null;
          node_id?: string | null;
          numeric_tolerance?: number | null;
          passage?: string | null;
          passage_a?: string | null;
          passage_b?: string | null;
          passage_intro?: string | null;
          release_tier?: string | null;
          question_text?: string;
          question_type?: Database["public"]["Enums"]["question_type"];
          source_page?: number | null;
          source_pdf?: string | null;
          source_provider?: string | null;
          source_identity_required?: boolean;
          source_document_id?: string | null;
          source_provider_version_id?: string | null;
          source_version?: string | null;
          source_section?: string | null;
          source_module?: string | null;
          source_question_number?: number | null;
          source_occurrence?: number | null;
          source_regions?: Json | null;
          subject?: Database["public"]["Enums"]["quiz_subject"];
          topic_cluster?: string;
          updated_at?: string | null;
          // ── archive boundary (20260528 migration) ────────
          archived_at?: string | null;
          // ── v2 phase 1 additions ─────────────────────────
          publish_status?: string;
          selected_official_answer?: string | null;
          verified_answer?: string | null;
          answer_key_status?: string | null;
          answer_verification_status?: string | null;
          content_hash_v2?: string | null;
          grader_votes?: Json | null;
          // ── v2 phase 3 additions ─────────────────────────
          question_bbox?: Json | null;
          question_bbox_confidence?: number | null;
          question_bbox_source_asset_id?: string | null;
          source_assets_processed_at?: string | null;
          source_assets_processed_status?: string | null;
          // ── v2 phase 5 additions ─────────────────────────
          raw_question_text?: string;
          math_notation_checked_at?: string | null;
          math_notation_status?: string | null;
          // ── v2 phase 6 additions ─────────────────────────
          suggested_verified_answer?: string | null;
          dispute_category?: string | null;
          answer_verified_at?: string | null;
          answer_verifier_version?: string | null;
          // ── v2 phase 7 additions ─────────────────────────
          explanation_v2?: Json | null;
          explanation_v2_filled_at?: string | null;
          explanation_v2_status?: string | null;
        };
        Relationships: [];
      };
      refunds: {
        Row: {
          amount_cents: number;
          id: string;
          issued_at: string;
          reason: string | null;
          stripe_refund_id: string | null;
          subscription_id: string | null;
          user_id: string | null;
        };
        Insert: {
          amount_cents: number;
          id?: string;
          issued_at?: string;
          reason?: string | null;
          stripe_refund_id?: string | null;
          subscription_id?: string | null;
          user_id?: string | null;
        };
        Update: {
          amount_cents?: number;
          id?: string;
          issued_at?: string;
          reason?: string | null;
          stripe_refund_id?: string | null;
          subscription_id?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "refunds_subscription_id_fkey";
            columns: ["subscription_id"];
            isOneToOne: false;
            referencedRelation: "subscriptions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "refunds_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "refunds_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      revenue_snapshots: {
        Row: {
          active_students: number;
          by_tier: Json;
          captured_at: string;
          id: string;
          mrr_cents: number;
        };
        Insert: {
          active_students: number;
          by_tier?: Json;
          captured_at?: string;
          id?: string;
          mrr_cents: number;
        };
        Update: {
          active_students?: number;
          by_tier?: Json;
          captured_at?: string;
          id?: string;
          mrr_cents?: number;
        };
        Relationships: [];
      };
      sat_date_moves: {
        Row: {
          agreed_by: string | null;
          from_date: string | null;
          id: number;
          saved_at: string;
          student_id: string;
          to_date: string | null;
        };
        Insert: {
          agreed_by?: string | null;
          from_date?: string | null;
          id?: never;
          saved_at?: string;
          student_id: string;
          to_date?: string | null;
        };
        Update: {
          agreed_by?: string | null;
          from_date?: string | null;
          id?: never;
          saved_at?: string;
          student_id?: string;
          to_date?: string | null;
        };
        Relationships: [];
      };
      sat_dates: {
        Row: {
          imported_at: string;
          late_registration_deadline: string | null;
          registration_deadline: string | null;
          source_url: string | null;
          test_date: string;
        };
        Insert: {
          imported_at?: string;
          late_registration_deadline?: string | null;
          registration_deadline?: string | null;
          source_url?: string | null;
          test_date: string;
        };
        Update: {
          imported_at?: string;
          late_registration_deadline?: string | null;
          registration_deadline?: string | null;
          source_url?: string | null;
          test_date?: string;
        };
        Relationships: [];
      };
      seat_reservations: {
        Row: {
          claim_token: string;
          claimed_at: string | null;
          clerk_user_id: string | null;
          created_at: string;
          details: Json;
          filled_by: string;
          id: string;
          paid_at: string | null;
          parent_clerk_ids: string[];
          parent_email: string;
          parent_name: string | null;
          parent_phone: string | null;
          parent_token: string;
          payment_option: string | null;
          program_id: string | null;
          registered_at: string | null;
          start_score: number | null;
          status: string;
          stripe_checkout_session_id: string | null;
          stripe_customer_id: string | null;
          student_first_name: string | null;
          updated_at: string;
        };
        Insert: {
          claim_token?: string;
          claimed_at?: string | null;
          clerk_user_id?: string | null;
          created_at?: string;
          details?: Json;
          filled_by: string;
          id?: string;
          paid_at?: string | null;
          parent_clerk_ids?: string[];
          parent_email: string;
          parent_name?: string | null;
          parent_phone?: string | null;
          parent_token?: string;
          payment_option?: string | null;
          program_id?: string | null;
          registered_at?: string | null;
          start_score?: number | null;
          status?: string;
          stripe_checkout_session_id?: string | null;
          stripe_customer_id?: string | null;
          student_first_name?: string | null;
          updated_at?: string;
        };
        Update: {
          claim_token?: string;
          claimed_at?: string | null;
          clerk_user_id?: string | null;
          created_at?: string;
          details?: Json;
          filled_by?: string;
          id?: string;
          paid_at?: string | null;
          parent_clerk_ids?: string[];
          parent_email?: string;
          parent_name?: string | null;
          parent_phone?: string | null;
          parent_token?: string;
          payment_option?: string | null;
          program_id?: string | null;
          registered_at?: string | null;
          start_score?: number | null;
          status?: string;
          stripe_checkout_session_id?: string | null;
          stripe_customer_id?: string | null;
          student_first_name?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      sessions: {
        Row: {
          cohort_id: string | null;
          created_at: string | null;
          duration_minutes: number | null;
          id: string;
          payout_amount: number | null;
          payout_request_id: string | null;
          pay_approved_at: string | null;
          pay_approved_by_user_id: string | null;
          pay_held_at: string | null;
          payout_status: string;
          recap_email_sent: boolean;
          recap_resend_message_ids: string[] | null;
          recap_sent_at: string | null;
          scheduled_end: string;
          scheduled_start: string;
          status: string;
          status_draft: Json | null;
          status_draft_created_at: string | null;
          status_draft_edited_at: string | null;
          transcript: string | null;
          transcript_received_at: string | null;
          transcript_source: string | null;
          tutor_hours: number | null;
          tutor_id: string;
          updated_at: string | null;
          zoom_attended_at: string | null;
          zoom_attended_emails: string[] | null;
          zoom_join_url: string | null;
          zoom_meeting_id: string | null;
          zoom_recording_url: string | null;
        };
        Insert: {
          cohort_id?: string | null;
          created_at?: string | null;
          duration_minutes?: number | null;
          id?: string;
          payout_amount?: number | null;
          payout_request_id?: string | null;
          pay_approved_at?: string | null;
          pay_approved_by_user_id?: string | null;
          pay_held_at?: string | null;
          payout_status?: string;
          recap_email_sent?: boolean;
          recap_resend_message_ids?: string[] | null;
          recap_sent_at?: string | null;
          scheduled_end: string;
          scheduled_start: string;
          status?: string;
          status_draft?: Json | null;
          status_draft_created_at?: string | null;
          status_draft_edited_at?: string | null;
          transcript?: string | null;
          transcript_received_at?: string | null;
          transcript_source?: string | null;
          tutor_hours?: number | null;
          tutor_id: string;
          updated_at?: string | null;
          zoom_attended_at?: string | null;
          zoom_attended_emails?: string[] | null;
          zoom_join_url?: string | null;
          zoom_meeting_id?: string | null;
          zoom_recording_url?: string | null;
        };
        Update: {
          cohort_id?: string | null;
          created_at?: string | null;
          duration_minutes?: number | null;
          id?: string;
          payout_amount?: number | null;
          payout_request_id?: string | null;
          pay_approved_at?: string | null;
          pay_approved_by_user_id?: string | null;
          pay_held_at?: string | null;
          payout_status?: string;
          recap_email_sent?: boolean;
          recap_resend_message_ids?: string[] | null;
          recap_sent_at?: string | null;
          scheduled_end?: string;
          scheduled_start?: string;
          status?: string;
          status_draft?: Json | null;
          status_draft_created_at?: string | null;
          status_draft_edited_at?: string | null;
          transcript?: string | null;
          transcript_received_at?: string | null;
          transcript_source?: string | null;
          tutor_hours?: number | null;
          tutor_id?: string;
          updated_at?: string | null;
          zoom_attended_at?: string | null;
          zoom_attended_emails?: string[] | null;
          zoom_join_url?: string | null;
          zoom_meeting_id?: string | null;
          zoom_recording_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "sessions_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "active_cohort_for_student";
            referencedColumns: ["cohort_id"];
          },
          {
            foreignKeyName: "sessions_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "cohorts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sessions_tutor_id_fkey";
            columns: ["tutor_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "sessions_tutor_id_fkey";
            columns: ["tutor_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      status_email_log: {
        Row: {
          booking_id: string;
          channels_used: string[];
          error_message: string | null;
          id: string;
          recipient_emails: string[] | null;
          resend_message_id: string | null;
          sent_at: string | null;
          status: string;
          student_user_id: string;
          tutor_user_id: string;
        };
        Insert: {
          booking_id: string;
          channels_used?: string[];
          error_message?: string | null;
          id?: string;
          recipient_emails?: string[] | null;
          resend_message_id?: string | null;
          sent_at?: string | null;
          status: string;
          student_user_id: string;
          tutor_user_id: string;
        };
        Update: {
          booking_id?: string;
          channels_used?: string[];
          error_message?: string | null;
          id?: string;
          recipient_emails?: string[] | null;
          resend_message_id?: string | null;
          sent_at?: string | null;
          status?: string;
          student_user_id?: string;
          tutor_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "status_email_log_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "status_email_log_student_user_id_fkey";
            columns: ["student_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "status_email_log_student_user_id_fkey";
            columns: ["student_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "status_email_log_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "status_email_log_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      plan_grants: {
        Row: {
          created_at: string;
          expires_at: string | null;
          hours: number | null;
          id: string;
          paid_cents: number | null;
          plan_id: string;
          revoked_at: string | null;
          source: string;
          source_ref: string | null;
          sponsor_user_id: string | null;
          starts_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          expires_at?: string | null;
          hours?: number | null;
          id?: string;
          paid_cents?: number | null;
          plan_id: string;
          revoked_at?: string | null;
          source: string;
          source_ref?: string | null;
          sponsor_user_id?: string | null;
          starts_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string | null;
          hours?: number | null;
          id?: string;
          paid_cents?: number | null;
          plan_id?: string;
          revoked_at?: string | null;
          source?: string;
          source_ref?: string | null;
          sponsor_user_id?: string | null;
          starts_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          billing_term: string;
          cancel_at: string | null;
          cancel_at_period_end: boolean;
          canceled_at: string | null;
          created_at: string;
          current_period_end: string | null;
          id: string;
          plan_id: string;
          status: string;
          stripe_customer_id: string;
          stripe_subscription_id: string;
          tier: string | null;
          trial_end: string | null;
          user_id: string;
        };
        Insert: {
          billing_term?: string;
          cancel_at?: string | null;
          cancel_at_period_end?: boolean;
          canceled_at?: string | null;
          created_at?: string;
          current_period_end?: string | null;
          id?: string;
          plan_id: string;
          status: string;
          stripe_customer_id: string;
          stripe_subscription_id: string;
          tier?: string | null;
          trial_end?: string | null;
          user_id: string;
        };
        Update: {
          billing_term?: string;
          cancel_at?: string | null;
          cancel_at_period_end?: boolean;
          canceled_at?: string | null;
          created_at?: string;
          current_period_end?: string | null;
          id?: string;
          plan_id?: string;
          status?: string;
          stripe_customer_id?: string;
          stripe_subscription_id?: string;
          tier?: string | null;
          trial_end?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      tokens: {
        Row: {
          assigned_booking_id: string | null;
          consumed_at: string | null;
          consumed_reason: string | null;
          created_at: string;
          expires_at: string | null;
          granted_at: string;
          granted_for_month: string | null;
          id: string;
          source: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          assigned_booking_id?: string | null;
          consumed_at?: string | null;
          consumed_reason?: string | null;
          created_at?: string;
          expires_at?: string | null;
          granted_at?: string;
          granted_for_month?: string | null;
          id?: string;
          source: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          assigned_booking_id?: string | null;
          consumed_at?: string | null;
          consumed_reason?: string | null;
          created_at?: string;
          expires_at?: string | null;
          granted_at?: string;
          granted_for_month?: string | null;
          id?: string;
          source?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tokens_assigned_booking_id_fkey";
            columns: ["assigned_booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tokens_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "tokens_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      tutor_assignments: {
        Row: {
          ended_at: string | null;
          id: string;
          started_at: string;
          student_user_id: string;
          tutor_user_id: string;
        };
        Insert: {
          ended_at?: string | null;
          id?: string;
          started_at?: string;
          student_user_id: string;
          tutor_user_id: string;
        };
        Update: {
          ended_at?: string | null;
          id?: string;
          started_at?: string;
          student_user_id?: string;
          tutor_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tutor_assignments_student_user_id_fkey";
            columns: ["student_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "tutor_assignments_student_user_id_fkey";
            columns: ["student_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tutor_assignments_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "tutor_assignments_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      tutor_checkpoint_assignments: {
        Row: {
          assigned_at: string | null;
          checkpoint_id: string;
          cooldown_override: boolean | null;
          id: string;
          reason: string | null;
          student_id: string;
          tutor_id: string;
        };
        Insert: {
          assigned_at?: string | null;
          checkpoint_id: string;
          cooldown_override?: boolean | null;
          id?: string;
          reason?: string | null;
          student_id: string;
          tutor_id: string;
        };
        Update: {
          assigned_at?: string | null;
          checkpoint_id?: string;
          cooldown_override?: boolean | null;
          id?: string;
          reason?: string | null;
          student_id?: string;
          tutor_id?: string;
        };
        Relationships: [];
      };
      tutor_node_overrides: {
        Row: {
          created_at: string | null;
          id: string;
          locked_pathway: boolean | null;
          node_id: string;
          override_status: Database["public"]["Enums"]["override_status"];
          reason: string | null;
          student_id: string;
          tutor_id: string;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string | null;
          id?: string;
          locked_pathway?: boolean | null;
          node_id: string;
          override_status: Database["public"]["Enums"]["override_status"];
          reason?: string | null;
          student_id: string;
          tutor_id: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          locked_pathway?: boolean | null;
          node_id?: string;
          override_status?: Database["public"]["Enums"]["override_status"];
          reason?: string | null;
          student_id?: string;
          tutor_id?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      tutor_notes: {
        Row: {
          body: string;
          cohort_id: string | null;
          created_at: string;
          id: string;
          student_user_id: string | null;
          tutor_user_id: string;
          updated_at: string;
        };
        Insert: {
          body?: string;
          cohort_id?: string | null;
          created_at?: string;
          id?: string;
          student_user_id?: string | null;
          tutor_user_id: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          cohort_id?: string | null;
          created_at?: string;
          id?: string;
          student_user_id?: string | null;
          tutor_user_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tutor_notes_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "active_cohort_for_student";
            referencedColumns: ["cohort_id"];
          },
          {
            foreignKeyName: "tutor_notes_cohort_id_fkey";
            columns: ["cohort_id"];
            isOneToOne: false;
            referencedRelation: "cohorts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tutor_notes_student_user_id_fkey";
            columns: ["student_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "tutor_notes_student_user_id_fkey";
            columns: ["student_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tutor_notes_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "tutor_notes_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      student_point_awards: {
        Row: {
          award_key: string;
          created_at: string;
          points: number;
          skill_id: string | null;
          student_id: string;
        };
        Insert: {
          award_key: string;
          created_at?: string;
          points: number;
          skill_id?: string | null;
          student_id: string;
        };
        Update: {
          award_key?: string;
          created_at?: string;
          points?: number;
          skill_id?: string | null;
          student_id?: string;
        };
        Relationships: [];
      };
      student_saved_questions: {
        Row: {
          created_at: string;
          question_id: string;
          source: string;
          student_id: string;
        };
        Insert: {
          created_at?: string;
          question_id: string;
          source: string;
          student_id: string;
        };
        Update: {
          created_at?: string;
          question_id?: string;
          source?: string;
          student_id?: string;
        };
        Relationships: [];
      };
      users: {
        Row: {
          timing_accommodation: string;
          erased_at: string | null;
          available_days: string[] | null;
          available_times: string[] | null;
          avatar_url: string | null;
          bank_name: string | null;
          booking_lock_until: string | null;
          cal_connected_at: string | null;
          cal_event_type_id: number | null;
          cal_event_type_title: string | null;
          cal_oauth_access_token: string | null;
          cal_oauth_expires_at: string | null;
          cal_oauth_refresh_token: string | null;
          cal_setup_alerted_at: string | null;
          clerk_id: string;
          created_at: string;
          diagnostic_retakes_remaining: number;
          email: string;
          email_signature: string | null;
          first_name: string | null;
          goal_sat_score: number | null;
          heard_about_karman: string | null;
          hourly_rate: number | null;
          hs_year: string | null;
          id: string;
          last_name: string | null;
          onboarding_completed_at: string | null;
          parent_email_collected: string | null;
          parent_phone_collected: string | null;
          payment_info_updated_at: string | null;
          payment_method: string | null;
          phone: string | null;
          placement_failure_at: string | null;
          psat_score: number | null;
          recent_sat_math: number | null;
          recent_sat_reading: number | null;
          recent_sat_time_pressure: boolean | null;
          role: string;
          sat_test_date: string | null;
          signup_ip: string | null;
          stripe_connect_account_id: string | null;
          stripe_connect_onboarded_at: string | null;
          stripe_payouts_enabled: boolean | null;
          time_zone: string | null;
          zelle_email: string | null;
          zelle_phone: string | null;
        };
        Insert: {
          timing_accommodation?: string;
          erased_at?: string | null;
          available_days?: string[] | null;
          available_times?: string[] | null;
          avatar_url?: string | null;
          bank_name?: string | null;
          booking_lock_until?: string | null;
          cal_connected_at?: string | null;
          cal_event_type_id?: number | null;
          cal_event_type_title?: string | null;
          cal_oauth_access_token?: string | null;
          cal_oauth_expires_at?: string | null;
          cal_oauth_refresh_token?: string | null;
          cal_setup_alerted_at?: string | null;
          clerk_id: string;
          created_at?: string;
          diagnostic_retakes_remaining?: number;
          email: string;
          email_signature?: string | null;
          first_name?: string | null;
          goal_sat_score?: number | null;
          heard_about_karman?: string | null;
          hourly_rate?: number | null;
          hs_year?: string | null;
          id?: string;
          last_name?: string | null;
          onboarding_completed_at?: string | null;
          parent_email_collected?: string | null;
          parent_phone_collected?: string | null;
          payment_info_updated_at?: string | null;
          payment_method?: string | null;
          phone?: string | null;
          placement_failure_at?: string | null;
          psat_score?: number | null;
          recent_sat_math?: number | null;
          recent_sat_reading?: number | null;
          recent_sat_time_pressure?: boolean | null;
          role?: string;
          sat_test_date?: string | null;
          signup_ip?: string | null;
          stripe_connect_account_id?: string | null;
          stripe_connect_onboarded_at?: string | null;
          stripe_payouts_enabled?: boolean | null;
          time_zone?: string | null;
          zelle_email?: string | null;
          zelle_phone?: string | null;
        };
        Update: {
          timing_accommodation?: string;
          erased_at?: string | null;
          available_days?: string[] | null;
          available_times?: string[] | null;
          avatar_url?: string | null;
          bank_name?: string | null;
          booking_lock_until?: string | null;
          cal_connected_at?: string | null;
          cal_event_type_id?: number | null;
          cal_event_type_title?: string | null;
          cal_oauth_access_token?: string | null;
          cal_oauth_expires_at?: string | null;
          cal_oauth_refresh_token?: string | null;
          cal_setup_alerted_at?: string | null;
          clerk_id?: string;
          created_at?: string;
          diagnostic_retakes_remaining?: number;
          email?: string;
          email_signature?: string | null;
          first_name?: string | null;
          goal_sat_score?: number | null;
          heard_about_karman?: string | null;
          hourly_rate?: number | null;
          hs_year?: string | null;
          id?: string;
          last_name?: string | null;
          onboarding_completed_at?: string | null;
          parent_email_collected?: string | null;
          parent_phone_collected?: string | null;
          payment_info_updated_at?: string | null;
          payment_method?: string | null;
          phone?: string | null;
          placement_failure_at?: string | null;
          psat_score?: number | null;
          recent_sat_math?: number | null;
          recent_sat_reading?: number | null;
          recent_sat_time_pressure?: boolean | null;
          role?: string;
          sat_test_date?: string | null;
          signup_ip?: string | null;
          stripe_connect_account_id?: string | null;
          stripe_connect_onboarded_at?: string | null;
          stripe_payouts_enabled?: boolean | null;
          time_zone?: string | null;
          zelle_email?: string | null;
          zelle_phone?: string | null;
        };
        Relationships: [];
      };
      webhook_events: {
        Row: {
          attempts: number;
          booking_id: string | null;
          error_message: string | null;
          event_type: string | null;
          external_event_id: string | null;
          gave_up_at: string | null;
          id: string;
          processed: boolean;
          processed_at: string | null;
          raw_payload: Json;
          received_at: string | null;
          source: string;
        };
        Insert: {
          attempts?: number;
          booking_id?: string | null;
          error_message?: string | null;
          event_type?: string | null;
          external_event_id?: string | null;
          gave_up_at?: string | null;
          id?: string;
          processed?: boolean;
          processed_at?: string | null;
          raw_payload: Json;
          received_at?: string | null;
          source: string;
        };
        Update: {
          attempts?: number;
          booking_id?: string | null;
          error_message?: string | null;
          event_type?: string | null;
          external_event_id?: string | null;
          gave_up_at?: string | null;
          id?: string;
          processed?: boolean;
          processed_at?: string | null;
          raw_payload?: Json;
          received_at?: string | null;
          source?: string;
        };
        Relationships: [
          {
            foreignKeyName: "webhook_events_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      rejected_questions: {
        Row: {
          id: string;
          original_id: string;
          question_snapshot: Json;
          choices_snapshot: Json;
          rejected_at: string;
          rejected_by_user_id: string | null;
          rejected_reason: string | null;
          source_pdf: string | null;
          source_page: number | null;
          domain: string | null;
          subject: string | null;
          question_preview: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          original_id: string;
          question_snapshot: Json;
          choices_snapshot?: Json;
          rejected_at?: string;
          rejected_by_user_id?: string | null;
          rejected_reason?: string | null;
          source_pdf?: string | null;
          source_page?: number | null;
          domain?: string | null;
          subject?: string | null;
          question_preview?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          original_id?: string;
          question_snapshot?: Json;
          choices_snapshot?: Json;
          rejected_at?: string;
          rejected_by_user_id?: string | null;
          rejected_reason?: string | null;
          source_pdf?: string | null;
          source_page?: number | null;
          domain?: string | null;
          subject?: string | null;
          question_preview?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      grader_runs: {
        Row: {
          id: string;
          question_id: string;
          run_group_id: string | null;
          grader_role: string;
          provider: string;
          model: string;
          selected_answer: string | null;
          normalized_answer: string | null;
          confidence: number | null;
          answer_key_match: boolean | null;
          is_answerable: boolean | null;
          suspected_formatting_issue: boolean | null;
          formatting_flags: Json;
          visual_flags: Json;
          reasoning_summary: string | null;
          choice_analysis_json: Json | null;
          raw_response_json: Json | null;
          input_hash: string | null;
          output_hash: string | null;
          cost_estimate: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          run_group_id?: string | null;
          grader_role: string;
          provider: string;
          model: string;
          selected_answer?: string | null;
          normalized_answer?: string | null;
          confidence?: number | null;
          answer_key_match?: boolean | null;
          is_answerable?: boolean | null;
          suspected_formatting_issue?: boolean | null;
          formatting_flags?: Json;
          visual_flags?: Json;
          reasoning_summary?: string | null;
          choice_analysis_json?: Json | null;
          raw_response_json?: Json | null;
          input_hash?: string | null;
          output_hash?: string | null;
          cost_estimate?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string;
          run_group_id?: string | null;
          grader_role?: string;
          provider?: string;
          model?: string;
          selected_answer?: string | null;
          normalized_answer?: string | null;
          confidence?: number | null;
          answer_key_match?: boolean | null;
          is_answerable?: boolean | null;
          suspected_formatting_issue?: boolean | null;
          formatting_flags?: Json;
          visual_flags?: Json;
          reasoning_summary?: string | null;
          choice_analysis_json?: Json | null;
          raw_response_json?: Json | null;
          input_hash?: string | null;
          output_hash?: string | null;
          cost_estimate?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "grader_runs_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "quiz_questions";
            referencedColumns: ["id"];
          },
        ];
      };
      source_assets: {
        Row: {
          id: string;
          question_id: string | null;
          pdf_job_id: string | null;
          source_pdf: string | null;
          page_number: number | null;
          asset_type: string;
          asset_path: string;
          public_url: string | null;
          bbox: Json | null;
          crop_complete: boolean | null;
          relevance: string | null;
          repeated_across_pages: boolean;
          use_in_solving: boolean;
          validation_status: string | null;
          notes: string | null;
          raw_metadata: Json;
          created_at: string;
          // ── v2 phase 3 additions ─────────────────────────
          parent_asset_id: string | null;
          match_method: string | null;
          match_confidence: number | null;
          matched_source_question_number: number | null;
        };
        Insert: {
          id?: string;
          question_id?: string | null;
          pdf_job_id?: string | null;
          source_pdf?: string | null;
          page_number?: number | null;
          asset_type: string;
          asset_path: string;
          public_url?: string | null;
          bbox?: Json | null;
          crop_complete?: boolean | null;
          relevance?: string | null;
          repeated_across_pages?: boolean;
          use_in_solving?: boolean;
          validation_status?: string | null;
          notes?: string | null;
          raw_metadata?: Json;
          created_at?: string;
          // ── v2 phase 3 additions ─────────────────────────
          parent_asset_id?: string | null;
          match_method?: string | null;
          match_confidence?: number | null;
          matched_source_question_number?: number | null;
        };
        Update: {
          id?: string;
          question_id?: string | null;
          pdf_job_id?: string | null;
          source_pdf?: string | null;
          page_number?: number | null;
          asset_type?: string;
          asset_path?: string;
          public_url?: string | null;
          bbox?: Json | null;
          crop_complete?: boolean | null;
          relevance?: string | null;
          repeated_across_pages?: boolean;
          use_in_solving?: boolean;
          validation_status?: string | null;
          notes?: string | null;
          raw_metadata?: Json;
          created_at?: string;
          // ── v2 phase 3 additions ─────────────────────────
          parent_asset_id?: string | null;
          match_method?: string | null;
          match_confidence?: number | null;
          matched_source_question_number?: number | null;
        };
        Relationships: [];
      };
      answer_key_entries: {
        Row: {
          id: string;
          question_id: string | null;
          printed_answer: string | null;
          printed_answer_crossed_out: boolean | null;
          manual_correction_present: boolean;
          manual_correction_color: string | null;
          manual_correction_answer: string | null;
          manual_correction_confidence: number | null;
          selected_official_answer: string | null;
          selection_reason: string | null;
          answer_key_crop_path: string | null;
          answer_key_page: number | null;
          answer_key_bbox: Json | null;
          status: string | null;
          raw_model_response: Json | null;
          created_at: string;
          // ── v2 phase 2 additions ───────────────────────
          section: string | null;
          module: string | null;
          source_question_number: number | null;
          source_version: string | null;
          source_occurrence: number | null;
          answer_mode: string | null;
          correction_detection_model: string | null;
          correction_detection_provider: string | null;
          printed_answer_confidence: number | null;
          printed_answer_crossed_out_confidence: number | null;
          selected_official_answer_confidence: number | null;
          acceptable_answers: Json | null;
          answer_equivalence_status: string | null;
          review_required: boolean;
          review_reason: string | null;
        };
        Insert: {
          id?: string;
          question_id?: string | null;
          printed_answer?: string | null;
          printed_answer_crossed_out?: boolean | null;
          manual_correction_present?: boolean;
          manual_correction_color?: string | null;
          manual_correction_answer?: string | null;
          manual_correction_confidence?: number | null;
          selected_official_answer?: string | null;
          selection_reason?: string | null;
          answer_key_crop_path?: string | null;
          answer_key_page?: number | null;
          answer_key_bbox?: Json | null;
          status?: string | null;
          raw_model_response?: Json | null;
          created_at?: string;
          // ── v2 phase 2 additions ───────────────────────
          section?: string | null;
          module?: string | null;
          source_question_number?: number | null;
          source_version?: string | null;
          source_occurrence?: number | null;
          answer_mode?: string | null;
          correction_detection_model?: string | null;
          correction_detection_provider?: string | null;
          printed_answer_confidence?: number | null;
          printed_answer_crossed_out_confidence?: number | null;
          selected_official_answer_confidence?: number | null;
          acceptable_answers?: Json | null;
          answer_equivalence_status?: string | null;
          review_required?: boolean;
          review_reason?: string | null;
        };
        Update: {
          id?: string;
          question_id?: string | null;
          printed_answer?: string | null;
          printed_answer_crossed_out?: boolean | null;
          manual_correction_present?: boolean;
          manual_correction_color?: string | null;
          manual_correction_answer?: string | null;
          manual_correction_confidence?: number | null;
          selected_official_answer?: string | null;
          selection_reason?: string | null;
          answer_key_crop_path?: string | null;
          answer_key_page?: number | null;
          answer_key_bbox?: Json | null;
          status?: string | null;
          raw_model_response?: Json | null;
          created_at?: string;
          // ── v2 phase 2 additions ───────────────────────
          section?: string | null;
          module?: string | null;
          source_question_number?: number | null;
          source_version?: string | null;
          source_occurrence?: number | null;
          answer_mode?: string | null;
          correction_detection_model?: string | null;
          correction_detection_provider?: string | null;
          printed_answer_confidence?: number | null;
          printed_answer_crossed_out_confidence?: number | null;
          selected_official_answer_confidence?: number | null;
          acceptable_answers?: Json | null;
          answer_equivalence_status?: string | null;
          review_required?: boolean;
          review_reason?: string | null;
        };
        Relationships: [];
      };
      math_repair_records: {
        // Phase 5 audit trail. Append-only — one row per detected
        // suspicious pattern. The full evidence the 8-condition
        // auto-repair gate evaluated is carried on each row so a
        // human reviewer can replay why we did or didn't repair.
        Row: {
          id: string;
          question_id: string;
          field: "question_text" | "choice_text";
          field_index: string | null;
          raw_text: string;
          repaired_text: string;
          risk_tier:
            | "low_risk_ocr"
            | "medium_risk_grouping"
            | "high_risk_answer_changing"
            | "open_ended_uncertain"
            | "visual_unclear";
          detection_pattern: string | null;
          visual_confirmed: boolean | null;
          visual_confirmation_confidence: number | null;
          solver_agreement_count: number | null;
          changes_verified_answer: boolean | null;
          creates_answer_key_dispute: boolean | null;
          is_open_ended_ambiguous: boolean | null;
          status:
            | "no_repair_needed"
            | "verified_auto_repair"
            | "suggested_repair_needs_review"
            | "ambiguous_repair"
            | "unrepairable_from_source";
          applied_at: string | null;
          raw_metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          field: "question_text" | "choice_text";
          field_index?: string | null;
          raw_text: string;
          repaired_text: string;
          risk_tier:
            | "low_risk_ocr"
            | "medium_risk_grouping"
            | "high_risk_answer_changing"
            | "open_ended_uncertain"
            | "visual_unclear";
          detection_pattern?: string | null;
          visual_confirmed?: boolean | null;
          visual_confirmation_confidence?: number | null;
          solver_agreement_count?: number | null;
          changes_verified_answer?: boolean | null;
          creates_answer_key_dispute?: boolean | null;
          is_open_ended_ambiguous?: boolean | null;
          status:
            | "no_repair_needed"
            | "verified_auto_repair"
            | "suggested_repair_needs_review"
            | "ambiguous_repair"
            | "unrepairable_from_source";
          applied_at?: string | null;
          raw_metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string;
          field?: "question_text" | "choice_text";
          field_index?: string | null;
          raw_text?: string;
          repaired_text?: string;
          risk_tier?:
            | "low_risk_ocr"
            | "medium_risk_grouping"
            | "high_risk_answer_changing"
            | "open_ended_uncertain"
            | "visual_unclear";
          detection_pattern?: string | null;
          visual_confirmed?: boolean | null;
          visual_confirmation_confidence?: number | null;
          solver_agreement_count?: number | null;
          changes_verified_answer?: boolean | null;
          creates_answer_key_dispute?: boolean | null;
          is_open_ended_ambiguous?: boolean | null;
          status?:
            | "no_repair_needed"
            | "verified_auto_repair"
            | "suggested_repair_needs_review"
            | "ambiguous_repair"
            | "unrepairable_from_source";
          applied_at?: string | null;
          raw_metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "math_repair_records_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "quiz_questions";
            referencedColumns: ["id"];
          },
        ];
      };
      explanation_qa_records: {
        // Phase 7 QA audit trail. Append-only — one row per QA
        // attempt (max 2 per question). Schema verdict + critic
        // verdict + the explanation_v2 JSONB snapshot at that
        // attempt. Drives the question's explanation_v2_status.
        Row: {
          id: string;
          question_id: string;
          attempt_number: number;
          generator_role: string;
          generator_model: string;
          generator_cost_estimate: number | null;
          schema_result: "pass" | "fail";
          schema_missing_fields: string[] | null;
          schema_invalid_fields: string[] | null;
          critic_role: string | null;
          critic_model: string | null;
          critic_result: "pass" | "fail_fixable" | "fail_serious" | null;
          critic_findings: Json | null;
          critic_cost_estimate: number | null;
          outcome: "qa_passed" | "will_retry" | "qa_failed" | "needs_human_review";
          explanation_snapshot: Json | null;
          raw_metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          attempt_number: number;
          generator_role: string;
          generator_model: string;
          generator_cost_estimate?: number | null;
          schema_result: "pass" | "fail";
          schema_missing_fields?: string[] | null;
          schema_invalid_fields?: string[] | null;
          critic_role?: string | null;
          critic_model?: string | null;
          critic_result?: "pass" | "fail_fixable" | "fail_serious" | null;
          critic_findings?: Json | null;
          critic_cost_estimate?: number | null;
          outcome: "qa_passed" | "will_retry" | "qa_failed" | "needs_human_review";
          explanation_snapshot?: Json | null;
          raw_metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string;
          attempt_number?: number;
          generator_role?: string;
          generator_model?: string;
          generator_cost_estimate?: number | null;
          schema_result?: "pass" | "fail";
          schema_missing_fields?: string[] | null;
          schema_invalid_fields?: string[] | null;
          critic_role?: string | null;
          critic_model?: string | null;
          critic_result?: "pass" | "fail_fixable" | "fail_serious" | null;
          critic_findings?: Json | null;
          critic_cost_estimate?: number | null;
          outcome?: "qa_passed" | "will_retry" | "qa_failed" | "needs_human_review";
          explanation_snapshot?: Json | null;
          raw_metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "explanation_qa_records_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "quiz_questions";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      student_point_totals: {
        Row: {
          student_id: string | null;
          total: number | null;
        };
        Relationships: [];
      };
      quiz_questions_phase3_signals: {
        Row: {
          question_id: string;
          source_pdf: string | null;
          source_page: number | null;
          source_assets_processed_at: string | null;
          source_assets_processed_status: string | null;
          question_crop_match_method: string | null;
          question_crop_match_confidence: number | null;
          question_crop_complete: boolean | null;
          has_question_crop: boolean | null;
          has_orphan_crops_on_page: boolean | null;
        };
        Relationships: [];
      };
      quiz_questions_phase5_signals: {
        // Per-question aggregate of math_repair_records that
        // publish-gate.mjs hydrates without an N+1 join.
        // math_notation_checked_at NULL → Phase 5 hasn't inspected
        // this row yet; the new math-notation gates short-circuit.
        Row: {
          question_id: string;
          math_notation_checked_at: string | null;
          math_notation_status: string | null;
          latest_repair_status: string | null;
          latest_repair_risk_tier: string | null;
          latest_repair_applied_at: string | null;
          has_unreviewed_repair: boolean | null;
          has_verified_auto_repair: boolean | null;
        };
        Relationships: [];
      };
      quiz_questions_phase6_signals: {
        // Per-question aggregate of the most-recent verifier run.
        // answer_verified_at NULL → Phase 6 hasn't reached a verdict;
        // the publish-gate verifier rules short-circuit.
        Row: {
          question_id: string;
          answer_verified_at: string | null;
          answer_verifier_version: string | null;
          answer_verification_status: string | null;
          dispute_category: string | null;
          suggested_verified_answer: string | null;
          selected_official_answer: string | null;
          failed_voter_count: number | null;
          latest_run_group_id: string | null;
        };
        Relationships: [];
      };
      quiz_questions_phase7_signals: {
        // Per-question aggregate of the most-recent explanation QA
        // attempt. explanation_v2_filled_at NULL → Phase 7 has never
        // processed this row; the publish-gate Phase 7 rules
        // short-circuit. Same opt-in pattern as Phase 3/5/6.
        Row: {
          question_id: string;
          explanation_v2_filled_at: string | null;
          explanation_v2_status: string | null;
          latest_qa_attempt_number: number | null;
          latest_qa_outcome: string | null;
          latest_schema_result: string | null;
          latest_critic_result: string | null;
          latest_qa_created_at: string | null;
        };
        Relationships: [];
      };
      active_cohort_for_student: {
        Row: {
          cohort_id: string | null;
          cohort_name: string | null;
          current_topic: string | null;
          max_size: number | null;
          sat_date: string | null;
          status: string | null;
          tier: string | null;
          tutor_user_id: string | null;
          user_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cohort_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "cohort_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cohorts_sat_date_fkey";
            columns: ["sat_date"];
            isOneToOne: false;
            referencedRelation: "sat_dates";
            referencedColumns: ["test_date"];
          },
          {
            foreignKeyName: "cohorts_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_earnings_summary";
            referencedColumns: ["tutor_user_id"];
          },
          {
            foreignKeyName: "cohorts_tutor_user_id_fkey";
            columns: ["tutor_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      quiz_questions_live: {
        // Read-only view of quiz_questions filtered to is_live = true.
        // Student-facing query code reads from this view so flagged /
        // needs_review / inferred-answer rows can never reach students
        // (audit finding CRIT-2). Migration 20260518004500.
        // Columns mirror quiz_questions.Row.
        Row: {
          answer_format: Database["public"]["Enums"]["question_format"] | null;
          answer_source: string | null;
          concept_slug: string | null;
          content_hash: string | null;
          correct_answer: string | null;
          created_at: string | null;
          desmos_strategy: string | null;
          difficulty: Database["public"]["Enums"]["question_difficulty"] | null;
          difficulty_level: number | null;
          display_order: number | null;
          domain: string | null;
          explanation_per_choice: Json | null;
          explanation_text: string | null;
          flag_count: number | null;
          hint: string | null;
          id: string | null;
          image_alt: string | null;
          image_storage_path: string | null;
          image_url: string | null;
          figure_kind:
            | "image"
            | "table"
            | "chart"
            | "svg"
            | "graph"
            | "geometric"
            | "3d_shape"
            | "other"
            | null;
          figure_table_data: Json | null;
          figure_chart_data: Json | null;
          figure_graph_data: Json | null;
          figure_geometry_data: Json | null;
          figure_svg: string | null;
          figure_quality: Json | null;
          figure_extraction_model: string | null;
          import_flag_reason: string | null;
          import_flag_type: string | null;
          import_status: string | null;
          is_flagged: boolean | null;
          is_live: boolean | null;
          node_id: string | null;
          numeric_tolerance: number | null;
          passage: string | null;
          passage_a: string | null;
          passage_b: string | null;
          passage_intro: string | null;
          question_text: string | null;
          question_type: Database["public"]["Enums"]["question_type"] | null;
          source_page: number | null;
          source_pdf: string | null;
          subject: Database["public"]["Enums"]["quiz_subject"] | null;
          topic_cluster: string | null;
          updated_at: string | null;
        };
        Relationships: [];
      };
      tutor_earnings_summary: {
        Row: {
          approved_amount: number | null;
          last_refreshed_at: string | null;
          paid_amount: number | null;
          pending_amount: number | null;
          sessions_paid: number | null;
          sessions_with_recap: number | null;
          total_earnings: number | null;
          total_hours_worked: number | null;
          tutor_user_id: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      erase_person: {
        Args: { p_user: string; p_check?: boolean };
        Returns: undefined;
      };
      start_quiz_attempt_atomic: {
        Args: { p_student_id: string; p_node_id: string };
        Returns: Database["public"]["Tables"]["quiz_attempts"]["Row"];
      };
      record_quiz_response_once: {
        Args: {
          p_attempt_id: string;
          p_student_id: string;
          p_question_id: string;
          p_answer: string;
          p_correct: boolean;
          p_difficulty: Database["public"]["Enums"]["question_difficulty"];
          p_seconds: number;
        };
        Returns: Database["public"]["Tables"]["question_responses"]["Row"];
      };
      complete_quiz_attempt_atomic: {
        Args: {
          p_attempt_id: string;
          p_student_id: string;
          p_node_id: string;
          p_expected_count: number;
          p_adaptive_path: Json;
        };
        Returns: {
          result_score: number;
          result_status: string;
          result_band: Database["public"]["Enums"]["confidence_band"];
        }[];
      };
      refresh_tutor_earnings_summary: { Args: never; Returns: undefined };
    };
    Enums: {
      answer_letter: "A" | "B" | "C" | "D";
      confidence_band: "struggling" | "developing" | "proficient" | "mastered";
      override_status: "locked" | "unlocked" | "in_progress" | "partially_complete" | "mastered";
      question_difficulty: "foundational" | "intermediate" | "advanced" | "mastery";
      question_format: "multiple_choice" | "numeric_entry";
      question_type:
        | "multiple_choice"
        | "evidence_based"
        | "math_computation"
        | "math_word_problem";
      quiz_subject: "reading" | "math";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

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
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
      answer_letter: ["A", "B", "C", "D"],
      confidence_band: ["struggling", "developing", "proficient", "mastered"],
      override_status: ["locked", "unlocked", "in_progress", "partially_complete", "mastered"],
      question_difficulty: ["foundational", "intermediate", "advanced", "mastery"],
      question_format: ["multiple_choice", "numeric_entry"],
      question_type: ["multiple_choice", "evidence_based", "math_computation", "math_word_problem"],
      quiz_subject: ["reading", "math"],
    },
  },
} as const;
