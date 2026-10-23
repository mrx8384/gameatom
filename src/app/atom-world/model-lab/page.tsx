import { notFound } from "next/navigation";
import { ModelLabLoader } from "@/atom-world/tools/ModelLabLoader";

/**
 * Development tool (not available in production builds): character turnaround for comparing with
 * the character sheets, and the GLB exporter used by scripts/export-characters.mjs.
 */
export default function ModelLabPage() {
  if (process.env.NODE_ENV === "production" && process.env.ATOM_MODEL_LAB !== "1") notFound();
  return <ModelLabLoader />;
}
