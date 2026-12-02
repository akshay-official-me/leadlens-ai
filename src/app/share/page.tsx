import { Suspense } from "react";
import { ShareView } from "@/components/share-view";
export const metadata = { title: "Shared score · LeadLens AI demo", robots: { index: false } };
export default function Page() {
  return <Suspense><ShareView /></Suspense>;
}
