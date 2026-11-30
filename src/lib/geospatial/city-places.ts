import type { GraphNode } from "@/lib/types/raahi";

export interface CityPlace {
  placeId: string;
  city: "bengaluru" | "mumbai";
  name: string;
  zone: string;
  category:
    | "metro"
    | "rail"
    | "hospital"
    | "campus"
    | "commercial"
    | "civic"
    | "park"
    | "tech_hub"
    | "airport"
    | "residential";
  coordinates: [number, number]; // [lng, lat]
  aliases: string[];
  accessibilityNote: string;
  linkedGraphNodeId?: string;
}

export const METRO_BBOX = {
  bengaluru: {
    minLng: 77.38,
    minLat: 12.75,
    maxLng: 77.86,
    maxLat: 13.24,
    center: [77.5946, 12.9716] as [number, number],
    zoom: 11.4,
    label: "Bengaluru Metropolitan Region",
  },
  mumbai: {
    minLng: 72.74,
    minLat: 18.88,
    maxLng: 73.12,
    maxLat: 19.34,
    center: [72.8777, 19.076] as [number, number],
    zoom: 11.2,
    label: "Mumbai Metropolitan Region",
  },
};

export const CITYWIDE_PLACES: CityPlace[] = [
  // ============================================================================
  // BENGALURU — NORTH, SOUTH, EAST, WEST, CENTRAL & AIRPORT
  // ============================================================================
  {
    placeId: "place-blr-majestic",
    city: "bengaluru",
    name: "KSR Bengaluru / Majestic Metro & Bus Terminus",
    zone: "Central Bengaluru",
    category: "rail",
    coordinates: [77.5713, 12.9767],
    aliases: ["majestic", "ksr", "kempegowda bus", "bangalore railway", "city station"],
    accessibilityNote:
      "Namma Metro interchange elevators connect Green & Purple lines with step-free platform access; BMTC subways require lift verification.",
    linkedGraphNodeId: "blr-majestic",
  },
  {
    placeId: "place-blr-vidhana",
    city: "bengaluru",
    name: "Vidhana Soudha & High Court",
    zone: "Central Bengaluru",
    category: "civic",
    coordinates: [77.5912, 12.9796],
    aliases: ["vidhana soudha", "high court", "ambedkar veedhi"],
    accessibilityNote:
      "Dr. B.R. Ambedkar Veedhi Metro station provides elevator exit; Queen's Circle rotary crossing still requires zebra/curb audit.",
    linkedGraphNodeId: "blr-vidhana",
  },
  {
    placeId: "place-blr-cubbon",
    city: "bengaluru",
    name: "Cubbon Park Metro & Bal Bhavan Gate",
    zone: "Central Bengaluru",
    category: "park",
    coordinates: [77.5952, 12.9808],
    aliases: ["cubbon", "cubbon park", "bal bhavan", "chinnaswamy"],
    accessibilityNote:
      "Verified step-free Metro elevator to vehicle-free Cubbon Park internal avenues and TenderSURE approach toward Church Street.",
    linkedGraphNodeId: "blr-cubbon-metro",
  },
  {
    placeId: "place-blr-church-street",
    city: "bengaluru",
    name: "Church Street TenderSURE Promenade",
    zone: "CBD · Bengaluru",
    category: "commercial",
    coordinates: [77.6042, 12.9752],
    aliases: ["church street", "blossom book house", "rest house crescent"],
    accessibilityNote:
      "3.0m wide level granite cobblestone carriageway with flush kerbs and continuous tactile warning pavers.",
    linkedGraphNodeId: "blr-church-east",
  },
  {
    placeId: "place-blr-mg-road",
    city: "bengaluru",
    name: "MG Road Metro & Boulevard",
    zone: "CBD · Bengaluru",
    category: "metro",
    coordinates: [77.6066, 12.9756],
    aliases: ["mg road", "mahatma gandhi road", "anil kumble circle", "trinity circle"],
    accessibilityNote:
      "Purple Line elevated Metro has working lifts to MG Road TenderSURE promenade and Church Street junction.",
    linkedGraphNodeId: "blr-church-east",
  },
  {
    placeId: "place-blr-brigade",
    city: "bengaluru",
    name: "Brigade Road & Opera Junction",
    zone: "CBD · Bengaluru",
    category: "commercial",
    coordinates: [77.6074, 12.9718],
    aliases: ["brigade road", "brigade", "residency road", "richmond road"],
    accessibilityNote:
      "Level TenderSURE footpath from MG Road junction; avoid old Richmond/Residency pedestrian subways that rely on steep stairs.",
    linkedGraphNodeId: "blr-brigade",
  },
  {
    placeId: "place-blr-st-marthas",
    city: "bengaluru",
    name: "St. Martha's Hospital (Nrupathunga Rd)",
    zone: "Central Bengaluru",
    category: "hospital",
    coordinates: [77.5844, 12.9722],
    aliases: ["st martha", "st. martha", "nrupathunga", "kempfort"],
    accessibilityNote:
      "Accessible hospital entrance off Nrupathunga Rd; HUDCO / Cenotaph Road connecting footpath requires kerb cut caution.",
    linkedGraphNodeId: "blr-st-marthas",
  },
  {
    placeId: "place-blr-victoria",
    city: "bengaluru",
    name: "Victoria Hospital & KR Market",
    zone: "Central / Old City · Bengaluru",
    category: "hospital",
    coordinates: [77.5741, 12.9636],
    aliases: ["victoria hospital", "kr market", "city market", "vanivilas"],
    accessibilityNote:
      "Green Line KR Market Metro has lift access; immediate market footpaths experience heavy vendor encroachment.",
  },
  {
    placeId: "place-blr-lalbagh",
    city: "bengaluru",
    name: "Lalbagh Botanical Garden (Main & Metro Gate)",
    zone: "South-Central · Bengaluru",
    category: "park",
    coordinates: [77.5848, 12.9507],
    aliases: ["lalbagh", "lalbagh metro", "glass house", "siddapura"],
    accessibilityNote:
      "Main West Gate and Lalbagh Metro station connect to wide, paved, tree-lined internal park avenues suitable for wheelchairs.",
  },
  {
    placeId: "place-blr-indiranagar-metro",
    city: "bengaluru",
    name: "Indiranagar Metro & CMH Road",
    zone: "East Bengaluru",
    category: "metro",
    coordinates: [77.6387, 12.9784],
    aliases: ["indiranagar metro", "cmh road", "chinmaya mission hospital"],
    accessibilityNote:
      "Purple Line station with elevators to CMH Rd; take 12th Main interior paths to bypass parked vehicles on 100ft Rd.",
    linkedGraphNodeId: "blr-indiranagar-metro",
  },
  {
    placeId: "place-blr-indiranagar-100ft",
    city: "bengaluru",
    name: "Indiranagar 100ft Road & 12th Main",
    zone: "East Bengaluru",
    category: "commercial",
    coordinates: [77.6412, 12.9719],
    aliases: ["indiranagar", "100ft road", "100 feet road", "12th main"],
    accessibilityNote:
      "12th Main offers wide residential pavements; parts of 100ft Rd require caution around utility transformers narrowing passage.",
    linkedGraphNodeId: "blr-indiranagar-100ft",
  },
  {
    placeId: "place-blr-ulsoor",
    city: "bengaluru",
    name: "Halasuru / Ulsoor Lake Promenade",
    zone: "East Bengaluru",
    category: "park",
    coordinates: [77.6202, 12.9822],
    aliases: ["ulsoor", "halasuru", "ulsoor lake", "kensington road"],
    accessibilityNote:
      "Lakeside walking track on Kensington Rd is flat paved stone; Halasuru Metro connects via Dickenson Rd footpath.",
  },
  {
    placeId: "place-blr-manipal-hal",
    city: "bengaluru",
    name: "Manipal Hospital (HAL Old Airport Rd)",
    zone: "East Bengaluru",
    category: "hospital",
    coordinates: [77.6486, 12.9592],
    aliases: ["manipal hospital", "old airport road", "hal", "kodihalli", "domlur"],
    accessibilityNote:
      "Step-free hospital emergency drop-off; crossing Old Airport Road demands signalized zebra intersections due to high traffic.",
  },
  {
    placeId: "place-blr-koramangala",
    city: "bengaluru",
    name: "Koramangala 4th Block & Sony World",
    zone: "South-East Bengaluru",
    category: "commercial",
    coordinates: [77.6271, 12.9352],
    aliases: ["koramangala", "sony world", "4th block", "80ft road", "forum mall", "nexus koramangala"],
    accessibilityNote:
      "Several stretches of 80ft Rd have TenderSURE sidewalks, while interior residential cross roads vary in storm-drain slab continuity.",
  },
  {
    placeId: "place-blr-hsr",
    city: "bengaluru",
    name: "HSR Layout 27th Main & Sector 1",
    zone: "South-East Bengaluru",
    category: "residential",
    coordinates: [77.6412, 12.9121],
    aliases: ["hsr", "hsr layout", "27th main", "agara"],
    accessibilityNote:
      "27th Main and BDA Complex perimeter feature wide paved walkways; Agara junction Outer Ring Road crossings remain steep/busy.",
  },
  {
    placeId: "place-blr-silkboard",
    city: "bengaluru",
    name: "Silk Board & BTM Layout Hub",
    zone: "South Bengaluru",
    category: "metro",
    coordinates: [77.6229, 12.9177],
    aliases: ["silk board", "btm", "btm layout", "madivala"],
    accessibilityNote:
      "Major Yellow/Blue Line interchange under active civic upgrade; check pedestrian diversion advisories before wheeling across the junction.",
  },
  {
    placeId: "place-blr-jayanagar",
    city: "bengaluru",
    name: "Jayanagar 4th Block & Metro",
    zone: "South Bengaluru",
    category: "commercial",
    coordinates: [77.5838, 12.925],
    aliases: ["jayanagar", "4th block", "cool joint", "jayanagar shopping complex"],
    accessibilityNote:
      "Grid-planned wide tree-lined avenues with TenderSURE blocks around 4th Block complex and Green Line Metro elevators.",
  },
  {
    placeId: "place-blr-jp-nagar",
    city: "bengaluru",
    name: "JP Nagar Metro & Mini Forest",
    zone: "South Bengaluru",
    category: "metro",
    coordinates: [77.5731, 12.9073],
    aliases: ["jp nagar", "mini forest", "ragigudda", "puttenahalli"],
    accessibilityNote:
      "Green Line station offers elevator access; Outer Ring Road footpaths vary around metro construction interfaces.",
  },
  {
    placeId: "place-blr-banashankari",
    city: "bengaluru",
    name: "Banashankari TTMC & Temple Plaza",
    zone: "South-West Bengaluru",
    category: "metro",
    coordinates: [77.5736, 12.9154],
    aliases: ["banashankari", "bsk", "kims hospital"],
    accessibilityNote:
      "Integrated Metro + BMTC TTMC terminal has ramps/lifts, though Outer Ring Rd slip-lane crossings lack tactile signals.",
  },
  {
    placeId: "place-blr-basavanagudi",
    city: "bengaluru",
    name: "Basavanagudi Bugle Rock & Gandhi Bazaar",
    zone: "South Bengaluru",
    category: "civic",
    coordinates: [77.5707, 12.9422],
    aliases: ["basavanagudi", "gandhi bazaar", "bugle rock", "bull temple", "national college"],
    accessibilityNote:
      "Gandhi Bazaar pedestrianized market revamp improved level stone paving and widened clear paths near National College Metro.",
  },
  {
    placeId: "place-blr-nimhans",
    city: "bengaluru",
    name: "NIMHANS Hospital & Dairy Circle",
    zone: "South-Central Bengaluru",
    category: "hospital",
    coordinates: [77.5969, 12.9432],
    aliases: ["nimhans", "dairy circle", "wilson garden", "lakkasandra"],
    accessibilityNote:
      "Hospital campus features internal step-free ramps; Hosur Road approach uses accessible signalized pedestrian crossings.",
  },
  {
    placeId: "place-blr-marathahalli",
    city: "bengaluru",
    name: "Marathahalli Bridge & Outer Ring Rd",
    zone: "East Bengaluru",
    category: "tech_hub",
    coordinates: [77.7011, 12.9569],
    aliases: ["marathahalli", "outer ring road", "orr", "munekollal", "kundalahalli"],
    accessibilityNote:
      "High-volume ORR corridor: many skywalks rely on stairs without functioning lifts; verify grade-level signalized crossings.",
  },
  {
    placeId: "place-blr-bellandur",
    city: "bengaluru",
    name: "Bellandur & Ecospace Business District",
    zone: "South-East Bengaluru",
    category: "tech_hub",
    coordinates: [77.6762, 12.9279],
    aliases: ["bellandur", "ecospace", "ecoworld", "sarjapur junction"],
    accessibilityNote:
      "Internal tech-park campuses are WCAG/CPWD accessible, while ORR service road transitions often contain broken drain covers.",
  },
  {
    placeId: "place-blr-whitefield",
    city: "bengaluru",
    name: "Whitefield ITPL & Pattandur Agrahara Metro",
    zone: "East Bengaluru",
    category: "tech_hub",
    coordinates: [77.7366, 12.985],
    aliases: ["whitefield", "itpl", "hope farm", "kadugodi", "phoenix marketcity", "hoodi"],
    accessibilityNote:
      "Purple Line Metro extension from KR Puram to Kadugodi has modern elevators, tactile guide paths, and ITPL step-free plazas.",
  },
  {
    placeId: "place-blr-electronic-city",
    city: "bengaluru",
    name: "Electronic City Phase 1 (Infosys Gate)",
    zone: "South Bengaluru",
    category: "tech_hub",
    coordinates: [77.6602, 12.8452],
    aliases: ["electronic city", "e-city", "infosys", "hosur road"],
    accessibilityNote:
      "Private ELCITA campuses maintain clean 2.0m+ footpaths and ramps; Hosur Highway crossings outside Phase 1 require caution.",
  },
  {
    placeId: "place-blr-iimb",
    city: "bengaluru",
    name: "IIM Bengaluru & Bilekahalli (Bannerghatta Rd)",
    zone: "South Bengaluru",
    category: "campus",
    coordinates: [77.6019, 12.8958],
    aliases: ["iim bangalore", "iimb", "bannerghatta", "fortis", "apollo bannerghatta"],
    accessibilityNote:
      "Academic campus has accessible stone ramps; Bannerghatta main road sections show intermittent footpath obstructions.",
  },
  {
    placeId: "place-blr-iisc",
    city: "bengaluru",
    name: "IISc Bengaluru (Main Gate · Malleshwaram)",
    zone: "North-West Bengaluru",
    category: "campus",
    coordinates: [77.5671, 13.0219],
    aliases: ["iisc", "indian institute of science", "cv raman road", "mathikere"],
    accessibilityNote:
      "Shaded internal campus roads are gentle and paved; CV Raman Rd bus stops require checking kerb ramp cuts.",
  },
  {
    placeId: "place-blr-malleshwaram",
    city: "bengaluru",
    name: "Malleshwaram 8th Cross & Sampige Rd",
    zone: "North-West Bengaluru",
    category: "commercial",
    coordinates: [77.5702, 13.0031],
    aliases: ["malleshwaram", "sampige", "margosa", "mantri square"],
    accessibilityNote:
      "Mantri Square Sampige Rd Metro connects smoothly; older residential sidewalks contain tree-root uplifts requiring manual assistance.",
  },
  {
    placeId: "place-blr-yesvantpur",
    city: "bengaluru",
    name: "Yeshwantpur Railway Terminal & Metro",
    zone: "North-West Bengaluru",
    category: "rail",
    coordinates: [77.5514, 13.0235],
    aliases: ["yeshwantpur", "yesvantpur", "orion mall", "world trade center"],
    accessibilityNote:
      "Green Line Metro skywalk links railway footover ramps; Tumkur Rd service lanes have heavy truck turnings.",
  },
  {
    placeId: "place-blr-rajajinagar",
    city: "bengaluru",
    name: "Rajajinagar Metro & Dr. Rajkumar Rd",
    zone: "West Bengaluru",
    category: "metro",
    coordinates: [77.5504, 12.9982],
    aliases: ["rajajinagar", "navrang", "vijayanagar", "mahalakshmi layout"],
    accessibilityNote:
      "Accessible Metro lifts; chord road junctions benefit from recent signalized pedestrian islands.",
  },
  {
    placeId: "place-blr-hebbal",
    city: "bengaluru",
    name: "Hebbal Flyover & Aster CMI Hospital",
    zone: "North Bengaluru",
    category: "hospital",
    coordinates: [77.5913, 13.0358],
    aliases: ["hebbal", "aster cmi", "manyata tech park", "nagavara", "sahakarnagar"],
    accessibilityNote:
      "Airport Bellary Rd flyover area has complex multi-lane slip roads — never attempt unverified highway crossings on foot/wheelchair.",
  },
  {
    placeId: "place-blr-yelahanka",
    city: "bengaluru",
    name: "Yelahanka New Town Civic Hub",
    zone: "North Bengaluru",
    category: "residential",
    coordinates: [77.5963, 13.1007],
    aliases: ["yelahanka", "jakkur", "gkvk"],
    accessibilityNote:
      "Planned grid avenues in New Town offer wider footpaths than legacy old-town bazaar lanes.",
  },
  {
    placeId: "place-blr-airport",
    city: "bengaluru",
    name: "Kempegowda International Airport (BLR · T1/T2)",
    zone: "Devanahalli · North Bengaluru",
    category: "airport",
    coordinates: [77.7066, 13.1986],
    aliases: ["airport", "kia", "kempegowda airport", "terminal 2", "devanahalli"],
    accessibilityNote:
      "Full PRM/CPWD Terminal 1 & 2 kerbside ramps, tactile guidance, and accessible shuttle bays.",
  },
  {
    placeId: "place-blr-cunningham",
    city: "bengaluru",
    name: "Cunningham Rd & Vasanth Nagar",
    zone: "Central Bengaluru",
    category: "commercial",
    coordinates: [77.5973, 12.9896],
    aliases: ["cunningham road", "vasanth nagar", "mount carmel", "fortis cunningham"],
    accessibilityNote:
      "TenderSURE wide granite sidewalks along Cunningham Rd up to Palace Road.",
  },
  {
    placeId: "place-blr-kr-puram",
    city: "bengaluru",
    name: "KR Puram Metro & Tin Factory",
    zone: "East Bengaluru",
    category: "metro",
    coordinates: [77.6956, 13.0002],
    aliases: ["kr puram", "tin factory", "benniganahalli", "baiyappanahalli"],
    accessibilityNote:
      "Purple Line Metro station lifts work smoothly; Tin Factory surface bus junction remains congested with irregular kerbs.",
  },

  // ============================================================================
  // MUMBAI METROPOLITAN REGION — SOUTH MUMBAI, POWAI, WESTERN, CENTRAL, HARBOUR
  // ============================================================================
  {
    placeId: "place-bom-iitb-gate",
    city: "mumbai",
    name: "IIT Bombay Main Gate & Powai Plaza",
    zone: "Powai · Mumbai",
    category: "campus",
    coordinates: [72.9163, 19.1296],
    aliases: ["iit bombay", "iitb", "main gate", "powai plaza"],
    accessibilityNote:
      "Audited PATH gateway: bypass 16-step footbridge using Y-Point step-free garden ramp (5.8% slope, 1.85m clear width).",
    linkedGraphNodeId: "node-main-gate",
  },
  {
    placeId: "place-bom-lhc",
    city: "mumbai",
    name: "IITB Lecture Hall Complex & Infinite Corridor",
    zone: "Powai · Mumbai",
    category: "campus",
    coordinates: [72.9175, 19.1336],
    aliases: ["lecture hall", "lhc", "infinite corridor", "convocation hall"],
    accessibilityNote:
      "Continuous covered arcade from Convocation Plaza to LHC with tactile ramps and elevator access.",
    linkedGraphNodeId: "node-infinite-east",
  },
  {
    placeId: "place-bom-iitb-hospital",
    city: "mumbai",
    name: "IITB Campus Hospital",
    zone: "Powai · Mumbai",
    category: "hospital",
    coordinates: [72.9136, 19.1325],
    aliases: ["iitb hospital", "campus hospital", "gulmohar"],
    accessibilityNote:
      "Verified continuous step-free ramp path from Main Gate via Y-Point & Gulmohar Avenue.",
    linkedGraphNodeId: "node-hospital",
  },
  {
    placeId: "place-bom-hiranandani",
    city: "mumbai",
    name: "Hiranandani Gardens Powai & LH Hiranandani Hospital",
    zone: "Powai · Mumbai",
    category: "hospital",
    coordinates: [72.9112, 19.1197],
    aliases: ["hiranandani", "powai galleria", "hiranandani hospital", "central avenue"],
    accessibilityNote:
      "Planned wide cobblestone/paved Central Avenue promenades with dropped kerbs and hospital ramp entrances.",
  },
  {
    placeId: "place-bom-ghatkopar",
    city: "mumbai",
    name: "Ghatkopar Metro (Line 1) & Railway Interchange",
    zone: "Central Suburbs · Mumbai",
    category: "metro",
    coordinates: [72.9081, 19.086],
    aliases: ["ghatkopar", "rcity mall", "pant nagar"],
    accessibilityNote:
      "Metro Line 1 has elevators from concourse to street level; rail platform FOB transfer should use escalators/lifts.",
  },
  {
    placeId: "place-bom-csmt",
    city: "mumbai",
    name: "CSMT (Chhatrapati Shivaji Maharaj Terminus)",
    zone: "Fort · South Mumbai",
    category: "rail",
    coordinates: [72.8347, 18.9398],
    aliases: ["csmt", "cst", "victoria terminus", "bmc headquarters", "fort"],
    accessibilityNote:
      "Mainline Concourse & Heritage Gate have ramps and lifts; avoid stairs inside older pedestrian subway toward DN Road unless ramp wing is open.",
  },
  {
    placeId: "place-bom-churchgate",
    city: "mumbai",
    name: "Churchgate Railway Terminus & Oval Maidan",
    zone: "South Mumbai",
    category: "rail",
    coordinates: [72.8275, 18.9355],
    aliases: ["churchgate", "oval maidan", "eros cinema", "mumbai university"],
    accessibilityNote:
      "Flat grade-level exits onto Maharshi Karve Rd; wide tree-lined footpaths stretch seamlessly toward Marine Drive.",
  },
  {
    placeId: "place-bom-marine-drive",
    city: "mumbai",
    name: "Marine Drive Queen's Necklace Promenade",
    zone: "South Mumbai",
    category: "park",
    coordinates: [72.8231, 18.9432],
    aliases: ["marine drive", "queens necklace", "girgaon chowpatty", "nariman point"],
    accessibilityNote:
      "Continuous 3.5 km waterfront promenade with wide flat stone paving and lowered kerbs at major signalized intersections.",
  },
  {
    placeId: "place-bom-gateway",
    city: "mumbai",
    name: "Gateway of India & Taj Mahal Palace Plaza (Colaba)",
    zone: "Colaba · South Mumbai",
    category: "civic",
    coordinates: [72.8347, 18.922],
    aliases: ["gateway of india", "colaba", "apollo bunder", "taj palace", "regal cinema"],
    accessibilityNote:
      "Wide pedestrian waterfront plaza with flush paving stones; approach via P.J. Ramchandani Marg dropped kerbs.",
  },
  {
    placeId: "place-bom-kalaghoda",
    city: "mumbai",
    name: "Kala Ghoda, Flora Fountain & Horniman Circle",
    zone: "Fort · South Mumbai",
    category: "civic",
    coordinates: [72.8323, 18.9284],
    aliases: ["kala ghoda", "flora fountain", "hutatma chowk", "horniman circle", "ballard estate"],
    accessibilityNote:
      "Heritage precinct with broad stone pavements; check shopfront steps if entering historic arcades.",
  },
  {
    placeId: "place-bom-jj-hospital",
    city: "mumbai",
    name: "JJ Hospital & Byculla Zoo (Veermata Jijabai Udyan)",
    zone: "Byculla · South Mumbai",
    category: "hospital",
    coordinates: [72.8349, 18.9633],
    aliases: ["jj hospital", "byculla", "rani baug", "mazgaon"],
    accessibilityNote:
      "Botanical garden paths inside Veermata Jijabai Udyan are paved and shaded; Sir JJ Marg sidewalks vary near flyover piers.",
  },
  {
    placeId: "place-bom-lower-parel",
    city: "mumbai",
    name: "Lower Parel, Phoenix Palladium & Worli Naka",
    zone: "Lower Parel · Central Mumbai",
    category: "commercial",
    coordinates: [72.8258, 18.995],
    aliases: ["lower parel", "phoenix palladium", "high street phoenix", "kamala mills", "currey road"],
    accessibilityNote:
      "Internal mall/office plazas meet modern PRM ramp rules; Senapati Bapat Marg footpath clearances fluctuate around skywalk stairs.",
  },
  {
    placeId: "place-bom-kem",
    city: "mumbai",
    name: "KEM Hospital, Tata Memorial & Parel",
    zone: "Parel · Central Mumbai",
    category: "hospital",
    coordinates: [72.8414, 19.0022],
    aliases: ["kem hospital", "tata memorial", "parel", "wadia hospital", "global hospital"],
    accessibilityNote:
      "High-volume healthcare cluster along Dr. Borges Marg; dedicated ambulance/wheelchair bays inside campus gates.",
  },
  {
    placeId: "place-bom-worli",
    city: "mumbai",
    name: "Worli Sea Face & Coastal Promenade",
    zone: "Worli · South-Central Mumbai",
    category: "park",
    coordinates: [72.8154, 19.0091],
    aliases: ["worli", "worli sea face", "nehru planetarium", "haji ali", "mahalaxmi"],
    accessibilityNote:
      "Flat seaside walkway along Khan Abdul Gaffar Khan Road; new Coastal Road promenade underpasses feature ramped approaches.",
  },
  {
    placeId: "place-bom-dadar",
    city: "mumbai",
    name: "Dadar Station, Shivaji Park & Chaityabhoomi",
    zone: "Dadar · Central Mumbai",
    category: "rail",
    coordinates: [72.8397, 19.0213],
    aliases: ["dadar", "shivaji park", "chaityabhoomi", "siddhivinayak", "prabhadevi"],
    accessibilityNote:
      "Shivaji Park perimeter walkway is wide and mostly level; Dadar West plaza drops cleanly onto Ranade Rd outside market rush hours.",
  },
  {
    placeId: "place-bom-siddhivinayak",
    city: "mumbai",
    name: "Siddhivinayak Temple & Prabhadevi Promenade",
    zone: "Prabhadevi · Central Mumbai",
    category: "civic",
    coordinates: [72.8303, 19.0169],
    aliases: ["siddhivinayak", "prabhadevi", "veer savarkar marg"],
    accessibilityNote:
      "Dedicated wheelchair entrance & ramp protocol from SK Bole Marg gate; Aqua Line Metro station nearby adds elevator access.",
  },
  {
    placeId: "place-bom-bandra",
    city: "mumbai",
    name: "Bandra Station, Linking Rd & Bandstand",
    zone: "Bandra West · Mumbai",
    category: "commercial",
    coordinates: [72.8295, 19.0544],
    aliases: ["bandra", "bandra west", "linking road", "hill road", "bandstand", "carter road"],
    accessibilityNote:
      "Carter Road & Bandstand seaside promenades offer wide paved ramps and benches; Hill Rd pedestrian kerbs narrow near street markets.",
  },
  {
    placeId: "place-bom-lilavati",
    city: "mumbai",
    name: "Lilavati Hospital & Reclamation Promenade",
    zone: "Bandra Reclamation · Mumbai",
    category: "hospital",
    coordinates: [72.8286, 19.0509],
    aliases: ["lilavati", "bandra reclamation", "mount mary"],
    accessibilityNote:
      "Hospital entrance and nearby Bandra Reclamation park garden paths are wheelchair accessible.",
  },
  {
    placeId: "place-bom-bkc",
    city: "mumbai",
    name: "BKC (Bandra Kurla Complex) & Jio World",
    zone: "BKC · Mumbai",
    category: "tech_hub",
    coordinates: [72.8679, 19.0653],
    aliases: ["bkc", "bandra kurla complex", "jio world", "mca club", "us consulate"],
    accessibilityNote:
      "Wide modern 2.5m+ concrete/paver sidewalks with dropped kerbs across G-Block boulevards.",
  },
  {
    placeId: "place-bom-airport",
    city: "mumbai",
    name: "CSMIA Mumbai Airport (Terminal 2 · Sahar)",
    zone: "Andheri East · Mumbai",
    category: "airport",
    coordinates: [72.8679, 19.0896],
    aliases: ["mumbai airport", "bom airport", "t2", "sahar", "santacruz", "vile parle"],
    accessibilityNote:
      "Modern elevated departures ramp, elevator cores to arrivals, and Aqua Line T2 underground metro lifts.",
  },
  {
    placeId: "place-bom-juhu",
    city: "mumbai",
    name: "Juhu Beach Promenade & Juhu Tara Rd",
    zone: "Juhu · Western Suburbs Mumbai",
    category: "park",
    coordinates: [72.8266, 19.0988],
    aliases: ["juhu", "juhu beach", "prithvi theatre", "irla"],
    accessibilityNote:
      "Main Juhu plaza promenade has paved boardwalk deck access up to high-tide viewing deck.",
  },
  {
    placeId: "place-bom-andheri",
    city: "mumbai",
    name: "Andheri Station, Metro Line 1 & Kokilaben Hospital",
    zone: "Andheri · Western Suburbs Mumbai",
    category: "metro",
    coordinates: [72.8464, 19.1197],
    aliases: ["andheri", "lokhandwala", "versova", "dn nagar", "kokilaben", "seepz", "chakala"],
    accessibilityNote:
      "Metro Line 1 & 2A stations provide elevators; Kokilaben Dhirubhai Ambani Hospital in Four Bungalows has step-free patient access.",
  },
  {
    placeId: "place-bom-goregaon",
    city: "mumbai",
    name: "Goregaon NESCO, Oberoi Mall & Aarey Metro",
    zone: "Goregaon · Western Suburbs Mumbai",
    category: "commercial",
    coordinates: [72.8562, 19.155],
    aliases: ["goregaon", "nesco", "aarey", "film city", "malad", "mindspace", "inorbit"],
    accessibilityNote:
      "Metro Lines 2A/7 stations offer modern PRM lifts along Western Express Highway and Link Road.",
  },
  {
    placeId: "place-bom-borivali",
    city: "mumbai",
    name: "Borivali Station & Sanjay Gandhi National Park",
    zone: "Borivali · North Mumbai",
    category: "park",
    coordinates: [72.8567, 19.2307],
    aliases: ["borivali", "kandivali", "dahisar", "sgno", "national park"],
    accessibilityNote:
      "National Park entry avenue is wide asphalt road suitable for powered & assisted wheelchairs.",
  },
  {
    placeId: "place-bom-kurla",
    city: "mumbai",
    name: "Kurla Phoenix Marketcity & LTT Terminal",
    zone: "Kurla · Central-Harbour Mumbai",
    category: "commercial",
    coordinates: [72.8889, 19.0867],
    aliases: ["kurla", "ltt", "lbs marg", "vidyavihar", "sion"],
    accessibilityNote:
      "Inside Phoenix Marketcity lifts/ramps are fully step-free; LBS Marg outer sidewalks have intermittent encroachment.",
  },
  {
    placeId: "place-bom-chembur",
    city: "mumbai",
    name: "Chembur Diamond Garden & Monorail Hub",
    zone: "Chembur · Harbour Mumbai",
    category: "residential",
    coordinates: [72.8997, 19.0522],
    aliases: ["chembur", "diamond garden", "wadala", "matunga"],
    accessibilityNote:
      "CG Road & Diamond Garden feature wide level sidewalks; verify Monorail lift availability at Chembur terminus.",
  },
  {
    placeId: "place-bom-thane",
    city: "mumbai",
    name: "Thane Station, Upvan Lake & Viviana Mall",
    zone: "Thane · MMR",
    category: "commercial",
    coordinates: [72.9781, 19.2183],
    aliases: ["thane", "viviana", "upvan lake", "mulund", "bhandup", "vikhroli"],
    accessibilityNote:
      "Eastern Express Highway service malls (Viviana/Korum) & Upvan promenade offer broad ramped walkways.",
  },
  {
    placeId: "place-bom-vashi",
    city: "mumbai",
    name: "Vashi Station & Palm Beach Promenade (Navi Mumbai)",
    zone: "Navi Mumbai · MMR",
    category: "park",
    coordinates: [72.9986, 19.0771],
    aliases: ["vashi", "navi mumbai", "palm beach", "nerul", "belapur", "seawoods"],
    accessibilityNote:
      "CIDCO planned grids in Vashi & Seawoods feature wide continuous kerbs and spacious Grand Central concourses.",
  },
];

