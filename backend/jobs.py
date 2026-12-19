"""极简后台任务：线程执行，前端轮询进度。

任务记录会写到 projects/_jobs.json：后端重启后，之前还在跑的任务会被标成「已中断」，
前端能拿到明确的失败状态，而不是一直转圈。
"""
import json
import threading
import time
import traceback
import uuid

from config import PROJECTS_DIR

JOBS: dict[str, dict] = {}
_lock = threading.Lock()
_FILE = PROJECTS_DIR / "_jobs.json"
_KEEP = 24 * 3600          # 结束超过一天的记录不再保留
INTERRUPTED = "后端重启，任务被中断，请重新执行"
_last_write = 0.0


def _persist(force=True):
    """把任务表写盘（原子替换）。进度更新时节流，状态变化时立即写。"""
    global _last_write
    now = time.time()
    if not force and now - _last_write < 2:
        return
    with _lock:
        _last_write = now
        data = [dict(j, log=j["log"][-30:]) for j in JOBS.values()
                if j["status"] == "running" or now - (j["endedAt"] or now) < _KEEP]
        try:
            tmp = _FILE.with_suffix(".tmp")
            tmp.write_text(json.dumps(data, ensure_ascii=False, default=str), encoding="utf-8")
            tmp.replace(_FILE)
        except OSError:
            pass


def _restore():
    """启动时读回任务表；上次没跑完的一律算中断。"""
    try:
        data = json.loads(_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return
    now = time.time()
    for j in data:
        if not isinstance(j, dict) or "id" not in j:
            continue
        if j.get("status") == "running":
            j.update(status="error", error=INTERRUPTED, endedAt=now, message="已中断")
            j.setdefault("log", []).append(f"{time.strftime('%H:%M:%S')} {INTERRUPTED}")
        if now - (j.get("endedAt") or now) < _KEEP:
            JOBS[j["id"]] = j
    _persist()


class Job:
    def __init__(self, d):
        self.d = d

    def progress(self, p: float, msg: str = None):
        self.d["progress"] = max(0.0, min(1.0, p))
        if msg is not None:
            self.d["message"] = msg
            self.d["log"].append(f"{time.strftime('%H:%M:%S')} {msg}")
            del self.d["log"][:-200]
        _persist(force=False)

    def log(self, msg):
        self.progress(self.d["progress"], msg)

    @property
    def cancelled(self):
        return self.d["status"] == "cancelled"


def start(kind: str, project_id: str, fn, *args, **kw) -> dict:
    jid = uuid.uuid4().hex[:10]
    d = {"id": jid, "kind": kind, "projectId": project_id, "status": "running", "progress": 0.0,
         "message": "排队中", "log": [], "error": None, "result": None, "startedAt": time.time(), "endedAt": None}
    with _lock:
        JOBS[jid] = d
    job = Job(d)
    _persist()

    def run():
        try:
            d["result"] = fn(job, *args, **kw)
            if d["status"] == "running":
                d["status"] = "done"
                d["progress"] = 1.0
        except Exception as e:  # noqa
            traceback.print_exc()
            d["status"] = "error"
            d["error"] = str(e) or e.__class__.__name__
            d["log"].append(traceback.format_exc()[-1500:])
        d["endedAt"] = time.time()
        _persist()

    threading.Thread(target=run, daemon=True, name=f"job-{kind}-{jid}").start()
    return d


def get(jid):
    return JOBS.get(jid)


def for_project(pid):
    return [j for j in JOBS.values() if j["projectId"] == pid and (j["status"] == "running" or time.time() - (j["endedAt"] or 0) < 600)]


def running(pid, kind):
    return next((j for j in JOBS.values() if j["projectId"] == pid and j["kind"] == kind and j["status"] == "running"), None)


def cancel(jid):
    j = JOBS.get(jid)
    if j and j["status"] == "running":
        j["status"] = "cancelled"
        j["message"] = "已取消"
        _persist()
    return j


_restore()
