import { create } from 'zustand'

interface AppState {
  /** 视角: 'bomb' = 新闻维度, 'stock' = 股票维度 */
  viewMode: 'bomb' | 'stock'
  setViewMode: (v: 'bomb' | 'stock') => void

  /** 当前关注的股票代码（股票视角时使用） */
  focusStock: string | null
  setFocusStock: (code: string | null) => void
}

export const useStore = create<AppState>((set) => ({
  viewMode: 'bomb',
  setViewMode: (v) => set({ viewMode: v }),
  focusStock: null,
  setFocusStock: (code) => set({ focusStock: code }),
}))