export function matchCityPlaces(
  query: string,
  cityFilter: "bengaluru" | "mumbai" | "all" = "all",
  limit = 10
): CityPlace[] {
  const q = query.toLowerCase().trim();
  const pool =
    cityFilter === "all"
      ? CITYWIDE_PLACES
      : CITYWIDE_PLACES.filter((p) => p.city === cityFilter);

  if (!q) {
    return pool.slice(0, limit);
  }

  const scored: Array<{ place: CityPlace; score: number }> = [];
  const words = q.split(/\s+/).filter((w) => w.length >= 2);

  for (const place of pool) {
    const nameLower = place.name.toLowerCase();
    const zoneLower = place.zone.toLowerCase();
    let score = 0;

    if (nameLower === q) score += 100;
    else if (nameLower.startsWith(q)) score += 60;
    else if (nameLower.includes(q)) score += 40;

    for (const alias of place.aliases) {
      if (alias === q) score += 85;
      else if (q.includes(alias)) score += 50;
      else if (alias.includes(q)) score += 35;
    }

    if (zoneLower.includes(q)) score += 18;
    for (const w of words) {
      if (nameLower.includes(w)) score += 12;
      if (place.aliases.some((a) => a.includes(w))) score += 10;
    }

    if (score > 0) {
      scored.push({ place, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.place);
}

export function graphNodesToSearchPlaces(nodes: GraphNode[]): CityPlace[] {
  return nodes.map((n) => ({
    placeId: n.nodeId,
    city: n.city === "bengaluru" ? "bengaluru" : "mumbai",
    name: n.label,
    zone: n.city === "bengaluru" ? "Audited Bengaluru CBD Graph" : "Audited IITB Powai Graph",
    category: n.destinationCategory === "hospital"
      ? "hospital"
      : n.destinationCategory === "transit"
      ? "metro"
      : n.destinationCategory === "academic"
      ? "campus"
      : n.destinationCategory === "market"
      ? "commercial"
      : "civic",
    coordinates: n.coordinates,
    aliases: [n.label.toLowerCase(), n.nodeId.toLowerCase()],
    accessibilityNote: "Audited PATH continuity junction with segment-level slope, width & barrier checks.",
    linkedGraphNodeId: n.nodeId,
  }));
}
