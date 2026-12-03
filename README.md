# Kustomize

## 1. Team

| Name | Student ID | Tutorial group | GitHub username |
|---|---|---|---|
| Adham Yasser Elsayed Ahmed Ammar | 16001038 | T9 | DueTomcat |

## 2. The idea

Kustomize is a web app for businesses that make customized products, such as furniture, clothing or handmade items. Customers can submit requests with their specifications and reference images, while businesses can provide quotations, share designs for approval and track production. Each order has its own workspace, keeping everything organized in one place instead of scattered across messages and files.

## 3. Features

### 3.1 The full product

- **Customer and business accounts:** Separate views for customers placing orders and businesses handling them.
- **Custom order requests:** Customers describe what they want, add specifications and upload reference images.
- **Quotations:** Businesses send prices and estimated completion times, with options for the customer to choose from.
- **Design reviews:** Businesses upload previews; customers leave feedback on the images and approve the final version.
- **Production tracking:** Businesses set up the steps for each order and update progress as work gets done.
- **Change requests:** Customers can request changes to agreed specifications and track which approvals are needed again.
- **Reusable order forms:** Businesses can create templates for products they make regularly. *(Future feature.)*
- **Payments and delivery:** Deposits, invoices and shipping updates. *(Future feature.)*
- **Notifications and reporting:** Reminders for pending approvals and an overview of orders, deadlines and completed work. *(Future feature.)*

### 3.2 The use cases we will build

| # | Use case | What the user does | What they see | What is stored |
|---|---|---|---|---|
| 1 | Registration and login | Signs up with a name, email, password and account type (customer or business), then logs in | Their own home page and the orders they can access | A User record with a hashed password and account type |
| 2 | Create and manage an order | A customer chooses a business, fills in an order brief, adds specifications and reference images, then submits it. They can edit or delete a draft before it is accepted | The order brief and its current status | An Order containing the customer, business, requirements, images and status |
| 3 | Send and respond to quotations | A business sends a quote with one or more price options and estimated completion times. The customer accepts or rejects an option. The business can edit or delete an unaccepted draft quote | The available options, chosen price and quotation history | Quote records and the accepted option linked to the order |
| 4 | Review and approve designs | A business uploads a design preview. A customer can leave comments on specific parts of the image, ask for another version or approve it | The current preview, feedback pins, earlier versions and approval status | Design versions, image files, comments and the approved version |
| 5 | Track production | A business creates production steps for an order, updates each step and marks the job complete. Production cannot start until the current quote and design have been approved | Production progress and pending approvals | Production stages and progress saved on the Order |
| 6 | Request changes | Before production starts, a customer requests a change to an already agreed order. The business accepts or rejects it. If accepted, the order is updated and the quote and design need to be approved again | Requested changes and their approval status | A ChangeRequest, the updated order details and the new specification version |


## 4. Who owns what

| Member | Use case |
|---|---|
| Adham Yasser Elsayed Ahmed Ammar | 1. Registration and login |
| Adham Yasser Elsayed Ahmed Ammar | 2. Create and manage an order |
| Adham Yasser Elsayed Ahmed Ammar | 3. Send and respond to quotations |
| Adham Yasser Elsayed Ahmed Ammar | 4. Review and approve designs |
| Adham Yasser Elsayed Ahmed Ammar | 5. Track production |
| Adham Yasser Elsayed Ahmed Ammar | 6. Request changes |

## 5. Data model

Each quotation and design records the order-brief revision it covers. Earlier decisions and feedback remain available when the brief changes.

### User

```js
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  password: { type: String, required: true, select: false }, // bcrypt hash
  role: { type: String, enum: ['customer', 'business'], required: true, default: 'customer' },
  businessName: { type: String, trim: true, maxlength: 100, default: '' },
}, { timestamps: true });
```

### Order

```js
const orderSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  business: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  quantity: { type: Number, required: true, min: 1 },
  specifications: [{
    _id: false,
    name: { type: String, required: true },
    value: { type: String, required: true },
  }],
  referenceFiles: [{ type: mongoose.Schema.Types.ObjectId, ref: 'File' }],
  revision: { type: Number, default: 1 },
  acceptedQuote: { type: mongoose.Schema.Types.ObjectId, ref: 'Quote', default: null },
  approvedDesign: { type: mongoose.Schema.Types.ObjectId, ref: 'Design', default: null },
  pendingChange: { type: mongoose.Schema.Types.ObjectId, ref: 'ChangeRequest', default: null },
  submittedAt: Date,
  startedAt: Date,
  completedAt: Date,
  clientKey: { type: String, select: false },
  status: {
    type: String,
    enum: ['draft', 'submitted', 'quoted', 'design_review', 'ready', 'in_progress', 'completed'],
    default: 'draft',
  },
  productionSteps: [{
    name: { type: String, required: true },
    order: { type: Number, required: true },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  }],
}, { timestamps: true });
```

### Quote

