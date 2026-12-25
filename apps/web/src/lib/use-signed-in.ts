'use client';

import { useEffect, useState } from 'react';

/**
 * True when this browser has a live portal session. Reads the small
 * "signedIn" flag the API sets next to the (httpOnly) refresh cookie, so
 * public pages can show "My portal" without starting a session themselves.
 */
export function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    setSignedIn(/(?:^|;\s*)signedIn=1(?:;|$)/.test(document.cookie));
  }, []);
  return signedIn;
}
