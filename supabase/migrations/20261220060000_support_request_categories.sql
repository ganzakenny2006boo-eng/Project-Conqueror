-- Separate requestable mental-health support categories from provider-published services.
-- Categories describe what a citizen may request; they do not claim that a provider,
-- appointment, price, or treatment is currently available.

create table if not exists public.support_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_en text not null,
  name_rw text not null,
  name_fr text not null,
  description_en text not null,
  description_rw text not null,
  description_fr text not null,
  display_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint support_categories_code_format check (code ~ '^[a-z][a-z0-9_]{1,79}$'),
  constraint support_categories_names_nonempty check (
    char_length(btrim(name_en)) > 0
    and char_length(btrim(name_rw)) > 0
    and char_length(btrim(name_fr)) > 0
  )
);

comment on table public.support_categories is
  'Public multilingual categories citizens can select when requesting support. These are not provider listings or proof of service availability.';

alter table public.support_categories enable row level security;
revoke all on table public.support_categories from public, anon, authenticated;
grant select on table public.support_categories to anon, authenticated;

drop policy if exists "Public can view active support request categories" on public.support_categories;
create policy "Public can view active support request categories"
  on public.support_categories
  for select
  to anon, authenticated
  using (active is true);

alter table public.requests
  add column if not exists support_category_id uuid
  references public.support_categories(id) on delete set null;

create index if not exists requests_support_category_id_idx
  on public.requests(support_category_id);

insert into public.support_categories (
  code, name_en, name_rw, name_fr,
  description_en, description_rw, description_fr,
  display_order, active
) values
(
  'psychological_counselling',
  'Psychological counselling',
  'Ubujyanama mu by’imitekerereze n’amarangamutima',
  'Conseil psychologique',
  'Request counselling support for emotional, behavioural, or personal difficulties.',
  'Saba ubujyanama bugufasha ku bibazo by’amarangamutima, imyitwarire cyangwa ibibazo byawe bwite.',
  'Demandez un accompagnement pour des difficultés émotionnelles, comportementales ou personnelles.',
  1, true
),
(
  'professional_mental_health_consultation',
  'Professional mental-health consultation',
  'Kugana inzobere mu buzima bwo mu mutwe',
  'Consultation professionnelle en santé mentale',
  'Request an assessment or consultation with an appropriately qualified mental-health professional.',
  'Saba isuzuma cyangwa ikiganiro n’inzobere yujuje ibisabwa mu buzima bwo mu mutwe.',
  'Demandez une évaluation ou une consultation auprès d’un professionnel qualifié en santé mentale.',
  2, true
),
(
  'psychiatric_support',
  'Psychiatric support or referral',
  'Serivisi z’ubuvuzi bwo mu mutwe cyangwa koherezwa ku nzobere',
  'Soutien psychiatrique ou orientation',
  'Request access to psychiatric assessment or an appropriate referral where available.',
  'Saba kugana inzobere mu buvuzi bwo mu mutwe cyangwa koherezwa aho bikwiye igihe serivisi ibonetse.',
  'Demandez une évaluation psychiatrique ou une orientation appropriée, selon les disponibilités.',
  3, true
),
(
  'youth_adolescent_support',
  'Youth and adolescent support',
  'Ubufasha ku rubyiruko n’ingimbi n’abangavu',
  'Soutien aux jeunes et aux adolescents',
  'Request age-appropriate mental-health support for a young person or adolescent.',
  'Saba ubufasha bujyanye n’imyaka y’urubyiruko cyangwa ingimbi n’abangavu.',
  'Demandez un accompagnement adapté à l’âge d’un jeune ou d’un adolescent.',
  4, true
),
(
  'family_psychosocial_support',
  'Family and psychosocial support',
  'Ubufasha ku miryango n’imibereho myiza yo mu mutwe',
  'Soutien familial et psychosocial',
  'Request support relating to family wellbeing, relationships, or psychosocial needs.',
  'Saba ubufasha bujyanye n’imibereho myiza y’umuryango, imibanire cyangwa ibindi bikenewe mu mibereho yo mu mutwe.',
  'Demandez un soutien concernant le bien-être familial, les relations ou les besoins psychosociaux.',
  5, true
),
(
  'community_based_support',
  'Community-based mental-health support',
  'Ubufasha bw’ubuzima bwo mu mutwe butangirwa mu muryango',
  'Soutien communautaire en santé mentale',
  'Request information about appropriate community-based mental-health support options.',
  'Saba amakuru ku bufasha bukwiye bw’ubuzima bwo mu mutwe buboneka mu muryango.',
  'Demandez des informations sur les options appropriées de soutien communautaire en santé mentale.',
  6, true
),
(
  'urgent_support_referral',
  'Urgent support referral',
  'Koherezwa byihutirwa gushaka ubufasha',
  'Orientation vers un soutien urgent',
  'Request help identifying an appropriate urgent support pathway. This platform is not an emergency response service.',
  'Saba gufashwa kumenya aho waherera ushaka ubufasha bwihutirwa. Uru rubuga ntirutanga ubutabazi bwihutirwa.',
  'Demandez de l’aide pour identifier une voie d’orientation urgente appropriée. Cette plateforme n’est pas un service d’urgence.',
  7, true
)
on conflict (code) do update set
  name_en = excluded.name_en,
  name_rw = excluded.name_rw,
  name_fr = excluded.name_fr,
  description_en = excluded.description_en,
  description_rw = excluded.description_rw,
  description_fr = excluded.description_fr,
  display_order = excluded.display_order,
  active = excluded.active;

