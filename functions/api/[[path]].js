function jsonError(status, code, message) {
  return Response.json({ error: { code, message } }, { status });
}

export async function onRequest({ request, env }) {
  if (!env.API_ORIGIN) {
    return jsonError(503, "API_NOT_CONFIGURED", "The API connection is not configured.");
  }

  let upstreamBase;
  try {
    upstreamBase = new URL(env.API_ORIGIN);
  } catch {
    return jsonError(500, "INVALID_API_ORIGIN", "The API connection is misconfigured.");
  }

  if (
    !/^https?:$/.test(upstreamBase.protocol) ||
    upstreamBase.username ||
    upstreamBase.password ||
    upstreamBase.pathname !== "/" ||
    upstreamBase.search ||
    upstreamBase.hash
  ) {
    return jsonError(500, "INVALID_API_ORIGIN", "The API connection is misconfigured.");
  }

  const incoming = new URL(request.url);
  const destination = new URL(`${incoming.pathname}${incoming.search}`, upstreamBase.origin);
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("x-forwarded-for");
  headers.set("x-forwarded-host", incoming.host);
  headers.set("x-forwarded-proto", incoming.protocol.slice(0, -1));
  const clientIp = request.headers.get("cf-connecting-ip");
  if (clientIp) headers.set("x-forwarded-for", clientIp);

  try {
    const upstreamRequest = new Request(destination, {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual",
    });
    return await fetch(upstreamRequest);
  } catch {
    return jsonError(502, "API_UNAVAILABLE", "The API could not be reached. Please try again.");
  }
}
