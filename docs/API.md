# HTTP reference

Base URL `http://127.0.0.1:4000/api`. Send JSON. POST /login accepts email and password, returning token, role and email. Send `Authorization: Bearer <token>` on all other endpoints. Tokens expire after eight hours.

| Resource | Operations | Request fields |
|---|---|---|
| /customers | GET, POST | name, phone (10 digits as text), email, address, state (full name), gstin |
| /products | GET, POST | name, sku, unit (Pcs, Kg, Box), price, gst (0/5/12/18/28), opening, reorder |
| /customers/:id and /products/:id | GET, PUT, DELETE | Full replacement of editable fields on PUT. Omit opening and stock. DELETE archives, Admin only. |
| /products/:id/ledger | GET | Newest first. Each row includes in, out, balance, type, reference, user and createdAt. |
| /orders | GET, POST | customer ID and items array as below |
| /orders/:id | GET, PUT | PUT replaces draft inputs. GET includes snapshots, amounts and any invoice. |
| /orders/:id/confirm | POST | Empty body. Draft only. |
| /orders/:id/cancel | POST | Empty body. Draft or confirmed. Only Admin may reverse a confirmation. |
| /orders/:id/invoice | POST | Empty body. Confirmed only. |
| /dashboard | GET | Returns sales, counts keyed by populated status, top and low arrays. |

Example order body using Postman variables set by prior create requests

```json
{
  "customer": "{{customer}}",
  "items": [
    {
      "product": "{{product}}",
      "quantity": 2,
      "rate": 350
    }
  ]
}
```

IDs are MongoDB ObjectId strings. Orders support 1–50 distinct products. Whole quantities, opening stock and reorder levels are bounded by 1,000,000. Rates and prices must be positive with up to two decimals and the same upper bound. Do not submit generated totals.

Collection GETs return `{items,total}`. Use page (default 1), limit (default 10, max 100), q (literal substring, case insensitive) and one exact filter. Customers search name/phone and filter state, products name/SKU and unit, orders number/buyer/invoice and status, ledger reference/user and type (Opening, Sale, Reversal).

Success returns the resource directly with 200 or 201 for creation. Errors use `{"message":"..."}`. Expect 400 malformed JSON, 401 missing/invalid login, 403 forbidden, 404 missing record, 409 duplicate or business conflict, 413 body too large, 422 validation, 429 repeated login failures or 500 unexpected failure.

Import Shree.postman_collection.json and run in sequence on a disposable demo. It writes two orders, reverses one, invoices the other and archives its own new master records. Rerunning creates additional history.
