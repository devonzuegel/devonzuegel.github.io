// Researched venue facts. Keep room capacities separate from whole-building figures.
export const venueProfiles = [
  {
    names: ["DAER Nightclub", "DAER South Florida"],
    metro: "miami",
    locality: "Hollywood",
    address: "1 Lucky Street, Hollywood, FL 33314",
    streetAliases: ["1 Seminole Way"],
    lat: 26.05135, lng: -80.2122,
    locationSource: "https://mapcarta.com/W611632414",
    locationSourceName: "OpenStreetMap building via Mapcarta",
    addressSource: "https://www.hardrocknightlife.com/rental",
    locationApproximate: true,
    description: "Nightclub at the Seminole Hard Rock Guitar Hotel.",
    source: "https://www.hardrocknightlife.com/rental",
  },
  {
    names: ["The Ground", "The Ground Miami", "The Ground at Club Space"],
    metro: "miami",
    locality: "Miami",
    address: "34 NE 11th Street, Miami, FL",
    addressSource: "https://www.thegroundmiami.com/shows-1",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=34+NE+11th+Street%2C+Miami%2C+FL&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 25.78472241, lng: -80.19314461,
    locationApproximate: true,
    description: "Music venue on the ground floor of Club Space.",
    source: "https://www.thegroundmiami.com/shows-1",
  },
  {
    names: ["Good Room"],
    metro: "nyc",
    locality: "Brooklyn",
    address: "98 Meserole Avenue, Brooklyn, NY",
    addressSource: "https://goodroombk.com/about/",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=98+Meserole+Avenue%2C+Brooklyn%2C+NY&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 40.72696304, lng: -73.95290444,
    locationApproximate: true,
    description: "Dance music venue in Greenpoint.",
    source: "https://goodroombk.com/about/",
  },
  {
    names: ["The Pickle"],
    metro: "miami",
    locality: "Miami",
    address: "1395 NW 57th Avenue, Miami, FL",
    addressSource: "https://clubsinmiami.com/en/clubs/the-pickle",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=1395+NW+57th+Avenue%2C+Miami%2C+FL&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 25.78527925, lng: -80.28850314,
    locationApproximate: true,
    description: "Open-air nightclub at the 94th Aero Squadron.",
    source: "https://clubsinmiami.com/en/clubs/the-pickle",
  },
  {
    names: ["Factory Town"],
    metro: "miami",
    locality: "Hialeah",
    address: "4800 NW 37th Avenue, Hialeah, FL",
    addressSource: "https://www.factorytown.com/about/",
    locationSource: "https://topdj.net/venues/miami-factory-town",
    locationSourceName: "TOPDJ venue map",
    localityAliases: ["Miami"],
    lat: 25.81750000, lng: -80.25748000,
    locationApproximate: true,
    description: "Outdoor music venue in Hialeah.",
    source: "https://www.factorytown.com/about/",
  },
  {
    names: ["Domicile"],
    metro: "miami",
    locality: "Miami",
    address: "2900 NW 7th Avenue, Miami, FL",
    addressSource: "https://ra.co/clubs/189088",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=2900+NW+7th+Avenue%2C+Miami%2C+FL&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 25.80366503, lng: -80.20736408,
    locationApproximate: true,
    description: "Techno venue in Allapattah.",
    source: "https://ra.co/clubs/189088",
  },
  {
    names: ["1-800-Lucky"],
    metro: "miami",
    locality: "Miami",
    address: "143 NW 23rd Street, Miami, FL",
    addressSource: "https://1800lucky.com/",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=143+NW+23rd+Street%2C+Miami%2C+FL&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 25.79921504, lng: -80.19799552,
    locationApproximate: true,
    description: "Wynwood food hall with DJ programming.",
    source: "https://1800lucky.com/",
  },
  {
    names: ["Selva", "Selva Miami"],
    metro: "miami",
    locality: "Miami",
    address: "800 Brickell Avenue, Miami, FL",
    addressSource: "https://selva-club.com/locations/miami",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=800+Brickell+Avenue%2C+Miami%2C+FL&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 25.76613979, lng: -80.19076342,
    locationApproximate: true,
    description: "Nightclub inside Amazónico in Brickell.",
    source: "https://selva-club.com/locations/miami",
  },
  {
    names: ["Midline", "Midline Miami"],
    metro: "miami",
    locality: "Miami",
    address: "2221 NW Miami Court, Miami, FL",
    addressSource: "https://www.midlinemiami.com/",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=2221+NW+Miami+Court%2C+Miami%2C+FL&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 25.79835440, lng: -80.19579316,
    locationApproximate: true,
    description: "Live music venue in Wynwood.",
    source: "https://www.midlinemiami.com/",
  },
  {
    names: ["Kemistry", "Kemistry Nightclub"],
    metro: "miami",
    locality: "Fort Lauderdale",
    address: "307 SW 2nd Street, Fort Lauderdale, FL",
    addressSource: "https://kemistrynightclub.com/",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=307+SW+2nd+Street%2C+Fort+Lauderdale%2C+FL&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 26.12054648, lng: -80.14650978,
    locationApproximate: true,
    description: "Music venue in downtown Fort Lauderdale.",
    source: "https://kemistrynightclub.com/",
  },
  {
    names: ["E11even", "E11even Miami"],
    metro: "miami",
    locality: "Miami",
    address: "29 NE 11th Street, Miami, FL",
    addressSource: "https://www.11miami.com/",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=29+NE+11th+Street%2C+Miami%2C+FL&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 25.78480905, lng: -80.19373116,
    locationApproximate: true,
    description: "Nightclub on Northeast 11th Street.",
    source: "https://www.11miami.com/",
  },
  {
    names: ["M2", "M2 Miami", "Club M2 Miami"],
    metro: "miami",
    locality: "Miami Beach",
    address: "1235 Washington Avenue, Miami Beach, FL",
    addressSource: "https://www.m2miami.com/",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=1235+Washington+Avenue%2C+Miami+Beach%2C+FL&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    localityAliases: ["Miami"],
    lat: 25.78339263, lng: -80.13218493,
    locationApproximate: true,
    description: "Nightclub on Washington Avenue in South Beach.",
    source: "https://www.m2miami.com/",
  },
  {
    names: ["Club Space", "Club Space Miami", "Club Space Terrace"],
    metro: "miami",
    locality: "Miami",
    address: "34 NE 11th Street, Miami, FL",
    addressSource: "https://www.clubspace.com/",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=34+NE+11th+Street%2C+Miami%2C+FL&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 25.78472241, lng: -80.19314461,
    locationApproximate: true,
    description: "Downtown Miami electronic music venue.",
    source: "https://www.clubspace.com/",
  },
  {
    names: ["Upside", "Upside Wynwood", "59 Northwest 28th Street"],
    metro: "miami",
    locality: "Miami",
    address: "59 NW 28th Street, Miami, FL",
    addressSource: "https://wynwoodmiami.com/businesses/upside/",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=59+NW+28th+Street%2C+Miami%2C+FL&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 25.80306305, lng: -80.19630215,
    locationApproximate: true,
    description: "Nightlife venue in Wynwood.",
    source: "https://wynwoodmiami.com/businesses/upside/",
  },
  {
    names: ["The Midway", "Midway SF", "The Midway Gods and Monsters"],
    metro: "sf",
    locality: "San Francisco",
    address: "900 Marin Street, San Francisco, CA",
    lat: 37.74945, lng: -122.38601,
    addressSource: "https://themidwaysf.com/connect/contact/",
    locationSource: "https://topdj.net/venues/san-francisco-the-midway",
    locationSourceName: "TOPDJ venue map",
    locationApproximate: true,
    description: "A multi-room music and events venue on Marin Street.",
    source: "https://themidwaysf.com/connect/contact/",
  },
  {
    names: ["Madarae", "Madarae San Francisco"],
    metro: "sf",
    locality: "San Francisco",
    address: "46 Minna Street, San Francisco, CA",
    lat: 37.7881453, lng: -122.39864214,
    addressSource: "https://www.madarae.com/hours-location/",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=46+Minna+Street%2C+San+Francisco%2C+CA&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    locationApproximate: true,
    description: "A SoMa cocktail bar and nightclub on Minna Street.",
    source: "https://www.madarae.com/hours-location/",
  },
  {
    names: ["The Great Northern", "Great Northern"],
    metro: "sf",
    locality: "San Francisco",
    address: "119 Utah Street, San Francisco, CA",
    lat: 37.76814936, lng: -122.40670086,
    addressSource: "https://www.axs.com/venues/128662/the-great-northern-san-francisco-tickets/staticDetails",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=119+Utah+Street%2C+San+Francisco%2C+CA&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    locationApproximate: true,
    description: "A live music and dance venue on Utah Street.",
    source: "https://www.axs.com/venues/128662/the-great-northern-san-francisco-tickets/staticDetails",
  },
  {
    names: ["Monarch", "Monarch SF"],
    metro: "sf",
    locality: "San Francisco",
    address: "101 6th Street, San Francisco, CA",
    lat: 37.78097073, lng: -122.40860648,
    addressSource: "https://www.monarchsf.com/contact-us",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=101+6th+Street%2C+San+Francisco%2C+CA&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    locationApproximate: true,
    description: "A nightclub at Mission and Sixth streets.",
    source: "https://www.monarchsf.com/contact-us",
  },
  {
    names: ["DNA Lounge"],
    metro: "sf",
    locality: "San Francisco",
    address: "375 11th Street, San Francisco, CA 94103",
    lat: 37.7710083,
    lng: -122.4126944,
    locationSource: "https://en.wikipedia.org/wiki/DNA_Lounge",
    locationSourceName: "DNA Lounge location reference",
    description: "A SoMa nightclub and live music venue.",
    source: "https://en.wikipedia.org/wiki/DNA_Lounge",
  },
  {
    names: ["Audio", "Audio SF", "Audio San Francisco", "Audio Nightclub"],
    address: "316 11th Street, San Francisco, CA 94103",
    locality: "San Francisco",
    lat: 37.7714818, lng: -122.41365155,
    locationSource: "https://www.audiosf.com/contact/",
    locationSourceName: "Audio official map",
    metro: "sf",
    description:
      "An electronic-music nightclub on 11th Street with a standing dance floor.",
    source:
      "https://thevendry.com/venue/161337/audio-san-francisco-ca/space/16582",
    capacity: {
      min: 400,
      max: 400,
      source:
        "https://thevendry.com/venue/161337/audio-san-francisco-ca/space/16582",
      configuration: "Standing",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["August Hall"],
    metro: "sf",
    description:
      "Historic music hall with 32-foot ceilings, stained glass, and a separate Green Room.",
    source: "https://www.augusthallsf.com/venue-overview/",
    capacity: {
      min: 951,
      max: 951,
      source: "https://www.augusthallsf.com/venue-overview/",
      configuration: "Includes Green Room; concert layout varies",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Bill Graham Civic Auditorium"],
    metro: "sf",
    description:
      "Large historic Civic Center auditorium with flexible concert configurations.",
    source: "https://sflive.art/place/bill-graham-civic-auditorium/",
    capacity: {
      min: 8500,
      max: 8500,
      source: "https://sflive.art/place/bill-graham-civic-auditorium/",
      configuration: "Maximum venue occupancy; layout varies",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Bing Concert Hall"],
    metro: "sf",
    description:
      "Stanford concert hall with vineyard-style seating terraces surrounding the stage.",
    source: "https://maps.stanford.edu/ada/building-ada.cfm?FACIL_ID=08-650",
    capacity: {
      min: 842,
      max: 842,
      source: "https://maps.stanford.edu/ada/building-ada.cfm?FACIL_ID=08-650",
      configuration: "Seated",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Channel 24", "Channel24"],
    metro: "sf",
    description:
      "Sacramento music venue opened in 2025, with a main concert room, bars, and an open-air patio.",
    source: "https://channel24sac.com/venue-info/",
    capacity: {
      min: 2150,
      max: 2150,
      source: "https://channel24sac.com/venue-info/",
      configuration: "Main concert room",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Blue Note Napa Summer Sessions"],
    metro: "sf",
    description:
      "Outdoor concerts at The Meritage Resort; audience size and seating vary by show.",
    source: "https://www.bluenotejazz.com/napa/faq-summer-sessions/",
    capacity: {
      min: 600,
      max: 3000,
      source: "https://www.bluenotejazz.com/napa/faq-summer-sessions/",
      configuration: "Show-dependent outdoor configuration",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Brick and Mortar Music Hall", "Brick & Mortar Music Hall"],
    metro: "sf",
    description:
      "Small Mission District music club in a former jazz venue, presenting an eclectic mix of live acts.",
    source:
      "https://www.timeout.com/san-francisco/things-to-do/brick-and-mortar-music-hall",
    capacity: {
      min: 250,
      max: 250,
      source:
        "https://www.timeout.com/san-francisco/things-to-do/brick-and-mortar-music-hall",
      configuration: "Standing",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Crybaby"],
    metro: "sf",
    description: "Uptown Oakland club hosting live bands and DJ nights.",
    source:
      "https://www.kqed.org/arts/13910010/crybaby-nightclub-oakland-opening-uptown",
    capacity: {
      min: 400,
      max: 400,
      source:
        "https://www.kqed.org/arts/13910010/crybaby-nightclub-oakland-opening-uptown",
      configuration: "Standing",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Crest Theatre", "Crest Theater"],
    metro: "sf",
    description:
      "Historic Sacramento theater hosting concerts and film screenings.",
    source:
      "https://www.bizbash.com/venue-directory/conference-centers/convention-centers-auditoriums/venue/13459659/crest-theatre",
    capacity: {
      min: 975,
      max: 975,
      source:
        "https://www.bizbash.com/venue-directory/conference-centers/convention-centers-auditoriums/venue/13459659/crest-theatre",
      configuration: "Seated",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Ace of Spades"],
    metro: "sf",
    description:
      "Concert club in Sacramento’s R Street district with a main showroom and adjoining lounge.",
    source:
      "https://cwpa2018.ucdavis.edu/sites/cwpa2018.ucdavis.edu/files/Sacramento%20CVB-Unique%20Venues/index.pdf",
    capacity: {
      min: 1000,
      max: 1000,
      source:
        "https://cwpa2018.ucdavis.edu/sites/cwpa2018.ucdavis.edu/files/Sacramento%20CVB-Unique%20Venues/index.pdf",
      configuration: "Published venue estimate; configuration varies",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Chase Center"],
    metro: "sf",
    description:
      "Large indoor arena in Mission Bay, used for basketball and arena-scale concerts.",
    source: "https://en.wikipedia.org/wiki/Chase_Center",
    capacity: {
      min: 18064,
      max: 18064,
      source: "https://en.wikipedia.org/wiki/Chase_Center",
      configuration: "Basketball seating reference; concert capacity varies",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["620 Jones Terrace", "620 Jones"],
    address: "620 Jones Street, San Francisco, CA 94102",
    locality: "San Francisco",
    lat: 37.787036288701, lng: -122.41315023996,
    addressSource: "https://620-jones.com/about-620-jones/",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=620%20Jones%20Street%2C%20San%20Francisco%2C%20CA%2094102&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    locationApproximate: true,
    metro: "sf",
    description:
      "Heated outdoor terrace and bars at 620 Jones. Published whole-building capacities do not isolate the terrace.",
    source: "https://620-jones.com/images-tour/",
    capacity: null,
  },
  {
    names: ["Halcyon", "Halcyon SF"],
    metro: "sf",
    description:
      "Electronic-music nightclub with a main dance floor, production lighting, and a Pioneer Pro Audio sound system.",
    source: "https://halcyon-sf.com/main/private-events/",
    capacity: {
      min: 300,
      max: 400,
      source: "https://halcyon-sf.com/main/private-events/",
      configuration: "Main floor, standing",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["F8", "F8 Nightclub", "F8 1192 Folsom"],
    locality: "San Francisco",
    address: "1192 Folsom Street, San Francisco, CA",
    lat: 37.77516756, lng: -122.40994304,
    addressSource: "https://www.feightsf.com/contact",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=1192+Folsom+Street%2C+San+Francisco%2C+CA&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    locationApproximate: true,
    metro: "sf",
    description:
      "Multi-room Folsom Street nightclub for electronic music and DJ nights.",
    source: "https://www.feightsf.com/contact",
    capacity: {
      min: 250,
      max: 250,
      source: "https://www.feightsf.com/contact",
      configuration: "Whole venue",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Public Works", "Public Works Loft"],
    locality: "San Francisco",
    address: "161 Erie Street, San Francisco, CA",
    lat: 37.7690185, lng: -122.41957992,
    addressSource: "https://publicsf.com/private-events/",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=161+Erie+Street%2C+San+Francisco%2C+CA&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    locationApproximate: true,
    metro: "sf",
    description:
      "Mission District event space with three rooms for club nights, live music, and private events.",
    source: "https://publicsf.com/private-events/",
    capacity: {
      min: 1000,
      max: 1000,
      source: "https://publicsf.com/private-events/",
      configuration:
        "Full venue maximum across three rooms; individual rooms are smaller",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Bottom of the Hill", "Bottom of Hill"],
    metro: "sf",
    description: "Small live-music club presenting multi-band bills.",
    source: "https://bottomofthehill.com/booking.html",
    capacity: {
      min: 325,
      max: 325,
      source: "https://bottomofthehill.com/booking.html",
      configuration: "Paid audience capacity",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["The Chapel", "Chapel"],
    metro: "sf",
    description:
      "Converted chapel with a high arched ceiling and a mezzanine overlooking the main concert floor.",
    source: "https://www.mixonline.com/the-wire/qscthechapelsf",
    capacity: {
      min: 500,
      max: 500,
      source: "https://www.mixonline.com/the-wire/qscthechapelsf",
      configuration: "Main music room",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["The Warfield", "Warfield"],
    metro: "sf",
    description:
      "Former vaudeville and movie palace, now a concert theater with a balcony.",
    source: "https://www.thewarfieldtheatre.com/venue-info",
    capacity: {
      min: 2250,
      max: 2250,
      source: "https://www.thewarfieldtheatre.com/venue-info",
      configuration: "Concert configuration varies",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["The Fillmore", "Fillmore"],
    metro: "sf",
    description: "Historic San Francisco concert hall.",
    source:
      "https://promo-img.livenation.com/clubco/clubupload/16388/foodpdf.pdf",
    capacity: {
      min: 1100,
      max: 1100,
      source:
        "https://promo-img.livenation.com/clubco/clubupload/16388/foodpdf.pdf",
      configuration: "Published technical-pack capacity",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Rickshaw Stop"],
    metro: "sf",
    description:
      "Former TV studio with high ceilings and a mezzanine above the main music room.",
    source: "https://rickshawstop.com/about/",
    capacity: {
      min: 350,
      max: 400,
      source: "https://www.jambase.com/venue/rickshaw-stop",
      configuration: "Published listings vary: 350–400",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Great American Music Hall", "GAMH"],
    metro: "sf",
    description:
      "Ornate historic music hall with a standing floor, balcony, and modern concert sound system.",
    source: "https://www.sfuva.com/great-american-music-hall",
    capacity: {
      min: 650,
      max: 650,
      source: "https://www.sfuva.com/great-american-music-hall",
      configuration: "Standing",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Swedish American Hall"],
    metro: "sf",
    description: "Historic hall with separate event rooms above Cafe du Nord.",
    source:
      "https://www.swedishamericanhall.com/swedish-american-hall-weddings-fb",
    capacity: {
      min: 225,
      max: 300,
      source:
        "https://www.swedishamericanhall.com/swedish-american-hall-weddings-fb",
      configuration: "Freja Hall: 225 theater seats / 300 standing",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Baby’s All Right", "Baby's All Right"],
    metro: "nyc",
    description: "Small live-music room with its own bar in Williamsburg.",
    source: "https://babysallright.com/s/BabysBackline.pdf",
    capacity: {
      min: 280,
      max: 280,
      source: "https://babysallright.com/s/BabysBackline.pdf",
      configuration: "Live room",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Knockdown Center"],
    metro: "nyc",
    locality: "Queens",
    address: "52-19 Flushing Avenue, Queens, NY",
    addressSource: "https://merch.knockdown.center/pages/shipping-returns",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=52-19+Flushing+Avenue%2C+Maspeth%2C+NY&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    localityAliases: ["Maspeth"],
    streetAliases: ["52-19 Flushing Avenue 1"],
    lat: 40.71455693, lng: -73.91414486,
    locationApproximate: true,
    description:
      "Large converted industrial venue in Maspeth, with an atrium used for concerts and dance events.",
    source: "https://grayarea.co/venues/the-knockdown-center/spotlight",
    capacity: {
      min: 3100,
      max: 3100,
      source: "https://grayarea.co/venues/the-knockdown-center/spotlight",
      configuration: "Atrium; other rooms differ",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Culture Room"],
    metro: "miami",
    description:
      "Fort Lauderdale live-music club with a standing floor and balcony.",
    source: "https://artistandfan.com/venues/venues/view/culture-room",
    capacity: {
      min: 650,
      max: 650,
      source: "https://artistandfan.com/venues/venues/view/culture-room",
      configuration: "Standing and balcony",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Do Not Sit On The Furniture"],
    metro: "miami",
    locality: "Miami Beach",
    address: "423 16th Street, Miami Beach, FL 33139",
    lat: 25.7892744, lng: -80.1322871,
    locationSource: "https://www.openstreetmap.org/way/1178292587",
    locationSourceName: "OpenStreetMap venue",
    addressSource: "https://www.donotsitonthefurniture.com/",
    description: "Electronic music nightclub on 16th Street in Miami Beach.",
    source: "https://www.donotsitonthefurniture.com/",
  },
  {
    names: ["Jolene Downtown", "Jolene Sound Room", "Jolene Sound Room Miami"],
    metro: "miami",
    locality: "Miami",
    address: "200 East Flagler Street, Miami, FL 33131",
    lat: 25.7741496, lng: -80.1899375,
    locationSource: "https://www.openstreetmap.org/node/6085440636",
    locationSourceName: "OpenStreetMap street address",
    addressSource: "https://jolenesoundroom.com/miami/",
    description: "Lower-level sound room for dance music in downtown Miami.",
    source: "https://jolenesoundroom.com/miami/",
    locationApproximate: true,
  },
  {
    names: ["Floyd Miami", "Floyd"],
    metro: "miami",
    locality: "Miami",
    address: "34 Northeast 11th Street, Miami, FL 33132",
    lat: 25.7846692, lng: -80.1930521,
    locationSource: "https://www.openstreetmap.org/node/10959342065",
    locationSourceName: "OpenStreetMap venue",
    addressSource: "https://www.floydmiami.com/",
    description: "Intimate music room on Northeast 11th Street in downtown Miami.",
    source: "https://www.floydmiami.com/",
  },
  {
    names: ["LIV Nightclub", "LIV Nightclub Miami"],
    metro: "miami",
    locality: "Miami Beach",
    localityAliases: ["Miami"],
    address: "4441 Collins Avenue, Miami Beach, FL 33140",
    lat: 25.8177229, lng: -80.1223802,
    locationSource: "https://www.openstreetmap.org/node/11586518869",
    locationSourceName: "OpenStreetMap venue",
    addressSource: "https://www.livnightclub.com/miami",
    description: "Nightclub inside Fontainebleau Miami Beach.",
    source: "https://www.livnightclub.com/miami",
  },
  {
    names: ["ZeyZey"],
    metro: "miami",
    description: "Outdoor Miami live-music and DJ venue with food vendors.",
    source: "https://www.indieonthemove.com/venues/zeyzey-miami-florida",
    capacity: {
      min: 1000,
      max: 1200,
      source: "https://www.indieonthemove.com/venues/zeyzey-miami-florida",
      configuration: "Outdoor main stage; published estimates vary",
      approximate: true,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Market Hotel"],
    metro: "nyc",
    description:
      "Independent upstairs music venue in a former bank building in Bushwick.",
    source: "https://www.markethotel.org/about",
    capacity: null,
  },
  {
    names: ["99 Scott"],
    metro: "nyc",
    locality: "Brooklyn",
    address: "99 Scott Avenue, Brooklyn, NY",
    addressSource: "https://www.99scott.com/about",
    locationSource: "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=99+Scott+Avenue%2C+Brooklyn%2C+NY&benchmark=Public_AR_Current&format=json",
    locationSourceName: "US Census address geocoder",
    lat: 40.71086464, lng: -73.92323910,
    locationApproximate: true,
    description:
      "Industrial event space with a high-ceilinged main room, large windows, and a separate courtyard.",
    source: "https://www.99scott.com/spaces/main-room",
    capacity: {
      min: 900,
      max: 900,
      source: "https://www.99scott.com/spaces/main-room",
      configuration: "Main room, standing; courtyard not included",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Fox Theater", "Fox Theater - Oakland", "Fox Theater Oakland"],
    metro: "sf",
    description:
      "Restored Uptown Oakland theater with ornate original interiors and a modern concert sound system.",
    source: "https://thefoxoakland.com/",
    capacity: {
      min: 2800,
      max: 2800,
      source: "https://thefoxoakland.com/",
      configuration: "Maximum concert configuration",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Lagniappe"],
    metro: "miami",
    description:
      "Miami venue with live music every night, including jazz residencies.",
    source: "https://www.lagniappehouse.com/music-schedule.html",
    capacity: null,
  },
  {
    names: ["Miami Beach Bandshell"],
    metro: "miami",
    description:
      "Open-air theater built in 1961, hosting concerts and festivals in North Beach.",
    source:
      "https://www.miamibeachfl.gov/city-hall/parks-and-recreation/rentals/north-shore-bandshell-rentals/",
    capacity: null,
  },
  {
    names: ["Bowery Ballroom"],
    metro: "nyc",
    description: "Concert hall with a wraparound balcony and a mezzanine bar.",
    source: "https://elegantaffairscaterers.com/locations/bowery-ballroom/",
    capacity: null,
  },
  {
    names: ["The Independent", "Independent"],
    metro: "sf",
    description:
      "Divisadero Street music club with viewing platforms and a second-floor balcony; hosts both emerging and established artists.",
    source: "https://www.anotherplanetevents.com/the-independent-sf",
    capacity: {
      min: 500,
      max: 500,
      source: "https://www.anotherplanetevents.com/the-independent-sf",
      configuration: "500 standing / 300 seated",
      approximate: false,
      verifiedAt: "2026-10-02",
    },
  },
  {
    names: ["Cafe du Nord"],
    metro: "sf",
    description:
      "Live-music club at the Swedish American Hall complex on Market Street.",
    source: "https://cafedunord.com/",
    capacity: null,
  },
];

const normalize = (name) =>
  String(name || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");
const streetKey = (address) => normalize(address.split(",")[0]
  .replace(/\b(Northwest|Northeast|Southwest|Southeast)\b/gi, word =>
    word.slice(0, 1) + (word.toLowerCase().endsWith("west") ? "W" : "E"))
  .replace(/\bStreet\b/gi, "St")
  .replace(/\bAvenue\b/gi, "Ave")
  .replace(/\bCourt\b/gi, "Ct"));

const profiles = new Map(
  venueProfiles.flatMap((p) =>
    p.names.map((name) => [`${p.metro}:${normalize(name)}`, p]),
  ),
);
export function enrichVenue(venue, metro) {
  if (!venue) return venue;
  const p = profiles.get(`${venue.metro || metro}:${normalize(venue.name)}`);
  if (!p) return venue;
  // A named sub-room must never inherit the full venue's occupancy.
  const capacity = venue.capacity || (!venue.room ? p.capacity : null);
  const knownCoordinates = Number.isFinite(venue.lat) && Number.isFinite(venue.lng);
  const localityMatches = !venue.locality || [p.locality, ...(p.localityAliases || [])]
    .some(locality => normalize(venue.locality) === normalize(locality));
  const streetMatches = !venue.address || [p.address, ...(p.streetAliases || [])]
    .some(address => address && streetKey(venue.address) === streetKey(address));
  const useLocation = !knownCoordinates && Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
    localityMatches && streetMatches;
  return {
    ...venue,
    capacity,
    ...(useLocation ? {lat:p.lat,lng:p.lng,address:venue.address||p.address,locality:p.locality||venue.locality,locationSource:p.locationSource,locationApproximate:!!p.locationApproximate} : {}),
    description: venue.description || p.description,
    descriptionSource: venue.descriptionSource || (!venue.description ? p.source : undefined),
    provenance: {...venue.provenance,
      ...(useLocation ? {coordinates:{secondary:true,sources:[{name:p.locationSourceName,url:p.locationSource},...(p.addressSource?[{name:"Official venue address",url:p.addressSource}]:[])],match:p.locationApproximate?"Verified venue address; approximate street-address pin":"Venue name and address matched to a published map"}} : {}),
      ...((p.description && (!venue.description || venue.descriptionSource===p.source)) ? {description:{secondary:true,sources:[{name:"Venue reference",url:p.source}],match:"Researched venue name and metro"}} : {}),
      ...((!venue.capacity || venue.capacity.source===p.capacity?.source) && capacity ? {capacity:{secondary:true,sources:[{name:"Capacity reference",url:capacity.source||p.source}],match:"Researched venue name and metro; whole venue"}} : {})},
  };
}
export function enrichEventVenue(event) {
  const venue = enrichVenue(event.venue, event.metro);
  return venue === event.venue ? event : { ...event, venue };
}

// Older list snapshots can contain nulls; they must not erase newer venue facts.
export function mergeVenueRecords(...records) {
  const merged = {};
  for (const record of records) for (const [key,value] of Object.entries(record||{})) {
    if (value != null && value !== "") merged[key] = key === "provenance" ? {...merged[key],...value} : value;
  }
  return merged;
}
