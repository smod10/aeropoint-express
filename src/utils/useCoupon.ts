import { useState } from 'react';
import { quoteLocalCoupon, recordLocalBooking, type LocalBasket } from '../services/couponStore';

type AppliedCoupon = { code: string; id: string; discount: number };
export function useCoupon(basket: LocalBasket | undefined) {
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState<AppliedCoupon>();
  const [message, setMessage] = useState('');
  let valid = false;
  let reason = '';
  if (basket && applied) {
    try {
      const current = quoteLocalCoupon(localStorage, applied.code, basket);
      valid = !!current.coupon && current.coupon.id === applied.id && !('error' in current.result) && current.result.discount === applied.discount;
      if (!valid) reason = 'error' in current.result ? current.result.error : 'The coupon or discount changed. Remove and apply it again.';
    } catch (error) { reason = error instanceof Error ? error.message : 'Unable to check coupon.'; }
  }
  const apply = () => {
    if (!basket) return;
    try {
      const current = quoteLocalCoupon(localStorage, code, basket);
      if ('error' in current.result) { setApplied(undefined); setMessage(current.result.error); return; }
      if (!current.coupon) throw new Error('Coupon not found.');
      setApplied({ code: current.coupon.code, id: current.coupon.id, discount: current.result.discount });
      setMessage('');
    } catch (error) { setApplied(undefined); setMessage(error instanceof Error ? error.message : 'Unable to check coupon.'); }
  };
  const remove = () => { setApplied(undefined); setCode(''); setMessage(''); };
  const check = (fresh: LocalBasket) => {
    if (applied) {
      if (!valid) throw new Error(reason || 'The coupon changed. Remove and apply it again.');
      const current = quoteLocalCoupon(localStorage, applied.code, fresh);
      if ('error' in current.result) throw new Error(current.result.error);
      if (!current.coupon || current.coupon.id !== applied.id || current.result.discount !== applied.discount) throw new Error('The coupon or discount changed. Remove and apply it again.');
    }
  };
  const record = (fresh: LocalBasket) => {
    check(fresh);
    recordLocalBooking(localStorage, fresh.email ?? '', applied?.id);
  };
  return { code, setCode, apply, remove, check, record, applied, discount: valid ? applied?.discount ?? 0 : 0, message: message || reason };
}
