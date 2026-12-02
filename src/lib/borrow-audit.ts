// the request an audit row is about
export function borrowRequestEntity(request: {
  id: string;
  inventoryItemId: string;
  isReservation: boolean;
}) {
  return {
    id: request.id,
    itemId: request.inventoryItemId,
    label: `${request.isReservation ? "Reservation" : "Borrow request"} ${request.id.slice(0, 8).toUpperCase()}`,
    type: "borrow-request",
  };
}
