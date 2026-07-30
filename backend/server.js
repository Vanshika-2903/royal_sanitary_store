const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");

const app = express();
app.use(express.json());
app.use(cors());

// ✅ Supabase connection
let poolInstance = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://postgres:Shaurya%404401@db.mccutbuumxmrjjnzrtnw.supabase.co:5432/postgres",
  ssl: { rejectUnauthorized: false }
});

const pool = {
  connect: () => {
    if (typeof poolInstance.connect === 'function') {
      return poolInstance.connect();
    }
    return Promise.resolve();
  },
  on: (event, handler) => {
    if (typeof poolInstance.on === 'function') {
      poolInstance.on(event, handler);
    }
  },
  query: (sql, params) => poolInstance.query(sql, params)
};

// Handle idle connection errors (e.g. ECONNRESET from Supabase)
pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

// Global catch for unhandled socket dropped events
process.on('uncaughtException', (err) => {
  console.error('There was an uncaught error', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

pool.connect()
  .then(async () => {
    console.log("Supabase DB Connected ✅");
    // Ensure Schema supports full bill details
    try {
      await pool.query('ALTER TABLE bills ADD COLUMN IF NOT EXISTS items JSONB');
      await pool.query('ALTER TABLE bills ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
    } catch (e) {
      console.error("Error updating schema:", e);
    }
  })
  .catch(err => {
    console.error("Supabase connection failed. Falling back to local database...", err.message);
    const { LocalJsonPool } = require("./local-db");
    poolInstance = new LocalJsonPool();
    console.log("Local Database Connected ✅ (Offline Mode)");
  });

const path = require("path");

// Serve frontend static assets
app.use(express.static(path.join(__dirname, "../frontend")));

// Serve home.html for /home
app.get("/home", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/home.html"));
});

// ✅ TEST ROUTE / Default Route serving dashboard (index.html)
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/index.html"));
});


// =====================
// ✅ ADD PRODUCT
// =====================
app.post("/add-product", async (req, res) => {
  const { name, category, price, quantity } = req.body;

  try {
    const result = await pool.query(
      "INSERT INTO products (name, category, price, quantity) VALUES ($1,$2,$3,$4) RETURNING *",
      [name, category, price, quantity]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).send("Error adding product");
  }
});


// =====================
// ✅ GET PRODUCTS
// =====================
app.get("/products", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM products");
    res.json(result.rows);
  } catch (err) {
    console.log(err);
    res.status(500).send("Error fetching products");
  }
});


// =====================
// ✅ CREATE BILL (IMPORTANT)
// =====================
app.post("/create-bill", async (req, res) => {
  const { customer_name, items } = req.body;

  try {
    let total = 0;
    let billItems = [];
    let updates = [];

    // 1. Validate all items and check stock first
    for (let item of items) {
      const productRes = await pool.query(
        "SELECT * FROM products WHERE id=$1",
        [item.productId]
      );

      const product = productRes.rows[0];

      if (!product) {
        return res.status(404).send(`Product with ID ${item.productId} not found`);
      }

      if (product.quantity < item.quantity) {
        return res.status(400).send(`Not enough stock for ${product.name}`);
      }

      total += product.price * item.quantity;

      billItems.push({
        id: product.id,
        name: product.name,
        price: product.price,
        quantity: item.quantity
      });

      updates.push({
        id: product.id,
        quantity: item.quantity
      });
    }

    // 2. Perform updates only if all validations passed
    for (let update of updates) {
      await pool.query(
        "UPDATE products SET quantity = quantity - $1 WHERE id=$2",
        [update.quantity, update.id]
      );
    }

    // 3. Save bill
    const bill = await pool.query(
      "INSERT INTO bills (customer_name, total, items) VALUES ($1,$2,$3) RETURNING *",
      [customer_name, total, JSON.stringify(billItems)]
    );

    res.json(bill.rows[0]);

  } catch (err) {
    console.log(err);
    res.status(500).send("Billing error");
  }
});

// =====================
// ✅ GET BILLS
// =====================
app.get("/bills", async (req, res) => {
  try {
    // Return bills ordered by most recent first
    const result = await pool.query("SELECT * FROM bills ORDER BY created_at DESC NULLS LAST, id DESC");
    res.json(result.rows);
  } catch (err) {
    console.log(err);
    res.status(500).send("Error fetching bills");
  }
});


// =====================
// ✅ SELL PRODUCT
// =====================
app.post("/sell-product", async (req, res) => {
  const { identifier, quantity_sold } = req.body; // identifier can be 'id' or 'name'

  if (!identifier || !quantity_sold) {
    return res.status(400).send("Please provide product identifier (id or name) and quantity_sold");
  }

  try {
    // Check if identifier is a number (ID) or string (name)
    const isId = !isNaN(identifier);
    const query = isId
      ? "SELECT * FROM products WHERE id = $1"
      : "SELECT * FROM products WHERE name ILIKE $1";

    const productRes = await pool.query(query, [identifier]);
    const product = productRes.rows[0];

    if (!product) {
      return res.status(404).send("Product not found");
    }

    if (product.quantity < quantity_sold) {
      return res.status(400).send("Not enough stock");
    }

    const updatedRes = await pool.query(
      "UPDATE products SET quantity = quantity - $1 WHERE id = $2 RETURNING *",
      [quantity_sold, product.id]
    );

    res.json(updatedRes.rows[0]);

  } catch (err) {
    console.log(err);
    res.status(500).send("Error selling product");
  }
});


// =====================
// ✅ RESTOCK PRODUCT
// =====================
app.post("/restock-product", async (req, res) => {
  const { identifier, quantity_added } = req.body;

  if (!identifier || !quantity_added) {
    return res.status(400).send("Please provide product identifier (id or name) and quantity_added");
  }

  try {
    const isId = !isNaN(identifier);
    const query = isId
      ? "SELECT * FROM products WHERE id = $1"
      : "SELECT * FROM products WHERE name ILIKE $1";

    const productRes = await pool.query(query, [identifier]);
    const product = productRes.rows[0];

    if (!product) {
      return res.status(404).send("Product not found");
    }

    const updatedRes = await pool.query(
      "UPDATE products SET quantity = quantity + $1 WHERE id = $2 RETURNING *",
      [quantity_added, product.id]
    );

    res.json(updatedRes.rows[0]);

  } catch (err) {
    console.log(err);
    res.status(500).send("Error restocking product");
  }
});

// =====================
// ✅ DELETE PRODUCT
// =====================
app.delete("/delete-product/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      "DELETE FROM products WHERE id = $1 RETURNING *",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).send("Product not found");
    }

    res.json({ message: "Product deleted successfully", product: result.rows[0] });
  } catch (err) {
    console.log(err);
    res.status(500).send("Error deleting product");
  }
});

// =====================
const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});