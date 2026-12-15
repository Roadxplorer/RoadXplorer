# Plan: ReX-teksten aanpassen aan nieuwe volgorde

## Doel
ReX-reacties in chatwizard updaten zodat ze de nieuwe stapvolgorde (reisstijl + bestemming vóór datums/tempo_budget) weerspiegelen.

## Aanpassingen
1. Na gezelschap: ReX-tekst verwijst naar reisstijl/bestemming i.p.v. datums.
2. Na reisstijl: direct bestemmingskeuze, geen "kies eerst hoe jullie reizen" tussentekst.
3. Na bestemming: verwijzing naar datums.
4. Na datums: verwijzing naar tempo_budget.
5. Na tempo_budget: verwijzing naar voertuig (niet meer bestemming).

## Risico's
- Tekstuele inconsistenties; handmatige controle nodig.

## Validatie
- `npm run build`
- Handmatig doorlopen wizard.
