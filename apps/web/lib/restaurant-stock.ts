// What a restaurant actually stocks. Used as suggestions in the item form and as the order the stock list
// is grouped in; owners can still type their own.
export const STOCK_CATEGORIES = [
  "Vegetables", "Fruits", "Dairy & eggs", "Meat & poultry", "Fish & seafood", "Rice, grains & flour",
  "Pulses & lentils", "Spices & masala", "Oils & fats", "Sauces & condiments", "Bakery", "Beverages",
  "Bar & liquor", "Packaging & takeaway", "Cleaning & hygiene", "Gas & fuel",
] as const;

export const STORAGE_AREAS = ["Dry store", "Walk-in fridge", "Freezer", "Kitchen line", "Bar", "Dessert counter", "Dispatch / packing"] as const;

export const rank = (list: readonly string[], v: string | null | undefined) => {
  const i = v ? list.findIndex((x) => x.toLowerCase() === v.toLowerCase()) : -1;
  return i === -1 ? list.length : i;
};

// Display-only translations. The stored value stays English (it is what filters,
// grouping and the API compare against); these maps only decide what the UI
// prints. An owner-typed value that is not in the map is shown as typed.
export const STOCK_CATEGORY_KEYS: Record<string, string> = {
  Vegetables: "stock.cat.vegetables",
  Fruits: "stock.cat.fruits",
  "Dairy & eggs": "stock.cat.dairy",
  "Meat & poultry": "stock.cat.meat",
  "Fish & seafood": "stock.cat.fish",
  "Rice, grains & flour": "stock.cat.grains",
  "Pulses & lentils": "stock.cat.pulses",
  "Spices & masala": "stock.cat.spices",
  "Oils & fats": "stock.cat.oils",
  "Sauces & condiments": "stock.cat.sauces",
  Bakery: "stock.cat.bakery",
  Beverages: "stock.cat.beverages",
  "Bar & liquor": "stock.cat.bar",
  "Packaging & takeaway": "stock.cat.packaging",
  "Cleaning & hygiene": "stock.cat.cleaning",
  "Gas & fuel": "stock.cat.gas",
  "Made in the kitchen": "stock.cat.madeInKitchen",
  Other: "stock.cat.other",
};

export const STORAGE_AREA_KEYS: Record<string, string> = {
  "Dry store": "stock.area.dryStore",
  "Walk-in fridge": "stock.area.walkInFridge",
  Freezer: "stock.area.freezer",
  "Kitchen line": "stock.area.kitchenLine",
  Bar: "stock.area.bar",
  "Dessert counter": "stock.area.dessertCounter",
  "Dispatch / packing": "stock.area.dispatch",
};
