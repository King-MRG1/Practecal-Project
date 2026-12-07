from pathlib import Path
import html
import re

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Flowable,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.lib.utils import simpleSplit


DOCUMENT = """# Shipment Management System

## Purpose and scope

This document describes the shipment-management application in this project. The system has a PHP JSON API backed by MySQL and a browser-based JavaScript frontend. This is a static code review: the API/backend was not started or contacted.

## Functional requirements

### Identity, sessions, and access

- Sign in with an active account using email and password.
- Issue a random bearer token, store only its SHA-256 hash in the database, and enforce the configured expiry.
- Restore the current user on page load, revoke the token on logout, and redirect unauthenticated users to sign-in.
- Authorize API operations by role, page, and operation (`display`, `add`, `edit`, `delete`).
- Restrict trader order and trader-profile access to the signed-in trader; restrict delivery-agent orders to assignments for that agent.
- Return structured authentication, permission, validation, conflict, and server errors.

### Core records and order operations

- Create, list, search, filter, inspect, update, and delete users, employees, traders, delivery agents, roles, governorates, cities, and regions as permitted.
- Associate employee accounts with an optional branch; associate delivery agents with one or more active branches.
- Create orders for a trader with customer contact data, delivery address, geographic hierarchy, branch, shipping/payment method, amount, weight, notes, and one or more products.
- Calculate the order shipping fee from the chosen region and assign the first configured status when creating an order.
- Search and filter orders by query, status, branch, trader, delivery agent, and date interval.
- Update order status and assign a delivery agent only when that agent is active and serves the order's branch.

### Configuration, dashboards, and reports

- Maintain the allowed shipping methods, payment methods, order statuses, branch list, and delivery-commission defaults.
- Maintain role-permission matrices, with each change saved transactionally.
- Display dashboard order counts, recent orders, seven-day order volumes, and order-amount totals.
- Generate a delivered-order financial report grouped by delivery agent and branch, with date, trader, delivery-agent, and branch filters.
- Allow users to manage table records in the frontend and require explicit confirmation before deletion; enforce authorization on the API regardless of visible UI controls.

## System architecture

1. **Browser application:** `frontend/index.html` mounts the JavaScript app. The hash router loads page modules; shared API clients add JSON headers and the bearer token.
2. **API entry point:** `backend/public/index.php` loads the app classes, configures CORS, connects to MySQL, registers routes, and translates exceptions to JSON responses.
3. **Request processing:** The router matches method/path, authenticates protected requests, resolves the required permission, invokes a controller, and returns a success envelope.
4. **Business logic:** Controllers enforce field allowlists, permissions/scope, status options, branch relationships, and business rules. Multi-table operations use transactions.
5. **Persistence:** `backend/database.sql` defines MySQL tables, constraints, indexes, seed roles, settings, locations, and example records.
6. **Reports:** The financial report is returned as JSON and can be printed from the browser using the existing print action.

The backend and database are not bundled into frontend runtime code. Configure `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `FRONTEND_ORIGIN`, and `TOKEN_TTL_SECONDS` for deployment.

## API inventory

| Area | Routes | Purpose |
|---|---|---|
| Authentication | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` | Sign-in, session verification, token revocation |
| Orders | `GET/POST /orders`, `GET/PUT/DELETE /orders/{id}` | List/filter, create, retrieve, update status/assignment, delete |
| User entities | `/employees`, `/traders`, `/deliveries` with list/create/detail/update/delete routes | Manage user-backed profiles |
| Locations and roles | `/cities`, `/regions`, `/governorates`, `/roles` with standard entity routes | Manage geographic hierarchy and roles |
| Permissions | `GET /permissions`, `PUT /permissions` | Read and save role-operation matrix |
| Settings | `GET /settings`, `GET /settings/value`, `GET /settings/options`, `PUT /settings` | Read and manage system options |
| Dashboard | `GET /dashboard/stats` | Summary metrics and recent activity |
| Finance | `GET /financial-report` | Filtered delivered-order totals and report rows |

List endpoints accept pagination (`page`, `limit`; maximum limit 100) and supported search/filter parameters. APIs return a JSON envelope with `success`, `data`, and `error`.

## Seeded role defaults

These are the initial permissions inserted by `database.sql`; administrators may change the matrix later.

- **Admin:** all seeded page operations.
- **Manager:** display/add/edit on operational pages; display-only on Permissions; no delete operations.
- **Sales:** display/add/edit on Orders, Traders, Trader View, Cities, and Regions.
- **Accountant:** display on Financial Report and Orders.
- **Trader:** display/add on Trader View; display on Traders, Cities, Regions, and Settings. Order/trader data is additionally scoped to the trader's account.
- **Delivery Agent:** display/edit on Orders and display on Settings; order data is scoped to the agent's assignments.

## Non-functional requirements

- **Security:** Password hashes rather than plaintext; high-entropy bearer tokens stored as hashes; server-side authorization; prepared SQL statements; strict input allowlists.
- **Privacy and scope:** Trader and delivery-agent data access is constrained server-side; API responses use explicit response envelopes.
- **Data integrity:** MySQL InnoDB foreign keys, unique constraints, numeric/range validation, and transactions for multi-table account/order updates.
- **Reliability:** Return structured errors; roll back failed multi-record operations; frontend provides retry or error feedback where applicable.
- **Performance:** Paginate list APIs with a maximum page size of 100; use indexes for common order lookups; limit product counts.
- **Usability and accessibility:** Provide field labels, browser validity checks, loading/error/empty states, visible feedback, semantic alerts/status regions, and deletion confirmation.
- **Maintainability:** Keep browser API clients, page modules, shared UI helpers, PHP routing/controllers, validation, authentication, and persistence concerns separated.
- **Compatibility:** Browser code uses ES modules and standard browser APIs; backend requires a PHP runtime and MySQL-compatible database with JSON and enforced foreign-key support.
- **Operations:** Configure database access, frontend origin, and token lifetime through environment variables; use TLS and non-demo credentials in production. Demo seed credentials are for development only.
- **Known limitation:** The notification bell is presentational; no notification API/workflow was found. The frontend does not fully hide links/actions by role, so users may see controls that the API rejects.

## Main scenarios

### Sign in and restore a session

1. The app displays a loading state while checking for a saved token.
2. With no saved token, the app opens the requested sign-in page.
3. The user submits email and password to `POST /auth/login`.
4. The API checks that the account is active and verifies the password hash.
5. On success, the API issues a random token and stores its hash and expiration; the frontend stores the token and profile.
6. On reload, `GET /auth/me` verifies the token. Invalid/expired tokens clear local state and return the user to sign-in.
7. `POST /auth/logout` deletes the current token and clears the frontend session even if the request fails.

### Create an order

1. An authorized employee or trader opens the order form and loads configured traders, locations, branches, shipping methods, and payment methods.
2. The user selects a governorate, then a city belonging to it, then a region belonging to the city; the user enters order and product data.
3. The frontend validates required fields and submits `POST /orders` with the bearer token.
4. The API checks authentication, page permission, trader scope, field types/ranges, geographic consistency, active branch, configured options, and products.
5. The API begins a transaction, derives the shipping fee, inserts the order and products, and commits.
6. A failed write is rolled back; a validation/access failure returns a structured error without an order.
7. The frontend displays feedback and refreshes the current order list.

### Manage an order

1. The user searches/filters the order list and requests details or opens Manage.
2. The API checks page permission and filters the result by trader or delivery-agent identity when applicable.
3. An employee chooses a configured status; an authorized manager may also assign an active delivery agent.
4. The API confirms the order is in scope and that the delivery agent serves its branch.
5. The update is saved and returned; a disallowed operation, invalid status, or branch mismatch returns a structured error.

### Manage records and delete safely

1. An authorized user opens an entity list and searches or paginates to a record.
2. Manage loads a record form or read-only details; Save submits an API update.
3. Delete prompts for confirmation before submitting the entity's delete request.
4. The API checks the user's permission and data constraints; referenced records may be rejected rather than removed.
5. The UI displays success/error feedback and refreshes the list after successful deletion.

### Configure locations and system options

1. An authorized administrator creates or edits governorates, cities, and regions in parent-child order.
2. The API validates IDs and location relationships before persisting changes.
3. An administrator edits settings or a role's page-operation matrix.
4. The API validates allowed setting keys/values or permission keys and saves changes transactionally.
5. Frontend forms reload their option lists so order forms use the configured values.

### View dashboard and financial report

1. The signed-in user opens the dashboard; the API returns totals, recent orders, categories, and daily counts.
2. For finance, the user selects optional date range, trader, delivery agent, and branch filters.
3. The frontend requests `GET /financial-report`; the API validates filters and includes delivered orders only.
4. The report UI displays totals, rows, and revenue grouped by delivery agent.
5. The user can print the report using the browser's print-to-PDF workflow.

### Permission denied

1. An authenticated user submits a request for a page/operation not allowed by their current role.
2. The router checks the role-permission entry before calling the controller.
3. The API returns HTTP 403 with a structured error; the requested mutation is not performed.
4. The frontend displays the error. Hiding unavailable controls is a usability improvement, not a substitute for this server-side check.

## Backend class diagram

```mermaid
%%{init: {"themeVariables": {"fontSize": "16px", "fontFamily": "Arial"}}}%%
classDiagram
    class Router
    class Auth
    class Database
    class Response
    class Validator
    class AuthController
    class EntityController
    class UserEntityController
    class OrdersController
    class TradersController
    class EmployeesController
    class DeliveryAgentsController
    class CitiesController
    class RegionsController
    class GovernoratesController
    class RolesController
    class PermissionsController
    class SettingsController
    class DashboardController
    class FinancialReportController

    EntityController <|-- UserEntityController
    EntityController <|-- OrdersController
    UserEntityController <|-- TradersController
    UserEntityController <|-- EmployeesController
    UserEntityController <|-- DeliveryAgentsController
    EntityController <|-- CitiesController
    EntityController <|-- RegionsController
    EntityController <|-- GovernoratesController
    EntityController <|-- RolesController
    Router --> Auth
    Router --> Response
    Router --> AuthController
    Router --> OrdersController
    Router --> TradersController
    Router --> EmployeesController
    Router --> DeliveryAgentsController
    Router --> SettingsController
    Router --> PermissionsController
    Router --> DashboardController
    Router --> FinancialReportController
    AuthController --> Auth
    Auth --> Database
    Validator ..> OrdersController
    Validator ..> UserEntityController
```

## Entity relationship diagram

```mermaid
%%{init: {"themeVariables": {"fontSize": "16px", "fontFamily": "Arial"}}}%%
erDiagram
    ROLES ||--o{ USERS : assigns
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    USERS ||--o{ AUTH_TOKENS : owns
    USERS ||--o| EMPLOYEES : profile
    USERS ||--o| TRADERS : profile
    USERS ||--o| DELIVERY_AGENTS : profile
    BRANCHES ||--o{ EMPLOYEES : assigns
    DELIVERY_AGENTS ||--o{ DELIVERY_AGENT_BRANCHES : serves
    BRANCHES ||--o{ DELIVERY_AGENT_BRANCHES : served_by
    GOVERNORATES ||--o{ CITIES : contains
    CITIES ||--o{ REGIONS : contains
    GOVERNORATES ||--o{ TRADERS : trader_location
    CITIES ||--o{ TRADERS : trader_location
    TRADERS ||--o{ ORDERS : places
    DELIVERY_AGENTS ||--o{ ORDERS : delivers
    GOVERNORATES ||--o{ ORDERS : destination
    CITIES ||--o{ ORDERS : destination
    REGIONS ||--o{ ORDERS : destination
    BRANCHES ||--o{ ORDERS : handles
    ORDERS ||--|{ ORDER_PRODUCTS : contains

    ROLES {
        bigint id PK
        string name UK
        string description
    }
    ROLE_PERMISSIONS {
        bigint role_id PK,FK
        string page_key PK
        string operation_key PK
        boolean allowed
    }
    USERS {
        bigint id PK
        bigint role_id FK
        string email UK
        string password_hash
        string user_type
        string status
    }
    AUTH_TOKENS {
        string token_hash PK
        bigint user_id FK
        datetime expires_at
    }
    EMPLOYEES {
        bigint id PK
        bigint user_id FK,UK
        bigint branch_id FK
    }
    TRADERS {
        bigint id PK
        bigint user_id FK,UK
        bigint governorate_id FK
        bigint city_id FK
        decimal receive_fee_percent
    }
    DELIVERY_AGENTS {
        bigint id PK
        bigint user_id FK,UK
        decimal company_percent
        string status
    }
    DELIVERY_AGENT_BRANCHES {
        bigint delivery_agent_id PK,FK
        bigint branch_id PK,FK
    }
    GOVERNORATES {
        bigint id PK
        string name UK
    }
    CITIES {
        bigint id PK
        bigint governorate_id FK
        string name
    }
    REGIONS {
        bigint id PK
        bigint city_id FK
        string name
    }
    BRANCHES {
        bigint id PK
        string name UK
    }
    ORDERS {
        bigint id PK
        string order_number UK
        bigint trader_id FK
        bigint delivery_agent_id FK
        bigint governorate_id FK
        bigint city_id FK
        bigint region_id FK
        bigint branch_id FK
        decimal amount
        string status
        date order_date
    }
    ORDER_PRODUCTS {
        bigint id PK
        bigint order_id FK
        string name
        int quantity
        decimal weight
    }
    SETTINGS {
        string setting_key PK
        string title
        json setting_value
    }
```

## Activity diagrams

The Markdown diagrams use 16px labels; the PDF uses 12pt activity labels.

### Sign-in and session restoration

```mermaid
%%{init: {"themeVariables": {"fontSize": "16px", "fontFamily": "Arial"}}}%%
flowchart TD
    A([Start]) --> B[Load saved session]
    B --> C{Token present?}
    C -- No --> D[Show sign-in page]
    C -- Yes --> E[GET /auth/me]
    E --> F{Token valid and account active?}
    F -- Yes --> G[Store current user and open requested page]
    F -- No --> H[Clear local session]
    H --> D
    D --> I[Submit email and password]
    I --> J[POST /auth/login]
    J --> K{Credentials valid?}
    K -- No --> L[Show sign-in error]
    K -- Yes --> M[Store token and profile]
    M --> G
```

### Create an order

```mermaid
%%{init: {"themeVariables": {"fontSize": "16px", "fontFamily": "Arial"}}}%%
flowchart TD
    A([Start]) --> B[Open order form and load options]
    B --> C[Choose trader, location, branch, and products]
    C --> D{Client validation passes?}
    D -- No --> E[Show field errors]
    E --> C
    D -- Yes --> F[POST /orders with bearer token]
    F --> G{Authenticated and permitted?}
    G -- No --> H[Return 401 or 403]
    G -- Yes --> I{Fields, scope, location, and options valid?}
    I -- No --> J[Return validation error]
    I -- Yes --> K[Begin database transaction]
    K --> L[Calculate shipping fee and insert order]
    L --> M[Insert product rows]
    M --> N{All writes successful?}
    N -- No --> O[Rollback transaction]
    N -- Yes --> P[Commit transaction]
    P --> Q[Refresh list and show success]
```

### Update status and assign delivery agent

```mermaid
%%{init: {"themeVariables": {"fontSize": "16px", "fontFamily": "Arial"}}}%%
flowchart TD
    A([Start]) --> B[Open order and load details]
    B --> C{Order visible in user's scope?}
    C -- No --> D[Return not found or forbidden]
    C -- Yes --> E[Select configured status]
    E --> F{User may assign delivery?}
    F -- No --> G[Submit status update]
    F -- Yes --> H[Optionally select delivery agent]
    H --> G
    G --> I{Status and assignment valid?}
    I -- No --> J[Return validation error]
    I -- Yes --> K[Save order update]
    K --> L[Refresh order details and list]
```

### View a financial report

```mermaid
%%{init: {"themeVariables": {"fontSize": "16px", "fontFamily": "Arial"}}}%%
flowchart TD
    A([Start]) --> B[Open financial report]
    B --> C[Load trader, delivery, and branch filters]
    C --> D[Choose optional dates and filters]
    D --> E[GET /financial-report]
    E --> F{Filters valid and authorized?}
    F -- No --> G[Show report error]
    F -- Yes --> H[Aggregate delivered orders]
    H --> I[Display totals, chart, and rows]
    I --> J([End])
```

## Data model notes

- **Identity:** `users` stores the login identity and status; a row has a role and may have one employee, trader, or delivery-agent profile. `auth_tokens` stores only the token hash and expiry.
- **Authorization:** `role_permissions` uses a composite key of role, page, and operation. Roles are reusable and permission entries are deleted when their role is deleted.
- **Locations:** Each city references a governorate; each region references a city. Orders store governorate, city, and region IDs and the API verifies their consistency.
- **Trading:** A trader has one login profile and location/pricing settings. Each order belongs to a trader and may be assigned to one delivery agent.
- **Delivery operations:** Delivery agents and branches have a many-to-many relation through `delivery_agent_branches`. An assignment is valid only when both the agent and user are active and the branch relation exists.
- **Orders:** `orders` stores recipient, delivery, amount, weight, method, status, and date data. `order_products` stores one or more item rows and is deleted with its parent order.
- **Configuration:** `settings` stores option lists and structured commission values as JSON. Active branch records are held in `branches`; the settings endpoint synchronizes that list.

## Acceptance checks

1. An inactive account cannot sign in; an expired or revoked token cannot access a protected route.
2. A trader cannot read another trader's orders or trader profile, even by guessing an ID.
3. A delivery agent sees only assigned orders and cannot reassign an order to another agent.
4. An order with a mismatched city/governorate/region, inactive branch, unknown option, invalid product, or out-of-range amount is rejected without partial rows.
5. A delivery assignment is rejected if the agent is inactive or does not serve the order's branch.
6. Financial summaries include delivered orders only and honor all supplied filters; the print view displays the same report result.
7. Entity deletion prompts in the browser, then reports API conflicts for records that remain referenced.
8. Settings and permission changes reject unsupported keys/operations and either commit fully or roll back.

## Static review findings

- Inactive trader and delivery-agent records could initially be created with an active linked login account. Creation now uses the same validated status for both records; employee creation also honors and validates its optional status.
- Generic entity tables did not expose the backend's existing delete operation. The shared frontend table now provides a confirmation-protected Delete action and reports API errors; backend permissions remain authoritative.
- The financial report chart was labeled as revenue by delivery but grouped values by branch. It now aggregates the displayed total amounts by delivery agent.
- The notification bell is currently a visual control only; no notification workflow/API was found during this static review.
- Role-specific navigation/action visibility is not fully reflected in the frontend. The backend enforces permissions, so unauthorized actions can still receive a 403 response.

## Validation and limitations

Regenerate both files with `python -m pip install reportlab` followed by `python .\\docs\\generate_documentation.py`.

The backend was not started or contacted, as requested. JavaScript syntax checks, Python compilation, PDF text extraction, and documentation generation were performed without booting the application. PHP CLI was unavailable, so PHP lint and API runtime tests were not performed. API behavior and database constraints still require a configured test environment to verify at runtime.
"""

