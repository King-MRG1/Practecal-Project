# Beginner Guide to the PHP Controllers and JavaScript Files

This project has two main parts:

- **PHP backend**: receives requests, checks them, applies the application's rules, and reads or writes data in MySQL.
- **JavaScript frontend**: displays pages in the browser, collects user input, and sends requests to the PHP backend.

The JavaScript files do not replace or convert the PHP files. They work together:

```text
Browser page (JavaScript)
    -> JavaScript API helper
    -> PHP Router
    -> PHP Controller
    -> MySQL database
    -> response back to the browser
```

For example, the Orders page asks `orders.api.js` for orders. The shared JavaScript request helper sends the request to PHP. The router sends it to `OrdersController`, which checks the request and works with the database. The result goes back to the page to display.

## A few words used in this guide

- **Request**: a message the browser sends to the backend, such as “show these orders”.
- **Response**: the backend's reply, often containing data or an error.
- **API**: the agreed way for the JavaScript and PHP parts to communicate.
- **Controller**: PHP code responsible for a part of the application, such as orders or settings.
- **Validation**: checking that submitted information is complete and allowed.
- **Authentication**: checking who is signed in.
- **Authorization / permission**: checking what the signed-in person is allowed to do.
- **CRUD**: Create, Read, Update, and Delete records.
- **Shared/helper file**: code used by multiple pages instead of being tied to one page.

## PHP files

The PHP backend contains the controllers that implement application features and supporting files that start the API, connect to the database, validate input, and format responses. Controller files are in [`backend/src/Controllers/`](../backend/src/Controllers/).

### Controllers for signing in and shared record behavior

| PHP controller | What it is responsible for |
|---|---|
| [`AuthController.php`](../backend/src/Controllers/AuthController.php) | Handles sign-in, returning the currently signed-in user, and signing out. It delegates the actual token and password work to the shared `Auth` class. |
| [`EntityController.php`](../backend/src/Controllers/EntityController.php) | A reusable base controller for simple database records. It provides common list, search, pagination, read-one, create, update, and delete behavior. Individual controllers supply their table and field rules. It is abstract, meaning it is a foundation and is not used as a standalone page controller. |
| [`UserEntityController.php`](../backend/src/Controllers/UserEntityController.php) | Adds reusable behavior for records that also have a login account, such as employees, traders, and delivery agents. It helps create/update user accounts, validate locations and branches, and remove linked accounts safely. It is also a base class, not a standalone page controller. |

### Controllers for orders and people

| PHP controller | What it is responsible for |
|---|---|
| [`OrdersController.php`](../backend/src/Controllers/OrdersController.php) | Handles the order list and order details, creates orders and their products, and updates or deletes orders. It checks that locations and options are valid, calculates the shipping fee, and limits traders and delivery agents to the orders they are allowed to access. |
| [`EmployeesController.php`](../backend/src/Controllers/EmployeesController.php) | Creates, lists, updates, and deletes employee profiles and their login accounts. It also handles employee-specific information such as their branch. |
| [`TradersController.php`](../backend/src/Controllers/TradersController.php) | Manages trader profiles and accounts, including their store, contact/location details, and pricing settings. It restricts a trader to their own profile where appropriate. |
| [`DeliveryAgentsController.php`](../backend/src/Controllers/DeliveryAgentsController.php) | Manages delivery-agent profiles and accounts, including commission details and the branches an agent serves. |

### Controllers for locations and roles

| PHP controller | What it is responsible for |
|---|---|
| [`GovernoratesController.php`](../backend/src/Controllers/GovernoratesController.php) | Uses the shared record behavior to manage governorates. A governorate is the top level of the application's location hierarchy. |
| [`CitiesController.php`](../backend/src/Controllers/CitiesController.php) | Uses the shared record behavior to manage cities and their governorate relationship. |
| [`RegionsController.php`](../backend/src/Controllers/RegionsController.php) | Uses the shared record behavior to manage regions and their city relationship, including location-related fees. |
| [`RolesController.php`](../backend/src/Controllers/RolesController.php) | Uses the shared record behavior to manage role records, such as Admin, Manager, or Accountant. The permissions for those roles are handled separately by `PermissionsController`. |

