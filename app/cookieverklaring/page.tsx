import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cookieverklaring | RoadXplorer',
  description: 'Cookieverklaring voor RoadXplorer - welke cookies we gebruiken en hoe je ze kunt beheren.',
};

export default function CookieverklaringPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8">Cookieverklaring RoadXplorer</h1>

      <p className="mb-6 text-navy font-semibold">
        Laatst bijgewerkt: [datum]
      </p>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">1. Wat zijn cookies?</h2>
        <p className="text-sm text-gray-700 mb-2">
          RoadXplorer maakt gebruik van cookies en vergelijkbare technologieën. Cookies zijn kleine tekstbestanden die bij een bezoek aan een website op je apparaat kunnen worden opgeslagen.
        </p>
        <p className="text-sm text-gray-700">
          Cookies kunnen ervoor zorgen dat de website goed functioneert, voorkeuren worden onthouden en inzicht wordt verkregen in het gebruik van de website.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">2. Welke cookies gebruiken wij?</h2>

        <h3 className="text-base font-semibold text-navy mb-2">Functionele cookies</h3>
        <p className="text-sm text-gray-700 mb-2">
          Functionele cookies zijn noodzakelijk voor de werking en beveiliging van RoadXplorer. Ze kunnen bijvoorbeeld worden gebruikt om je sessie actief te houden, instellingen te onthouden en het boekingsproces goed te laten verlopen.
        </p>
        <p className="text-sm text-gray-700 mb-4">
          Voor strikt noodzakelijke cookies is doorgaans geen voorafgaande toestemming vereist.
        </p>

        <h3 className="text-base font-semibold text-navy mb-2">Analytische cookies</h3>
        <p className="text-sm text-gray-700 mb-2">
          Analytische cookies helpen ons te begrijpen hoe bezoekers RoadXplorer gebruiken, zodat we de website en reisplanner kunnen verbeteren.
        </p>
        <p className="text-sm text-gray-700 mb-4">
          Voor analytische cookies die geen of slechts geringe gevolgen voor je privacy hebben, kan een uitzondering op de toestemmingsplicht gelden. Voor andere analytische cookies vragen wij vooraf toestemming.
        </p>

        <h3 className="text-base font-semibold text-navy mb-2">Marketingcookies</h3>
        <p className="text-sm text-gray-700 mb-2">
          Als RoadXplorer marketing- of trackingcookies gebruikt, kunnen deze helpen om advertenties relevanter te maken of de effectiviteit van campagnes te meten.
        </p>
        <p className="text-sm text-gray-700 mb-4">
          Dergelijke cookies worden alleen geplaatst nadat je daarvoor toestemming hebt gegeven, voor zover die toestemming wettelijk vereist is.
        </p>

        <h3 className="text-base font-semibold text-navy mb-2">Cookies van externe partners</h3>
        <p className="text-sm text-gray-700 mb-2">
          RoadXplorer werkt met externe aanbieders voor accommodaties, activiteiten en andere reisdiensten.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          Wanneer je gebruikmaakt van een geïntegreerde boekingsfunctie of wordt doorgestuurd naar een partner, kan die partner eigen cookies of vergelijkbare technologieën gebruiken.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          Welke partij verantwoordelijk is voor die cookies, hangt af van de gebruikte integratie. Op websites van externe partners kan hun eigen cookie- en privacybeleid gelden.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">3. Cookies en ReX</h2>
        <p className="text-sm text-gray-700 mb-2">
          ReX is onze AI-reisassistent voor persoonlijke roadtripplanning.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          Voor het functioneren van ReX kunnen technische sessiegegevens en gebruikersvoorkeuren worden verwerkt. Of hiervoor cookies of andere lokale opslagtechnieken worden gebruikt, hangt af van de technische inrichting.
        </p>
        <p className="text-sm text-gray-700">
          Meer informatie over de verwerking van persoonsgegevens, waaronder reisvoorkeuren en ingevoerde gegevens, vind je in onze privacyverklaring.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">4. Overzicht van gebruikte cookies</h2>
        <p className="text-sm text-gray-700 mb-4">
          Vul onderstaande gegevens in op basis van de cookies en vergelijkbare technologieën die daadwerkelijk op RoadXplorer worden gebruikt.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-300">
                <th className="text-left p-2 border-b border-gray-300">Naam</th>
                <th className="text-left p-2 border-b border-gray-300">Aanbieder</th>
                <th className="text-left p-2 border-b border-gray-300">Doel</th>
                <th className="text-left p-2 border-b border-gray-300">Bewaartermijn</th>
                <th className="text-left p-2 border-b border-gray-300">Toestemming</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-gray-200">
                <td className="p-2">[Cookienaam]</td>
                <td className="p-2">[Aanbieder]</td>
                <td className="p-2">[Doel]</td>
                <td className="p-2">[Termijn]</td>
                <td className="p-2">[Ja/Nee]</td>
              </tr>
              <tr className="border-b border-gray-200">
                <td className="p-2">[Cookienaam]</td>
                <td className="p-2">[Aanbieder]</td>
                <td className="p-2">[Doel]</td>
                <td className="p-2">[Termijn]</td>
                <td className="p-2">[Ja/Nee]</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">5. Cookies accepteren, weigeren of aanpassen</h2>
        <p className="text-sm text-gray-700 mb-2">
          Bij je eerste bezoek aan RoadXplorer kun je een keuze maken over cookies waarvoor toestemming nodig is.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          Je kunt niet-noodzakelijke cookies accepteren of weigeren en je toestemming later aanpassen of intrekken via [Cookie-instellingen].
        </p>
        <p className="text-sm text-gray-700">
          Het weigeren van niet-noodzakelijke cookies verhindert niet dat je de basisfuncties van de website kunt gebruiken.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">6. Cookies verwijderen via je browser</h2>
        <p className="text-sm text-gray-700 mb-2">
          Je kunt cookies ook verwijderen of blokkeren via de instellingen van je browser.
        </p>
        <p className="text-sm text-gray-700">
          Houd er rekening mee dat het blokkeren van noodzakelijke cookies invloed kan hebben op bepaalde functies, zoals het onthouden van je sessie.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">7. Persoonsgegevens en privacy</h2>
        <p className="text-sm text-gray-700 mb-2">
          Sommige cookies en vergelijkbare technologieën verwerken persoonsgegevens, bijvoorbeeld online identificatoren of informatie over websitegebruik.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          Wanneer persoonsgegevens worden verwerkt, houden wij rekening met de Algemene verordening gegevensbescherming (AVG).
        </p>
        <p className="text-sm text-gray-700">
          In onze privacyverklaring lees je meer over de doeleinden, rechtsgronden, bewaartermijnen en jouw privacyrechten.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">8. Wijzigingen in deze cookieverklaring</h2>
        <p className="text-sm text-gray-700">
          RoadXplorer kan deze cookieverklaring aanpassen wanneer de website, gebruikte technologieën of toepasselijke regelgeving veranderen.
        </p>
        <p className="text-sm text-gray-700">
          De meest recente versie wordt op deze pagina gepubliceerd, met vermelding van de datum waarop deze voor het laatst is bijgewerkt.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">9. Contact</h2>
        <p className="text-sm text-gray-700 mb-2">
          Heb je vragen over ons cookiegebruik of de bescherming van je persoonsgegevens?
        </p>
        <div className="text-sm text-gray-700 space-y-1">
          <p><strong>RoadXplorer</strong></p>
          <p>E-mail: info@roadxplorer.com</p>
          <p>Bedrijfsnaam: RoadXplorer VOF</p>
          <p>Je kunt ook contact opnemen via onze contactpagina.</p>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">Gerelateerde documenten</h2>
        <ul className="list-disc pl-6 space-y-1 text-sm text-gray-700">
          <li><a href="/privacyverklaring" className="underline hover:text-teal transition">Privacyverklaring</a></li>
          <li><a href="/algemene-voorwaarden" className="underline hover:text-teal transition">Algemene voorwaarden</a></li>
          <li><a href="/algemene-voorwaarden" className="underline hover:text-teal transition">Juridische informatie</a></li>
        </ul>
      </section>
    </main>
  );
}
