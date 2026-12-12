import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { marketplacePlanForSubscription } from "./subscription.ts";

function subscription(status: string, price: string) {
  return { status, items: { data: [{ price: { id: price } }] } };
}

Deno.test("Marketplace reconoce los tres planes y sus límites reales", () => {
  const cases = [
    ["price_1SDaOLGyH05pxWZzSeqEjiE1", "basico", 10, 200],
    ["price_1SoDm6GyH05pxWZzEbLT9Ag8", "plan100", 100, 300],
    ["price_1SoDmZGyH05pxWZzIRwoID4Q", "plan500", 500, 400],
  ] as const;
  for (const [price, type, maxProducts, amount] of cases) {
    const result = marketplacePlanForSubscription(subscription("active", price));
    assertEquals(result?.plan, { type, maxProducts, amount });
  }
});

Deno.test("Marketplace no habilita una suscripción cancelada o un precio ajeno", () => {
  assertEquals(marketplacePlanForSubscription(subscription("canceled", "price_1SDaOLGyH05pxWZzSeqEjiE1")), null);
  assertEquals(marketplacePlanForSubscription(subscription("active", "price_otro_servicio")), null);
  assertEquals(marketplacePlanForSubscription(null), null);
});
