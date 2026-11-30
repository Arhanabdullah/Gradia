-- Standard grading bands and subject credits.
--
-- Production had an active grading scheme with no grade bands, and a later
-- subject import reset every catalogue row to theory with 3 credits. This
-- migration is idempotent: it restores the recognised default bands, assigns
-- the default scheme, and applies the standard 3 credit theory / 2 credit lab
-- rule. Published result snapshots are never rewritten.

do $$
declare
  v_scheme uuid;
begin
  select coalesce(
    (select s.default_grading_scheme_id from public.institution_settings s where s.id),
    (select g.id from public.grading_schemes g where g.is_default order by g.created_at limit 1),
    (select g.id from public.grading_schemes g order by g.created_at limit 1)
  )
  into v_scheme;

  if v_scheme is null then
    insert into public.grading_schemes (name, is_default, theory_pass_percent, lab_pass_percent)
    values ('Default', true, 40, 45)
    returning id into v_scheme;
  end if;

  -- Only one scheme can be the default; keep the institution's selected one.
  update public.grading_schemes
     set is_default = false
   where is_default
     and id <> v_scheme;

  update public.grading_schemes
     set is_default = true,
         theory_pass_percent = coalesce(theory_pass_percent, 40),
         lab_pass_percent = coalesce(lab_pass_percent, 45)
   where id = v_scheme;

  update public.institution_settings
     set default_grading_scheme_id = v_scheme
   where id;

  insert into public.grade_bands
    (scheme_id, label, min_percent, max_percent, grade_point, is_pass, display_order)
  values
    (v_scheme, 'O',  90,   100,   10, true,  1),
    (v_scheme, 'A+', 80,   89.99, 9,  true,  2),
    (v_scheme, 'A',  70,   79.99, 8,  true,  3),
    (v_scheme, 'B+', 60,   69.99, 7,  true,  4),
    (v_scheme, 'B',  50,   59.99, 6,  true,  5),
    (v_scheme, 'C',  40,   49.99, 5,  true,  6),
    (v_scheme, 'F',  0,    39.99, 0,  false, 7)
  on conflict (scheme_id, label) do update
     set min_percent   = excluded.min_percent,
         max_percent   = excluded.max_percent,
         grade_point   = excluded.grade_point,
         is_pass       = excluded.is_pass,
         display_order = excluded.display_order;
end $$;

-- LS codes and whole-word lab or practical names are labs. "Labour Law" stays
-- theory because the word lab does not stand on its own.
update public.subjects
   set subject_type = 'lab'
 where coalesce(subject_type, 'theory') <> 'lab'
   and (
     code ilike 'LS%'
     or name ~* '(^|[^[:alnum:]])(lab|laboratory|practical)([^[:alnum:]]|$)'
   );

update public.subjects
   set credit_hours = 2
 where subject_type = 'lab'
   and credit_hours is distinct from 2;

update public.subjects
   set credit_hours = 3
 where coalesce(subject_type, 'theory') = 'theory'
   and credit_hours is distinct from 3;

-- Exam Cell can reapply the standard catalogue rule after a future import.
-- The function checks roles itself because it is security definer.
create or replace function public.apply_standard_subject_credits()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_lab_reclassified integer := 0;
  v_lab_credits integer := 0;
  v_theory_credits integer := 0;
begin
  if not (public.is_admin() or public.is_exam_cell()) then
    raise exception 'Only Exam Cell or admin users can update subject credits'
      using errcode = '42501';
  end if;

  update public.subjects
     set subject_type = 'lab'
   where coalesce(subject_type, 'theory') <> 'lab'
     and (
       code ilike 'LS%'
       or name ~* '(^|[^[:alnum:]])(lab|laboratory|practical)([^[:alnum:]]|$)'
     );
  get diagnostics v_lab_reclassified = row_count;

  update public.subjects
     set credit_hours = 2
   where subject_type = 'lab'
     and credit_hours is distinct from 2;
  get diagnostics v_lab_credits = row_count;

  update public.subjects
     set credit_hours = 3
   where coalesce(subject_type, 'theory') = 'theory'
     and credit_hours is distinct from 3;
  get diagnostics v_theory_credits = row_count;

  return jsonb_build_object(
    'labs_reclassified', v_lab_reclassified,
    'lab_credits_updated', v_lab_credits,
    'theory_credits_updated', v_theory_credits
  );
end;
$$;

revoke all on function public.apply_standard_subject_credits() from public;
grant execute on function public.apply_standard_subject_credits() to authenticated;
