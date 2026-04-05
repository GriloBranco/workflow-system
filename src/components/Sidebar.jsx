import { useState, useRef, useEffect, useCallback } from 'react'

export default function Sidebar({
  projects,
  activeProjectId,
  collapsed,
  onToggle,
  dispatch,
}) {
  const [contextMenu, setContextMenu] = useState(null)
  const [renamingId, setRenamingId] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const renameRef = useRef(null)

  useEffect(() => {
    if (renamingId && renameRef.current) {
      renameRef.current.focus()
      renameRef.current.select()
    }
  }, [renamingId])

  useEffect(() => {
    const close = () => setContextMenu(null)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [])

  const handleContextMenu = useCallback((e, project) => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({ x: e.clientX, y: e.clientY, project })
  }, [])

  const startRename = useCallback((project) => {
    setRenamingId(project.id)
    setRenameValue(project.name)
    setContextMenu(null)
  }, [])

  const commitRename = useCallback(() => {
    if (renamingId && renameValue.trim()) {
      dispatch({ type: 'RENAME_PROJECT', id: renamingId, name: renameValue.trim() })
    }
    setRenamingId(null)
  }, [renamingId, renameValue, dispatch])

  return (
    <div className={`sidebar${collapsed ? ' collapsed' : ''}`}>
      <div className="sidebar-header">
        {!collapsed && <h1>FlowStack</h1>}
        <button className="sidebar-toggle" onClick={onToggle}>
          {collapsed ? '\u25B6' : '\u25C0'}
        </button>
      </div>

      {!collapsed && (
        <>
          <div className="sidebar-actions">
            <button
              className="btn-new-project"
              onClick={() => dispatch({ type: 'CREATE_PROJECT' })}
            >
              + New Project
            </button>
          </div>

          <div className="sidebar-list">
            {projects.map((project) => (
              <div
                key={project.id}
                className={`project-item${project.id === activeProjectId ? ' active' : ''}`}
                onClick={() => dispatch({ type: 'SELECT_PROJECT', id: project.id })}
                onContextMenu={(e) => handleContextMenu(e, project)}
              >
                <div
                  className="project-dot"
                  style={{ background: project.color }}
                />
                <div className="project-info">
                  {renamingId === project.id ? (
                    <input
                      ref={renameRef}
                      className="rename-input"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename()
                        if (e.key === 'Escape') setRenamingId(null)
                      }}
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <>
                      <div className="project-name">{project.name}</div>
                      <div className="project-count">
                        {project.nodes.length} node{project.nodes.length !== 1 ? 's' : ''}
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {contextMenu && (
        <div
          className="project-context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <button onClick={() => startRename(contextMenu.project)}>
            Rename
          </button>
          <button
            className="danger"
            onClick={() => {
              dispatch({ type: 'DELETE_PROJECT', id: contextMenu.project.id })
              setContextMenu(null)
            }}
          >
            Delete
          </button>
        </div>
      )}
    </div>
  )
}