FONT_SIZE = 12
LINE_HEIGHT = 13
BOX_PADDING = 5
NAVY = colors.HexColor("#12304A")
BLUE = colors.HexColor("#E8F1F8")
GREEN = colors.HexColor("#E9F4EC")
RED = colors.HexColor("#FBEAEA")
YELLOW = colors.HexColor("#FFF4D6")

ACTIVITY_DIAGRAMS = {
    "Sign-in and session restoration": {
        "rows": [
            [("Start", "start")],
            [("Load saved session", "process")],
            [("Token present?", "decision")],
            [("Show sign-in page", "process"), ("GET /auth/me", "process")],
            [("Submit email and password", "process"), ("Token valid and account active?", "decision")],
            [("POST /auth/login", "process"), ("Store current user and open requested page", "process")],
            [("Credentials valid?", "decision"), ("Clear local session", "process")],
            [("Show sign-in error", "error"), ("Store token and profile", "success")],
            [("End", "end")],
        ],
        "edges": [
            (0, 0, 1, 0, ""),
            (1, 0, 2, 0, ""),
            (2, 0, 3, 0, "no"),
            (2, 0, 3, 1, "yes"),
            (3, 1, 4, 1, ""),
            (4, 1, 5, 1, "yes"),
            (4, 1, 6, 1, "no"),
            (3, 0, 4, 0, ""),
            (4, 0, 5, 0, ""),
            (5, 0, 6, 0, ""),
            (6, 0, 7, 0, "no"),
            (6, 0, 7, 1, "yes"),
            (7, 0, 8, 0, ""),
            (7, 1, 8, 0, ""),
            (5, 1, 8, 0, ""),
        ],
    },
    "Create an order": {
        "rows": [
            [("Start", "start")],
            [("Open order form and load options", "process")],
            [("Choose trader, location, branch, and products", "process")],
            [("Client validation passes?", "decision")],
            [("Show field errors", "error"), ("POST /orders with bearer token", "process")],
            [("Authenticated and permitted?", "decision")],
            [("Return 401 or 403", "error"), ("Fields, scope, location, and options valid?", "decision")],
            [("Return validation error", "error"), ("Begin database transaction", "process")],
            [("Calculate shipping fee and insert order", "process")],
            [("Insert product rows", "process")],
            [("All writes successful?", "decision")],
            [("Rollback transaction", "error"), ("Commit transaction", "success")],
            [("Refresh list and show success", "success")],
        ],
        "edges": [
            (0, 0, 1, 0, ""), (1, 0, 2, 0, ""), (2, 0, 3, 0, ""),
            (3, 0, 4, 0, "no"), (3, 0, 4, 1, "yes"),
            (4, 1, 5, 0, ""), (5, 0, 6, 0, "no"), (5, 0, 6, 1, "yes"),
            (6, 1, 7, 1, "yes"), (6, 1, 7, 0, "no"),
            (7, 1, 8, 0, ""), (8, 0, 9, 0, ""), (9, 0, 10, 0, ""),
            (10, 0, 11, 0, "no"), (10, 0, 11, 1, "yes"),
            (11, 1, 12, 0, ""),
        ],
    },
    "Update status and assign delivery agent": {
        "rows": [
            [("Start", "start")],
            [("Open order and load details", "process")],
            [("Order visible in user's scope?", "decision")],
            [("Return not found or forbidden", "error"), ("Select configured status", "process")],
            [("User may assign delivery?", "decision")],
            [("Submit status update", "process"), ("Optionally select delivery agent", "process")],
            [("Status and assignment valid?", "decision")],
            [("Return validation error", "error"), ("Save order update", "success")],
            [("Refresh order details and list", "success")],
        ],
        "edges": [
            (0, 0, 1, 0, ""), (1, 0, 2, 0, ""),
            (2, 0, 3, 0, "no"), (2, 0, 3, 1, "yes"),
            (3, 1, 4, 0, ""), (4, 0, 5, 0, "no"), (4, 0, 5, 1, "yes"),
            (5, 0, 6, 0, ""), (5, 1, 6, 0, ""),
            (6, 0, 7, 0, "no"), (6, 0, 7, 1, "yes"),
            (7, 1, 8, 0, ""),
        ],
    },
    "View a financial report": {
        "rows": [
            [("Start", "start")],
            [("Open financial report", "process")],
            [("Load trader, delivery, and branch filters", "process")],
            [("Choose dates and optional filters", "process")],
            [("GET /financial-report", "process")],
            [("Filters valid and authorized?", "decision")],
            [("Show report error", "error"), ("Aggregate delivered orders", "process")],
            [("Display totals, chart, and rows", "success")],
            [("End", "end")],
        ],
        "edges": [
            (0, 0, 1, 0, ""), (1, 0, 2, 0, ""), (2, 0, 3, 0, ""),
            (3, 0, 4, 0, ""), (4, 0, 5, 0, ""),
            (5, 0, 6, 0, "no"), (5, 0, 6, 1, "yes"),
            (6, 1, 7, 0, ""), (7, 0, 8, 0, ""),
        ],
    },
}


