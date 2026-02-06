import React, { createContext, useContext, useState, ReactNode } from 'react';
import { CartItem } from './CartContext';

export interface Transaction {
  id: string;
  orderNumber: string;
  date: Date;
  items: CartItem[];
  totalAmount: number;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  shippingAddress?: string;
  paymentMethod?: string;
  trackingNumber?: string;
}

interface TransactionContextType {
  transactions: Transaction[];
  addTransaction: (items: CartItem[], totalAmount: number) => Transaction;
  getTransaction: (orderId: string) => Transaction | undefined;
  updateTransactionStatus: (orderId: string, status: Transaction['status']) => void;
  cancelTransaction: (orderId: string) => boolean;
}

const TransactionContext = createContext<TransactionContextType | undefined>(undefined);

export const TransactionProvider = ({ children }: { children: ReactNode }) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const addTransaction = (items: CartItem[], totalAmount: number): Transaction => {
    const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
    const newTransaction: Transaction = {
      id: Date.now().toString(),
      orderNumber,
      date: new Date(),
      items: [...items],
      totalAmount,
      status: 'pending',
      trackingNumber: `TRK${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
    };

    setTransactions((prev) => [newTransaction, ...prev]);
    return newTransaction;
  };

  const getTransaction = (orderId: string): Transaction | undefined => {
    return transactions.find(
      (t) => t.id === orderId || t.orderNumber === orderId || t.orderNumber === `ORD-${orderId}`
    );
  };

  const updateTransactionStatus = (orderId: string, status: Transaction['status']) => {
    setTransactions((prev) =>
      prev.map((t) =>
        t.id === orderId || t.orderNumber === orderId
          ? { ...t, status }
          : t
      )
    );
  };

  const cancelTransaction = (orderId: string): boolean => {
    const transaction = getTransaction(orderId);
    if (transaction && (transaction.status === 'pending' || transaction.status === 'processing')) {
      updateTransactionStatus(orderId, 'cancelled');
      return true;
    }
    return false;
  };

  return (
    <TransactionContext.Provider
      value={{
        transactions,
        addTransaction,
        getTransaction,
        updateTransactionStatus,
        cancelTransaction,
      }}
    >
      {children}
    </TransactionContext.Provider>
  );
};

export const useTransactions = () => {
  const context = useContext(TransactionContext);
  if (!context) {
    throw new Error('useTransactions must be used within a TransactionProvider');
  }
  return context;
};
