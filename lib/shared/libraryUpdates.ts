// Keep story data out of browser storage. Only a change token needs to travel
// between tabs or survive the trip from a story back to the cached library.
export const libraryChangeKey = "readopp.library-change";
let fallback = "";

export function libraryRevision() {
  try {
    return localStorage.getItem(libraryChangeKey) ?? fallback;
  } catch {
    return fallback;
  }
}

export function notifyLibrarySaved() {
  fallback = String(Date.now());
  try {
    localStorage.setItem(libraryChangeKey, fallback);
  } catch {
    // Same-tab navigation still sees the in-memory revision.
  }
}
