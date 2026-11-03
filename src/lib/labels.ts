// "FOR_REPAIR" -> "For repair"
export function humanizeEnum(value: string) {
  const text = value.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// the site says equipment and stock, never asset and supply
export function itemTypeLabel(itemType: string) {
  return itemType === "SUPPLY" ? "Stock" : "Equipment";
}