### Controllers for settings, access, and reports

| PHP controller | What it is responsible for |
|---|---|
| [`PermissionsController.php`](../backend/src/Controllers/PermissionsController.php) | Reads and saves the permission matrix: which role may display, add, edit, or delete items on each application page. It validates the entries and saves a whole change safely in a database transaction. |
| [`SettingsController.php`](../backend/src/Controllers/SettingsController.php) | Reads and updates system settings, and provides allowed choices such as shipping types, payment types, statuses, and active branches. It validates values before saving them. |
| [`DashboardController.php`](../backend/src/Controllers/DashboardController.php) | Calculates summary information for the dashboard, such as order counts, recent orders, and the number of orders per day. |
| [`FinancialReportController.php`](../backend/src/Controllers/FinancialReportController.php) | Builds a report from delivered orders. It can filter by date range, trader, delivery agent, and branch, and calculates totals and commission. |

### What the shared base controllers mean

Several controllers inherit common behavior rather than repeating the same code:

- `CitiesController`, `RegionsController`, `GovernoratesController`, and `RolesController` use `EntityController` for ordinary record operations.
- `EmployeesController`, `TradersController`, and `DeliveryAgentsController` use `UserEntityController`, which itself uses `EntityController`.
- `OrdersController` uses `EntityController` for some shared list/read behavior but adds its own order-specific rules.

This reuse is internal PHP code. The frontend doesn't call a base controller directly; the router calls the specific controller for the requested URL.

### Other PHP backend files

| PHP file | What it is responsible for |
|---|---|
| [`backend/config.php`](../backend/config.php) | Reads backend configuration from environment variables, including database connection details, the allowed frontend origin, and how long sign-in tokens last. It provides development defaults for some values. |
| [`backend/public/index.php`](../backend/public/index.php) | Main API entry point. It loads PHP classes, handles CORS, connects to the database, registers the authentication routes, loads the other routes, and dispatches the current request. It also turns known and unexpected errors into JSON responses. |
| [`backend/public/router.php`](../backend/public/router.php) | Development-server helper. It serves a real static file when one exists; otherwise it passes the request to `index.php` so the API can handle it. |
| [`backend/src/routes.php`](../backend/src/routes.php) | Connects API URLs and HTTP methods to controller methods. For example, it connects order URLs to `OrdersController` and sets permission requirements for routes. |
| [`backend/src/Router.php`](../backend/src/Router.php) | Matches the incoming URL and HTTP method against the registered routes. For protected routes it checks the signed-in user and permissions before calling the selected handler. |
| [`backend/src/Database.php`](../backend/src/Database.php) | Creates and reuses the connection to MySQL using the values from `config.php`. Controllers use this connection to run database queries. |
| [`backend/src/Auth.php`](../backend/src/Auth.php) | Shared sign-in and access helper. Verifies passwords, creates and checks bearer tokens, finds the signed-in user, checks role permissions, and revokes tokens on sign-out. |
| [`backend/src/Cors.php`](../backend/src/Cors.php) | Adds Cross-Origin Resource Sharing (CORS) response headers so the browser frontend can make requests to the API. It also answers browser preflight `OPTIONS` requests. |
| [`backend/src/Validator.php`](../backend/src/Validator.php) | Shared input-checking functions for request bodies, strings, numbers, email addresses, booleans, dates, and pagination. Controllers call these helpers before using submitted values. |
| [`backend/src/Response.php`](../backend/src/Response.php) | Sends consistent JSON responses. Successful responses have a `data` value; error responses include a message, code, and optional details. |
| [`backend/src/HttpException.php`](../backend/src/HttpException.php) | Represents an HTTP/API error with its status code and error details, such as “not found” or “permission denied.” `index.php` catches it and sends the appropriate response. |
| [`backend/src/ValidationException.php`](../backend/src/ValidationException.php) | Represents invalid user input and can include validation details. `index.php` turns it into a validation error response. |

