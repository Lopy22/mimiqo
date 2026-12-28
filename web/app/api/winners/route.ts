import { getBook, winnersToCsv } from "@/lib/book";

export async function GET() {
  const csv = winnersToCsv(await getBook());
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=echoes-winners.csv",
    },
  });
}