class DiagramFlowable(Flowable):
    def __init__(self, rows, edges, font_size=FONT_SIZE):
        super().__init__()
        self.rows = rows
        self.edges = edges
        self.font_size = font_size
        self.leading = font_size + 1.5
        self.row_heights = []
        self.positions = {}

    def wrap(self, available_width, available_height):
        self.width = available_width
        max_columns = max(len(row) for row in self.rows)
        cell_width = self.width / max_columns
        self.row_heights = []
        for row_index, row in enumerate(self.rows):
            height = 0
            for column_index, (label, kind) in enumerate(row):
                box_width = min(cell_width - 12, 270)
                lines = simpleSplit(label, "Helvetica-Bold", self.font_size, box_width - BOX_PADDING * 2)
                node_height = max(34, len(lines) * self.leading + BOX_PADDING * 2)
                height = max(height, node_height)
                x = cell_width * (column_index + 0.5)
                self.positions[(row_index, column_index)] = (x, node_height, lines, kind)
            self.row_heights.append(height)
        self.row_gap = 6
        self.height = 12 + sum(self.row_heights) + self.row_gap * (len(self.rows) - 1) + 12
        return self.width, self.height

    def draw(self):
        canvas = self.canv
        max_columns = max(len(row) for row in self.rows)
        cell_width = self.width / max_columns
        top = self.height - 12
        centers = {}
        for row_index, row in enumerate(self.rows):
            row_height = self.row_heights[row_index]
            row_center_y = top - row_height / 2
            for column_index, (label, kind) in enumerate(row):
                x = cell_width * (column_index + 0.5)
                node_height = self.positions[(row_index, column_index)][1]
                centers[(row_index, column_index)] = (x, row_center_y, node_height, cell_width)
            top -= row_height + self.row_gap

        for source_row, source_col, target_row, target_col, edge_label in self.edges:
            sx, sy, source_height, source_cell = centers[(source_row, source_col)]
            tx, ty, target_height, target_cell = centers[(target_row, target_col)]
            canvas.setStrokeColor(colors.HexColor("#64748B"))
            canvas.setLineWidth(1.2)
            source_width = min(source_cell - 12, 270)
            target_width = min(target_cell - 12, 270)
            path = canvas.beginPath()
            if source_row == target_row:
                direction = 1 if tx >= sx else -1
                start_x = sx + direction * source_width / 2
                end_x = tx - direction * target_width / 2
                canvas.line(start_x, sy, end_x - direction * 8, ty)
                path.moveTo(end_x, ty)
                path.lineTo(end_x - direction * 8, ty + 4)
                path.lineTo(end_x - direction * 8, ty - 4)
            elif target_row > source_row:
                start_y = sy - source_height / 2
                target_top = ty + target_height / 2
                canvas.line(sx, start_y, tx, target_top + 8)
                path.moveTo(tx, target_top)
                path.lineTo(tx - 4, target_top + 8)
                path.lineTo(tx + 4, target_top + 8)
            else:
                start_y = sy + source_height / 2
                target_bottom = ty - target_height / 2
                canvas.line(sx, start_y, tx, target_bottom - 8)
                path.moveTo(tx, target_bottom)
                path.lineTo(tx - 4, target_bottom - 8)
                path.lineTo(tx + 4, target_bottom - 8)
            path.close()
            canvas.setFillColor(colors.HexColor("#64748B"))
            canvas.drawPath(path, stroke=0, fill=1)
            if edge_label:
                canvas.setFont("Helvetica-Bold", 9.5)
                canvas.setFillColor(NAVY)
                canvas.drawCentredString((sx + tx) / 2, (sy + ty) / 2 + 3, edge_label)

        for row_index, row in enumerate(self.rows):
            for column_index, (label, kind) in enumerate(row):
                x, center_y, node_height, cell_width = centers[(row_index, column_index)]
                box_width = min(cell_width - 12, 270)
                lines = self.positions[(row_index, column_index)][2]
                left = x - box_width / 2
                bottom = center_y - node_height / 2
                fill = BLUE
                if kind in ("start", "end", "success"):
                    fill = GREEN
                elif kind == "error":
                    fill = RED
                elif kind == "decision":
                    fill = YELLOW
                canvas.setFillColor(fill)
                canvas.setStrokeColor(NAVY)
                canvas.setLineWidth(1.35)
                if kind == "decision":
                    half_w = box_width / 2
                    half_h = node_height / 2
                    path = canvas.beginPath()
                    path.moveTo(x, center_y + half_h)
                    path.lineTo(x + half_w, center_y)
                    path.lineTo(x, center_y - half_h)
                    path.lineTo(x - half_w, center_y)
                    path.close()
                    canvas.drawPath(path, stroke=1, fill=1)
                elif kind in ("start", "end"):
                    canvas.roundRect(left, bottom, box_width, node_height, 18, stroke=1, fill=1)
                else:
                    canvas.roundRect(left, bottom, box_width, node_height, 7, stroke=1, fill=1)
                canvas.setFillColor(colors.HexColor("#172B3A"))
                canvas.setFont("Helvetica-Bold", self.font_size)
                text_y = center_y + ((len(lines) - 1) * self.leading) / 2 - self.font_size * 0.35
                for line in lines:
                    canvas.drawCentredString(x, text_y, line)
                    text_y -= self.leading