## Frontend JavaScript files

Frontend files are under [`frontend/js/`](../frontend/js/). They are grouped by their job.

### Application startup and navigation

| JavaScript file | What it does |
|---|---|
| [`main.js`](../frontend/js/main.js) | Starts the browser app, builds the shared page frame and navigation, restores the signed-in user, and handles logout. |
| [`router.js`](../frontend/js/router.js) | Watches the browser URL and loads the JavaScript module for the selected page. It also redirects between sign-in and signed-in pages. |
| [`config.js`](../frontend/js/config.js) | Holds frontend configuration such as the API base URL, default page size, and currency. |

### API files: JavaScript's connection to PHP

The files in [`frontend/js/api/`](../frontend/js/api/) are not the PHP controllers. They are small JavaScript clients that call the backend endpoints.

| JavaScript file | What it does / PHP area it calls |
|---|---|
| [`http.js`](../frontend/js/api/http.js) | Shared request helper. Sends HTTP requests, adds the sign-in token, converts request data to JSON, reads responses, and reports API errors. Most API files use it. |
| [`authStore.js`](../frontend/js/api/authStore.js) | Saves and retrieves the browser's current sign-in token and user information. |
| [`auth.api.js`](../frontend/js/api/auth.api.js) | Calls sign-in, current-user, and sign-out endpoints handled by `AuthController`. |
| [`entity.api.js`](../frontend/js/api/entity.api.js) | Creates a reusable set of list/read/create/update/delete requests for ordinary API resources. |
| [`orders.api.js`](../frontend/js/api/orders.api.js) | Provides the orders API client using the shared entity request pattern; used with `OrdersController`. |
| [`employees.api.js`](../frontend/js/api/employees.api.js) | Provides the employees API client; used with `EmployeesController`. |
| [`traders.api.js`](../frontend/js/api/traders.api.js) | Provides the traders API client; used with `TradersController`. |
| [`deliveries.api.js`](../frontend/js/api/deliveries.api.js) | Provides the delivery-agents API client; used with `DeliveryAgentsController`. |
| [`governorates.api.js`](../frontend/js/api/governorates.api.js) | Provides the governorates API client; used with `GovernoratesController`. |
| [`cities.api.js`](../frontend/js/api/cities.api.js) | Provides the cities API client; used with `CitiesController`. |
| [`regions.api.js`](../frontend/js/api/regions.api.js) | Provides the regions API client; used with `RegionsController`. |
| [`roles.api.js`](../frontend/js/api/roles.api.js) | Provides the roles API client; used with `RolesController`. |
| [`permissions.api.js`](../frontend/js/api/permissions.api.js) | Reads and saves permission data through `PermissionsController`. |
| [`settings.api.js`](../frontend/js/api/settings.api.js) | Reads settings, gets allowed option lists, and saves updates through `SettingsController`. |
| [`dashboard.api.js`](../frontend/js/api/dashboard.api.js) | Requests dashboard summary data from `DashboardController`. |
| [`financialReport.api.js`](../frontend/js/api/financialReport.api.js) | Requests filtered financial report data from `FinancialReportController`. |

For example, `cities.api.js` uses `entity.api.js`, and `entity.api.js` uses `http.js`. This keeps each page from having to build raw network requests itself.

### Page files

Page modules build the visible content and connect buttons/forms to API clients. The router loads them as needed.

