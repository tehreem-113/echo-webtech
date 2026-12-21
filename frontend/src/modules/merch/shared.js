import { useState, useEffect, useCallback } from "react";

export const CATEGORIES = ["Apparel", "Lightstick", "Album", "Accessory", "Poster"];
export const MAX_LINE_QTY = 10;
export const MAX_LINES = 20;
const CART_KEY = "echo_cart";

export const money = (n) => "$" + Number(n || 0).toFixed(2);

export const authHeader = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

export const errorText = (err, fallback) => err?.response?.data?.message || fallback;

// Highest quantity allowed for one line. Stock is shared by all sizes of a product.
export const maxQty = (items, line) => {
  const otherSizes = items
    .filter((l) => l.id === line.id && l.size !== line.size)
    .reduce((sum, l) => sum + l.quantity, 0);
  return Math.max(0, Math.min(MAX_LINE_QTY, line.stock - otherSizes));
};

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

  // Returns false if the stock or order limits do not allow the quantity.
  const add = (product, size = "", quantity = 1) => {
    const existing = items.find((l) => l.id === product._id && l.size === size);
    const line = {
      id: product._id,
      size,
      name: product.name,
      price: product.price,
      stock: product.stock,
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