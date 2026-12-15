import { redirect } from 'next/navigation';

export default function MijnAccountRootPage() {
  // Stuur de gebruiker direct door naar het verhuurderdashboard (of reizigersportaal)
  redirect('/mijn-account/verhuurder/mijn-voertuigen');
}