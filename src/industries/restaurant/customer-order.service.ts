// P09 RQR-01 — Customer order service (Supabase adapter).
//
// Places customer orders from QR dining sessions via trusted RPCs.
// Never trusts client-supplied prices or totals — all computation is server-side.

import { supabase } from '../../lib/supabase'
import type {
  PlaceCustomerOrderRequest,
  PlaceCustomerOrderResult,
  ConfirmCustomerOrderRequest,
  ConfirmCustomerOrderResult,
  CustomerOrder,
} from './customer-order.types'

function requireUuid(value: string | null | undefined, label: string): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim())) {
    throw new Error(`${label} is required`)
  }
  return value.trim()
}

export async function placeCustomerOrder(
  request: PlaceCustomerOrderRequest,
): Promise<PlaceCustomerOrderResult> {
  const guestToken = requireUuid(request.guestToken, 'guestToken')
  const customerName = request.customerName?.trim()
  if (!customerName) {
    return { ok: false, error: 'Customer name is required' }
  }
  const customerPhone = request.customerPhone?.trim() ?? null
  const paymentMethod = request.paymentMethod
  if (paymentMethod !== 'cash' && paymentMethod !== 'upi') {
    return { ok: false, error: 'Invalid payment method' }
  }

  const items = request.items
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: 'At least one item is required' }
  }

  const idempotencyKey = request.idempotencyKey ?? crypto.randomUUID()

  const { data, error } = await supabase.rpc('place_customer_order', {
    p_guest_token: guestToken,
    p_customer_name: customerName,
    p_customer_phone: customerPhone,
    p_payment_method: paymentMethod,
    p_items: JSON.stringify(items.map((i) => ({
      product_id: i.productId,
      quantity: i.quantity,
      modifier_selections: i.modifierSelections ?? {},
      special_instructions: i.specialInstructions ?? '',
    }))),
    p_idempotency_key: idempotencyKey,
  })

  if (error) {
    return { ok: false, error: error.message }
  }

  const result = (data ?? {}) as PlaceCustomerOrderResult
  return result
}

export async function confirmCustomerOrder(
  request: ConfirmCustomerOrderRequest,
): Promise<ConfirmCustomerOrderResult> {
  const orderId = requireUuid(request.orderId, 'orderId')
  const actorId = requireUuid(request.actorId, 'actorId')

  const { data, error } = await supabase.rpc('confirm_customer_order', {
    p_order_id: orderId,
    p_actor_id: actorId,
  })

  if (error) {
    return { ok: false, error: error.message }
  }

  return (data ?? {}) as ConfirmCustomerOrderResult
}

export async function getCustomerOrder(
  orderId: string,
): Promise<{ ok: boolean; order?: CustomerOrder; error?: string }> {
  const id = requireUuid(orderId, 'orderId')

  const { data, error } = await supabase
    .from('restaurant_customer_orders')
    .select('*, restaurant_customer_order_items(*)')
    .eq('id', id)
    .maybeSingle()

  if (error) {
    return { ok: false, error: error.message }
  }
  if (!data) {
    return { ok: false, error: 'Order not found' }
  }

  const order: CustomerOrder = {
    id: data.id,
    organizationId: data.organization_id,
    storeId: data.store_id,
    diningSessionId: data.dining_session_id,
    guestSessionId: data.guest_session_id,
    restaurantTableId: data.restaurant_table_id,
    saleId: data.sale_id,
    customerName: data.customer_name,
    customerPhone: data.customer_phone ?? null,
    paymentMethod: data.payment_method,
    paymentStatus: data.payment_status,
    kitchenStatus: data.kitchen_status,
    total: Number(data.total ?? 0),
    idempotencyKey: data.idempotency_key,
    placedAt: data.placed_at,
    confirmedAt: data.confirmed_at ?? null,
    items: ((data.restaurant_customer_order_items as any[]) ?? []).map((it) => ({
      productId: it.product_id,
      productName: it.product_name_snapshot,
      quantity: it.quantity,
      unitPrice: Number(it.unit_price ?? 0),
      totalPrice: Number(it.total_price ?? 0),
      modifierSelections: typeof it.modifier_selections === 'object' && it.modifier_selections !== null
        ? (it.modifier_selections as Record<string, string[]>)
        : {},
      specialInstructions: it.special_instructions ?? undefined,
    })),
  }

  return { ok: true, order }
}

