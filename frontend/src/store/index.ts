import { create } from 'zustand'

interface AppState {
  loading: boolean
  setLoading: (v: boolean) => void
  following: string[]
  toggleFollow: (code: string) => void
}

export const useStore = create<AppState>((set, get) => ({
  loading: false,
  setLoading: (v) => set({ loading: v }),
  following: JSON.parse(localStorage.getItem('followed') || '[]'),
  toggleFollow: (code) => {
    const next = get().following.includes(code)
      ? get().following.filter(c => c !== code)
      : [...get().following, code]
    localStorage.setItem('followed', JSON.stringify(next))
    set({ following: next })
  },
}))
