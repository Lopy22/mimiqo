import { getBook } from "@/lib/book";

export function GET() {
  return Response.json(getBook());
}
