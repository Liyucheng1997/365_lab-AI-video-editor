import { AlertTriangle, CircleHelp, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStore } from '../store'

/** 图标统一：lucide，线宽 1.75 */
export const ICO = { size: 16, strokeWidth: 1.75 } as const

export function ThemeToggle() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const toggle = () => {
    const next = !dark
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    try { localStorage.setItem('aicut.theme', next ? 'dark' : 'light') } catch { /* */ }
    setDark(next)
  }
  return (
    <button className="tb-round" title={dark ? '切换到浅色' : '切换到深色'} onClick={toggle}>
      {dark ? <Sun {...ICO} /> : <Moon {...ICO} />}
    </button>
  )
}

/** 确认框：回车确定，Esc / 点遮罩取消 */
export function ConfirmHost() {
  const box = useStore(s => s.confirmBox)
  const done = (v: boolean) => { box?.resolve(v); useStore.setState({ confirmBox: null }) }
  useEffect(() => {
    if (!box) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(true) }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false) }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [box])
  if (!box) return null
  return (
    <div className="modal-bg" style={{ zIndex: 80 }} onClick={() => done(false)}>
      <div className="modal confirm" onClick={e => e.stopPropagation()}>
        <div className={'confirm-ico' + (box.danger ? ' danger' : '')}>
          {box.danger ? <AlertTriangle size={22} strokeWidth={1.75} /> : <CircleHelp size={22} strokeWidth={1.75} />}
        </div>
        <div className="confirm-title">{box.title}</div>
        {box.msg && <p className="confirm-msg">{box.msg}</p>}
        <div className="confirm-btns">
          <button onClick={() => done(false)}>取消</button>
          <button className={box.danger ? 'danger-solid' : 'primary'} onClick={() => done(true)}>{box.ok || '确定'}</button>
        </div>
      </div>
    </div>
  )
}

export function Toast() {
  const t = useStore(s => s.toast)
  if (!t) return null
  return <div className={'toast ' + t.kind} onClick={() => useStore.setState({ toast: null })}><span>{t.msg}</span></div>
}
