import { plainName } from "./format";

export interface Place {
  name: string;
  detail: string;
  timeZone: string;
}

interface SearchablePlace extends Place {
  isRegion: boolean;
  words: string[];
  detailWords: string[];
}

const MANAUS = "America/Manaus";
const ACRE = "America/Rio_Branco";
const BRASILIA = "America/Sao_Paulo";

const STATES: [code: string, name: string, timeZone: string, cities: string][] = [
  ["AC", "Acre", ACRE, "Rio Branco, Cruzeiro do Sul, Sena Madureira, Tarauacá, Feijó"],
  ["AL", "Alagoas", "America/Maceio", "Maceió, Arapiraca, Palmeira dos Índios"],
  ["AP", "Amapá", "America/Belem", "Macapá, Santana, Oiapoque"],
  ["BA", "Bahia", "America/Bahia", "Salvador, Feira de Santana, Vitória da Conquista, Camaçari, Itabuna, Ilhéus, Juazeiro, Lauro de Freitas, Porto Seguro, Barreiras"],
  ["CE", "Ceará", "America/Fortaleza", "Fortaleza, Caucaia, Juazeiro do Norte, Maracanaú, Sobral, Crato"],
  ["DF", "Distrito Federal", BRASILIA, "Brasília, Ceilândia, Taguatinga"],
  ["ES", "Espírito Santo", BRASILIA, "Vitória, Vila Velha, Serra, Cariacica, Cachoeiro de Itapemirim, Linhares"],
  ["GO", "Goiás", BRASILIA, "Goiânia, Aparecida de Goiânia, Anápolis, Rio Verde, Luziânia, Caldas Novas"],
  ["MA", "Maranhão", "America/Fortaleza", "São Luís, Imperatriz, São José de Ribamar, Timon, Caxias"],
  ["MT", "Mato Grosso", "America/Cuiaba", "Cuiabá, Várzea Grande, Rondonópolis, Sinop, Sorriso, Cáceres"],
  ["MS", "Mato Grosso do Sul", "America/Campo_Grande", "Campo Grande, Dourados, Três Lagoas, Corumbá, Ponta Porã, Bonito"],
  ["MG", "Minas Gerais", BRASILIA, "Belo Horizonte, Uberlândia, Contagem, Juiz de Fora, Betim, Montes Claros, Uberaba, Governador Valadares, Ipatinga, Divinópolis, Poços de Caldas, Ouro Preto"],
  ["PA", "Pará", "America/Belem", "Belém, Ananindeua, Marabá, Parauapebas, Castanhal"],
  ["PB", "Paraíba", "America/Fortaleza", "João Pessoa, Campina Grande, Patos"],
  ["PR", "Paraná", BRASILIA, "Curitiba, Londrina, Maringá, Ponta Grossa, Cascavel, Foz do Iguaçu, São José dos Pinhais, Guarapuava"],
  ["PI", "Piauí", "America/Fortaleza", "Teresina, Parnaíba, Picos"],
  ["RJ", "Rio de Janeiro", BRASILIA, "Niterói, São Gonçalo, Duque de Caxias, Nova Iguaçu, Petrópolis, Volta Redonda, Campos dos Goytacazes, Macaé, Cabo Frio"],
  ["RN", "Rio Grande do Norte", "America/Fortaleza", "Natal, Mossoró, Parnamirim"],
  ["RS", "Rio Grande do Sul", BRASILIA, "Porto Alegre, Caxias do Sul, Pelotas, Canoas, Santa Maria, Gravataí, Novo Hamburgo, São Leopoldo, Passo Fundo, Gramado"],
  ["RO", "Rondônia", "America/Porto_Velho", "Porto Velho, Ji-Paraná, Ariquemes, Vilhena, Cacoal"],
  ["RR", "Roraima", "America/Boa_Vista", "Boa Vista, Rorainópolis, Pacaraima"],
  ["SC", "Santa Catarina", BRASILIA, "Florianópolis, Joinville, Blumenau, São José, Chapecó, Criciúma, Itajaí, Balneário Camboriú, Lages"],
  ["SP", "São Paulo", BRASILIA, "Guarulhos, Campinas, São Bernardo do Campo, Santo André, Osasco, São José dos Campos, Ribeirão Preto, Sorocaba, Santos, Bauru, São José do Rio Preto, Piracicaba, Jundiaí, Franca, Taubaté, Presidente Prudente, Marília, Araraquara"],
  ["SE", "Sergipe", "America/Maceio", "Aracaju, Nossa Senhora do Socorro, Lagarto, Itabaiana"],
  ["TO", "Tocantins", "America/Araguaina", "Palmas, Araguaína, Gurupi, Porto Nacional"],
];

