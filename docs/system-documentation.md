# Shipment Management System Documentation

## Project Overview

The Shipment Management System is a web-based application for managing shipments, traders, delivery agents, employees, locations, prices, permissions, and financial reports.

The project consists of:

- **Frontend:** HTML, CSS, and JavaScript modules
- **Backend:** PHP REST-style JSON API
- **Database:** MySQL
- **Main users:** Administrator, Manager, Sales, Accountant, Trader, and Delivery Agent

## Use Case

### Actors

| Actor | Responsibilities |
|---|---|
| Administrator | Manages users, locations, settings, roles, permissions, orders, and reports |
| Manager | Performs operational management according to role permissions |
| Sales | Creates and maintains orders and trader data |
| Accountant | Reviews orders and financial reports |
| Trader | Creates and tracks its own orders |
| Delivery Agent | Views assigned orders and updates allowed order information |

### Use Case Diagram

```mermaid
%%{init: {"themeVariables": {"fontSize": "15px"}}}%%
flowchart LR
    Admin["Administrator"]
    Manager["Manager"]
    Sales["Sales"]
    Accountant["Accountant"]
    Trader["Trader"]
    Agent["Delivery Agent"]

    subgraph System["Shipment Management System"]
        UC1["Sign in / sign out"]
        UC2["Manage dashboard"]
        UC3["Create order"]
        UC4["Search and manage orders"]
        UC5["Assign delivery agent"]
        UC6["Manage trader"]
        UC7["Manage employee"]
        UC8["Manage delivery agent"]
        UC9["Manage locations and fees"]
        UC10["Configure settings"]
        UC11["Manage roles and permissions"]
        UC12["View financial report"]
    end

    Admin --> UC1
    Manager --> UC1
    Sales --> UC1
    Accountant --> UC1
    Trader --> UC1
    Agent --> UC1

    Admin --> UC2
    Manager --> UC2
    Admin --> UC3
    Sales --> UC3
    Trader --> UC3
    Admin --> UC4
    Manager --> UC4
    Sales --> UC4
    Agent --> UC4
    Admin --> UC5
    Manager --> UC5
    Admin --> UC6
    Sales --> UC6
    Trader --> UC6
    Admin --> UC7
    Admin --> UC8
    Admin --> UC9
    Admin --> UC10
    Admin --> UC11
    Admin --> UC12
    Accountant --> UC12
```

### Use Case Details

| Use case | Primary actor | Preconditions | Main result |
|---|---|---|---|
| Sign in | All actors | Account is active | A bearer session is created |
| Manage dashboard | Administrator, Manager | User is authenticated | Order statistics and recent data are displayed |
| Create order | Administrator, Sales, Trader | Required options and locations exist | A new order and its products are stored |
| Manage order | Administrator, Manager, Sales, Delivery Agent | Order is visible to the user | Order status, assignment, or details are updated |
| Assign delivery agent | Administrator, Manager | Agent is active and serves the order branch | Agent is linked to the order |
| Manage trader | Administrator, Sales | Required trader account data exists | Trader record is created, updated, or removed |
| Manage employee | Administrator | Valid role and optional branch are selected | Employee account and profile are stored |
| Manage location | Administrator | Parent location exists | Governorate, city, or region is maintained |
| Configure system | Administrator | Valid setting values are available | Shipping, payment, status, and commission settings are updated |
| Manage permissions | Administrator | Roles and pages exist | Role permissions are changed |
| View financial report | Administrator, Accountant | Delivered orders exist | Filtered financial totals are displayed |

---

## ERD

