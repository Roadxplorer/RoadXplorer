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
        Laatst bijgewerkt: 2 januari 2027
      </p>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">1. Wie zijn wij?</h2>
        <p>RoadXplorer is een platform voor camperreisplanning. Verwerkingsverantwoordelijke is de entiteit achter de domeinnaam <code>roadxplorer.com</code>. Contact: <a href="mailto:privacy@roadxplorer.com" className="underline">privacy@roadxplorer.com</a>.</p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">2. Welke gegevens verwerken wij?</h2>
        <p className="mb-3 text-sm text-gray-700">RoadXplorer gebruikt geen accounts, wachtwoorden of logins. Een reis wordt bewaard en geopend met een persoonlijke reiscode (token).</p>
        <ul className="list-disc pl-6 space-y-2">
          <li><strong>Reisprofiel:</strong> bestemming, vertrek-/aankomstlocatie, data, aantal reizigers (volwassenen/kinderen), huisdieren, voertuiggegevens, budgetniveau, interesses, ervaring, ritme.</li>
          <li><strong>Reiscode:</strong> de 8-cijferige toegangscode wordt niet leesbaar in de browser opgeslagen; server-side bewaren wij een cryptografische hash en een versleutelde kopie om de reis te kunnen openen.</li>
          <li><strong>Optioneel herstelkanaal:</strong> als u ervoor kiest een e-mailadres te koppelen voor het herstellen van een kwijtgeraakte reiscode, bewaren wij <strong>alleen een beveiligde hash (HMAC-SHA256)</strong> van uw genormaliseerde e-mailadres, plus het tijdstip waarop u het adres hebt bevestigd. Uw e-mailadres in platte tekst wordt niet in de reisdata opgeslagen.</li>
          <li><strong>Verificatie- en hersteltokens:</strong> kort geldige, eenmalige tokens die alleen gehasht worden opgeslagen.</li>
          <li><strong>Deelgegevens:</strong> als u een reis deelt, slaan wij een gehashte deeltoken, betaalstatus en vervaldatum op.</li>
          <li><strong>Bellen tijdens samen plannen (optioneel):</strong> als een reisgenoot belt, verwerken wij via Daily alleen uw weergavenaam en het microfoongeluid tijdens het gesprek. Gesprekken worden <strong>niet opgenomen</strong> en niet getranscribeerd of bewaard.</li>
          <li><strong>Technische data:</strong> IP-adres, browsergegevens en token-/rate-limitgegevens voor beveiliging en werking; localStorage voor formulierherstel en UI-voorkeuren.</li>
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
            <tr className="border-b"><td className="p-2">Reis opslaan en openen via reiscode</td><td className="p-2">Reisprofiel, reiscodehash, versleutelde code</td><td className="p-2">Uitvoering overeenkomst (art. 6.1.b)</td></tr>
            <tr className="border-b"><td className="p-2">Reiscode herstellen via geverifieerd e-mailadres</td><td className="p-2">E-mailadres-hash, verificatiestatus, eenmalige tokens</td><td className="p-2">Toestemming (art. 6.1.a) — u kiest hier zelf voor</td></tr>
            <tr className="border-b"><td className="p-2">Reis delen met medereizigers</td><td className="p-2">Reisprofiel (minimaal), deeltoken</td><td className="p-2">Toestemming + uitvoering (art. 6.1.a/b)</td></tr>
            <tr className="border-b"><td className="p-2">Beveiliging, fraudepreventie, rate limiting</td><td className="p-2">IP, user-agent, token-gebruik</td><td className="p-2">Gerechtvaardigd belang (art. 6.1.f)</td></tr>
            <tr className="border-b"><td className="p-2">Verbetering service (geanonimiseerd)</td><td className="p-2">Geaggregeerde statistieken</td><td className="p-2">Gerechtvaardigd belang (art. 6.1.f)</td></tr>
          </tbody>
        </table>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">4. Met wie delen wij gegevens?</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li><strong>Cloudflare (Workers, D1, R2 en Durable Objects):</strong> hosting, database, opslag en realtime-verbindingen — verwerker.</li>
          <li><strong>Resend:</strong> e-mailverzending voor verificatie- en herstelberichten en reisbevestigingen — verwerker.</li>
          <li><strong>Google (Gemini API):</strong> AI-reisplanning — verwerker; data uit VS, beschermd via EU-Standaardcontractvoorwaarden / Data Privacy Framework.</li>
          <li><strong>Stripe:</strong> betalingen (indien van toepassing) — verwerker; PCI-DSS gecertificeerd.</li>
          <li><strong>Daily:</strong> belgesprekken tijdens samen plannen (audio via WebRTC) — verwerker; geen opname of transcriptie.</li>
          <li><strong>OpenStreetMap (Nominatim):</strong> geocoding — publiek punt; IP + locatienaam zichtbaar.</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">5. Bewaartermijnen</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li>Persoonlijke reizen: tot de ingestelde vervaldatum (momenteel maximaal 12 maanden na aanmaak), daarna automatisch opgeruimd.</li>
          <li>Gedeelde reizen (betaald): 30 dagen na aanmaak, daarna automatisch verwijderd.</li>
          <li>Gedeelde reizen (niet-betaald): direct verwijderd na afloop betaling of na 24 uur.</li>
          <li>Herstelkanaal (e-mailhash en verificatiestatus): zolang de gekoppelde reis actief is; bij verwijdering of verlopen van de reis wordt dit mee verwijderd.</li>
          <li>Verificatietokens: maximaal 24 uur. Hersteltokens: maximaal 20 minuten. Beide zijn eenmalig en worden na gebruik gewist.</li>
          <li>Logbestanden (beveiliging): 30 dagen, zonder ruwe e-mailadressen, reiscodes of tokens.</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">6. Uw rechten (AVG art. 15–22)</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li>Inzage: vraag een kopie van uw data aan via <code>privacy@roadxplorer.com</code>. Om te voorkomen dat wij gegevens aan de verkeerde persoon geven, kunnen wij vragen om aannemelijk te maken dat u toegang heeft tot de betreffende reis (bijv. via de reiscode of het bevestigde herstel-e-mailadres).</li>
          <li>Rectificatie: wijzig onjuiste gegevens in de reisplanner.</li>
          <li>Verwijdering: verwijder een reis via de reisplanner of vraag verwijdering aan via <code>privacy@roadxplorer.com</code>. Zonder reiscode of geverifieerd herstelkanaal kunnen wij niet altijd vaststellen welke reis bij u hoort.</li>
          <li>Beperking / bezwaar / overdraagbaarheid: neem contact op via <code>privacy@roadxplorer.com</code>.</li>
          <li>Toestemming intrekken: u kunt een gekoppeld herstelkanaal verwijderen of een nieuwe e-mailkoppeling laten vervallen; neem hiervoor contact op via <code>privacy@roadxplorer.com</code>.</li>
          <li>Klacht: u heeft het recht een klacht in te dienen bij de Autoriteit Persoonsgegevens (NL).</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">7. Beveiliging (AVG art. 32)</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li>HTTPS overal, strikte CSP-headers en server-side opslag van geheimen.</li>
          <li>Reiscodes worden gehasht en versleuteld opgeslagen; deel-tokens zijn cryptografisch en gehasht opgeslagen.</li>
          <li>Herstel-e-mailadressen worden alleen als HMAC-SHA256-hash opgeslagen; verificatie- en hersteltokens zijn kort geldig, eenmalig en gehasht.</li>
          <li>Rate limiting op AI-, herstel- en verificatie-endpoints.</li>
          <li>Geen service-role keys in client-code en geen handmatige supporttoegang tot reiscodes.</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">8. AI-transparantie (EU AI Act, art. 50)</h2>
        <p>ReX is een AI-systeem (beperkt risico) dat reisadvies genereert. U weet altijd dat u met een AI praat (branding &quot;ReX&quot;). ReX kan fouten maken. Geen geautomatiseerde besluitvorming met juridische gevolgen.</p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">9. Cookies &amp; localStorage</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li>Geen tracking- of advertentiecookies en geen login-/sessiecookies voor accounts.</li>
          <li><code>localStorage</code> wordt gebruikt voor formulierherstel, UI-voorkeuren en eventueel een lokale herinnering dat de herstelvraag is weggeklikt. Uw herstel-e-mailadres wordt niet in localStorage bewaard.</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">10. Wijzigingen</h2>
        <p>Wijzigingen worden hier gepubliceerd met datum. Omdat wij geen accounts hebben, kunnen wij u niet per e-mail over wijzigingen informeren; raadpleeg deze pagina bij gebruik van de dienst.</p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">Meer informatie</h2>
        <ul className="list-disc pl-6 space-y-1 text-sm text-gray-700">
          <li><a href="/cookieverklaring" className="underline hover:text-teal transition">Cookieverklaring</a></li>
          <li><a href="/algemene-voorwaarden" className="underline hover:text-teal transition">Algemene voorwaarden</a></li>
          <li><a href="/contact" className="underline hover:text-teal transition">Contact</a></li>
        </ul>
      </section>

    </main>
  );
}
