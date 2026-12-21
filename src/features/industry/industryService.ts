import { supabase } from '../../lib/supabase'
import { inventoryService } from '../catalog/inventoryService'
import { productService, type CreateProductInput } from '../catalog/productService'
import { stockIntakeService } from '../stock-intake/stockIntakeService'

export type GroceryStockRow = Awaited<ReturnType<typeof inventoryService.listForStore>>[number]
export type GroceryStockBatch = {
  id: string
  product_id: string
  receipt_id: string | null
  batch_code: string
  supplier_lot: string
  is_sellable: boolean
  source_type: 'receipt' | 'opening_balance' | 'adjustment' | 'return' | 'transfer_in'
  received_quantity: number
  remaining_quantity: number
  unit_cost: number
  manufactured_on: string | null
  expires_on: string | null
  received_at: string
}
export type GrocerySupplier = { id: string; name: string; phone: string; email: string; address: string; gstin: string; is_active: boolean }
export type GroceryPurchaseOrderLine = { id: string; product_id: string; product_name_snapshot: string; quantity_ordered: number; quantity_received: number; unit_cost: number }
export type GroceryPurchaseOrder = { id: string; supplier_id: string; supplier_name_snapshot:string; order_number: string; status: 'draft'|'approved'|'partially_received'|'received'|'cancelled'; expected_on: string|null; notes: string; created_at: string; lines: GroceryPurchaseOrderLine[] }
export type GrocerySupplierBalance = { supplier_id:string; outstanding_balance:number; purchases_total:number; payments_total:number; last_activity_at:string|null }
export type GrocerySupplierLedgerEntry = { id:string; supplier_id:string; entry_type:'purchase'|'payment'|'adjustment'; amount:number; reference:string; created_at:string }
export type GroceryPriceTier = { id: string; product_id: string; tier_code: 'retail'|'wholesale'; minimum_quantity: number; unit_price: number }
export type GrocerySupplierPurchaseReturn = { id: string; supplier_id: string; supplier_name_snapshot: string; return_number: string; status: 'posted'|'cancelled'; total_amount: number; reason: string; created_at: string }
export type GrocerySupplierPurchaseReturnLine = { product_id: string; product_name_snapshot: string; quantity: number; unit_cost: number; line_amount: number }

export type RestaurantRecipeLine = { ingredient_product_id:string; ingredient_name_snapshot:string; quantity_per_serving:number }
export type RestaurantRecipe = { id:string; menu_item_id:string; instructions:string; lines:RestaurantRecipeLine[] }
export type RestaurantReservation = { id:string; table_id:string; guest_name:string; guest_phone:string; party_size:number; starts_at:string; ends_at:string; notes:string; status:'confirmed'|'seated'|'completed'|'cancelled'|'no_show'; created_at:string }
export type RestaurantKitchenTicket = { id:string; order_id:string; order_number:number; order_type:string; customer_name:string; station_name:string; status:'queued'|'preparing'|'ready'|'served'|'cancelled'; queued_at:string; started_at:string|null; ready_at:string|null; lines:{id:string;order_line_id:string;item_name_snapshot:string;quantity:number;notes:string}[] }

export type RestaurantMenuItem = {
  id: string; organization_id: string; name: string; category: string; price: number; inventory_product_id: string | null;
  prep_station: string; is_available: boolean; created_at: string
}
export type RestaurantTable = {
  id: string; organization_id: string; store_id: string; table_number: string;
  seats: number; status: 'available' | 'occupied' | 'reserved'
}
export type RestaurantOrderLine = {
  item_name_snapshot: string
  quantity: number
  unit_price: number
  line_total: number
  inventory_product_id: string | null
}
export type RestaurantOrder = {
  id: string; idempotency_key: string; order_number: number; order_type: 'dine_in' | 'takeaway' | 'delivery';
  status: 'placed' | 'preparing' | 'ready' | 'served' | 'cancelled';
  customer_name: string; total: number; created_at: string; table_id: string | null
  lines: RestaurantOrderLine[]
}
export type ClinicPatient = {
  id: string; patient_number: number; full_name: string; phone: string;
  email: string; date_of_birth: string | null; created_at: string
}
export type ClinicPrescription = { id: string; patient_id: string; prescriber_name: string; prescriber_registration: string; issued_at: string; status: 'draft' | 'issued' | 'cancelled'; medications: { name: string; strength: string; dosage: string; frequency: string; duration: string }[]; instructions: string }
export type ClinicAppointment = {
  id: string; patient_id: string; appointment_at: string; reason: string;
  status: 'scheduled' | 'checked_in' | 'completed' | 'cancelled'
  patient?: Pick<ClinicPatient, 'full_name' | 'phone'>
}

