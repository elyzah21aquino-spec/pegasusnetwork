/* PEGASUS NETWORK STORE — PUBLIC CONFIGURATION (single source of truth for catalogue data).
   Safe to publish: no secrets. Checkout/payment/delivery must be validated server-side.
   Gold: base rate 1,300 GOLD = $10. Edit products here only. */
window.PEGASUS_STORE_CONFIG = window.PEGASUS_STORE_CONFIG || {
  catalogueUrl: '', checkoutUrl: '', paymentHosts: [],
  products: [
    { id:'gold-1300',  category:'gold', name:'1,300 Gold',   gold:1300,   price:10,  bonusPct:0,  originalPrice:12.99,  discountPct:23 },
    { id:'gold-3000',  category:'gold', name:'3,000 Gold',   gold:3000,   price:20,  bonusPct:15, originalPrice:29.99,  discountPct:33 },
    { id:'gold-7500',  category:'gold', name:'7,500 Gold',   gold:7500,   price:45,  bonusPct:28, originalPrice:74.99,  discountPct:40, badge:'MOST POPULAR' },
    { id:'gold-16000', category:'gold', name:'16,000 Gold',  gold:16000,  price:90,  bonusPct:37, originalPrice:159.99, discountPct:44 },
    { id:'gold-35000', category:'gold', name:'35,000 Gold',  gold:35000,  price:180, bonusPct:50, originalPrice:359.99, discountPct:50 },
    { id:'gold-65000', category:'gold', name:'65,000 Gold',  gold:65000,  price:325, bonusPct:54, originalPrice:649.99, discountPct:50 },
    { id:'gold-100000',category:'gold', name:'100,000 Gold', gold:100000, price:450, bonusPct:71, originalPrice:999.99, discountPct:55, badge:'BEST VALUE' }
  ]
};
