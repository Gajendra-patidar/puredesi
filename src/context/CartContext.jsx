import { createContext, useContext, useState } from 'react';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([
    {
      productId: 'a2-gir-cow-ghee',
      slug: 'a2-gir-cow-bilona-ghee',
      name: 'A2 Gir Cow Cultured Bilona Ghee',
      size: '500 ml',
      price: 1190,
      mrp: 1350,
      image: '/images/a2-gir-ghee.jpg',
      qty: 1,
    },
  ]);
  const [isOpen, setIsOpen] = useState(false);

  const addToCart = (product, variantIndex = 0, qty = 1) => {
    const variant = product.variants[variantIndex] || product.variants[0];
    setItems((prev) => {
      const existingIdx = prev.findIndex(
        (item) => item.productId === product.id && item.size === variant.size
      );
      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          qty: updated[existingIdx].qty + qty,
        };
        return updated;
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          size: variant.size,
          price: variant.price,
          mrp: variant.mrp,
          image: product.image,
          qty,
        },
      ];
    });
    setIsOpen(true);
  };

  const updateQty = (productId, size, delta) => {
    setItems((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.size === size
            ? { ...item, qty: item.qty + delta }
            : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const removeItem = (productId, size) => {
    setItems((prev) =>
      prev.filter((item) => !(item.productId === productId && item.size === size))
    );
  };

  const clearCart = () => setItems([]);

  const totalCount = items.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const totalSavings = items.reduce((sum, i) => sum + (i.mrp - i.price) * i.qty, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        setIsOpen,
        addToCart,
        updateQty,
        removeItem,
        clearCart,
        totalCount,
        subtotal,
        totalSavings,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
