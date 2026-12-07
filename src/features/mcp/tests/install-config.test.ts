import { describe, expect, it } from "vitest";
import { SITE } from "@/site.config";
import { CONNECTIONS, connectionConfig } from "@/features/mcp/setup/services/install-config";

describe("MCP connection addresses", () => {
  it("routes reader and owner installs through the public MCP proxy", () => {
    expect(CONNECTIONS.reader.url).toBe(`${SITE.MCP_BASE_URL}/mcp/read`);
    expect(CONNECTIONS.admin.url).toBe(`${SITE.MCP_BASE_URL}/mcp/admin`);
  });

  it("exports client configuration with the reader endpoint", () => {
    expect(JSON.parse(connectionConfig("reader"))).toEqual({
      mcpServers: {
        [CONNECTIONS.reader.name]: { url: CONNECTIONS.reader.url },
      },
    });
  });
});