```mermaid
%%{init: {"themeVariables": {"fontSize": "14px"}}}%%
erDiagram
    ROLES ||--o{ USERS : assigns
    ROLES ||--o{ ROLE_PERMISSIONS : defines
    USERS ||--o{ AUTH_TOKENS : owns
    USERS o|--|| EMPLOYEES : has
    USERS o|--|| TRADERS : has
    USERS o|--|| DELIVERY_AGENTS : has

    BRANCHES ||--o{ EMPLOYEES : assigned
    DELIVERY_AGENTS ||--o{ DELIVERY_AGENT_BRANCHES : serves
    BRANCHES ||--o{ DELIVERY_AGENT_BRANCHES : supports

    GOVERNORATES ||--o{ CITIES : contains
    CITIES ||--o{ REGIONS : contains
    GOVERNORATES ||--o{ TRADERS : located
    CITIES ||--o{ TRADERS : located

    TRADERS ||--o{ ORDERS : places
    DELIVERY_AGENTS o|--o{ ORDERS : delivers
    GOVERNORATES ||--o{ ORDERS : destination
    CITIES ||--o{ ORDERS : destination
    REGIONS ||--o{ ORDERS : destination
    BRANCHES ||--o{ ORDERS : handles
    ORDERS ||--|{ ORDER_PRODUCTS : contains

    ROLES {
        bigint id PK
        varchar name UK
        varchar description
        timestamp created_at
    }
    ROLE_PERMISSIONS {
        bigint role_id PK,FK
        varchar page_key PK
        enum operation_key PK
        boolean allowed
    }
    USERS {
        bigint id PK
        bigint role_id FK
        varchar email UK
        varchar password_hash
        varchar full_name
        enum user_type
        enum status
    }
    AUTH_TOKENS {
        char token_hash PK
        bigint user_id FK
        datetime expires_at
    }
    EMPLOYEES {
        bigint id PK
        bigint user_id FK,UK
        bigint branch_id FK
        varchar bank
        varchar address
    }
    TRADERS {
        bigint id PK
        bigint user_id FK,UK
        bigint governorate_id FK
        bigint city_id FK
        decimal receive_fee_percent
        decimal rejection_percent
        boolean special_pricing
    }
    DELIVERY_AGENTS {
        bigint id PK
        bigint user_id FK,UK
        decimal company_percent
        enum commission_type
        varchar vehicle_number
        enum status
    }
    BRANCHES {
        bigint id PK
        varchar name UK
        enum status
    }
    DELIVERY_AGENT_BRANCHES {
        bigint delivery_agent_id PK,FK
        bigint branch_id PK,FK
    }
    GOVERNORATES {
        bigint id PK
        varchar name UK
        enum status
    }
    CITIES {
        bigint id PK
        bigint governorate_id FK
        varchar name
        decimal shipping_fee
        decimal pickup_fee
        enum status
    }
    REGIONS {
        bigint id PK
        bigint city_id FK
        varchar name
        decimal shipping_fee
        decimal delivery_fee
    }
    ORDERS {
        bigint id PK
        varchar order_number UK
        bigint trader_id FK
        bigint delivery_agent_id FK
        bigint governorate_id FK
        bigint city_id FK
        bigint region_id FK
        bigint branch_id FK
        varchar customer
        varchar phone
        decimal amount
        decimal shipping_fee
        varchar status
        date order_date
    }
    ORDER_PRODUCTS {
        bigint id PK
        bigint order_id FK
        varchar name
        int quantity
        decimal weight
    }
    SETTINGS {
        varchar setting_key PK
        varchar title
        varchar description
        json setting_value
    }
```

---

## Activity Diagrams

### Authentication Activity

```mermaid
flowchart TD
    A["Open application"] --> B["Restore stored token"]
    B --> C{"Token exists?"}
    C -->|No| D["Show login page"]
    C -->|Yes| E["Verify token with API"]
    E --> F{"Token valid?"}
    F -->|No| D
    F -->|Yes| G["Load current user"]
    D --> H["Enter email and password"]
    H --> I["Submit login request"]
    I --> J{"Credentials valid and account active?"}
    J -->|No| K["Display error"]
    K --> H
    J -->|Yes| L["Store token and user"]
    G --> M["Open dashboard"]
    L --> M
    M --> N["Logout"]
    N --> O["Revoke token"]
    O --> D
```

### Create Order Activity

```mermaid
flowchart TD
    A["Authorized user opens order form"] --> B["Load traders, locations, branches, and options"]
    B --> C["Enter customer and order details"]
    C --> D["Select governorate"]
    D --> E["Select city"]
    E --> F["Select region"]
    F --> G["Add products"]
    G --> H["Submit order"]
    H --> I{"Input valid?"}
    I -->|No| J["Display validation error"]
    J --> C
    I -->|Yes| K{"Authorized for selected trader?"}
    K -->|No| L["Return forbidden"]
    K -->|Yes| M["Start database transaction"]
    M --> N["Calculate shipping fee"]
    N --> O["Insert order"]
    O --> P["Insert order products"]
    P --> Q["Commit transaction"]
    Q --> R["Show success and refresh order list"]
```

