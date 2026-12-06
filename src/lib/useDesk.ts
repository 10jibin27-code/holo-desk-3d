import { useEffect, useState, useSyncExternalStore } from 'react'
import { deskStore } from './store'

export function useDeskState() {
  return useSyncExternalStore(deskStore.subscribe, deskStore.getState, deskStore.getState)
}

/** 남은 시간 표시처럼 화면만 갱신하면 되는 값. 스토어를 매번 바꾸지 않는다. */
export function useNow(intervalMs = 250): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}
