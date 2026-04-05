import { useState } from 'react'
import { useStore } from './useStore'
import Sidebar from './components/Sidebar'
import Canvas from './components/Canvas'
import EditPanel from './components/EditPanel'

export default function App() {
  const { state, dispatch, activeProject, selectedNode } = useStore()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  return (
    <div className="app-layout">
      <Sidebar
        projects={state.projects}
        activeProjectId={state.activeProjectId}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((c) => !c)}
        dispatch={dispatch}
      />
      <Canvas
        project={activeProject}
        selectedNodeId={state.selectedNodeId}
        dispatch={dispatch}
      />
      {selectedNode && <EditPanel node={selectedNode} dispatch={dispatch} />}
    </div>
  )
}
