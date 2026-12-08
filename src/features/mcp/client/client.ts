/**
 * Minimal browser-side MCP (Streamable HTTP) client.
 *
 * Used by the /mcp guide page to health-check the site's MCP endpoint,
 * validate the handshake, and render the live tool list. Stateless: every
 * call opens a fresh session so a failed run can never wedge the UI.
 */

const PROTOCOL_VERSION = "2025-06-18";
const DEFAULT_TIMEOUT_MS = 12_000;

export interface McpToolInfo {
  name: string;
  title?: string;
  description?: string;
  inputSchema?: { properties?: Record<string, unknown>; required?: string[] };
  annotations?: {
    readOnlyHint?: boolean;
    idempotentHint?: boolean;
    destructiveHint?: boolean;
    openWorldHint?: boolean;
  };
}

export interface McpServerInfo {
  name?: string;
  title?: string;
  version?: string;
}

export interface McpCheckStep {
  id: "reachable" | "initialize" | "tools";
  label: string;
  ok: boolean;
  detail: string;
  ms: number;
}

export interface McpCheckResult {
  ok: boolean;
  steps: McpCheckStep[];
  server?: McpServerInfo;
  instructions?: string;
  tools: McpToolInfo[];
  totalMs: number;
}

export interface McpProgressEvent {
  stage: string;
  status: "running" | "passed" | "failed" | "warning";
  detail: string;
  elapsedMs?: number;
  kind?: "command" | "response" | "detail";
}

interface RpcResponseMeta {
  status: number;
  statusText: string;
  contentType: string;
  bodyLength: number;
  hasSession: boolean;
}

interface RpcOk<T> {
  result: T;
  sessionId: string | null;
}

const rpcBody = (method: string, params: unknown, id: number | null) => ({
  jsonrpc: "2.0" as const,
  ...(id === null ? {} : { id }),
  method,
  ...(params === undefined ? {} : { params }),
});

/** Parse either a plain JSON body or an SSE stream carrying one JSON-RPC frame. */
const parsePayload = (contentType: string, text: string): unknown => {
  if (contentType.includes("text/event-stream")) {
    const line = text
      .split(/\r?\n/)
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim())
      .filter(Boolean)
      .pop();
    if (!line) throw new Error("Empty SSE response from server");
    return JSON.parse(line);
  }
  if (!text.trim()) return null;
  return JSON.parse(text);
};