### Delete Record Activity

```mermaid
flowchart TD
    A["User selects delete"] --> B{"Delete permission allowed?"}
    B -->|No| C["Return forbidden"]
    B -->|Yes| D["Show confirmation"]
    D --> E{"Confirmed?"}
    E -->|No| F["Cancel deletion"]
    E -->|Yes| G["Send DELETE request"]
    G --> H{"Record is referenced?"}
    H -->|Yes| I["Return conflict"]
    H -->|No| J["Delete record"]
    J --> K["Refresh list"]
```

---

## Sequence Diagrams

### Login Sequence

```mermaid
sequenceDiagram
    actor U as User
    participant UI as Browser UI
    participant API as PHP API
    participant DB as MySQL

    U->>UI: Enter email and password
    UI->>API: POST /auth/login
    API->>DB: Find active user and role
    DB-->>API: User record
    API->>API: Verify password hash
    alt Invalid credentials
        API-->>UI: 401 invalid_credentials
        UI-->>U: Show login error
    else Valid credentials
        API->>API: Generate bearer token
        API->>DB: Store token hash and expiry
        DB-->>API: Saved
        API-->>UI: Token and public user
        UI->>UI: Store session
        UI-->>U: Open dashboard
    end
```

### Create Order Sequence

```mermaid
sequenceDiagram
    actor T as Trader or Employee
    participant UI as Browser UI
    participant API as PHP API
    participant DB as MySQL

    T->>UI: Submit order form
    UI->>API: POST /orders + bearer token
    API->>API: Authenticate bearer token
    API->>API: Check Orders add permission
    API->>DB: Load trader, region, branch, and settings
    DB-->>API: Validation data
    alt Invalid or forbidden
        API-->>UI: 422 or 403 error
        UI-->>T: Show error
    else Valid
        API->>DB: Begin transaction
        API->>DB: Insert order
        API->>DB: Insert order products
        DB-->>API: Commit successful
        API-->>UI: 201 created order
        UI-->>T: Show success
    end
```

### Update Order Status Sequence

```mermaid
sequenceDiagram
    actor U as Authorized User
    participant UI as Browser UI
    participant API as PHP API
    participant DB as MySQL

    U->>UI: Change order status or assign agent
    UI->>API: PUT /orders/{id}
    API->>API: Authenticate and check edit permission
    API->>DB: Load order and user scope
    DB-->>API: Order data
    API->>API: Validate status and delivery agent scope
    alt Invalid or outside scope
        API-->>UI: 403 or 422 error
    else Valid
        API->>DB: Update order
        DB-->>API: Updated order
        API-->>UI: 200 success
        UI-->>U: Refresh order
    end
```

### Permission Check Sequence

```mermaid
sequenceDiagram
    actor U as User
    participant UI as Browser UI
    participant R as Router
    participant A as Auth
    participant DB as MySQL
    participant C as Controller

    U->>UI: Perform page operation
    UI->>R: HTTP request + bearer token
    R->>A: Authenticate token
    A->>DB: Find token, user, role
    DB-->>A: User and role
    R->>A: Check page and operation permission
    A->>DB: Read role_permission
    DB-->>A: allowed value
    alt Allowed
        A-->>R: Access granted
        R->>C: Execute operation
        C->>DB: Read or write data
        DB-->>C: Result
        C-->>UI: JSON success
    else Denied
        A-->>R: 403 forbidden
        R-->>UI: Structured error
    end
```

---

## Functional and Non-Functional Requirements

### Functional Requirements

