CREATE TABLE public.attendance_import_templates (
 company_id uuid PRIMARY KEY REFERENCES public.attendance_companies(id) ON DELETE CASCADE,
 headers jsonb NOT NULL,
 mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
 file_name text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.attendance_employee_sources (
 employee_id uuid PRIMARY KEY REFERENCES public.attendance_employees(id) ON DELETE CASCADE,
 company_id uuid NOT NULL REFERENCES public.attendance_companies(id) ON DELETE CASCADE,
 source jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attendance_employee_sources_company_idx ON public.attendance_employee_sources(company_id);
REVOKE ALL ON public.attendance_import_templates, public.attendance_employee_sources FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.attendance_import_templates, public.attendance_employee_sources TO service_role;
ALTER TABLE public.attendance_import_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_employee_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_only ON public.attendance_import_templates FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY service_only ON public.attendance_employee_sources FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION attendance_private.mirror_save(_company uuid, _headers jsonb, _mapping jsonb, _file text, _rows jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r text; item jsonb; emp uuid; n int:=0;
BEGIN
 r:=attendance_role(_company);
 IF r IS NULL OR r NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Solo dueño o RH' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_headers)<>'array' OR jsonb_array_length(_headers) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Encabezados no válidos'; END IF;
 IF jsonb_typeof(_rows)<>'array' OR jsonb_array_length(_rows)>1000 THEN RAISE EXCEPTION 'Filas no válidas'; END IF;
 INSERT INTO attendance_import_templates(company_id,headers,mapping,file_name) VALUES(_company,_headers,coalesce(_mapping,'{}'),left(_file,200))
 ON CONFLICT(company_id) DO UPDATE SET headers=EXCLUDED.headers,mapping=EXCLUDED.mapping,file_name=EXCLUDED.file_name,updated_at=now();
 FOR item IN SELECT value FROM jsonb_array_elements(_rows) LOOP
  IF jsonb_typeof(item->'values')<>'object' THEN CONTINUE; END IF;
  SELECT id INTO emp FROM attendance_employees WHERE company_id=_company AND upper(rfc)=upper(item->>'rfc') ORDER BY (status='active') DESC, created_at DESC LIMIT 1;
  IF emp IS NULL THEN CONTINUE; END IF;
  INSERT INTO attendance_employee_sources(employee_id,company_id,source) VALUES(emp,_company,item->'values')
  ON CONFLICT(employee_id) DO UPDATE SET source=EXCLUDED.source,updated_at=now();
  n:=n+1;
 END LOOP;
 RETURN jsonb_build_object('saved',n);
END $$;

CREATE OR REPLACE FUNCTION attendance_private.mirror_page(_company uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r text; t attendance_import_templates;
BEGIN
 r:=attendance_role(_company);
 IF r IS NULL OR r NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Solo dueño o RH' USING ERRCODE='42501'; END IF;
 SELECT * INTO t FROM attendance_import_templates WHERE company_id=_company;
 RETURN jsonb_build_object('headers',t.headers,'mapping',t.mapping,'employees',coalesce((
  SELECT jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'rfc',e.rfc,'position',e.position,'department',e.department,'status',e.status,
   'shift',(SELECT name FROM attendance_shifts s WHERE s.id=e.shift_id),
   'number',coalesce((SELECT card_number FROM attendance_slots sl WHERE sl.id=e.slot_id),(SELECT qard_number FROM qard_sub_qr q WHERE q.id=e.personal_card_id AND q.sub_index=0)),
   'source',src.source) ORDER BY e.created_at)
  FROM attendance_employees e LEFT JOIN attendance_employee_sources src ON src.employee_id=e.id
  WHERE e.company_id=_company AND e.status IN ('active','inactive')),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION attendance_private.mirror_save(uuid,jsonb,jsonb,text,jsonb), attendance_private.mirror_page(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION attendance_private.mirror_save(uuid,jsonb,jsonb,text,jsonb), attendance_private.mirror_page(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.attendance_mirror_save(_company uuid, _headers jsonb, _mapping jsonb, _file text, _rows jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path TO 'public' AS $$ SELECT attendance_private.mirror_save(_company,_headers,_mapping,_file,_rows) $$;
CREATE OR REPLACE FUNCTION public.attendance_mirror_page(_company uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public' AS $$ SELECT attendance_private.mirror_page(_company) $$;
REVOKE ALL ON FUNCTION public.attendance_mirror_save(uuid,jsonb,jsonb,text,jsonb), public.attendance_mirror_page(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attendance_mirror_save(uuid,jsonb,jsonb,text,jsonb), public.attendance_mirror_page(uuid) TO authenticated;