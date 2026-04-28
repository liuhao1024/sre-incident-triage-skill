import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export async function callMcpTool(endpoint, name, args = {}) {
  const client = new Client(
    {
      name: "sre-demo-script-client",
      version: "0.1.0",
    },
    {
      capabilities: {},
    },
  );
  const transport = new StreamableHTTPClientTransport(new URL(endpoint));
  await client.connect(transport);
  try {
    return await client.callTool({ name, arguments: args });
  } finally {
    await client.close();
  }
}

export function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) continue;
    const key = item.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      result[key] = true;
    } else {
      result[key] = next;
      index += 1;
    }
  }
  return result;
}

export function printResult(payload, json = false) {
  if (json) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  if (payload?.content?.[0]?.text) {
    console.log(payload.content[0].text);
    return;
  }

  console.log(JSON.stringify(payload, null, 2));
}
