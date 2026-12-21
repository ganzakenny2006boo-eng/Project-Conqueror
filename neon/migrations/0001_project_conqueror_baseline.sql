-- Project Conqueror Neon schema baseline.

-- Generated from the live Project Conqueror Neon branch; no row data or credentials are included.

-- Neon Managed Auth owns the neon_auth schema. This migration assumes it already exists.

create schema if not exists private;

create table "private"."account_security" (
  "user_id" uuid not null,
  "must_change_password" boolean default false not null,
  "must_set_provider_password" boolean default false not null,
  "updated_at" timestamptz default now() not null,
  "password_setup_started_at" timestamptz
);

create table "private"."admin_email_allowlist" (
  "email" text not null,
  "enabled" boolean default true not null,
  "created_at" timestamptz default now() not null
);

create table "private"."organization_staff_invitations" (
  "id" uuid default gen_random_uuid() not null,
  "organization_id" uuid not null,
  "email" text not null,
  "invited_user_id" uuid,
  "member_role" text not null,
  "invited_by" uuid not null,
  "status" text default 'pending'::text not null,
  "created_at" timestamptz default now() not null,
  "expires_at" timestamptz default (now() + '14 days'::interval) not null,
  "accepted_at" timestamptz
);

create table "private"."provider_application_evidence" (
  "id" uuid default gen_random_uuid() not null,
  "application_id" uuid not null,
  "applicant_user_id" uuid not null,
  "object_key" text not null,
  "original_filename" text not null,
  "content_type" text not null,
  "file_size_bytes" bigint not null,
  "created_at" timestamptz default now() not null
);

create table "public"."account_notifications" (
  "id" uuid default gen_random_uuid() not null,
  "recipient_user_id" uuid not null,
  "appointment_ticket_id" uuid,
  "request_id" uuid,
  "notification_type" text,
  "title" text not null,
  "message" text not null,
  "channel" text,
  "delivery_status" text,
  "read_at" timestamptz,
  "sent_at" timestamptz,
  "created_at" timestamptz default now() not null
);

create table "public"."account_preferences" (
  "user_id" uuid not null,
  "preferred_language" text default 'en'::text not null,
  "updated_at" timestamptz default now() not null
);

create table "public"."admin_members" (
  "id" uuid default gen_random_uuid() not null,
  "user_id" uuid not null,
  "admin_role" text not null,
  "active" boolean default false not null,
  "must_change_password" boolean default false not null,
  "created_at" timestamptz default now() not null
);

create table "public"."appointment_ticket_history" (
  "id" uuid default gen_random_uuid() not null,
  "appointment_ticket_id" uuid not null,
  "old_status" text,
  "new_status" text not null,
  "changed_by" uuid,
  "notes" text,
  "created_at" timestamptz default now() not null
);

create table "public"."appointment_tickets" (
  "id" uuid default gen_random_uuid() not null,
  "ticket_code" text default ('PC-'::text || upper(substr(replace((gen_random_uuid())::text, '-'::text, ''::text), 1, 10))) not null,
  "citizen_id" uuid not null,
  "request_id" uuid,
  "organization_id" uuid not null,
  "created_by" uuid,
  "proposed_appointment_at" timestamptz,
  "confirmed_appointment_at" timestamptz,
  "appointment_location" text,
  "agreed_price" numeric(12,2),
  "currency" text default 'RWF'::text not null,
  "price_decision" text default 'Pending'::text not null,
  "doctor_response" text,
  "status" text default 'Draft'::text not null,
  "organization_response_notes" text,
  "created_at" timestamptz default now() not null,
  "updated_at" timestamptz default now() not null,
  "organization_response" text default 'Pending'::text not null
);

create table "public"."audit_logs" (
  "id" uuid default gen_random_uuid() not null,
  "actor_id" uuid,
  "action" text not null,
  "entity_type" text not null,
  "entity_id" uuid,
  "details" jsonb,
  "created_at" timestamptz default now() not null
);

create table "public"."citizens" (
  "id" uuid not null,
  "full_name" text not null,
  "preferred_language" text default 'en'::text not null,
  "district" text,
  "created_at" timestamptz default now() not null
);

create table "public"."consent_records" (
  "id" uuid default gen_random_uuid() not null,
  "citizen_id" uuid not null,
  "request_id" uuid,
  "organization_id" uuid,
  "consent_given" boolean default false not null,
  "consent_text" text,
  "consented_at" timestamptz,
  "withdrawn_at" timestamptz,
  "created_at" timestamptz default now() not null
);

create table "public"."notifications" (
  "id" uuid default gen_random_uuid() not null,
  "citizen_id" uuid not null,
  "request_id" uuid,
  "title" text not null,
  "message" text not null,
  "channel" text,
  "sent_at" timestamptz,
  "read_at" timestamptz,
  "created_at" timestamptz default now() not null
);

create table "public"."organization_members" (
  "id" uuid default gen_random_uuid() not null,
  "organization_id" uuid not null,
  "user_id" uuid not null,
  "member_role" text not null,
  "active" boolean default true not null,
  "created_at" timestamptz default now() not null
);

create table "public"."organizations" (
  "id" uuid default gen_random_uuid() not null,
  "name" text not null,
  "description" text,
  "email" text,
  "phone" text,
  "website" text,
  "address" text,
  "verified" boolean default false not null,
  "created_at" timestamptz default now() not null,
  "provider_type" text
);

create table "public"."provider_applications" (
  "id" uuid default gen_random_uuid() not null,
  "applicant_user_id" uuid not null,
  "organization_name" text not null,
  "provider_type" text not null,
  "contact_email" text not null,
  "phone" text not null,
  "website" text,
  "address" text not null,
  "description" text not null,
  "registration_reference" text,
  "professional_credential_reference" text,
  "application_status" text default 'pending'::text not null,
  "review_notes" text,
  "reviewed_by" uuid,
  "reviewed_at" timestamptz,
  "organization_id" uuid,
  "publicly_listed_at" timestamptz,
  "created_at" timestamptz default now() not null,
  "updated_at" timestamptz default now() not null
);

create table "public"."request_status_history" (
  "id" uuid default gen_random_uuid() not null,
  "request_id" uuid not null,
  "old_status" text,
  "new_status" text not null,
  "changed_by" uuid,
  "notes" text,
  "created_at" timestamptz default now() not null
);

create table "public"."requests" (
  "id" uuid default gen_random_uuid() not null,
  "citizen_id" uuid not null,
  "service_id" uuid,
  "reference_number" text not null,
  "description" text not null,
  "status" text default 'Pending'::text not null,
  "preferred_appointment_date" date,
  "preferred_appointment_time" text,
  "preferred_consultation_mode" text,
  "preferred_location" text,
  "affordability_note" text,
  "created_at" timestamptz default now() not null,
  "updated_at" timestamptz default now() not null
);

create table "public"."services" (
  "id" uuid default gen_random_uuid() not null,
  "organization_id" uuid not null,
  "name" text not null,
  "description" text,
  "category" text,
  "location" text,
  "active" boolean default false not null,
  "created_at" timestamptz default now() not null
);

alter table "private"."account_security" add constraint "account_security_must_change_password_not_null" NOT NULL must_change_password;

alter table "private"."account_security" add constraint "account_security_must_set_provider_password_not_null" NOT NULL must_set_provider_password;

alter table "private"."account_security" add constraint "account_security_pkey" PRIMARY KEY (user_id);

alter table "private"."account_security" add constraint "account_security_updated_at_not_null" NOT NULL updated_at;

alter table "private"."account_security" add constraint "account_security_user_id_fkey" FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "private"."account_security" add constraint "account_security_user_id_not_null" NOT NULL user_id;

alter table "private"."admin_email_allowlist" add constraint "admin_email_allowlist_created_at_not_null" NOT NULL created_at;

alter table "private"."admin_email_allowlist" add constraint "admin_email_allowlist_email_check" CHECK ((email = lower(btrim(email))));

alter table "private"."admin_email_allowlist" add constraint "admin_email_allowlist_email_not_null" NOT NULL email;

alter table "private"."admin_email_allowlist" add constraint "admin_email_allowlist_enabled_not_null" NOT NULL enabled;

alter table "private"."admin_email_allowlist" add constraint "admin_email_allowlist_pkey" PRIMARY KEY (email);

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_created_at_not_null" NOT NULL created_at;

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_email_check" CHECK ((email = lower(btrim(email))));

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_email_not_null" NOT NULL email;

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_expires_at_not_null" NOT NULL expires_at;

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_id_not_null" NOT NULL id;

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_invited_by_fkey" FOREIGN KEY (invited_by) REFERENCES neon_auth."user"(id);

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_invited_by_not_null" NOT NULL invited_by;

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_invited_user_id_fkey" FOREIGN KEY (invited_user_id) REFERENCES neon_auth."user"(id) ON DELETE SET NULL;

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_member_role_check" CHECK ((member_role = ANY (ARRAY['doctor'::text, 'staff'::text])));

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_member_role_not_null" NOT NULL member_role;

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_organization_id_not_null" NOT NULL organization_id;

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_pkey" PRIMARY KEY (id);

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text, 'cancelled'::text, 'expired'::text])));

alter table "private"."organization_staff_invitations" add constraint "organization_staff_invitations_status_not_null" NOT NULL status;

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_applicant_user_id_fkey" FOREIGN KEY (applicant_user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_applicant_user_id_not_null" NOT NULL applicant_user_id;

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_application_id_fkey" FOREIGN KEY (application_id) REFERENCES provider_applications(id) ON DELETE CASCADE;

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_application_id_not_null" NOT NULL application_id;

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_content_type_check" CHECK ((content_type = ANY (ARRAY['application/pdf'::text, 'image/jpeg'::text, 'image/png'::text])));

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_content_type_not_null" NOT NULL content_type;

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_created_at_not_null" NOT NULL created_at;

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_file_size_bytes_check" CHECK (((file_size_bytes > 0) AND (file_size_bytes <= 10485760)));

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_file_size_bytes_not_null" NOT NULL file_size_bytes;

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_id_not_null" NOT NULL id;

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_object_key_key" UNIQUE (object_key);

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_object_key_not_null" NOT NULL object_key;

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_original_filename_not_null" NOT NULL original_filename;

alter table "private"."provider_application_evidence" add constraint "provider_application_evidence_pkey" PRIMARY KEY (id);

alter table "public"."account_notifications" add constraint "account_notifications_appointment_ticket_id_fkey" FOREIGN KEY (appointment_ticket_id) REFERENCES appointment_tickets(id) ON DELETE SET NULL;

alter table "public"."account_notifications" add constraint "account_notifications_created_at_not_null" NOT NULL created_at;

alter table "public"."account_notifications" add constraint "account_notifications_id_not_null" NOT NULL id;

alter table "public"."account_notifications" add constraint "account_notifications_message_not_null" NOT NULL message;

alter table "public"."account_notifications" add constraint "account_notifications_pkey" PRIMARY KEY (id);

