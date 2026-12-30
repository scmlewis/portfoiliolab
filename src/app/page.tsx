import { redirect } from "next/navigation";
import { LandingPage } from "@/components/landing/LandingPage";

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;

  // Preserve legacy shared portfolio URLs (/?p=VTI:50,BND:50...) by redirecting to /app
  if (params.p || params.preset) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === "string") {
        query.set(key, value);
      } else if (Array.isArray(value) && value[0]) {
        query.set(key, value[0]);
      }
    }
    redirect(`/app?${query.toString()}`);
  }

  return <LandingPage />;
}
