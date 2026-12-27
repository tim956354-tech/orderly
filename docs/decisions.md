# Engineering decisions

Prices use integer USD cents. Each sale snapshots unit prices and the discount. Conditional stock decrements run in a transaction with consistent product ordering. Cancellation transitions require a matching prior state so stock returns once. The server groups non-cancelled orders by UTC month.

Use a single origin to avoid cross-site cookie configuration. Mutations require a custom header and reject unexpected origins. No third-party CORS permissions are issued. Session tokens are random and only their digests are persisted. HTTPS enables Secure cookies. Password hashing uses Node Argon2id, 32 MiB, three passes and a per-password salt.

This console assumes one store and currency. Store staff can access customer data. Listings paginate on the client and work best with small catalogs. The UI creates single-line orders. The API accepts multiple lines. No settlement, tax engine or carrier integration.