alter table "public"."account_notifications" add constraint "account_notifications_recipient_user_id_fkey" FOREIGN KEY (recipient_user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "public"."account_notifications" add constraint "account_notifications_recipient_user_id_not_null" NOT NULL recipient_user_id;

alter table "public"."account_notifications" add constraint "account_notifications_request_id_fkey" FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE SET NULL;

alter table "public"."account_notifications" add constraint "account_notifications_title_not_null" NOT NULL title;

alter table "public"."account_preferences" add constraint "account_preferences_pkey" PRIMARY KEY (user_id);

alter table "public"."account_preferences" add constraint "account_preferences_preferred_language_check" CHECK ((preferred_language = ANY (ARRAY['en'::text, 'rw'::text, 'fr'::text])));

alter table "public"."account_preferences" add constraint "account_preferences_preferred_language_not_null" NOT NULL preferred_language;

alter table "public"."account_preferences" add constraint "account_preferences_updated_at_not_null" NOT NULL updated_at;

alter table "public"."account_preferences" add constraint "account_preferences_user_id_fkey" FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "public"."account_preferences" add constraint "account_preferences_user_id_not_null" NOT NULL user_id;

alter table "public"."admin_members" add constraint "admin_members_active_not_null" NOT NULL active;

alter table "public"."admin_members" add constraint "admin_members_admin_role_check" CHECK ((admin_role = ANY (ARRAY['super_admin'::text, 'coordinator'::text, 'support_officer'::text, 'auditor'::text])));

alter table "public"."admin_members" add constraint "admin_members_admin_role_not_null" NOT NULL admin_role;

alter table "public"."admin_members" add constraint "admin_members_created_at_not_null" NOT NULL created_at;

alter table "public"."admin_members" add constraint "admin_members_id_not_null" NOT NULL id;

alter table "public"."admin_members" add constraint "admin_members_must_change_password_not_null" NOT NULL must_change_password;

alter table "public"."admin_members" add constraint "admin_members_pkey" PRIMARY KEY (id);

alter table "public"."admin_members" add constraint "admin_members_user_id_fkey" FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "public"."admin_members" add constraint "admin_members_user_id_key" UNIQUE (user_id);

alter table "public"."admin_members" add constraint "admin_members_user_id_not_null" NOT NULL user_id;

alter table "public"."appointment_ticket_history" add constraint "appointment_ticket_history_appointment_ticket_id_fkey" FOREIGN KEY (appointment_ticket_id) REFERENCES appointment_tickets(id) ON DELETE CASCADE;

alter table "public"."appointment_ticket_history" add constraint "appointment_ticket_history_appointment_ticket_id_not_null" NOT NULL appointment_ticket_id;

alter table "public"."appointment_ticket_history" add constraint "appointment_ticket_history_changed_by_fkey" FOREIGN KEY (changed_by) REFERENCES neon_auth."user"(id) ON DELETE SET NULL;

alter table "public"."appointment_ticket_history" add constraint "appointment_ticket_history_created_at_not_null" NOT NULL created_at;

alter table "public"."appointment_ticket_history" add constraint "appointment_ticket_history_id_not_null" NOT NULL id;

alter table "public"."appointment_ticket_history" add constraint "appointment_ticket_history_new_status_not_null" NOT NULL new_status;

alter table "public"."appointment_ticket_history" add constraint "appointment_ticket_history_pkey" PRIMARY KEY (id);

alter table "public"."appointment_tickets" add constraint "appointment_tickets_agreed_price_check" CHECK (((agreed_price IS NULL) OR (agreed_price >= (0)::numeric)));

alter table "public"."appointment_tickets" add constraint "appointment_tickets_citizen_id_fkey" FOREIGN KEY (citizen_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_citizen_id_not_null" NOT NULL citizen_id;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_created_at_not_null" NOT NULL created_at;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_created_by_fkey" FOREIGN KEY (created_by) REFERENCES neon_auth."user"(id) ON DELETE SET NULL;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_currency_not_null" NOT NULL currency;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_id_not_null" NOT NULL id;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE RESTRICT;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_organization_id_not_null" NOT NULL organization_id;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_organization_response_check" CHECK ((organization_response = ANY (ARRAY['Pending'::text, 'Approved'::text, 'Rejected'::text, 'Reschedule requested'::text])));

alter table "public"."appointment_tickets" add constraint "appointment_tickets_organization_response_not_null" NOT NULL organization_response;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_pkey" PRIMARY KEY (id);

alter table "public"."appointment_tickets" add constraint "appointment_tickets_price_decision_check" CHECK ((price_decision = ANY (ARRAY['Pending'::text, 'Accepted'::text, 'Declined'::text])));

alter table "public"."appointment_tickets" add constraint "appointment_tickets_price_decision_not_null" NOT NULL price_decision;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_request_id_fkey" FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE SET NULL;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_status_check" CHECK ((status = ANY (ARRAY['Draft'::text, 'Sent to organization'::text, 'Received by organization'::text, 'Awaiting doctor response'::text, 'Awaiting citizen price approval'::text, 'Awaiting appointment confirmation'::text, 'Confirmed'::text, 'Declined by organization'::text, 'Declined by citizen'::text, 'Reschedule requested'::text, 'Completed'::text, 'Cancelled'::text])));

alter table "public"."appointment_tickets" add constraint "appointment_tickets_status_not_null" NOT NULL status;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_ticket_code_key" UNIQUE (ticket_code);

alter table "public"."appointment_tickets" add constraint "appointment_tickets_ticket_code_not_null" NOT NULL ticket_code;

alter table "public"."appointment_tickets" add constraint "appointment_tickets_updated_at_not_null" NOT NULL updated_at;

alter table "public"."audit_logs" add constraint "audit_logs_action_not_null" NOT NULL action;

alter table "public"."audit_logs" add constraint "audit_logs_actor_id_fkey" FOREIGN KEY (actor_id) REFERENCES neon_auth."user"(id) ON DELETE SET NULL;

alter table "public"."audit_logs" add constraint "audit_logs_created_at_not_null" NOT NULL created_at;

alter table "public"."audit_logs" add constraint "audit_logs_entity_type_not_null" NOT NULL entity_type;

alter table "public"."audit_logs" add constraint "audit_logs_id_not_null" NOT NULL id;

alter table "public"."audit_logs" add constraint "audit_logs_pkey" PRIMARY KEY (id);

alter table "public"."citizens" add constraint "citizens_created_at_not_null" NOT NULL created_at;

alter table "public"."citizens" add constraint "citizens_full_name_not_null" NOT NULL full_name;

alter table "public"."citizens" add constraint "citizens_id_fkey" FOREIGN KEY (id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "public"."citizens" add constraint "citizens_id_not_null" NOT NULL id;

alter table "public"."citizens" add constraint "citizens_pkey" PRIMARY KEY (id);

alter table "public"."citizens" add constraint "citizens_preferred_language_check" CHECK ((preferred_language = ANY (ARRAY['en'::text, 'rw'::text, 'fr'::text])));

alter table "public"."citizens" add constraint "citizens_preferred_language_not_null" NOT NULL preferred_language;

alter table "public"."consent_records" add constraint "consent_records_citizen_id_fkey" FOREIGN KEY (citizen_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "public"."consent_records" add constraint "consent_records_citizen_id_not_null" NOT NULL citizen_id;

alter table "public"."consent_records" add constraint "consent_records_consent_given_not_null" NOT NULL consent_given;

alter table "public"."consent_records" add constraint "consent_records_created_at_not_null" NOT NULL created_at;

alter table "public"."consent_records" add constraint "consent_records_id_not_null" NOT NULL id;

alter table "public"."consent_records" add constraint "consent_records_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;

alter table "public"."consent_records" add constraint "consent_records_pkey" PRIMARY KEY (id);

alter table "public"."consent_records" add constraint "consent_records_request_id_fkey" FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE;

alter table "public"."notifications" add constraint "notifications_citizen_id_fkey" FOREIGN KEY (citizen_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "public"."notifications" add constraint "notifications_citizen_id_not_null" NOT NULL citizen_id;

alter table "public"."notifications" add constraint "notifications_created_at_not_null" NOT NULL created_at;

alter table "public"."notifications" add constraint "notifications_id_not_null" NOT NULL id;

alter table "public"."notifications" add constraint "notifications_message_not_null" NOT NULL message;

alter table "public"."notifications" add constraint "notifications_pkey" PRIMARY KEY (id);

alter table "public"."notifications" add constraint "notifications_request_id_fkey" FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE SET NULL;

alter table "public"."notifications" add constraint "notifications_title_not_null" NOT NULL title;

alter table "public"."organization_members" add constraint "organization_members_active_not_null" NOT NULL active;

alter table "public"."organization_members" add constraint "organization_members_created_at_not_null" NOT NULL created_at;

alter table "public"."organization_members" add constraint "organization_members_id_not_null" NOT NULL id;

alter table "public"."organization_members" add constraint "organization_members_member_role_check" CHECK ((member_role = ANY (ARRAY['organization_admin'::text, 'doctor'::text, 'staff'::text])));

alter table "public"."organization_members" add constraint "organization_members_member_role_not_null" NOT NULL member_role;

alter table "public"."organization_members" add constraint "organization_members_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;

alter table "public"."organization_members" add constraint "organization_members_organization_id_not_null" NOT NULL organization_id;

alter table "public"."organization_members" add constraint "organization_members_organization_id_user_id_key" UNIQUE (organization_id, user_id);

alter table "public"."organization_members" add constraint "organization_members_pkey" PRIMARY KEY (id);

alter table "public"."organization_members" add constraint "organization_members_user_id_fkey" FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "public"."organization_members" add constraint "organization_members_user_id_not_null" NOT NULL user_id;

alter table "public"."organizations" add constraint "organizations_created_at_not_null" NOT NULL created_at;

alter table "public"."organizations" add constraint "organizations_id_not_null" NOT NULL id;

alter table "public"."organizations" add constraint "organizations_name_not_null" NOT NULL name;

alter table "public"."organizations" add constraint "organizations_pkey" PRIMARY KEY (id);

alter table "public"."organizations" add constraint "organizations_verified_not_null" NOT NULL verified;

alter table "public"."provider_applications" add constraint "provider_applications_address_check" CHECK (((char_length(btrim(address)) >= 3) AND (char_length(btrim(address)) <= 300)));

alter table "public"."provider_applications" add constraint "provider_applications_address_not_null" NOT NULL address;

alter table "public"."provider_applications" add constraint "provider_applications_applicant_user_id_fkey" FOREIGN KEY (applicant_user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "public"."provider_applications" add constraint "provider_applications_applicant_user_id_not_null" NOT NULL applicant_user_id;

alter table "public"."provider_applications" add constraint "provider_applications_application_status_check" CHECK ((application_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])));

alter table "public"."provider_applications" add constraint "provider_applications_application_status_not_null" NOT NULL application_status;

alter table "public"."provider_applications" add constraint "provider_applications_check" CHECK ((((provider_type = 'institution'::text) AND (NULLIF(btrim(registration_reference), ''::text) IS NOT NULL)) OR ((provider_type = 'independent_professional'::text) AND (NULLIF(btrim(professional_credential_reference), ''::text) IS NOT NULL))));

alter table "public"."provider_applications" add constraint "provider_applications_check1" CHECK ((((application_status = 'pending'::text) AND (reviewed_by IS NULL) AND (reviewed_at IS NULL) AND (organization_id IS NULL)) OR ((application_status = 'approved'::text) AND (reviewed_by IS NOT NULL) AND (reviewed_at IS NOT NULL) AND (organization_id IS NOT NULL)) OR ((application_status = 'rejected'::text) AND (reviewed_by IS NOT NULL) AND (reviewed_at IS NOT NULL) AND (organization_id IS NULL))));

alter table "public"."provider_applications" add constraint "provider_applications_contact_email_check" CHECK (((char_length(btrim(contact_email)) >= 5) AND (char_length(btrim(contact_email)) <= 254)));

alter table "public"."provider_applications" add constraint "provider_applications_contact_email_not_null" NOT NULL contact_email;

alter table "public"."provider_applications" add constraint "provider_applications_created_at_not_null" NOT NULL created_at;

alter table "public"."provider_applications" add constraint "provider_applications_description_check" CHECK (((char_length(btrim(description)) >= 20) AND (char_length(btrim(description)) <= 3000)));

alter table "public"."provider_applications" add constraint "provider_applications_description_not_null" NOT NULL description;

alter table "public"."provider_applications" add constraint "provider_applications_id_not_null" NOT NULL id;

alter table "public"."provider_applications" add constraint "provider_applications_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES organizations(id);

alter table "public"."provider_applications" add constraint "provider_applications_organization_name_check" CHECK (((char_length(btrim(organization_name)) >= 2) AND (char_length(btrim(organization_name)) <= 180)));

alter table "public"."provider_applications" add constraint "provider_applications_organization_name_not_null" NOT NULL organization_name;

alter table "public"."provider_applications" add constraint "provider_applications_phone_check" CHECK (((char_length(btrim(phone)) >= 6) AND (char_length(btrim(phone)) <= 40)));

alter table "public"."provider_applications" add constraint "provider_applications_phone_not_null" NOT NULL phone;

alter table "public"."provider_applications" add constraint "provider_applications_pkey" PRIMARY KEY (id);

alter table "public"."provider_applications" add constraint "provider_applications_provider_type_check" CHECK ((provider_type = ANY (ARRAY['institution'::text, 'independent_professional'::text])));

alter table "public"."provider_applications" add constraint "provider_applications_provider_type_not_null" NOT NULL provider_type;

alter table "public"."provider_applications" add constraint "provider_applications_reviewed_by_fkey" FOREIGN KEY (reviewed_by) REFERENCES neon_auth."user"(id);

alter table "public"."provider_applications" add constraint "provider_applications_updated_at_not_null" NOT NULL updated_at;

alter table "public"."request_status_history" add constraint "request_status_history_changed_by_fkey" FOREIGN KEY (changed_by) REFERENCES neon_auth."user"(id) ON DELETE SET NULL;

alter table "public"."request_status_history" add constraint "request_status_history_created_at_not_null" NOT NULL created_at;

alter table "public"."request_status_history" add constraint "request_status_history_id_not_null" NOT NULL id;

alter table "public"."request_status_history" add constraint "request_status_history_new_status_not_null" NOT NULL new_status;

alter table "public"."request_status_history" add constraint "request_status_history_pkey" PRIMARY KEY (id);

alter table "public"."request_status_history" add constraint "request_status_history_request_id_fkey" FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE;

alter table "public"."request_status_history" add constraint "request_status_history_request_id_not_null" NOT NULL request_id;

alter table "public"."requests" add constraint "requests_citizen_id_fkey" FOREIGN KEY (citizen_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

alter table "public"."requests" add constraint "requests_citizen_id_not_null" NOT NULL citizen_id;

alter table "public"."requests" add constraint "requests_created_at_not_null" NOT NULL created_at;

alter table "public"."requests" add constraint "requests_description_not_null" NOT NULL description;

alter table "public"."requests" add constraint "requests_id_not_null" NOT NULL id;

alter table "public"."requests" add constraint "requests_pkey" PRIMARY KEY (id);

alter table "public"."requests" add constraint "requests_preferred_consultation_mode_check" CHECK (((preferred_consultation_mode IS NULL) OR (preferred_consultation_mode = ANY (ARRAY['in_person'::text, 'online'::text, 'either'::text]))));

alter table "public"."requests" add constraint "requests_reference_number_key" UNIQUE (reference_number);

alter table "public"."requests" add constraint "requests_reference_number_not_null" NOT NULL reference_number;

alter table "public"."requests" add constraint "requests_service_id_fkey" FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE SET NULL;

alter table "public"."requests" add constraint "requests_status_not_null" NOT NULL status;

alter table "public"."requests" add constraint "requests_updated_at_not_null" NOT NULL updated_at;

alter table "public"."services" add constraint "services_active_not_null" NOT NULL active;

alter table "public"."services" add constraint "services_created_at_not_null" NOT NULL created_at;

alter table "public"."services" add constraint "services_id_not_null" NOT NULL id;

alter table "public"."services" add constraint "services_name_not_null" NOT NULL name;

alter table "public"."services" add constraint "services_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;

alter table "public"."services" add constraint "services_organization_id_not_null" NOT NULL organization_id;

alter table "public"."services" add constraint "services_pkey" PRIMARY KEY (id);

CREATE INDEX idx_provider_staff_invites_email_pending ON private.organization_staff_invitations USING btree (email, status, expires_at);

CREATE INDEX idx_provider_staff_invites_org_pending ON private.organization_staff_invitations USING btree (organization_id, status, created_at DESC);

CREATE INDEX idx_provider_staff_invites_user_pending ON private.organization_staff_invitations USING btree (invited_user_id, status, expires_at);

CREATE UNIQUE INDEX uq_provider_staff_invitation_pending_email ON private.organization_staff_invitations USING btree (organization_id, email) WHERE (status = 'pending'::text);

CREATE INDEX idx_account_notifications_recipient_id ON public.account_notifications USING btree (recipient_user_id);

CREATE INDEX idx_account_notifications_request_id ON public.account_notifications USING btree (request_id);

CREATE INDEX idx_appointment_ticket_history_ticket_id ON public.appointment_ticket_history USING btree (appointment_ticket_id);

CREATE INDEX idx_appointment_tickets_citizen_id ON public.appointment_tickets USING btree (citizen_id);

CREATE INDEX idx_appointment_tickets_organization_id ON public.appointment_tickets USING btree (organization_id);

CREATE INDEX idx_audit_logs_actor_id ON public.audit_logs USING btree (actor_id);

CREATE INDEX idx_consent_records_citizen_id ON public.consent_records USING btree (citizen_id);

CREATE INDEX idx_consent_records_organization_id ON public.consent_records USING btree (organization_id);

CREATE INDEX idx_consent_records_request_id ON public.consent_records USING btree (request_id);

CREATE INDEX idx_notifications_citizen_id ON public.notifications USING btree (citizen_id);

CREATE INDEX idx_organization_members_user_id ON public.organization_members USING btree (user_id);

CREATE UNIQUE INDEX provider_applications_one_pending_per_user ON public.provider_applications USING btree (applicant_user_id) WHERE (application_status = 'pending'::text);

CREATE INDEX provider_applications_review_queue_idx ON public.provider_applications USING btree (application_status, created_at DESC);

CREATE INDEX idx_request_status_history_request_id ON public.request_status_history USING btree (request_id);

CREATE INDEX idx_requests_citizen_id ON public.requests USING btree (citizen_id);

CREATE INDEX idx_requests_service_id ON public.requests USING btree (service_id);

CREATE INDEX idx_services_organization_id ON public.services USING btree (organization_id);

alter table "private"."account_security" enable row level security;

alter table "private"."admin_email_allowlist" enable row level security;

alter table "private"."organization_staff_invitations" enable row level security;

alter table "private"."provider_application_evidence" enable row level security;

alter table "public"."account_notifications" enable row level security;

alter table "public"."account_preferences" enable row level security;

alter table "public"."admin_members" enable row level security;

alter table "public"."appointment_ticket_history" enable row level security;

alter table "public"."appointment_tickets" enable row level security;

alter table "public"."audit_logs" enable row level security;

alter table "public"."citizens" enable row level security;

alter table "public"."consent_records" enable row level security;

alter table "public"."notifications" enable row level security;

alter table "public"."organization_members" enable row level security;

alter table "public"."organizations" enable row level security;

alter table "public"."provider_applications" enable row level security;

alter table "public"."request_status_history" enable row level security;

alter table "public"."requests" enable row level security;

alter table "public"."services" enable row level security;

CREATE OR REPLACE FUNCTION private.create_appointment_sent_notifications(p_ticket_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ declare v_count integer; begin insert into public.account_notifications (recipient_user_id, appointment_ticket_id, request_id, notification_type, title, message, channel, delivery_status) select om.user_id, t.id, t.request_id, 'referral_received', 'New consented support referral', 'A citizen has consented to share a support request with your organisation. Review the referral in your provider workspace.', 'in_app', 'pending' from public.appointment_tickets t join public.organization_members om on om.organization_id=t.organization_id and om.active is true where t.id=p_ticket_id and om.member_role in ('organization_admin','doctor','staff'); get diagnostics v_count = row_count; return v_count; end $function$;

CREATE OR REPLACE FUNCTION private.organization_can_access_ticket(p_ticket_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ select auth.uid() is not null and exists (select 1 from public.appointment_tickets t join public.organization_members om on om.organization_id=t.organization_id and om.user_id=auth.uid() and om.active is true where t.id=p_ticket_id and exists (select 1 from public.consent_records cr where cr.citizen_id=t.citizen_id and cr.request_id=t.request_id and cr.organization_id=t.organization_id and cr.consent_given is true and cr.consented_at is not null and cr.withdrawn_at is null)) $function$;

CREATE OR REPLACE FUNCTION private.organization_can_read_withdrawal_notification(p_ticket_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
  select auth.uid() is not null and exists (
    select 1
    from public.appointment_tickets t
    join public.organization_members om
      on om.organization_id = t.organization_id
     and om.user_id = (select auth.uid())
     and om.member_role = 'organization_admin'
     and om.active is true
    where t.id = p_ticket_id
      and t.status = 'Cancelled'
  );
$function$;

CREATE OR REPLACE FUNCTION public.accept_provider_staff_invitation(p_invitation_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ declare v_user uuid:=auth.uid(); v_email text; v_inv private.organization_staff_invitations%rowtype; begin if v_user is null then raise exception 'Sign in to accept this invitation.'; end if; select lower(email) into v_email from neon_auth."user" where id=v_user; if v_email is null then raise exception 'Your account email could not be verified.'; end if; select * into v_inv from private.organization_staff_invitations where id=p_invitation_id and email=v_email and (invited_user_id is null or invited_user_id=v_user) and status='pending' and expires_at>now() for update; if not found then raise exception 'This invitation is unavailable or has expired.'; end if; insert into public.organization_members(organization_id,user_id,member_role,active) values(v_inv.organization_id,v_user,v_inv.member_role,true) on conflict(organization_id,user_id) do update set member_role=excluded.member_role,active=true; update private.organization_staff_invitations set status='accepted',invited_user_id=v_user,accepted_at=now() where id=p_invitation_id; insert into public.account_notifications(recipient_user_id,notification_type,title,message,channel,delivery_status) select om.user_id,'provider_staff_invitation_accepted','Support Provider invitation accepted','A team member has accepted your organisation invitation.','in_app','pending' from public.organization_members om where om.organization_id=v_inv.organization_id and om.member_role='organization_admin' and om.active is true; insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(v_user,'provider_staff_invitation_accepted','organization_staff_invitation',p_invitation_id,jsonb_build_object('organization_id',v_inv.organization_id)); return v_inv.organization_id; end $function$;

CREATE OR REPLACE FUNCTION public.can_upload_provider_application_evidence(p_application_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ select auth.uid() is not null and exists(select 1 from public.provider_applications a where a.id=p_application_id and a.applicant_user_id=auth.uid() and a.application_status in ('pending','approved')) $function$;

CREATE OR REPLACE FUNCTION public.cancel_provider_staff_invitation(p_invitation_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ declare v_user uuid:=auth.uid(); v_org uuid; v_email text; begin select organization_id,email into v_org,v_email from private.organization_staff_invitations where id=p_invitation_id and status='pending' for update; if not found then return false; end if; if not exists(select 1 from public.organization_members where organization_id=v_org and user_id=v_user and member_role='organization_admin' and active is true) then raise exception 'Only an active organisation administrator can cancel invitations.'; end if; update private.organization_staff_invitations set status='cancelled' where id=p_invitation_id and status='pending'; insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(v_user,'provider_staff_invitation_cancelled','organization_staff_invitation',p_invitation_id,jsonb_build_object('organization_id',v_org,'email',v_email)); return true; end $function$;

CREATE OR REPLACE FUNCTION public.complete_admin_password_setup()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ declare v_user uuid:=auth.uid(); v_email text; v_started timestamptz; v_password_updated timestamptz; begin if v_user is null then raise exception 'Sign in is required.'; end if; select lower(email) into v_email from neon_auth."user" where id=v_user; if not exists(select 1 from private.admin_email_allowlist a where a.email=v_email and a.enabled is true) then raise exception 'This account is not authorised for administrator access.'; end if; select s.password_setup_started_at,a."updatedAt" into v_started,v_password_updated from private.account_security s join neon_auth.account a on a."userId"=s.user_id and a.providerId='credential' where s.user_id=v_user and s.must_change_password is true; if v_started is null or v_password_updated is null or v_password_updated<=v_started then raise exception 'Change your password before completing administrator setup.'; end if; update public.admin_members set active=true,must_change_password=false where user_id=v_user and active is false and must_change_password is true; if not found then raise exception 'No pending administrator password setup was found.'; end if; update private.account_security set must_change_password=false,updated_at=now() where user_id=v_user; insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(v_user,'admin_password_setup_completed','admin_member',v_user,jsonb_build_object('email',v_email)); return true; end $function$;

CREATE OR REPLACE FUNCTION public.confirm_appointment(p_ticket_id uuid, p_confirmed_at timestamp with time zone, p_location text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_request_id uuid;
  v_organization_id uuid;
  v_old_status text;
  v_proposed_at timestamptz;
  v_proposed_location text;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id
      and am.admin_role = 'super_admin'
      and am.active is true
      and am.must_change_password is false
  ) then
    raise exception 'Only an active super administrator can confirm appointments.';
  end if;

  if p_ticket_id is null then
    raise exception 'An appointment ticket is required.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.status,
         t.proposed_appointment_at, t.appointment_location
    into v_citizen_id, v_request_id, v_organization_id, v_old_status,
         v_proposed_at, v_proposed_location
  from public.appointment_tickets t
  join public.organizations o on o.id = t.organization_id and o.verified is true
  where t.id = p_ticket_id
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = t.organization_id
        and om.member_role = 'organization_admin'
        and om.active is true
    )
    and t.price_decision = 'Accepted'
    and t.organization_response = 'Approved'
  for update;

  if not found or v_old_status <> 'Awaiting appointment confirmation' then
    raise exception 'Provider approval and citizen price acceptance are required before confirmation.';
  end if;

  if v_proposed_at is null
     or v_proposed_at <= pg_catalog.now()
     or v_proposed_location is null
     or pg_catalog.btrim(v_proposed_location) = '' then
    raise exception 'The Support Provider must propose a future appointment date, time and location before confirmation.';
  end if;

  -- The administrator confirms the provider's proposal; they cannot replace its schedule.
  if p_confirmed_at is distinct from v_proposed_at
     or p_location is null
     or pg_catalog.btrim(p_location) is distinct from v_proposed_location then
    raise exception 'Confirm the exact date, time and location proposed by the Support Provider.';
  end if;

  -- Serialize confirmation against concurrent citizen consent withdrawal.
  perform 1 from public.consent_records c
  where c.citizen_id = v_citizen_id
    and c.request_id = v_request_id
    and c.organization_id = v_organization_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null
  for update;

  if not found then
    raise exception 'Active citizen consent is required.';
  end if;

  update public.appointment_tickets
  set confirmed_appointment_at = v_proposed_at,
      status = 'Confirmed',
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, 'Confirmed', v_user_id);

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, p_ticket_id, v_request_id,
    'appointment_confirmed',
    'Appointment confirmed',
    'Your appointment has been confirmed. Sign in to review the appointment details.',
    'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select om.user_id, p_ticket_id, v_request_id,
    'appointment_confirmed',
    'Appointment confirmed',
    'The appointment has been confirmed by Project Conqueror.',
    'in_app', 'pending'
  from public.organization_members om
  where om.organization_id = v_organization_id
    and om.member_role = 'organization_admin'
    and om.active is true;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'appointment_confirmed',
    'Appointment confirmed',
    'The appointment has been confirmed. Review the appointment record.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'appointment_confirmed', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object(
      'request_id', v_request_id,
      'organization_id', v_organization_id,
      'confirmed_appointment_at', v_proposed_at
    ));

  return 'Confirmed';
end;
$function$;

CREATE OR REPLACE FUNCTION public.create_appointment_ticket(p_request_id uuid, p_organization_id uuid)
 RETURNS TABLE(ticket_id uuid, ticket_code text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_service_id uuid;
  v_request_status text;
  v_ticket_id uuid;
  v_ticket_code text;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id
      and am.active is true
      and am.admin_role in ('super_admin', 'coordinator', 'support_officer')
  ) then
    raise exception 'An active referral coordinator is required.';
  end if;

  if p_request_id is null or p_organization_id is null then
    raise exception 'A request and Support Provider are required.';
  end if;

  select r.citizen_id, r.service_id, r.status
    into v_citizen_id, v_service_id, v_request_status
  from public.requests r
  where r.id = p_request_id
  for update;

  if not found then
    raise exception 'Support request not found.';
  end if;

  if v_request_status in ('Served', 'Unavailable', 'Closed') then
    raise exception 'This support request is no longer open for referral.';
  end if;

  if not exists (
    select 1 from public.organizations o
    where o.id = p_organization_id and o.verified is true
  ) then
    raise exception 'Only a verified Support Provider can receive a referral.';
  end if;

  if not exists (
    select 1 from public.organization_members om
    where om.organization_id = p_organization_id
      and om.member_role = 'organization_admin'
      and om.active is true
  ) then
    raise exception 'The selected Support Provider has no active authorised administrator.';
  end if;

  if v_service_id is not null and not exists (
    select 1 from public.services s
    where s.id = v_service_id
      and s.organization_id = p_organization_id
      and s.active is true
  ) then
    raise exception 'The selected Support Provider does not offer the requested service.';
  end if;

  if exists (
    select 1 from public.appointment_tickets t
    where t.request_id = p_request_id
      and t.status not in ('Declined by organization', 'Declined by citizen', 'Cancelled', 'Completed')
  ) then
    raise exception 'This request already has an active referral ticket.';
  end if;

  insert into public.appointment_tickets (
    citizen_id, request_id, organization_id, created_by, status
  )
  values (
    v_citizen_id, p_request_id, p_organization_id, v_user_id, 'Draft'
  )
  returning id, appointment_tickets.ticket_code
    into v_ticket_id, v_ticket_code;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (v_ticket_id, null, 'Draft', v_user_id);

  if v_request_status <> 'Under review' then
    update public.requests
    set status = 'Under review', updated_at = pg_catalog.now()
    where id = p_request_id;

    insert into public.request_status_history (
      request_id, old_status, new_status, changed_by
    ) values (p_request_id, v_request_status, 'Under review', v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, v_ticket_id, p_request_id,
    'referral_consent_requested',
    'Review a proposed Support Provider referral',
    'Project Conqueror has selected a verified Support Provider for your request. Please review the provider and decide whether you consent to sharing your request details.',
    'in_app', 'pending'
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'referral_ticket_created', 'appointment_ticket', v_ticket_id,
    pg_catalog.jsonb_build_object('request_id', p_request_id, 'organization_id', p_organization_id));

  return query select v_ticket_id, v_ticket_code;
end;
$function$;

CREATE OR REPLACE FUNCTION public.create_provider_staff_invitation(p_organization_id uuid, p_email text, p_member_role text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ declare v_user uuid:=auth.uid(); v_email text:=lower(btrim(coalesce(p_email,''))); v_existing uuid; v_id uuid; begin if v_user is null or p_organization_id is null then raise exception 'Sign in and an organisation are required.'; end if; if not exists(select 1 from public.organization_members om where om.organization_id=p_organization_id and om.user_id=v_user and om.member_role='organization_admin' and om.active is true) then raise exception 'Only an active organisation administrator can invite staff.'; end if; if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(v_email)>254 then raise exception 'Enter a valid staff email address.'; end if; if p_member_role not in ('doctor','staff') then raise exception 'Choose an allowed Support Provider staff role.'; end if; if exists(select 1 from public.organization_members om join neon_auth."user" u on u.id=om.user_id where om.organization_id=p_organization_id and lower(u.email)=v_email and om.active is true) then raise exception 'This person is already an active member of the organisation.'; end if; update private.organization_staff_invitations set status='expired' where organization_id=p_organization_id and email=v_email and status='pending' and expires_at<=now(); if exists(select 1 from private.organization_staff_invitations i where i.organization_id=p_organization_id and i.email=v_email and i.status='pending' and i.expires_at>now()) then raise exception 'A pending invitation already exists for this email.'; end if; select u.id into v_existing from neon_auth."user" u where lower(u.email)=v_email limit 1; insert into private.organization_staff_invitations(organization_id,email,invited_user_id,member_role,invited_by) values(p_organization_id,v_email,v_existing,p_member_role,v_user) returning id into v_id; if v_existing is not null then insert into public.account_notifications(recipient_user_id,notification_type,title,message,channel,delivery_status) values(v_existing,'provider_staff_invitation','Support Provider staff invitation','A Support Provider organisation has invited you to join its team. Sign in to review the invitation.','in_app','pending'); end if; insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(v_user,'provider_staff_invitation_created','organization_staff_invitation',v_id,jsonb_build_object('organization_id',p_organization_id,'member_role',p_member_role)); return jsonb_build_object('success',true,'invitation_id',v_id,'existing_user',v_existing is not null,'delivery','in_app'); end $function$;

CREATE OR REPLACE FUNCTION public.current_user_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$ select auth.uid() $function$;

CREATE OR REPLACE FUNCTION public.decide_appointment_price(p_ticket_id uuid, p_decision text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_request_id uuid;
  v_organization_id uuid;
  v_old_status text;
  v_new_status text;
  v_notification_type text;
  v_title text;
  v_message text;
  v_request_old_status text;
  v_request_new_status text;
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and an appointment ticket are required.';
  end if;

  if p_decision is null or p_decision not in ('Accepted', 'Declined') then
    raise exception 'Choose Accepted or Declined.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.status
    into v_citizen_id, v_request_id, v_organization_id, v_old_status
  from public.appointment_tickets t
  join public.requests r on r.id = t.request_id and r.citizen_id = t.citizen_id
  join public.organizations o on o.id = t.organization_id and o.verified is true
  where t.id = p_ticket_id
    and t.citizen_id = v_user_id
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = t.organization_id
        and om.member_role = 'organization_admin'
        and om.active is true
    )
    and t.price_decision = 'Pending'
    and t.agreed_price is not null
  for update of t;

  if not found or v_old_status <> 'Awaiting citizen price approval' then
    raise exception 'This price decision is not available to your account.';
  end if;

  -- Serialize the citizen's price decision against concurrent consent withdrawal.
  perform 1 from public.consent_records c
  where c.citizen_id = v_citizen_id
    and c.request_id = v_request_id
    and c.organization_id = v_organization_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null
  for update;
  if not found then
    raise exception 'Active citizen consent is required.';
  end if;

  if not exists (
    select 1 from public.consent_records c
    where c.citizen_id = v_citizen_id
      and c.request_id = v_request_id
      and c.organization_id = v_organization_id
      and c.consent_given is true
      and c.consented_at is not null
      and c.withdrawn_at is null
  ) then
    raise exception 'Active citizen consent is required.';
  end if;

  if p_decision = 'Accepted' then
    v_new_status := 'Awaiting appointment confirmation';
    v_notification_type := 'citizen_accepted_price';
    v_title := 'Citizen accepted the proposed price';
    v_message := 'The citizen has accepted the proposed appointment price. Please continue with appointment confirmation.';
  else
    v_new_status := 'Declined by citizen';
    v_notification_type := 'citizen_declined_price';
    v_title := 'Citizen declined the proposed price';
    v_message := 'The citizen has declined the proposed appointment price. Please review the appointment.';
  end if;

  update public.appointment_tickets
  set price_decision = p_decision, status = v_new_status,
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, v_new_status, v_user_id);

  v_request_new_status := case p_decision when 'Accepted' then 'In progress' else 'Pending' end;
  select r.status into v_request_old_status from public.requests r where r.id = v_request_id for update;
  if v_request_old_status is distinct from v_request_new_status then
    update public.requests set status = v_request_new_status, updated_at = pg_catalog.now() where id = v_request_id;
    insert into public.request_status_history (request_id, old_status, new_status, changed_by)
    values (v_request_id, v_request_old_status, v_request_new_status, v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select om.user_id, p_ticket_id, v_request_id,
    v_notification_type, v_title, v_message, 'in_app', 'pending'
  from public.organization_members om
  where om.organization_id = v_organization_id
    and om.member_role = 'organization_admin'
    and om.active is true;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'citizen_price_decision',
    'Citizen price decision received',
    'The citizen has recorded a decision on the proposed appointment price.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'citizen_price_decision', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('decision', p_decision, 'organization_id', v_organization_id));

  return v_new_status;
end;
$function$;

CREATE OR REPLACE FUNCTION public.decline_provider_staff_invitation(p_invitation_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ declare v_user uuid:=auth.uid(); v_email text; v_inv private.organization_staff_invitations%rowtype; begin select lower(email) into v_email from neon_auth."user" where id=v_user; select * into v_inv from private.organization_staff_invitations where id=p_invitation_id and email=v_email and (invited_user_id is null or invited_user_id=v_user) and status='pending' and expires_at>now() for update; if not found then return false; end if; update private.organization_staff_invitations set status='declined',invited_user_id=v_user where id=p_invitation_id; insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(v_user,'provider_staff_invitation_declined','organization_staff_invitation',p_invitation_id,jsonb_build_object('organization_id',v_inv.organization_id)); insert into public.account_notifications(recipient_user_id,notification_type,title,message,channel,delivery_status) select om.user_id,'provider_staff_invitation_declined','Support Provider invitation declined','An invited person declined the organisation invitation.','in_app','pending' from public.organization_members om where om.organization_id=v_inv.organization_id and om.member_role='organization_admin' and om.active is true; return true; end $function$;

CREATE OR REPLACE FUNCTION public.decline_referral_consent(p_ticket_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_request_id uuid;
  v_old_status text;
  v_request_status text;
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and a referral ticket are required.';
  end if;

  select t.request_id, t.status
    into v_request_id, v_old_status
  from public.appointment_tickets t
  where t.id = p_ticket_id
    and t.citizen_id = v_user_id
  for update;

  if not found or v_old_status <> 'Draft' then
    raise exception 'This referral is not awaiting your decision.';
  end if;

  update public.appointment_tickets
  set status = 'Declined by citizen',
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, 'Declined by citizen', v_user_id);

  select r.status into v_request_status from public.requests r where r.id = v_request_id for update;
  if v_request_status is distinct from 'Pending' then
    update public.requests set status = 'Pending', updated_at = pg_catalog.now() where id = v_request_id;
    insert into public.request_status_history (request_id, old_status, new_status, changed_by)
    values (v_request_id, v_request_status, 'Pending', v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'referral_consent_declined',
    'Citizen did not consent to this referral',
    'The citizen did not consent to sharing this request with the selected Support Provider. Do not send the referral.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'referral_consent_declined', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('request_id', v_request_id));

  return 'Referral declined';
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_authorized_appointment_notes(p_ticket_id uuid)
 RETURNS TABLE(note_source text, note text, created_at timestamp with time zone, author_user_id uuid)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ declare v_user uuid:=auth.uid(); v_org uuid; v_citizen uuid; v_request uuid; v_is_super boolean; v_is_provider_admin boolean; begin if v_user is null then raise exception 'Sign in is required.'; end if; select t.organization_id,t.citizen_id,t.request_id into v_org,v_citizen,v_request from public.appointment_tickets t where t.id=p_ticket_id; if not found then raise exception 'Appointment not found.'; end if; select exists(select 1 from public.admin_members am where am.user_id=v_user and am.active is true and am.admin_role='super_admin' and public.is_active_admin()) into v_is_super; select exists(select 1 from public.organization_members om where om.organization_id=v_org and om.user_id=v_user and om.member_role='organization_admin' and om.active is true and private.organization_can_access_ticket(p_ticket_id)) into v_is_provider_admin; if not v_is_super and not v_is_provider_admin then raise exception 'You are not authorised to view internal appointment notes.'; end if; if v_is_super then return query select 'provider_response'::text, coalesce(t.organization_response_notes,t.doctor_response), t.updated_at, t.created_by from public.appointment_tickets t where t.id=p_ticket_id and nullif(coalesce(t.organization_response_notes,t.doctor_response),'') is not null union all select 'appointment_history'::text,h.notes,h.created_at,h.changed_by from public.appointment_ticket_history h where h.appointment_ticket_id=p_ticket_id and nullif(h.notes,'') is not null union all select 'request_history'::text,rh.notes,rh.created_at,rh.changed_by from public.request_status_history rh where rh.request_id=v_request and nullif(rh.notes,'') is not null; else return query select 'provider_response'::text, coalesce(t.organization_response_notes,t.doctor_response), t.updated_at, t.created_by from public.appointment_tickets t where t.id=p_ticket_id and nullif(coalesce(t.organization_response_notes,t.doctor_response),'') is not null; end if; end $function$;

CREATE OR REPLACE FUNCTION public.get_my_provider_staff_invitations()
 RETURNS TABLE(id uuid, organization_id uuid, organization_name text, member_role text, created_at timestamp with time zone, expires_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ select i.id,i.organization_id,o.name,i.member_role,i.created_at,i.expires_at from private.organization_staff_invitations i join public.organizations o on o.id=i.organization_id join neon_auth."user" u on u.id=auth.uid() where i.email=lower(u.email) and (i.invited_user_id is null or i.invited_user_id=u.id) and i.status='pending' and i.expires_at>now() order by i.created_at desc $function$;

CREATE OR REPLACE FUNCTION public.get_provider_application_evidence(p_evidence_id uuid)
 RETURNS TABLE(application_id uuid, applicant_user_id uuid, object_key text, original_filename text, content_type text, file_size_bytes bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ begin if auth.uid() is null or not exists(select 1 from private.provider_application_evidence e join public.provider_applications a on a.id=e.application_id where e.id=p_evidence_id and (a.applicant_user_id=auth.uid() or exists(select 1 from public.admin_members am where am.user_id=auth.uid() and am.active is true and am.admin_role in ('super_admin','coordinator')))) then raise exception 'You are not authorised to access this evidence file.'; end if; return query select e.application_id,e.applicant_user_id,e.object_key,e.original_filename,e.content_type,e.file_size_bytes from private.provider_application_evidence e where e.id=p_evidence_id; end $function$;

CREATE OR REPLACE FUNCTION public.get_provider_org_staff(p_organization_id uuid)
 RETURNS TABLE(id uuid, organization_id uuid, user_id uuid, member_role text, active boolean, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ begin if auth.uid() is null or p_organization_id is null then raise exception 'Sign in and an organisation are required.'; end if; if not exists (select 1 from public.organization_members caller where caller.organization_id=p_organization_id and caller.user_id=auth.uid() and caller.member_role='organization_admin' and caller.active is true) then raise exception 'You are not authorised to view this organisation staff list.'; end if; return query select om.id,om.organization_id,om.user_id,om.member_role,om.active,om.created_at from public.organization_members om where om.organization_id=p_organization_id order by om.created_at asc; end $function$;

CREATE OR REPLACE FUNCTION public.get_provider_org_staff_invitations(p_organization_id uuid)
 RETURNS TABLE(id uuid, email text, member_role text, created_at timestamp with time zone, expires_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ select i.id,i.email,i.member_role,i.created_at,i.expires_at from private.organization_staff_invitations i where i.organization_id=p_organization_id and i.status='pending' and i.expires_at>now() and exists(select 1 from public.organization_members om where om.organization_id=p_organization_id and om.user_id=auth.uid() and om.member_role='organization_admin' and om.active is true) order by i.created_at desc $function$;

CREATE OR REPLACE FUNCTION public.get_provider_referral_details(p_ticket_id uuid)
 RETURNS TABLE(citizen_full_name text, citizen_district text, request_reference text, request_description text, service_name text, request_created_at timestamp with time zone, preferred_appointment_date date, preferred_appointment_time text, preferred_consultation_mode text, preferred_location text, affordability_note text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and a referral ticket are required.';
  end if;

  return query
  select
    c.full_name,
    c.district,
    r.reference_number,
    coalesce(r.description, ''),
    s.name,
    r.created_at,
    r.preferred_appointment_date,
    r.preferred_appointment_time,
    r.preferred_consultation_mode,
    r.preferred_location,
    r.affordability_note
  from public.appointment_tickets t
  join public.organizations o
    on o.id = t.organization_id and o.verified is true
  join public.citizens c on c.id = t.citizen_id
  join public.requests r on r.id = t.request_id and r.citizen_id = t.citizen_id
  left join public.services s on s.id = r.service_id
  where t.id = p_ticket_id
    and t.status in (
      'Sent to organization', 'Received by organization',
      'Awaiting doctor response', 'Awaiting citizen price approval',
      'Awaiting appointment confirmation', 'Confirmed'
    )
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = t.organization_id
        and om.user_id = v_user_id
        and om.active is true
        and om.member_role = 'organization_admin'
    )
    and exists (
      select 1 from public.consent_records cr
      where cr.citizen_id = t.citizen_id
        and cr.request_id = t.request_id
        and cr.organization_id = t.organization_id
        and cr.consent_given is true
        and cr.consented_at is not null
        and cr.withdrawn_at is null
    );

  if not found then
    raise exception 'You are not authorised to view this referral summary.';
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.grant_referral_consent(p_ticket_id uuid, p_language text DEFAULT 'en'::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_request_id uuid;
  v_organization_id uuid;
  v_organization_name text;
  v_consent_text text;
  v_notification_count integer := 0;
  v_request_status text;
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and a referral ticket are required.';
  end if;

  if p_language is null or p_language not in ('en', 'rw', 'fr') then
    raise exception 'Choose a supported language.';
  end if;

  select t.request_id, t.organization_id, o.name
    into v_request_id, v_organization_id, v_organization_name
  from public.appointment_tickets t
  join public.organizations o on o.id = t.organization_id and o.verified is true
  join public.requests r on r.id = t.request_id and r.citizen_id = t.citizen_id
  where t.id = p_ticket_id
    and t.citizen_id = v_user_id
    and t.status = 'Draft'
  for update of t;

  if not found then
    raise exception 'This referral is not awaiting your consent.';
  end if;

  if exists (
    select 1 from public.consent_records c
    where c.citizen_id = v_user_id
      and c.request_id = v_request_id
      and c.organization_id = v_organization_id
      and c.consent_given is true
      and c.consented_at is not null
      and c.withdrawn_at is null
  ) then
    raise exception 'Active consent is already recorded for this referral.';
  end if;

  v_consent_text := case p_language
    when 'rw' then
      'Nemeye ko ibisobanuro by''ubusabe bwanjye bwo gufashwa bisangizwa ' ||
      v_organization_name ||
      ' kugira ngo busuzumwe kandi busubizwe ku bijyanye n''ubu busabe. Nzi ko nshobora gukuraho ubu burenganzira.'
    when 'fr' then
      'J''autorise le partage des informations de ma demande avec ' ||
      v_organization_name ||
      ' afin que ce prestataire puisse examiner ma demande et y répondre. Je comprends que je peux retirer mon consentement.'
    else
      'I consent to sharing the information in my support request with ' ||
      v_organization_name ||
      ' so this provider can review and respond to my referral. I understand that I can withdraw my consent.'
  end;

  insert into public.consent_records (
    citizen_id, request_id, organization_id, consent_given,
    consent_text, consented_at, withdrawn_at
  ) values (
    v_user_id, v_request_id, v_organization_id, true,
    v_consent_text, pg_catalog.now(), null
  );

  -- Consent is the explicit gate: only now is the ticket sent to the provider.
  update public.appointment_tickets
  set status = 'Sent to organization', updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, 'Draft', 'Sent to organization', v_user_id);

  v_notification_count := private.create_appointment_sent_notifications(p_ticket_id);
  if v_notification_count = 0 then
    raise exception 'No authorised provider notification could be created.';
  end if;

  select r.status into v_request_status
  from public.requests r
  where r.id = v_request_id
  for update;

  if v_request_status is distinct from 'Awaiting organization response' then
    update public.requests
    set status = 'Awaiting organization response', updated_at = pg_catalog.now()
    where id = v_request_id;

    insert into public.request_status_history (
      request_id, old_status, new_status, changed_by
    ) values (v_request_id, v_request_status, 'Awaiting organization response', v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_user_id, p_ticket_id, v_request_id,
    'referral_sent_to_provider',
    'Your referral has been sent',
    'Your consented support request has been sent to the selected Support Provider.',
    'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'referral_consent_granted',
    'Citizen consent recorded',
    'The citizen has consented and the referral has been sent to the selected Support Provider.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'referral_consent_granted_and_sent', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('request_id', v_request_id, 'organization_id', v_organization_id, 'language', p_language));

  return 'Referral sent to Support Provider';
end;
$function$;

CREATE OR REPLACE FUNCTION public.has_my_provider_staff_invitations()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ select exists(select 1 from private.organization_staff_invitations i join neon_auth."user" u on u.id=auth.uid() where i.email=lower(u.email) and (i.invited_user_id is null or i.invited_user_id=u.id) and i.status='pending' and i.expires_at>now()) $function$;

CREATE OR REPLACE FUNCTION public.is_active_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ select exists (select 1 from public.admin_members am join neon_auth."user" u on u.id=am.user_id join private.admin_email_allowlist a on a.email=lower(btrim(u.email)) and a.enabled is true left join private.account_security s on s.user_id=am.user_id where am.user_id=auth.uid() and am.active is true and am.must_change_password is false and coalesce(s.must_change_password,false) is false) $function$;

CREATE OR REPLACE FUNCTION public.is_allowlisted_admin_identity()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ select exists (select 1 from public.admin_members am join neon_auth."user" u on u.id=am.user_id join private.admin_email_allowlist a on a.email=lower(btrim(u.email)) and a.enabled is true join private.account_security s on s.user_id=am.user_id where am.user_id=auth.uid() and am.active is false and am.must_change_password is true and s.must_change_password is true) $function$;

CREATE OR REPLACE FUNCTION public.list_provider_application_evidence(p_application_id uuid)
 RETURNS TABLE(id uuid, name text, path text, created_at timestamp with time zone, size bigint, content_type text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ begin if auth.uid() is null or not exists(select 1 from public.provider_applications a where a.id=p_application_id and (a.applicant_user_id=auth.uid() or exists(select 1 from public.admin_members am where am.user_id=auth.uid() and am.active is true and am.admin_role in ('super_admin','coordinator')))) then raise exception 'You are not authorised to view this application evidence.'; end if; return query select e.id,e.original_filename,e.object_key,e.created_at,e.file_size_bytes,e.content_type from private.provider_application_evidence e where e.application_id=p_application_id order by e.created_at asc; end $function$;

CREATE OR REPLACE FUNCTION public.mark_own_notification_read(p_notification_id uuid, p_notification_kind text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or p_notification_id is null then
    return false;
  end if;

  if p_notification_kind = 'account' then
    update public.account_notifications
    set read_at = coalesce(read_at, now())
    where id = p_notification_id
      and recipient_user_id = v_user_id;
    return found;
  elsif p_notification_kind = 'citizen' then
    update public.notifications
    set read_at = coalesce(read_at, now())
    where id = p_notification_id
      and citizen_id = v_user_id;
    return found;
  end if;

  raise exception 'Unsupported notification type.';
end;
$function$;

CREATE OR REPLACE FUNCTION public.propose_appointment_price(p_ticket_id uuid, p_price numeric, p_currency text DEFAULT 'RWF'::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_request_id uuid;
  v_organization_id uuid;
  v_old_status text;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id
      and am.admin_role = 'super_admin'
      and am.active is true
  ) then
    raise exception 'Only an active super administrator can propose a price.';
  end if;

  if p_ticket_id is null or p_price is null or p_price < 0 then
    raise exception 'A valid non-negative price is required.';
  end if;

  if p_currency is null or p_currency !~ '^[A-Z]{3}$' then
    raise exception 'Use a valid three-letter currency code.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.status
    into v_citizen_id, v_request_id, v_organization_id, v_old_status
  from public.appointment_tickets t
  join public.organizations o on o.id = t.organization_id and o.verified is true
  where t.id = p_ticket_id
    and t.organization_response = 'Approved'
    and t.price_decision = 'Pending'
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = t.organization_id
        and om.member_role = 'organization_admin'
        and om.active is true
    )
  for update of t;

  if not found or v_old_status <> 'Received by organization' then
    raise exception 'The verified provider must approve the referral before a price is proposed.';
  end if;

  -- Serialize price proposal against concurrent citizen consent withdrawal.
  perform 1 from public.consent_records c
  where c.citizen_id = v_citizen_id
    and c.request_id = v_request_id
    and c.organization_id = v_organization_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null
  for update;
  if not found then
    raise exception 'Active citizen consent is required.';
  end if;

  if not exists (
    select 1 from public.consent_records c
    where c.citizen_id = v_citizen_id
      and c.request_id = v_request_id
      and c.organization_id = v_organization_id
      and c.consent_given is true
      and c.consented_at is not null
      and c.withdrawn_at is null
  ) then
    raise exception 'Active citizen consent is required.';
  end if;

  update public.appointment_tickets
  set agreed_price = p_price,
      currency = p_currency,
      price_decision = 'Pending',
      status = 'Awaiting citizen price approval',
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, 'Awaiting citizen price approval', v_user_id);

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, p_ticket_id, v_request_id,
    'appointment_price_proposed',
    'Appointment price available',
    'A proposed price is available for your appointment. Please sign in to review and accept or decline it.',
    'in_app', 'pending'
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'appointment_price_proposed', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('price', p_price, 'currency', p_currency, 'organization_id', v_organization_id));

  return 'Awaiting citizen price approval';
end;
$function$;

CREATE OR REPLACE FUNCTION public.publish_verified_provider_application(p_application_id uuid, p_verification_notes text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ declare v_user uuid:=auth.uid(); v_app public.provider_applications%rowtype; v_count integer; begin if v_user is null or not exists(select 1 from public.admin_members am where am.user_id=v_user and am.active is true and am.admin_role in ('super_admin','coordinator') and public.is_active_admin()) then raise exception 'An active authorised provider reviewer is required.'; end if; if p_verification_notes is null or char_length(btrim(p_verification_notes))<10 or char_length(btrim(p_verification_notes))>2000 then raise exception 'Verification notes of 10 to 2000 characters are required.'; end if; select * into v_app from public.provider_applications where id=p_application_id for update; if not found or v_app.application_status<>'approved' or v_app.organization_id is null or v_app.publicly_listed_at is not null then raise exception 'Only an approved, unpublished provider application can be published.'; end if; select count(*) into v_count from private.provider_application_evidence e where e.application_id=p_application_id and e.applicant_user_id=v_app.applicant_user_id; if v_count=0 then raise exception 'At least one private verification document must be uploaded before publication.'; end if; update public.organizations set verified=true where id=v_app.organization_id; update public.provider_applications set publicly_listed_at=now(),updated_at=now() where id=p_application_id; insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(v_user,'provider_application_published','provider_application',p_application_id,jsonb_build_object('organization_id',v_app.organization_id,'verification_notes',btrim(p_verification_notes),'evidence_document_count',v_count)); insert into public.account_notifications(recipient_user_id,notification_type,title,message,channel,delivery_status) values(v_app.applicant_user_id,'provider_application_published','Support Provider directory listing published','Your Support Provider profile has passed the separate verification review and is now publicly listed.','in_app','pending'); return v_app.organization_id; end $function$;

CREATE OR REPLACE FUNCTION public.record_provider_application_evidence(p_application_id uuid, p_object_key text, p_original_filename text, p_content_type text, p_file_size_bytes bigint)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ declare v_user uuid:=auth.uid(); v_id uuid; begin if v_user is null or not public.can_upload_provider_application_evidence(p_application_id) then raise exception 'You are not authorised to upload evidence for this application.'; end if; if p_object_key is null or p_object_key not like v_user::text||'/'||p_application_id::text||'/%' then raise exception 'Invalid evidence object path.'; end if; if p_original_filename is null or length(btrim(p_original_filename)) not between 1 and 240 then raise exception 'Invalid evidence filename.'; end if; if p_content_type not in ('application/pdf','image/jpeg','image/png') then raise exception 'Unsupported evidence file type.'; end if; if p_file_size_bytes is null or p_file_size_bytes<=0 or p_file_size_bytes>10485760 then raise exception 'Evidence files must be no larger than 10 MiB.'; end if; insert into private.provider_application_evidence(application_id,applicant_user_id,object_key,original_filename,content_type,file_size_bytes) values(p_application_id,v_user,p_object_key,btrim(p_original_filename),p_content_type,p_file_size_bytes) returning id into v_id; insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(v_user,'provider_application_evidence_uploaded','provider_application',p_application_id,jsonb_build_object('evidence_id',v_id,'content_type',p_content_type,'file_size_bytes',p_file_size_bytes)); return v_id; end $function$;

CREATE OR REPLACE FUNCTION public.reopen_rescheduled_referral(p_ticket_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_request_id uuid;
  v_organization_id uuid;
  v_old_status text;
  v_request_old_status text;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id
      and am.active is true
      and am.admin_role in ('super_admin', 'coordinator', 'support_officer')
  ) then
    raise exception 'An active referral coordinator is required.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.status
    into v_citizen_id, v_request_id, v_organization_id, v_old_status
  from public.appointment_tickets t
  join public.organizations o
    on o.id = t.organization_id and o.verified is true
  join public.requests r
    on r.id = t.request_id and r.citizen_id = t.citizen_id
  where t.id = p_ticket_id
    and t.status = 'Reschedule requested'
    and t.organization_response = 'Reschedule requested'
  for update of t;

  if not found then
    raise exception 'This referral is not awaiting reschedule coordination.';
  end if;

  -- Keep the same ticket -> consent lock order as other workflow actions.
  perform 1 from public.consent_records c
  where c.citizen_id = v_citizen_id
    and c.request_id = v_request_id
    and c.organization_id = v_organization_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null
  for update;
  if not found then
    raise exception 'Active citizen consent is required to reopen this referral.';
  end if;

  if not exists (
    select 1 from public.organization_members om
    where om.organization_id = v_organization_id
      and om.member_role = 'organization_admin'
      and om.active is true
  ) then
    raise exception 'The verified Support Provider has no active administrator.';
  end if;

  update public.appointment_tickets
  set status = 'Sent to organization',
      organization_response = 'Pending',
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, 'Sent to organization', v_user_id);

  select r.status into v_request_old_status
  from public.requests r
  where r.id = v_request_id
  for update;

  if v_request_old_status is distinct from 'Awaiting organization response' then
    update public.requests
    set status = 'Awaiting organization response', updated_at = pg_catalog.now()
    where id = v_request_id;

    insert into public.request_status_history (
      request_id, old_status, new_status, changed_by
    ) values (v_request_id, v_request_old_status, 'Awaiting organization response', v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select om.user_id, p_ticket_id, v_request_id,
    'referral_resubmitted_after_reschedule',
    'Referral returned for provider review',
    'The referral has been returned for a fresh response after reschedule coordination. Please review the updated arrangements.',
    'in_app', 'pending'
  from public.organization_members om
  where om.organization_id = v_organization_id
    and om.member_role = 'organization_admin'
    and om.active is true;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, p_ticket_id, v_request_id,
    'referral_resubmitted_after_reschedule',
    'Referral returned for provider review',
    'The Support Provider requested a change. Project Conqueror has coordinated the next step and returned the referral for a fresh provider response.',
    'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'referral_resubmitted_after_reschedule',
    'Referral returned to provider',
    'The referral was reopened after reschedule coordination and returned to the provider.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'referral_reopened_after_reschedule', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('request_id', v_request_id, 'organization_id', v_organization_id));

  return 'Referral returned to Support Provider';
end;
$function$;

CREATE OR REPLACE FUNCTION public.respond_to_appointment(p_ticket_id uuid, p_response text, p_notes text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_request_id uuid;
  v_organization_id uuid;
  v_old_status text;
  v_old_response text;
  v_new_status text;
  v_title text;
  v_message text;
  v_notification_type text;
  v_request_old_status text;
  v_request_new_status text;
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and an appointment ticket are required.';
  end if;

  if p_response is null or p_response not in ('Approved', 'Rejected', 'Reschedule requested') then
    raise exception 'Invalid Support Provider response.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.status, t.organization_response
    into v_citizen_id, v_request_id, v_organization_id, v_old_status, v_old_response
  from public.appointment_tickets t
  where t.id = p_ticket_id
  for update;

  if not found or not private.organization_can_access_ticket(p_ticket_id) then
    raise exception 'You are not authorised to respond to this referral.';
  end if;

  -- Serialize provider action against a concurrent citizen consent withdrawal.
  perform 1 from public.consent_records c
  where c.citizen_id = v_citizen_id
    and c.request_id = v_request_id
    and c.organization_id = v_organization_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null
  for update;
  if not found then
    raise exception 'Active citizen consent is required to respond.';
  end if;

  if v_old_status not in ('Sent to organization', 'Received by organization')
     or v_old_response is distinct from 'Pending' then
    raise exception 'This referral cannot receive another response.';
  end if;

  if p_response = 'Approved' then
    v_new_status := 'Received by organization';
    v_notification_type := 'provider_response_approved';
    v_title := 'Support Provider accepted the referral';
    v_message := 'The selected Support Provider has accepted your referral.';
  elsif p_response = 'Rejected' then
    v_new_status := 'Declined by organization';
    v_notification_type := 'provider_response_rejected';
    v_title := 'Support Provider declined the referral';
    v_message := 'The selected Support Provider cannot accept this referral.';
  else
    v_new_status := 'Reschedule requested';
    v_notification_type := 'provider_reschedule_requested';
    v_title := 'Support Provider requested a change';
    v_message := 'The selected Support Provider has requested a change to the proposed arrangements.';
  end if;

  update public.appointment_tickets
  set organization_response = p_response,
      organization_response_notes = nullif(pg_catalog.btrim(p_notes), ''),
      status = v_new_status,
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, v_new_status, v_user_id);

  v_request_new_status := case p_response
    when 'Approved' then 'In progress'
    when 'Rejected' then 'Pending'
    else 'Under review'
  end;
  select r.status into v_request_old_status from public.requests r where r.id = v_request_id for update;
  if v_request_old_status is distinct from v_request_new_status then
    update public.requests set status = v_request_new_status, updated_at = pg_catalog.now() where id = v_request_id;
    insert into public.request_status_history (request_id, old_status, new_status, changed_by)
    values (v_request_id, v_request_old_status, v_request_new_status, v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, p_ticket_id, v_request_id,
    v_notification_type, v_title, v_message, 'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'provider_response_received',
    'Support Provider response received',
    'A Support Provider has responded to the referral. Review the response and next steps.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'provider_referral_response', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('response', p_response, 'organization_id', v_organization_id));

  return v_new_status;
end;
$function$;

CREATE OR REPLACE FUNCTION public.review_provider_application(p_application_id uuid, p_decision text, p_review_notes text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_application public.provider_applications%rowtype;
  v_organization_id uuid;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id and am.active is true
      and am.admin_role in ('super_admin', 'coordinator')
  ) then
    raise exception 'An active authorised provider reviewer is required.';
  end if;

  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'Choose approve or reject.';
  end if;

  if p_review_notes is null or char_length(btrim(p_review_notes)) < 10
    or char_length(btrim(p_review_notes)) > 2000 then
    raise exception 'A review note of 10 to 2000 characters is required.';
  end if;

  select * into v_application
  from public.provider_applications
  where id = p_application_id
  for update;

  if not found or v_application.application_status <> 'pending' then
    raise exception 'This application is not awaiting review.';
  end if;

  if p_decision = 'approved' then
    -- Re-check role state at decision time: an applicant may have gained another
    -- privileged role while the application was waiting for review.
    if exists (
      select 1 from public.admin_members am
      where am.user_id = v_application.applicant_user_id and am.active is true
    ) or exists (
      select 1 from public.organization_members om
      where om.user_id = v_application.applicant_user_id and om.active is true
    ) then
      raise exception 'Applicant already has an active privileged membership.';
    end if;

    insert into public.organizations (
      name, description, email, phone, website, address, verified, provider_type
    ) values (
      v_application.organization_name, v_application.description,
      v_application.contact_email, v_application.phone, v_application.website,
      v_application.address, false, v_application.provider_type
    )
    returning id into v_organization_id;

    insert into public.organization_members (organization_id, user_id, member_role, active)
    values (v_organization_id, v_application.applicant_user_id, 'organization_admin', true);

    update public.provider_applications
    set application_status = 'approved', review_notes = btrim(p_review_notes),
        reviewed_by = v_user_id, reviewed_at = now(),
        organization_id = v_organization_id, updated_at = now()
    where id = p_application_id;

    insert into public.account_notifications (
      recipient_user_id, notification_type, title, message, channel, delivery_status
    ) values (
      v_application.applicant_user_id, 'provider_application_approved',
      'Support Provider application approved',
      'Your application has been approved and your Support Provider account is now active. Public directory listing is pending a separate verification decision.',
      'in_app', 'pending'
    );
  else
    update public.provider_applications
    set application_status = 'rejected', review_notes = btrim(p_review_notes),
        reviewed_by = v_user_id, reviewed_at = now(), updated_at = now()
    where id = p_application_id;

    insert into public.account_notifications (
      recipient_user_id, notification_type, title, message, channel, delivery_status
    ) values (
      v_application.applicant_user_id, 'provider_application_rejected',
      'Support Provider application update',
      'Your application was not approved. Sign in to review the administrator feedback.',
      'in_app', 'pending'
    );
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'provider_application_' || p_decision, 'provider_application', p_application_id,
    jsonb_build_object('organization_id', v_organization_id));

  return v_organization_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.save_provider_service(p_organization_id uuid, p_service_id uuid, p_name text, p_description text, p_category text, p_location text, p_active boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_service_id uuid;
begin
  if v_user_id is null or p_organization_id is null then
    raise exception 'Sign in with an active Support Provider administrator account.';
  end if;

  if not exists (
    select 1
    from public.organization_members om
    where om.organization_id = p_organization_id
      and om.user_id = v_user_id
      and om.active is true
      and om.member_role = 'organization_admin'
  ) then
    raise exception 'Only an active organisation administrator can manage services.';
  end if;

  if p_name is null or char_length(btrim(p_name)) not between 2 and 160
    or char_length(coalesce(p_description, '')) > 2000
    or char_length(coalesce(p_category, '')) > 120
    or char_length(coalesce(p_location, '')) > 300 then
    raise exception 'Enter a service name and keep the optional details within the stated limits.';
  end if;

  if p_service_id is null then
    insert into public.services (
      organization_id, name, description, category, location, active
    ) values (
      p_organization_id, btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''),
      nullif(btrim(coalesce(p_category, '')), ''),
      nullif(btrim(coalesce(p_location, '')), ''),
      coalesce(p_active, false)
    )
    returning id into v_service_id;
  else
    update public.services
    set name = btrim(p_name),
        description = nullif(btrim(coalesce(p_description, '')), ''),
        category = nullif(btrim(coalesce(p_category, '')), ''),
        location = nullif(btrim(coalesce(p_location, '')), ''),
        active = coalesce(p_active, false)
    where id = p_service_id
      and organization_id = p_organization_id
    returning id into v_service_id;

    if v_service_id is null then
      raise exception 'The service was not found in your organisation.';
    end if;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id,
    case when p_service_id is null then 'provider_service_created' else 'provider_service_updated' end,
    'service', v_service_id,
    jsonb_build_object('organization_id', p_organization_id, 'active', coalesce(p_active, false)));

  return v_service_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.schedule_appointment(p_ticket_id uuid, p_proposed_appointment_at timestamp with time zone, p_location text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_request_id uuid;
  v_organization_id uuid;
  v_old_proposed_at timestamptz;
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and an appointment ticket are required.';
  end if;

  if p_proposed_appointment_at is null
     or p_proposed_appointment_at <= pg_catalog.now()
     or p_location is null
     or pg_catalog.btrim(p_location) = ''
     or pg_catalog.length(pg_catalog.btrim(p_location)) > 500 then
    raise exception 'Choose a future appointment date, time and valid location.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.proposed_appointment_at
    into v_citizen_id, v_request_id, v_organization_id, v_old_proposed_at
  from public.appointment_tickets t
  join public.requests r
    on r.id = t.request_id and r.citizen_id = t.citizen_id
  join public.organizations o
    on o.id = t.organization_id and o.verified is true
  where t.id = p_ticket_id
    and t.status = 'Awaiting appointment confirmation'
    and t.price_decision = 'Accepted'
    and t.organization_response = 'Approved'
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = t.organization_id
        and om.user_id = v_user_id
        and om.member_role = 'organization_admin'
        and om.active is true
    )
  for update of t;

  if not found then
    raise exception 'Only an active organisation administrator may schedule an approved, price-accepted referral for its verified organisation.';
  end if;

  -- Serialize provider scheduling against concurrent consent withdrawal.
  perform 1 from public.consent_records c
  where c.citizen_id = v_citizen_id
    and c.request_id = v_request_id
    and c.organization_id = v_organization_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null
  for update;

  if not found then
    raise exception 'Active citizen consent is required to propose an appointment.';
  end if;

  update public.appointment_tickets
  set proposed_appointment_at = p_proposed_appointment_at,
      appointment_location = pg_catalog.btrim(p_location),
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, p_ticket_id, v_request_id,
    'provider_schedule_proposed',
    'Support Provider proposed an appointment',
    'The Support Provider has proposed an appointment time and location. Sign in to review the details while the platform administrator completes confirmation.',
    'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'provider_schedule_proposed',
    'Support Provider proposed an appointment',
    'The Support Provider has submitted a proposed appointment schedule for administrator confirmation.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_user_id,
    case when v_old_proposed_at is null then 'provider_appointment_schedule_proposed'
         else 'provider_appointment_schedule_updated' end,
    'appointment_ticket',
    p_ticket_id,
    pg_catalog.jsonb_build_object(
      'request_id', v_request_id,
      'organization_id', v_organization_id,
      'proposed_appointment_at', p_proposed_appointment_at
    )
  );

  return 'Appointment schedule proposed';
end;
$function$;

CREATE OR REPLACE FUNCTION public.send_appointment_to_organization(p_ticket_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ declare v_user uuid:=auth.uid(); v_ticket public.appointment_tickets%rowtype; begin if v_user is null or not public.is_active_admin() then raise exception 'An active authorised administrator is required.'; end if; if not exists(select 1 from public.admin_members am where am.user_id=v_user and am.active is true and am.admin_role in ('super_admin','coordinator','support_officer')) then raise exception 'Your administrator role cannot send referrals.'; end if; select * into v_ticket from public.appointment_tickets where id=p_ticket_id for update; if not found then raise exception 'Appointment referral not found.'; end if; if v_ticket.status<>'Draft' then raise exception 'Only a draft referral can be sent to a provider.'; end if; if not exists(select 1 from public.organizations o where o.id=v_ticket.organization_id and o.verified is true) then raise exception 'The selected Support Provider is not verified for referrals.'; end if; if not exists(select 1 from public.consent_records cr where cr.citizen_id=v_ticket.citizen_id and cr.request_id=v_ticket.request_id and cr.organization_id=v_ticket.organization_id and cr.consent_given is true and cr.consented_at is not null and cr.withdrawn_at is null) then raise exception 'Active citizen consent is required before sending this referral.'; end if; update public.appointment_tickets set status='Sent to organization',organization_response='Pending',updated_at=now() where id=p_ticket_id; insert into public.appointment_ticket_history(appointment_ticket_id,old_status,new_status,changed_by,notes) values(p_ticket_id,v_ticket.status,'Sent to organization',v_user,'Referral sent after active citizen consent was verified.'); perform private.create_appointment_sent_notifications(p_ticket_id); insert into public.audit_logs(actor_id,action,entity_type,entity_id,details) values(v_user,'appointment_referral_sent','appointment_ticket',p_ticket_id,jsonb_build_object('organization_id',v_ticket.organization_id,'citizen_id',v_ticket.citizen_id)); return true; end $function$;

CREATE OR REPLACE FUNCTION public.submit_provider_application(p_organization_name text, p_provider_type text, p_contact_email text, p_phone text, p_website text, p_address text, p_description text, p_registration_reference text DEFAULT NULL::text, p_professional_credential_reference text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_application_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in before submitting a Support Provider application.';
  end if;

  if exists (select 1 from public.organization_members om where om.user_id = v_user_id and om.active is true) then
    raise exception 'This account already has an active Support Provider membership.';
  end if;

  if exists (select 1 from public.admin_members am where am.user_id = v_user_id and am.active is true) then
    raise exception 'Administrator accounts cannot submit Support Provider applications.';
  end if;

  if p_organization_name is null or char_length(btrim(p_organization_name)) not between 2 and 180
    or p_provider_type is null or char_length(btrim(p_provider_type)) not between 2 and 80
    or p_contact_email is null or char_length(btrim(p_contact_email)) not between 5 and 254
    or p_phone is null or char_length(btrim(p_phone)) not between 6 and 40
    or p_address is null or char_length(btrim(p_address)) not between 3 and 300
    or p_description is null or char_length(btrim(p_description)) not between 20 and 3000 then
    raise exception 'Complete all required fields using the stated length limits.';
  end if;

  if (p_provider_type = 'institution' and nullif(btrim(p_registration_reference), '') is null)
    or (p_provider_type = 'independent_professional' and nullif(btrim(p_professional_credential_reference), '') is null) then
    raise exception 'Provide the institution registration reference or professional credential reference required for this provider category.';
  end if;

  if p_website is not null and (char_length(btrim(p_website)) > 300 or p_website !~* '^https?://') then
    raise exception 'Website must begin with https:// or http:// and be no longer than 300 characters.';
  end if;

  insert into public.provider_applications (
    applicant_user_id, organization_name, provider_type, contact_email,
    phone, website, address, description, registration_reference,
    professional_credential_reference
  ) values (
    v_user_id, btrim(p_organization_name), btrim(p_provider_type),
    lower(btrim(p_contact_email)), btrim(p_phone), nullif(btrim(p_website), ''),
    btrim(p_address), btrim(p_description),
    nullif(btrim(p_registration_reference), ''),
    nullif(btrim(p_professional_credential_reference), '')
  )
  returning id into v_application_id;

  insert into public.account_notifications (
    recipient_user_id, notification_type, title, message, channel, delivery_status
  )
  select am.user_id, 'provider_application_submitted',
    'New Support Provider application',
    'A Support Provider application is awaiting administrator review.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true and am.admin_role in ('super_admin', 'coordinator');

  insert into public.account_notifications (
    recipient_user_id, notification_type, title, message, channel, delivery_status
  ) values (
    v_user_id, 'provider_application_received',
    'Support Provider application received',
    'Your application has been received and is awaiting administrator review.',
    'in_app', 'pending'
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'provider_application_submitted', 'provider_application', v_application_id,
    jsonb_build_object('provider_type', btrim(p_provider_type)));

  return v_application_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.withdraw_referral_consent(p_consent_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_request_id uuid;
  v_organization_id uuid;
  v_ticket record;
  v_ticket_count integer := 0;
  v_request_old_status text;
begin
  if v_user_id is null or p_consent_id is null then
    raise exception 'Sign in and a consent record are required.';
  end if;

  select c.request_id, c.organization_id
    into v_request_id, v_organization_id
  from public.consent_records c
  where c.id = p_consent_id
    and c.citizen_id = v_user_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null;

  if not found then
    raise exception 'This active consent does not belong to your account.';
  end if;

  -- Match the ticket -> consent lock order used by response, price and
  -- confirmation RPCs to avoid a withdrawal/action deadlock.
  for v_ticket in
    select t.id, t.status
    from public.appointment_tickets t
    where t.citizen_id = v_user_id
      and t.request_id = v_request_id
      and t.organization_id = v_organization_id
      and t.status not in (
        'Declined by organization', 'Declined by citizen', 'Cancelled', 'Completed'
      )
    order by t.id
    for update
  loop
    update public.appointment_tickets
    set status = 'Cancelled', updated_at = pg_catalog.now()
    where id = v_ticket.id;

    insert into public.appointment_ticket_history (
      appointment_ticket_id, old_status, new_status, changed_by
    ) values (v_ticket.id, v_ticket.status, 'Cancelled', v_user_id);

    -- The ordinary provider-notification policy is consent-gated.  This
    -- narrowly scoped withdrawal notice is separately readable by the
    -- assigned active provider admin so the revocation is actually visible.
    insert into public.account_notifications (
      recipient_user_id, appointment_ticket_id, request_id,
      notification_type, title, message, channel, delivery_status
    )
    select om.user_id, v_ticket.id, v_request_id,
      'referral_consent_withdrawn',
      'Referral consent withdrawn',
      'The citizen has withdrawn consent. Stop further processing and do not access this referral through Project Conqueror.',
      'in_app', 'pending'
    from public.organization_members om
    where om.organization_id = v_organization_id
      and om.member_role = 'organization_admin'
      and om.active is true;

    v_ticket_count := v_ticket_count + 1;
  end loop;

  -- Revoke every active record for this citizen/request/provider tuple.
  -- The provider access helper uses EXISTS, so leaving a duplicate active
  -- record would otherwise keep the referral visible after one row is withdrawn.
  update public.consent_records
  set consent_given = false,
      withdrawn_at = pg_catalog.now()
  where citizen_id = v_user_id
    and request_id = v_request_id
    and organization_id = v_organization_id
    and consent_given is true
    and withdrawn_at is null;

  if not found then
    raise exception 'Consent has already been withdrawn.';
  end if;

  if v_ticket_count > 0 then
    select r.status into v_request_old_status
    from public.requests r
    where r.id = v_request_id
    for update;

    if v_request_old_status is not null
       and v_request_old_status not in ('Pending', 'Served', 'Unavailable', 'Closed') then
      update public.requests
      set status = 'Pending', updated_at = pg_catalog.now()
      where id = v_request_id;

      insert into public.request_status_history (
        request_id, old_status, new_status, changed_by
      ) values (v_request_id, v_request_old_status, 'Pending', v_user_id);
    end if;
  end if;

  insert into public.account_notifications (
    recipient_user_id, notification_type, title, message, channel, delivery_status
  ) values (
    v_user_id, 'referral_consent_withdrawn',
    'Referral consent withdrawn',
    'Your consent has been withdrawn. The referral has been cancelled in Project Conqueror and the Support Provider can no longer access it through the platform.',
    'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, request_id, notification_type, title, message, channel, delivery_status
  )
  select am.user_id, v_request_id,
    'referral_consent_withdrawn',
    'Referral consent withdrawn',
    'The citizen has withdrawn consent. The referral was cancelled and provider access is blocked.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'referral_consent_withdrawn', 'consent_record', p_consent_id,
    pg_catalog.jsonb_build_object(
      'request_id', v_request_id,
      'organization_id', v_organization_id,
      'cancelled_ticket_count', v_ticket_count
    ));

  return 'Referral consent withdrawn';
end;
$function$;

revoke all on all tables in schema public from public, anonymous, authenticated;

revoke all on all tables in schema private from public, anonymous, authenticated;

grant usage on schema public to anonymous, authenticated;

revoke all on all functions in schema public from public, anonymous, authenticated;

revoke all on all functions in schema private from public, anonymous, authenticated;

grant SELECT on table "public"."account_notifications" to "authenticated";

grant INSERT, SELECT, UPDATE on table "public"."account_preferences" to "authenticated";

grant SELECT on table "public"."admin_members" to "authenticated";

grant SELECT on table "public"."audit_logs" to "authenticated";

grant INSERT, SELECT, UPDATE on table "public"."citizens" to "authenticated";

grant SELECT on table "public"."consent_records" to "authenticated";

grant SELECT on table "public"."notifications" to "authenticated";

grant SELECT on table "public"."organization_members" to "authenticated";

grant SELECT on table "public"."organizations" to "anonymous";

grant SELECT on table "public"."organizations" to "authenticated";

grant SELECT on table "public"."provider_applications" to "authenticated";

grant INSERT, SELECT on table "public"."requests" to "authenticated";

grant SELECT on table "public"."services" to "anonymous";

grant SELECT on table "public"."services" to "authenticated";

grant SELECT ("appointment_ticket_id", "channel", "created_at", "delivery_status", "id", "message", "notification_type", "read_at", "recipient_user_id", "request_id", "sent_at", "title") on table "public"."account_notifications" to "authenticated";

grant INSERT ("preferred_language", "updated_at", "user_id") on table "public"."account_preferences" to "authenticated";

grant SELECT ("preferred_language", "updated_at", "user_id") on table "public"."account_preferences" to "authenticated";

grant UPDATE ("preferred_language", "updated_at", "user_id") on table "public"."account_preferences" to "authenticated";

grant SELECT ("active", "admin_role", "created_at", "id", "must_change_password", "user_id") on table "public"."admin_members" to "authenticated";

grant SELECT ("appointment_ticket_id", "changed_by", "created_at", "id", "new_status", "old_status") on table "public"."appointment_ticket_history" to "authenticated";

grant SELECT ("agreed_price", "appointment_location", "citizen_id", "confirmed_appointment_at", "created_at", "created_by", "currency", "doctor_response", "id", "organization_id", "organization_response", "price_decision", "proposed_appointment_at", "request_id", "status", "ticket_code", "updated_at") on table "public"."appointment_tickets" to "authenticated";

grant SELECT ("action", "actor_id", "created_at", "details", "entity_id", "entity_type", "id") on table "public"."audit_logs" to "authenticated";

grant INSERT ("created_at", "district", "full_name", "id", "preferred_language") on table "public"."citizens" to "authenticated";

grant SELECT ("created_at", "district", "full_name", "id", "preferred_language") on table "public"."citizens" to "authenticated";

grant UPDATE ("created_at", "district", "full_name", "id", "preferred_language") on table "public"."citizens" to "authenticated";

grant SELECT ("citizen_id", "consent_given", "consent_text", "consented_at", "created_at", "id", "organization_id", "request_id", "withdrawn_at") on table "public"."consent_records" to "authenticated";

grant SELECT ("channel", "citizen_id", "created_at", "id", "message", "read_at", "request_id", "sent_at", "title") on table "public"."notifications" to "authenticated";

grant SELECT ("active", "created_at", "id", "member_role", "organization_id", "user_id") on table "public"."organization_members" to "authenticated";

grant SELECT ("address", "created_at", "description", "email", "id", "name", "phone", "provider_type", "verified", "website") on table "public"."organizations" to "anonymous";

grant SELECT ("address", "created_at", "description", "email", "id", "name", "phone", "provider_type", "verified", "website") on table "public"."organizations" to "authenticated";

grant SELECT ("address", "applicant_user_id", "application_status", "contact_email", "created_at", "description", "id", "organization_id", "organization_name", "phone", "professional_credential_reference", "provider_type", "publicly_listed_at", "registration_reference", "review_notes", "reviewed_at", "reviewed_by", "updated_at", "website") on table "public"."provider_applications" to "authenticated";

grant SELECT ("changed_by", "created_at", "id", "new_status", "old_status", "request_id") on table "public"."request_status_history" to "authenticated";

grant INSERT ("affordability_note", "citizen_id", "created_at", "description", "id", "preferred_appointment_date", "preferred_appointment_time", "preferred_consultation_mode", "preferred_location", "reference_number", "service_id", "status", "updated_at") on table "public"."requests" to "authenticated";

grant SELECT ("affordability_note", "citizen_id", "created_at", "description", "id", "preferred_appointment_date", "preferred_appointment_time", "preferred_consultation_mode", "preferred_location", "reference_number", "service_id", "status", "updated_at") on table "public"."requests" to "authenticated";

grant SELECT ("active", "category", "created_at", "description", "id", "location", "name", "organization_id") on table "public"."services" to "anonymous";

grant SELECT ("active", "category", "created_at", "description", "id", "location", "name", "organization_id") on table "public"."services" to "authenticated";

grant execute on function "private"."organization_can_read_withdrawal_notification"(p_ticket_id uuid) to authenticated;

grant execute on function "public"."accept_provider_staff_invitation"(p_invitation_id uuid) to authenticated;

grant execute on function "public"."can_upload_provider_application_evidence"(p_application_id uuid) to authenticated;

grant execute on function "public"."cancel_provider_staff_invitation"(p_invitation_id uuid) to authenticated;

grant execute on function "public"."complete_admin_password_setup"() to authenticated;

grant execute on function "public"."confirm_appointment"(p_ticket_id uuid, p_confirmed_at timestamp with time zone, p_location text) to authenticated;

grant execute on function "public"."create_appointment_ticket"(p_request_id uuid, p_organization_id uuid) to authenticated;

grant execute on function "public"."create_provider_staff_invitation"(p_organization_id uuid, p_email text, p_member_role text) to authenticated;

grant execute on function "public"."current_user_id"() to authenticated;

grant execute on function "public"."decide_appointment_price"(p_ticket_id uuid, p_decision text) to authenticated;

grant execute on function "public"."decline_provider_staff_invitation"(p_invitation_id uuid) to authenticated;

grant execute on function "public"."decline_referral_consent"(p_ticket_id uuid) to authenticated;

grant execute on function "public"."get_authorized_appointment_notes"(p_ticket_id uuid) to authenticated;

grant execute on function "public"."get_my_provider_staff_invitations"() to authenticated;

grant execute on function "public"."get_provider_application_evidence"(p_evidence_id uuid) to authenticated;

grant execute on function "public"."get_provider_org_staff"(p_organization_id uuid) to authenticated;

grant execute on function "public"."get_provider_org_staff_invitations"(p_organization_id uuid) to authenticated;

grant execute on function "public"."get_provider_referral_details"(p_ticket_id uuid) to authenticated;

grant execute on function "public"."grant_referral_consent"(p_ticket_id uuid, p_language text) to authenticated;

grant execute on function "public"."has_my_provider_staff_invitations"() to authenticated;

grant execute on function "public"."is_active_admin"() to authenticated;

grant execute on function "public"."is_allowlisted_admin_identity"() to authenticated;

grant execute on function "public"."list_provider_application_evidence"(p_application_id uuid) to authenticated;

grant execute on function "public"."mark_own_notification_read"(p_notification_id uuid, p_notification_kind text) to authenticated;

grant execute on function "public"."propose_appointment_price"(p_ticket_id uuid, p_price numeric, p_currency text) to authenticated;

grant execute on function "public"."publish_verified_provider_application"(p_application_id uuid, p_verification_notes text) to authenticated;

grant execute on function "public"."record_provider_application_evidence"(p_application_id uuid, p_object_key text, p_original_filename text, p_content_type text, p_file_size_bytes bigint) to authenticated;

grant execute on function "public"."reopen_rescheduled_referral"(p_ticket_id uuid) to authenticated;

grant execute on function "public"."respond_to_appointment"(p_ticket_id uuid, p_response text, p_notes text) to authenticated;

grant execute on function "public"."review_provider_application"(p_application_id uuid, p_decision text, p_review_notes text) to authenticated;

grant execute on function "public"."save_provider_service"(p_organization_id uuid, p_service_id uuid, p_name text, p_description text, p_category text, p_location text, p_active boolean) to authenticated;

grant execute on function "public"."schedule_appointment"(p_ticket_id uuid, p_proposed_appointment_at timestamp with time zone, p_location text) to authenticated;

grant execute on function "public"."send_appointment_to_organization"(p_ticket_id uuid) to authenticated;

grant execute on function "public"."submit_provider_application"(p_organization_name text, p_provider_type text, p_contact_email text, p_phone text, p_website text, p_address text, p_description text, p_registration_reference text, p_professional_credential_reference text) to authenticated;

grant execute on function "public"."withdraw_referral_consent"(p_consent_id uuid) to authenticated;

create policy "account_notifications_select_own" on "public"."account_notifications" for SELECT to authenticated using (recipient_user_id = auth.uid());

create policy "organization_admins_read_referral_consent_withdrawal_notificati" on "public"."account_notifications" for SELECT to authenticated using ((recipient_user_id = auth.uid()) AND (notification_type = 'referral_consent_withdrawn'::text) AND (appointment_ticket_id IS NOT NULL) AND private.organization_can_read_withdrawal_notification(appointment_ticket_id));

create policy "account_preferences_own" on "public"."account_preferences" for ALL to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "admin_members_select_own" on "public"."admin_members" for SELECT to authenticated using (user_id = auth.uid());

create policy "appointment_history_select_related_ticket" on "public"."appointment_ticket_history" for SELECT to authenticated using (EXISTS ( SELECT 1
   FROM appointment_tickets t
  WHERE (t.id = appointment_ticket_history.appointment_ticket_id)));

create policy "appointment_tickets_select_owner_or_assigned_or_admin" on "public"."appointment_tickets" for SELECT to authenticated using ((citizen_id = auth.uid()) OR ((EXISTS ( SELECT 1
   FROM organization_members om
  WHERE ((om.organization_id = appointment_tickets.organization_id) AND (om.user_id = auth.uid()) AND (om.active IS TRUE)))) AND (EXISTS ( SELECT 1
   FROM consent_records cr
  WHERE ((cr.citizen_id = appointment_tickets.citizen_id) AND (cr.request_id = appointment_tickets.request_id) AND (cr.organization_id = appointment_tickets.organization_id) AND (cr.consent_given IS TRUE) AND (cr.consented_at IS NOT NULL) AND (cr.withdrawn_at IS NULL))))) OR (EXISTS ( SELECT 1
   FROM admin_members am
  WHERE ((am.user_id = auth.uid()) AND (am.active IS TRUE)))));

create policy "audit_logs_select_oversight_admin" on "public"."audit_logs" for SELECT to authenticated using (EXISTS ( SELECT 1
   FROM admin_members am
  WHERE ((am.user_id = auth.uid()) AND (am.active IS TRUE) AND (am.admin_role = ANY (ARRAY['super_admin'::text, 'auditor'::text])))));

create policy "citizens_insert_own" on "public"."citizens" for INSERT to authenticated with check (id = auth.uid());

create policy "citizens_select_own" on "public"."citizens" for SELECT to authenticated using (id = auth.uid());

create policy "citizens_update_own" on "public"."citizens" for UPDATE to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "consent_select_owner_or_consented_provider" on "public"."consent_records" for SELECT to authenticated using ((citizen_id = auth.uid()) OR ((consent_given IS TRUE) AND (consented_at IS NOT NULL) AND (withdrawn_at IS NULL) AND (EXISTS ( SELECT 1
   FROM organization_members om
  WHERE ((om.organization_id = consent_records.organization_id) AND (om.user_id = auth.uid()) AND (om.active IS TRUE))))));

create policy "notifications_select_own" on "public"."notifications" for SELECT to authenticated using (citizen_id = auth.uid());

create policy "organization_members_select_own" on "public"."organization_members" for SELECT to authenticated using (user_id = auth.uid());

create policy "organizations_authenticated_directory_or_member" on "public"."organizations" for SELECT to authenticated using ((verified IS TRUE) OR (EXISTS ( SELECT 1
   FROM organization_members om
  WHERE ((om.organization_id = organizations.id) AND (om.user_id = auth.uid()) AND (om.active IS TRUE)))) OR (EXISTS ( SELECT 1
   FROM admin_members am
  WHERE ((am.user_id = auth.uid()) AND (am.active IS TRUE) AND (am.admin_role = ANY (ARRAY['super_admin'::text, 'coordinator'::text, 'support_officer'::text, 'auditor'::text]))))));

create policy "organizations_public_directory" on "public"."organizations" for SELECT to anonymous using (verified IS TRUE);

create policy "provider_applications_select_applicant_or_reviewer" on "public"."provider_applications" for SELECT to authenticated using ((applicant_user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM admin_members am
  WHERE ((am.user_id = auth.uid()) AND (am.active IS TRUE) AND (am.admin_role = ANY (ARRAY['super_admin'::text, 'coordinator'::text]))))));

create policy "request_history_select_owner_or_admin" on "public"."request_status_history" for SELECT to authenticated using (EXISTS ( SELECT 1
   FROM requests r
  WHERE ((r.id = request_status_history.request_id) AND ((r.citizen_id = auth.uid()) OR (EXISTS ( SELECT 1
           FROM admin_members am
          WHERE ((am.user_id = auth.uid()) AND (am.active IS TRUE))))))));

create policy "requests_insert_citizen_own" on "public"."requests" for INSERT to authenticated with check (citizen_id = auth.uid());

create policy "requests_select_citizen_or_admin" on "public"."requests" for SELECT to authenticated using ((citizen_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM admin_members am
  WHERE ((am.user_id = auth.uid()) AND (am.active IS TRUE)))));

create policy "services_authenticated_directory_or_member" on "public"."services" for SELECT to authenticated using (((active IS TRUE) AND (EXISTS ( SELECT 1
   FROM organizations o
  WHERE ((o.id = services.organization_id) AND (o.verified IS TRUE))))) OR (EXISTS ( SELECT 1
   FROM organization_members om
  WHERE ((om.organization_id = services.organization_id) AND (om.user_id = auth.uid()) AND (om.active IS TRUE)))) OR (EXISTS ( SELECT 1
   FROM admin_members am
  WHERE ((am.user_id = auth.uid()) AND (am.active IS TRUE) AND (am.admin_role = ANY (ARRAY['super_admin'::text, 'coordinator'::text, 'support_officer'::text, 'auditor'::text]))))));

create policy "services_public_directory" on "public"."services" for SELECT to anonymous using ((active IS TRUE) AND (EXISTS ( SELECT 1
   FROM organizations o
  WHERE ((o.id = services.organization_id) AND (o.verified IS TRUE)))));
