import { useState, useRef, useCallback, useEffect } from 'react'
import Node from './Node'
import { getNodeHeight } from './Node'
import Connection, { TempConnection, getOutputPos, getInputPos } from './Connection'
import { extractNumeric } from '../useStore'

const SNAP_DIST = 35
let dropHandledAt = 0 // module-level: prevents DnD double-node

function findNearestInput(mx, my, nodes, excludeId) {
  let best = null, bestD = SNAP_DIST
  for (const n of nodes) {
    if (n.id === excludeId || n.nodeType === 'trigger') continue
    const p = getInputPos(n)
    const d = Math.sqrt((mx - p.x) ** 2 + (my - p.y) ** 2)
    if (d < bestD) { best = { nodeId: n.id, x: p.x, y: p.y }; bestD = d }
  }
  return best
}

function nodeInRect(node, r) {
  const nw = 260, nh = getNodeHeight(node)
  return node.x + nw > r.x && node.x < r.x + r.w && node.y + nh > r.y && node.y < r.y + r.h
}

export default function Canvas({ project, selectedNodeIds, dispatch, customTypes, allProjects }) {
  const ref = useRef(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [connecting, setConnecting] = useState(null)
  const [snapTarget, setSnapTarget] = useState(null)
  const [connectionPopup, setConnectionPopup] = useState(null)
  const [popupValue, setPopupValue] = useState('')
  const [delayUnit, setDelayUnit] = useState('days')
  const [selectionRect, setSelectionRect] = useState(null)
  const [editingNameId, setEditingNameId] = useState(null)
  const selRectRef = useRef(null)
  const popupRef = useRef(null)
  const popupCommitted = useRef(false)

  // Auto-edit name for newly created nodes
  const prevNodeCount = useRef(project?.nodes?.length || 0)
  useEffect(() => {
    const nodes = project?.nodes || []
    if (nodes.length > prevNodeCount.current && selectedNodeIds.length === 1) {
      const newNode = nodes.find(n => n.id === selectedNodeIds[0])
      if (newNode && (newNode.name === 'New Node' || newNode.name === 'Condition?' || newNode.name === 'Trigger')) {
        setEditingNameId(newNode.id)
      }
    }
    prevNodeCount.current = nodes.length
  }, [project?.nodes?.length, selectedNodeIds])

  useEffect(() => {
    if (connectionPopup?.mode !== 'choose' && popupRef.current) {
      popupRef.current.focus(); popupRef.current.select()
      popupCommitted.current = false
    }
  }, [connectionPopup?.mode])

  const handleCanvasMouseDown = useCallback((e) => {
    if (!e.target.closest('.connection-popup')) setConnectionPopup(null)
    if (editingNameId && !e.target.closest('.node-name-input')) setEditingNameId(null)

    if (e.button === 1) {
      e.preventDefault(); setIsPanning(true)
      const sx = e.clientX, sy = e.clientY, sp = { ...pan }
      const mv = ev => setPan({ x: sp.x + (ev.clientX - sx), y: sp.y + (ev.clientY - sy) })
      const up = () => { setIsPanning(false); window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up) }
      window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up)
      return
    }

    if (e.button === 0 && !e.target.closest('.node') && !e.target.closest('.connection-popup') && !e.target.closest('.connection-hitarea') && !e.target.closest('.connection-label-group')) {
      const rect = ref.current.getBoundingClientRect()
      const sx = (e.clientX - rect.left - pan.x) / zoom, sy = (e.clientY - rect.top - pan.y) / zoom
      let moved = false
      const mv = ev => {
        const mx = (ev.clientX - rect.left - pan.x) / zoom, my = (ev.clientY - rect.top - pan.y) / zoom
        if (!moved && (Math.abs(mx - sx) > 5 || Math.abs(my - sy) > 5)) moved = true
        if (moved) { const nr = { x: Math.min(sx, mx), y: Math.min(sy, my), w: Math.abs(mx - sx), h: Math.abs(my - sy) }; selRectRef.current = nr; setSelectionRect(nr) }
      }
      const up = () => {
        if (moved && selRectRef.current) {
          const ids = (project?.nodes || []).filter(n => nodeInRect(n, selRectRef.current)).map(n => n.id)
          dispatch({ type: ids.length ? 'SELECT_NODES' : 'DESELECT_NODE', nodeIds: ids })
        } else { dispatch({ type: 'DESELECT_NODE' }) }
        selRectRef.current = null; setSelectionRect(null)
        window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up)
      }
      window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up)
    }
  }, [pan, zoom, dispatch, project, editingNameId])

  const handleWheel = useCallback(e => {
    e.preventDefault()
    if (e.ctrlKey || e.metaKey) {
      const rect = ref.current.getBoundingClientRect()
      const mx = e.clientX - rect.left, my = e.clientY - rect.top
      const f = 1 - e.deltaY * 0.005, nz = Math.min(3, Math.max(0.15, zoom * f)), s = nz / zoom
      setPan(p => ({ x: mx - s * (mx - p.x), y: my - s * (my - p.y) })); setZoom(nz)
    } else { setPan(p => ({ x: p.x - e.deltaX, y: p.y - e.deltaY })) }
  }, [zoom])

  useEffect(() => { const el = ref.current; if (!el) return; el.addEventListener('wheel', handleWheel, { passive: false }); return () => el.removeEventListener('wheel', handleWheel) }, [handleWheel])
  useEffect(() => { const el = ref.current; if (!el) return; const p = e => { if (e.button === 1) e.preventDefault() }; el.addEventListener('mousedown', p); return () => el.removeEventListener('mousedown', p) }, [])

  // Block double-click node creation when popup or name editing is active
  const handleDoubleClick = useCallback(e => {
    if (e.target.closest('.node') || connectionPopup || editingNameId) return
    const rect = ref.current.getBoundingClientRect()
    dispatch({ type: 'ADD_NODE', x: (e.clientX - rect.left - pan.x) / zoom - 130, y: (e.clientY - rect.top - pan.y) / zoom - 40 })
  }, [pan, zoom, dispatch, connectionPopup, editingNameId])

  const handleNodeSelect = useCallback((nodeId, shift) => {
    if (shift) {
      dispatch({ type: 'SELECT_NODES', nodeIds: selectedNodeIds.includes(nodeId) ? selectedNodeIds.filter(id => id !== nodeId) : [...selectedNodeIds, nodeId] })
    } else { dispatch({ type: 'SELECT_NODE', nodeId }) }
  }, [dispatch, selectedNodeIds])

  const handleNodeMove = useCallback((nodeId, x, y, isStart, dx, dy) => {
    if (selectedNodeIds.length > 1 && selectedNodeIds.includes(nodeId)) {
      const nodes = project?.nodes || []
      const moves = selectedNodeIds.map(id => { const n = nodes.find(nd => nd.id === id); return n ? (id === nodeId ? { nodeId: id, x, y } : { nodeId: id, x: n.x + dx, y: n.y + dy }) : null }).filter(Boolean)
      dispatch({ type: 'MOVE_NODES', moves, isStart })
    } else { dispatch({ type: 'MOVE_NODE', nodeId, x, y, isStart }) }
  }, [dispatch, selectedNodeIds, project])

  const connectingRef = useRef(null)

  const handlePortDragStart = useCallback((nodeId, fromPort, e) => {
    const rect = ref.current.getBoundingClientRect()
    const nodes = project?.nodes || []
    const initial = { fromNodeId: nodeId, fromPort, mouseX: (e.clientX - rect.left - pan.x) / zoom, mouseY: (e.clientY - rect.top - pan.y) / zoom }
    setConnecting(initial)
    connectingRef.current = initial
    const pr = { ...pan }, zr = zoom
    const move = ev => {
      let cx = (ev.clientX - rect.left - pr.x) / zr, cy = (ev.clientY - rect.top - pr.y) / zr
      const snap = findNearestInput(cx, cy, nodes, nodeId)
      if (snap) { cx = snap.x; cy = snap.y; setSnapTarget(snap.nodeId) } else { setSnapTarget(null) }
      const updated = { ...connectingRef.current, mouseX: cx, mouseY: cy }
      connectingRef.current = updated
      setConnecting(updated)
    }
    const up = ev => {
      let cx = (ev.clientX - rect.left - pr.x) / zr, cy = (ev.clientY - rect.top - pr.y) / zr
      const snap = findNearestInput(cx, cy, nodes, nodeId)
      const prev = connectingRef.current
      connectingRef.current = null
      setConnecting(null)
      setSnapTarget(null)
      if (prev) {
        if (snap) { dispatch({ type: 'ADD_CONNECTION', fromNodeId: prev.fromNodeId, toNodeId: snap.nodeId, fromPort: prev.fromPort }) }
        else { dispatch({ type: 'ADD_NODE_AND_CONNECT', fromNodeId: prev.fromNodeId, fromPort: prev.fromPort, x: cx - 130, y: cy - 40 }) }
      }
      window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up)
    }
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up)
  }, [pan, zoom, dispatch, project])

  // Connection popup
  const handleClickConnection = useCallback((conn, wx, wy) => {
    const rect = ref.current.getBoundingClientRect()
    const nodes = project?.nodes || []
    setConnectionPopup({
      connection: conn, screenX: wx * zoom + pan.x + rect.left, screenY: wy * zoom + pan.y + rect.top, mode: 'choose',
      fromNode: nodes.find(n => n.id === conn.fromNodeId), toNode: nodes.find(n => n.id === conn.toNodeId),
    })
  }, [zoom, pan, project])

  const handleChoice = useCallback(choice => {
    if (!connectionPopup) return
    const { connection } = connectionPopup
    popupCommitted.current = false
    if (choice === 'cvr') { setConnectionPopup(p => ({ ...p, mode: 'cvr' })); setPopupValue(connection.cvr || '') }
    else if (choice === 'delay') { setConnectionPopup(p => ({ ...p, mode: 'delay' })); setPopupValue(connection.delay ? connection.delay.split(' ')[0] : ''); setDelayUnit(connection.delay ? connection.delay.split(' ').slice(1).join(' ') || 'days' : 'days') }
    else { setConnectionPopup(p => ({ ...p, mode: 'custom' })); setPopupValue(connection.label || '') }
  }, [connectionPopup])

  const commitPopup = useCallback(() => {
    if (!connectionPopup || popupCommitted.current) return
    popupCommitted.current = true
    const { connection, mode, fromNode, toNode } = connectionPopup
    if (mode === 'cvr') {
      const cvrNum = parseFloat(popupValue)
      dispatch({ type: 'UPDATE_CONNECTION', connectionId: connection.id, updates: { cvr: popupValue } })
      if (cvrNum && fromNode && toNode) {
        const vm = fromNode.metrics?.find(m => m.label.toLowerCase().includes('volume'))
        const srcVal = extractNumeric(vm?.value)
        if (srcVal) {
          const suffix = (vm.value || '').replace(/[\d,.]+/, '').trim()
          const targetVal = `${Math.round(srcVal * cvrNum / 100)}${suffix}`
          const metrics = [...(toNode.metrics || [])]
          const vi = metrics.findIndex(m => m.label.toLowerCase().includes('volume'))
          if (vi >= 0) metrics[vi] = { ...metrics[vi], value: targetVal }
          else if (metrics.length < 4) metrics.push({ label: 'Volume', value: targetVal })
          dispatch({ type: 'UPDATE_NODE', nodeId: toNode.id, updates: { metrics } })
        }
      }
    } else if (mode === 'delay') {
      dispatch({ type: 'UPDATE_CONNECTION', connectionId: connection.id, updates: { delay: popupValue ? `${popupValue} ${delayUnit}` : '' } })
    } else {
      dispatch({ type: 'UPDATE_CONNECTION', connectionId: connection.id, updates: { label: popupValue } })
    }
    setConnectionPopup(null)
  }, [connectionPopup, popupValue, delayUnit, dispatch])

  const handleDeleteConnection = useCallback(id => dispatch({ type: 'DELETE_CONNECTION', connectionId: id }), [dispatch])

  const handleDoubleClickProject = useCallback(pid => dispatch({ type: 'ENTER_PROJECT_NODE', projectId: pid }), [dispatch])

  // DnD from panel -- uses module-level timestamp to prevent double-add
  const handleDragOver = useCallback(e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }, [])
  const handleDrop = useCallback(e => {
    e.preventDefault()
    dropHandledAt = Date.now()
    try {
      const data = JSON.parse(e.dataTransfer.getData('application/workflow-node'))
      const rect = ref.current.getBoundingClientRect()
      dispatch({ type: 'ADD_NODE', x: (e.clientX - rect.left - pan.x) / zoom - 130, y: (e.clientY - rect.top - pan.y) / zoom - 40, ...data })
    } catch {}
  }, [pan, zoom, dispatch])

  // Delete key
  useEffect(() => {
    const h = e => {
      if (e.key === 'Delete' && selectedNodeIds.length > 0 && !connectionPopup && !editingNameId) {
        const t = document.activeElement?.tagName
        if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return
        if (selectedNodeIds.length === 1) dispatch({ type: 'DELETE_NODE', nodeId: selectedNodeIds[0] })
        else dispatch({ type: 'DELETE_NODES', nodeIds: selectedNodeIds })
      }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [selectedNodeIds, connectionPopup, editingNameId, dispatch])

  if (!project) return null
  const { nodes, connections } = project
  const connectingFromNode = connecting ? nodes.find(n => n.id === connecting.fromNodeId) : null

  return (
    <div ref={ref} className={`canvas-container${isPanning ? ' panning' : ''}`}
      onMouseDown={handleCanvasMouseDown} onDoubleClick={handleDoubleClick}
      onDragOver={handleDragOver} onDrop={handleDrop}>
      <div className="canvas-bg" style={{ backgroundPosition: `${pan.x % (24 * zoom)}px ${pan.y % (24 * zoom)}px`, backgroundSize: `${24 * zoom}px ${24 * zoom}px` }} />
      <div className="canvas-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
        <svg className="canvas-svg" width="1" height="1">
          {connections.map(c => {
            const fn = nodes.find(n => n.id === c.fromNodeId), tn = nodes.find(n => n.id === c.toNodeId)
            return fn && tn ? <Connection key={c.id} connection={c} fromNode={fn} toNode={tn} onClickConnection={handleClickConnection} onDeleteConnection={handleDeleteConnection} /> : null
          })}
          {connecting && connectingFromNode && <TempConnection fromNode={connectingFromNode} fromPort={connecting.fromPort} mouseX={connecting.mouseX} mouseY={connecting.mouseY} />}
        </svg>
        <div className="canvas-nodes">
          {nodes.map(n => (
            <Node key={n.id} node={n} selected={selectedNodeIds.includes(n.id)} zoom={zoom}
              customTypes={customTypes} allProjects={allProjects} snapTargetId={snapTarget}
              editingNameId={editingNameId}
              onSelect={handleNodeSelect} onMove={handleNodeMove}
              onPortDragStart={handlePortDragStart}
              onDoubleClickProject={handleDoubleClickProject}
              onRenameNode={setEditingNameId} onStopEditing={() => setEditingNameId(null)}
              dispatch={dispatch} />
          ))}
        </div>
        {selectionRect && <div className="selection-rect" style={{ left: selectionRect.x, top: selectionRect.y, width: selectionRect.w, height: selectionRect.h }} />}
      </div>

      {nodes.length === 0 && <div className="canvas-hint">Double-click to add a node<br/>or press N to open the panel</div>}

      <div className="canvas-toolbar">
        <button onClick={() => setZoom(z => Math.min(3, z * 1.2))}>+</button>
        <span className="zoom-level">{Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom(z => Math.max(0.15, z / 1.2))}>{'\u2212'}</button>
        <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }} style={{ fontSize: 12 }}>{'\u2299'}</button>
      </div>

      {connectionPopup && (
        <div className="connection-popup" style={{ left: connectionPopup.screenX - 80, top: connectionPopup.screenY - 18 }} onMouseDown={e => e.stopPropagation()}>
          {connectionPopup.mode === 'choose' && <>
            <button onClick={() => handleChoice('cvr')}>CVR{connectionPopup.connection.cvr ? ' \u2713' : ''}</button>
            <button onClick={() => handleChoice('delay')}>Delay{connectionPopup.connection.delay ? ' \u2713' : ''}</button>
            <button onClick={() => handleChoice('custom')}>Custom{connectionPopup.connection.label ? ' \u2713' : ''}</button>
          </>}
          {connectionPopup.mode === 'cvr' && (
            <div className="connection-popup-input">
              <input ref={popupRef} type="number" value={popupValue} placeholder="e.g. 60" style={{ width: 70 }}
                onChange={e => setPopupValue(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') commitPopup(); if (e.key === 'Escape') setConnectionPopup(null) }}
                onBlur={commitPopup} />
              <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>%</span>
            </div>
          )}
          {connectionPopup.mode === 'delay' && (
            <div className="connection-popup-input">
              <input ref={popupRef} type="number" value={popupValue} placeholder="0" style={{ width: 50 }}
                onChange={e => setPopupValue(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') commitPopup(); if (e.key === 'Escape') setConnectionPopup(null) }}
                onBlur={commitPopup} />
              <select value={delayUnit} onChange={e => setDelayUnit(e.target.value)}
                onBlur={commitPopup}>
                <option value="min">min</option><option value="hours">hours</option>
                <option value="days">days</option><option value="weeks">weeks</option>
                <option value="months">months</option>
              </select>
            </div>
          )}
          {connectionPopup.mode === 'custom' && (
            <div className="connection-popup-input">
              <input ref={popupRef} value={popupValue} placeholder="Label..."
                onChange={e => setPopupValue(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') commitPopup(); if (e.key === 'Escape') setConnectionPopup(null) }}
                onBlur={commitPopup} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// Exported for EditPanel to check before adding via click
export { dropHandledAt }