const SPLIT_STATES: [name: string, detail: string, timeZone: string, aliases: string][] = [
  ["Amazonas, maior parte", "Manaus, Parintins, Itacoatiara, Manacapuru, Coari, Tefé", MANAUS, "AM"],
  ["Amazonas, parte oeste", "Eirunepé, Envira, Ipixuna, Guajará, Atalaia do Norte, Benjamin Constant", "America/Eirunepe", "AM Acre"],
  ["Pernambuco", "Brasil, menos Fernando de Noronha", "America/Recife", "PE"],
  ["Fernando de Noronha", "Ilha de Pernambuco", "America/Noronha", "PE"],
];

const SPLIT_CITIES: [state: string, timeZone: string, cities: string][] = [
  ["Amazonas", MANAUS, "Manaus, Parintins, Itacoatiara, Manacapuru, Coari, Tefé, Humaitá, São Gabriel da Cachoeira"],
  ["Amazonas", "America/Eirunepe", "Eirunepé, Envira, Ipixuna, Guajará, Atalaia do Norte, Benjamin Constant"],
  ["Amazonas, com a hora do Acre", "America/Eirunepe", "Tabatinga, Boca do Acre, Itamarati, Jutaí, Lábrea, Pauini, São Paulo de Olivença"],
  ["Amazonas, com a hora de Manaus", MANAUS, "Tabatinga, Boca do Acre, Itamarati, Jutaí, Lábrea, Pauini, São Paulo de Olivença"],
  ["Mato Grosso, com a hora de Cuiabá", "America/Cuiaba", "Barra do Garças"],
  ["Mato Grosso, com a hora de Brasília", BRASILIA, "Barra do Garças"],
  ["Mato Grosso do Sul, com a hora de Campo Grande", "America/Campo_Grande", "Bataguassu"],
  ["Mato Grosso do Sul, com a hora de Brasília", BRASILIA, "Bataguassu"],
  ["Pará", "America/Santarem", "Santarém, Altamira, Itaituba"],
  ["Pernambuco", "America/Recife", "Recife, Jaboatão dos Guararapes, Olinda, Caruaru, Petrolina, Garanhuns"],
];

