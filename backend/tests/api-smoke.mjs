import assert from "node:assert/strict";

const baseUrl = (process.env.API_BASE_URL || "http://localhost:8000/api").replace(/\/+$/, "");
const adminEmail = process.env.TEST_ADMIN_EMAIL || "admin@example.test";
const adminPassword = process.env.TEST_ADMIN_PASSWORD || "password";
const stamp = Date.now();
let adminToken = "";
let traderToken = "";
const cleanup = [];
let checks = 0;

async function call(path, options = {}) {
  const {
    method = "GET",
    body,
    token = adminToken,
    expected = 200,
  } = options;
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json();
  assert.equal(response.status, expected, `${method} ${path}: ${payload?.error?.message || response.statusText}`);
  checks++;
  if (expected >= 400) return payload;
  assert.equal(payload.success, true, `${method} ${path} did not return success`);
  return payload.data;
}

async function remove() {
  const failures = [];
  for (const route of [...cleanup].reverse()) {
    try {
      await call(`${route.path}/${route.id}`, { method: "DELETE", expected: 200 });
    } catch (error) {
      failures.push(error);
    }
  }
  cleanup.length = 0;
  if (failures.length) throw new AggregateError(failures, "Test data cleanup failed.");
}

async function run() {
  const login = await call("/auth/login", {
    method: "POST",
    token: "",
    body: { email: adminEmail, password: adminPassword },
  });
  adminToken = login.token;
  assert.ok(adminToken, "Login did not return a bearer token.");

  await call("/orders", { token: "", expected: 401 });
  await call("/auth/me");

  const [governorates, cities, regions, roles, branches, shippingTypes, paymentTypes, statuses] = await Promise.all([
    call("/governorates?page=1&limit=100"),
    call("/cities?page=1&limit=100"),
    call("/regions?page=1&limit=100"),
    call("/roles?page=1&limit=100"),
    call("/settings/options?key=branches"),
    call("/settings/options?key=shipping-types"),
    call("/settings/options?key=payment-types"),
    call("/settings/options?key=order-statuses"),
  ]);
  assert.ok(governorates.items.length && cities.items.length && regions.items.length, "Seed location data is required.");
  assert.ok(roles.items.length && branches.length && shippingTypes.length && paymentTypes.length && statuses.length, "Seed options are required.");

  await Promise.all([
    call("/orders?page=1&limit=5&q=%25%27%20OR%201%3D1%20--"),
    call("/traders?page=1&limit=5"),
    call("/employees?page=1&limit=5"),
    call("/deliveries?page=1&limit=5"),
    call("/settings?page=1&limit=50"),
    call("/dashboard/stats"),
    call("/financial-report?startDate=2020-01-01&endDate=2030-01-01"),
  ]);

  const permissions = await call("/permissions?page=1&limit=100");
  const matrix = Object.assign({}, ...permissions.items.map((item) => item.matrix));
  await call("/permissions", { method: "PUT", body: { matrix } });

  const settings = await call("/settings?page=1&limit=100");
  const shippingSetting = settings.items.find((item) => item.id === "shipping-types");
  assert.ok(shippingSetting, "shipping-types setting is missing from the seed.");
  for (const key of ["shipping-types", "payment-types", "order-statuses", "branches", "delivery-commission"]) {
    const setting = await call(`/settings/value?key=${encodeURIComponent(key)}`);
    await call("/settings", {
      method: "PUT",
      body: { settingKey: key, settingValue: setting.settingValue },
    });
  }

  const baseCity = cities.items[0];
  const baseGovernorate = governorates.items.find((item) => Number(item.id) === Number(baseCity.governorateId)) || governorates.items[0];
  const baseRegion = regions.items.find((item) => Number(item.cityId) === Number(baseCity.id));
  assert.ok(baseRegion, "At least one region must belong to a seeded city.");
  const branchId = Number(branches[0].value);
  const roleId = Number(roles.items.find((role) => role.role === "Manager")?.id || roles.items[0].id);

  const governorate = await call("/governorates", {
    method: "POST",
    body: { governorate: `Test Governorate ${stamp}`, status: "Active" },
  });
  cleanup.push({ path: "/governorates", id: governorate.id });
  await call(`/governorates/${governorate.id}`);
  await call(`/governorates/${governorate.id}`, {
    method: "PUT",
    body: { governorate: `Updated Governorate ${stamp}` },
  });

  const city = await call("/cities", {
    method: "POST",
    body: { governorateId: baseGovernorate.id, city: `Test City ${stamp}`, shippingFee: 10, pickupFee: 5, status: "Active" },
  });
  cleanup.push({ path: "/cities", id: city.id });
  await call(`/cities/${city.id}`);
  await call(`/cities/${city.id}`, { method: "PUT", body: { city: `Updated City ${stamp}`, shippingFee: 11 } });

  const region = await call("/regions", {
    method: "POST",
    body: { cityId: baseCity.id, region: `Test Region ${stamp}`, shippingFee: 10, deliveryFee: 4 },
  });
  cleanup.push({ path: "/regions", id: region.id });
  await call(`/regions/${region.id}`);
  await call(`/regions/${region.id}`, { method: "PUT", body: { region: `Updated Region ${stamp}`, deliveryFee: 5 } });

  const role = await call("/roles", {
    method: "POST",
    body: { role: `Test Role ${stamp}`, description: "API smoke test" },
  });
  cleanup.push({ path: "/roles", id: role.id });
  await call(`/roles/${role.id}`);
  await call(`/roles/${role.id}`, { method: "PUT", body: { description: "Updated by API smoke test" } });

  const employee = await call("/employees", {
    method: "POST",
    body: {
      employee: `Test Employee ${stamp}`,
      email: `employee-${stamp}@example.test`,
      password: "TestPassword123!",
      phone: "01000000001",
      roleId,
      branchId,
      bank: "Test Bank",
      address: "Test address",
    },
  });
  cleanup.push({ path: "/employees", id: employee.id });
  await call(`/employees/${employee.id}`);
  await call(`/employees/${employee.id}`, { method: "PUT", body: { employee: `Updated Employee ${stamp}`, status: "Active" } });

  const delivery = await call("/deliveries", {
    method: "POST",
    body: {
      delivery: `Test Delivery ${stamp}`,
      email: `delivery-${stamp}@example.test`,
      password: "TestPassword123!",
      phone: "01000000002",
      branches: [branchId],
      companyPercent: 60,
      commissionType: "Percentage",
      vehicleNumber: `TEST-${stamp}`,
      address: "Test address",
      status: "Inactive",
    },
  });
  cleanup.push({ path: "/deliveries", id: delivery.id });
  await call(`/deliveries/${delivery.id}`);
  await call("/auth/login", {
    method: "POST",
    token: "",
    expected: 401,
    body: { email: `delivery-${stamp}@example.test`, password: "TestPassword123!" },
  });
  await call(`/deliveries/${delivery.id}`, { method: "PUT", body: { companyPercent: 55, branches: [branchId], status: "Active" } });

  const xssName = `<img src=x onerror=alert(${stamp})>`;
  const trader = await call("/traders", {
    method: "POST",
    body: {
      trader: xssName,
      store: `Test Store ${stamp}`,
      email: `trader-${stamp}@example.test`,
      password: "TestPassword123!",
      phone: "01000000003",
      governorateId: baseGovernorate.id,
      cityId: baseCity.id,
      address: "Test address",
      receiveFeePercent: 8,
      rejectionPercent: 2,
      specialPricing: false,
      status: "Inactive",
      sendReport: "Enabled",
    },
  });
  cleanup.push({ path: "/traders", id: trader.id });
  assert.equal(trader.trader, xssName, "Stored XSS test string was changed unexpectedly.");
  await call(`/traders/${trader.id}`);
  await call("/auth/login", {
    method: "POST",
    token: "",
    expected: 401,
    body: { email: `trader-${stamp}@example.test`, password: "TestPassword123!" },
  });
  await call(`/traders/${trader.id}`, { method: "PUT", body: { trader: `Updated Trader ${stamp}`, status: "Active" } });

  const traderLogin = await call("/auth/login", {
    method: "POST",
    token: "",
    body: { email: `trader-${stamp}@example.test`, password: "TestPassword123!" },
  });
  traderToken = traderLogin.token;
  const ownTraders = await call("/traders?page=1&limit=100", { token: traderToken });
  assert.deepEqual(ownTraders.items.map((item) => Number(item.id)), [Number(trader.id)], "Trader list was not scoped to the logged-in trader.");
  await call("/traders/1", { token: traderToken, expected: 404 });
  const forbidden = await call("/traders", {
    method: "POST",
    token: traderToken,
    expected: 403,
    body: {
      trader: "Forbidden",
      store: "Forbidden",
      email: `forbidden-${stamp}@example.test`,
      password: "TestPassword123!",
      governorateId: baseGovernorate.id,
      cityId: baseCity.id,
      receiveFeePercent: 1,
      rejectionPercent: 0,
    },
  });
  assert.equal(forbidden.success, false);

  const orderBody = {
    traderId: trader.id,
    customer: "API Test Customer",
    phone: "01000000004",
    governorateId: baseGovernorate.id,
    cityId: baseCity.id,
    regionId: baseRegion.id,
    branchId,
    address: "API Test Address",
    insideStreet: false,
    amount: 125.5,
    totalWeight: 1.25,
    shippingType: shippingTypes[0].value,
    paymentType: paymentTypes[0].value,
    notes: "Created by API smoke test",
    products: [{ name: "Test product", quantity: 1, weight: 1.25 }],
  };
  const traderOrder = await call("/orders", { method: "POST", token: traderToken, body: orderBody, expected: 201 });
  cleanup.push({ path: "/orders", id: traderOrder.id });
  assert.equal(traderOrder.traderId, trader.id);
  await call(`/orders/${traderOrder.id}`, { token: traderToken });
  const traderOrders = await call("/orders?page=1&limit=100", { token: traderToken });
  assert.deepEqual(traderOrders.items.map((item) => Number(item.id)), [Number(traderOrder.id)], "Trader order list was not scoped.");
  await call(`/orders/${traderOrder.id}`, { method: "PUT", token: traderToken, expected: 403, body: { status: statuses[0].value } });
  await call(`/orders/1`, { token: traderToken, expected: 404 });
  await call("/cities?page=1&limit=5", { token: traderToken });
  await call("/regions?page=1&limit=5", { token: traderToken });
  await call("/settings/options?key=branches", { token: traderToken });

  const adminOrder = await call("/orders", {
    method: "POST",
    body: orderBody,
    expected: 201,
  });
  cleanup.push({ path: "/orders", id: adminOrder.id });
  await call(`/orders/${adminOrder.id}`);
  await call(`/orders/${adminOrder.id}`, {
    method: "PUT",
    body: { status: statuses[0].value, deliveryId: null },
  });
  await call(`/orders/${adminOrder.id}`, { method: "DELETE" });
  cleanup.splice(cleanup.findIndex((item) => item.id === adminOrder.id), 1);
  await call(`/orders/${adminOrder.id}`, { expected: 404 });

  await call("/auth/logout", { method: "POST", token: traderToken });
  traderToken = "";
  await call("/auth/me", { token: traderLogin.token, expected: 401 });

  await remove();
  await call("/auth/logout", { method: "POST" });
  console.log(`API smoke checks passed: ${checks} requests/assertions.`);
}

run().catch(async (error) => {
  console.error(error);
  try {
    await remove();
  } catch (cleanupError) {
    console.error(cleanupError);
  }
  process.exitCode = 1;
});