export const industryService = {
  grocery: {
    listStock: inventoryService.listForStore,
    listProducts: productService.listForOrganization,
    createProduct: (input: CreateProductInput) => productService.create(input),
    receiveStock: stockIntakeService.postReceipt,
    async listSuppliers(organizationId: string): Promise<GrocerySupplier[]> {
      const { data, error } = await supabase.from('suppliers')
        .select('id,name,phone,email,address,gstin,is_active')
        .eq('organization_id',organizationId).eq('is_active',true).order('name')
      if(error) throw error
      return (data||[]) as GrocerySupplier[]
    },
    async listSupplierBalances(organizationId:string,storeId:string):Promise<GrocerySupplierBalance[]>{
      const {data,error}=await supabase.from('supplier_balance_summary')
        .select('supplier_id,outstanding_balance,purchases_total,payments_total,last_activity_at')
        .eq('organization_id',organizationId).eq('store_id',storeId)
      if(error) throw error
      return (data||[]).map(row=>({...row,outstanding_balance:Number(row.outstanding_balance),purchases_total:Number(row.purchases_total),payments_total:Number(row.payments_total)})) as GrocerySupplierBalance[]
    },
    async listSupplierLedger(organizationId:string,storeId:string):Promise<GrocerySupplierLedgerEntry[]>{
      const {data,error}=await supabase.from('supplier_ledger_entries')
        .select('id,supplier_id,entry_type,amount,reference,created_at')
        .eq('organization_id',organizationId).eq('store_id',storeId)
        .order('created_at',{ascending:false}).limit(500)
      if(error) throw error
      return (data||[]).map(row=>({...row,amount:Number(row.amount)})) as GrocerySupplierLedgerEntry[]
    },
    async updateSupplier(input:{organizationId:string;supplierId:string;name:string;phone?:string;email?:string;address?:string;gstin?:string}):Promise<void>{
      const {error}=await supabase.from('suppliers').update({
        name:input.name.trim(),phone:input.phone?.trim()||'',email:input.email?.trim()||'',
        address:input.address?.trim()||'',gstin:input.gstin?.trim().toUpperCase()||'',
      }).eq('organization_id',input.organizationId).eq('id',input.supplierId)
      if(error) throw error
    },
    async archiveSupplier(organizationId:string,supplierId:string):Promise<void>{
      const {data:balances,error:balanceError}=await supabase.from('supplier_balance_summary')
        .select('outstanding_balance').eq('organization_id',organizationId).eq('supplier_id',supplierId)
      if(balanceError) throw balanceError
      const hasOutstanding=(balances||[]).some(row=>Math.abs(Number(row.outstanding_balance||0))>0.009)
      if(hasOutstanding) throw new Error('Settle or reconcile this supplier balance across all branches before archiving the supplier.')
      const {data:openOrders,error:orderError}=await supabase.from('purchase_orders')
        .select('id').eq('organization_id',organizationId).eq('supplier_id',supplierId)
        .in('status',['draft','approved','partially_received']).limit(1)
      if(orderError) throw orderError
      if((openOrders||[]).length) throw new Error('Complete or cancel this supplier\'s open purchase orders before archiving.')
      const {error}=await supabase.from('suppliers').update({is_active:false})
        .eq('organization_id',organizationId).eq('id',supplierId)
      if(error) throw error
    },
    async createSupplier(input: { organizationId: string; name: string; phone?: string; email?: string; address?: string; gstin?: string }): Promise<void> {
      const { error } = await supabase.from('suppliers').insert({
        organization_id:input.organizationId,name:input.name.trim(),phone:input.phone?.trim()||'',
        email:input.email?.trim()||'',address:input.address?.trim()||'',gstin:input.gstin?.trim().toUpperCase()||'',
      })
      if(error) throw error
    },
    async listPurchaseOrders(organizationId: string, storeId: string): Promise<GroceryPurchaseOrder[]> {
      const { data, error } = await supabase.from('purchase_orders')
        .select('id,supplier_id,supplier_name_snapshot,order_number,status,expected_on,notes,created_at')
        .eq('organization_id',organizationId).eq('store_id',storeId)
        .order('created_at',{ascending:false}).limit(100)
      if(error) throw error
      const orders=(data||[]) as Omit<GroceryPurchaseOrder,'lines'>[]
      if(!orders.length) return []
      const {data: lines,error: lineError}=await supabase.from('purchase_order_lines')
        .select('id,purchase_order_id,product_id,product_name_snapshot,quantity_ordered,quantity_received,unit_cost')
        .eq('organization_id',organizationId).eq('store_id',storeId)
        .in('purchase_order_id',orders.map(order=>order.id))
      if(lineError) throw lineError
      const byOrder=new Map<string,GroceryPurchaseOrderLine[]>()
      for(const line of lines||[]){
        const rows=byOrder.get(line.purchase_order_id)||[]
        rows.push({...line,quantity_ordered:Number(line.quantity_ordered),quantity_received:Number(line.quantity_received),unit_cost:Number(line.unit_cost)})
        byOrder.set(line.purchase_order_id,rows)
      }
      return orders.map(order=>({...order,lines:byOrder.get(order.id)||[]})) as GroceryPurchaseOrder[]
    },
    async createPurchaseOrder(input: { organizationId:string; storeId:string; supplierId:string; orderNumber:string; expectedOn?:string; notes?:string; lines:{product_id:string;quantity:number;unit_cost:number}[] }): Promise<string> {
      const {data,error}=await supabase.rpc('create_purchase_order',{
        p_organization_id:input.organizationId,p_store_id:input.storeId,p_supplier_id:input.supplierId,
        p_order_number:input.orderNumber.trim(),p_expected_on:input.expectedOn||null,p_notes:input.notes||'',p_lines:input.lines,
      })
      if(error) throw error
      return data as string
    },
    async cancelPurchaseOrder(organizationId:string,storeId:string,orderId:string,reason:string):Promise<void>{
      const {error}=await supabase.rpc('cancel_purchase_order',{
        p_organization_id:organizationId,p_store_id:storeId,p_order_id:orderId,p_reason:reason.trim(),
      })
      if(error) throw error
    },
    async approvePurchaseOrder(organizationId:string,storeId:string,orderId:string):Promise<void>{
      const {error}=await supabase.rpc('approve_purchase_order',{p_organization_id:organizationId,p_store_id:storeId,p_order_id:orderId})
      if(error) throw error
    },
    async receivePurchaseOrder(input:{organizationId:string;storeId:string;orderId:string;invoiceNumber:string;invoiceDate:string;idempotencyKey:string;lines:{product_id:string;quantity:number;unit_cost?:number;batch_code?:string;supplier_lot?:string;manufactured_on?:string;expires_on?:string}[]}):Promise<{receipt_id:string;duplicate:boolean;status:string}>{
      const {data,error}=await supabase.rpc('receive_purchase_order',{
        p_organization_id:input.organizationId,p_store_id:input.storeId,p_order_id:input.orderId,
        p_invoice_number:input.invoiceNumber.trim(),p_invoice_date:input.invoiceDate,
        p_idempotency_key:input.idempotencyKey,
        p_lines:input.lines.map(line=>({product_id:line.product_id,quantity:line.quantity,unit_cost:line.unit_cost})),
        p_batch_details:input.lines.map(line=>({product_id:line.product_id,batch_code:line.batch_code||'',supplier_lot:line.supplier_lot||'',manufactured_on:line.manufactured_on||null,expires_on:line.expires_on||null})),
      })
      if(error) throw error
      return data as {receipt_id:string;duplicate:boolean;status:string}
    },
    async recordSupplierPayment(input:{organizationId:string;storeId:string;supplierId:string;amount:number;reference:string;idempotencyKey:string}):Promise<void>{
      const {error}=await supabase.rpc('record_supplier_payment',{
        p_organization_id:input.organizationId,p_store_id:input.storeId,p_supplier_id:input.supplierId,
        p_amount:input.amount,p_reference:input.reference.trim(),p_idempotency_key:input.idempotencyKey,
      })
      if(error) throw error
    },
    async listSupplierPurchaseReturns(organizationId:string,storeId:string):Promise<GrocerySupplierPurchaseReturn[]>{
      const {data,error}=await supabase.from('supplier_purchase_returns')
        .select('id,supplier_id,supplier_name_snapshot,return_number,status,total_amount,reason,created_at')
        .eq('organization_id',organizationId).eq('store_id',storeId)
        .order('created_at',{ascending:false}).limit(200)
      if(error) throw error
      return (data||[]).map(row=>({...row,total_amount:Number(row.total_amount)})) as GrocerySupplierPurchaseReturn[]
    },
    async recordSupplierPurchaseReturn(input:{organizationId:string;storeId:string;supplierId:string;returnNumber:string;reason:string;idempotencyKey:string;lines:{product_id:string;quantity:number;unit_cost:number}[]}):Promise<{return_id:string;return_number:string;total_amount:number;duplicate:boolean}>{
      const {data,error}=await supabase.rpc('record_supplier_purchase_return',{
        p_organization_id:input.organizationId,p_store_id:input.storeId,p_supplier_id:input.supplierId,
        p_return_number:input.returnNumber.trim(),p_reason:input.reason.trim(),
        p_idempotency_key:input.idempotencyKey,
        p_request_hash:JSON.stringify({supplierId:input.supplierId,returnNumber:input.returnNumber,lines:input.lines,reason:input.reason}),
        p_lines:input.lines.map(l=>({product_id:l.product_id,quantity:l.quantity,unit_cost:l.unit_cost})),
      })
      if(error) throw error
      return data as {return_id:string;return_number:string;total_amount:number;duplicate:boolean}
    },
    async recordSupplierOpeningBalance(input:{organizationId:string;storeId:string;supplierId:string;amount:number;reference:string;idempotencyKey:string}):Promise<void>{
      const {error}=await supabase.rpc('record_supplier_opening_balance',{
        p_organization_id:input.organizationId,p_store_id:input.storeId,p_supplier_id:input.supplierId,
        p_amount:input.amount,p_reference:input.reference.trim(),
        p_idempotency_key:input.idempotencyKey,
        p_request_hash:JSON.stringify({supplierId:input.supplierId,amount:input.amount,reference:input.reference}),
      })
      if(error) throw error
    },
    async listPriceTiers(organizationId:string,storeId:string):Promise<GroceryPriceTier[]>{
      const {data,error}=await supabase.from('product_price_tiers')
        .select('id,product_id,tier_code,minimum_quantity,unit_price')
        .eq('organization_id',organizationId).eq('store_id',storeId)
        .order('product_id').order('tier_code').order('minimum_quantity')
      if(error) throw error
      return (data||[]).map(row=>({...row,minimum_quantity:Number(row.minimum_quantity),unit_price:Number(row.unit_price)})) as GroceryPriceTier[]
    },
    async savePriceTier(input:{organizationId:string;storeId:string;productId:string;tierCode:'retail'|'wholesale';minimumQuantity:number;unitPrice:number}):Promise<void>{
      const {error}=await supabase.from('product_price_tiers').upsert({
        organization_id:input.organizationId,store_id:input.storeId,product_id:input.productId,
        tier_code:input.tierCode,minimum_quantity:input.minimumQuantity,unit_price:input.unitPrice,
      },{onConflict:'organization_id,store_id,product_id,tier_code,minimum_quantity'})
      if(error) throw error
    },
    async listBatches(organizationId: string, storeId: string): Promise<GroceryStockBatch[]> {
      const { data, error } = await supabase.from('stock_batches')
        .select('id,product_id,receipt_id,batch_code,supplier_lot,is_sellable,source_type,received_quantity,remaining_quantity,unit_cost,manufactured_on,expires_on,received_at')
        .eq('organization_id', organizationId).eq('store_id', storeId)
        .order('expires_on', { ascending: true, nullsFirst: false })
        .order('received_at', { ascending: true })
      if (error) throw error
      return (data || []).map(row => ({
        ...row,
        received_quantity: Number(row.received_quantity),
        remaining_quantity: Number(row.remaining_quantity),
        unit_cost: Number(row.unit_cost),
      })) as GroceryStockBatch[]
    },
    async releaseBatch(input: { organizationId: string; storeId: string; batchId: string; batchCode?: string; manufacturedOn?: string; expiresOn?: string }): Promise<void> {
      const { error } = await supabase.rpc('release_stock_batch', {
        p_organization_id: input.organizationId,
        p_store_id: input.storeId,
        p_batch_id: input.batchId,
        p_batch_code: input.batchCode || null,
        p_manufactured_on: input.manufacturedOn || null,
        p_expires_on: input.expiresOn || null,
      })
      if (error) throw error
    },
    async writeOffBatch(input: { organizationId: string; storeId: string; batchId: string; quantity: number; reason: string; idempotencyKey: string }): Promise<void> {
      const { error } = await supabase.rpc('write_off_stock_batch', {
        p_organization_id: input.organizationId,
        p_store_id: input.storeId,
        p_batch_id: input.batchId,
        p_quantity: input.quantity,
        p_reason: input.reason.trim(),
        p_idempotency_key: input.idempotencyKey,
      })
      if (error) throw error
    },
  },
  restaurant: {
    async listMenu(organizationId: string): Promise<RestaurantMenuItem[]> {
      const { data, error } = await supabase.from('restaurant_menu_items')
        .select('id,organization_id,name,category,price,inventory_product_id,prep_station,is_available,created_at')
        .eq('organization_id', organizationId).order('category').order('name')
      if (error) throw error
      return (data || []) as RestaurantMenuItem[]
    },
    async saveMenuItem(input: { organizationId: string; name: string; category: string; price: number; inventoryProductId: string; prepStation: string }): Promise<void> {
      const { error } = await supabase.from('restaurant_menu_items').insert({
        organization_id: input.organizationId, name: input.name.trim(),
        category: input.category.trim() || 'General', price: input.price,
        inventory_product_id: input.inventoryProductId,
        prep_station: input.prepStation.trim() || 'Kitchen',
      })
      if (error) throw error
    },
    async setMenuAvailability(organizationId: string, id: string, isAvailable: boolean): Promise<void> {
      const { error } = await supabase.from('restaurant_menu_items').update({ is_available: isAvailable })
        .eq('organization_id', organizationId).eq('id', id)
      if (error) throw error
    },
    async listRecipes(organizationId:string,storeId:string):Promise<RestaurantRecipe[]>{
      const {data,error}=await supabase.from('restaurant_recipes')
        .select('id,menu_item_id,instructions').eq('organization_id',organizationId).eq('store_id',storeId).eq('is_active',true)
      if(error) throw error
      const recipes=(data||[]) as Omit<RestaurantRecipe,'lines'>[]
      if(!recipes.length) return []
      const {data:lines,error:lineError}=await supabase.from('restaurant_recipe_lines')
        .select('recipe_id,ingredient_product_id,ingredient_name_snapshot,quantity_per_serving')
        .eq('organization_id',organizationId).eq('store_id',storeId).in('recipe_id',recipes.map(recipe=>recipe.id))
      if(lineError) throw lineError
      const byRecipe=new Map<string,RestaurantRecipeLine[]>()
      for(const line of lines||[]){
        const rows=byRecipe.get(line.recipe_id)||[]
        rows.push({...line,quantity_per_serving:Number(line.quantity_per_serving)})
        byRecipe.set(line.recipe_id,rows)
      }
      return recipes.map(recipe=>({...recipe,lines:byRecipe.get(recipe.id)||[]})) as RestaurantRecipe[]
    },
    async saveRecipe(input:{organizationId:string;storeId:string;menuItemId:string;instructions:string;lines:{product_id:string;quantity_per_serving:number}[]}):Promise<void>{
      const {error}=await supabase.rpc('save_restaurant_recipe',{
        p_organization_id:input.organizationId,p_store_id:input.storeId,p_menu_item_id:input.menuItemId,
        p_instructions:input.instructions,p_lines:input.lines,
      })
      if(error) throw error
    },
    async listTables(organizationId: string, storeId: string): Promise<RestaurantTable[]> {
      const { data, error } = await supabase.from('restaurant_tables')
        .select('id,organization_id,store_id,table_number,seats,status')
        .eq('organization_id', organizationId).eq('store_id', storeId).order('table_number')
      if (error) throw error
      return (data || []) as RestaurantTable[]
    },
    async createTable(input: { organizationId: string; storeId: string; tableNumber: string; seats: number }): Promise<void> {
      const { error } = await supabase.from('restaurant_tables').insert({
        organization_id: input.organizationId, store_id: input.storeId,
        table_number: input.tableNumber.trim(), seats: input.seats,
      })
      if (error) throw error
    },
    async listReservations(organizationId:string,storeId:string,from?:string,to?:string):Promise<RestaurantReservation[]> {
      let query=supabase.from('restaurant_reservations')
        .select('id,table_id,guest_name,guest_phone,party_size,starts_at,ends_at,notes,status,created_at')
        .eq('organization_id',organizationId).eq('store_id',storeId)
        .order('starts_at',{ascending:true}).limit(250)
      if(from) query=query.gte('starts_at',from)
      if(to) query=query.lt('starts_at',to)
      const {data,error}=await query
      if(error) throw error
      return (data||[]).map(row=>({...row,party_size:Number(row.party_size)})) as RestaurantReservation[]
    },
    async createReservation(input:{organizationId:string;storeId:string;tableId:string;idempotencyKey:string;guestName:string;guestPhone:string;partySize:number;startsAt:string;endsAt:string;notes?:string}):Promise<{reservation_id:string;duplicate:boolean;status:string}> {
      const {data,error}=await supabase.rpc('create_restaurant_reservation',{
        p_organization_id:input.organizationId,p_store_id:input.storeId,p_table_id:input.tableId,
        p_idempotency_key:input.idempotencyKey,p_guest_name:input.guestName.trim(),
        p_guest_phone:input.guestPhone.trim(),p_party_size:input.partySize,
        p_starts_at:input.startsAt,p_ends_at:input.endsAt,p_notes:input.notes?.trim()||'',
      })
      if(error) throw error
      return data as {reservation_id:string;duplicate:boolean;status:string}
    },
    async updateReservationStatus(organizationId:string,storeId:string,reservationId:string,status:'seated'|'completed'|'cancelled'|'no_show'):Promise<void>{
      const {error}=await supabase.rpc('update_restaurant_reservation_status',{
        p_organization_id:organizationId,p_store_id:storeId,p_reservation_id:reservationId,p_status:status,
      })
      if(error) throw error
    },
    async listKitchenTickets(organizationId:string,storeId:string):Promise<RestaurantKitchenTicket[]>{
      const {data,error}=await supabase.from('restaurant_kitchen_tickets')
        .select('id,order_id,station_name,status,queued_at,started_at,ready_at,restaurant_orders!inner(order_number,order_type,customer_name),restaurant_kitchen_ticket_lines(id,order_line_id,item_name_snapshot,quantity,notes)')
        .eq('organization_id',organizationId).eq('store_id',storeId)
        .in('status',['queued','preparing','ready']).order('queued_at',{ascending:true})
      if(error) throw error
      return (data||[]).map((row:any)=>({
        id:row.id,order_id:row.order_id,station_name:row.station_name,status:row.status,
        queued_at:row.queued_at,started_at:row.started_at,ready_at:row.ready_at,
        order_number:Number(row.restaurant_orders?.order_number||0),
        order_type:row.restaurant_orders?.order_type||'takeaway',
        customer_name:row.restaurant_orders?.customer_name||'',
        lines:(row.restaurant_kitchen_ticket_lines||[]).map((line:any)=>({...line,quantity:Number(line.quantity)})),
      })) as RestaurantKitchenTicket[]
    },
    async updateKitchenTicketStatus(organizationId:string,storeId:string,ticketId:string,status:'preparing'|'ready'|'cancelled'):Promise<{order_ready:boolean;ticket_status:string}>{
      const {data,error}=await supabase.rpc('update_restaurant_kitchen_ticket_status',{
        p_organization_id:organizationId,p_store_id:storeId,p_ticket_id:ticketId,p_status:status,
      })
      if(error) throw error
      return data as {order_ready:boolean;ticket_status:string}
    },
    async listOrders(organizationId: string, storeId: string): Promise<RestaurantOrder[]> {
      const { data, error } = await supabase.from('restaurant_orders')
        .select('id,idempotency_key,order_number,order_type,status,customer_name,total,created_at,table_id')
        .eq('organization_id', organizationId).eq('store_id', storeId)
        .order('created_at', { ascending: false }).limit(50)
      if (error) throw error
      const rows = (data || []) as RestaurantOrder[]
      if (!rows.length) return rows
      const { data: lineRows, error: lineError } = await supabase.from('restaurant_order_lines')
        .select('order_id,item_name_snapshot,quantity,unit_price,line_total,inventory_product_id')
        .eq('organization_id', organizationId).eq('store_id', storeId)
        .in('order_id', rows.map(row => row.id))
      if (lineError) throw lineError
      const byOrder = new Map<string, NonNullable<RestaurantOrder['lines']>>()
      for (const line of lineRows || []) {
        const list = byOrder.get(line.order_id) || []
        list.push({ item_name_snapshot: line.item_name_snapshot, quantity: Number(line.quantity), unit_price: Number(line.unit_price), line_total: Number(line.line_total), inventory_product_id: line.inventory_product_id })
        byOrder.set(line.order_id, list)
      }
      return rows.map(row => ({ ...row, lines: byOrder.get(row.id) || [] }))
    },
    async createOrder(input: { organizationId: string; storeId: string; idempotencyKey: string; tableId?: string | null; orderType: string; customerName: string; notes: string; lines: { menu_item_id: string; quantity: number }[] }): Promise<{ order_id: string; order_number: number; total: number; duplicate: boolean }> {
      const { data, error } = await supabase.rpc('create_restaurant_order', {
        p_organization_id: input.organizationId, p_store_id: input.storeId,
        p_idempotency_key: input.idempotencyKey, p_table_id: input.tableId ?? null, p_order_type: input.orderType,
        p_customer_name: input.customerName, p_notes: input.notes, p_lines: input.lines,
      })
      if (error) throw error
      return data as { order_id: string; order_number: number; total: number; duplicate: boolean }
    },
    async updateOrderStatus(organizationId: string, storeId: string, orderId: string, status: string): Promise<void> {
      const { error } = await supabase.rpc('update_restaurant_order_status', {
        p_organization_id: organizationId, p_store_id: storeId,
        p_order_id: orderId, p_status: status,
      })
      if (error) throw error
    },
  },
  clinic: {
    async listPatients(organizationId: string, storeId: string): Promise<ClinicPatient[]> {
      const { data, error } = await supabase.from('clinic_patients')
        .select('id,patient_number,full_name,phone,email,date_of_birth,created_at')
        .eq('organization_id', organizationId).eq('store_id', storeId)
        .order('full_name').limit(200)
      if (error) throw error
      return (data || []) as ClinicPatient[]
    },
    async createPatient(input: { organizationId: string; storeId: string; fullName: string; phone: string; email: string; dateOfBirth: string }): Promise<void> {
      const { error } = await supabase.rpc('create_clinic_patient', {
        p_organization_id: input.organizationId, p_store_id: input.storeId,
        p_full_name: input.fullName.trim(), p_phone: input.phone.trim(),
        p_email: input.email.trim(), p_date_of_birth: input.dateOfBirth || null,
      })
      if (error) throw error
    },
    async listAppointments(organizationId: string, storeId: string): Promise<ClinicAppointment[]> {
      const { data, error } = await supabase.from('clinic_appointments')
        .select('id,patient_id,appointment_at,reason,status,clinic_patients(full_name,phone)')
        .eq('organization_id', organizationId).eq('store_id', storeId)
        .order('appointment_at', { ascending: true }).limit(200)
      if (error) throw error
      return (data || []).map((row: any) => ({
        ...row, patient: Array.isArray(row.clinic_patients) ? row.clinic_patients[0] : row.clinic_patients,
      })) as ClinicAppointment[]
    },
    async createAppointment(input: { organizationId: string; storeId: string; patientId: string; appointmentAt: string; reason: string }): Promise<void> {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) throw new Error('Sign in is required.')
      const { error } = await supabase.from('clinic_appointments').insert({
        organization_id: input.organizationId, store_id: input.storeId,
        patient_id: input.patientId, appointment_at: input.appointmentAt,
        reason: input.reason.trim(), created_by: userData.user.id,
      })
      if (error) throw error
    },
    async updateAppointmentStatus(organizationId: string, storeId: string, id: string, status: string): Promise<void> {
      const { error } = await supabase.from('clinic_appointments').update({ status })
        .eq('organization_id', organizationId).eq('store_id', storeId).eq('id', id)
      if (error) throw error
    },
    async listPrescriptions(organizationId: string, storeId: string): Promise<ClinicPrescription[]> {
      const { data, error } = await supabase.from('clinic_prescriptions')
        .select('id,patient_id,prescriber_name,prescriber_registration,issued_at,status,medications,instructions')
        .eq('organization_id', organizationId).eq('store_id', storeId)
        .order('issued_at', { ascending: false }).limit(100)
      if (error) throw error
      return (data || []) as ClinicPrescription[]
    },
    async createPrescription(input: { organizationId: string; storeId: string; patientId: string; prescriberName: string; prescriberRegistration: string; medication: { name: string; strength: string; dosage: string; frequency: string; duration: string }; instructions: string }): Promise<void> {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) throw new Error('Sign in is required.')
      const medication = Object.fromEntries(Object.entries(input.medication).map(([key, value]) => [key, value.trim()]))
      if (Object.values(medication).some(value => !value)) throw new Error('Complete all medication details.')
      const { error } = await supabase.from('clinic_prescriptions').insert({
        organization_id: input.organizationId, store_id: input.storeId, patient_id: input.patientId,
        prescriber_name: input.prescriberName.trim(), prescriber_registration: input.prescriberRegistration.trim(),
        medications: [medication], instructions: input.instructions.trim(), created_by: userData.user.id,
      })
      if (error) throw error
    },
  },
}
