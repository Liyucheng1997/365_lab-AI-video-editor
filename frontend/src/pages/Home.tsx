import { Clapperboard, Film, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, fmt } from '../api'
import { ICO, ThemeToggle } from '../components/ui'
import { useStore } from '../store'

const RATIOS = [
  { name: '竖屏 9:16', w: 1080, h: 1920, hint: '抖音 / 视频号 / 手机' },
  { name: '横屏 16:9', w: 1920, h: 1080, hint: '电脑 / 电视 / B 站' },
  { name: '方形 1:1', w: 1080, h: 1080, hint: '朋友圈 / 小红书' },
  { name: '竖屏 3:4', w: 1080, h: 1440, hint: '小红书' },
]

const day = (ts: number) => {
  const d = new Date(ts * 1000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function Home() {
  const [list, setList] = useState<any[] | null>(null)
  const [name, setName] = useState('')
  const [ratio, setRatio] = useState(0)
  const [err, setErr] = useState('')
  const [trash, setTrash] = useState<any[]>([])
  const [showTrash, setShowTrash] = useState(false)
  const load = () => {
    api.projects().then(setList).catch(e => setErr(e.message))
    api.trash().then(setTrash).catch(() => {})
  }
  useEffect(() => { load() }, [])
  const create = async () => {
    const r = RATIOS[ratio]
    try {
      const p = await api.create(name.trim() || '未命名项目', r.w, r.h)
      location.hash = `#/p/${p.id}`
    } catch (e: any) { setErr(e.message) }
  }
  const del = async (p: any) => {
    const ok = await useStore.getState().ask(`删除项目「${p.name}」？`, { msg: '项目会移到回收站，之后可以在首页的「回收站」里恢复。', ok: '删除', danger: true })
    if (!ok) return
    await api.remove(p.id)
    load()
  }
  return (
    <div className="home-page">
      <header className="titlebar">
        <div className="logo-mark"><Clapperboard size={17} strokeWidth={1.9} /></div>
        <div className="brand"><b>AI 剪辑</b><span>本地 AI 视频剪辑</span></div>
        <div className="grow" />
        <ThemeToggle />
      </header>
      <div className="home-body">
        <div className="hero">
          <p className="hello">把素材交给 AI</p>
          <h1>看素材、写脚本，<em>剪</em>出一条成片</h1>
          <p className="lead">导入素材 → AI 分析 → 生成剪辑脚本 → 自动剪辑 → 时间线精修 → 导出</p>
        </div>
        <div className="card-lg new-card">
          <h2>新建项目</h2>
          <div className="new-row">
            <input value={name} placeholder="项目名称，例如：工厂宣传片" onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && create()} />
            <button className="primary" onClick={create}>开始创作</button>
          </div>
          <div className="ratios">
            {RATIOS.map((r, i) => (
              <button key={i} className={'ratio' + (i === ratio ? ' on' : '')} onClick={() => setRatio(i)}>
                <span className="shape" style={{ width: r.w / r.h > 1 ? 44 : 44 * r.w / r.h, height: r.w / r.h > 1 ? 44 * r.h / r.w : 44 }} />
                <b>{r.name}</b><span className="muted small">{r.hint}</span>
              </button>
            ))}
          </div>
          {err && <div className="err small" style={{ marginTop: 10 }}>{err}</div>}
        </div>
        <div className="sect-head">
          <div>
            <div className="label">Projects</div>
            <h2>我的项目</h2>
          </div>
          <button className="sm" onClick={() => setShowTrash(true)}><Trash2 size={13} strokeWidth={1.75} />回收站{trash.length > 0 && <span className="tabular">{trash.length}</span>}</button>
        </div>
        {list === null ? <div className="empty">加载中…</div> : !list.length ? (
          <div className="empty"><Film size={34} strokeWidth={1.4} />还没有项目，先在上面新建一个</div>
        ) : (
          <div className="proj-grid">
            {list.map(p => (
              <a key={p.id} className="proj-card" href={`#/p/${p.id}`}>
                <div className="pthumb">
                  {p.thumb ? <img src={`/api/projects/${p.id}/files/${p.thumb}`} /> : <Film size={30} strokeWidth={1.4} />}
                  {p.duration > 0 && <span className="dur">{fmt(p.duration, false)}</span>}
                </div>
                <b>{p.name}</b>
                <span className="muted small tabular">{p.settings?.width}×{p.settings?.height} · {p.assetCount} 个素材</span>
                <span className="muted small tabular">{day(p.updatedAt)}</span>
                <button className="del" title="删除项目" onClick={e => { e.preventDefault(); del(p) }}><X {...ICO} size={14} /></button>
              </a>
            ))}
          </div>
        )}
      </div>
      {showTrash && <TrashDialog list={trash} onChange={load} onClose={() => setShowTrash(false)} />}
    </div>
  )
}

function TrashDialog({ list, onChange, onClose }: { list: any[]; onChange: () => void; onClose: () => void }) {
  const st = useStore.getState()
  const restore = async (p: any) => {
    try { await api.trashRestore(p.key); st.notify(`已恢复「${p.name}」`); onChange() } catch (e: any) { st.notify(e.message, 'error') }
  }
  const purge = async (p: any) => {
    const ok = await st.ask(`彻底删除「${p.name}」？`, {
      msg: '项目文件夹会从磁盘上移除，包括上传到项目里的素材、配音和已导出的成片，无法恢复。从素材库引用的原始文件不受影响。',
      ok: '彻底删除', danger: true,
    })
    if (!ok) return
    try { await api.trashPurge(p.key); onChange() } catch (e: any) { st.notify(e.message, 'error') }
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ width: 'min(640px, 94vw)' }} onClick={e => e.stopPropagation()}>
        <div className="modal-head"><b>回收站</b><button className="modal-x" onClick={onClose}><X {...ICO} /></button></div>
        <div className="modal-body">
          {!list.length ? <div className="empty"><Trash2 size={34} strokeWidth={1.4} />回收站是空的</div> : list.map(p => (
            <div key={p.key} className="trash-row">
              {p.thumb ? <img className="trash-thumb" src={`/api/trash/${p.key}/thumb`} /> : <div className="trash-thumb"><Film size={18} strokeWidth={1.4} /></div>}
              <div className="grow">
                <div className="name">{p.name}</div>
                <div className="muted small tabular">删除于 {day(p.deletedAt)} · {p.assetCount} 个素材 · {(p.size / 1048576).toFixed(1)} MB</div>
              </div>
              <button className="sm" onClick={() => restore(p)}>恢复</button>
              <button className="sm danger" onClick={() => purge(p)}>彻底删除</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
