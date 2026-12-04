import { useWebMCP } from "use-webmcp-tool";
import { explainCheck, failedChecks, firstFailureIndex, headline, rateUnit, type HaloResult } from "@/lib/halo";
import { summary } from "@/components/splitframe/Inspector";
import type { Mode } from "@/components/splitframe/Plot";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";

const none = { type: "object", properties: {}, additionalProperties: false } as const;

// Browser tools for the evidence stage; they reuse the page's own pick/setMode actions.
export function useSplitframeTools(o: {
  result: HaloResult; fileName: string; active: number; modes: Mode[];
  pick: (i: number) => void; changeMode: (m: Mode) => void; synthetic: boolean;
}) {
  const unit = rateUnit(o.result);
  useWebMCP({
    name: "list_points",
    description: "List every benchmark point in the open Halo result with its key, rates, speedup and failed checks, plus the row verdict.",
    inputSchema: none,
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () => runWebMCPTool("list_points", () => {
      const r = o.result;
      const lines = r.points.map((p) => `${p.key}: ${summary(p, unit)}`);
      return [`File: ${o.fileName}${o.synthetic ? " (synthetic example data)" : ""}`, `Row ${r.row}: ${headline(r).text}`, ...lines].join("\n");
    }),
  });
  useWebMCP({
    name: "get_selected_point",
    description: "Describe the point currently selected in the plot and evidence lens, including check diagnostics.",
    inputSchema: none,
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () => runWebMCPTool("get_selected_point", () => {
      const p = o.result.points[o.active];
      if (!p) return "No point is selected.";
      const fails = failedChecks(p).map((c) => `${c.name}: ${explainCheck(c)}`);
      return [`${p.key}: ${summary(p, unit)}`, ...fails].join("\n");
    }),
  });
  useWebMCP({
    name: "select_point",
    description: "Select a point by its key (for example 4096x1) to show it in the evidence lens. Use list_points for keys.",
    inputSchema: { type: "object", properties: { key: { type: "string", description: "Point key from list_points." } }, required: ["key"], additionalProperties: false },
    annotations: { untrustedContentHint: true },
    execute: ({ key }: { key: string }) => runWebMCPTool("select_point", () => {
      const i = o.result.points.findIndex((p) => p.key === key);
      if (typeof key !== "string" || i < 0) throw new Error("Unknown point key; call list_points for valid keys.");
      o.pick(i);
      return `Selected ${key}.`;
    }),
  });
  useWebMCP({
    name: "inspect_first_failure",
    description: "Select the first point whose Halo checks failed, if any.",
    inputSchema: none,
    execute: () => runWebMCPTool("inspect_first_failure", () => {
      const i = firstFailureIndex(o.result);
      if (i < 0) return "No point failed its checks.";
      o.pick(i);
      return `Selected first failure ${o.result.points[i]?.key ?? ""}.`;
    }),
  });
  useWebMCP({
    name: "set_plot_axis",
    description: "Switch the plot axis: throughput, speedup, or memory (memory only when the file has peak memory).",
    inputSchema: { type: "object", properties: { axis: { type: "string", enum: ["throughput", "speedup", "memory"], description: "Axis to show." } }, required: ["axis"], additionalProperties: false },
    execute: ({ axis }: { axis: Mode }) => runWebMCPTool("set_plot_axis", () => {
      if (!o.modes.includes(axis)) throw new Error(`Unavailable axis; expected ${o.modes.join(", ")}.`);
      o.changeMode(axis);
      return `Axis set to ${axis}.`;
    }),
  });
}
