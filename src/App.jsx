import { useState, useEffect, useCallback, useRef } from 'react'
import { useStore, exportProjectAsMarkdown } from './useStore'
import Sidebar from './components/Sidebar'
import Canvas from './components/Canvas'
import EditPanel from './components/EditPanel'

export default function App() {
  const { state, dispatch, activeProject, selectedNode } = useStore()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsRef = useRef(null)

  const showToast = useCallback(msg => { setToast(msg); setTimeout(() => setToast(null), 2000) }, [])

  // Open panel on single selection
  useEffect(() => {
    if (state.selectedNodeIds.length === 1) setPanelOpen(true)
  }, [state.selectedNodeIds])

  // Close panel → deselect
  const handleClosePanel = useCallback(() => {
    setPanelOpen(false)
    dispatch({ type: 'DESELECT_NODE' })
  }, [dispatch])

  useEffect(() => {
    const h = e => {
      const tag = e.target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey && !e.altKey) { setPanelOpen(p => !p); return }
      if (e.key === 'Escape') { setPanelOpen(false); dispatch({ type: 'DESELECT_NODE' }); setSettingsOpen(false); return }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); dispatch({ type: 'UNDO' }); return }
      if ((e.ctrlKey || e.metaKey) && ((e.key === 'z' && e.shiftKey) || e.key === 'y')) { e.preventDefault(); dispatch({ type: 'REDO' }); return }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [dispatch])

  useEffect(() => {
    if (!settingsOpen) return
    const h = e => { if (settingsRef.current && !settingsRef.current.contains(e.target)) setSettingsOpen(false) }
    window.addEventListener('mousedown', h); return () => window.removeEventListener('mousedown', h)
  }, [settingsOpen])

  const handleDragStartFromPanel = useCallback((e, nodeType, model) => {
    const data = { nodeType }
    if (model && typeof model === 'object' && model.name) {
      data.name = model.name; data.description = model.description; data.metrics = model.metrics; data.tool = model.tool; data.projectId = model.projectId
    }
    e.dataTransfer.setData('application/workflow-node', JSON.stringify(data))
    e.dataTransfer.effectAllowed = 'copy'
  }, [])

  const handleExportMD = useCallback(() => {
    const md = exportProjectAsMarkdown(activeProject, state.projects)
    const blob = new Blob([md], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `${activeProject?.name || 'workflow'}.md`; a.click()
    URL.revokeObjectURL(url); setSettingsOpen(false); showToast('Exported as Markdown')
  }, [activeProject, state.projects, showToast])

  return (
    <div className="app-layout">
      <Sidebar projects={state.projects} activeProjectId={state.activeProjectId}
        collapsed={sidebarCollapsed} navigationStack={state.navigationStack}
        onToggle={() => setSidebarCollapsed(c => !c)} dispatch={dispatch}
        onSettings={() => setSettingsOpen(p => !p)} />
      <Canvas project={activeProject} selectedNodeIds={state.selectedNodeIds}
        dispatch={dispatch} customTypes={state.customNodeTypes} allProjects={state.projects} />
      <div className={`edit-panel-wrapper${panelOpen ? ' open' : ''}`}>
        <EditPanel node={selectedNode} dispatch={dispatch}
          nodeModels={state.nodeModels} customTypes={state.customNodeTypes}
          usedTools={state.usedTools} allProjects={state.projects}
          activeProjectId={state.activeProjectId}
          onClose={handleClosePanel} onDragStartFromPanel={handleDragStartFromPanel} onToast={showToast} />
      </div>

      {settingsOpen && (
        <div ref={settingsRef} className="settings-popover" style={{ bottom: 50, left: sidebarCollapsed ? 56 : 16 }}>
          <button onClick={handleExportMD}><span>{'\u2193'}</span> Export as Markdown</button>
          <button onClick={() => { setSettingsOpen(false); window.print() }}><span>{'\u2399'}</span> Export as PDF</button>
          <div className="sep" />
          <button onClick={() => { setSettingsOpen(false); showToast('Ctrl+Z undo \u00B7 Ctrl+Shift+Z redo \u00B7 N panel \u00B7 Del delete') }}>
            <span>{'\u2328'}</span> Keyboard shortcuts
          </button>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
