import { useRef, useCallback } from 'react'

export default function Node({
  node,
  selected,
  zoom,
  onSelect,
  onMove,
  onPortDragStart,
  onPortDragEnd,
  connectingFrom,
}) {
  const dragRef = useRef(null)

  const handleMouseDown = useCallback(
    (e) => {
      if (e.target.closest('.node-port')) return
      e.stopPropagation()
      onSelect(node.id)

      const startX = e.clientX
      const startY = e.clientY
      const startNodeX = node.x
      const startNodeY = node.y
      let moved = false

      const el = e.currentTarget
      el.classList.add('dragging')

      const handleMove = (ev) => {
        moved = true
        const dx = (ev.clientX - startX) / zoom
        const dy = (ev.clientY - startY) / zoom
        onMove(node.id, startNodeX + dx, startNodeY + dy)
      }

      const handleUp = () => {
        el.classList.remove('dragging')
        window.removeEventListener('mousemove', handleMove)
        window.removeEventListener('mouseup', handleUp)
      }

      window.addEventListener('mousemove', handleMove)
      window.addEventListener('mouseup', handleUp)
    },
    [node.id, node.x, node.y, zoom, onSelect, onMove]
  )

  const handleOutputMouseDown = useCallback(
    (e) => {
      e.stopPropagation()
      e.preventDefault()
      onPortDragStart(node.id, 'output', e)
    },
    [node.id, onPortDragStart]
  )

  const handleInputMouseUp = useCallback(
    (e) => {
      e.stopPropagation()
      onPortDragEnd(node.id, 'input')
    },
    [node.id, onPortDragEnd]
  )

  const isConnectTarget = connectingFrom && connectingFrom !== node.id

  return (
    <div
      ref={dragRef}
      className={`node${selected ? ' selected' : ''}`}
      style={{ left: node.x, top: node.y }}
      onMouseDown={handleMouseDown}
    >
      <div className="node-accent" style={{ background: node.color }} />
      <div className="node-header">
        <div className="node-color-dot" style={{ background: node.color }} />
        <div className="node-name">{node.name}</div>
      </div>
      {node.description && (
        <div className="node-description">{node.description}</div>
      )}
      {node.metrics && node.metrics.length > 0 && (
        <div className="node-metrics">
          {node.metrics.map((m, i) => (
            <div key={i} className="node-metric">
              <span className="node-metric-label">{m.label}</span>
              <span className="node-metric-value">{m.value}</span>
            </div>
          ))}
        </div>
      )}
      <div className="node-ports">
        <div
          className={`node-port port-input${isConnectTarget ? ' port-active' : ''}`}
          onMouseUp={handleInputMouseUp}
        />
        <div
          className="node-port port-output"
          onMouseDown={handleOutputMouseDown}
        />
      </div>
    </div>
  )
}