def build_class_diagram():
    rows = [
        [("Router\nHTTP dispatch", "process")],
        [("AuthController", "process"), ("EntityController\nshared CRUD base", "process"), ("FinancialReportController", "process")],
        [("Auth", "process"), ("OrdersController", "process"), ("UserEntityController\naccount CRUD base", "process")],
        [("Database / Response /\nValidator", "process"), ("Cities / Regions /\nGovernorates / Roles", "process"), ("Traders / Employees /\nDeliveryAgents", "process")],
        [("Settings / Permissions /\nDashboard", "process")],
    ]
    edges = [
        (0, 0, 1, 0, "routes"),
        (0, 0, 1, 1, "routes"),
        (0, 0, 1, 2, "routes"),
        (1, 0, 2, 0, "uses"),
        (1, 1, 2, 1, "extends"),
        (1, 1, 2, 2, "extends"),
        (2, 2, 3, 2, "extends"),
        (1, 1, 3, 1, "extends"),
        (0, 0, 3, 0, "uses"),
        (0, 0, 4, 0, "routes"),
    ]
    return DiagramFlowable(rows, edges, font_size=10.5)


def build_erd_diagram():
    rows = [
        [
            ("ROLES\nid PK | name UK", "process"),
            ("GOVERNORATES -> CITIES -> REGIONS", "process"),
            ("TRADERS / DELIVERY_AGENTS\nuser_id FK", "process"),
        ],
        [
            ("USERS\nid PK | role_id FK | email UK", "process"),
            ("BRANCHES\nid PK | name UK", "process"),
            ("ORDERS\nid PK | trader, agent, location, branch FKs", "process"),
        ],
        [
            ("ROLE_PERMISSIONS / AUTH_TOKENS\nrole_id / user_id FKs", "process"),
            ("EMPLOYEES / DELIVERY_AGENT_BRANCHES\nuser_id / branch_id FKs", "process"),
            ("ORDER_PRODUCTS\nid PK | order_id FK", "process"),
        ],
    ]
    edges = [
        (0, 0, 1, 0, "1 to many"),
        (0, 0, 2, 0, "permissions"),
        (1, 0, 2, 0, "tokens"),
        (1, 0, 2, 1, "profiles"),
        (0, 1, 1, 2, "destination"),
        (0, 2, 1, 2, "places / assigned"),
        (1, 1, 1, 2, "serves"),
        (1, 2, 2, 2, "1 to many"),
    ]
    return DiagramFlowable(rows, edges, font_size=10.5)


