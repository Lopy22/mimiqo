import { getBook } from "@/lib/book";

export async function GET() {
  return Response.json(await getBook());
}
