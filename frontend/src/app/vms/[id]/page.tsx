import { Suspense } from "react";
import { notFound } from "next/navigation";
import VMDetailClient from "./detail-client";
import { LoadingState } from "@/components/ui/States";
import { mockVMs } from "@/lib/mock-data";

export function generateStaticParams() {
  return mockVMs.map((vm) => ({ id: vm.id }));
}

export default async function VMDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // Pre-render known VMs statically; unknown IDs fall back to client fetch + not-found.
  if (!mockVMs.some((vm) => vm.id === id)) {
    notFound();
  }

  return (
    <Suspense fallback={<LoadingState text="Loading virtual machine..." />}>
      <VMDetailClient />
    </Suspense>
  );
}
