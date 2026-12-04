import { defineMcp } from "@lovable.dev/mcp-js";
import getExample from "./tools/get-example";
import analyze from "./tools/analyze";

export default defineMcp({
  name: "splitframe",
  title: "Splitframe",
  version: "0.1.0",
  instructions: "Splitframe interprets Halo training benchmark results (baseline vs patch). Read the synthetic example or send a result.json to get its verdict, first failure and per-point evidence. A failed row never counts as a win.",
  tools: [getExample, analyze],
});
