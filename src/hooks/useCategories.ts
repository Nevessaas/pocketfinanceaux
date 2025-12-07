import { useState, useEffect, useCallback } from 'react';

const CATEGORIES_KEY = 'pocketfinance_categories_v1';

export interface UserCategory {
  id: string;
  name: string;
  createdAt: string;
}

export const useCategories = () => {
  const [categories, setCategories] = useState<UserCategory[]>([]);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(CATEGORIES_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        if (Array.isArray(data)) {
          setCategories(data);
        }
      }
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  }, []);

  // Save to localStorage whenever categories change
  useEffect(() => {
    try {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
    } catch (error) {
      console.error('Error saving categories:', error);
    }
  }, [categories]);

  const addCategory = useCallback((name: string): { success: boolean; error?: string } => {
    const trimmedName = name.trim();
    
    // Validate name
    if (!trimmedName) {
      return { success: false, error: 'Nome inválido.' };
    }
    
    // Check for reserved symbols
    const reservedPattern = /[+\-=!@]/;
    if (reservedPattern.test(trimmedName)) {
      return { success: false, error: 'Nome inválido. Não use símbolos reservados (+, -, =, !, @).' };
    }
    
    // Check if already exists (case-insensitive)
    const exists = categories.some(
      cat => cat.name.toLowerCase() === trimmedName.toLowerCase()
    );
    
    if (exists) {
      return { success: false, error: 'Essa categoria já existe.' };
    }
    
    const newCategory: UserCategory = {
      id: `cat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: trimmedName,
      createdAt: new Date().toISOString()
    };
    
    setCategories(prev => [...prev, newCategory]);
    return { success: true };
  }, [categories]);

  const deleteCategory = useCallback((id: string) => {
    setCategories(prev => prev.filter(cat => cat.id !== id));
  }, []);

  const getCategoryByName = useCallback((name: string): UserCategory | undefined => {
    return categories.find(
      cat => cat.name.toLowerCase() === name.toLowerCase()
    );
  }, [categories]);

  const categoryExists = useCallback((name: string): boolean => {
    return categories.some(
      cat => cat.name.toLowerCase() === name.toLowerCase()
    );
  }, [categories]);

  return {
    categories,
    addCategory,
    deleteCategory,
    getCategoryByName,
    categoryExists
  };
};
