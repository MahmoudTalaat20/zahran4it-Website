import { OrderSummary } from './order.model';

export function parseDetails(response: unknown, order: OrderSummary) {
  type Row = Record<string, unknown>;
  const record = (v: unknown): Row =>
    v && typeof v === 'object' && !Array.isArray(v) ? (v as Row) : {};
  const label = (...values: unknown[]) =>
    values.find((v): v is string => typeof v === 'string' && !!v.trim()) ?? '';
  const amount = (v: unknown) =>
    (typeof v === 'number' || (typeof v === 'string' && v.trim())) && Number.isFinite(Number(v))
      ? Number(v)
      : null;
  const envelope = record(response);
  const payload = envelope['result'] ?? envelope['data'] ?? response;
  const data = record(payload);
  const header = record(data['order'] ?? data);
  // Look for a line array, including nested order or details objects.
  const containers = [data, header, record(data['details']), record(header['details'])];
  const candidates = containers.flatMap(container =>
    ['orderDetails', 'orderItems', 'orderProducts', 'products', 'items', 'details']
      .map(key => container[key]),
  );
  const rows = Array.isArray(payload) ? payload : candidates.find(value => Array.isArray(value) && value.length > 0)
    ?? candidates.find(Array.isArray);
  const itemsReturned = Array.isArray(rows);
  if (
    envelope['success'] === false ||
    envelope['isSuccess'] === false ||
    (header['orderId'] != null && Number(header['orderId']) !== order.id)
  ) {
    throw new Error('Invalid order response');
  }
  const items = (Array.isArray(rows) ? rows : []).map(record).map((row) => {
    const product = record(row['product']);
    if (row['orderId'] != null && Number(row['orderId']) !== order.id) {
      throw new Error('Order mismatch');
    }
    return {
      name: label(
        row['productName_Ar'],
        product['name_Ar'],
        row['packageName_Ar'],
        row['name_Ar'],
        row['productName'],
        row['packageName'],
        row['name'],
        row['productName_En'],
        product['name_En'],
        row['packageName_En']
      ),
      quantity: amount(row['quantity'] ?? row['qty']),
      price: amount(row['unitPrice'] ?? row['productPrice'] ?? row['price']),
      total: amount(row['total'] ?? row['totalPrice']),
      photoURL: label(row['photoURL'], row['productURL'], row['packageURL'], row['image']),
    };
  });
  const firstRow = Array.isArray(rows) && rows.length > 0 ? record(rows[0]) : {};
  const status = label(header['status_Ar'], header['orderStatusName_Ar'], header['statusName'], header['orderStatusName_En']);
  const address = label(header['address']);
  const phone = label(header['clientPhone'], header['phone']);
  const notes = label(header['notes']);
  const fullName = label(header['fullName'], firstRow['fullName']);
  const orderDate = label(header['orderDate'], firstRow['orderDate'], order.orderDate);
  const deliveryDate = label(header['deliveryDate'], firstRow['deliveryDate']);
  const itemsSum = items.reduce((sum, item) => {
    const line = item.total ?? (item.price != null && item.quantity != null ? item.price * item.quantity : 0);
    return sum + line;
  }, 0);
  const headerTotal = amount(header['totalPrice'] ?? header['total']);
  const computedTotal = headerTotal ?? order.totalPrice ?? order.total ?? (items.length > 0 ? itemsSum : null);

  if (!Array.isArray(rows) && !status && !address && !phone && !notes && headerTotal === null) {
    throw new Error('Missing order details');
  }
  return {
    items,
    itemsReturned,
    status: status || order.status_Ar || order.orderStatusName_Ar || order.statusName,
    address: address || order.address,
    phone: phone || order.phone,
    notes: notes || order.notes,
    fullName,
    orderDate,
    deliveryDate,
    total: computedTotal,
  };
}
