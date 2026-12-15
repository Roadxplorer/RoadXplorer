'use client';

import { useEffect } from 'react';

// Vangnet voor onverwachte fouten in een pagina-segment. Zonder dit bestand
// vervangt Next.js bij een fout tijdens soft-navigatie de hele app door de
// standaard global-error-pagina ("This page couldn't load").
//
// Een veelvoorkomende oorzaak is een mislukte chunk-load: een geopende tab
// verwijst na een nieuwe deploy nog naar oude chunk-hashes die niet meer
// bestaan. Een harde reload haalt dan de nieuwe build op — die proberen we
// 1x automatisch (bewaakt via sessionStorage tegen reload-loops).
const CHUNK_RELOAD_KEY = 'rx-chunk-autoreload';
const CHUNK_RELOAD_WINDOW_MS = 60_000;

function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error ?? '');
  return /chunk|dynamically imported|failed to load.*\.js|loading.*\.js/i.test(message);
}

export default function ErrorBoundary({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const chunkError = isChunkLoadError(error);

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
      // sessionStorage niet beschikbaar — de knop hieronder blijft werken.
    }
  }, [chunkError]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <h1 className="text-2xl font-extrabold text-[#0B2735]">Er ging iets mis</h1>
      <p className="mt-3 text-sm leading-relaxed text-gray-600">
        {chunkError
          ? 'Deze pagina kon niet volledig worden geladen. Er is mogelijk net een nieuwe versie van de site geplaatst — vernieuw de pagina om verder te gaan.'
          : 'Er is een onverwachte fout opgetreden bij het laden van deze pagina. Probeer het opnieuw of vernieuw de pagina.'}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {!chunkError && (
          <button
            type="button"
            onClick={() => retry()}
            className="rounded-2xl bg-[#0B2735] px-5 py-3 text-sm font-black text-white shadow-md transition hover:bg-[#0B4455] cursor-pointer"
          >
            Opnieuw proberen
          </button>
        )}
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-2xl bg-[#D6A23A] px-5 py-3 text-sm font-black text-[#0B2735] shadow-md transition hover:bg-[#c2902e] cursor-pointer"
        >
          Pagina vernieuwen
        </button>
      </div>
    </div>
  );
}
