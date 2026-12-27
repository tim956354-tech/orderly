# API

See [OpenAPI](openapi.json) for routes. Send JSON and X-App set to 1 on writes. Use the returned HttpOnly cookie on subsequent calls. POST /api/auth/login accepts email and password. GET /api/me returns the current user. POST /api/logout revokes the session. Use multipart form data with field file for uploads where supported. Errors use an error property. Expect 400 for validation, 401 for missing login, 403 for access denial, 409 for conflict and 429 for throttling.

GET /api/metrics takes from and to as ISO calendar dates. POST /api/sales accepts customerId, optional discountId and lines of productId and quantity. PATCH /api/sales/{id} accepts status. GET /api/invoices/{id} returns PDF. Viewers cannot change the store. Managers can fulfill orders. Owners provision staff.
