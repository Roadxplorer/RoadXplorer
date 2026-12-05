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

// Cache voor plaats-/landmark-foto's (per locatienaam), zodat elke locatie
// maar één keer wordt opgezocht. Gebruikt voor dag- en highlight-afbeeldingen.
const PLAATS_FOTO_CACHE = new Map<string, string | null>();

export async function fetchPlaceImage(place: string): Promise<string | null> {
  const naam = (place || '').trim();
  if (naam.length < 2) return null;

  const key = naam.toLowerCase();
  if (PLAATS_FOTO_CACHE.has(key)) return PLAATS_FOTO_CACHE.get(key)!;

  const query = LANDMARK_BY_DESTINATION[naam] || naam;

  for (const lang of ['en', 'nl']) {
    try {
      const response = await fetch(
        `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`
      );
      if (response.ok) {
        const data = await response.json();
        const image = data.originalimage?.source || data.thumbnail?.source;
        if (typeof image === 'string' && image) {
          PLAATS_FOTO_CACHE.set(key, image);
          return image;
        }
      }
    } catch {
      // volgende taal proberen
    }
  }

  PLAATS_FOTO_CACHE.set(key, null);
  return null;
}
