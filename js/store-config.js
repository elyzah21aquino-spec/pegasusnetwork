/*
 * PEGASUSPVP STORE — PUBLIC CONFIGURATION
 *
 * This file is intentionally safe to publish. Only public catalogue URLs,
 * public product display data, and public checkout URLs belong here.
 * Never add payment secrets, database passwords, service-role keys, or
 * private API credentials to this file.
 *
 * Configure a trusted catalogue endpoint or populate `products` with the
 * official catalogue. The checkout endpoint must validate product IDs,
 * quantities, prices, currency, and the Minecraft account on the server.
 */
window.PEGASUS_STORE_CONFIG = window.PEGASUS_STORE_CONFIG || {
  catalogueUrl: '',
  checkoutUrl: '',
  paymentHosts: [],
  products: []
};
