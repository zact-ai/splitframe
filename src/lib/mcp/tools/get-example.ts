import { defineTool } from "@lovable.dev/mcp-js";
import example from "../../example-result.json";
import { parseResult } from "../../halo";
import { describe } from "../describe";

export default defineTool({
  name: "get_example_result",
  title: "Get synthetic example",
  description: "Return Splitframe's bundled synthetic Halo benchmark example, interpreted point by point. All values are fabricated.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => {
    const parsed = parseResult(JSON.stringify(example));
    if (!parsed.ok) throw new Error("Example could not be parsed.");
    const d = describe(parsed.result);
    return { content: [{ type: "text", text: `Synthetic example. ${d.headline}` }], structuredContent: { result: d } };
  },
});