```js
const quoteSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  revision: { type: Number, required: true },
  options: [{
    _id: false,
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    estimatedDays: { type: Number, required: true, min: 1 },
  }],
  selectedOption: { type: Number, default: null },
  sentAt: Date,
  decidedAt: Date,
  status: {
    type: String,
    enum: ['draft', 'sent', 'accepted', 'rejected'],
    default: 'draft',
  },
}, { timestamps: true });
```

### Design

```js
const designSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  revision: { type: Number, required: true },
  version: { type: Number, required: true },
  feedback: String,
  decidedAt: Date,
  image: { type: mongoose.Schema.Types.ObjectId, ref: 'File', required: true },
  comments: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true },
    x: { type: Number, min: 0, max: 1, required: true },
    y: { type: Number, min: 0, max: 1, required: true },
    createdAt: { type: Date, default: Date.now },
  }],
  status: {
    type: String,
    enum: ['pending', 'changes_requested', 'approved'],
    default: 'pending',
  },
}, { timestamps: true });
```

### File

```js
const fileSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  filename: { type: String, required: true },
  mimeType: { type: String, required: true },
  data: { type: Buffer, required: true, select: false }, // validated WebP image
}, { timestamps: true });
```

### ChangeRequest

```js
const changeRequestSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  fromRevision: { type: Number, required: true },
  reason: { type: String, required: true },
  decidedAt: Date,
  previousSpecifications: [{ _id: false, name: { type: String, required: true }, value: { type: String, required: true } }],
  proposedSpecifications: [{
    _id: false,
    name: { type: String, required: true },
    value: { type: String, required: true },
  }],
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected'],
    default: 'pending',
  },
}, { timestamps: true });
```

A unique order-and-version index prevents duplicate design versions. A unique customer-and-request-key index makes retrying draft creation safe. Order transitions use MongoDB transactions. The browser sends the document version with edits so a stale page cannot silently overwrite a newer decision.

Studio branding is stored on the business User. The profile contains its category, description, location, optional social links, and references to public StudioImage documents for its logo, cover and portfolio. Each StudioImage belongs to one business and stores validated WebP bytes. Private order reference images and design previews use the separate File model and require order access.

A studio can send a proposed brief to a returning customer or to a customer who shares their private invitation code. The order records its origin in `startedByBusiness`. It stays a draft until the customer confirms it. Ordinary customer drafts remain visible only to the customer.

## 6. Run it locally

Use Node.js 22.12+ on the 22.x line, or Node.js 24, with npm. Use MongoDB Atlas or a local MongoDB replica set. The database user needs read/write access. For Atlas, allow connections from the machine running the backend.

### Back end

```bash
cd backend
npm install
cp .env.example .env
```

In PowerShell, the copy command is `Copy-Item .env.example .env`. Set both values in `backend/.env`.

| Variable | Value |
|---|---|
| `MONGODB_URI` | MongoDB connection string including the database name. An empty database works. |
| `JWT_SECRET` | A private, randomly generated secret used to sign and verify login tokens. Keep it stable across restarts. |

Run `npm start` in `backend/`. The API listens on port 3000. Opening `http://localhost:3000/api/health` returns `{"status":"ok"}`.

### Front end

Open a second terminal at the repository root.

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite forwards API requests to port 3000. Register a business account and a separate customer account. Open Explore, visit the studio and select **Request a custom piece**. Each studio has a shareable page under `/studios/:id`. Customers can sign in or register from that page and return to the same request. Two separate browser profiles let you use both accounts side by side.

### Windows demonstration

From a checkout on 64-bit Windows, double-click `START-DEMO.cmd`. On the first run it installs the locked dependencies and downloads a checksum-verified portable MongoDB 8. Later launches reuse the local installation and saved progress. Open `http://127.0.0.1:5173`.

Open `.local-demo/DEMO-ACCOUNTS.txt` for the generated customer and studio logins. Use a normal browser window as Maya and an Incognito window or a second browser as the maker. Maya's bench is awaiting design approval, her embroidered hoodie is being made and her espresso cups are complete. Each studio opens its own work queue.

Run `RESET-DEMO.cmd` while the demo is running to restore the sample accounts’ prepared orders and the three studio profiles. `STOP-DEMO.cmd` stops the services and keeps progress. The launcher uses the dedicated local `kustomize_studio_demo` database on port 27027. Normal backend startup uses your configured URI and starts without sample records. Passwords, settings and database files stay in the ignored `.local-demo/` folder.

### Checks

- In `frontend/`, run `npm run build` for the production bundle.
- For the API tests, set `TEST_MONGODB_URI` in your shell to a dedicated test replica set, then run `npm test` in `backend/`.
- For the browser journey, stop the two app servers, keep the test URI set, then run `npm install`, `npx playwright install chromium` and `npm test` in `qa/`. The suite starts both apps, creates an isolated database and saves screenshots in `qa/evidence/`. The test account needs permission to create and drop its temporary databases.

- With the Windows demo running and the QA dependencies installed, `node qa/demo.mjs` from the root checks the prepared customer and maker views at desktop and phone widths. The regular browser suite can use different ports via `KUSTOMIZE_QA_API_PORT` and `KUSTOMIZE_QA_WEB_PORT` while the demo stays open.
