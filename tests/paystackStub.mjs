export const paystackStubScript = () => {
  window.__paystackCalls = [];
  window.PaystackPop = {
    setup(options) {
      return { openIframe() { window.__paystackCalls.push({ amount: options.amount, currency: options.currency, email: options.email }); options.callback({ reference: `T${window.__paystackCalls.length}-${Date.now()}` }); } };
    },
  };
};
export const payButton = { name: /^Pay / };