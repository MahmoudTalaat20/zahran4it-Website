import { parseDetails } from './order-details';

describe('parseDetails', () => {
  const order = {id: 23, totalPrice: 40};
  it('reads product arrays under the returned order object', () => {
    const result = parseDetails({result:{order:{id:23, orderDetails:null, products:[
      {orderId:23, product:{name_Ar:'جهاز'}, quantity:2, productPrice:20}
    ]}}}, order);
    expect(result.itemsReturned).toBe(true);
    expect(result.items).toMatchObject([{name:'جهاز',quantity:2,price:20}]);
    expect(result.total).toBe(40);
  });
  it('distinguishes missing lines from an explicitly empty list', () => {
    const missing = parseDetails({result:{orderId:23,address:'Test',totalPrice:40}}, order);
    expect(missing.itemsReturned).toBe(false);
    expect(missing.items).toEqual([]);
    const empty = parseDetails({result:{orderId:23,orderDetails:[]}}, order);
    expect(empty.itemsReturned).toBe(true);
    expect(empty.items).toEqual([]);
  });
  it('preserves the existing orderItems shape and rejects another order', () => {
    expect(parseDetails({result:{orderItems:[{orderId:23,productName_Ar:'جهاز',qty:1,unitPrice:40}]}},order).items[0].name).toBe('جهاز');
    expect(() => parseDetails({result:{products:[{orderId:24,productName_Ar:'جهاز'}]}}, order)).toThrow('Order mismatch');
  });
});
