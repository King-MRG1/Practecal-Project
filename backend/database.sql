CREATE DATABASE IF NOT EXISTS management_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE management_app;

CREATE TABLE roles (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(500) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE role_permissions (
    role_id BIGINT UNSIGNED NOT NULL,
    page_key VARCHAR(100) NOT NULL,
    operation_key ENUM('display', 'add', 'edit', 'delete') NOT NULL,
    allowed BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (role_id, page_key, operation_key),
    CONSTRAINT fk_permissions_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    role_id BIGINT UNSIGNED NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    phone VARCHAR(32) NULL,
    user_type ENUM('employee', 'trader', 'delivery') NOT NULL,
    status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id),
    INDEX idx_users_role_status (role_id, status)
) ENGINE=InnoDB;

CREATE TABLE auth_tokens (
    token_hash CHAR(64) PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_tokens_expiry (expires_at)
) ENGINE=InnoDB;

CREATE TABLE governorates (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active'
) ENGINE=InnoDB;

CREATE TABLE cities (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    governorate_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(120) NOT NULL,
    shipping_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
    pickup_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
    status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
    CONSTRAINT fk_cities_governorate FOREIGN KEY (governorate_id) REFERENCES governorates(id),
    UNIQUE KEY uq_city_governorate_name (governorate_id, name)
) ENGINE=InnoDB;

CREATE TABLE regions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    city_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(120) NOT NULL,
    shipping_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
    delivery_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
    CONSTRAINT fk_regions_city FOREIGN KEY (city_id) REFERENCES cities(id),
    UNIQUE KEY uq_region_city_name (city_id, name)
) ENGINE=InnoDB;

CREATE TABLE branches (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active'
) ENGINE=InnoDB;

