/**
 * Moveable Feast + Co. catering menu and prices, from "TPE x MFCO.pdf" (pages 3–6).
 * Used by the staff MF+Co. Quote Builder (/admin/mfco).
 */

export type MenuItem = { id: string; name: string; /** Dietary notes, e.g. "gf + df". */ tags?: string; price: number };

export const mfcoIncluded = [
  "Rentals: table linens, custom linen napkins, black + gold flatware, white plates, water glasses",
  "Catering staffing + service",
  "Printed dinner menu",
  "6” complimentary cutting cake for the couple",
  "Cake cutting table + cutting utensils",
  "Dessert tiers + platters",
  "Bread + butter",
  "One salad and two sides with dinner",
];

export const mfcoService = {
  /** Plated dinner service upgrade, per person. */
  platedUpgrade: 8,
  /** Plated salad upgrade, per person (Tablescape Buffet or plated dinner). */
  platedSaladUpgrade: 4,
};

/** "Appetizers average $12/pp for 3 passed." */
export const PASSED_APPETIZER_GUIDE = "Most couples choose 3 passed appetizers, about $12 per person.";

export const passedAppetizers: MenuItem[] = [
  { id: "gnocchi-bite", name: "Roasted garlic potato gnocchi, sweet + sour summer tomato, basil aioli", tags: "v", price: 4 },
  { id: "arancini", name: "Arancini, arborio, caramelized fennel, smoked red pepper", tags: "v", price: 4 },
  { id: "fig-crostini", name: "Crostini, whipped goat cheese, balsamic, reduced figs, arugula, parsley oil", tags: "v", price: 4 },
  { id: "lamb-meatballs", name: "Lamb meatballs, feta, pine nut, mint, charred scallion tzatziki", price: 4 },
  { id: "tiger-shrimp", name: "Poached tiger shrimp, lemon, toasted bay, horseradish cocktail", tags: "gf + df", price: 6 },
  { id: "tuna-sashimi", name: "Tuna sashimi, wonton, sesame aioli, shaved scallion", tags: "df", price: 6 },
  { id: "crab-cakes", name: "Jumbo crab cakes, sweetcorn, lemon remoulade", tags: "df", price: 6 },
  { id: "soup-shots", name: "Soup shots (seasonal)", price: 4 },
  { id: "pork-shoulder", name: "Chili braised pork shoulder, crispy plantain, mole, radish, cilantro", tags: "gf + df", price: 4 },
  { id: "bacon-focaccia", name: "Bacon + blue cheese focaccia", price: 4 },
  { id: "tenderloin-skewer", name: "Grilled beef tenderloin skewer, herbes de Provence, caper + summer tomato", tags: "gf + df", price: 4 },
  { id: "turkey-meatball", name: "Turkey meatball, sweet potato + caramelized onion jam", price: 4 },
  { id: "bacon-plum", name: "Smoked bacon wrapped plum with goat cheese + almond", tags: "gf", price: 4 },
  { id: "sweet-potato-cakes", name: "Vegan sweet potato cakes, kale pesto + kale and poblano pepper slaw", tags: "vegan, gf + df", price: 4 },
  { id: "quinoa-cakes", name: "Quinoa cakes, cauliflower, feta cheese + artichoke aioli", tags: "v", price: 4 },
];

/** Choose one; included in the per-person price. */
export const salads: MenuItem[] = [
  { id: "kale-caesar", name: "Kale caesar, lemon parmesan dressing, watermelon radish, cucumber, heirloom tomato", tags: "gf + v", price: 0 },
  { id: "red-oak", name: "Red oak lettuce, applewood smoked bacon, grilled lemon vinaigrette, fried chickpea, cucumber, parmesan", tags: "gf", price: 0 },
  { id: "mixed-greens", name: "Mixed greens, fresh berries, goat cheese, poppy vinaigrette, candied pecans", tags: "gf + v", price: 0 },
];

