import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacyverklaring | RoadXplorer',
  description: 'Privacyverklaring voor RoadXplorer - hoe we omgaan met uw persoonlijke gegevens.',
};

export default function PrivacyPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8">Privacyverklaring</h1>
      <p className="mb-6 text-muted-foreground">
        Laatst bijgewerkt: 15 december 2026
      </p>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">1. Wie zijn wij?</h2>
        <p>RoadXplorer is een platform voor camperreisplanning. Verwerkingsverantwoordelijke is de entiteit achter de domeinnaam <code>roadxplorer.com</code>. Contact: <a href="mailto:privacy@roadxplorer.com" className="underline">privacy@roadxplorer.com</a>.</p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">2. Welke gegevens verwerken wij?</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li><strong>Reisprofiel:</strong> bestemming, vertrek-/aankomstlocatie, data, aantal reizigers (volwassenen/kinderen), huisdieren, voertuiggegevens, budgetniveau, interesses, ervaring, ritme.</li>
          <li><strong>Accountgegevens:</strong> e-mailadres, naam (via Supabase Auth), eventueel betaalgegevens (via Stripe, niet door ons opgeslagen).</li>
          <li><strong>Deelgegevens:</strong> als u een reis deelt, slaan we een gehashte token, betaalstatus en vervaldatum op.</li>
          <li><strong>Bellen tijdens samen plannen (optioneel):</strong> als een reisgenoot belt, verwerken wij via Daily alleen uw weergavenaam en het microfoongeluid tijdens het gesprek. Gesprekken worden <strong>niet opgenomen</strong> en niet getranscribeerd of bewaard.</li>
          <li><strong>Technische data:</strong> IP-adres, browsergegevens (voor beveiliging/analytics), localStorage voor formulierherstel.</li>
          <li><strong>Vrije teksten:</strong> specifieke wensen, notities, voertuigvoorkeuren — <em>waarschuwing: vul hier geen medische, religieuze of andere bijzondere persoonsgegevens (AVG art. 9) in</em>.</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">3. Doeleinden en rechtsgronden (AVG art. 6)</h2>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-left p-2">Doeleinde</th>
              <th className="text-left p-2">Gegevens</th>
              <th className="text-left p-2">Rechtsgrond</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b"><td className="p-2">Reisplanning genereren (AI)</td><td className="p-2">Reisprofiel (minimaal)</td><td className="p-2">Uitvoering overeenkomst (art. 6.1.b)</td></tr>
            <tr className="border-b"><td className="p-2">Reis opslaan & synchroniseren</td><td className="p-2">Reisprofiel, account</td><td className="p-2">Uitvoering overeenkomst (art. 6.1.b)</td></tr>
            <tr className="border-b"><td className="p-2">Reis delen met medereizigers</td><td className="p-2">Reisprofiel (minimaal), token</td><td className="p-2">Toestemming + uitvoering (art. 6.1.a/b)</td></tr>
            <tr className="border-b"><td className="p-2">Betaling verwerken (delen, verhuur)</td><td className="p-2">E-mail, bedrag</td><td className="p-2">Uitvoering overeenkomst (art. 6.1.b)</td></tr>
            <tr className="border-b"><td className="p-2">Beveiliging, fraudepreventie, rate limiting</td><td className="p-2">IP, user-agent, token-gebruik</td><td className="p-2">Gerechtvaardigd belang (art. 6.1.f)</td></tr>
            <tr className="border-b"><td className="p-2">Verbetering service (geanonimiseerd)</td><td className="p-2">Geaggregeerde statistieken</td><td className="p-2">Gerechtvaardigd belang (art. 6.1.f)</td></tr>
          </tbody>
        </table>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">4. Met wie delen wij gegevens?</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li><strong>Supabase (EU-hosted):</strong> database, auth, opslag — verwerker.</li>
          <li><strong>Google (Gemini API):</strong> AI-reisplanning — verwerker; data uit VS, beschermd via EU-Standaardcontractvoorwaarden / Data Privacy Framework.</li>
          <li><strong>Stripe:</strong> betalingen — verwerker; PCI-DSS gecertificeerd.</li>
          <li><strong>Daily:</strong> belgesprekken tijdens samen plannen (audio via WebRTC) — verwerker; geen opname of transcriptie, audio wordt door Daily niet bewaard.</li>
          <li><strong>OpenStreetMap (Nominatim):</strong> geocoding — geen contract, publiek punt; IP + locatienaam zichtbaar.</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">5. Bewaartermijnen</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li>Reisplannen (ingelogde gebruikers): maximaal 2 jaar na laatste wijziging, daarna automatisch opgeruimd (bij niet-premium).</li>
          <li>Gedeelde reizen (betaald): 30 dagen na aanmaak, daarna automatisch verwijderd.</li>
          <li>Gedeelde reizen (niet-betaald): direct verwijderd na afloop betaling of 24 uur.</li>
          <li>Accountgegevens: zolang account actief is; na verwijdering direct verwijderd (inclusief reizen).</li>
          <li>Logbestanden (beveiliging): 30 dagen.</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">6. Uw rechten (AVG art. 15–22)</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li>Inzage: vraag een kopie van uw data aan via <code>privacy@roadxplorer.com</code> of via de knop "Mijn gegevens verwijderen" in Mijn Account.</li>
          <li>Rectificatie: wijzig onjuiste gegevens in uw profiel of reisplanner.</li>
          <li>Verwijdering ("recht op vergetelheid"): verwijder account + data via Mijn Account → Gegevens verwijderen.</li>
          <li>Beperking / bezwaar / overdraagbaarheid: neem contact op.</li>
          <li>Klacht: u heeft het recht een klacht in te dienen bij de Autoriteit Persoonsgegevens (NL).</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">7. Beveiliging (AVG art. 32)</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li>HTTPS overal, strikte CSP-headers.</li>
          <li>Row Level Security (RLS) in Supabase: gebruikers zien alleen eigen data.</li>
          <li>Deel-tokens: 192-bit cryptografisch, SHA-256 gehashd opgeslagen, 30 dagen geldig, intrekbaar.</li>
          <li>Rate limiting op AI-endpoints (30 req/min per gebruiker).</li>
          <li>Geen service-role keys in client-code.</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">8. AI-transparantie (EU AI Act, art. 50)</h2>
        <p>ReX is een AI-systeem (beperkt risico) dat reisadvies genereert. U weet altijd dat u met een AI praat (branding "ReX"). Geen geautomatiseerde besluitvorming met juridische gevolgen.</p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">9. Cookies & localStorage</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li>Geen tracking/advertising cookies.</li>
          <li><code>localStorage</code> enkel voor formulierherstel (maximaal 30 dagen ongebruikt) en UI-state (sidebar).</li>
          <li>Supabase Auth gebruikt HttpOnly cookies voor sessie.</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">10. Wijzigingen</h2>
        <p>Wijzigingen worden hier gepubliceerd met datum. Bij wezenlijke wijzigingen informeren we actieve gebruikers per e-mail.</p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">Meer informatie</h2>
        <ul className="list-disc pl-6 space-y-1 text-sm text-gray-700">
          <li><a href="/cookieverklaring" className="underline hover:text-teal transition">Cookieverklaring</a></li>
          <li><a href="/algemene-voorwaarden" className="underline hover:text-teal transition">Algemene voorwaarden</a></li>
          <li><a href="/contact" className="underline hover:text-teal transition">Contact</a></li>
        </ul>
      </section>

      <p className="text-sm text-muted-foreground">Vragen? Mail <a href="mailto:privacy@roadxplorer.com" className="underline">privacy@roadxplorer.com</a>.</p>
    </main>
  );
}