| ID | Requirement |
|---|---|
| FR-01 | The system shall authenticate users using email and password |
| FR-02 | The system shall issue and revoke bearer session tokens |
| FR-03 | The system shall restrict operations according to role, page, and operation |
| FR-04 | The system shall allow administrators to manage roles and permissions |
| FR-05 | The system shall allow authorized users to manage employees |
| FR-06 | The system shall allow authorized users to manage traders |
| FR-07 | The system shall allow authorized users to manage delivery agents and their branches |
| FR-08 | The system shall manage governorates, cities, regions, branch areas, and fees |
| FR-09 | The system shall create orders with customer data, location, branch, products, and payment details |
| FR-10 | The system shall calculate shipping fees from the selected region |
| FR-11 | The system shall search, filter, and paginate orders |
| FR-12 | The system shall update order status and delivery-agent assignment |
| FR-13 | Traders shall access only their own trader profile and orders |
| FR-14 | Delivery agents shall access only orders assigned to them |
| FR-15 | The system shall display dashboard totals and recent order information |
| FR-16 | The system shall generate filtered financial reports for delivered orders |
| FR-17 | The system shall manage system settings and configurable option lists |
| FR-18 | The system shall return structured success and error responses |
| FR-19 | The system shall require confirmation before deleting a record |

### Non-Functional Requirements

| Category | Requirement |
|---|---|
| Security | Store password hashes instead of plaintext passwords |
| Security | Store only SHA-256 hashes of bearer tokens in the database |
| Security | Require authenticated and authorized access for protected API operations |
| Security | Use prepared SQL statements and input allowlists |
| Security | Expire bearer tokens according to the configured lifetime |
| Data integrity | Use foreign keys, unique constraints, enum/check constraints, and transactions |
| Privacy | Apply trader and delivery-agent scope checks in the API |
| Reliability | Roll back multi-table operations when one step fails |
| Reliability | Return structured HTTP 4xx and 5xx error responses |
| Performance | Paginate list APIs and limit page size to 100 records |
| Performance | Use database indexes for order, user, and token lookups |
| Usability | Provide labels, validation feedback, loading states, empty states, and notifications |
| Accessibility | Use semantic controls, form labels, alerts, and keyboard-accessible actions |
| Maintainability | Separate frontend pages, API clients, PHP routes, controllers, validation, and database access |
| Compatibility | Support modern browsers and a PHP/MySQL runtime |
| Operations | Configure database credentials, token lifetime, and frontend origin through environment variables |
| Deployment | Use TLS and replace demo credentials and passwords in production |

---

## Workflow

### Application Startup Workflow

```mermaid
flowchart LR
    A["Load index.html"] --> B["Initialize JavaScript application"]
    B --> C["Restore session"]
    C --> D{"Session valid?"}
    D -->|Yes| E["Load authenticated shell"]
    D -->|No| F["Load login page"]
    E --> G["Read hash route"]
    G --> H["Load page module"]
    H --> I["Call protected API"]
    I --> J["Render data or error"]
```

### Order Management Workflow

```mermaid
flowchart TD
    A["Open Orders"] --> B["Load order list"]
    B --> C{"Action?"}
    C -->|Search/filter| D["Send query parameters"]
    D --> B
    C -->|Create| E["Open order form"]
    E --> F["Submit POST /orders"]
    F --> G["Store order and products"]
    G --> B
    C -->|View/edit| H["Load order details"]
    H --> I["Update status or assigned agent"]
    I --> J["Send PUT /orders/{id}"]
    J --> B
    C -->|Delete| K["Confirm deletion"]
    K --> L["Send DELETE /orders/{id}"]
    L --> B
```

### Permission and Entity Management Workflow

```mermaid
flowchart TD
    A["Administrator opens Permissions"] --> B["Load roles and matrix"]
    B --> C["Change allowed operations"]
    C --> D["Submit PUT /permissions"]
    D --> E["Validate permission keys"]
    E --> F["Save in transaction"]
    F --> G["New permissions apply to later requests"]

    H["Open entity page"] --> I["Search or list records"]
    I --> J{"Create, update, or delete?"}
    J -->|Create| K["POST entity"]
    J -->|Update| L["PUT entity/{id}"]
    J -->|Delete| M["Confirm and DELETE"]
    K --> N["Refresh list"]
    L --> N
    M --> N
```

### Report Workflow

```mermaid
flowchart TD
    A["Open Financial Report"] --> B["Choose optional filters"]
    B --> C["Date range"]
    C --> D["Trader"]
    D --> E["Delivery agent"]
    E --> F["Branch"]
    F --> G["GET /financial-report"]
    G --> H["Validate filters"]
    H --> I["Query delivered orders"]
    I --> J["Calculate grouped totals"]
    J --> K["Display report"]
    K --> L["Print as PDF"]
```
