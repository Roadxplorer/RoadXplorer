const LANDMARK_BY_DESTINATION: Record<string, string> = {
  Noorwegen: 'Geirangerfjord',
  Frankrijk: 'Paris',
  Italië: 'Dolomites',
  Spanje: 'Sagrada Família',
  Oostenrijk: 'Hallstatt',
  Duitsland: 'Neuschwanstein Castle',
  Zwitserland: 'Matterhorn',
  Kroatië: 'Dubrovnik',
  Zweden: 'Stockholm',
  Denemarken: 'Copenhagen',
  Portugal: 'Lisbon',
  België: 'Bruges',
  Finland: 'Helsinki',
  IJsland: 'Skógafoss',
  Ierland: 'Cliffs of Moher',
  Polen: 'Kraków',
  Tsjechië: 'Prague',
  Hongarije: 'Budapest',
  Griekenland: 'Santorini',
  Turkije: 'Cappadocia',
  Canada: 'Banff National Park',
  'Verenigde Staten': 'Grand Canyon',
  Brazilië: 'Rio de Janeiro',
  Argentinië: 'Perito Moreno Glacier',
  Chili: 'Torres del Paine',
  Peru: 'Machu Picchu',
  Colombia: 'Cartagena, Colombia',
  Ecuador: 'Galápagos Islands',
  Australië: 'Great Barrier Reef',
  'Nieuw-Zeeland': 'Milford Sound',
  'Zuid-Afrika': 'Cape Town',
  Namibië: 'Sossusvlei',
  Marokko: 'Marrakesh',
  Egypte: 'Pyramids of Giza',
  Kenia: 'Maasai Mara',
  Tanzania: 'Serengeti',
  Botswana: 'Okavango Delta',
  Malawi: 'Lake Malawi',
  Thailand: 'Bangkok',
  Japan: 'Mount Fuji',
  India: 'Taj Mahal',
  Vietnam: 'Ha Long Bay',
  Indonesië: 'Bali',
  Maleisië: 'Petronas Towers',
  'Sri Lanka': 'Sigiriya',
  Nepal: 'Mount Everest',
};

export async function fetchDestinationImage(destination: string): Promise<string | null> {
  const query = LANDMARK_BY_DESTINATION[destination] || destination;

  try {
    const response = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`
    );
    if (!response.ok) return null;

    const data = await response.json();
    const image = data.originalimage?.source || data.thumbnail?.source;
    return typeof image === 'string' ? image : null;
  } catch {
    return null;
  }
}