async function rpc<T>(
  endpoint: string,
  method: string,
  params: unknown,
  opts: {
    sessionId?: string | null;
    notification?: boolean;
    onResponse?: (response: RpcResponseMeta) => void;
  } = {},
): Promise<RpcOk<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Required by the MCP Streamable HTTP spec — servers 406 without it.
        Accept: "application/json, text/event-stream",
        "MCP-Protocol-Version": PROTOCOL_VERSION,
        ...(opts.sessionId ? { "Mcp-Session-Id": opts.sessionId } : {}),
      },
      body: JSON.stringify(rpcBody(method, params, opts.notification ? null : 1)),
      signal: controller.signal,
    });

    const sessionId = res.headers.get("mcp-session-id") ?? opts.sessionId ?? null;
    const text = await res.text();
    opts.onResponse?.({
      status: res.status,
      statusText: res.statusText,
      contentType: res.headers.get("content-type") ?? "",
      bodyLength: text.length,
      hasSession: Boolean(res.headers.get("mcp-session-id")),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText || "request failed"}`);
    }
    if (opts.notification) return { result: undefined as T, sessionId };

    const payload = parsePayload(res.headers.get("content-type") ?? "", text) as
      | { result?: T; error?: { code: number; message: string } }
      | null;

    if (!payload) throw new Error("Server returned an empty response");
    if (payload.error) throw new Error(`${payload.error.message} (code ${payload.error.code})`);
    return { result: payload.result as T, sessionId };
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") {
      throw new Error(`Timed out after ${DEFAULT_TIMEOUT_MS / 1000}s`);
    }
    throw e instanceof Error ? e : new Error(String(e));
  } finally {
    clearTimeout(timer);
  }
}

const step = (
  id: McpCheckStep["id"],
  label: string,
  ok: boolean,
  detail: string,
  started: number,
): McpCheckStep => ({ id, label, ok, detail, ms: Math.round(performance.now() - started) });

const endpointTarget = (endpoint: string): string => {
  try {
    const url = new URL(endpoint);
    return `${url.origin}${url.pathname}`;
  } catch {
    return endpoint;
  }
};

/**
 * Full health check: reachability -> initialize handshake -> tools/list.
 * Never throws; always resolves with a structured report.
 */
export async function runMcpHealthCheck(
  endpoint: string,
  onProgress?: (event: McpProgressEvent) => void,
): Promise<McpCheckResult> {
  const t0 = performance.now();
  const steps: McpCheckStep[] = [];
  let server: McpServerInfo | undefined;
  let instructions: string | undefined;
  let tools: McpToolInfo[] = [];
  let sessionId: string | null = null;
  let initializeResponse: RpcResponseMeta | undefined;
  const report = (event: McpProgressEvent) => onProgress?.(event);
  const target = endpointTarget(endpoint);
  const reportResponse = (operation: string, started: number) => (response: RpcResponseMeta) => {
    report({
      stage: "HTTP",
      status: response.status >= 200 && response.status < 300 ? "passed" : "failed",
      kind: "response",
      detail: `${operation}: HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""} · ${response.contentType || "no content type"} · ${response.bodyLength} response chars · ${response.hasSession ? "session header present" : "no session header"}`,
      elapsedMs: Math.round(performance.now() - started),
    });
  };

  // The actual initialize request is both the reachability probe and protocol handshake.
  const tInit = performance.now();
  report({
    stage: "INITIALIZE",
    status: "running",
    kind: "command",
    detail: `POST ${target} · initialize · protocol ${PROTOCOL_VERSION}`,
  });
  try {
    const { result, sessionId: sid } = await rpc<{
      protocolVersion?: string;
      serverInfo?: McpServerInfo;
      capabilities?: Record<string, unknown>;
      instructions?: string;
    }>(endpoint, "initialize", {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: "webcv-connect-page", version: "1.0.0" },
    }, { onResponse: (response) => {
      initializeResponse = response;
      reportResponse("initialize", tInit)(response);
    } });
    sessionId = sid;
    server = result?.serverInfo;
    instructions = result?.instructions;
    if (!result?.protocolVersion || !server?.name) {
      throw new Error("Initialize response is missing the negotiated protocol or server identity");
    }
    if (result.protocolVersion !== PROTOCOL_VERSION) {
      throw new Error(`Server negotiated ${result.protocolVersion}; expected ${PROTOCOL_VERSION}`);
    }
    report({
      stage: "SERVER",
      status: "passed",
      kind: "detail",
      detail: `${server.title ?? server.name} v${server.version ?? "unknown"} · protocol ${result.protocolVersion} · capabilities: ${Object.keys(result.capabilities ?? {}).join(", ") || "none reported"} · server instructions: ${instructions ? `${instructions.length} chars` : "none"}`,
      elapsedMs: Math.round(performance.now() - tInit),
    });
    steps.push(step("reachable", "Endpoint reachable", true, `HTTP ${initializeResponse?.status ?? 200}`, tInit));
    steps.push(
      step(
        "initialize",
        "Handshake",
        true,
        `${server.name} v${server.version ?? "unknown"} · protocol ${result.protocolVersion}`,
        tInit,
      ),
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const endpointReached = Boolean(initializeResponse);
    report({
      stage: "INITIALIZE",
      status: "failed",
      kind: "detail",
      detail: msg,
      elapsedMs: Math.round(performance.now() - tInit),
    });
    steps.push(step(
      "reachable",
      "Endpoint reachable",
      endpointReached,
      endpointReached ? `HTTP ${initializeResponse?.status} received` : msg,
      tInit,
    ));
    steps.push(step("initialize", "Handshake", false, msg, tInit));
    return { ok: false, steps, tools, totalMs: Math.round(performance.now() - t0) };
  }

  // Confirm the session before requesting the server's real tool catalogue.
  report({ stage: "Session", status: "running", detail: "Sending initialized notification" });
  const tSession = performance.now();
  report({
    stage: "NOTIFY",
    status: "running",
    kind: "command",
    detail: `POST ${target} · notifications/initialized`,
  });
  try {
    await rpc(endpoint, "notifications/initialized", {}, {
      sessionId,
      notification: true,
      onResponse: reportResponse("initialized notification", tSession),
    });
    report({ stage: "SESSION", status: "passed", kind: "detail", detail: "Initialization notification accepted by the endpoint" });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    report({ stage: "SESSION", status: "warning", kind: "detail", detail: `${message}; continuing to tool discovery` });
  }

  // 3: tool discovery.
  const tTools = performance.now();
  report({
    stage: "TOOLS",
    status: "running",
    kind: "command",
    detail: `POST ${target} · tools/list`,
  });
  try {
    const { result } = await rpc<{ tools?: McpToolInfo[] }>(endpoint, "tools/list", {}, {
      sessionId,
      onResponse: reportResponse("tools/list", tTools),
    });
    tools = result?.tools ?? [];
    const names = tools.map((tool) => tool.name).join(", ") || "no tool names returned";
    report({
      stage: "TOOLS",
      status: tools.length > 0 ? "passed" : "failed",
      kind: "detail",
      detail: `${tools.length} advertised: ${names}`,
      elapsedMs: Math.round(performance.now() - tTools),
    });
    steps.push(
      step("tools", "Tool discovery", tools.length > 0, `${tools.length} tool${tools.length === 1 ? "" : "s"} advertised`, tTools),
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    report({ stage: "Tools", status: "failed", detail: message, elapsedMs: Math.round(performance.now() - tTools) });
    steps.push(step("tools", "Tool discovery", false, message, tTools));
  }

  return {
    ok: steps.every((s) => s.ok),
    steps,
    server,
    instructions,
    tools,
    totalMs: Math.round(performance.now() - t0),
  };
}

export interface McpToolRunResult {
  ok: boolean;
  ms: number;
  text: string;
}

/** Invoke a single tool with empty/default arguments — used by "Validate". */
export async function runMcpTool(
  endpoint: string,
  name: string,
  args: Record<string, unknown> = {},
): Promise<McpToolRunResult> {
  const t0 = performance.now();
  try {
    const { sessionId } = await rpc<unknown>(endpoint, "initialize", {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: "webcv-connect-page", version: "1.0.0" },
    });
    const { result } = await rpc<{
      isError?: boolean;
      content?: Array<{ type: string; text?: string }>;
    }>(endpoint, "tools/call", { name, arguments: args }, { sessionId });

    const text =
      result?.content
        ?.map((c) => (c.type === "text" ? c.text ?? "" : `[${c.type}]`))
        .join("\n")
        .trim() ?? "";
    return {
      ok: !result?.isError,
      ms: Math.round(performance.now() - t0),
      text: text || "(empty response)",
    };
  } catch (e) {
    return {
      ok: false,
      ms: Math.round(performance.now() - t0),
      text: e instanceof Error ? e.message : String(e),
    };
  }
}
