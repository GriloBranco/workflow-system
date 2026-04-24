import { useCallback, useState, useRef, useEffect } from 'react'
import { getTypeConfig, getMetricIcon, formatMetricValue } from '../useStore'

export default function Node({
  node, selected, zoom, customTypes, allProjects, snapTargetId, editingNameId,
  onSelect, onMove, onPortDragStart, onDoubleClickProject, onRenameNode, onStopEditing, dispatch,
}) {
  const [localName, setLocalName] = useState(node.name)
  const nameRef = useRef(null)
  const isEditingName = editingNameId === node.id

  useEffect(() => { setLocalName(node.name) }, [node.name])
  useEffect(() => {
    if (isEditingName && nameRef.current) {
      nameRef.current.focus()
      nameRef.current.select()
    }
  }, [isEditingName])

  const commitName = useCallback(() => {
    if (localName.trim() && localName !== node.name) {
      dispatch({ type: 'UPDATE_NODE', nodeId: node.id, updates: { name: localName.trim() } })
    } else {
      setLocalName(node.name)
    }
    onStopEditing()
  }, [localName, node.name, node.id, dispatch, onStopEditing])

  const handleMouseDown = useCallback((e) => {
    if (e.target.closest('.node-port') || e.target.closest('.node-name-input')) return
    if (e.button !== 0) return
    e.stopPropagation()
    onSelect(node.id, e.shiftKey)

    const startX = e.clientX, startY = e.clientY
    const startNodeX = node.x, startNodeY = node.y
    let isFirst = true

    const el = e.currentTarget
    el.classList.add('dragging')
    document.body.style.cursor = 'grabbing'

    const handleMove = (ev) => {
      const dx = (ev.clientX - startX) / zoom, dy = (ev.clientY - startY) / zoom
      onMove(node.id, startNodeX + dx, startNodeY + dy, isFirst, dx, dy)
      isFirst = false
    }
    const handleUp = () => {
      el.classList.remove('dragging')
      document.body.style.cursor = ''
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
    }
    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
  }, [node.id, node.x, node.y, zoom, onSelect, onMove])

  const handleDoubleClick = useCallback((e) => {
    e.stopPropagation()
    if (node.nodeType === 'project' && node.projectId && onDoubleClickProject) {
      onDoubleClickProject(node.projectId)
      return
    }
    // Start inline name editing
    onRenameNode(node.id)
  }, [node, onDoubleClickProject, onRenameNode])

  const handlePortDown = useCallback((port) => (e) => {
    e.stopPropagation(); e.preventDefault()
    onPortDragStart(node.id, port, e)
  }, [node.id, onPortDragStart])

  const isSnap = snapTargetId === node.id
  const tc = getTypeConfig(node.nodeType, customTypes)
  const isIF = node.nodeType === 'decision'
  const isTrigger = node.nodeType === 'trigger'
  const isProject = node.nodeType === 'project'
  const refProject = isProject && node.projectId ? allProjects?.find(p => p.id === node.projectId) : null

  return (
    <div
      className={`node node-${node.nodeType || 'step'}${selected ? ' selected' : ''}`}
      style={{ left: node.x, top: node.y }}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
    >
      <div className="node-header">
        <span className="node-type-icon" style={{ color: tc.color }}>{tc.icon}</span>
        {isEditingName ? (
          <input
            ref={nameRef}
            className="node-name-input"
            value={localName}
            onChange={e => setLocalName(e.target.value)}
            onBlur={commitName}
            onKeyDown={e => { if (e.key === 'Enter') commitName(); if (e.key === 'Escape') { setLocalName(node.name); onStopEditing() } }}
            onMouseDown={e => e.stopPropagation()}
            onClick={e => e.stopPropagation()}
          />
        ) : (
          <div className="node-name">{isProject && refProject ? refProject.name : node.name}</div>
        )}
      </div>

      {node.description && <div className="node-description">{node.description}</div>}

      {isProject && refProject && (
        <div className="node-project-link">{refProject.nodes.length} nodes {'\u00B7'} Double-click to enter</div>
      )}

      {node.metrics?.length > 0 && (
        <div className="node-metrics">
          {node.metrics.map((m, i) => (
            <div key={i} className="node-metric">
              <span className="node-metric-icon">{getMetricIcon(m.label)}</span>
              <span className="node-metric-label">{m.label}</span>
              <span className="node-metric-value">{formatMetricValue(m.label, m.value)}</span>
            </div>
          ))}
        </div>
      )}

      {node.tool && (
        <div className="node-tool">
          <span>{'\u2699'}</span>
          <span className="node-tool-name">{node.tool}</span>
        </div>
      )}

      {isIF && (
        <div className="node-if-outputs">
          <div className="node-if-row yes">Yes</div>
          <div className="node-if-row no">No</div>
        </div>
      )}

      <div className="node-bottom-pad" />

      {!isTrigger && (
        <div className={`node-port port-input${isSnap ? ' port-active' : ''}`} />
      )}

      {isIF ? (
        <>
          <div className="node-port port-yes" onMouseDown={handlePortDown('yes')} />
          <div className="node-port port-no" onMouseDown={handlePortDown('no')} />
        </>
      ) : (
        <div className="node-port port-output" onMouseDown={handlePortDown('output')} />
      )}
    </div>
  )
}

export function getNodeHeight(node) {
  let h = 14 + 24
  if (node.description) h += 22
  if (node.nodeType === 'project') h += 24
  if (node.metrics?.length > 0) h += 8 + node.metrics.length * 22
  if (node.tool) h += 28
  if (node.nodeType === 'decision') h += 50
  h += 14
  return Math.max(h, 64)
}
