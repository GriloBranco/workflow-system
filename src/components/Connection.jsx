import { getNodeHeight } from './Node'

const NODE_WIDTH = 260

export function getOutputPos(node, port = 'output') {
  const h = getNodeHeight(node)
  if (port === 'yes') return { x: node.x + NODE_WIDTH, y: node.y + h * 0.33 }
  if (port === 'no')  return { x: node.x + NODE_WIDTH, y: node.y + h * 0.60 }
  return { x: node.x + NODE_WIDTH, y: node.y + h / 2 }
}

export function getInputPos(node) {
  const h = getNodeHeight(node)
  return { x: node.x, y: node.y + h / 2 }
}

export function bezierPath(x1, y1, x2, y2) {
  const dx = Math.abs(x2 - x1)
  const cp = Math.max(dx * 0.4, 80)
  return `M ${x1} ${y1} C ${x1 + cp} ${y1}, ${x2 - cp} ${y2}, ${x2} ${y2}`
}

function buildDisplayLabel(c) {
  const parts = []
  if (c.cvr) parts.push(c.cvr + '%')
  if (c.delay) parts.push(c.delay)
  if (c.label) parts.push(c.label)
  return parts.join(' \u00B7 ') || null
}

export default function Connection({ connection, fromNode, toNode, onClickConnection, onDeleteConnection }) {
  const from = getOutputPos(fromNode, connection.fromPort || 'output')
  const to = getInputPos(toNode)
  const path = bezierPath(from.x, from.y, to.x, to.y)
  const midX = (from.x + to.x) / 2, midY = (from.y + to.y) / 2

  const handleCtx = (e) => { e.preventDefault(); e.stopPropagation(); onDeleteConnection(connection.id) }
  const handleClick = (e) => { e.stopPropagation(); onClickConnection(connection, midX, midY) }

  const displayLabel = buildDisplayLabel(connection)

  return (
    <g>
      <path d={path} className="connection-hitarea" onContextMenu={handleCtx} onClick={handleClick} />
      <path d={path} className="connection-line" onContextMenu={handleCtx} onClick={handleClick} style={{ pointerEvents: 'stroke' }} />
      {displayLabel && (
        <g className="connection-label-group" onClick={handleClick} onContextMenu={handleCtx}>
          <rect className="connection-label-bg"
            x={midX - displayLabel.length * 3.5 - 10} y={midY - 11}
            width={displayLabel.length * 7 + 20} height={22} />
          <text className="connection-label-text" x={midX} y={midY}>{displayLabel}</text>
        </g>
      )}
    </g>
  )
}

export function TempConnection({ fromNode, fromPort, mouseX, mouseY }) {
  const from = getOutputPos(fromNode, fromPort || 'output')
  const path = bezierPath(from.x, from.y, mouseX, mouseY)
  return <path d={path} className="connection-line temp" />
}
