/** Order lifecycle — pure and shared by server (authoritative) and client (to show the right actions). */
export const ORDER_STATUSES = ["PENDING_APPROVAL", "IN_PROGRESS", "ON_THE_WAY", "DONE", "DECLINED", "CANCELED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_ACTIONS = ["approve", "decline", "dispatch", "complete", "cancel"] as const;
export type OrderAction = (typeof ORDER_ACTIONS)[number];

type Transition = { from: readonly OrderStatus[]; to: OrderStatus };

export const TRANSITIONS: Record<OrderAction, Transition> = {
  approve: { from: ["PENDING_APPROVAL"], to: "IN_PROGRESS" },
  decline: { from: ["PENDING_APPROVAL"], to: "DECLINED" },
  dispatch: { from: ["IN_PROGRESS"], to: "ON_THE_WAY" },
  complete: { from: ["ON_THE_WAY"], to: "DONE" },
  cancel: { from: ["PENDING_APPROVAL", "IN_PROGRESS", "ON_THE_WAY"], to: "CANCELED" },
};

export const TERMINAL_STATUSES: readonly OrderStatus[] = ["DONE", "DECLINED", "CANCELED"];

export function canTransition(action: OrderAction, from: OrderStatus) {
  return TRANSITIONS[action].from.includes(from);
}

export function availableActions(status: OrderStatus): OrderAction[] {
  return ORDER_ACTIONS.filter((a) => canTransition(a, status));
}

/** Statuses in which stock is held (deducted) for the order. */
export const STOCK_HOLDING_STATUSES: readonly OrderStatus[] = ["IN_PROGRESS", "ON_THE_WAY", "DONE"];
