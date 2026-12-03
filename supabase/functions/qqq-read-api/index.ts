import { createClient } from "npm:@supabase/supabase-js@2";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedOrigins = new Set(
  (Deno.env.get("QQQ_ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
);

function responseHeaders(origin?: string): Headers {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "vary": "Origin",
  });
  if (origin && allowedOrigins.has(origin)) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-methods", "POST, OPTIONS");
    headers.set("access-control-allow-headers", "authorization, apikey, content-type, x-client-info");
    headers.set("access-control-max-age", "600");
  }
  return headers;
}

function reply(body: unknown, status = 200, origin?: string): Response {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders(origin) });
}

Deno.serve(async (req: Request) => {
  const rid = crypto.randomUUID();
  const origin = req.headers.get("origin") ?? undefined;

  if (origin && !allowedOrigins.has(origin)) {
    return reply({ error: "origin_not_allowed", request_id: rid }, 403);
  }

  if (req.method === "OPTIONS") {
    if (origin && allowedOrigins.has(origin)) {
      return new Response(null, { status: 204, headers: responseHeaders(origin) });
    }
    return new Response(null, {
      status: 204,
      headers: new Headers({ "vary": "Origin", "cache-control": "no-store" }),
    });
  }

  if (req.method !== "POST") {
    return reply({ error: "method_not_allowed", request_id: rid }, 405, origin);
  }

  const token = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return reply({ error: "unauthorized", request_id: rid }, 401, origin);

  const raw = await req.text();
  if (new TextEncoder().encode(raw).byteLength > 8192) {
    return reply({ error: "request_too_large", request_id: rid }, 413, origin);
  }

  let body: { tenant_id?: string; system?: string; resource?: string };
  try {
    body = JSON.parse(raw);
  } catch {
    return reply({ error: "invalid_json", request_id: rid }, 400, origin);
  }

  const tenant = body.tenant_id ?? "";
  const system = body.system ?? "";
  const resource = body.resource ?? "";
  if (
    !UUID.test(tenant) ||
    !["Q", "Z", "QZ", "QQQ"].includes(system) ||
    !["entities", "projects", "kpi_observations"].includes(resource)
  ) {
    return reply({ error: "invalid_request", request_id: rid }, 400, origin);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return reply({ error: "service_unavailable", request_id: rid }, 503, origin);

  const db = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const { data: authData, error: authError } = await db.auth.getUser(token);
  if (authError || !authData.user || authData.user.is_anonymous) {
    return reply({ error: "unauthorized", request_id: rid }, 401, origin);
  }

  const { data, error } = await db.rpc("qqq_read_resource", {
    p_auth_user_id: authData.user.id,
    p_tenant_id: tenant,
    p_system_code: system,
    p_resource: resource,
  });

  if (error) {
    if (error.code === "42501") return reply({ error: "forbidden", request_id: rid }, 403, origin);
    if (error.code === "22023") return reply({ error: "invalid_request", request_id: rid }, 400, origin);
    console.error(JSON.stringify({ event: "read_rpc_failed", request_id: rid, code: error.code }));
    return reply({ error: "read_failed", request_id: rid }, 500, origin);
  }

  console.info(JSON.stringify({
    event: "read_api_success",
    request_id: rid,
    user_id: authData.user.id,
    tenant_id: tenant,
    system,
    resource,
    rows: data?.count ?? 0,
  }));
  return reply({ request_id: rid, ...data }, 200, origin);
});