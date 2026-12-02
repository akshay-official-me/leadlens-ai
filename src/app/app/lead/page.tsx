import { Suspense } from "react";
import { LeadPage } from "@/components/app/pages/lead";
export const metadata = { title: "Lead · LeadLens AI demo" };
export default function Page() {
  return <Suspense><LeadPage /></Suspense>;
}
