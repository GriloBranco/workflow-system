import { useMemo } from 'react'

const NODE_WIDTH = 240
const PORT_OFFSET_Y_BOTTOM = -10
const PORT_INPUT_X = 10
const PORT_OUTPUT_X = NODE_WIDTH - 10

function getPortPosition(node, type) {
  const el = document.querySelector(
    `[style*="left: ${node.x}px"][style*="top: ${node.y}px"] .port-${type}`
  )
  if (el) {
    // Get position relative to node
  }
  if (type === 'output') {
    return {
      x: node.x + PORT_OUTPUT_X,
      y: node.y + getNodeHeight(node),
    }
  }
  return {
    x: node.x + PORT_INPUT_X,
    y: node.y + getNodeHeight(node),
  }
}

function getNodeHeight(node) {
  // Estimate node height based on content
  let h = 12 + 24 // padding + header
  if (node.description) h += 18
  if (node.metrics && node.metrics.length > 0) {
    h += 14 + node.metrics.length * 18
  }
  h += 32 // ports area
  return h
}

function getOutputPos(node) {
  const h = getNodeHeight(node)
  return { x: node.x + NODE_WIDTH - 17, y: node.y + h - 17 }
}

function getInputPos(node) {
  const h = getNodeHeight(node)
  return { x: node.x + 17, y: node.y + h - 17 }
}

function bezierPath(x1, y1, x2, y2) {
  const dx = Math.abs(x2 - x1)
  const cp = Math.max(dx * 0.5, 60)
  return `M ${x1} ${y1} C ${x1 + cp} ${y1}, ${x2 - cp} ${y2}, ${x2} ${y2}`
}

export default function Connection({
  connection,
  fromNode,
  toNode,
  onClickLabel,
  onDeleteConnection,
}) {
  const from = getOutputPos(fromNode)
  const to = getInputPos(toNode)

  const path = bezierPath(from.x, from.y, to.x, to.y)

  const midX = (from.x + to.x) / 2
  const midY = (from.y + to.y) / 2

  const handleContextMenu = (e) => {
    e.preventDefault()
    e.stopPropagation()
    onDeleteConnection(connection.id)
  }

  return (
    <g>
      {/* Invisible wider path for easier clicking */}
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={16}
        style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
        onContextMenu={handleContextMenu}
        onClick={(e) => {
          e.stopPropagation()
          onClickLabel(connection, midX, midY)
        }}
      />
      <path
        d={path}
        className="connection-line"
        onContextMenu={handleContextMenu}
        onClick={(e) => {
          e.stopPropagation()
          onClickLabel(connection, midX, midY)
        }}
        style={{ pointerEvents: 'stroke' }}
      />
      {connection.label && (
        <g
          className="connection-label-group"
          onClick={(e) => {
            e.stopPropagation()
            onClickLabel(connection, midX, midY)
          }}
          onContextMenu={handleContextMenu}
        >
          <rect
            className="connection-label-bg"
            x={midX - connection.label.length * 4 - 10}
            y={midY - 11}
            width={connection.label.length * 8 + 20}
            height={22}
          />
          <text className="connection-label-text" x={midX} y={midY}>
            {connection.label}
          </text>
        </g>
      )}
    </g>
  )
}

export function TempConnection({ fromNode, mouseX, mouseY }) {
  const from = getOutputPos(fromNode)
  const path = bezierPath(from.x, from.y, mouseX, mouseY)

  return <path d={path} className="connection-line temp" />
}