export async function getOrdersForTable(
  tableId: string,
): Promise<{ ok: boolean; orders: CustomerOrder[]; error?: string }> {
  const id = requireUuid(tableId, 'tableId')

  const { data, error } = await supabase
    .from('restaurant_customer_orders')
    .select('*, restaurant_customer_order_items(*)')
    .eq('restaurant_table_id', id)
    .order('placed_at', { ascending: false })

  if (error) {
    return { ok: false, orders: [], error: error.message }
  }

  const orders: CustomerOrder[] = ((data ?? []) as any[]).map((row) => ({
    id: row.id,
    organizationId: row.organization_id,
    storeId: row.store_id,
    diningSessionId: row.dining_session_id,
    guestSessionId: row.guest_session_id,
    restaurantTableId: row.restaurant_table_id,
    saleId: row.sale_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone ?? null,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    kitchenStatus: row.kitchen_status,
    total: Number(row.total ?? 0),
    idempotencyKey: row.idempotency_key,
    placedAt: row.placed_at,
    confirmedAt: row.confirmed_at ?? null,
    items: ((row.restaurant_customer_order_items as any[]) ?? []).map((it) => ({
      productId: it.product_id,
      productName: it.product_name_snapshot,
      quantity: it.quantity,
      unitPrice: Number(it.unit_price ?? 0),
      totalPrice: Number(it.total_price ?? 0),
      modifierSelections: typeof it.modifier_selections === 'object' && it.modifier_selections !== null
        ? (it.modifier_selections as Record<string, string[]>)
        : {},
      specialInstructions: it.special_instructions ?? undefined,
    })),
  }))

  return { ok: true, orders }
}

export async function getOrdersForKitchen(
  organizationId: string,
  storeId: string,
): Promise<{ ok: boolean; orders: CustomerOrder[]; error?: string }> {
  requireUuid(organizationId, 'organizationId')
  requireUuid(storeId, 'storeId')

  const { data, error } = await supabase
    .from('restaurant_customer_orders')
    .select('*, restaurant_customer_order_items(*)')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .in('kitchen_status', ['pending', 'confirmed', 'preparing', 'ready'])
    .order('placed_at', { ascending: true })

  if (error) {
    return { ok: false, orders: [], error: error.message }
  }

  const orders: CustomerOrder[] = ((data ?? []) as any[]).map((row) => ({
    id: row.id,
    organizationId: row.organization_id,
    storeId: row.store_id,
    diningSessionId: row.dining_session_id,
    guestSessionId: row.guest_session_id,
    restaurantTableId: row.restaurant_table_id,
    saleId: row.sale_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone ?? null,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    kitchenStatus: row.kitchen_status,
    total: Number(row.total ?? 0),
    idempotencyKey: row.idempotency_key,
    placedAt: row.placed_at,
    confirmedAt: row.confirmed_at ?? null,
    items: ((row.restaurant_customer_order_items as any[]) ?? []).map((it) => ({
      productId: it.product_id,
      productName: it.product_name_snapshot,
      quantity: it.quantity,
      unitPrice: Number(it.unit_price ?? 0),
      totalPrice: Number(it.total_price ?? 0),
      modifierSelections: typeof it.modifier_selections === 'object' && it.modifier_selections !== null
        ? (it.modifier_selections as Record<string, string[]>)
        : {},
      specialInstructions: it.special_instructions ?? undefined,
    })),
  }))

  return { ok: true, orders }
}
