import { useState } from "react";
import { Check, Circle, Loader2, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import {
  runMcpHealthCheck,
  type McpProgressEvent,
  type McpCheckResult,
} from "@/features/mcp/client/client";
import { CONNECTIONS } from "../services/install-config";

const connections = Object.values(CONNECTIONS);

interface DiagnosticLine extends McpProgressEvent {
  time: string;
}

const statusClass = {
  running: "text-muted-foreground",
  passed: "text-success",
  failed: "text-destructive",
  warning: "text-warning",
};

export default function ConnectionDiagnostics() {
  const [isChecking, setIsChecking] = useState(false);
  const [results, setResults] = useState<Record<string, McpCheckResult>>({});
  const [events, setEvents] = useState<Record<string, DiagnosticLine[]>>({});

  const appendEvent = (name: string, event: McpProgressEvent) => {
    const time = new Date().toLocaleTimeString([], { hour12: false });
    setEvents((current) => ({
      ...current,
      [name]: [...(current[name] ?? []), { ...event, time }].slice(-30),
    }));
  };

  const checkConnections = async () => {
    setIsChecking(true);
    setResults({});
    setEvents({});
    try {
      await Promise.all(connections.map(async (connection) => {
        appendEvent(connection.name, { stage: "Check", status: "running", detail: "Starting endpoint diagnostics" });
        const result = await runMcpHealthCheck(connection.url, (event) => appendEvent(connection.name, event));
        setResults((current) => ({ ...current, [connection.name]: result }));
      }));
    } catch (error) {
      console.error("MCP connection check failed", error);
      toast.error("Could not complete the connection check. Please try again.");
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <section aria-labelledby="connection-status-heading" className="border-y border-border/60 py-5 sm:py-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="connection-status-heading" className="text-sm font-medium text-foreground">
            Connection checks
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Live endpoint, handshake, and tool discovery results.</p>
        </div>
        <Button variant="outline" onClick={checkConnections} disabled={isChecking} className="w-full gap-2 sm:w-auto">
          <RefreshCw className={isChecking ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          {isChecking ? "Checking servers…" : "Run checks"}
        </Button>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-border/70 bg-surface-1/40" aria-live="polite">
        <div className="grid divide-y divide-border/60 md:grid-cols-2 md:divide-x md:divide-y-0">
          {connections.map((connection) => {
            const result = results[connection.name];
            const lines = events[connection.name] ?? [];
            const status = isChecking && !result ? "Checking" : result ? (result.ok ? "Online" : "Needs attention") : "Ready";

            return (
              <article key={connection.name} className="min-w-0 p-3 sm:p-4">
                <header className="flex items-center justify-between gap-3 border-b border-border/60 pb-2.5">
                  <p className="min-w-0 truncate text-sm font-medium text-foreground">{connection.label}</p>
                  <span className={result ? (result.ok ? "text-success" : "text-destructive") : "text-muted-foreground"}>
                    <span className="inline-flex items-center gap-1.5 text-xs">
                      {isChecking && !result ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : result ? (result.ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />) : <Circle className="h-2.5 w-2.5" />}
                      {status}
                    </span>
                  </span>
                </header>
                <ol className="mt-2 max-h-56 min-h-24 space-y-1.5 overflow-y-auto font-mono text-[11px] leading-5" aria-label={`${connection.label} diagnostic log`}>
                  {lines.length === 0 ? (
                    <li className="text-muted-foreground">Waiting to run checks.</li>
                  ) : lines.map((event, index) => (
                    <li key={`${connection.name}-${index}`} className="grid min-w-0 grid-cols-[4.5rem_1fr] gap-x-2">
                      <span className="text-muted-foreground/70">{event.time}</span>
                      <span className={`min-w-0 break-words ${statusClass[event.status]}`}>
                        <span className="text-foreground/80">{event.stage}</span> · {event.detail}
                        {event.elapsedMs !== undefined && <span className="text-muted-foreground"> ({event.elapsedMs} ms)</span>}
                      </span>
                    </li>
                  ))}
                </ol>
                {result && <p className="mt-2 border-t border-border/50 pt-2 text-right font-mono text-[10px] text-muted-foreground">Total {result.totalMs} ms</p>}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}