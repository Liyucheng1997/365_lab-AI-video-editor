import { ChevronLeft, Download, Film, Music, Sparkles, Type } from 'lucide-react'
import { useEffect, useState } from 'react'
import AIPanel from '../components/AIPanel'
import Inspector from '../components/Inspector'
import { AudioLibrary, ExportDialog, TextLibrary } from '../components/Libraries'
import MediaPanel from '../components/MediaPanel'
import Preview, { PlayerBar } from '../components/Preview'
import Timeline, { useTimelineKeys } from '../components/Timeline'
import { ICO, ThemeToggle } from '../components/ui'
import { flushOnExit, jobName, useStore } from '../store'

const TABS = [
  { k: 'media', name: '素材', Icon: Film },
  { k: 'ai', name: 'AI 剪辑', Icon: Sparkles },
  { k: 'text', name: '文字', Icon: Type },
  { k: 'audio', name: '音频', Icon: Music },
] as const

export default function Editor({ pid }: { pid: string }) {
  const project = useStore(s => s.project)
  const tab = useStore(s => s.tab)
  const jobs = useStore(s => s.jobs)
  const [exp, setExp] = useState(false)
  const [err, setErr] = useState('')
  useTimelineKeys()
  useEffect(() => { useStore.getState().load(pid).catch(e => setErr(e.message)) }, [pid])
  useEffect(() => {
    // 关闭 / 刷新页面：发出最后一次保存并留本地备份；切到别的标签页时也顺手存一次
    const hidden = () => { if (document.visibilityState === 'hidden') useStore.getState().save() }
    window.addEventListener('pagehide', flushOnExit)
    window.addEventListener('beforeunload', flushOnExit)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('pagehide', flushOnExit)
      window.removeEventListener('beforeunload', flushOnExit)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [])
  if (err) return <div className="center-msg"><span>打开项目失败：{err}　<a href="#/">返回首页</a></span></div>
  if (!project || project.id !== pid) return <div className="center-msg">加载中…</div>
  const active = jobs.filter(j => j.status === 'running')
  return (
    <div className="editor">
      <header className="titlebar">
        <a href="#/" className="btn tb-round" title="返回项目列表" onClick={() => useStore.getState().save()}><ChevronLeft size={18} strokeWidth={1.75} /></a>
        <input className="pname" value={project.name} onChange={e => useStore.getState().patchProject({ name: e.target.value })} />
        <div className="grow" />
        {active.map(j => (
          <div key={j.id} className="jobpill" title={j.log.slice(-6).join('\n')}>
            <span className="spin sm" /><span className="txt">{jobName(j.kind)}：{j.message}</span>
            <div className="mini-bar"><div style={{ width: `${j.progress * 100}%` }} /></div>
          </div>
        ))}
        <ThemeToggle />
        <button className="primary" style={{ height: 36, padding: '0 18px' }} onClick={() => setExp(true)}><Download {...ICO} />导出</button>
      </header>
      <div className="main">
        <aside className="left">
          <nav className="tabs">
            <div className="segc">
              {TABS.map(t => <button key={t.k} className={tab === t.k ? 'on' : ''} onClick={() => useStore.getState().setTab(t.k)}><t.Icon size={14} strokeWidth={1.75} />{t.name}</button>)}
            </div>
          </nav>
          <div className="left-body">
            {tab === 'media' && <MediaPanel />}
            {tab === 'ai' && <AIPanel />}
            {tab === 'text' && <TextLibrary />}
            {tab === 'audio' && <AudioLibrary />}
          </div>
        </aside>
        <section className="stage-col">
          <Preview />
          <PlayerBar />
        </section>
        <aside className="right"><Inspector /></aside>
      </div>
      <Timeline />
      {exp && <ExportDialog onClose={() => setExp(false)} />}
    </div>
  )
}
