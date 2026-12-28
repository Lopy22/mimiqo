import { getBook } from "@/lib/book";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await getBook());
}
