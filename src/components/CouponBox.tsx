import type { useCoupon } from '../utils/useCoupon';
type CouponControl = ReturnType<typeof useCoupon>;
export default function CouponBox({ coupon }: { coupon: CouponControl }) {
  return <section className="space-y-2 rounded-xl border bg-white p-4">
    <h2 className="font-bold">Apply coupon</h2>
    <p className="text-sm text-slate-600">Coupon and booking checks are local to this browser only.</p>
    <label className="block text-sm font-semibold">Coupon code<input className="mt-1 w-full rounded border p-2" value={coupon.code} onChange={event => { if (coupon.applied) coupon.remove(); coupon.setCode(event.target.value); }} /></label>
    <div className="flex gap-4"><button type="button" className="underline" onClick={coupon.apply}>Apply coupon</button>{coupon.applied && <button type="button" className="underline" onClick={coupon.remove}>Remove coupon</button>}</div>
    {coupon.applied && coupon.discount > 0 && <p role="status">Discount: NGN {coupon.discount.toLocaleString('en-NG')}</p>}
    {coupon.message && <p role="alert" className="text-red-700">{coupon.message}</p>}
  </section>;
}
