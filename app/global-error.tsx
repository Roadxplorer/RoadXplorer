'use client';

import { useEffect, type CSSProperties } from 'react';

// Laatste vangnet: vervangt de root-layout als die zelf crasht (of als een
// navigatiefout niet door app/error.tsx wordt opgevangen). Moet eigen
// <html>/<body> renderen en kan niet op globale styles vertrouwen.
// Zelfde chunk-load-herstel als in app/error.tsx: na een deploy verwijst een
// geopende tab naar oude chunk-hashes; een harde reload (max 1x per minuut
// automatisch) haalt de nieuwe build op.
const CHUNK_RELOAD_KEY = 'rx-chunk-autoreload';
const CHUNK_RELOAD_WINDOW_MS = 60_000;

function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error ?? '');
  return /chunk|dynamically imported|failed to load.*\.js|loading.*\.js/i.test(message);
}

const styles: Record<string, CSSProperties> = {
  body: {
    margin: 0,
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0B2735',
    color: '#FFFFFF',
    fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    padding: '24px',
    boxSizing: 'border-box',
  },
  card: { maxWidth: '420px', textAlign: 'center' },
  title: { fontSize: '24px', fontWeight: 800, margin: '16px 0 8px' },
  text: { fontSize: '14px', lineHeight: 1.6, color: '#B9CDD6', margin: 0 },
  buttons: { display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '24px', flexWrap: 'wrap' },
  primary: {
    backgroundColor: '#D6A23A', color: '#0B2735', border: 'none', borderRadius: '12px',
    padding: '12px 20px', fontSize: '14px', fontWeight: 800, cursor: 'pointer',
  },
  secondary: {
    backgroundColor: 'transparent', color: '#FFFFFF', border: '1px solid #35576B',
    borderRadius: '12px', padding: '12px 20px', fontSize: '14px', fontWeight: 700, cursor: 'pointer',
  },
  digest: { marginTop: '16px', fontSize: '11px', color: '#6E8A99' },
};

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const chunkError = isChunkLoadError(error);
  const digest = error instanceof Error && 'digest' in error
    ? String((error as { digest?: unknown }).digest ?? '')
    : '';

  useEffect(() => {
    console.error(error);
  }, [error]);

  useEffect(() => {
    if (!chunkError) return;
    try {
      const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
      if (Date.now() - last > CHUNK_RELOAD_WINDOW_MS) {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
        window.location.reload();
      }
    } catch {
      // sessionStorage niet beschikbaar — de knoppen hieronder blijven werken.
    }
  }, [chunkError]);

  return (
    <html lang="nl">
      <head>
        <title>Pagina laden mislukt · RoadXplorer</title>
      </head>
      <body style={styles.body}>
        <div style={styles.card}>
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#D6A23A"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ margin: '0 auto' }}
          >
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
          <h1 style={styles.title}>Deze pagina kon niet geladen worden</h1>
          <p style={styles.text}>
            {chunkError
              ? 'Er is mogelijk net een nieuwe versie van de site geplaatst. Vernieuw de pagina om verder te gaan.'
              : 'Er is een onverwachte fout opgetreden. Vernieuw de pagina of ga terug.'}
          </p>
          <div style={styles.buttons}>
            {!chunkError && (
              <button type="button" onClick={() => retry()} style={styles.primary}>
                Opnieuw proberen
              </button>
            )}
            <button type="button" onClick={() => window.location.reload()} style={styles.primary}>
              Pagina vernieuwen
            </button>
            <button
              type="button"
              style={styles.secondary}
              onClick={() => {
                if (window.history.length > 1) window.history.back();
                else window.location.href = '/';
              }}
            >
              Terug
            </button>
          </div>
          {digest && <p style={styles.digest}>Foutcode: {digest}</p>}
        </div>
      </body>
    </html>
  );
}
