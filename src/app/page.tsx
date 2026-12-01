import { SiteShell } from "@/components/kit/site-shell";
import { LeadLens } from "@/components/leadlens";

export default function Home() {
  return (
    <SiteShell name="LeadLens AI" tagline="Lead scoring with human approval · portfolio demo" repo="https://github.com/akshay-official-me/leadlens-ai">
      <LeadLens />
    </SiteShell>
  );
}
