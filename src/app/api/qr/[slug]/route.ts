import { getRepBySlug } from "@/lib/rep";
import { generateQrPngForSlug } from "@/lib/qr";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { slug } = await context.params;

  const rep = await getRepBySlug(slug);
  if (!rep) {
    return Response.json({ error: "Rep not found" }, { status: 404 });
  }

  const result = await generateQrPngForSlug(rep.slug, {
    label: rep.displayName,
  });
  if (!result) {
    return Response.json({ error: "Invalid slug" }, { status: 400 });
  }

  return new Response(Uint8Array.from(result.png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Content-Disposition": `inline; filename="rankhackers-${rep.slug}.png"`,
    },
  });
}