def inline_markup(text):
    escaped = html.escape(text, quote=False)
    escaped = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", escaped)
    escaped = re.sub(r"`([^`]+)`", r'<font name="Courier">\1</font>', escaped)
    return escaped


def make_styles():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="DocTitle", parent=styles["Title"], fontName="Helvetica-Bold",
        fontSize=22, leading=26, textColor=NAVY, alignment=TA_CENTER,
        spaceAfter=10,
    ))
    styles.add(ParagraphStyle(
        name="DocH1", parent=styles["Heading1"], fontName="Helvetica-Bold",
        fontSize=16, leading=20, textColor=NAVY, spaceBefore=12, spaceAfter=6,
    ))
    styles.add(ParagraphStyle(
        name="DocH2", parent=styles["Heading2"], fontName="Helvetica-Bold",
        fontSize=13, leading=16, textColor=colors.HexColor("#245477"),
        spaceBefore=8, spaceAfter=4,
    ))
    styles.add(ParagraphStyle(
        name="DocH3", parent=styles["Heading3"], fontName="Helvetica-Bold",
        fontSize=11, leading=14, textColor=colors.HexColor("#245477"),
        spaceBefore=7, spaceAfter=3,
    ))
    styles.add(ParagraphStyle(
        name="DocBody", parent=styles["BodyText"], fontName="Helvetica",
        fontSize=9.5, leading=13.5, spaceAfter=5,
    ))
    styles.add(ParagraphStyle(
        name="DocBullet", parent=styles["BodyText"], fontName="Helvetica",
        fontSize=9.5, leading=13.5, leftIndent=14, firstLineIndent=-12, spaceAfter=3,
    ))
    styles.add(ParagraphStyle(
        name="DiagramCaption", parent=styles["BodyText"], fontName="Helvetica-Oblique",
        fontSize=8.5, leading=11, textColor=colors.HexColor("#475569"),
        spaceBefore=5, spaceAfter=5,
    ))
    styles.add(ParagraphStyle(
        name="DocTableCell", parent=styles["BodyText"], fontName="Helvetica",
        fontSize=8.5, leading=11,
    ))
    styles.add(ParagraphStyle(
        name="DocTableHeader", parent=styles["BodyText"], fontName="Helvetica-Bold",
        fontSize=8.5, leading=11, textColor=colors.white,
    ))
    return styles


def footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor("#CBD5E1"))
    canvas.line(18 * mm, 15 * mm, A4[0] - 18 * mm, 15 * mm)
    canvas.setFont("Helvetica", 8.5)
    canvas.setFillColor(colors.HexColor("#64748B"))
    canvas.drawString(18 * mm, 10 * mm, "Shipment Management System | Static code documentation")
    canvas.drawRightString(A4[0] - 18 * mm, 10 * mm, f"Page {doc.page}")
    canvas.restoreState()


def build_pdf(markdown, output):
    styles = make_styles()
    story = []
    paragraph_lines = []
    active_heading = ""
    index = 0

    def flush_paragraph():
        if paragraph_lines:
            story.append(Paragraph(inline_markup(" ".join(paragraph_lines)), styles["DocBody"]))
            paragraph_lines.clear()

    lines = markdown.splitlines()
    while index < len(lines):
        line = lines[index]
        if line.startswith("```mermaid"):
            flush_paragraph()
            index += 1
            while index < len(lines) and not lines[index].startswith("```"):
                index += 1
            if active_heading == "Backend class diagram":
                story.append(PageBreak())
                story.append(Paragraph("Backend Class Diagram and ERD", styles["DocH1"]))
                story.append(Paragraph("Class structure", styles["DocH2"]))
                story.append(Paragraph(
                    "Route dispatch connects to authentication and specialized controllers; user-backed controllers inherit shared entity behavior.",
                    styles["DocBody"],
                ))
                story.append(build_class_diagram())
            elif active_heading == "Entity relationship diagram":
                story.append(Paragraph("Data relationships", styles["DocH2"]))
                story.append(Paragraph(
                    "The ERD groups identity, location, and order tables for a compact overview. PK denotes primary key, FK foreign key, and UK unique key.",
                    styles["DocBody"],
                ))
                story.append(build_erd_diagram())
            elif active_heading in ACTIVITY_DIAGRAMS:
                config = ACTIVITY_DIAGRAMS[active_heading]
                story.append(DiagramFlowable(config["rows"], config["edges"]))
                story.append(Paragraph(
                    "Decision labels indicate the outcomes used by the documented frontend/API workflow. API authorization and validation remain server-side.",
                    styles["DiagramCaption"],
                ))
            index += 1
            continue
        if line.startswith("#"):
            flush_paragraph()
            level = len(line) - len(line.lstrip("#"))
            heading = line[level:].strip()
            if level == 1:
                story.append(Paragraph(inline_markup(heading), styles["DocTitle"]))
            elif level == 2:
                if heading in ("Backend class diagram", "Entity relationship diagram"):
                    active_heading = heading
                    index += 1
                    continue
                story.append(Paragraph(inline_markup(heading), styles["DocH1"]))
            elif level == 3:
                if heading in ACTIVITY_DIAGRAMS:
                    story.append(PageBreak())
                story.append(Paragraph(inline_markup(heading), styles["DocH2"]))
            active_heading = heading
            index += 1
            continue
        if not line.strip():
            flush_paragraph()
        elif line.startswith("- "):
            flush_paragraph()
            story.append(Paragraph(f"<bullet>&bull;</bullet>{inline_markup(line[2:])}", styles["DocBullet"]))
        elif line.startswith("|"):
            flush_paragraph()
            table_lines = []
            while index < len(lines) and lines[index].startswith("|"):
                table_lines.append(lines[index])
                index += 1
            rows = []
            for table_line in table_lines:
                cells = [cell.strip() for cell in table_line.strip().strip("|").split("|")]
                if cells and all(re.fullmatch(r":?-{3,}:?", cell) for cell in cells):
                    continue
                rows.append(cells)
            if rows:
                table_data = [
                    [Paragraph(inline_markup(cell), styles["DocTableHeader" if row_index == 0 else "DocTableCell"])
                     for cell in row]
                    for row_index, row in enumerate(rows)
                ]
                table = Table(table_data, colWidths=[28 * mm, 75 * mm, 67 * mm], repeatRows=1, hAlign="LEFT")
                table.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F4F7FA")]),
                ]))
                story.append(table)
                story.append(Spacer(1, 8))
            continue
        elif re.match(r"^\d+\.\s+", line):
            flush_paragraph()
            story.append(Paragraph(inline_markup(line), styles["DocBullet"]))
        else:
            paragraph_lines.append(line.strip())
        index += 1

    flush_paragraph()
    document = SimpleDocTemplate(
        str(output),
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=17 * mm,
        bottomMargin=20 * mm,
        title="Shipment Management System - System Documentation",
        author="Project Documentation Generator",
        subject="Requirements, scenarios, class diagram, ERD, and activity diagrams",
    )
    document.build(story, onFirstPage=footer, onLaterPages=footer)


def main() -> None:
    markdown_output = Path(__file__).with_name("system-documentation.md")
    pdf_output = Path(__file__).with_name("system-documentation.pdf")
    markdown_output.write_text(DOCUMENT, encoding="utf-8", newline="\n")
    build_pdf(DOCUMENT, pdf_output)
    print(f"Generated {markdown_output}")
    print(f"Generated {pdf_output}")


if __name__ == "__main__":
    main()
