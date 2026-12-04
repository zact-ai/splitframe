import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { parseResult } from "../../halo";
import { describe } from "../describe";

export default defineTool({
  name: "analyze_result",
  title: "Analyze Halo result",
  description: "Interpret the text of a Halo benchmark result.json: verdict headline, first failed point, and per-point rates, speedup and failed checks.",
  inputSchema: { json: z.string().min(2).max(2_000_000).describe("Full contents of a Halo result.json file.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ json }) => {
    const parsed = parseResult(json);
    if (!parsed.ok) throw new ToolError(`Not a valid Halo result: ${parsed.error}`);
    const d = describe(parsed.result);
    return { content: [{ type: "text", text: d.headline }], structuredContent: { result: d } };
  },
});
