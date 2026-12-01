import { getBook, winnersToCsv } from "@/lib/book";

export function GET() {
  const csv = winnersToCsv(getBook());
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=echoes-winners.csv",
    },
  });
}
