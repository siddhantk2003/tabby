import {
  BedDouble, Beer, Car, Mountain, Receipt, ShoppingBag, ShoppingCart, Utensils, type LucideIcon,
} from "lucide-react";

export const CATEGORIES = [
  { id: "food", label: "Food", icon: Utensils },
  { id: "stay", label: "Stay", icon: BedDouble },
  { id: "travel", label: "Travel", icon: Car },
  { id: "drinks", label: "Drinks", icon: Beer },
  { id: "activities", label: "Activities", icon: Mountain },
  { id: "groceries", label: "Groceries", icon: ShoppingCart },
  { id: "shopping", label: "Shopping", icon: ShoppingBag },
  { id: "other", label: "Other", icon: Receipt },
] as const satisfies readonly { id: string; label: string; icon: LucideIcon }[];

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export function categoryIcon(id: string): LucideIcon {
  return CATEGORIES.find((c) => c.id === id)?.icon ?? Receipt;
}
