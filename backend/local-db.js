const fs = require('fs');
const path = require('path');

class LocalJsonPool {
  constructor() {
    this.dbPath = path.join(__dirname, 'db.json');
    this.initDb();
  }

  initDb() {
    if (!fs.existsSync(this.dbPath)) {
      const initialData = {
        products: [
          { id: 1, name: "Premium Ceramic Basin", category: "Sanitaryware", price: 2500, quantity: 15 },
          { id: 2, name: "Marble Floor Tiles (2x2)", category: "Tiles", price: 120, quantity: 300 },
          { id: 3, name: "CPVC Pipe 1 Inch", category: "Pipes & Fittings", price: 450, quantity: 50 },
          { id: 4, name: "Indian Water Closet (W/C)", category: "Sanitaryware", price: 1800, quantity: 8 }
        ],
        bills: []
      };
      fs.writeFileSync(this.dbPath, JSON.stringify(initialData, null, 2));
    }
  }

  read() {
    try {
      return JSON.parse(fs.readFileSync(this.dbPath, 'utf8'));
    } catch (e) {
      this.initDb();
      return JSON.parse(fs.readFileSync(this.dbPath, 'utf8'));
    }
  }

  write(data) {
    fs.writeFileSync(this.dbPath, JSON.stringify(data, null, 2));
  }

  async query(queryString, params = []) {
    const data = this.read();
    
    // Normalize query string to simplify matching
    const sql = queryString.trim().replace(/\s+/g, ' ');

    // 1. SELECT * FROM products
    if (sql.match(/^SELECT \* FROM products$/i)) {
      return { rows: data.products };
    }

    // 2. SELECT * FROM products WHERE id = $1
    if (sql.match(/^SELECT \* FROM products WHERE id\s*=\s*\$1$/i)) {
      const id = Number(params[0]);
      const p = data.products.find(x => x.id === id);
      return { rows: p ? [p] : [] };
    }

    // 3. SELECT * FROM products WHERE name ILIKE $1
    if (sql.match(/^SELECT \* FROM products WHERE name ILIKE \$1$/i)) {
      const namePattern = params[0].replace(/%/g, '').toLowerCase();
      const p = data.products.find(x => x.name.toLowerCase() === namePattern);
      return { rows: p ? [p] : [] };
    }

    // 4. INSERT INTO products (name, category, price, quantity) VALUES ($1,$2,$3,$4) RETURNING *
    if (sql.match(/^INSERT INTO products/i)) {
      const [name, category, price, quantity] = params;
      const nextId = data.products.reduce((max, x) => x.id > max ? x.id : max, 0) + 1;
      const newProduct = {
        id: nextId,
        name,
        category,
        price: Number(price),
        quantity: Number(quantity)
      };
      data.products.push(newProduct);
      this.write(data);
      return { rows: [newProduct] };
    }

    // 5. UPDATE products SET quantity = quantity - $1 WHERE id=$2
    if (sql.match(/UPDATE products SET quantity\s*=\s*quantity\s*-\s*\$1 WHERE id\s*=\s*\$2/i)) {
      const [qty, id] = params;
      const p = data.products.find(x => x.id === Number(id));
      if (p) {
        p.quantity -= Number(qty);
        this.write(data);
        return { rows: [p] };
      }
      return { rows: [] };
    }

    // 5b. UPDATE products SET quantity = quantity + $1 WHERE id=$2
    if (sql.match(/UPDATE products SET quantity\s*=\s*quantity\s*\+\s*\$1 WHERE id\s*=\s*\$2/i)) {
      const [qty, id] = params;
      const p = data.products.find(x => x.id === Number(id));
      if (p) {
        p.quantity += Number(qty);
        this.write(data);
        return { rows: [p] };
      }
      return { rows: [] };
    }

    // 6. DELETE FROM products WHERE id = $1 RETURNING *
    if (sql.match(/^DELETE FROM products WHERE id\s*=\s*\$1/i)) {
      const id = Number(params[0]);
      const idx = data.products.findIndex(x => x.id === id);
      if (idx !== -1) {
        const deleted = data.products.splice(idx, 1)[0];
        this.write(data);
        return { rows: [deleted] };
      }
      return { rows: [] };
    }

    // 7. INSERT INTO bills (customer_name, total, items) VALUES ($1,$2,$3) RETURNING *
    if (sql.match(/^INSERT INTO bills/i)) {
      const [customer_name, total, itemsJson] = params;
      const nextId = data.bills.reduce((max, x) => x.id > max ? x.id : max, 0) + 1;
      const newBill = {
        id: nextId,
        customer_name,
        total: Number(total),
        items: typeof itemsJson === 'string' ? JSON.parse(itemsJson) : itemsJson,
        created_at: new Date().toISOString()
      };
      data.bills.push(newBill);
      this.write(data);
      return { rows: [newBill] };
    }

    // 8. SELECT * FROM bills ORDER BY created_at DESC NULLS LAST, id DESC
    if (sql.match(/^SELECT \* FROM bills/i)) {
      const sortedBills = [...data.bills].sort((a, b) => {
        const dateA = new Date(a.created_at || 0);
        const dateB = new Date(b.created_at || 0);
        if (dateB - dateA !== 0) return dateB - dateA;
        return b.id - a.id;
      });
      return { rows: sortedBills };
    }

    return { rows: [] };
  }
}

module.exports = { LocalJsonPool };
