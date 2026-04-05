const COLORS = [
  '#3B82F6',
  '#10B981',
  '#8B5CF6',
  '#F59E0B',
  '#EF4444',
  '#6B7280',
  '#EC4899',
  '#14B8A6',
  '#F97316',
]

export default function EditPanel({ node, dispatch }) {
  if (!node) return null

  const update = (updates) => {
    dispatch({ type: 'UPDATE_NODE', nodeId: node.id, updates })
  }

  const updateMetric = (index, field, value) => {
    const metrics = [...node.metrics]
    metrics[index] = { ...metrics[index], [field]: value }
    update({ metrics })
  }

  const addMetric = () => {
    if (node.metrics.length >= 4) return
    update({ metrics: [...node.metrics, { label: 'Label', value: 'Value' }] })
  }

  const removeMetric = (index) => {
    update({ metrics: node.metrics.filter((_, i) => i !== index) })
  }

  return (
    <div className="edit-panel">
      <div className="edit-panel-header">
        <h2>Edit Node</h2>
        <button
          className="edit-panel-close"
          onClick={() => dispatch({ type: 'DESELECT_NODE' })}
        >
          ×
        </button>
      </div>

      <div className="edit-panel-body">
        <div className="edit-field">
          <label>Name</label>
          <input
            value={node.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </div>

        <div className="edit-field">
          <label>Description</label>
          <textarea
            value={node.description}
            onChange={(e) => update({ description: e.target.value })}
            rows={2}
          />
        </div>

        <div className="edit-field">
          <label>Color</label>
          <div className="color-palette">
            {COLORS.map((c) => (
              <button
                key={c}
                className={`color-swatch${node.color === c ? ' active' : ''}`}
                style={{ background: c }}
                onClick={() => update({ color: c })}
              />
            ))}
          </div>
        </div>

        <div className="edit-field">
          <label>Metrics ({node.metrics.length}/4)</label>
          <div className="metrics-list">
            {node.metrics.map((m, i) => (
              <div key={i} className="metric-row">
                <input
                  value={m.label}
                  placeholder="Label"
                  onChange={(e) => updateMetric(i, 'label', e.target.value)}
                />
                <input
                  value={m.value}
                  placeholder="Value"
                  onChange={(e) => updateMetric(i, 'value', e.target.value)}
                />
                <button
                  className="btn-remove-metric"
                  onClick={() => removeMetric(i)}
                >
                  ×
                </button>
              </div>
            ))}
            {node.metrics.length < 4 && (
              <button className="btn-add-metric" onClick={addMetric}>
                + Add metric
              </button>
            )}
          </div>
        </div>

        <button
          className="btn-delete-node"
          onClick={() => dispatch({ type: 'DELETE_NODE', nodeId: node.id })}
        >
          Delete Node
        </button>
      </div>
    </div>
  )
}