CREATE TABLE employees (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL UNIQUE,
    branch_id BIGINT UNSIGNED NULL,
    bank VARCHAR(160) NOT NULL DEFAULT '',
    address VARCHAR(500) NOT NULL DEFAULT '',
    CONSTRAINT fk_employees_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_employees_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE traders (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL UNIQUE,
    store_name VARCHAR(160) NOT NULL,
    governorate_id BIGINT UNSIGNED NOT NULL,
    city_id BIGINT UNSIGNED NOT NULL,
    address VARCHAR(500) NOT NULL DEFAULT '',
    receive_fee_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
    rejection_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
    special_pricing BOOLEAN NOT NULL DEFAULT FALSE,
    pricing_governorate_id BIGINT UNSIGNED NULL,
    pricing_city_id BIGINT UNSIGNED NULL,
    special_price DECIMAL(10,2) NULL,
    send_report ENUM('Enabled', 'Disabled') NOT NULL DEFAULT 'Enabled',
    status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
    CONSTRAINT fk_traders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_traders_governorate FOREIGN KEY (governorate_id) REFERENCES governorates(id),
    CONSTRAINT fk_traders_city FOREIGN KEY (city_id) REFERENCES cities(id),
    CONSTRAINT fk_traders_pricing_governorate FOREIGN KEY (pricing_governorate_id) REFERENCES governorates(id) ON DELETE SET NULL,
    CONSTRAINT fk_traders_pricing_city FOREIGN KEY (pricing_city_id) REFERENCES cities(id) ON DELETE SET NULL,
    CHECK (receive_fee_percent BETWEEN 0 AND 100),
    CHECK (rejection_percent BETWEEN 0 AND 100)
) ENGINE=InnoDB;

CREATE TABLE delivery_agents (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL UNIQUE,
    company_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
    commission_type ENUM('Percentage', 'Fixed fee') NOT NULL DEFAULT 'Percentage',
    vehicle_number VARCHAR(80) NOT NULL DEFAULT '',
    address VARCHAR(500) NOT NULL DEFAULT '',
    status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
    CONSTRAINT fk_delivery_agents_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CHECK (company_percent BETWEEN 0 AND 100)
) ENGINE=InnoDB;

CREATE TABLE delivery_agent_branches (
    delivery_agent_id BIGINT UNSIGNED NOT NULL,
    branch_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (delivery_agent_id, branch_id),
    CONSTRAINT fk_delivery_branches_agent FOREIGN KEY (delivery_agent_id) REFERENCES delivery_agents(id) ON DELETE CASCADE,
    CONSTRAINT fk_delivery_branches_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE settings (
    setting_key VARCHAR(80) PRIMARY KEY,
    title VARCHAR(160) NOT NULL,
    description VARCHAR(500) NOT NULL DEFAULT '',
    setting_value JSON NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE orders (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(40) NOT NULL UNIQUE,
    trader_id BIGINT UNSIGNED NOT NULL,
    delivery_agent_id BIGINT UNSIGNED NULL,
    governorate_id BIGINT UNSIGNED NOT NULL,
    city_id BIGINT UNSIGNED NOT NULL,
    region_id BIGINT UNSIGNED NOT NULL,
    branch_id BIGINT UNSIGNED NOT NULL,
    customer VARCHAR(160) NOT NULL,
    phone VARCHAR(32) NOT NULL,
    phone2 VARCHAR(32) NULL,
    email VARCHAR(254) NULL,
    address VARCHAR(500) NOT NULL,
    inside_street BOOLEAN NOT NULL DEFAULT FALSE,
    amount DECIMAL(10,2) NOT NULL,
    shipping_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
    total_weight DECIMAL(10,3) NOT NULL DEFAULT 0,
    shipping_type VARCHAR(120) NOT NULL,
    payment_type VARCHAR(120) NOT NULL,
    status VARCHAR(80) NOT NULL,
    order_date DATE NOT NULL,
    notes TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_orders_trader FOREIGN KEY (trader_id) REFERENCES traders(id),
    CONSTRAINT fk_orders_delivery FOREIGN KEY (delivery_agent_id) REFERENCES delivery_agents(id) ON DELETE SET NULL,
    CONSTRAINT fk_orders_governorate FOREIGN KEY (governorate_id) REFERENCES governorates(id),
    CONSTRAINT fk_orders_city FOREIGN KEY (city_id) REFERENCES cities(id),
    CONSTRAINT fk_orders_region FOREIGN KEY (region_id) REFERENCES regions(id),
    CONSTRAINT fk_orders_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
    INDEX idx_orders_date_status (order_date, status),
    INDEX idx_orders_trader (trader_id),
    INDEX idx_orders_delivery (delivery_agent_id),
    INDEX idx_orders_branch (branch_id)
) ENGINE=InnoDB;

CREATE TABLE order_products (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(160) NOT NULL,
    quantity INT UNSIGNED NOT NULL,
    weight DECIMAL(10,3) NOT NULL,
    CONSTRAINT fk_order_products_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT INTO roles (id, name, description) VALUES
    (1, 'Admin', 'Full system administration'),
    (2, 'Manager', 'Operational management'),
    (3, 'Sales', 'Orders and trader management'),
    (4, 'Accountant', 'Financial reporting'),
    (5, 'Trader', 'Trader account'),
    (6, 'Delivery Agent', 'Delivery account');

INSERT INTO role_permissions (role_id, page_key, operation_key, allowed)
SELECT r.id, p.page_key, o.operation_key,
       CASE
           WHEN r.name = 'Admin' THEN TRUE
           WHEN r.name = 'Manager' AND p.page_key <> 'Permissions' AND o.operation_key <> 'delete' THEN TRUE
           WHEN r.name = 'Manager' AND p.page_key = 'Permissions' AND o.operation_key = 'display' THEN TRUE
           WHEN r.name = 'Sales' AND p.page_key IN ('Orders', 'Traders', 'Trader View', 'Cities', 'Regions') AND o.operation_key IN ('display', 'add', 'edit') THEN TRUE
           WHEN r.name = 'Accountant' AND p.page_key IN ('Financial Report', 'Orders') AND o.operation_key = 'display' THEN TRUE
           WHEN r.name = 'Trader' AND p.page_key = 'Trader View' AND o.operation_key IN ('display', 'add') THEN TRUE
           WHEN r.name = 'Trader' AND p.page_key IN ('Traders', 'Cities', 'Regions', 'Settings') AND o.operation_key = 'display' THEN TRUE
           WHEN r.name = 'Delivery Agent' AND p.page_key = 'Orders' AND o.operation_key IN ('display', 'edit') THEN TRUE
           WHEN r.name = 'Delivery Agent' AND p.page_key = 'Settings' AND o.operation_key = 'display' THEN TRUE
           ELSE FALSE
       END
FROM roles r
CROSS JOIN (
    SELECT 'Control Panel' AS page_key UNION ALL
    SELECT 'Orders' UNION ALL
    SELECT 'Employees' UNION ALL
    SELECT 'Traders' UNION ALL
    SELECT 'Delivery Agents' UNION ALL
    SELECT 'Cities' UNION ALL
    SELECT 'Regions' UNION ALL
    SELECT 'Trader View' UNION ALL
    SELECT 'Settings' UNION ALL
    SELECT 'Permissions' UNION ALL
    SELECT 'Financial Report'
) p
CROSS JOIN (
    SELECT 'display' AS operation_key UNION ALL
    SELECT 'add' UNION ALL
    SELECT 'edit' UNION ALL
    SELECT 'delete'
) o;

-- Demo accounts all use the non-production password: password
INSERT INTO users (id, role_id, email, password_hash, full_name, phone, user_type, status) VALUES
    (1, 1, 'admin@example.test', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', 'System Administrator', '01012345678', 'employee', 'Active'),
    (2, 5, 'mohamed@example.test', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', 'Mohamed Ramadan', '01023456789', 'trader', 'Active'),
    (3, 6, 'ahmed@example.test', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', 'Ahmed Ibrahim', '01034567890', 'delivery', 'Active'),
    (4, 2, 'nadia@example.test', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', 'Nadia Farouk', '01045678901', 'employee', 'Active'),
    (5, 5, 'amir@example.test', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', 'Amir Hassan', '01123456789', 'trader', 'Active'),
    (6, 6, 'mariam@example.test', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', 'Mariam Said', '01134567890', 'delivery', 'Active');

INSERT INTO governorates (id, name) VALUES
    (1, 'Cairo'),
    (2, 'Giza'),
    (3, 'Alexandria');

INSERT INTO cities (id, governorate_id, name, shipping_fee, pickup_fee) VALUES
    (1, 1, 'Nasr City', 35.00, 15.00),
    (2, 2, 'Giza', 30.00, 14.00),
    (3, 3, 'Alexandria', 40.00, 18.00);

INSERT INTO regions (id, city_id, name, shipping_fee, delivery_fee) VALUES
    (1, 1, 'Nasr City East', 35.00, 15.00),
    (2, 2, 'Dokki', 30.00, 14.00),
    (3, 3, 'Sidi Gaber', 40.00, 18.00);

INSERT INTO branches (id, name) VALUES
    (1, 'Cairo'),
    (2, 'Giza'),
    (3, 'Alexandria');

INSERT INTO employees (id, user_id, branch_id, bank, address) VALUES
    (1, 1, 1, 'National Bank of Egypt', 'Nasr City'),
    (2, 4, 2, 'Banque Misr', 'Dokki');

INSERT INTO traders
    (id, user_id, store_name, governorate_id, city_id, address, receive_fee_percent, rejection_percent, special_pricing, send_report)
VALUES
    (1, 2, 'Al-Arabi Market', 1, 1, 'Nasr City', 8.00, 2.00, FALSE, 'Enabled'),
    (2, 5, 'Nile Goods', 2, 2, 'Dokki', 10.00, 1.00, FALSE, 'Enabled');

INSERT INTO delivery_agents
    (id, user_id, company_percent, commission_type, vehicle_number, address, status)
VALUES
    (1, 3, 60.00, 'Percentage', 'CAI-2041', 'Cairo', 'Active'),
    (2, 6, 55.00, 'Percentage', 'GIZ-1180', 'Giza', 'Active');

INSERT INTO delivery_agent_branches (delivery_agent_id, branch_id) VALUES (1, 1), (2, 2);

INSERT INTO settings (setting_key, title, description, setting_value) VALUES
    ('shipping-types', 'Shipping Types', 'Available order shipping methods.', JSON_ARRAY('Standard', 'Express', 'Branch')),
    ('payment-types', 'Payment Types', 'Available customer payment methods.', JSON_ARRAY('Cash on delivery', 'Bank transfer', 'Card')),
    ('order-statuses', 'Order Statuses', 'Available order lifecycle states.', JSON_ARRAY('Pending', 'In transit', 'Delivered', 'Cancelled', 'Returned')),
    ('branches', 'Branches', 'Operating shipment branches.', JSON_ARRAY('Cairo', 'Giza', 'Alexandria')),
    ('delivery-commission', 'Delivery Commission', 'Company share of the delivery-agent fee.', JSON_OBJECT('companyPercent', 60, 'deliveryPercent', 40));

INSERT INTO orders
    (id, order_number, trader_id, delivery_agent_id, governorate_id, city_id, region_id, branch_id,
     customer, phone, address, inside_street, amount, shipping_fee, total_weight, shipping_type,
     payment_type, status, order_date, notes)
VALUES
    (1, 'ORD-2026-0001', 1, 1, 1, 1, 1, 1, 'Mona Ali', '01056789012', 'Nasr City, Street 9', FALSE, 240.00, 35.00, 1.250, 'Standard', 'Cash on delivery', 'Delivered', '2026-06-03', ''),
    (2, 'ORD-2026-0002', 1, NULL, 1, 1, 1, 1, 'Omar Samir', '01067890123', 'Nasr City, Street 12', TRUE, 185.00, 35.00, 0.750, 'Express', 'Card', 'Pending', '2026-06-04', 'Call before delivery'),
    (3, 'ORD-2026-0003', 2, 2, 2, 2, 2, 2, 'Salma Nabil', '01145678901', 'Dokki, Tahrir Street', FALSE, 320.00, 30.00, 1.500, 'Standard', 'Bank transfer', 'Delivered', '2026-06-05', '');

INSERT INTO order_products (order_id, name, quantity, weight) VALUES
    (1, 'Kitchen set', 1, 1.250),
    (2, 'Storage box', 1, 0.750),
    (3, 'Bed linen set', 1, 1.500);
