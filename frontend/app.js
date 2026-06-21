const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? "http://localhost:5000"
    : "https://royal-sanitary-store.onrender.com";

class App {
    constructor() {
        this.toastContainer = document.getElementById('toast-container');
        this.init();
    }

    init() {
        this.fetchProducts();
        this.fetchBills();
    }

    // ==========================================
    // API Calls
    // ==========================================

    async fetchProducts() {
        try {
            const res = await fetch(`${API_BASE}/products`);
            if (!res.ok) throw new Error('Failed to fetch products');
            const products = await res.json();
            this.renderProducts(products);
        } catch (error) {
            console.error(error);
            this.showToast('Error loading inventory. Is the server running?', 'error');
        }
    }

    async addProduct(e) {
        e.preventDefault();
        const payload = {
            name: document.getElementById('add-name').value,
            category: document.getElementById('add-category').value,
            price: Number(document.getElementById('add-price').value),
            quantity: Number(document.getElementById('add-quantity').value)
        };

        try {
            const res = await fetch(`${API_BASE}/add-product`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!res.ok) throw new Error('Failed to add product');

            this.showToast('Product added successfully!', 'success');
            document.getElementById('add-product-form').reset();
            this.fetchProducts();
        } catch (err) {
            this.showToast(err.message, 'error');
        }
    }

