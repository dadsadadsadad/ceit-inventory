// "FOR_REPAIR" -> "For repair"
export function humanizeEnum(value: string) {
  const text = value.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// repairs are open until staff resolve them
export function maintenanceStatusLabel(status: string) {
  return status === "OPEN" ? "Open" : "Resolved";
}

// the site says equipment and stock, never asset and supply
export function itemTypeLabel(itemType: string) {
  return itemType === "SUPPLY" ? "Stock" : "Equipment";
}

// printed under the qr code, stock can't be borrowed
export function labelScanHint(itemType: string) {
  return itemType === "SUPPLY" ? "Scan to view or report" : "Scan to borrow or report";
}
