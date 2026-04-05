import { useState, useRef, useCallback, useEffect } from 'react'
import Node from './Node'
import Connection, { TempConnection } from './Connection'

export default function Canvas({ project, selectedNodeId, dispatch }) {
  const containerRef = useRef(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [connecting, setConnecting] = useState(null) // { fromNodeId, mouseX, mouseY }
  const [editingLabel, setEditingLabel] = useState(null) // { connection, x, y }
  const [labelValue, setLabelValue] = useState('')
  const labelInputRef = useRef(null)

  // Pan handling
  const isPanning = useRef(false)
  const panStart = useRef({ x: 0, y: 0 })
  const panStartOffset = useRef({ x: 0, y: 0 })

  const handleCanvasMouseDown = useCallback(
    (e) => {
      // Only start pan on left click on the canvas background
      if (e.button !== 0) return
      if (e.target.closest('.node') || e.target.closest('.connection-label-group')) return

      // Deselect node
      dispatch({ type: 'DESELECT_NODE' })

      isPanning.current = true
      panStart.current = { x: e.clientX, y: e.clientY }
      panStartOffset.current = { ...pan }

      const handleMove = (ev) => {
        if (!isPanning.current) return
        setPan({
          x: panStartOffset.current.x + (ev.clientX - panStart.current.x),
          y: panStartOffset.current.y + (ev.clientY - panStart.current.y),
        })
      }

      const handleUp = () => {
        isPanning.current = false
        window.removeEventListener('mousemove', handleMove)
        window.removeEventListener('mouseup', handleUp)
      }

      window.addEventListener('mousemove', handleMove)
      window.addEventListener('mouseup', handleUp)
    },
    [pan, dispatch]
  )

  // Zoom handling
  const handleWheel = useCallback(
    (e) => {
      e.preventDefault()
      const rect = containerRef.current.getBoundingClientRect()
      const mouseX = e.clientX - rect.left
      const mouseY = e.clientY - rect.top

      const delta = e.deltaY > 0 ? 0.9 : 1.1
      const newZoom = Math.min(3, Math.max(0.15, zoom * delta))

      // Zoom towards cursor
      const scale = newZoom / zoom
      setPan((prev) => ({
        x: mouseX - scale * (mouseX - prev.x),
        y: mouseY - scale * (mouseY - prev.y),
      }))
      setZoom(newZoom)
    },
    [zoom]
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [handleWheel])

  // Double-click to add node
  const handleDoubleClick = useCallback(
    (e) => {
      if (e.target.closest('.node')) return
      const rect = containerRef.current.getBoundingClientRect()
      const x = (e.clientX - rect.left - pan.x) / zoom
      const y = (e.clientY - rect.top - pan.y) / zoom
      dispatch({ type: 'ADD_NODE', x, y })
    },
    [pan, zoom, dispatch]
  )

  // Connection dragging
  const handlePortDragStart = useCallback(
    (nodeId, portType, e) => {
      const rect = containerRef.current.getBoundingClientRect()
      const mouseX = (e.clientX - rect.left - pan.x) / zoom
      const mouseY = (e.clientY - rect.top - pan.y) / zoom

      setConnecting({ fromNodeId: nodeId, mouseX, mouseY })

      const handleMove = (ev) => {
        const mx = (ev.clientX - rect.left - pan.x) / zoom
        const my = (ev.clientY - rect.top - pan.y) / zoom
        setConnecting((prev) => (prev ? { ...prev, mouseX: mx, mouseY: my } : null))
      }

      const handleUp = () => {
        setConnecting(null)
        window.removeEventListener('mousemove', handleMove)
        window.removeEventListener('mouseup', handleUp)
      }

      window.addEventListener('mousemove', handleMove)
      window.addEventListener('mouseup', handleUp)
    },
    [pan, zoom]
  )

  const handlePortDragEnd = useCallback(
    (nodeId) => {
      if (connecting && connecting.fromNodeId !== nodeId) {
        dispatch({
          type: 'ADD_CONNECTION',
          fromNodeId: connecting.fromNodeId,
          toNodeId: nodeId,
        })
      }
      setConnecting(null)
    },
    [connecting, dispatch]
  )

  const handleNodeMove = useCallback(
    (nodeId, x, y) => {
      dispatch({ type: 'MOVE_NODE', nodeId, x, y })
    },
    [dispatch]
  )

  const handleNodeSelect = useCallback(
    (nodeId) => {
      dispatch({ type: 'SELECT_NODE', nodeId })
    },
    [dispatch]
  )

  // Connection label editing
  const handleClickConnectionLabel = useCallback(
    (connection, worldX, worldY) => {
      // Convert world coords to screen
      const rect = containerRef.current.getBoundingClientRect()
      const screenX = worldX * zoom + pan.x + rect.left
      const screenY = worldY * zoom + pan.y + rect.top
      setEditingLabel({ connection, x: screenX, y: screenY })
      setLabelValue(connection.label || '')
    },
    [zoom, pan]
  )

  const commitLabel = useCallback(() => {
    if (editingLabel) {
      dispatch({
        type: 'UPDATE_CONNECTION',
        connectionId: editingLabel.connection.id,
        updates: { label: labelValue },
      })
    }
    setEditingLabel(null)
  }, [editingLabel, labelValue, dispatch])

  useEffect(() => {
    if (editingLabel && labelInputRef.current) {
      labelInputRef.current.focus()
      labelInputRef.current.select()
    }
  }, [editingLabel])

  const handleDeleteConnection = useCallback(
    (connectionId) => {
      dispatch({ type: 'DELETE_CONNECTION', connectionId })
    },
    [dispatch]
  )

  // Keyboard: delete selected node
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Delete' && selectedNodeId && !editingLabel) {
        const active = document.activeElement
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return
        dispatch({ type: 'DELETE_NODE', nodeId: selectedNodeId })
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [selectedNodeId, editingLabel, dispatch])

  if (!project) return null

  const nodes = project.nodes
  const connections = project.connections

  const connectingFromNode = connecting
    ? nodes.find((n) => n.id === connecting.fromNodeId)
    : null

  return (
    <div
      ref={containerRef}
      className="canvas-container"
      onMouseDown={handleCanvasMouseDown}
      onDoubleClick={handleDoubleClick}
    >
      <div className="canvas-bg" style={{
        backgroundPosition: `${pan.x % (24 * zoom)}px ${pan.y % (24 * zoom)}px`,
        backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
      }} />

      <div
        className="canvas-world"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        {/* SVG connections layer */}
        <svg className="canvas-svg" width="1" height="1">
          {connections.map((conn) => {
            const fromNode = nodes.find((n) => n.id === conn.fromNodeId)
            const toNode = nodes.find((n) => n.id === conn.toNodeId)
            if (!fromNode || !toNode) return null
            return (
              <Connection
                key={conn.id}
                connection={conn}
                fromNode={fromNode}
                toNode={toNode}
                onClickLabel={handleClickConnectionLabel}
                onDeleteConnection={handleDeleteConnection}
              />
            )
          })}
          {connecting && connectingFromNode && (
            <TempConnection
              fromNode={connectingFromNode}
              mouseX={connecting.mouseX}
              mouseY={connecting.mouseY}
            />
          )}
        </svg>

        {/* Nodes layer */}
        <div className="canvas-nodes">
          {nodes.map((node) => (
            <Node
              key={node.id}
              node={node}
              selected={node.id === selectedNodeId}
              zoom={zoom}
              onSelect={handleNodeSelect}
              onMove={handleNodeMove}
              onPortDragStart={handlePortDragStart}
              onPortDragEnd={handlePortDragEnd}
              connectingFrom={connecting?.fromNodeId}
            />
          ))}
        </div>
      </div>

      {nodes.length === 0 && (
        <div className="canvas-hint">
          Double-click to add a node
        </div>
      )}

      {/* Bottom toolbar */}
      <div className="canvas-toolbar">
        <button onClick={() => setZoom((z) => Math.min(3, z * 1.2))} title="Zoom in">
          +
        </button>
        <span className="zoom-level">{Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom((z) => Math.max(0.15, z / 1.2))} title="Zoom out">
          −
        </button>
        <button
          onClick={() => {
            setZoom(1)
            setPan({ x: 0, y: 0 })
          }}
          title="Reset view"
          style={{ fontSize: 13 }}
        >
          ⊡
        </button>
        <button
          onClick={() => {
            const rect = containerRef.current.getBoundingClientRect()
            const x = (rect.width / 2 - pan.x) / zoom
            const y = (rect.height / 2 - pan.y) / zoom
            dispatch({ type: 'ADD_NODE', x: x - 120, y: y - 60 })
          }}
          title="Add node"
          style={{ fontSize: 20 }}
        >
          +
        </button>
      </div>

      {/* Connection label edit overlay */}
      {editingLabel && (
        <div
          className="connection-label-edit"
          style={{ left: editingLabel.x - 60, top: editingLabel.y - 16 }}
        >
          <input
            ref={labelInputRef}
            value={labelValue}
            onChange={(e) => setLabelValue(e.target.value)}
            onBlur={commitLabel}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitLabel()
              if (e.key === 'Escape') setEditingLabel(null)
            }}
            placeholder="Label..."
          />
        </div>
      )}
    </div>
  )
}
