import { appIcon } from "@/lib/app-icon";

const SIZES: Record<string, { px: number; maskable: boolean }> = {
  "192.png": { px: 192, maskable: false },
  "512.png": { px: 512, maskable: false },
  "maskable-512.png": { px: 512, maskable: true },
};

export const dynamic = "force-static";
export function generateStaticParams() {
  return Object.keys(SIZES).map((size) => ({ size }));
}

export async function GET(_: Request, { params }: { params: Promise<{ size: string }> }) {
  const spec = SIZES[(await params).size];
  if (!spec) return new Response("Not found", { status: 404 });
  return appIcon(spec.px, { maskable: spec.maskable });
}
