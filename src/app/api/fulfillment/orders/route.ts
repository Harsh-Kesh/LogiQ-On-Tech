import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadPersistentOrders, createOutboundOrder, generatePickListForOrder } from '@/lib/orders';
import { cleanText, textError, intError, moneyError, priceError } from '@/lib/validation';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const warehouseCode = searchParams.get('warehouseCode');
    const paramVendorId = searchParams.get('vendorId');
    const status = searchParams.get('status');

    let orders = await loadPersistentOrders();

    const userRole = (session.user as any)?.role;
    const userId = (session.user as any)?.id;
    const userEmail = session.user.email?.toLowerCase().trim() || '';

    // Multi-tenant Scoping: If user is a VENDOR, restrict strictly to orders belonging to this vendor
    if (userRole === 'VENDOR') {
      const vendorId = `vnd_${userId}`;
      orders = orders.filter((o) => {
        const matchesId = o.vendorId && (o.vendorId === vendorId || o.vendorId === userId);
        const matchesEmail = o.vendorEmail && o.vendorEmail.toLowerCase().trim() === userEmail;
        return Boolean(matchesId || matchesEmail);
      });
    } else if (paramVendorId) {
      orders = orders.filter((o) => o.vendorId === paramVendorId);
    }

    if (warehouseCode && warehouseCode !== 'ALL' && warehouseCode !== 'UNASSIGNED') {
      orders = orders.filter((o) => o.warehouseCode === warehouseCode);
    }

    if (status && status !== 'ALL') {
      orders = orders.filter((o) => o.status === status);
    }

    return NextResponse.json({ success: true, count: orders.length, orders });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to fetch orders' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    const { action, orderId, vendorId, items } = body;
    const customerName = cleanText(body.customerName);
    const deliveryAddress = cleanText(body.deliveryAddress);
    const warehouseCode = cleanText(body.warehouseCode);
    const warehouseName = cleanText(body.warehouseName);
    const vendorName = cleanText(body.vendorName);
    const notes = String(body.notes ?? '').trim() || undefined;

    if (action !== undefined && action !== 'generate-pick-list') {
      return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
    }

    if (action === 'generate-pick-list') {
      if (!orderId || typeof orderId !== 'string' || orderId.length > 100) return NextResponse.json({ error: 'Order ID is required' }, { status: 400 });
      const updatedOrder = await generatePickListForOrder(orderId);
      if (!updatedOrder) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      return NextResponse.json({ success: true, message: `Pick list generated for ${updatedOrder.orderNumber}`, order: updatedOrder });
    }

    // Default: Create Outbound Order
    if (!customerName || !deliveryAddress || !warehouseCode || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Missing required order parameters' }, { status: 400 });
    }
    if (items.length > 200) return NextResponse.json({ error: 'An order can have at most 200 items.' }, { status: 400 });
    const fieldError =
      textError(customerName, 'Customer name', { max: 200 }) ||
      textError(deliveryAddress, 'Delivery address', { min: 5, max: 300 }) ||
      textError(warehouseCode, 'Warehouse', { max: 30 }) ||
      textError(warehouseName, 'Warehouse name', { required: false, max: 100 }) ||
      textError(vendorName, 'Vendor name', { required: false, max: 200 }) ||
      (vendorId !== undefined && vendorId !== null && (typeof vendorId !== 'string' || vendorId.length > 100) ? 'Invalid vendor id.' : null) ||
      textError(notes || '', 'Notes', { required: false, max: 1000 }) ||
      items.map((it: any, i: number) => {
        const n = `Item ${i + 1}`;
        if (!it || typeof it !== 'object') return `${n} is invalid.`;
        return textError(cleanText(it.itemMasterId), `${n} item id`, { max: 100 }) ||
          textError(cleanText(it.sku), `${n} SKU`, { max: 60 }) ||
          textError(cleanText(it.itemName), `${n} name`, { required: false, max: 200 }) ||
          textError(cleanText(it.barcode), `${n} barcode`, { required: false, max: 64 }) ||
          intError(it.quantityRequested, `${n} quantity`, 1, 100_000) ||
          (it.unitPrice !== undefined && it.unitPrice !== null ? priceError(it.unitPrice, `${n} unit price`, 0, 1_000_000) : null);
      }).find(Boolean);
    if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

    const userRole = (session.user as any)?.role;
    const userId = (session.user as any)?.id;
    const resolvedVendorId = userRole === 'VENDOR' ? userId : (vendorId || userId);
    const resolvedVendorName = vendorName || (session.user as any).companyName || session.user.name || 'Vendor Partner';

    const order = await createOutboundOrder({
      customerName,
      deliveryAddress,
      warehouseCode,
      warehouseName: warehouseName || warehouseCode,
      vendorId: resolvedVendorId,
      vendorName: resolvedVendorName,
      items: items.map((it: any) => ({
        itemMasterId: cleanText(it.itemMasterId),
        sku: cleanText(it.sku),
        itemName: cleanText(it.itemName),
        barcode: cleanText(it.barcode),
        quantityRequested: Number(it.quantityRequested),
        unitPrice: it.unitPrice !== undefined && it.unitPrice !== null ? Number(it.unitPrice) : undefined,
      })),
      notes,
    });

    return NextResponse.json({ success: true, message: `Created Outbound Order ${order.orderNumber}`, order }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to process order request' }, { status: 500 });
  }
}