const ABROAD: [name: string, timeZone: string, cities: string, aliases?: string][] = [
  ["Portugal, continente e Madeira", "Europe/Lisbon", "Lisboa, Porto, Braga, Coimbra, Faro, Aveiro, Guarda, Funchal"],
  ["Portugal, Açores", "Atlantic/Azores", "Ponta Delgada, Angra do Heroísmo"],
  ["Estados Unidos, leste", "America/New_York", "Nova York, Miami, Orlando, Boston, Atlanta, Washington, Filadélfia, Newark, Tampa", "EUA USA Flórida Massachusetts Nova Jersey Geórgia Connecticut Pensilvânia Carolina Virgínia"],
  ["Estados Unidos, centro", "America/Chicago", "Chicago, Houston, Dallas, Austin, Nova Orleans, Pensacola", "EUA USA Texas Illinois Luisiana Flórida"],
  ["Estados Unidos, montanhas", "America/Denver", "Denver, Salt Lake City, El Paso", "EUA USA Colorado Utah Texas"],
  ["Estados Unidos, Arizona", "America/Phoenix", "Phoenix, Tucson", "EUA USA"],
  ["Estados Unidos, oeste", "America/Los_Angeles", "Los Angeles, São Francisco, San Diego, Las Vegas, Seattle", "EUA USA Califórnia Nevada Washington"],
  ["Estados Unidos, Alasca", "America/Anchorage", "Anchorage", "EUA USA"],
  ["Estados Unidos, Havaí", "Pacific/Honolulu", "Honolulu", "EUA USA"],
  ["Canadá, Ontário e Quebec", "America/Toronto", "Toronto, Montreal, Ottawa, Quebec"],
  ["Canadá, costa oeste", "America/Vancouver", "Vancouver, Victoria"],
  ["Canadá, Alberta", "America/Edmonton", "Calgary, Edmonton"],
  ["Canadá, Manitoba", "America/Winnipeg", "Winnipeg"],
  ["Canadá, Nova Escócia", "America/Halifax", "Halifax"],
  ["México, maior parte", "America/Mexico_City", "Cidade do México, Guadalajara, Monterrey"],
  ["México, Cancún", "America/Cancun", "Cancún, Playa del Carmen"],
  ["México, Tijuana", "America/Tijuana", "Tijuana"],
  ["Argentina", "America/Argentina/Buenos_Aires", "Buenos Aires, Córdoba, Mendoza, Rosário, Bariloche"],
  ["Uruguai", "America/Montevideo", "Montevidéu, Punta del Este"],
  ["Paraguai", "America/Asuncion", "Assunção, Cidade do Leste"],
  ["Bolívia", "America/La_Paz", "La Paz, Santa Cruz de la Sierra, Cochabamba"],
  ["Peru", "America/Lima", "Lima, Cusco"],
  ["Chile, maior parte", "America/Santiago", "Santiago, Valparaíso"],
  ["Chile, Magalhães", "America/Punta_Arenas", "Punta Arenas"],
  ["Colômbia", "America/Bogota", "Bogotá, Medellín, Letícia"],
  ["Equador", "America/Guayaquil", "Quito, Guayaquil"],
  ["Venezuela", "America/Caracas", "Caracas"],
  ["Guiana", "America/Guyana", "Georgetown"],
  ["Suriname", "America/Paramaribo", "Paramaribo"],
  ["Guiana Francesa", "America/Cayenne", "Caiena"],
  ["Panamá", "America/Panama", "Cidade do Panamá"],
  ["Costa Rica", "America/Costa_Rica", "San José"],
  ["Cuba", "America/Havana", "Havana"],
  ["República Dominicana", "America/Santo_Domingo", "Santo Domingo, Punta Cana"],
  ["Haiti", "America/Port-au-Prince", "Porto Príncipe"],
  ["Espanha, continente e Baleares", "Europe/Madrid", "Madri, Barcelona, Valência, Sevilha, Málaga"],
  ["Espanha, Canárias", "Atlantic/Canary", "Tenerife, Las Palmas"],
  ["França", "Europe/Paris", "Paris, Lyon, Marselha"],
  ["Itália", "Europe/Rome", "Roma, Milão, Turim, Nápoles, Florença"],
  ["Alemanha", "Europe/Berlin", "Berlim, Munique, Frankfurt, Hamburgo"],
  ["Reino Unido", "Europe/London", "Londres, Manchester, Edimburgo", "Inglaterra Escócia Gales Irlanda do Norte"],
  ["Irlanda", "Europe/Dublin", "Dublin, Cork, Galway"],
  ["Suíça", "Europe/Zurich", "Zurique, Genebra, Lausanne"],
  ["Bélgica", "Europe/Brussels", "Bruxelas, Antuérpia"],
  ["Holanda", "Europe/Amsterdam", "Amsterdã, Roterdã", "Países Baixos"],
  ["Luxemburgo", "Europe/Luxembourg", ""],
  ["Áustria", "Europe/Vienna", "Viena"],
  ["Polônia", "Europe/Warsaw", "Varsóvia, Cracóvia"],
  ["República Tcheca", "Europe/Prague", "Praga"],
  ["Hungria", "Europe/Budapest", "Budapeste"],
  ["Dinamarca", "Europe/Copenhagen", "Copenhague"],
  ["Suécia", "Europe/Stockholm", "Estocolmo"],
  ["Noruega", "Europe/Oslo", "Oslo"],
  ["Finlândia", "Europe/Helsinki", "Helsinque"],
  ["Grécia", "Europe/Athens", "Atenas"],
  ["Romênia", "Europe/Bucharest", "Bucareste"],
  ["Turquia", "Europe/Istanbul", "Istambul"],
  ["Rússia, Moscou", "Europe/Moscow", "Moscou, São Petersburgo"],
  ["Angola", "Africa/Luanda", "Luanda, Benguela"],
  ["Moçambique", "Africa/Maputo", "Maputo, Beira"],
  ["Cabo Verde", "Atlantic/Cape_Verde", "Praia, Mindelo"],
  ["Guiné-Bissau", "Africa/Bissau", "Bissau"],
  ["São Tomé e Príncipe", "Africa/Sao_Tome", "São Tomé"],
  ["Timor-Leste", "Asia/Dili", "Díli"],
  ["África do Sul", "Africa/Johannesburg", "Joanesburgo, Cidade do Cabo"],
  ["Egito", "Africa/Cairo", "Cairo"],
  ["Marrocos", "Africa/Casablanca", "Casablanca, Marrakech"],
  ["Japão", "Asia/Tokyo", "Tóquio, Osaka, Nagoia, Hamamatsu"],
  ["China", "Asia/Shanghai", "Pequim, Xangai"],
  ["Índia", "Asia/Kolkata", "Nova Délhi, Mumbai"],
  ["Coreia do Sul", "Asia/Seoul", "Seul"],
  ["Singapura", "Asia/Singapore", ""],
  ["Emirados Árabes Unidos", "Asia/Dubai", "Dubai, Abu Dhabi"],
  ["Líbano", "Asia/Beirut", "Beirute"],
  ["Israel", "Asia/Jerusalem", "Jerusalém, Tel Aviv"],
  ["Austrália, Sydney e Melbourne", "Australia/Sydney", "Sydney, Melbourne, Camberra"],
  ["Austrália, Brisbane", "Australia/Brisbane", "Brisbane, Gold Coast"],
  ["Austrália, Adelaide", "Australia/Adelaide", "Adelaide"],
  ["Austrália, Perth", "Australia/Perth", "Perth"],
  ["Nova Zelândia", "Pacific/Auckland", "Auckland, Wellington"],
];