| JavaScript file | What it displays or handles |
|---|---|
| [`login.js`](../frontend/js/pages/login.js) | Sign-in form; sends credentials using `auth.api.js`. |
| [`controlPanal.js`](../frontend/js/pages/controlPanal.js) | Dashboard page with summary cards, recent orders, and charts. The filename is spelled `controlPanal.js` in the project. |
| [`orders.js`](../frontend/js/pages/orders.js) | Orders list and order management actions, including status/assignment workflows. |
| [`orderForm.js`](../frontend/js/pages/orderForm.js) | Builds and reads the order form, including customer, location, shipping/payment, and product fields. |
| [`traderView.js`](../frontend/js/pages/traderView.js) | Trader-facing view of orders and the trader's order-creation workflow. |
| [`employees.js`](../frontend/js/pages/employees.js) | Employee list and employee create/edit forms. |
| [`traders.js`](../frontend/js/pages/traders.js) | Trader list and trader profile forms, including linked location fields. |
| [`deliveries.js`](../frontend/js/pages/deliveries.js) | Delivery-agent list and forms, including branch assignment. |
| [`cities.js`](../frontend/js/pages/cities.js) | City list and forms; loads governorates for the parent-location choice. |
| [`regions.js`](../frontend/js/pages/regions.js) | Region list and forms; connects each region to its city. |
| [`permissions.js`](../frontend/js/pages/permissions.js) | Displays and edits the role/page/operation permission matrix. |
| [`settings.js`](../frontend/js/pages/settings.js) | Displays and edits application settings and option lists. |
| [`financialReport.js`](../frontend/js/pages/financialReport.js) | Report filters, totals, chart, and report table; also supports printing. |
| [`pageFactory.js`](../frontend/js/pages/pageFactory.js) | Reusable page builder for common record screens: list, search/pagination, forms, and record actions. Several pages configure this instead of implementing all those behaviors again. |

### Shared interface helpers

These files in [`frontend/js/ui/`](../frontend/js/ui/) provide reusable visual controls and DOM helpers:

| JavaScript file | What it helps with |
|---|---|
| [`dom.js`](../frontend/js/ui/dom.js) | Creates common HTML elements, page headings, buttons, and form fields. |
| [`dataTable.js`](../frontend/js/ui/dataTable.js) | Draws a table of records and their actions. |
| [`pagination.js`](../frontend/js/ui/pagination.js) | Draws page navigation for lists. |
| [`modal.js`](../frontend/js/ui/modal.js) | Creates a pop-up dialog, often for adding or editing a record. |
| [`toast.js`](../frontend/js/ui/toast.js) | Shows short success or error messages. |
| [`icons.js`](../frontend/js/ui/icons.js) | Supplies the icons used in the interface. |
| [`locationFields.js`](../frontend/js/ui/locationFields.js) | Loads governorate choices and connects city choices to the selected governorate. |
| [`tabs.js`](../frontend/js/ui/tabs.js) | Creates a tab control for switching between sections. |

### Charts

These files in [`frontend/js/charts/`](../frontend/js/charts/) draw dashboard/report charts:

| JavaScript file | What it draws |
|---|---|
| [`svg.js`](../frontend/js/charts/svg.js) | Low-level helper for creating SVG chart elements and labels. |
| [`barChart.js`](../frontend/js/charts/barChart.js) | Bar chart, used for comparing values such as report totals. |
| [`lineChart.js`](../frontend/js/charts/lineChart.js) | Line chart, used for values over time such as daily order counts. |
| [`pieChart.js`](../frontend/js/charts/pieChart.js) | Pie chart, used for showing category proportions such as order statuses. |

### Small data helpers

| JavaScript file | What it helps with |
|---|---|
| [`form.js`](../frontend/js/utils/form.js) | Reads submitted form fields and converts them into a regular JavaScript object for an API request. |
| [`format.js`](../frontend/js/utils/format.js) | Formats values for display, including money and dates. |

## How one action travels through the app

Suppose an employee opens the Orders page:

1. `router.js` loads `pages/orders.js`.
2. The page uses `api/orders.api.js` to request orders.
3. That API client uses `api/entity.api.js` and then `api/http.js` to send the request.
4. The PHP router in `backend/src/routes.php` matches the request URL and method to `OrdersController`.
5. The controller checks the request, permissions/scope, and data rules, then queries MySQL.
6. The PHP app sends a JSON response; the JavaScript page displays the result or an error.

The browser can help validate forms and display messages, but the **PHP backend is the final authority** for permissions and data rules. A user can bypass browser controls, so important checks must remain on the backend.
