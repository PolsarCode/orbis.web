import { redirect } from "next/navigation";
import { weekFromCode } from "@/lib/chart-code";
import { libraryPath } from "@/lib/library";

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const week = weekFromCode((await params).code);
  if (!week) redirect(libraryPath("charts"));

  redirect(`${libraryPath("charts", week)}#discussion`);
}
