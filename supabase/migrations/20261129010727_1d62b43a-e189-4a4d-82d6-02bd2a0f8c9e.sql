DROP FUNCTION IF EXISTS public.qard_documento_fuente(text, integer, text);
DROP FUNCTION IF EXISTS qard_private.qard_documento_fuente(text, integer, text);
DROP FUNCTION IF EXISTS qard_private.qard_documento_fuente_base(text, integer, text);

CREATE OR REPLACE FUNCTION qard_private.qard_documento_fuente_base(
  _qard text,
  _days integer DEFAULT 30,
  _savings_token text DEFAULT NULL::text,
  _month text DEFAULT NULL::text
)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  u uuid := auth.uid();
  n text := regexp_replace(coalesce(_qard, ''), '[^0-9]', '', 'g');
  s public.qard_sub_qr;
  w public.qard_wallets;
  a public.qard_domicilios;
  issued_at timestamptz := now();
  current_month date;
  m_start date;
  next_month date;
  m_end date;
  start_at timestamptz;
  next_month_start timestamptz;
  end_at timestamptz;
  balance numeric;
  savings jsonb;
  movs jsonb;
  after_movs jsonb;
  name text;
BEGIN
  IF u IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'Inicia sesión';
  END IF;

  current_month := date_trunc('month', (issued_at AT TIME ZONE 'America/Hermosillo')::date)::date;
  IF _month IS NOT NULL THEN
    IF _month !~ '^\d{4}-(0[1-9]|1[0-2])$' THEN
      RAISE EXCEPTION 'Periodo inválido';
    END IF;
    m_start := to_date(_month || '-01', 'YYYY-MM-DD');
    IF m_start < date '2020-01-01' OR m_start > current_month THEN
      RAISE EXCEPTION 'Periodo inválido';
    END IF;
  ELSE
    IF _days IS NULL OR _days NOT IN (7, 15, 30, 62) THEN
      RAISE EXCEPTION 'Periodo inválido';
    END IF;
    m_start := current_month;
  END IF;

  next_month := (m_start + interval '1 month')::date;
  m_end := (next_month - interval '1 day')::date;
  start_at := m_start::timestamp AT TIME ZONE 'America/Hermosillo';
  next_month_start := next_month::timestamp AT TIME ZONE 'America/Hermosillo';
  end_at := (m_end + time '23:59:59')::timestamp AT TIME ZONE 'America/Hermosillo';

  SELECT * INTO s FROM public.qard_sub_qr WHERE titular_user_id = u AND qard_number = n;
  SELECT * INTO w FROM public.qard_wallets WHERE titular_user_id = u;
  IF w.id IS NULL THEN
    RAISE EXCEPTION 'Activa tu QaRd';
  END IF;
  IF s.id IS NULL AND NOT (
    right(n, 2) = '10' AND EXISTS (SELECT 1 FROM public.qard_sub_qr WHERE titular_user_id = u AND sub_index = 0 AND left(qard_number, 14) = left(n, 14))
  ) THEN
    RAISE EXCEPTION 'Tarjeta no encontrada';
  END IF;

  IF right(n, 2) = '10' THEN
    savings := qard_private.qard_ahorro_read(_savings_token);
    IF NOT coalesce((savings->>'ok')::boolean, false) THEN
      RAISE EXCEPTION 'Abre Ahorro con tu PIN';
    END IF;
    SELECT coalesce(sum(saldo_mxn), 0) INTO balance FROM public.qard_bolsillos WHERE titular_user_id = u;
  ELSE
    balance := CASE s.sub_index WHEN 0 THEN w.saldo_mxn WHEN 1 THEN w.saldo_comercio_mxn ELSE s.saldo_mxn END;
  END IF;

  SELECT nombre_completo INTO name FROM public.qard_identidad WHERE user_id = u;
  IF coalesce(s.sub_index, 0) >= 11 THEN
    name := s.nombre_completo;
  END IF;
  SELECT * INTO a FROM public.qard_domicilios WHERE owner_id = u AND qard_number = n;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', m.id,
        'tipo', m.tipo,
        'monto_mxn', m.monto_mxn,
        'descripcion', m.descripcion,
        'created_at', m.created_at,
        'comercio_nombre', m.comercio_nombre,
        'sub_qr_id', m.sub_qr_id,
        'ambito', m.ambito,
        'direccion', m.direccion,
        'comision_mxn', m.comision_mxn,
        'metadata', m.metadata,
        'tcb_hash', tc.hash
      )
      ORDER BY m.created_at DESC, m.id DESC
    ) FILTER (WHERE m.id IS NOT NULL),
    '[]'::jsonb
  ) INTO movs
  FROM public.qard_movimientos m
  LEFT JOIN public.qard_tcb_cadena tc ON tc.movimiento_id = m.id
  WHERE m.titular_user_id = u AND m.created_at >= start_at AND m.created_at < next_month_start AND m.created_at <= issued_at;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', m.id,
        'tipo', m.tipo,
        'monto_mxn', m.monto_mxn,
        'descripcion', m.descripcion,
        'created_at', m.created_at,
        'comercio_nombre', m.comercio_nombre,
        'sub_qr_id', m.sub_qr_id,
        'ambito', m.ambito,
        'direccion', m.direccion,
        'comision_mxn', m.comision_mxn,
        'metadata', m.metadata
      )
      ORDER BY m.created_at DESC, m.id DESC
    ) FILTER (WHERE m.id IS NOT NULL),
    '[]'::jsonb
  ) INTO after_movs
  FROM public.qard_movimientos m
  WHERE m.titular_user_id = u AND m.created_at >= next_month_start AND m.created_at <= issued_at;

  RETURN jsonb_build_object(
    'qard', n,
    'index', coalesce(s.sub_index, 10),
    'name', coalesce(name, ''),
    'balance', balance,
    'principal_id', (SELECT id FROM public.qard_sub_qr WHERE titular_user_id = u AND sub_index = 0),
    'card_id', s.id,
    'start', start_at,
    'end', end_at,
    'issued_at', issued_at,
    'address', CASE WHEN a.id IS NULL THEN NULL ELSE to_jsonb(a) END,
    'movements', movs,
    'after_movements', after_movs
  );
