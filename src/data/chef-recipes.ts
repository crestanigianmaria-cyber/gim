import type {
  ChefCategory,
  ChefRecipe,
  DayKey,
  GroceryAisle,
  WeeklyChefPlan,
} from "@/types/app";

export const DAY_ORDER: { key: DayKey; label: string; short: string }[] = [
  { key: "lun", label: "Lunedì", short: "Lun" },
  { key: "mar", label: "Martedì", short: "Mar" },
  { key: "mer", label: "Mercoledì", short: "Mer" },
  { key: "gio", label: "Giovedì", short: "Gio" },
  { key: "ven", label: "Venerdì", short: "Ven" },
  { key: "sab", label: "Sabato", short: "Sab" },
  { key: "dom", label: "Domenica", short: "Dom" },
];

export function getTodayDayKey(): DayKey {
  const dow = new Date().getDay(); // 0=Sun..6=Sat
  const map: Record<number, DayKey> = {
    1: "lun",
    2: "mar",
    3: "mer",
    4: "gio",
    5: "ven",
    6: "sab",
    0: "dom",
  };
  return map[dow] || "lun";
}

export const CHEF_RECIPES: ChefRecipe[] = [
  // === PASTA & PRIMI PROTEICI ===
  {
    id: "r-pasta-ragu-tacchino",
    title: "Rigatoni al Ragù Bianco di Tacchino e Ricotta",
    mealType: "pranzo",
    category: "pasta",
    prepMinutes: 25,
    tags: ["veloce", "alto_proteico", "famiglia"],
    ingredientsFor5: [
      { name: "Rigatoni", amount: 500, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Macinato di tacchino", amount: 700, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Ricotta vaccina", amount: 250, unit: "g", aisle: "Latticini & Uova" },
      { name: "Cipolla e sedano", amount: 150, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO", amount: 4, unit: "cucchiai", aisle: "Dispensa & Pasta" },
      { name: "Parmigiano grattugiato", amount: 60, unit: "g", aisle: "Latticini & Uova" },
    ],
    chefSteps: [
      "Soffriggi cipolla e sedano tritati in olio EVO e rosola bene il macinato di tacchino.",
      "Cuoci i rigatoni al dente; stempera la ricotta con un mestolo di acqua di cottura.",
      "Salta la pasta in padella con ragù, crema di ricotta e parmigiano.",
    ],
    gianmariaTweak:
      "Prendi porzione normale di pasta (80g) ma raddoppia il mestolo di ragù e ricotta + 15g di parmigiano extra.",
    gianmariaMacros: { kcal: 760, protein: 58, carbs: 64, fat: 29 },
  },
  {
    id: "r-risotto-zucchine-gamberi",
    title: "Risotto Crema di Zucchine, Gamberi e Stracciatella",
    mealType: "pranzo",
    category: "pesce",
    prepMinutes: 30,
    tags: ["pesce", "cremoso", "famiglia"],
    ingredientsFor5: [
      { name: "Riso Carnaroli", amount: 420, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Code di gambero pulite", amount: 650, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Zucchine", amount: 500, unit: "g", aisle: "Ortofrutta" },
      { name: "Stracciatella o burrata", amount: 250, unit: "g", aisle: "Latticini & Uova" },
      { name: "Olio EVO", amount: 4, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Frulla metà delle zucchine cotte per fare una crema verde e lascia l'altra metà a rondelle.",
      "Tosta il riso, porta a cottura con brodo vegetale e unisci la crema di zucchine negli ultimi 5 minuti.",
      "Aggiungi i gamberi scottati a fuoco vivo e manteca a fuoco spento con olio e stracciatella.",
    ],
    gianmariaTweak:
      "Aggiungi più gamberi e un cucchiaio extra di stracciatella/olio EVO direttamente sul tuo piatto.",
    gianmariaMacros: { kcal: 720, protein: 46, carbs: 68, fat: 28 },
  },
  {
    id: "r-pasta-salmone-pistacchi",
    title: "Mezze Maniche al Salmone Fresco, Limone e Pistacchi",
    mealType: "pranzo",
    category: "pesce",
    prepMinutes: 20,
    tags: ["veloce", "pesce", "omega3"],
    ingredientsFor5: [
      { name: "Mezze maniche", amount: 450, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Filetto di salmone fresco", amount: 700, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Granella di pistacchi", amount: 60, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Limone non trattato", amount: 2, unit: "pz", aisle: "Ortofrutta" },
      { name: "Olio EVO", amount: 4, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Taglia il salmone a cubetti e scottalo 4 minuti in padella con olio EVO e scorza di limone.",
      "Scola la pasta al dente tenendo acqua di cottura e mantecala con il salmone.",
      "Impiatta con granella di pistacchi e un filo d'olio a crudo.",
    ],
    gianmariaTweak:
      "Prendi una quota abbondante di salmone (180g circa) e condisci con 1 cucchiaio extra di olio EVO + pistacchi.",
    gianmariaMacros: { kcal: 810, protein: 44, carbs: 62, fat: 42 },
  },
  {
    id: "r-pasta-tonno-olive-capperi",
    title: "Spaghettoni Tonno Fresco, Pomodorini, Olive e Capperi",
    mealType: "pranzo",
    category: "pesce",
    prepMinutes: 20,
    tags: ["veloce", "pesce", "alto_proteico"],
    ingredientsFor5: [
      { name: "Spaghettoni", amount: 450, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Tranci di tonno fresco", amount: 700, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Pomodorini datterini", amount: 400, unit: "g", aisle: "Ortofrutta" },
      { name: "Olive taggiasche e capperi", amount: 100, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Olio EVO", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Fai appassire i pomodorini con olio, aglio, olive e capperi.",
      "Aggiungi il tonno a dadoni solo negli ultimi 2 minuti per lasciarlo morbido.",
      "Salta gli spaghettoni nel sugo con prezzemolo fresco.",
    ],
    gianmariaTweak:
      "Prendi doppia quota di cubetti di tonno e un giro extra di olio EVO.",
    gianmariaMacros: { kcal: 740, protein: 50, carbs: 65, fat: 30 },
  },
  {
    id: "r-gnocchi-pesto-pollo",
    title: "Gnocchi al Pesto Leggero con Straccetti di Pollo e Fagiolini",
    mealType: "pranzo",
    category: "pasta",
    prepMinutes: 20,
    tags: ["veloce", "alto_proteico", "famiglia"],
    ingredientsFor5: [
      { name: "Gnocchi di patate", amount: 900, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Petto di pollo a straccetti", amount: 750, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Pesto alla genovese", amount: 180, unit: "g", aisle: "Latticini & Uova" },
      { name: "Fagiolini freschi o surgelati", amount: 300, unit: "g", aisle: "Ortofrutta" },
    ],
    chefSteps: [
      "Cuoci i fagiolini in acqua bollente e poi tuffaci gli gnocchi per 2 minuti.",
      "Nel frattempo rosola gli straccetti di pollo in padella con un pizzico di sale.",
      "Unisci tutto fuori dal fuoco con il pesto allungato con poca acqua di cottura.",
    ],
    gianmariaTweak:
      "Piatto già completo: aggiungi extra pollo (200g) e 1 cucchiaio in più di pesto/olio per i grassi buoni.",
    gianmariaMacros: { kcal: 790, protein: 56, carbs: 64, fat: 34 },
  },
  {
    id: "r-pasta-carbonara-pollo",
    title: "Tonnarelli alla Carbonara di Casa (con Petto di Pollo o Guanciale)",
    mealType: "pranzo",
    category: "pasta",
    prepMinutes: 20,
    tags: ["veloce", "comfort", "alto_proteico"],
    ingredientsFor5: [
      { name: "Tonnarelli o spaghetti", amount: 450, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Uova intere", amount: 6, unit: "pz", aisle: "Latticini & Uova" },
      { name: "Tuorli", amount: 3, unit: "pz", aisle: "Latticini & Uova" },
      { name: "Guanciale o pancetta a cubetti", amount: 220, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Pecorino e Parmigiano", amount: 140, unit: "g", aisle: "Latticini & Uova" },
    ],
    chefSteps: [
      "Rosola il guanciale finché diventa croccante e tieni il grasso in padella.",
      "Sbatti uova, tuorli, formaggi e pepe nero in una ciotola.",
      "Scola la pasta, mescola fuori dal fuoco con la crema d'uovo e poca acqua di cottura.",
    ],
    gianmariaTweak:
      "Abbina 150g di petto di pollo grigliato veloce o 150g di fiocchi di latte a parte per arrivare a 55g+ di proteine.",
    gianmariaMacros: { kcal: 880, protein: 55, carbs: 64, fat: 44 },
  },
  {
    id: "r-orzo-pollo-pesto-pomodorini",
    title: "Insalata Calda di Orzo (o Farro), Pollo Arrosto, Mozzarella e Pomodorini",
    mealType: "pranzo",
    category: "piatto_unico",
    prepMinutes: 25,
    tags: ["veloce", "alto_proteico", "meal_prep"],
    ingredientsFor5: [
      { name: "Orzo perlato o farro", amount: 400, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Petto di pollo a tocchetti", amount: 800, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Mozzarelline", amount: 300, unit: "g", aisle: "Latticini & Uova" },
      { name: "Pomodorini e rucola", amount: 350, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Lessa l'orzo in acqua salata e intanto cuoci i tocchetti di pollo con rosmarino e limone.",
      "Condisci in una ciotola capiente con pomodorini, rucola, mozzarelline e olio EVO.",
    ],
    gianmariaTweak:
      "Prendi una porzione abbondante di pollo e mozzarelline, poi aggiungi mezzo avocado o 20g di noci.",
    gianmariaMacros: { kcal: 780, protein: 58, carbs: 58, fat: 35 },
  },
  {
    id: "r-lasagne-ragu-ricotta",
    title: "Lasagne Veloci al Ragù Magro, Besciamella Leggera e Ricotta",
    mealType: "pranzo",
    category: "weekend",
    prepMinutes: 45,
    tags: ["weekend", "famiglia", "comfort"],
    ingredientsFor5: [
      { name: "Sfoglie per lasagne fresche", amount: 400, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Macinato scelto di manzo", amount: 750, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Passata di pomodoro", amount: 700, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Ricotta vaccina", amount: 300, unit: "g", aisle: "Latticini & Uova" },
      { name: "Mozzarella per pizza", amount: 250, unit: "g", aisle: "Latticini & Uova" },
      { name: "Parmigiano", amount: 80, unit: "g", aisle: "Latticini & Uova" },
    ],
    chefSteps: [
      "Prepara un ragù veloce con macinato, passata di pomodoro e odori (20 min).",
      "Alterna sfoglie, ragù, cucchiaiate di ricotta (al posto di troppa besciamella) e mozzarella.",
      "Inforna a 190°C per 25 minuti finché fa la crosticina.",
    ],
    gianmariaTweak:
      "Ottimo piatto della domenica! Se vuoi spingere le proteine, aggiungi un piccolo contorno di bresaola o parmigiano.",
    gianmariaMacros: { kcal: 890, protein: 56, carbs: 62, fat: 45 },
  },

  // === CARNE (CENA & PRANZO) ===
  {
    id: "r-tagliata-manzo-patate",
    title: "Tagliata di Manzo con Rucola, Grana e Patate al Rosmarino",
    mealType: "cena",
    category: "carne",
    prepMinutes: 30,
    tags: ["alto_proteico", "famiglia", "senza_sbatti"],
    ingredientsFor5: [
      { name: "Controfiletto o entrecôte di manzo", amount: 1100, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Patate gialle", amount: 1000, unit: "g", aisle: "Ortofrutta" },
      { name: "Rucola fresca", amount: 150, unit: "g", aisle: "Ortofrutta" },
      { name: "Scaglie di Grana Padano", amount: 100, unit: "g", aisle: "Latticini & Uova" },
      { name: "Olio EVO", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Taglia le patate a cubetti e cuocile in forno o friggitrice ad aria per 25 min con olio e rosmarino.",
      "Cuoci la carne su piastra rovente 3 minuti per lato, lascia riposare 5 minuti e taglia a fette.",
      "Servi su letto di rucola, scaglie di Grana e olio EVO.",
    ],
    gianmariaTweak:
      "Prendi ~260g di tagliata + abbondanti scaglie di Grana e 2 cucchiai d'olio EVO sulle patate.",
    gianmariaMacros: { kcal: 820, protein: 66, carbs: 42, fat: 42 },
  },
  {
    id: "r-pollo-limone-patate-forno",
    title: "Cosce e Sovracosce di Pollo al Forno con Limone, Olive e Patate",
    mealType: "cena",
    category: "carne",
    prepMinutes: 40,
    tags: ["teglia_unica", "famiglia", "alto_proteico"],
    ingredientsFor5: [
      { name: "Sovracosce di pollo disossate", amount: 1200, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Patate", amount: 900, unit: "g", aisle: "Ortofrutta" },
      { name: "Olive verdi/nere", amount: 120, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Limone e rosmarino", amount: 2, unit: "pz", aisle: "Ortofrutta" },
      { name: "Olio EVO", amount: 4, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Metti tutto in una teglia grande: patate a spicchi, pollo condito con olio, succo di limone, sale e rosmarino.",
      "Inforna a 200°C per 35-40 minuti girando a metà cottura.",
    ],
    gianmariaTweak:
      "Prendi 2 sovracosce intere (~280g) con il fondo di cottura saporito + insalata condita con olio EVO.",
    gianmariaMacros: { kcal: 790, protein: 58, carbs: 40, fat: 43 },
  },
  {
    id: "r-polpette-sugo-piselli",
    title: "Polpette di Manzo e Maiale al Sugo con Piselli e Pane Tostato",
    mealType: "cena",
    category: "carne",
    prepMinutes: 35,
    tags: ["famiglia", "comfort", "alto_proteico"],
    ingredientsFor5: [
      { name: "Macinato misto scelto", amount: 950, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Uova", amount: 2, unit: "pz", aisle: "Latticini & Uova" },
      { name: "Passata di pomodoro", amount: 700, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Piselli surgelati", amount: 350, unit: "g", aisle: "Ortofrutta" },
      { name: "Parmigiano + pangrattato", amount: 120, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Pane casereccio", amount: 300, unit: "g", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Impasta macinato, uova, parmigiano e poco pangrattato; forma le polpette.",
      "Rosolale velocemente, poi aggiungi passata e piselli cuocendo 20 minuti con coperchio.",
    ],
    gianmariaTweak:
      "Fai la scarpetta con 2 fette di pane tostato e prendi una porzione generosa di polpette.",
    gianmariaMacros: { kcal: 780, protein: 56, carbs: 48, fat: 39 },
  },
  {
    id: "r-straccetti-pollo-avocado-wrap",
    title: "Fajitas / Piadine Fatte in Casa con Pollo Speziato, Peperoni e Avocado",
    mealType: "cena",
    category: "carne",
    prepMinutes: 20,
    tags: ["veloce", "famiglia", "alto_proteico"],
    ingredientsFor5: [
      { name: "Petto di pollo a striscioline", amount: 1000, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Piadine o tortillas grandi", amount: 10, unit: "pz", aisle: "Dispensa & Pasta" },
      { name: "Peperoni e cipolle", amount: 600, unit: "g", aisle: "Ortofrutta" },
      { name: "Avocado maturi", amount: 2, unit: "pz", aisle: "Ortofrutta" },
      { name: "Yogurt greco o panna acida", amount: 250, unit: "g", aisle: "Latticini & Uova" },
    ],
    chefSteps: [
      "Salta in padella grande i peperoni e le cipolle con paprika, poi aggiungi gli straccetti di pollo.",
      "Porta in tavola ciotole con pollo/peperoni, avocado a fette, yogurt greco e piadine calde: ognuno farcisce la sua.",
    ],
    gianmariaTweak:
      "Farcisci 2 piadine con molto pollo, mezzo avocado intero e yogurt greco (ottimi grassi + proteine).",
    gianmariaMacros: { kcal: 840, protein: 62, carbs: 56, fat: 40 },
  },
  {
    id: "r-hamburger-casa-patate",
    title: "Burger Fatti in Casa con Cheddar, Insalata e Chips di Patate al Forno",
    mealType: "cena",
    category: "weekend",
    prepMinutes: 25,
    tags: ["veloce", "weekend", "famiglia"],
    ingredientsFor5: [
      { name: "Macinato di manzo", amount: 1000, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Panini da burger", amount: 6, unit: "pz", aisle: "Dispensa & Pasta" },
      { name: "Formaggio cheddar o scamorza", amount: 180, unit: "g", aisle: "Latticini & Uova" },
      { name: "Patate da forno", amount: 800, unit: "g", aisle: "Ortofrutta" },
      { name: "Pomodori e lattuga", amount: 300, unit: "g", aisle: "Ortofrutta" },
    ],
    chefSteps: [
      "Inforna gli spicchi di patate con olio e paprika per 25 minuti.",
      "Forma 6-7 hamburger di solo manzo, sale e pepe; cuoci 3 min per lato fondendo il formaggio sopra.",
    ],
    gianmariaTweak:
      "Fatti un Double Burger (2 patty in 1 panino) con doppio formaggio + patate al forno.",
    gianmariaMacros: { kcal: 930, protein: 68, carbs: 54, fat: 48 },
  },
  {
    id: "r-spezzatino-vitello-pure",
    title: "Spezzatino Morbido di Vitello (o Manzo) con Carote e Purè Crema",
    mealType: "cena",
    category: "carne",
    prepMinutes: 45,
    tags: ["comfort", "famiglia", "alto_proteico"],
    ingredientsFor5: [
      { name: "Polpa di vitello o manzo a cubi", amount: 1000, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Patate per purè", amount: 1000, unit: "g", aisle: "Ortofrutta" },
      { name: "Carote, sedano, cipolla", amount: 400, unit: "g", aisle: "Ortofrutta" },
      { name: "Latte e burro/olio", amount: 300, unit: "ml", aisle: "Latticini & Uova" },
    ],
    chefSteps: [
      "Rosola i bocconcini di carne con odori, sfuma e lascia stufare 35 minuti con brodo.",
      "Prepara il purè schiacciando le patate lesse con latte caldo e olio/burro.",
    ],
    gianmariaTweak:
      "Porzione extra di carne (~240g) sopra il purè, con un cucchiaio di olio EVO e parmigiano nel purè.",
    gianmariaMacros: { kcal: 760, protein: 58, carbs: 52, fat: 35 },
  },
  {
    id: "r-scaloppine-limone-spinaci",
    title: "Scaloppine di Lonza di Maiale (o Pollo) al Limone con Spinaci Saltati e Pane",
    mealType: "cena",
    category: "carne",
    prepMinutes: 20,
    tags: ["veloce", "alto_proteico", "economico"],
    ingredientsFor5: [
      { name: "Fettine di lonza o pollo", amount: 1000, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Spinaci freschi o cubetti", amount: 600, unit: "g", aisle: "Ortofrutta" },
      { name: "Limoni", amount: 2, unit: "pz", aisle: "Ortofrutta" },
      { name: "Olio EVO e burro", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
      { name: "Pane o riso di accompagnamento", amount: 250, unit: "g", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Infarina leggermente le fettine e rosolale 2 minuti per lato, poi sfuma col succo di limone creando la cremina.",
      "Salta gli spinaci in padella con aglio e olio EVO (o aggiungi noci/pinoli).",
    ],
    gianmariaTweak:
      "Aggiungi 2 uova al tegamino o una manciata di noci negli spinaci + olio EVO generoso.",
    gianmariaMacros: { kcal: 740, protein: 62, carbs: 35, fat: 38 },
  },
  {
    id: "r-arista-latte-verdure",
    title: "Arista di Maiale al Latte (o Mele) con Finocchi e Carote Arrosto",
    mealType: "cena",
    category: "carne",
    prepMinutes: 45,
    tags: ["famiglia", "alto_proteico"],
    ingredientsFor5: [
      { name: "Arista di maiale intera", amount: 1100, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Latte intero", amount: 400, unit: "ml", aisle: "Latticini & Uova" },
      { name: "Finocchi e carote", amount: 800, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO", amount: 4, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Rosola l'arista in pentola, poi aggiungi il latte e cuoci coperto per 35 minuti girando ogni tanto.",
      "Frulla il fondo cremoso e servi a fette con verdure arrostite in forno.",
    ],
    gianmariaTweak:
      "Prendi 3-4 fette abbondanti con la salsa al latte e accompagna con 2 fette di pane o patate.",
    gianmariaMacros: { kcal: 720, protein: 58, carbs: 34, fat: 38 },
  },

  // === PESCE (CENA & PRANZO) ===
  {
    id: "r-salmone-crosta-mandorle",
    title: "Filetti di Salmone in Crosta di Mandorle con Zucchine e Riso Basmati",
    mealType: "cena",
    category: "pesce",
    prepMinutes: 25,
    tags: ["veloce", "pesce", "omega3"],
    ingredientsFor5: [
      { name: "Filetti di salmone (5 porzioni)", amount: 950, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Mandorle a lamelle o tritate", amount: 80, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Riso basmati", amount: 350, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Zucchine", amount: 600, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO", amount: 4, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Disponi i filetti di salmone su teglia con poco olio, erbe e mandorle tritate sopra.",
      "Inforna a 200°C per 15 minuti insieme alle zucchine a bastoncini.",
      "Cuoci il riso basmati per assorbimento (12 min).",
    ],
    gianmariaTweak:
      "Prendi il filetto di salmone più grande (~220g) con extra mandorle e un giro d'olio sul riso.",
    gianmariaMacros: { kcal: 820, protein: 48, carbs: 54, fat: 46 },
  },
  {
    id: "r-orata-forno-patate-pomodorini",
    title: "Filetti di Orata (o Branzino) al Forno con Patate, Pomodorini e Olive",
    mealType: "cena",
    category: "pesce",
    prepMinutes: 30,
    tags: ["pesce", "teglia_unica", "famiglia"],
    ingredientsFor5: [
      { name: "Filetti di orata o branzino", amount: 950, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Patate a fettine sottili", amount: 800, unit: "g", aisle: "Ortofrutta" },
      { name: "Pomodorini", amount: 350, unit: "g", aisle: "Ortofrutta" },
      { name: "Olive nere", amount: 80, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Olio EVO", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Metti in teglia le patate affettate sottili con olio e cuoci 15 minuti a 200°C.",
      "Appoggia sopra i filetti di orata, pomodorini e olive e cuoci altri 12-14 minuti.",
    ],
    gianmariaTweak:
      "Aggiungi 2 cucchiai di olio EVO a crudo e 50g di olive/mandorle a fine pasto per i grassi serali.",
    gianmariaMacros: { kcal: 690, protein: 48, carbs: 42, fat: 36 },
  },
  {
    id: "r-merluzzo-umido-ceci",
    title: "Cuori di Merluzzo in Umido con Pomodorini, Ceci e Rosmarino",
    mealType: "cena",
    category: "pesce",
    prepMinutes: 25,
    tags: ["veloce", "pesce", "alto_proteico"],
    ingredientsFor5: [
      { name: "Cuori di merluzzo (freschi o surgelati)", amount: 1000, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Ceci già cotti", amount: 480, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Polpa di pomodoro", amount: 500, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Olio EVO", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
      { name: "Pane tostato", amount: 250, unit: "g", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Fai insaporire i ceci con aglio, rosmarino, olio e polpa di pomodoro per 10 minuti.",
      "Adagia i filetti di merluzzo nella padella e cuoci col coperchio altri 10-12 minuti.",
    ],
    gianmariaTweak:
      "Prendi una porzione generosa di merluzzo (250g) + abbondante olio EVO sul pane tostato.",
    gianmariaMacros: { kcal: 680, protein: 52, carbs: 46, fat: 31 },
  },
  {
    id: "r-spiedini-totani-gamberi-insalata",
    title: "Calamari e Gamberi alla Piastra con Avocado, Mais e Pane Bruschettato",
    mealType: "cena",
    category: "pesce",
    prepMinutes: 20,
    tags: ["veloce", "pesce", "leggero"],
    ingredientsFor5: [
      { name: "Calamari e gamberi puliti", amount: 1000, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Insalata mista e pomodori", amount: 400, unit: "g", aisle: "Ortofrutta" },
      { name: "Avocado", amount: 2, unit: "pz", aisle: "Ortofrutta" },
      { name: "Pane per bruschette", amount: 300, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Olio EVO e limone", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Scotta calamari e gamberi su piastra caldissima per 3-4 minuti con prezzemolo e limone.",
      "Prepara un'insalatona colorata con avocado e servi con pane bruschettato all'olio.",
    ],
    gianmariaTweak:
      "Abbonda di calamari/gamberi, mezzo avocado e 2 fette di pane con olio EVO generoso.",
    gianmariaMacros: { kcal: 710, protein: 50, carbs: 42, fat: 37 },
  },

  // === PIATTI UNICI & BOWL DI CASA ===
  {
    id: "r-poke-bowl-famiglia",
    title: "Bowl Componibile di Casa (Riso, Salmone/Pollo, Edamame, Avocado)",
    mealType: "entrambi",
    category: "piatto_unico",
    prepMinutes: 25,
    tags: ["veloce", "personalizzabile", "alto_proteico"],
    ingredientsFor5: [
      { name: "Riso basmati o sushi", amount: 400, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Pollo grigliato o salmone", amount: 850, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Edamame o mais", amount: 300, unit: "g", aisle: "Ortofrutta" },
      { name: "Avocado e cetrioli", amount: 400, unit: "g", aisle: "Ortofrutta" },
      { name: "Salsa di soia e sesamo/olio", amount: 60, unit: "ml", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Cuoci una pentola di riso e prepara le ciotole con i condimenti al centro del tavolo.",
      "Ognuno compone la propria bowl scegliendo base, proteina, verdure e salsa.",
    ],
    gianmariaTweak:
      "Perfetta per i tuoi macro: metti doppia porzione di pollo/salmone + mezzo avocado + olio di sesamo/EVO.",
    gianmariaMacros: { kcal: 820, protein: 56, carbs: 62, fat: 38 },
  },
  {
    id: "r-couscous-pollo-ceci-feta",
    title: "Cous Cous Mediterraneo con Pollo alle Spezie, Ceci, Verdure e Feta",
    mealType: "pranzo",
    category: "piatto_unico",
    prepMinutes: 20,
    tags: ["veloce", "famiglia", "alto_proteico"],
    ingredientsFor5: [
      { name: "Cous cous", amount: 400, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Petto di pollo a dadini", amount: 800, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Feta greca", amount: 250, unit: "g", aisle: "Latticini & Uova" },
      { name: "Zucchine e peperoni", amount: 500, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Idrata il cous cous con acqua calda salata e un filo d'olio in 5 minuti.",
      "Salta pollo e verdure a dadini con curcuma/origano, poi unisci tutto con feta sbriciolata.",
    ],
    gianmariaTweak:
      "Prendi una porzione extra di pollo e feta + 1 cucchiaio di olio EVO.",
    gianmariaMacros: { kcal: 790, protein: 58, carbs: 56, fat: 36 },
  },
  {
    id: "r-frittatona-forno-prosciutto",
    title: "Frittatona al Forno con Zucchine, Patate, Provola e Prosciutto Cotto",
    mealType: "cena",
    category: "vegetariano",
    prepMinutes: 30,
    tags: ["economico", "veloce", "famiglia"],
    ingredientsFor5: [
      { name: "Uova fresche", amount: 12, unit: "pz", aisle: "Latticini & Uova" },
      { name: "Prosciutto cotto a dadini (o tacchino)", amount: 250, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Provola o scamorza", amount: 200, unit: "g", aisle: "Latticini & Uova" },
      { name: "Zucchine e patate", amount: 700, unit: "g", aisle: "Ortofrutta" },
      { name: "Parmigiano grattugiato", amount: 70, unit: "g", aisle: "Latticini & Uova" },
    ],
    chefSteps: [
      "Fai saltare zucchine e patate a cubetti piccoli per 10 minuti in padella.",
      "Sbatti le uova con parmigiano, aggiungi verdure, prosciutto e provola a dadini.",
      "Cuoci in teglia in forno a 180°C per 18-20 minuti.",
    ],
    gianmariaTweak:
      "Prendi un quarto abbondante della teglia (circa 3 uova + formaggio/prosciutto) + pane tostato.",
    gianmariaMacros: { kcal: 760, protein: 50, carbs: 36, fat: 46 },
  },
  {
    id: "r-pasta-fredda-tonno-uova-feta",
    title: "Pasta Fredda Proteica (o Tiepida) Tonno, Uova Sode, Feta e Pomodorini",
    mealType: "pranzo",
    category: "pasta",
    prepMinutes: 20,
    tags: ["veloce", "meal_prep", "alto_proteico"],
    ingredientsFor5: [
      { name: "Fusilli o farfalle", amount: 450, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Tonno al naturale/olio", amount: 400, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Uova sode", amount: 5, unit: "pz", aisle: "Latticini & Uova" },
      { name: "Feta o mozzarella", amount: 250, unit: "g", aisle: "Latticini & Uova" },
      { name: "Pomodorini e mais", amount: 400, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Cuoci pasta e uova sode contemporaneamente.",
      "Unisci in una grande insalatiera con tonno, feta a cubetti, pomodorini e olio EVO.",
    ],
    gianmariaTweak:
      "Metti nel tuo piatto 2 uova sode intere + extra tonno e feta.",
    gianmariaMacros: { kcal: 810, protein: 52, carbs: 60, fat: 40 },
  },
  {
    id: "r-vellutata-ceci-crostini-uovo",
    title: "Zuppa Cremosa di Ceci e Rosmarino con Uova in Camicia/Sode e Crostini",
    mealType: "cena",
    category: "vegetariano",
    prepMinutes: 25,
    tags: ["veloce", "comfort", "economico"],
    ingredientsFor5: [
      { name: "Ceci già cotti", amount: 800, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Uova", amount: 8, unit: "pz", aisle: "Latticini & Uova" },
      { name: "Pane casereccio per crostini", amount: 300, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Carota, sedano, rosmarino", amount: 250, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO e parmigiano", amount: 80, unit: "g", aisle: "Latticini & Uova" },
    ],
    chefSteps: [
      "Fai insaporire i ceci con odori e brodo per 12 minuti; frullane metà per renderla cremosa.",
      "Servi calda con crostini dorati, uovo sodo o barzotto sopra, parmigiano e olio EVO a crudo.",
    ],
    gianmariaTweak:
      "Metti 2-3 uova + 25g di parmigiano grattugiato nella zuppa + pane con olio EVO.",
    gianmariaMacros: { kcal: 740, protein: 42, carbs: 58, fat: 37 },
  },
  {
    id: "r-riso-saltato-uova-prosciutto",
    title: "Riso alla Cantonese Fatto in Casa (con Piselli, Uova e Prosciutto/Pollo)",
    mealType: "pranzo",
    category: "piatto_unico",
    prepMinutes: 20,
    tags: ["veloce", "economico", "famiglia"],
    ingredientsFor5: [
      { name: "Riso basmati", amount: 420, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Uova", amount: 6, unit: "pz", aisle: "Latticini & Uova" },
      { name: "Prosciutto cotto o petto di pollo a cubi", amount: 500, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Piselli", amount: 300, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO e salsa di soia", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Cuoci il riso e lascialo asciugare 5 minuti.",
      "Straccia le uova in wok con olio, aggiungi piselli e prosciutto/pollo, poi salta tutto col riso e un goccio di soia.",
    ],
    gianmariaTweak:
      "Aggiungi 2 uova extra al tegamino o una porzione maggiore di pollo/prosciutto + olio.",
    gianmariaMacros: { kcal: 760, protein: 48, carbs: 64, fat: 34 },
  },
  {
    id: "r-roastbeef-insalata-patate",
    title: "Roast Beef Freddo o Tiepido con Salsa Tonnata Leggera, Patate e Fagiolini",
    mealType: "cena",
    category: "carne",
    prepMinutes: 25,
    tags: ["veloce", "alto_proteico", "famiglia"],
    ingredientsFor5: [
      { name: "Roast beef già pronto o tagliato", amount: 900, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Tonno + yogurt greco + capperi (salsa)", amount: 350, unit: "g", aisle: "Latticini & Uova" },
      { name: "Patate lesse e fagiolini", amount: 900, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO", amount: 4, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Lessa patate e fagiolini a tocchetti e condiscili con olio EVO.",
      "Frulla tonno, yogurt greco e capperi (o usa maionese leggera) e servi sopra il roast beef.",
    ],
    gianmariaTweak:
      "Porzione extra di roast beef + salsa tonnata abbondante (proteine facili e zero fatica).",
    gianmariaMacros: { kcal: 730, protein: 62, carbs: 40, fat: 35 },
  },
  {
    id: "r-pizza-pinsa-fatta-in-casa",
    title: "Pinsa Romana Farcita in Casa (Crudo, Mozzarella, Rucola / Tonno e Cipolla)",
    mealType: "cena",
    category: "weekend",
    prepMinutes: 20,
    tags: ["veloce", "weekend", "famiglia"],
    ingredientsFor5: [
      { name: "Basi per pinsa romana", amount: 5, unit: "pz", aisle: "Dispensa & Pasta" },
      { name: "Mozzarella fior di latte", amount: 500, unit: "g", aisle: "Latticini & Uova" },
      { name: "Passata di pomodoro", amount: 400, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Prosciutto crudo o bresaola", amount: 250, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Tonno sott'olio", amount: 240, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Rucola", amount: 100, unit: "g", aisle: "Ortofrutta" },
    ],
    chefSteps: [
      "Condisci le basi con pomodoro e mozzarella e inforna 7-8 minuti al massimo del forno.",
      "Completa fuori dal forno con crudo/bresaola e rucola, oppure tonno e olio EVO.",
    ],
    gianmariaTweak:
      "La tua pinsa farciscila con doppia mozzarella (125g) + 80g di bresaola/crudo o 1 scatoletta di tonno extra.",
    gianmariaMacros: { kcal: 960, protein: 60, carbs: 74, fat: 46 },
  },
  {
    id: "r-pasta-pesto-ricotta-noci",
    title: "Trofie al Pesto di Basilico, Ricotta, Fagiolini e Noci (con Pollo a lato)",
    mealType: "pranzo",
    category: "vegetariano",
    prepMinutes: 20,
    tags: ["veloce", "famiglia", "comfort"],
    ingredientsFor5: [
      { name: "Trofie fresche", amount: 500, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Pesto al basilico", amount: 180, unit: "g", aisle: "Latticini & Uova" },
      { name: "Ricotta vaccina", amount: 250, unit: "g", aisle: "Latticini & Uova" },
      { name: "Gherigli di noci", amount: 60, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Fagiolini", amount: 250, unit: "g", aisle: "Ortofrutta" },
    ],
    chefSteps: [
      "Cuoci trofie e fagiolini insieme in acqua salata.",
      "Mescola pesto e ricotta in ciotola con poca acqua di cottura, condisci le trofie e aggiungi noci tritate.",
    ],
    gianmariaTweak:
      "Aggiungi accanto 150g di petto di pollo o bresaola veloce (o 200g di fiocchi di latte) per chiudere le proteine.",
    gianmariaMacros: { kcal: 820, protein: 50, carbs: 64, fat: 40 },
  },
  {
    id: "r-pollo-curry-riso-basmati",
    title: "Bocconcini di Pollo al Curry Dolce, Latte di Cocco (o Yogurt) e Riso Basmati",
    mealType: "entrambi",
    category: "carne",
    prepMinutes: 25,
    tags: ["veloce", "alto_proteico", "famiglia"],
    ingredientsFor5: [
      { name: "Petto di pollo a bocconcini", amount: 1000, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Riso basmati", amount: 400, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Latte di cocco o yogurt greco", amount: 400, unit: "ml", aisle: "Dispensa & Pasta" },
      { name: "Zucchine o peperoni", amount: 350, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO e curry dolce", amount: 4, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Rosola i bocconcini di pollo con cipolla, curry e verdure a dadini.",
      "Aggiungi il latte di cocco (o yogurt a fuoco basso) per creare la cremina e servi con il riso basmati.",
    ],
    gianmariaTweak:
      "Prendi ~250g di pollo con abbondante cremina al cocco (ottimi grassi) + porzione standard di riso.",
    gianmariaMacros: { kcal: 810, protein: 58, carbs: 60, fat: 37 },
  },
  {
    id: "r-spaghetti-vongole-gamberi",
    title: "Linguine alle Vongole / Cozze e Gamberi del Weekend",
    mealType: "pranzo",
    category: "weekend",
    prepMinutes: 30,
    tags: ["pesce", "weekend", "famiglia"],
    ingredientsFor5: [
      { name: "Linguine", amount: 450, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Vongole e cozze (o preparato fresco)", amount: 1200, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Gamberi sgusciati", amount: 350, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Pomodorini e prezzemolo", amount: 250, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Fai aprire vongole e cozze in padella coperta con aglio e olio EVO; filtra il sughetto.",
      "Scola le linguine molto al dente e risottale nel sughetto coi gamberi negli ultimi 2 minuti.",
    ],
    gianmariaTweak:
      "Prendi una bella quota di gamberi e molluschi + 1 cucchiaio d'olio extra. Sera recupera proteine se serve.",
    gianmariaMacros: { kcal: 700, protein: 42, carbs: 64, fat: 30 },
  },
  {
    id: "r-cotoletta-forno-insalata-patate",
    title: "Cotolette Croccanti di Pollo al Forno con Cornflakes e Insalata di Patate",
    mealType: "cena",
    category: "carne",
    prepMinutes: 30,
    tags: ["famiglia", "piace_ai_ragazzi", "alto_proteico"],
    ingredientsFor5: [
      { name: "Fettine di petto di pollo", amount: 1000, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Cornflakes sbriciolati o pangrattato", amount: 150, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Uova (per impanatura)", amount: 3, unit: "pz", aisle: "Latticini & Uova" },
      { name: "Patate e carote", amount: 800, unit: "g", aisle: "Ortofrutta" },
      { name: "Olio EVO", amount: 4, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Passa le fettine di pollo nell'uovo sbattuto e poi nei cornflakes sbriciolati con sale e parmigiano.",
      "Inforna a 200°C per 18 minuti con un filo d'olio sopra (zero frittura) insieme a patate a cubetti.",
    ],
    gianmariaTweak:
      "Prendi 2 cotolette grandi (~250g di pollo) e aggiungi una salsa allo yogurt greco + olio sulle patate.",
    gianmariaMacros: { kcal: 790, protein: 62, carbs: 54, fat: 35 },
  },
  {
    id: "r-pasta-salsiccia-funghi-stracchino",
    title: "Caserecce Salsiccia di Pollo/Suino, Funghi Champignon e Stracchino",
    mealType: "pranzo",
    category: "weekend",
    prepMinutes: 25,
    tags: ["weekend", "comfort", "famiglia"],
    ingredientsFor5: [
      { name: "Caserecce o fusilli", amount: 450, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Salsiccia sgranata (mista o pollo)", amount: 500, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Funghi champignon a fette", amount: 500, unit: "g", aisle: "Ortofrutta" },
      { name: "Stracchino o robiola", amount: 250, unit: "g", aisle: "Latticini & Uova" },
      { name: "Olio EVO", amount: 3, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Rosola la salsiccia sgranata in padella finché dorata, poi aggiungi i funghi per 8 minuti.",
      "Manteca la pasta scolata al dente con lo stracchino e un mestolo di acqua di cottura.",
    ],
    gianmariaTweak:
      "Ottimo pasto calorico da weekend! Aggiungi parmigiano a piacere e magari uno spuntino proteico dopo.",
    gianmariaMacros: { kcal: 880, protein: 44, carbs: 64, fat: 48 },
  },
  {
    id: "r-pesce-spada-griglia-caponata",
    title: "Tranci di Pesce Spada alla Piastra con Caponata Veloce di Melanzane e Pane",
    mealType: "cena",
    category: "pesce",
    prepMinutes: 25,
    tags: ["veloce", "pesce", "alto_proteico"],
    ingredientsFor5: [
      { name: "Tranci di pesce spada", amount: 950, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Melanzane e pomodorini", amount: 700, unit: "g", aisle: "Ortofrutta" },
      { name: "Capperi e olive", amount: 80, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Pane casereccio", amount: 250, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Olio EVO", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Cuoci melanzane a dadini in padella con pomodorini, olive e capperi per 12 minuti.",
      "Griglia i tranci di spada 3 minuti per lato con salmoriglio (olio, limone, origano).",
    ],
    gianmariaTweak:
      "Prendi un trancio da ~220g con abbondante salmoriglio all'olio EVO + 2 fette di pane.",
    gianmariaMacros: { kcal: 700, protein: 48, carbs: 42, fat: 37 },
  },
  {
    id: "r-piatto-freddo-bresaola-bufala-avocado",
    title: "Tagliere Completo di Casa (Bresaola, Mozzarella di Bufala, Avocado, Pane e Pomodori)",
    mealType: "cena",
    category: "piatto_unico",
    prepMinutes: 10,
    tags: ["veloce", "zero_fuochi", "alto_proteico"],
    ingredientsFor5: [
      { name: "Bresaola o fesa di tacchino arrosto", amount: 500, unit: "g", aisle: "Macelleria & Pesce" },
      { name: "Mozzarella di bufala o fior di latte", amount: 500, unit: "g", aisle: "Latticini & Uova" },
      { name: "Pomodori cuore di bue e rucola", amount: 500, unit: "g", aisle: "Ortofrutta" },
      { name: "Avocado", amount: 2, unit: "pz", aisle: "Ortofrutta" },
      { name: "Pane integrale o focaccia", amount: 350, unit: "g", aisle: "Dispensa & Pasta" },
      { name: "Olio EVO", amount: 5, unit: "cucchiai", aisle: "Dispensa & Pasta" },
    ],
    chefSteps: [
      "Zero cottura: disponi tutto sui piatti da portata al centro del tavolo, condisci con olio EVO, limone e origano.",
    ],
    gianmariaTweak:
      "Perfetto quando nessuno ha voglia di cucinare: 120g bresaola + 125g mozzarella + mezzo avocado + pane + olio.",
    gianmariaMacros: { kcal: 820, protein: 60, carbs: 44, fat: 45 },
  },
];

export function createDefaultWeeklyChefPlan(): WeeklyChefPlan {
  return {
    weekStartIso: "2026-01-05",
    days: {
      lun: {
        pranzoRecipeId: "r-pasta-ragu-tacchino",
        cenaRecipeId: "r-salmone-crosta-mandorle",
      },
      mar: {
        pranzoRecipeId: "r-orzo-pollo-pesto-pomodorini",
        cenaRecipeId: "r-tagliata-manzo-patate",
      },
      mer: {
        pranzoRecipeId: "r-risotto-zucchine-gamberi",
        cenaRecipeId: "r-straccetti-pollo-avocado-wrap",
      },
      gio: {
        pranzoRecipeId: "r-gnocchi-pesto-pollo",
        cenaRecipeId: "r-orata-forno-patate-pomodorini",
      },
      ven: {
        pranzoRecipeId: "r-pasta-tonno-olive-capperi",
        cenaRecipeId: "r-frittatona-forno-prosciutto",
      },
      sab: {
        pranzoRecipeId: "r-pasta-salsiccia-funghi-stracchino",
        cenaRecipeId: "r-hamburger-casa-patate",
      },
      dom: {
        pranzoRecipeId: "r-lasagne-ragu-ricotta",
        cenaRecipeId: "r-piatto-freddo-bresaola-bufala-avocado",
      },
    },
    checkedShoppingKeys: [],
  };
}

export function generateWeeklyChefPlan(
  recipes: ChefRecipe[],
  filterCategory?: ChefCategory | "veloce" | "alto_proteico"
): WeeklyChefPlan {
  const pool = recipes.filter((r) => {
    if (!filterCategory) return true;
    if (filterCategory === "veloce") return r.prepMinutes <= 25;
    if (filterCategory === "alto_proteico") return r.gianmariaMacros.protein >= 55;
    return r.category === filterCategory;
  });

  const safePool = pool.length >= 6 ? pool : recipes;
  const lunchPool = safePool.filter((r) => r.mealType === "pranzo" || r.mealType === "entrambi");
  const dinnerPool = safePool.filter((r) => r.mealType === "cena" || r.mealType === "entrambi");

  const usedIds = new Set<string>();
  let lastCategory: ChefCategory | null = null;

  const pick = (candidates: ChefRecipe[], preferWeekend = false): ChefRecipe => {
    const fresh = candidates.filter((c) => !usedIds.has(c.id));
    const base = fresh.length > 0 ? fresh : candidates;

    const noRepeatCat = base.filter((c) => c.category !== lastCategory);
    const step1 = noRepeatCat.length > 0 ? noRepeatCat : base;

    const weekendFiltered = preferWeekend
      ? step1.filter((c) => c.category === "weekend" || c.tags.includes("weekend") || c.tags.includes("comfort"))
      : step1;
    const finalList = weekendFiltered.length > 0 ? weekendFiltered : step1;

    const chosen = finalList[Math.floor(Math.random() * finalList.length)] || recipes[0];
    usedIds.add(chosen.id);
    lastCategory = chosen.category;
    return chosen;
  };

  const days = {} as WeeklyChefPlan["days"];
  for (const d of DAY_ORDER) {
    const isWknd = d.key === "sab" || d.key === "dom";
    const pranzo = pick(lunchPool.length ? lunchPool : safePool, isWknd);
    const cena = pick(dinnerPool.length ? dinnerPool : safePool, isWknd);
    days[d.key] = {
      pranzoRecipeId: pranzo.id,
      cenaRecipeId: cena.id,
    };
  }

  // Deterministic week start ISO (Monday of current week)
  const now = new Date();
  const diff = (now.getDay() + 6) % 7;
  const monday = new Date(now);
  monday.setDate(now.getDate() - diff);
  const weekStartIso = monday.toISOString().slice(0, 10);

  return {
    weekStartIso,
    days,
    checkedShoppingKeys: [],
  };
}

export function pickAlternativeRecipe(
  recipes: ChefRecipe[],
  currentId: string,
  mealType: "pranzo" | "cena",
  avoidIds: string[] = []
): ChefRecipe {
  const candidates = recipes.filter(
    (r) =>
      r.id !== currentId &&
      (r.mealType === mealType || r.mealType === "entrambi") &&
      !avoidIds.includes(r.id)
  );
  const fallback = recipes.filter((r) => r.id !== currentId);
  const pool = candidates.length > 0 ? candidates : fallback;
  return pool[Math.floor(Math.random() * pool.length)] || recipes[0];
}

export type ShoppingListGroup = {
  aisle: GroceryAisle;
  items: { key: string; name: string; totalAmount: number; unit: string }[];
};

const AISLE_ORDER: GroceryAisle[] = [
  "Macelleria & Pesce",
  "Ortofrutta",
  "Latticini & Uova",
  "Dispensa & Pasta",
  "Altro",
];

export function buildShoppingList(
  plan: WeeklyChefPlan,
  recipes: ChefRecipe[]
): ShoppingListGroup[] {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const agg = new Map<
    string,
    { key: string; name: string; unit: string; aisle: GroceryAisle; totalAmount: number }
  >();

  for (const d of DAY_ORDER) {
    const slot = plan.days[d.key];
    for (const rId of [slot.pranzoRecipeId, slot.cenaRecipeId]) {
      const recipe = byId.get(rId);
      if (!recipe) continue;
      for (const ing of recipe.ingredientsFor5) {
        const key = `${ing.name.toLowerCase()}__${ing.unit.toLowerCase()}`;
        const existing = agg.get(key);
        if (existing) {
          existing.totalAmount += ing.amount;
        } else {
          agg.set(key, {
            key,
            name: ing.name,
            unit: ing.unit,
            aisle: ing.aisle,
            totalAmount: ing.amount,
          });
        }
      }
    }
  }

  return AISLE_ORDER.map((aisle) => ({
    aisle,
    items: Array.from(agg.values())
      .filter((i) => i.aisle === aisle)
      .sort((a, b) => a.name.localeCompare(b.name, "it")),
  })).filter((g) => g.items.length > 0);
}

export function formatPlanForWhatsApp(
  plan: WeeklyChefPlan,
  recipes: ChefRecipe[],
  mode: "day" | "week" | "shopping",
  dayKey: DayKey = getTodayDayKey()
): string {
  const byId = new Map(recipes.map((r) => [r.id, r]));

  if (mode === "day") {
    const dMeta = DAY_ORDER.find((d) => d.key === dayKey) || DAY_ORDER[0];
    const slot = plan.days[dayKey];
    const p = byId.get(slot.pranzoRecipeId);
    const c = byId.get(slot.cenaRecipeId);
    const lines = [
      `🍽️ *Menù per 5 — ${dMeta.label}*`,
      "",
      p ? `☀️ *Pranzo:* ${p.title} (${p.prepMinutes} min)` : "",
      p
        ? `   Ingredienti x5: ${p.ingredientsFor5
            .map((i) => `${i.name} ${i.amount}${i.unit}`)
            .join(", ")}`
        : "",
      "",
      c ? `🌙 *Cena:* ${c.title} (${c.prepMinutes} min)` : "",
      c
        ? `   Ingredienti x5: ${c.ingredientsFor5
            .map((i) => `${i.name} ${i.amount}${i.unit}`)
            .join(", ")}`
        : "",
    ].filter(Boolean);
    return lines.join("\n");
  }

  if (mode === "shopping") {
    const groups = buildShoppingList(plan, recipes);
    const lines = ["🛒 *Lista della Spesa Settimanale (per 5 persone)*", ""];
    for (const g of groups) {
      lines.push(`*${g.aisle}*`);
      for (const item of g.items) {
        lines.push(`- ${item.name}: ${item.totalAmount} ${item.unit}`);
      }
      lines.push("");
    }
    return lines.join("\n");
  }

  const lines = ["📅 *Menù Settimanale Famiglia (5 persone)*", ""];
  for (const d of DAY_ORDER) {
    const slot = plan.days[d.key];
    const p = byId.get(slot.pranzoRecipeId);
    const c = byId.get(slot.cenaRecipeId);
    lines.push(`*${d.label}*`);
    if (p) lines.push(`  ☀️ Pranzo: ${p.title}`);
    if (c) lines.push(`  🌙 Cena: ${c.title}`);
  }
  return lines.join("\n");
}