const JOINERS = new Set(["a", "as", "da", "das", "de", "do", "dos", "e", "em", "na", "no", "o", "os"]);

function toWords(text: string) {
  return plainName(text)
    .split(/[^a-z0-9]+/)
    .filter((word) => word && !JOINERS.has(word));
}

const list = (text: string) => text.split(", ").filter(Boolean);

function place(name: string, detail: string, timeZone: string, aliases: string | null = null): SearchablePlace {
  return { name, detail, timeZone, isRegion: aliases !== null, words: toWords(name), detailWords: toWords(`${detail} ${aliases ?? ""}`) };
}

const REGIONS = [
  ...STATES.map(([code, name, timeZone]) => place(name, "Brasil", timeZone, code)),
  ...SPLIT_STATES.map(([name, detail, timeZone, aliases]) => place(name, detail, timeZone, `${aliases} Brasil`)),
].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

const PLACES = [
  ...REGIONS,
  ...ABROAD.map(([name, timeZone, cities, aliases = ""]) =>
    place(name, list(cities).slice(0, 4).join(", "), timeZone, `${cities} ${aliases}`),
  ),
  ...STATES.flatMap(([, state, timeZone, cities]) => list(cities).map((city) => place(city, state, timeZone))),
  ...SPLIT_CITIES.flatMap(([state, timeZone, cities]) => list(cities).map((city) => place(city, state, timeZone))),
  ...ABROAD.flatMap(([country, timeZone, cities]) => list(cities).map((city) => place(city, country, timeZone))),
];

const ONLY_DETAIL = 4;

function rank({ words, detailWords }: SearchablePlace, typed: string[]) {
  const starts = (candidates: string[]) => typed.every((word) => candidates.some((other) => other.startsWith(word)));
  if (typed.length === words.length && typed.every((word, index) => word === words[index])) return 0;
  if (typed.length === 1 && typed[0]!.length === 2 && detailWords.includes(typed[0]!)) return 1;
  if (typed.every((word, index) => words[index]?.startsWith(word))) return 2;
  if (starts(words)) return 3;
  return starts([...words, ...detailWords]) ? ONLY_DETAIL : null;
}

export function searchPlaces(text: string): Place[] {
  const typed = toWords(text);
  if (typed.join("").length < 2) return [];
  const found = PLACES.flatMap((option) => {
    const position = rank(option, typed);
    return position === null ? [] : [{ option, position }];
  });
  const hasRegion = found.some(({ option, position }) => option.isRegion && position < ONLY_DETAIL);
  return found
    .filter(({ option, position }) => option.isRegion || !hasRegion || position < ONLY_DETAIL)
    .sort((a, b) => a.position - b.position)
    .map(({ option: { name, detail, timeZone } }) => ({ name, detail, timeZone }));
}

export const PLACE_TIME_ZONES = [...new Set(PLACES.map(({ timeZone }) => timeZone))];