END
$function$;

CREATE OR REPLACE FUNCTION qard_private.qard_documento_fuente(
  _qard text,
  _days integer DEFAULT 30,
  _savings_token text DEFAULT NULL::text,
  _month text DEFAULT NULL::text
)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE result jsonb; item jsonb; enriched jsonb:='[]'; counterpart text; uid uuid:=auth.uid();
BEGIN
 result:=qard_private.qard_documento_fuente_base(_qard,_days,_savings_token,_month);
 FOR item IN SELECT value FROM jsonb_array_elements(result->'movements') LOOP
  counterpart:=NULL;
  IF coalesce(item->'metadata'->>'operation_key','')<>'' THEN
   SELECT s.qard_number INTO counterpart FROM public.qard_movimientos m JOIN public.qard_sub_qr s ON s.titular_user_id=m.titular_user_id AND s.sub_index=CASE WHEN m.sub_qr_id IS NULL THEN 0 ELSE (SELECT sub_index FROM public.qard_sub_qr WHERE id=m.sub_qr_id) END
    WHERE m.titular_user_id<>uid AND m.metadata->>'operation_key'=item->'metadata'->>'operation_key'
    AND m.tipo IN('cobro_comercio','cobro_recibido','transferencia_p2p_in','transferencia_p2p_out','bono_recibido','bono_pago','devolucion','refund','reembolso') ORDER BY m.created_at LIMIT 1;
  END IF;
  IF counterpart IS NOT NULL THEN item:=jsonb_set(item,'{metadata}',coalesce(nullif(item->'metadata','null'::jsonb),'{}'::jsonb)||jsonb_build_object('counterparty_qard',counterpart)); END IF;
  enriched:=enriched||jsonb_build_array(item);
 END LOOP;
 RETURN jsonb_set(result,'{movements}',enriched);
END $function$;

CREATE OR REPLACE FUNCTION public.qard_documento_fuente(
  _qard text,
  _days integer DEFAULT 30,
  _savings_token text DEFAULT NULL::text,
  _month text DEFAULT NULL::text
)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$ SELECT qard_private.qard_documento_fuente(_qard,_days,_savings_token,_month) $function$;

REVOKE ALL ON FUNCTION qard_private.qard_documento_fuente_base(text, integer, text, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION qard_private.qard_documento_fuente_base(text, integer, text, text) TO service_role;

REVOKE ALL ON FUNCTION qard_private.qard_documento_fuente(text, integer, text, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION qard_private.qard_documento_fuente(text, integer, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.qard_documento_fuente(text, integer, text, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qard_documento_fuente(text, integer, text, text) TO authenticated, service_role;