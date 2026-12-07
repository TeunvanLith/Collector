// ProGH definitions from the supplied C/P CSVs. Applied only to explicitly chosen ProGH presets.
// Conflicting definitions retain a warning; no device commands or universal fault thresholds.
export const proghParameters = {
  "C00": {
    "label": "Temperatuur warmtewisselaar Bron",
    "register": 200,
    "unit": "°C",
    "access": "read"
  },
  "C01": {
    "label": "Compressor uitlaat temperatuur",
    "register": 201,
    "unit": "°C",
    "access": "read"
  },
  "C02": {
    "label": "Omgevingstemperatuur",
    "register": 202,
    "unit": "°C",
    "access": "read"
  },
  "C03": {
    "label": "Aanzuigtemperatuur Compressor",
    "register": 203,
    "unit": "°C",
    "access": "read"
  },
  "C04": {
    "label": "Watertemperatuur buffertank",
    "register": 204,
    "unit": "°C",
    "access": "read"
  },
  "C05": {
    "label": "Temperatuur CV uit",
    "register": 205,
    "unit": "°C",
    "access": "read"
  },
  "C06": {
    "label": "Solar temperatuur",
    "register": 206,
    "unit": "°C",
    "access": "read"
  },
  "C07": {
    "label": "Temperatuur Bron In",
    "register": 207,
    "unit": "°C",
    "access": "read"
  },
  "C08": {
    "label": "Temperatuur Bron Uit",
    "register": 208,
    "unit": "°C",
    "access": "read"
  },
  "C09": {
    "label": "Stroom Compressor in A",
    "register": 209,
    "unit": "A",
    "access": "read"
  },
  "C10": {
    "label": "Hoge drukwaarde",
    "register": 210,
    "unit": "MPa",
    "access": "read"
  },
  "C11": {
    "label": "Lage drukwaarde",
    "register": 211,
    "unit": "MPa",
    "access": "read"
  },
  "C12": {
    "label": "Watervolume Bron",
    "register": 212,
    "unit": "L/min",
    "access": "read"
  },
  "C13": {
    "label": "Watervolume CV",
    "register": 213,
    "unit": "L/min",
    "access": "read"
  },
  "C14": {
    "label": "P03 Status Bron Lucht/Water",
    "register": 214,
    "warning": "Broncodering verschilt van P03. Verifieer de betekenis bij de regelaar.",
    "access": "read"
  },
  "C15": {
    "label": "MC6 VloerTemp",
    "register": 215,
    "unit": "°C",
    "access": "read"
  },
  "C16": {
    "label": "MC6 Luchtvochtigheid",
    "register": 216,
    "unit": "%",
    "access": "read"
  },
  "C17": {
    "label": "MC6 Verwarming Status",
    "register": 217,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "read"
  },
  "C18": {
    "label": "MC6 Koel Status",
    "register": 218,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "read"
  },
  "C19": {
    "label": "P08 Status Warmtapwater",
    "register": 219,
    "valueLabels": {
      "0": "Vrijgegeven",
      "1": "Uitgeschakeld"
    },
    "access": "read"
  },
  "C20": {
    "label": "P09 Status",
    "register": 220,
    "valueLabels": {
      "0": "Vrijgegeven",
      "1": "Uitgeschakeld"
    },
    "access": "read"
  },
  "C21": {
    "label": "P10 Status",
    "register": 221,
    "valueLabels": {
      "0": "Vrijgegeven",
      "1": "Uitgeschakeld"
    },
    "access": "read"
  },
  "C22": {
    "label": "Hogedrukschakelaar status",
    "register": 222,
    "valueLabels": {
      "0": "Geen contact",
      "1": "Contact"
    },
    "access": "read"
  },
  "C23": {
    "label": "Lagedrukschakelaar status",
    "register": 223,
    "valueLabels": {
      "0": "Geen contact",
      "1": "Contact"
    },
    "access": "read"
  },
  "C24": {
    "label": "2e hogedrukschakelaar status",
    "register": 224,
    "valueLabels": {
      "0": "Geen contact",
      "1": "Contact"
    },
    "access": "read"
  },
  "C25": {
    "label": "Interne waterstroomschakelaar",
    "register": 225,
    "valueLabels": {
      "0": "Geen contact",
      "1": "Contact"
    },
    "access": "read"
  },
  "C26": {
    "label": "Externe waterstroomschakelaar",
    "register": 226,
    "valueLabels": {
      "0": "Geen contact",
      "1": "Contact"
    },
    "access": "read"
  },
  "C27": {
    "label": "Compressorfrequentie",
    "register": 227,
    "unit": "Hz",
    "access": "read"
  },
  "C29": {
    "label": "Ventilator motor",
    "register": 229,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "read"
  },
  "C30": {
    "label": "Elektrische klep 1",
    "register": 230,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "read"
  },
  "C31": {
    "label": "Elektrische klep 2",
    "register": 231,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "read"
  },
  "C32": {
    "label": "Elektrische klep 3",
    "register": 232,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "read"
  },
  "C33": {
    "label": "Elektrische klep 4",
    "register": 233,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "read"
  },
  "C34": {
    "label": "C4 waterpomp",
    "register": 234,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "read"
  },
  "C35": {
    "label": "C5 waterpomp",
    "register": 235,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "read"
  },
  "C36": {
    "label": "C6 waterpomp",
    "register": 236,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "read"
  },
  "C37": {
    "label": "Aantal dagen sinds laatste ontsmetting",
    "register": 237,
    "unit": "dagen",
    "access": "read"
  },
  "C38": {
    "label": "Buitentemperatuur modulair",
    "register": 238,
    "unit": "°C",
    "access": "read"
  },
  "C39": {
    "label": "Graden opening expansie ventiel 1",
    "register": 239,
    "access": "read"
  },
  "C40": {
    "label": "Graden opening expansie ventiel 2",
    "register": 240,
    "access": "read"
  },
  "C41": {
    "label": "Warmtapwater 2 actuele temperatuur",
    "register": 241,
    "unit": "°C",
    "access": "read"
  },
  "C42": {
    "label": "COP/EER",
    "register": 242,
    "access": "read"
  },
  "C43": {
    "label": "Functie retourneren smeerolie compressor",
    "register": 243,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "read"
  },
  "C44": {
    "label": "Ventilator type",
    "register": 244,
    "access": "read"
  },
  "C45": {
    "label": "EC ventilatormotor 1 snelheid",
    "register": 245,
    "unit": "rpm",
    "access": "read"
  },
  "C46": {
    "label": "EC ventilatormotor 2 snelheid",
    "register": 246,
    "unit": "rpm",
    "access": "read"
  },
  "C47": {
    "label": "Circulatiepomp type",
    "register": 247,
    "access": "read"
  },
  "C48": {
    "label": "Circulatiepomp 1 snelheid C4",
    "register": 248,
    "unit": "%",
    "scale": 10,
    "access": "read"
  },
  "C49": {
    "label": "Circulatiepomp 1 snelheid C6",
    "register": 249,
    "unit": "%",
    "scale": 10,
    "access": "read"
  },
  "C50": {
    "label": "Inductor AC stroom A",
    "register": 250,
    "unit": "A",
    "access": "read"
  },
  "C51": {
    "label": "Status Driver",
    "register": 251,
    "access": "read"
  },
  "C52": {
    "label": "Compressor uitschakel code",
    "register": 252,
    "access": "read"
  },
  "C53": {
    "label": "Driver toegestane hoogste frequentie",
    "register": 253,
    "unit": "Hz",
    "access": "read"
  },
  "C54": {
    "label": "Reduceer frequentie temperatuur instelling",
    "register": 254,
    "warning": "Eenheid niet eenduidig. Controleer de registerdefinitie.",
    "access": "read"
  },
  "C55": {
    "label": "Inputwaarde AC spanning V",
    "register": 255,
    "unit": "V",
    "access": "read"
  },
  "C56": {
    "label": "Inputwaarde AC stroom A",
    "register": 256,
    "unit": "A",
    "access": "read"
  },
  "C57": {
    "label": "Compressor fase stroom A",
    "register": 257,
    "unit": "A",
    "access": "read"
  },
  "C58": {
    "label": "Bus draad voltage",
    "register": 258,
    "unit": "V",
    "access": "read"
  },
  "C59": {
    "label": "Ventilator shutdown code",
    "register": 259,
    "access": "read"
  },
  "C60": {
    "label": "IPM temperatuur",
    "register": 260,
    "unit": "°C",
    "access": "read"
  },
  "C61": {
    "label": "Compressor totale looptijd",
    "register": 261,
    "warning": "Draaiurenteller: uren of samengestelde dagen/uren. Verifieer de omrekening.",
    "access": "read"
  },
  "C62": {
    "label": "E-heater compensatie vermogen",
    "register": 262,
    "unit": "W",
    "access": "read"
  },
  "C63": {
    "label": "din6 CV verwarming modus klep",
    "register": 263,
    "access": "read"
  },
  "C64": {
    "label": "din7 CV koelen modus klep",
    "register": 264,
    "access": "read"
  },
  "C65": {
    "label": "E-meter Voltage",
    "register": 300,
    "unit": "V",
    "access": "read"
  },
  "C66": {
    "label": "E-meter Stroom",
    "register": 302,
    "unit": "A",
    "access": "read"
  },
  "C67": {
    "label": "E-meter Frequentie",
    "register": 304,
    "unit": "Hz",
    "access": "read"
  },
  "C68": {
    "label": "E-meter afgenomen vermogen",
    "register": 306,
    "warning": "Vermogen of energieteller: de lijst noemt kWh, de testdata W. Stel de juiste eenheid in.",
    "access": "read"
  },
  "C69": {
    "label": "Warmtemeter T1 temperatuur in",
    "register": 310,
    "unit": "°C",
    "access": "read"
  },
  "C70": {
    "label": "Warmtemeter T2 temperatuur uit",
    "register": 312,
    "unit": "°C",
    "access": "read"
  },
  "C71": {
    "label": "Warmtemeter T1 T2 Temperatuurverschil",
    "register": 314,
    "unit": "K",
    "access": "read"
  },
  "C72": {
    "label": "CV vermogen ondersteunende heater",
    "register": 316,
    "unit": "W",
    "access": "read"
  },
  "C73": {
    "label": "Warmtemeter levering warmte",
    "register": 318,
    "unit": "kWh",
    "access": "read"
  },
  "C74": {
    "label": "Warmtemeter levering koeling",
    "register": 320,
    "unit": "kWh",
    "access": "read"
  },
  "C75": {
    "label": "Warmtemeter Alarm",
    "register": 321,
    "access": "read"
  },
  "C76": {
    "label": "Water meter Flow",
    "register": 322,
    "unit": "m³/h",
    "access": "read"
  },
  "C77": {
    "label": "Water meter Cumulatief Flow",
    "register": 323,
    "unit": "m³",
    "access": "read"
  },
  "C78": {
    "label": "Bestelnummer",
    "register": 325,
    "access": "read"
  },
  "C79": {
    "label": "Modelcode",
    "register": 326,
    "access": "read"
  },
  "C80": {
    "label": "Binnentemperatuur thermostaat",
    "register": 327,
    "unit": "°C",
    "access": "read"
  },
  "C81": {
    "label": "Luchtvochtigheid thermostaat",
    "register": 328,
    "unit": "%",
    "access": "read"
  },
  "C82": {
    "label": "Dauwpunttemperatuur",
    "register": 329,
    "unit": "°C",
    "access": "read"
  },
  "X01": {
    "label": "Huidige SWW-temperatuur",
    "register": 280,
    "unit": "°C",
    "access": "read"
  },
  "X02": {
    "label": "Huidige verwarmings-AC-temperatuur",
    "register": 281,
    "unit": "°C",
    "access": "read"
  },
  "X03": {
    "label": "Huidige koel-AC-temperatuur",
    "register": 282,
    "unit": "°C",
    "access": "read"
  },
  "X04": {
    "label": "Foutmelding unit 1: ERR1",
    "register": 283,
    "access": "read"
  },
  "X05": {
    "label": "Foutmelding unit 2: ERR2",
    "register": 284,
    "access": "read"
  },
  "X06": {
    "label": "Foutmelding unit 3: ERR3",
    "register": 285,
    "access": "read"
  },
  "X07": {
    "label": "Foutmelding unit 4: ERR4",
    "register": 286,
    "access": "read"
  },
  "X08": {
    "label": "Foutmelding unit 5: ERR5",
    "register": 287,
    "access": "read"
  },
  "X09": {
    "label": "Foutmelding unit 6: ERR6",
    "register": 288,
    "access": "read"
  },
  "P00": {
    "label": "Herstel na stroomuitval",
    "register": 0,
    "access": "readwrite"
  },
  "P01": {
    "label": "Selectie éénfase / driefase",
    "register": 1,
    "access": "readwrite"
  },
  "P02": {
    "label": "Selectie model DC of AC",
    "register": 2,
    "access": "readwrite"
  },
  "P03": {
    "label": "Warmtebron selectie",
    "register": 3,
    "warning": "Broncodering verschilt van C14. Verifieer de betekenis bij de regelaar.",
    "access": "readwrite"
  },
  "P04": {
    "label": "Regelmethode voor verwarming",
    "register": 4,
    "access": "readwrite"
  },
  "P05": {
    "label": "Ontdooi-methode selectie",
    "register": 5,
    "access": "readwrite"
  },
  "P06": {
    "label": "G4 functie-instelling",
    "register": 6,
    "access": "readwrite"
  },
  "P07": {
    "label": "Frequentieregelmethode",
    "register": 7,
    "access": "readwrite"
  },
  "P08": {
    "label": "DHW validatie",
    "register": 8,
    "valueLabels": {
      "0": "Vrijgegeven",
      "1": "Uitgeschakeld"
    },
    "access": "readwrite"
  },
  "P09": {
    "label": "Airco + verwarming validatie",
    "register": 9,
    "valueLabels": {
      "0": "Vrijgegeven",
      "1": "Uitgeschakeld"
    },
    "access": "readwrite"
  },
  "P10": {
    "label": "Airco + koeling validatie",
    "register": 10,
    "valueLabels": {
      "0": "Vrijgegeven",
      "1": "Uitgeschakeld"
    },
    "access": "readwrite"
  },
  "P11": {
    "label": "DHW warmwatertemp hysterese",
    "register": 11,
    "unit": "K",
    "access": "readwrite"
  },
  "P12": {
    "label": "Verwarmingstemperatuur hysterese",
    "register": 12,
    "unit": "K",
    "access": "readwrite"
  },
  "P13": {
    "label": "G2-klepfunctie",
    "register": 13,
    "access": "readwrite"
  },
  "P14": {
    "label": "Doel binnentemperatuur",
    "register": 14,
    "unit": "°C",
    "access": "readwrite"
  },
  "P15": {
    "label": "30°C AC retourwater uitlaattemp (EEV)",
    "register": 15,
    "access": "readwrite"
  },
  "P16": {
    "label": "45°C AC retourwater uitlaattemp (EEV)",
    "register": 16,
    "access": "readwrite"
  },
  "P17": {
    "label": "30°C GEO retourwater uitlaattemp (EEV)",
    "register": 17,
    "access": "readwrite"
  },
  "P18": {
    "label": "45°C GEO retourwater uitlaattemp (EEV)",
    "register": 18,
    "access": "readwrite"
  },
  "P19": {
    "label": "Langste tellerperiode",
    "register": 19,
    "access": "readwrite"
  },
  "P27": {
    "label": "Maximaal percentage compressortoerental",
    "register": 27,
    "unit": "%",
    "access": "readwrite"
  },
  "P30": {
    "label": "Categorie ventilatormotor",
    "register": 30,
    "access": "readwrite"
  },
  "P31": {
    "label": "Maximale ventilatorsnelheid",
    "register": 31,
    "warning": "Schaal 1–10 of 10–100 is niet eenduidig. Controleer de eenheid en omrekening.",
    "access": "readwrite"
  },
  "P32": {
    "label": "C6 temperatuurverschilregeling",
    "register": 32,
    "unit": "K",
    "access": "readwrite"
  },
  "P33": {
    "label": "Minimale EC-pompsnelheid C6",
    "register": 33,
    "unit": "%",
    "access": "readwrite"
  },
  "P34": {
    "label": "Ontdooi-methode",
    "register": 34,
    "access": "readwrite"
  },
  "P35": {
    "label": "Ontdooi starttemperatuur",
    "register": 35,
    "unit": "°C",
    "access": "readwrite"
  },
  "P36": {
    "label": "Ontdooi interval-multiplicator",
    "register": 36,
    "access": "readwrite"
  },
  "P37": {
    "label": "Eerste ontdooiperiode",
    "register": 37,
    "unit": "min",
    "access": "readwrite"
  },
  "P38": {
    "label": "Ontdooi eindtemperatuur",
    "register": 38,
    "unit": "°C",
    "access": "readwrite"
  },
  "P39": {
    "label": "Verschil spoeltemperatuur voor ontdooistart",
    "register": 39,
    "unit": "K",
    "access": "readwrite"
  },
  "P40": {
    "label": "Startvertraging elektrisch element",
    "register": 40,
    "unit": "min",
    "access": "readwrite"
  },
  "P41": {
    "label": "SSR opstart-ramp",
    "register": 41,
    "unit": "min",
    "access": "readwrite"
  },
  "P42": {
    "label": "Automatische verwarmingsstarttemp",
    "register": 42,
    "unit": "°C",
    "access": "readwrite"
  },
  "P43": {
    "label": "Automatische koelstarttemp",
    "register": 43,
    "unit": "°C",
    "access": "readwrite"
  },
  "P45": {
    "label": "Toegestane ontdooispoeltemperatuur",
    "register": 45,
    "unit": "°C",
    "access": "readwrite"
  },
  "P47": {
    "label": "Begrenzing warmwatertoerental",
    "register": 47,
    "access": "readwrite"
  },
  "P48": {
    "label": "Maximale AU-verwarmingstemperatuur AC",
    "register": 48,
    "unit": "°C",
    "access": "readwrite"
  },
  "P49": {
    "label": "AU-verwarming offsettemperatuur AC",
    "register": 49,
    "unit": "°C",
    "access": "readwrite"
  },
  "P50": {
    "label": "Functieparameters magneetventiel",
    "register": 50,
    "access": "readwrite"
  },
  "P51": {
    "label": "Type selectie C4-waterpomp",
    "register": 51,
    "access": "readwrite"
  },
  "P52": {
    "label": "Werkingmodus waterpomp",
    "register": 52,
    "valueLabels": {
      "0": "Continu",
      "1": "Stop bij doeltemperatuur",
      "2": "15 min uit / 1 min aan"
    },
    "access": "readwrite"
  },
  "P53": {
    "label": "Minimale snelheid EC-waterpomp C4",
    "register": 53,
    "warning": "Bereik 20–80% en standaardwaarde 4 spreken elkaar tegen. Controleer de omrekening.",
    "access": "readwrite"
  },
  "P54": {
    "label": "Type selectie C5-waterpomp",
    "register": 54,
    "access": "readwrite"
  },
  "P55": {
    "label": "Inschakeltemp DHW elektrisch element",
    "register": 55,
    "unit": "°C",
    "access": "readwrite"
  },
  "P56": {
    "label": "Elektrische verwarmingsfunctie",
    "register": 56,
    "valueLabels": {
      "0": "Elektrisch element",
      "1": "Tweede warmtebron"
    },
    "access": "readwrite"
  },
  "P57": {
    "label": "Inschakeltemp AC elektrisch element",
    "register": 57,
    "unit": "°C",
    "access": "readwrite"
  },
  "P58": {
    "label": "Starttemp tweede warmtebron",
    "register": 58,
    "unit": "°C",
    "access": "readwrite"
  },
  "P59": {
    "label": "Vorstbeveiliging AC",
    "register": 59,
    "unit": "°C",
    "access": "readwrite"
  },
  "P60": {
    "label": "Interval dagen virusdoding",
    "register": 60,
    "unit": "dagen",
    "access": "readwrite"
  },
  "P61": {
    "label": "Starttijd virusdoding",
    "register": 61,
    "unit": "uur",
    "access": "readwrite"
  },
  "P62": {
    "label": "Vasthoudtijd virusdoding",
    "register": 62,
    "unit": "min",
    "warning": "Maximale vasthoudtijd is 99 of 360 minuten, afhankelijk van de definitie. Verifieer het bereik.",
    "access": "readwrite"
  },
  "P63": {
    "label": "Doeltemperatuur virusdoding",
    "register": 63,
    "unit": "°C",
    "access": "readwrite"
  },
  "P64": {
    "label": "Type selectie AC-waterstroomsensor",
    "register": 64,
    "access": "readwrite"
  },
  "P65": {
    "label": "Minimale AC-waterstroom",
    "register": 65,
    "unit": "L/min",
    "access": "readwrite"
  },
  "P66": {
    "label": "Type selectie bronwater-flowswitch",
    "register": 66,
    "access": "readwrite"
  },
  "P67": {
    "label": "Minimale waterstroom bronwater",
    "register": 67,
    "unit": "L/min",
    "access": "readwrite"
  },
  "P68": {
    "label": "Starttemp FREECOOLING luchtbron",
    "register": 68,
    "unit": "°C",
    "access": "readwrite"
  },
  "P69": {
    "label": "Extra temperatuurverschil voor volle FREECOOLING",
    "register": 69,
    "unit": "K",
    "access": "readwrite"
  },
  "P70": {
    "label": "Anti-freeze temp waterbron",
    "register": 70,
    "unit": "°C",
    "access": "readwrite"
  },
  "P71": {
    "label": "Maximale koeling insteltemp",
    "register": 71,
    "unit": "°C",
    "access": "readwrite"
  },
  "P72": {
    "label": "Maximale verwarming insteltemp",
    "register": 72,
    "unit": "°C",
    "access": "readwrite"
  },
  "P73": {
    "label": "Maximale DHW insteltemp",
    "register": 73,
    "unit": "°C",
    "access": "readwrite"
  },
  "P74": {
    "label": "Debug vaste werkfrequentie",
    "register": 74,
    "unit": "Hz",
    "access": "readwrite"
  },
  "P75": {
    "label": "Frequentieregeling modus",
    "register": 75,
    "valueLabels": {
      "0": "Handmatig",
      "1": "Automatisch"
    },
    "access": "readwrite"
  },
  "P76": {
    "label": "Handmatige EEV openingsgraad (verwarming)",
    "register": 76,
    "access": "readwrite"
  },
  "P77": {
    "label": "Handmatige EEV openingsgraad (koeling)",
    "register": 77,
    "access": "readwrite"
  },
  "P78": {
    "label": "EEV-regelmodus",
    "register": 78,
    "valueLabels": {
      "0": "Uit",
      "1": "Tabel",
      "2": "Handmatig",
      "3": "Automatisch"
    },
    "access": "readwrite"
  },
  "P79": {
    "label": "Doel oververhitting (verwarming)",
    "register": 79,
    "unit": "K",
    "access": "readwrite"
  },
  "P80": {
    "label": "Doel oververhitting (koeling)",
    "register": 80,
    "unit": "K",
    "access": "readwrite"
  },
  "P81": {
    "label": "Nachtmodus validatie",
    "register": 81,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "readwrite"
  },
  "P82": {
    "label": "Nachtmodus starttijd",
    "register": 82,
    "unit": "uur",
    "access": "readwrite"
  },
  "P83": {
    "label": "Nachtmodus eindtijd",
    "register": 83,
    "unit": "uur",
    "access": "readwrite"
  },
  "P88": {
    "label": "Modellikeuze",
    "register": 88,
    "access": "readwrite"
  },
  "P94": {
    "label": "Hogedruk/lagdruk-transmitter gebruiken?",
    "register": 94,
    "access": "readwrite"
  },
  "P95": {
    "label": "Delta T regeling C4-pomp",
    "register": 95,
    "unit": "K",
    "access": "readwrite"
  },
  "P96": {
    "label": "Compressor fabrikant 1",
    "register": 96,
    "access": "readwrite"
  },
  "P97": {
    "label": "Geforceerde sterilisatie",
    "register": 97,
    "access": "read"
  },
  "P98": {
    "label": "Systeemparameter herstel",
    "register": 98,
    "access": "read"
  },
  "P99": {
    "label": "Compressor fabrikant 2",
    "register": 99,
    "access": "readwrite"
  },
  "P100": {
    "label": "Validatie virusdodingsfunctie",
    "register": 100,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "readwrite"
  },
  "P101": {
    "label": "Max handmatige EEV opening",
    "register": 101,
    "access": "readwrite"
  },
  "P102": {
    "label": "EEV opening ontdooien handmatig",
    "register": 102,
    "access": "readwrite"
  },
  "P103": {
    "label": "Vermogen elektrisch AC-element",
    "register": 103,
    "unit": "W",
    "access": "readwrite"
  },
  "P104": {
    "label": "Temperatuureenheid C/F",
    "register": 104,
    "access": "readwrite"
  },
  "P105": {
    "label": "Validatie warmteterugwinning",
    "register": 105,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "readwrite"
  },
  "P106": {
    "label": "Nominale spanning AC-verwarming",
    "register": 106,
    "unit": "V",
    "access": "readwrite"
  },
  "P107": {
    "label": "Overdrachtcoëfficiënt AC-heater",
    "register": 107,
    "access": "readwrite"
  },
  "P108": {
    "label": "AC-spanningscompensatie",
    "register": 108,
    "access": "readwrite"
  },
  "P109": {
    "label": "Bereik insteltemp inlaat koeling",
    "register": 109,
    "access": "readwrite"
  },
  "P110": {
    "label": "Minimale AC-verwarmingsfrequentie",
    "register": 110,
    "unit": "Hz",
    "access": "readwrite"
  },
  "P111": {
    "label": "Thermostaat connectie",
    "register": 111,
    "valueLabels": {
      "0": "Niet gebruikt",
      "1": "DIN6 / DIN7",
      "2": "Thermostaat"
    },
    "access": "readwrite"
  },
  "P112": {
    "label": "SG-Ready functie aan/uit",
    "register": 112,
    "warning": "SG Ready: bitbetekenissen van 0–127 ontbreken. Alleen ruwe instelling.",
    "access": "readwrite"
  },
  "P113": {
    "label": "Advies inschakelen koeling",
    "register": 113,
    "unit": "°C",
    "access": "readwrite"
  },
  "P114": {
    "label": "Commandowaarde inschakelen koeling",
    "register": 114,
    "unit": "°C",
    "access": "readwrite"
  },
  "P115": {
    "label": "Advies inschakelen verwarming",
    "register": 115,
    "unit": "°C",
    "access": "readwrite"
  },
  "P116": {
    "label": "Commandowaarde inschakelen verwarming",
    "register": 116,
    "unit": "°C",
    "access": "readwrite"
  },
  "P117": {
    "label": "Advies inschakelen warm water",
    "register": 117,
    "unit": "°C",
    "access": "readwrite"
  },
  "P118": {
    "label": "Commandowaarde inschakelen warm water",
    "register": 118,
    "unit": "°C",
    "access": "readwrite"
  },
  "P119": {
    "label": "Eigen 485 adres",
    "register": 160,
    "warning": "Register 160; het toegestane adresbereik moet worden bevestigd.",
    "access": "read"
  },
  "P122": {
    "label": "Doelvochtigheid",
    "register": 122,
    "unit": "%",
    "access": "readwrite"
  },
  "P123": {
    "label": "Vochtheidscorrectiewaarde (C81)",
    "register": 123,
    "unit": "%",
    "access": "readwrite"
  },
  "P124": {
    "label": "Selectie van de meetmethode voor vochtigheid.\n0 = MC6\n1 = Warmtepomp",
    "register": 124,
    "valueLabels": {
      "0": "MC6",
      "1": "Warmtepomp"
    },
    "access": "readwrite"
  },
  "P125": {
    "label": "Correctiewaarde binnentemperatuur (C80)",
    "register": 125,
    "unit": "°C",
    "access": "readwrite"
  },
  "P140": {
    "label": "In- en uitschakelen",
    "register": 140,
    "warning": "Aan/uit-codering verschilt tussen de Nederlandse en Engelse parameterlijst. Verifieer bij de regelaar.",
    "access": "read"
  },
  "P141": {
    "label": "Bedrijfsmodus",
    "register": 141,
    "valueLabels": {
      "0": "Koelen",
      "1": "Verwarmen",
      "2": "Tapwater",
      "3": "Koelen + tapwater",
      "4": "Verwarmen + tapwater"
    },
    "access": "readwrite"
  },
  "P142": {
    "label": "Doeltemperatuur voor koeling",
    "register": 142,
    "unit": "°C",
    "access": "readwrite"
  },
  "P143": {
    "label": "Doeltemperatuur voor verwarming",
    "register": 143,
    "unit": "°C",
    "access": "readwrite"
  },
  "P144": {
    "label": "Doeltemperatuur voor warm tapwater",
    "register": 144,
    "unit": "°C",
    "access": "readwrite"
  },
  "P145": {
    "label": "Automatische modus voor verwarmen",
    "register": 145,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "readwrite"
  },
  "P146": {
    "label": "Automatische modus voor warm tapwater",
    "register": 146,
    "valueLabels": {
      "0": "Uit",
      "1": "Aan"
    },
    "access": "readwrite"
  }
};
