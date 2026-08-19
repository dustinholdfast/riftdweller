"use client";

import { QUICK_ADD_BAR_OFFSET } from "@/components/builder/QuickAddBar";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";

export function Toaster() {
  return <SonnerToaster mobileOffset={{ bottom: QUICK_ADD_BAR_OFFSET }} />;
}
