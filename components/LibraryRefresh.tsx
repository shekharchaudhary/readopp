"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { libraryChangeKey, libraryRevision } from "@/lib/shared/libraryUpdates";

// Next can restore the previous page payload on Back, even for dynamic pages.
let lastSeen: string | undefined;

export function LibraryRefresh() {
  const router = useRouter();
  useEffect(() => {
    function check() {
      const current = libraryRevision();
      const changed = lastSeen !== undefined && lastSeen !== current;
      lastSeen = current;
      if (changed) router.refresh();
    }
    function onStorage(event: StorageEvent) {
      if (event.key === libraryChangeKey) check();
    }
    check();
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", check);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", check);
    };
  }, [router]);
  return null;
}
