# Shree Traders · Sales and inventory

A MERN mini ERP for a Madhya Pradesh wholesaler. Create customer and product records, price a draft, confirm stock, reverse a sale or issue a printable invoice. The dashboard links to filtered orders and stock movements.

## Project walkthrough

[Watch or download the 3-minute 24-second demo](deliverables/Shree-Demo.mp4) to see how a stock shortage is resolved before invoicing.

- Technical report in [PDF](deliverables/Technical-Report.pdf) or [editable Word](deliverables/Technical-Report.docx)
- [Sample GST invoice](deliverables/invoice.pdf)
- Dashboard screenshots for [desktop](deliverables/desktop.png) and [mobile](deliverables/mobile.png)

![Shree Traders dashboard with monthly sales, order counts and low-stock alerts](deliverables/desktop.png)

## Quick demo

Use Node.js 22.22+ and npm. From the repository root run

```sh
npm ci
npm run build
npm run demo
```

Wait for **Demo data ready**, then open http://127.0.0.1:4000. The demo starts a disposable single-node MongoDB replica set, seeds it and serves the React build and API together. Data disappears on shutdown. The first run may download a MongoDB binary. If already installed, set MONGOMS_SYSTEM_BINARY to the absolute path of mongod before starting the demo or tests. For example in PowerShell

```powershell
$env:MONGOMS_SYSTEM_BINARY = 'C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe'
```

| Role | Email | Demo password |
|---|---|---|
| Admin | admin@shree.test | Demo-admin-26! |
| Sales User | sales@shree.test | Demo-sales-26! |

These public credentials are for local evaluation only. Seed adds five customers and ten products, including two low-stock examples. Both roles can maintain records, manage drafts, confirm, invoice and view reports. Only Admin can delete customers/products or cancel confirmed orders.

### Role permissions

Each successful sign-in opens the dashboard at `/`, including after signing out from a different page. Refreshing a page during an active session keeps that page open.

Both accounts work with the same business records. Dashboard figures and product balances cover the whole company. Sign in using separate browser sessions to compare permissions on the same order.

| Action | Admin | Sales User |
|---|---|---|
| View shared records, stock history and dashboard | Yes | Yes |
| Add or edit customers and products | Yes | Yes |
| Delete customers or products | Yes | No |
| Create, edit, cancel or confirm drafts | Yes | Yes |
| Cancel a confirmed order and restore stock | Yes | No |
| Invoice a confirmed order | Yes | Yes |
| Edit or cancel an invoiced order | No | No |

## Persistent setup

1. Use a dedicated MongoDB replica set or Atlas database with transactions enabled. A standalone server cannot commit multi-document sales.
2. Copy .env.example to .env in the root. Set MONGO_URI to the database connection string including the database name. The example targets a local replica set named rs0. PORT selects the loopback HTTP port. Generate JWT_SECRET using `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` and put the output in .env. Never commit it.
3. After installation and build, run `npm run seed` once, then `npm start`. Stop the demo before using the same port. The seed skips existing emails and SKUs. Use a fresh assessment database. Rebuild after client changes.

## Verification

Run `npm test` for the Node test suite. It starts its own temporary MongoDB instance. Coverage includes GST rounding, authentication, both roles, master data, insufficient stock rollback, concurrent confirmation, reversals, dashboard figures and invoice locks. See [API examples](docs/API.md) and [Postman collection](docs/Shree.postman_collection.json).

To reproduce the stock check, confirm four units of ST-101 from a fresh seed. Create another draft for two units and try to confirm it. Check the ledger, cancel the first confirmation as Admin, then confirm and invoice the second draft. Use Print invoice and the browser's Save as PDF option.

## Design and data

- client contains React Router screens, a session context and shared loading, error and table components. Express serves the build from client/dist. Authentication uses a tab-scoped bearer token and server-side role checks.
- server/routes maps HTTP methods to controllers. Zod checks input in server/validation.js. server/services/orders.js coordinates transactional writes. shared/tax.js is used for preview and authoritative server calculation.
- [Mongoose schemas](server/models/index.js) define users (unique email), customers, products (unique normalized SKU), orders (unique order and sparse unique invoice numbers), yearly counters and movements (unique product plus sequence). Orders reference customer and products and embed billing and line snapshots. Movements reference a product and store actor email, order number or opening SKU and resulting balance. [Seed data](server/fixtures.js) is synthetic.
- Confirmation requires sufficient stock on every conditional decrement. The order, movements and balances commit together. Cancellation reverses once. Invoiced and cancelled orders are terminal. Deletion archives records, preserving identifiers and reserving SKUs.

## Assumptions and limits

Sales are tax-inclusive confirmed or invoiced orders dated by confirmation in India. Cancelled sales are excluded. Status counts and top five quantities span all dates. Draft saves refresh buyer and product details. Rates can be overridden. Quantities use whole units including Kg. GST is rounded per line to paise with any odd local paisa assigned to SGST. Seller details, rates and GSTINs are illustrative. GSTIN checks cover shape and state prefix only.

The order editor loads master records in pages for this small catalogue. At larger scale I would add indexed autocomplete, cursor pagination and a separate movement reconciliation job. For production I would replace public seed accounts, add revocable sessions, TLS and backup recovery tests, and validate invoice requirements with the business.
