const db = require('./index');

async function initDatabase() {
    await db.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      price DECIMAL(10, 2) NOT NULL,
      category VARCHAR(100),
      image_url TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

    const { rows } = await db.query('SELECT COUNT(*) FROM products');
    if (parseInt(rows[0].count, 10) === 0) {
        await db.query(`
      INSERT INTO products (name, description, price, category, image_url) VALUES
      ('CloudCart Pro Laptop', 'High-performance laptop for developers and creators.', 1999.99, 'Electronics', 'https://images.unsplash.com/photo-1496181130204-755241544e35?w=600&auto=format&fit=crop&q=80'),
      ('Active Noise-Canceling Headphones', 'Studio-quality sound with hybrid ANC and 45-hour battery.', 299.99, 'Audio', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80'),
      ('Ergonomic Mechanical Keyboard', 'Hot-swappable tactile switches and wireless connectivity.', 149.50, 'Accessories', 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&auto=format&fit=crop&q=80'),
      ('Smart Fitness Watch GPS', 'Built-in GPS, multi-sport tracking, and 14-day battery life.', 249.99, 'Wearables', 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80');
    `);
        console.log('Seeded initial products into database.');
    }
}

module.exports = { initDatabase };