import { useEffect } from 'react';
import { BRAND } from '../lib/constants';

/**
 * Synchronizes the browser tab title with the active route while keeping
 * sensitive user content out of document metadata.
 */
export function useDocumentTitle(pageTitle?: string): void {
  useEffect(() => {
    document.title = pageTitle
      ? `${pageTitle} | ${BRAND.name}`
      : `${BRAND.name} — ${BRAND.tagline}`;
  }, [pageTitle]);
}
