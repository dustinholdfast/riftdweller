import type { Metadata } from "next";
import { CollectionShell } from "@/components/collection/CollectionShell";

export const metadata: Metadata = {
  title: "Collection · Riftdweller",
  description: "Local-first Riftbound collection tracker",
};

export default function CollectionPage() {
  return <CollectionShell />;
}