/** Choose two; included in the per-person price. */
export const sides: MenuItem[] = [
  { id: "sweet-corn-salad", name: "Roasted sweet corn salad, cherry tomato, avocado, cilantro, lime", tags: "gf, df, vegan", price: 0 },
  { id: "seasonal-vegetables", name: "Seasonal roasted vegetables, fresh herbs, artichoke aioli", tags: "gf, df, v", price: 0 },
  { id: "rainbow-carrots", name: "Charred rainbow carrots, swiss chard, red onion, almond, local honey, lemon", tags: "gf, df, v", price: 0 },
  { id: "fingerling-potato", name: "Roasted fingerling potato, applewood smoked bacon, arugula, garlic aioli", tags: "gf + df", price: 0 },
  { id: "whipped-potato", name: "Whipped yukon gold potato, sweet cream, roasted garlic", tags: "gf + v", price: 0 },
  { id: "mac-cheese", name: "Aged cheddar mac + cheese, rotini, lemony herbed bread crumbs", tags: "v", price: 0 },
  { id: "asparagus", name: "Grilled asparagus, roasted peppers, toasted pine nut, goat cheese, caper vinaigrette", tags: "gf + v", price: 0 },
];

export const SIDES_TO_CHOOSE = 2;

/** Entrée prices are per person and include the dinner amenities, salad and sides. */
export const entreeGroups: { id: string; label: string; items: MenuItem[] }[] = [
  {
    id: "entrees",
    label: "Entrées",
    items: [
      { id: "short-rib", name: "Red wine braised short ribs with fig reduction and fennel salad", tags: "gf + df", price: 113 },
      { id: "tenderloin-peppercorn", name: "Peppercorn crusted beef tenderloin with fine herbes and horseradish cream", tags: "gf + df", price: 123 },
      { id: "tenderloin-black-garlic", name: "Beef tenderloin with black garlic, cremini mushroom, and red wine reduction", tags: "gf + df", price: 123 },
      { id: "chicken-dijon", name: "Roasted chicken breast with dijon, caramelized onion, white wine reduction, and local microgreens", tags: "gf", price: 103 },
      { id: "chicken-balsamic", name: "Roasted chicken breast with balsamic glaze, basil pesto, and herb roasted tomatoes", tags: "gf", price: 103 },
      { id: "harissa-chicken", name: "Harissa spiced chicken with cucumber and mint raita", tags: "gf", price: 103 },
      { id: "salmon-horseradish", name: "Baked chilean salmon with horseradish crust, scallion beurre blanc, and herb salad", price: 115 },
      { id: "salmon-pesto", name: "Pan seared salmon with pesto, slow roasted tomatoes, and reduced balsamic", tags: "gf", price: 115 },
      { id: "vegan-sweet-potato", name: "Vegan sweet potato cake with sweetcorn salsa and roasted poblano vinaigrette", tags: "gf, df + vegan", price: 103 },
      { id: "gnocchi", name: "Housemade gnocchi with heirloom tomatoes, basil pistou, and ricotta salata", tags: "v", price: 103 },
    ],
  },
  {
    id: "combos",
    label: "Protein combos",
    items: [
      { id: "combo-short-rib-chicken", name: "Short rib + chicken", price: 123 },
      { id: "combo-short-rib-salmon", name: "Short rib + salmon", price: 133 },
      { id: "combo-tenderloin-chicken", name: "Beef tenderloin + chicken", price: 133 },
      { id: "combo-tenderloin-salmon", name: "Beef tenderloin + salmon", price: 143 },
    ],
  },
  {
    id: "tostada",
    label: "Tostada bar",
    items: [
      { id: "carnitas", name: "Tostada bar: pork carnitas, roasted chili + orange", tags: "gf + df", price: 115 },
      { id: "chicken-tinga", name: "Tostada bar: shredded chicken tinga, chipotle + sweet onion", tags: "gf + df", price: 105 },
      { id: "flank-steak", name: "Tostada bar: chimichurri grilled flank steak", tags: "gf + df", price: 125 },
      { id: "barbacoa", name: "Tostada bar: short rib barbacoa", tags: "gf + df", price: 115 },
    ],
  },
];

export const enhancements: MenuItem[] = [
  { id: "fruit-cheese", name: "Fruit + cheese board", price: 6.5 },
  { id: "seafood-bar", name: "Raw seafood bar", price: 15 },
  { id: "charcuterie", name: "Charcuterie + cheese board", price: 11.5 },
];

export const desserts: (MenuItem & { unit: "person" | "each" })[] = [
  { id: "sweets-table", name: "Sweets table", price: 7, unit: "person" },
  { id: "cupcakes", name: "Individual cupcakes", price: 5, unit: "each" },
];
