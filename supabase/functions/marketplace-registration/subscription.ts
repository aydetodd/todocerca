export const MARKETPLACE_PLANS: Record<string, { type: string; maxProducts: number; amount: number }> = {
  price_1SDaOLGyH05pxWZzSeqEjiE1: { type: "basico", maxProducts: 10, amount: 200 },
  price_1SoDm6GyH05pxWZzEbLT9Ag8: { type: "plan100", maxProducts: 100, amount: 300 },
  price_1SoDmZGyH05pxWZzIRwoID4Q: { type: "plan500", maxProducts: 500, amount: 400 },
};

export function marketplacePlanForSubscription(subscription: any) {
  if (subscription?.status !== "active" && subscription?.status !== "trialing") return null;
  const item = subscription.items?.data?.find((entry: any) => Boolean(MARKETPLACE_PLANS[entry.price?.id]));
  if (!item) return null;
  return { subscription, item, plan: MARKETPLACE_PLANS[item.price.id] };
}
