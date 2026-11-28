import { z } from "zod";
import type { ParamSpec, ToolSpec } from "./toolSpecs.ts";

// Only the server and the MCP processes import this file (it pulls in zod), never the browser bundle.
function zodFor(p: ParamSpec) {
  const base = p.type === "number" ? z.number() : p.type === "boolean" ? z.boolean() : p.type === "string[]" ? z.array(z.string()) : z.string();
  const described = base.describe(p.description);
  return p.optional ? described.optional() : described;
}

/** The input schema of a command in the shape the MCP SDK wants, or undefined if it takes no input. */
export function zodShape(spec: ToolSpec) {
  return spec.params ? Object.fromEntries(Object.entries(spec.params).map(([k, p]) => [k, zodFor(p)])) : undefined;
}
