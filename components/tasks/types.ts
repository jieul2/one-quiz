export interface TaskItem {
  id: string;
  categoryId: string; // 소속 카테고리 ID
  title: string;
  memo?: string;
  dueDate: string | null; // null이면 "기한 없음"
  completed: boolean;
  completedAt?: string | null;
  createdAt: string;
}

export interface CategoryItem {
  id: string;
  name: string;
}

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  { id: "cat-today", name: "오늘" },
  { id: "cat-backlog", name: "분류" },
];