    async restockProduct(id = null) {
        let identifier = id || document.getElementById('quick-identifier').value;
        let qtyInput = id ? prompt("Enter quantity to restock:") : document.getElementById('quick-quantity').value;

        if (!identifier || !qtyInput) {
            return this.showToast('Please provide an identifier and quantity.', 'error');
        }

        try {
            const res = await fetch(`${API_BASE}/restock-product`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ identifier, quantity_added: Number(qtyInput) })
            });

            if (!res.ok) {
                const text = await res.text();
                throw new Error(text || 'Error restocking product');
            }

            this.showToast('Product restocked successfully!', 'success');
            if (!id) {
                document.getElementById('quick-identifier').value = '';
                document.getElementById('quick-quantity').value = '';
            }
            this.fetchProducts();
        } catch (err) {
            this.showToast(err.message, 'error');
        }
    }

    async sellProduct(id = null) {
        let identifier = id || document.getElementById('quick-identifier').value;
        let qtyInput = id ? prompt("Enter quantity sold:") : document.getElementById('quick-quantity').value;

        if (!identifier || !qtyInput) {
            return this.showToast('Please provide an identifier and quantity.', 'error');
        }

        try {
            const res = await fetch(`${API_BASE}/sell-product`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ identifier, quantity_sold: Number(qtyInput) })
            });

            if (!res.ok) {
                const text = await res.text();
                throw new Error(text || 'Error selling product');
            }

            this.showToast('Product sold successfully!', 'success');
            if (!id) {
                document.getElementById('quick-identifier').value = '';
                document.getElementById('quick-quantity').value = '';
            }
            this.fetchProducts();
        } catch (err) {
            this.showToast(err.message, 'error');
        }
    }

    async deleteProduct(id) {
        if (!confirm("Are you sure you want to delete this product?")) return;
        
        try {
            const res = await fetch(`${API_BASE}/delete-product/${id}`, {
                method: 'DELETE'
            });

            if (!res.ok) {
                const text = await res.text();
                throw new Error(text || 'Error deleting product');
            }

            this.showToast('Product deleted successfully!', 'success');
            this.fetchProducts();
        } catch (err) {
            this.showToast(err.message, 'error');
        }
    }

    addBillItemField() {
        const container = document.getElementById('bill-items-container');
        const itemDiv = document.createElement('div');
        itemDiv.className = 'grid-3 bill-item';
        itemDiv.style.display = 'grid';
        itemDiv.style.gridTemplateColumns = '1fr 1fr auto';
        itemDiv.style.gap = '0.5rem';
        itemDiv.style.marginBottom = '0.5rem';
        itemDiv.style.alignItems = 'end';
        itemDiv.innerHTML = `
            <div class="form-group" style="margin-bottom: 0;">
                <label>Product ID</label>
                <input type="number" class="bill-pid" required placeholder="Product ID">
            </div>
            <div class="form-group" style="margin-bottom: 0;">
                <label>Quantity</label>
                <input type="number" class="bill-qty" required placeholder="Qty" min="1">
            </div>
            <button type="button" class="btn-sm btn-secondary" onclick="this.parentElement.remove()" style="height: 42px; padding: 0 10px;">
                <i class="fa-solid fa-trash"></i>
            </button>
        `;
        container.appendChild(itemDiv);
    }

    async createBill(e) {
        e.preventDefault();
        
        const customer_name = document.getElementById('bill-customer').value;
        const itemElements = document.querySelectorAll('.bill-item');
        const items = [];
        
        itemElements.forEach(el => {
            const pid = el.querySelector('.bill-pid').value;
            const qty = el.querySelector('.bill-qty').value;
            if (pid && qty) {
                items.push({
                    productId: Number(pid),
                    quantity: Number(qty)
                });
            }
        });

        if (items.length === 0) {
            return this.showToast('Please add at least one valid item.', 'error');
        }

        const payload = {
            customer_name,
            items
        };

        try {
          const res = await fetch(`${API_BASE}/create-bill`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                const text = await res.text();
                throw new Error(text || 'Error creating bill');
            }

            const data = await res.json();
            this.showToast(`Bill created! Total: ₹${data.total}`, 'success');
            
            // Reset form
            document.getElementById('bill-form').reset();
            const container = document.getElementById('bill-items-container');
            container.innerHTML = `
                <div class="grid-3 bill-item" style="display: grid; grid-template-columns: 1fr 1fr auto; gap: 0.5rem; margin-bottom: 0.5rem; align-items: end;">
                    <div class="form-group" style="margin-bottom: 0;">
                        <label>Product ID</label>
                        <input type="number" class="bill-pid" required placeholder="Product ID">
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                        <label>Quantity</label>
                        <input type="number" class="bill-qty" required placeholder="Qty" min="1">
                    </div>
                    <button type="button" class="btn-sm btn-secondary" onclick="this.parentElement.remove()" style="height: 42px; padding: 0 10px;">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            `;
            
            this.fetchProducts();
            this.fetchBills();
        } catch (err) {
            this.showToast(err.message, 'error');
        }
    }

    async fetchBills() {
        try {
            const res = await fetch(`${API_BASE}/bills`);
            if (!res.ok) throw new Error('Failed to fetch bills');
            const bills = await res.json();
            this.renderBills(bills);
        } catch (error) {
            console.error(error);
            this.showToast('Error loading sales history.', 'error');
        }
    }

    // ==========================================
    // UI Helpers
    // ==========================================

    renderBills(bills) {
        const billsList = document.getElementById('bills-list');
        if (!bills.length) {
            billsList.innerHTML = `<div style="color: var(--text-secondary); text-align: center; width: 100%; padding: 2rem 0;"><p>No sales history yet.</p></div>`;
            return;
        }

        billsList.innerHTML = bills.map(b => {
            const date = b.created_at ? new Date(b.created_at).toLocaleString() : 'Legacy Data';
            let itemsHtml = '';

            if (b.items) {
                try {
                    const parsedItems = typeof b.items === 'string' ? JSON.parse(b.items) : b.items;
                    if (parsedItems && parsedItems.length) {
                        itemsHtml = `<ul class="bill-items">` +
                            parsedItems.map(item => `<li><span>${item.name} <span style="color:var(--text-secondary)">(x${item.quantity})</span></span><span>₹${item.price * item.quantity}</span></li>`).join('') +
                            `</ul>`;
                    }
                } catch (e) { console.error('Error parsing bill items', e) }
            }

            return `
                <div class="bill-card">
                    <div class="bill-header">
                        <span class="bill-customer"><i class="fa-solid fa-user" style="font-size: 0.8em; margin-right: 0.5rem; color: var(--text-secondary);"></i>${b.customer_name}</span>
                        <span class="bill-date">${date}</span>
                    </div>
                    ${itemsHtml}
                    <div class="bill-total">
                        Total: ₹${b.total}
                    </div>
                </div>
            `;
        }).join('');
    }

    renderProducts(products) {
        const tilesList = document.getElementById('product-list-tiles');
        const sanitaryList = document.getElementById('product-list-sanitaryware');
        const pipesList = document.getElementById('product-list-pipes');
        const otherList = document.getElementById('product-list-other');
        const otherSection = document.getElementById('section-other');

        const noDataHtml = `<p style="color: var(--text-secondary); text-align: center; width: 100%; grid-column: 1 / -1;">No products found.</p>`;

        if (!products.length) {
            tilesList.innerHTML = noDataHtml;
            sanitaryList.innerHTML = noDataHtml;
            pipesList.innerHTML = noDataHtml;
            otherList.innerHTML = '';
            otherSection.style.display = 'none';
            return;
        }

        // Sort by ID
        products.sort((a, b) => a.id - b.id);

        // Group products
        const tiles = [];
        const sanitaryware = [];
        const pipes = [];
        const others = [];

        products.forEach(p => {
            const cat = (p.category || '').toLowerCase();
            if (cat.includes('tile')) {
                tiles.push(p);
            } else if (cat.includes('sanitary') || cat.includes('basin') || cat.includes('toilet') || cat.includes('wc')) {
                sanitaryware.push(p);
            } else if (cat.includes('pipe') || cat.includes('fitting') || cat.includes('plumb')) {
                pipes.push(p);
            } else {
                others.push(p);
            }
        });

        // Render helper
        const generateHtml = (arr) => {
            if (!arr.length) return noDataHtml;
            return arr.map(p => {
                let stockClass = p.quantity > 5 ? 'ok' : 'low';
                let stockText = p.quantity > 0 ? `${p.quantity} in stock` : 'Out of Stock';

                return `
                    <div class="product-card">
                        <div class="product-info">
                            <h3>${p.name}</h3>
                            <p>ID: ${p.id} | ₹${p.price} | ${p.category}</p>
                            <div class="product-actions">
                                <button class="btn-sm btn-secondary" onclick="app.restockProduct('${p.id}')" title="Restock">
                                    <i class="fa-solid fa-plus"></i>
                                </button>
                                <button class="btn-sm btn-secondary" onclick="app.sellProduct('${p.id}')" ${p.quantity === 0 ? 'disabled' : ''} title="Sell">
                                    <i class="fa-solid fa-minus"></i>
                                </button>
                                <button class="btn-sm btn-secondary" onclick="app.deleteProduct('${p.id}')" title="Delete Product" style="color: #ff4d4d; border-color: rgba(255, 77, 77, 0.3);">
                                    <i class="fa-solid fa-trash"></i>
                                </button>
                            </div>
                        </div>
                        <div class="product-stock">
                            <span class="stock-badge ${stockClass}">${stockText}</span>
                        </div>
                    </div>
                `;
            }).join('');
        };

        tilesList.innerHTML = generateHtml(tiles);
        sanitaryList.innerHTML = generateHtml(sanitaryware);
        pipesList.innerHTML = generateHtml(pipes);

        if (others.length > 0) {
            otherSection.style.display = 'flex';
            otherList.innerHTML = generateHtml(others);
        } else {
            otherSection.style.display = 'none';
            otherList.innerHTML = '';
        }
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        let icon = 'fa-circle-info';
        if (type === 'success') icon = 'fa-circle-check';
        if (type === 'error') icon = 'fa-circle-xmark';

        toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
        this.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('hiding');
            toast.addEventListener('animationend', () => toast.remove());
        }, 3000);
    }
}

// Initialize application
const app = new App();
