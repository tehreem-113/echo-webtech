import { useState, useEffect, useCallback } from "react";

export const CATEGORIES = ["Apparel", "Lightstick", "Album", "Accessory", "Poster"];
export const MAX_LINE_QTY = 10;
export const MAX_LINES = 20;
const CART_KEY = "echo_cart";

export const money = (n) => "$" + Number(n || 0).toFixed(2);

export const authHeader = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

export const errorText = (err, fallback) => err?.response?.data?.message || fallback;

export const dateTime = (d) =>
  new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// One readable line per order event, oldest first.
export const orderTimeline = (o) => {
  const lines = [`Placed ${dateTime(o.createdAt)}`];
  if (o.shippedAt) lines.push(`Shipped ${dateTime(o.shippedAt)}`);
  if (o.deliveredAt) lines.push(`Delivered ${dateTime(o.deliveredAt)}`);
  if (o.cancelledAt) lines.push(`Cancelled ${dateTime(o.cancelledAt)}${o.cancelledBy ? ` by ${o.cancelledBy}` : ""}`);
  return lines;
};

// Stock available for ONE size of a product.
//   - one-size product       -> product.stock
//   - sized product + size   -> that size's own stock (0 if the size does not exist)
//   - sized product, no size -> 0 (a size must be chosen first)
export const stockForSize = (product, size = "") => {
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  if (sizes.length === 0) return Number(product.stock) || 0;
  if (!size) return 0;
  const rows = Array.isArray(product.sizeStock) ? product.sizeStock : [];
  if (rows.length === 0) return Number(product.stock) || 0; // very old API shape
  const row = rows.find((r) => r.size === size);
  return row ? Number(row.stock) || 0 : 0;
};

// Highest quantity allowed for one cart line. line.stock is the stock of that line's own
// size, so other sizes of the same product never affect it.
export const maxQty = (items, line) => Math.max(0, Math.min(MAX_LINE_QTY, Number(line.stock) || 0));

const readCart = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY));
    return Array.isArray(saved) ? saved.filter((l) => l && l.id && l.quantity > 0) : [];
  } catch {
    return [];
  }
};

export function useCart() {
  const [items, setItems] = useState(readCart);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      // Storage unavailable: the cart still works for this session.
    }
  }, [items]);

  // Returns false if the size's stock or the order limits do not allow the quantity.
  const add = (product, size = "", quantity = 1) => {
    const existing = items.find((l) => l.id === product._id && l.size === size);
    const line = {
      id: product._id,
      size,
      name: product.name,
      price: product.price,
      stock: stockForSize(product, size),
      imageUrl: product.imageUrl || "",
      quantity: (existing ? existing.quantity : 0) + quantity,
    };
    if (line.quantity > maxQty(items, line)) return false;
    if (!existing && items.length >= MAX_LINES) return false;
    setItems(existing ? items.map((l) => (l === existing ? line : l)) : [...items, line]);
    return true;
  };

  const setQty = (id, size, quantity) =>
    setItems((prev) =>
      prev.map((l) =>
        l.id === id && l.size === size
          ? { ...l, quantity: Math.max(1, Math.min(quantity, maxQty(prev, l))) }
          : l
      )
    );

  const remove = (id, size) =>
    setItems((prev) => prev.filter((l) => !(l.id === id && l.size === size)));

  const clear = useCallback(() => setItems([]), []);

  const count = items.reduce((sum, l) => sum + l.quantity, 0);
  const total = items.reduce((sum, l) => sum + Math.round(l.price * 100) * l.quantity, 0) / 100;

  return { items, setItems, add, setQty, remove, clear, count, total };
}