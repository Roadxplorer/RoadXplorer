import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Algemene voorwaarden | RoadXplorer',
  description: 'Algemene voorwaarden en juridische informatie voor RoadXplorer.',
};

export default function AlgemeneVoorwaardenPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8">Algemene voorwaarden en juridische informatie</h1>

      <p className="mb-8 text-navy font-semibold">
        Laatst bijgewerkt: 2 januari 2027
      </p>

      {/* Inhoudsopgave */}
      <nav className="mb-12 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-bold text-navy mb-3 uppercase tracking-wider">Inhoudsopgave</h2>
        <ol className="list-decimal pl-5 space-y-1 text-sm text-gray-700">
          <li><a href="#bedrijfsgegevens" className="hover:text-teal transition">1. Bedrijfsgegevens</a></li>
          <li><a href="#begrippen" className="hover:text-teal transition">2. Begrippen en toepasselijkheid</a></li>
          <li><a href="#onze-dienst" className="hover:text-teal transition">3. Onze dienst</a></li>
          <li><a href="#boekingen" className="hover:text-teal transition">4. Boekingen, aankopen en verhuur via partners</a></li>
          <li><a href="#prijzen" className="hover:text-teal transition">5. Prijzen, betaling en beschikbaarheid</a></li>
          <li><a href="#wijzigen" className="hover:text-teal transition">6. Wijzigen, annuleren en herroepen</a></li>
          <li><a href="#rex" className="hover:text-teal transition">7. ReX en kunstmatige intelligentie</a></li>
          <li><a href="#voertuig" className="hover:text-teal transition">8. Eigen vervoer en verkeersveiligheid</a></li>
          <li><a href="#account" className="hover:text-teal transition">9. Toegang via reiscode en gebruik</a></li>
          <li><a href="#inhoud" className="hover:text-teal transition">10. Inhoud en intellectueel eigendom</a></li>
          <li><a href="#aansprakelijkheid" className="hover:text-teal transition">11. Beschikbaarheid, aansprakelijkheid en overmacht</a></li>
          <li><a href="#privacy" className="hover:text-teal transition">12. Privacy en cookies</a></li>
          <li><a href="#klachten" className="hover:text-teal transition">13. Klachten</a></li>
          <li><a href="#wijzigingen" className="hover:text-teal transition">14. Wijzigingen</a></li>
          <li><a href="#recht" className="hover:text-teal transition">15. Recht en rechter</a></li>
        </ol>
      </nav>

      <section id="bedrijfsgegevens" className="mb-8">
        <h2 className="text-xl font-bold mb-2">1. Bedrijfsgegevens</h2>
        <ul className="list-disc pl-6 space-y-1 text-sm text-gray-700">
          <li><strong>Handelsnaam:</strong> RoadXplorer</li>
          <li><strong>Juridische naam en rechtsvorm:</strong> [bedrijfsnaam], [rechtsvorm]</li>
          <li><strong>Vestigingsadres:</strong> [adres]</li>
          <li><strong>KvK-nummer:</strong> [KvK-nummer]</li>
          <li><strong>Btw-identificatienummer:</strong> [btw-id]</li>
          <li><strong>E-mail:</strong> [e-mailadres]</li>
          <li><strong>Telefoon:</strong> [telefoonnummer]</li>
          <li><strong>Bereikbaarheid:</strong> [dagen en tijden]</li>
        </ul>
      </section>

      <section id="begrippen" className="mb-8">
        <h2 className="text-xl font-bold mb-2">2. Begrippen en toepasselijkheid</h2>
        <p className="text-sm text-gray-700 mb-2">
          Gebruiker: iedereen die de website of ReX gebruikt. Consument: een gebruiker die niet voor beroep of bedrijf handelt. Partner: een derde die producten of diensten aanbiedt, verkoopt, verhuurt of uitvoert. Reiscode: de persoonlijke toegangscode waarmee een reisplanning wordt opgeslagen en geopend; er zijn geen accounts of wachtwoorden. Herstelkanaal: een optioneel, vooraf per e-mail bevestigd adres waarmee een kwijtgeraakte reiscode kan worden hersteld.
        </p>
        <p className="text-sm text-gray-700">
          Deze voorwaarden gelden voor elk gebruik van de website, de reisplanner en onze diensten. Je kunt ze opslaan en afdrukken. Is een bepaling ongeldig, dan blijven de overige gelden.
        </p>
      </section>

      <section id="onze-dienst" className="mb-8">
        <h2 className="text-xl font-bold mb-2">3. Onze dienst</h2>
        <p className="text-sm text-gray-700 mb-2">
          RoadXplorer is een digitaal platform voor het ontdekken, plannen en boeken van roadtrips. Onze AI-assistent ReX maakt routevoorstellen op basis van onder meer bestemming, reisduur, reisgezelschap, vervoermiddel, budget en interesses.
        </p>
        <p className="text-sm text-gray-700">
          Bij de lancering richten wij ons op reizen met eigen vervoer. Wij verhuren in deze fase zelf geen campers, caravans of auto&#39;s en zijn geen vervoerder of campingexploitant.
        </p>
      </section>

      <section id="boekingen" className="mb-8">
        <h2 className="text-xl font-bold mb-2">4. Boekingen, aankopen en verhuur via partners</h2>
        <p className="text-sm text-gray-700 mb-2">
          Accommodaties, activiteiten en andere reisdiensten kunnen via technische koppelingen (API&#39;s) van partners worden aangeboden. Bij iedere aankoop of boeking, en in de toekomst bij verhuur, sluit je de overeenkomst rechtstreeks met de partner. RoadXplorer is daarbij geen verkoper of verhuurder.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          Vóór het bevestigen tonen wij:
        </p>
        <ul className="list-disc pl-6 space-y-1 text-sm text-gray-700">
          <li>wie de aanbieder en contractspartij is;</li>
          <li>de prijs en bijkomende kosten;</li>
          <li>de voorwaarden voor betalen, wijzigen en annuleren;</li>
          <li>wanneer de reservering definitief is.</li>
        </ul>
        <p className="text-sm text-gray-700 mb-2">
          Op de overeenkomst gelden de voorwaarden van de partner. Die is verantwoordelijk voor aanbod, levering, betaling, annulering, garantie, schade en klachten. [Wij ontvangen wel/geen vergoeding van partners.]
        </p>
        <p className="text-sm text-gray-700">
          Het combineren van reisdiensten kan onder omstandigheden een pakketreis of gekoppeld reisarrangement zijn. Dan verstrekken wij de wettelijk vereiste informatie en bescherming.
        </p>
      </section>

      <section id="prijzen" className="mb-8">
        <h2 className="text-xl font-bold mb-2">5. Prijzen, betaling en beschikbaarheid</h2>
        <p className="text-sm text-gray-700 mb-2">
          Prijzen van onze eigen diensten staan op de pagina Prijzen, inclusief btw. [Betaling, looptijd en opzegging.] Wij streven naar actuele prijzen en beschikbaarheid. Een routevoorstel of gekozen accommodatie is nog geen reservering. Een boeking is pas definitief na bevestiging volgens het boekingsproces.
        </p>
      </section>

      <section id="wijzigen" className="mb-8">
        <h2 className="text-xl font-bold mb-2">6. Wijzigen, annuleren en herroepen</h2>
        <p className="text-sm text-gray-700 mb-2">
          Wat mogelijk is hangt af van de boekingsvoorwaarden en je wettelijke rechten. Bij elke partnerboeking staat bij wie je terechtkunt voor wijzigingen, annuleringen, klachten en terugbetalingen.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          Niet voor iedere reisdienst geldt een herroepingsrecht van 14 dagen. Waar het wel geldt, informeren wij je en bieden wij de wettelijk vereiste manier om het uit te oefenen. [Regeling bij directe levering van digitale diensten.]
        </p>
      </section>

      <section id="rex" className="mb-8">
        <h2 className="text-xl font-bold mb-2">7. ReX en kunstmatige intelligentie</h2>
        <p className="text-sm text-gray-700">
          ReX is een hulpmiddel. Routes, aanbevelingen en reistijden kunnen onjuist, onvolledig of verouderd zijn, passen niet altijd bij ieder voertuig en zijn geen veiligheidsadvies. Ook gegevens van derden, zoals kaarten, campings, tol en veerboten, kunnen wij niet garanderen. Links naar andere websites vallen onder hun eigen voorwaarden.
        </p>
      </section>

      <section id="voertuig" className="mb-8">
        <h2 className="text-xl font-bold mb-2">8. Eigen vervoer en verkeersveiligheid</h2>
        <p className="text-sm text-gray-700 mb-2">
          Je bent zelf verantwoordelijk voor het gebruik, de technische staat, verzekering en toelating van je voertuig. Controleer vóór en tijdens de reis hoogte-, breedte- en gewichtsbeperkingen, verkeersregels, milieuzones, afsluitingen, weer, veerdiensten, openingstijden, reisdocumenten en waar je mag overnachten. Verkeersborden, lokale voorschriften en aanwijzingen van autoriteiten gaan altijd voor. Bedien de website niet tijdens het rijden.
        </p>
      </section>

      <section id="account" className="mb-8">
        <h2 className="text-xl font-bold mb-2">9. Toegang via reiscode, herstel en gebruik</h2>
        <p className="text-sm text-gray-700 mb-2">
          RoadXplorer gebruikt geen accounts of wachtwoorden. Toegang tot een opgeslagen reis verloopt via de reiscode. De reiscode is een persoonlijke toegangssleutel: je bent zelf verantwoordelijk voor het geheimhouden en veilig bewaren daarvan. Iedereen die over de reiscode beschikt, kan de reis inzien en wijzigen; deel de code dus alleen met personen die je vertrouwt.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          Herstel van een kwijtgeraakte reiscode is optioneel en alleen mogelijk als je vooraf een e-mailadres aan de reis hebt gekoppeld en dat adres via een verificatielink hebt bevestigd. Herstel verloopt via een kort geldige, eenmalige link die naar dat bevestigde e-mailadres wordt gestuurd. Er is geen handmatig herstel via support. Zonder bevestigd herstelkanaal, of als je ook geen toegang meer hebt tot dat e-mailaccount, kunnen wij een verloren reiscode niet herstellen. Je bent verantwoordelijk voor de beveiliging van je e-mailaccount.
        </p>
        <p className="text-sm text-gray-700">
          Voor betaalde diensten moet je 18 jaar zijn of toestemming hebben van je ouder of voogd. Geef juiste gegevens en meld misbruik direct. Niet toegestaan zijn inbreken, verstoren, geautomatiseerd gegevens verzamelen, onze dienst kopiëren of doorverkopen en onrechtmatige inhoud plaatsen. Wij mogen dan inhoud verwijderen of toegang beperken. We melden de reden en je kunt bezwaar maken.
        </p>
      </section>

      <section id="inhoud" className="mb-8">
        <h2 className="text-xl font-bold mb-2">10. Inhoud en intellectueel eigendom</h2>
        <p className="text-sm text-gray-700 mb-2">
          Website, software, teksten, vormgeving en merk zijn van ons of onze licentiegevers. Materiaal van partners blijft van hen. Reisplannen mag je voor privégebruik opslaan en delen. Commercieel hergebruik mag alleen met onze toestemming, behalve waar de wet het toestaat.
        </p>
        <p className="text-sm text-gray-700">
          Wat jij plaatst blijft van jou. Je staat ervoor in dat je het mag delen en geeft ons toestemming het te gebruiken voor zover nodig voor de dienst.
        </p>
      </section>

      <section id="aansprakelijkheid" className="mb-8">
        <h2 className="text-xl font-bold mb-2">11. Beschikbaarheid, aansprakelijkheid en overmacht</h2>
        <p className="text-sm text-gray-700 mb-2">
          Wij streven naar een veilig en goed werkend platform, maar garanderen geen foutloze of ononderbroken werking. Wij mogen onderhoud uitvoeren en functies aanpassen, met behoud van je wettelijke rechten.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          Wij zijn verantwoordelijk voor de zorgvuldigheid van onze eigen dienst. Bij een toerekenbare tekortkoming is onze aansprakelijkheid beperkt tot directe schade, tot maximaal wat je ons in de 12 maanden daarvoor betaalde, met een minimum van € [bedrag]. Wij zijn niet aansprakelijk voor schade door partners of door onjuist gebruik. Deze beperkingen gelden niet bij opzet of bewuste roekeloosheid, bij letsel of overlijden, of waar de wet beperking verbiedt.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          Wij zijn niet aansprakelijk bij overmacht, zoals storingen bij leveranciers, netwerkuitval, cyberaanvallen ondanks passende beveiliging, natuurgeweld of overheidsmaatregelen. Je recht op ontbinding en terugbetaling blijft bestaan.
        </p>
        <p className="text-sm text-gray-700">
          Herstel van een reiscode is een optionele service die wij naar beste inspanning bieden. Wij garanderen niet dat herstel altijd mogelijk is. Voor zover wettelijk toegestaan zijn wij niet aansprakelijk voor verlies van toegang doordat je de reiscode verliest of deelt, doordat een e-mailadres niet of onjuist is bevestigd, doordat je geen toegang meer hebt tot je e-mailaccount, door storingen of vertraging bij e-mailverzending, of doordat een reis is verlopen of verwijderd. Ook niet-aangevraagde of onderschepte magic links vallen onder jouw verantwoordelijkheid voor de beveiliging van je e-mailaccount. Deze beperkingen gelden niet bij opzet of bewuste roekeloosheid, bij letsel of overlijden, of waar de wet een beperking verbiedt.
        </p>
      </section>

      <section id="privacy" className="mb-8">
        <h2 className="text-xl font-bold mb-2">12. Privacy en cookies</h2>
        <p className="text-sm text-gray-700 mb-2">
          Wij verwerken persoonsgegevens voor zover nodig voor het platform, je reiswensen, communicatie en boekingen. Voor herstel bewaren wij alleen een hash van je e-mailadres en de verificatiestatus, niet je e-mailadres in platte tekst. Delen met partners of dienstverleners gebeurt op een wettelijke grondslag. Zie de <a href="/privacyverklaring" className="underline hover:text-teal transition">privacyverklaring</a>.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          Wij kunnen cookies gebruiken voor werking, beveiliging en verbetering. Waar toestemming nodig is, vragen wij die vooraf. Je kunt je keuze wijzigen via de cookie-instellingen. Zie de [cookieverklaring].
        </p>
      </section>

      <section id="klachten" className="mb-8">
        <h2 className="text-xl font-bold mb-2">13. Klachten</h2>
        <p className="text-sm text-gray-700">
          Stuur vragen of klachten over RoadXplorer naar [e-mailadres]. Wij reageren binnen [aantal] dagen. Gaat het om een boeking of betaling bij een partner, dan kun je ook bij die partner terecht.
        </p>
      </section>

      <section id="wijzigingen" className="mb-8">
        <h2 className="text-xl font-bold mb-2">14. Wijzigingen</h2>
        <p className="text-sm text-gray-700">
          Wij kondigen wijzigingen minstens 30 dagen vooraf aan. Benadeelt een wijziging je, dan kun je kosteloos opzeggen.
        </p>
      </section>

      <section id="recht" className="mb-8">
        <h2 className="text-xl font-bold mb-2">15. Recht en rechter</h2>
        <p className="text-sm text-gray-700">
          Nederlands recht is van toepassing. Consumenten behouden de dwingende bescherming van hun woonland. Geschillen gaan naar de volgens de wet bevoegde rechter.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">Meer informatie</h2>
        <ul className="list-disc pl-6 space-y-1 text-sm text-gray-700">
          <li><a href="/privacyverklaring" className="underline hover:text-teal transition">Privacyverklaring</a></li>
          <li><a href="/cookieverklaring" className="underline hover:text-teal transition">Cookieverklaring</a></li>
          <li><a href="/contact" className="underline hover:text-teal transition">Contact</a></li>
        </ul>
      </section>
    </main>
  );
}
